/**
 * src/modules/notifications/email.delivery.service.ts
 *
 * Email delivery service — transactional outbox pattern.
 *
 * Rules:
 *  - Creates EmailDelivery records (PENDING) inside the calling business transaction.
 *  - Never sends emails synchronously inside a business transaction.
 *  - Uses idempotency keys to prevent duplicate emails.
 *  - Retry scheduling uses exponential backoff capped at EMAIL_RETRY_MAX_DELAY_MS.
 *  - Permanent failures are flagged and not retried.
 *  - Never stores the Brevo API key in any record.
 */

import { createHash } from 'crypto';
import prisma from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import type { NotificationCategory, Prisma } from '@prisma/client';

const delivLog = logger.child({ module: 'email.delivery.service' });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface QueueEmailOptions {
  /** Stable key — same key = same email, deduplication prevents double-send */
  idempotencyKey?: string;
  userId?: string | null;
  recipientEmail: string;
  recipientName?: string | null;
  subject: string;
  templateId: string;
  templateData: Record<string, unknown>;
  category?: NotificationCategory;
  referenceId?: string | null;
  referenceType?: string | null;
  /** Prisma transaction client — pass when queuing inside a transaction */
  tx?: Prisma.TransactionClient;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildIdempotencyKey(options: QueueEmailOptions): string {
  if (options.idempotencyKey) return options.idempotencyKey;
  // Deterministic key from: templateId + recipientEmail + referenceId + referenceType
  const raw = [options.templateId, options.recipientEmail, options.referenceId ?? '', options.referenceType ?? ''].join('|');
  return createHash('sha256').update(raw).digest('hex');
}

export function calculateNextRetry(attemptCount: number): Date {
  const base = env.EMAIL_RETRY_BASE_DELAY_MS;
  const max = env.EMAIL_RETRY_MAX_DELAY_MS;
  // Exponential backoff: base * 2^attempt + jitter
  const jitter = Math.floor(Math.random() * 5000);
  const delay = Math.min(base * Math.pow(2, attemptCount), max) + jitter;
  return new Date(Date.now() + delay);
}

// ---------------------------------------------------------------------------
// queueEmail — creates a PENDING delivery record
// ---------------------------------------------------------------------------

export async function queueEmail(options: QueueEmailOptions): Promise<string | null> {
  if (!options.recipientEmail || !options.recipientEmail.includes('@')) {
    delivLog.warn({ email: options.recipientEmail, template: options.templateId }, 'Skipping email — invalid recipient address');
    return null;
  }

  const key = buildIdempotencyKey(options);
  const db = options.tx ?? prisma;

  try {
    const delivery = await (db as typeof prisma).emailDelivery.upsert({
      where: { idempotencyKey: key },
      update: {}, // Already exists — do nothing (idempotency)
      create: {
        idempotencyKey: key,
        userId: options.userId ?? null,
        recipientEmail: options.recipientEmail,
        recipientName: options.recipientName ?? null,
        subject: options.subject,
        templateId: options.templateId,
        templateData: options.templateData as Prisma.InputJsonValue,
        category: options.category ?? 'SYSTEM',
        referenceId: options.referenceId ?? null,
        referenceType: options.referenceType ?? null,
        status: 'PENDING',
      },
      select: { id: true, status: true },
    });

    delivLog.info({ deliveryId: delivery.id, key, template: options.templateId }, 'Email queued');
    return delivery.id;
  } catch (err) {
    // Email queuing failure must NOT break the calling workflow
    delivLog.error({ err, template: options.templateId, to: options.recipientEmail }, 'Failed to queue email');
    return null;
  }
}

// ---------------------------------------------------------------------------
// markDeliveryProcessing — called by the worker before sending
// ---------------------------------------------------------------------------

export async function markDeliveryProcessing(deliveryId: string): Promise<boolean> {
  try {
    await prisma.emailDelivery.updateMany({
      where: { id: deliveryId, status: { in: ['PENDING', 'RETRY_SCHEDULED'] } },
      data: { status: 'PROCESSING' },
    });
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// recordAttemptSuccess — called by worker after Brevo accepts
// ---------------------------------------------------------------------------

export async function recordAttemptSuccess(
  deliveryId: string,
  attemptNumber: number,
  messageId: string | null
): Promise<void> {
  await prisma.$transaction([
    prisma.emailDelivery.update({
      where: { id: deliveryId },
      data: {
        status: 'ACCEPTED',
        providerMessageId: messageId ?? undefined,
        attemptCount: { increment: 1 },
        lastAttemptAt: new Date(),
        nextRetryAt: null,
        failureReason: null,
      },
    }),
    prisma.emailDeliveryAttempt.create({
      data: {
        deliveryId,
        attemptNumber,
        messageId: messageId ?? null,
        succeeded: true,
        httpStatus: 202,
        isPermanent: false,
      },
    }),
  ]);
}

// ---------------------------------------------------------------------------
// recordAttemptFailure — called by worker after failure
// ---------------------------------------------------------------------------

export async function recordAttemptFailure(
  deliveryId: string,
  attemptNumber: number,
  errorMessage: string,
  httpStatus: number | null,
  isPermanent: boolean
): Promise<void> {
  const currentCount = attemptNumber;
  const exceeded = currentCount >= env.EMAIL_MAX_RETRIES;
  const permanentFail = isPermanent || exceeded;

  await prisma.$transaction([
    prisma.emailDelivery.update({
      where: { id: deliveryId },
      data: {
        status: permanentFail ? 'FAILED' : 'RETRY_SCHEDULED',
        attemptCount: { increment: 1 },
        lastAttemptAt: new Date(),
        nextRetryAt: permanentFail ? null : calculateNextRetry(currentCount),
        failureReason: errorMessage.slice(0, 500),
        isPermanentFailure: permanentFail,
      },
    }),
    prisma.emailDeliveryAttempt.create({
      data: {
        deliveryId,
        attemptNumber,
        httpStatus: httpStatus ?? null,
        succeeded: false,
        errorMessage: errorMessage.slice(0, 500),
        isPermanent: permanentFail,
      },
    }),
  ]);

  if (permanentFail) {
    delivLog.warn({ deliveryId, attemptNumber, exceeded, isPermanent }, 'Email delivery permanently failed');
  }
}

// ---------------------------------------------------------------------------
// claimPendingDeliveries — concurrency-safe claim for worker
// ---------------------------------------------------------------------------

export async function claimPendingDeliveries(batchSize: number): Promise<string[]> {
  // Use a raw UPDATE ... RETURNING for concurrency-safe claiming
  const now = new Date();
  const result = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE email_deliveries
    SET status = 'PROCESSING', updated_at = NOW()
    WHERE id IN (
      SELECT id FROM email_deliveries
      WHERE status IN ('PENDING', 'RETRY_SCHEDULED')
        AND (next_retry_at IS NULL OR next_retry_at <= ${now})
        AND is_permanent_failure = false
      ORDER BY created_at ASC
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id
  `;
  return result.map((r) => r.id);
}

// ---------------------------------------------------------------------------
// recoverStuckDeliveries — returns PROCESSING records stuck > 5 minutes to PENDING
// ---------------------------------------------------------------------------

export async function recoverStuckDeliveries(): Promise<number> {
  const cutoff = new Date(Date.now() - 5 * 60 * 1000); // 5 minutes
  const result = await prisma.emailDelivery.updateMany({
    where: { status: 'PROCESSING', updatedAt: { lt: cutoff } },
    data: { status: 'PENDING', nextRetryAt: null },
  });
  if (result.count > 0) {
    delivLog.warn({ count: result.count }, 'Recovered stuck email deliveries');
  }
  return result.count;
}

// ---------------------------------------------------------------------------
// getDeliveries — admin list
// ---------------------------------------------------------------------------

export async function getDeliveries(query: {
  page?: number; pageSize?: number; status?: string; templateId?: string; userId?: string; dateFrom?: Date; dateTo?: Date;
}): Promise<{ deliveries: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where: Prisma.EmailDeliveryWhereInput = {
    ...(query.status ? { status: query.status as never } : {}),
    ...(query.templateId ? { templateId: query.templateId } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.dateFrom || query.dateTo ? {
      createdAt: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const select = {
    id: true, idempotencyKey: true, userId: true, recipientEmail: true, recipientName: true,
    subject: true, templateId: true, category: true, referenceId: true, referenceType: true,
    status: true, providerMessageId: true, attemptCount: true, lastAttemptAt: true,
    nextRetryAt: true, failureReason: true, isPermanentFailure: true, createdAt: true, updatedAt: true,
  };

  const [deliveries, total] = await prisma.$transaction([
    prisma.emailDelivery.findMany({ where, select, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.emailDelivery.count({ where }),
  ]);

  return { deliveries, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getDelivery(deliveryId: string): Promise<object | null> {
  return prisma.emailDelivery.findUnique({
    where: { id: deliveryId },
    include: { attempts: { orderBy: { attemptedAt: 'asc' } } },
  });
}

// ---------------------------------------------------------------------------
// manualRetry — admin-triggered retry
// ---------------------------------------------------------------------------

export async function manualRetry(deliveryId: string): Promise<void> {
  const delivery = await prisma.emailDelivery.findUnique({
    where: { id: deliveryId },
    select: { id: true, status: true, isPermanentFailure: true, attemptCount: true },
  });
  if (!delivery) throw new Error('Email delivery not found.');
  if (delivery.isPermanentFailure) throw new Error('Cannot retry a permanently failed delivery.');
  if (!['FAILED', 'RETRY_SCHEDULED', 'PENDING'].includes(delivery.status)) {
    throw new Error(`Cannot retry delivery with status "${delivery.status}".`);
  }

  await prisma.emailDelivery.update({
    where: { id: deliveryId },
    data: { status: 'PENDING', nextRetryAt: null, isPermanentFailure: false },
  });
  delivLog.info({ deliveryId }, 'Manual retry scheduled');
}
