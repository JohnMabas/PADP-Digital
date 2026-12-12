/**
 * src/modules/notifications/email.worker.ts
 *
 * Background email delivery worker.
 *
 * Architecture:
 *  - Polls the email_deliveries table for PENDING or RETRY_SCHEDULED records.
 *  - Claims records concurrency-safely using SELECT FOR UPDATE SKIP LOCKED.
 *  - Sends via Brevo, records the result, schedules retries on failure.
 *  - Recovers stuck PROCESSING records on startup.
 *  - Runs independently from the HTTP server.
 *
 * Starting the worker:
 *   EMAIL_WORKER_ENABLED=true node dist/modules/notifications/email.worker.js
 *   — or via the npm script: npm run worker:email
 *
 * In production on Render:
 *   Deploy as a Background Worker service pointing at this file.
 *   See NOTIFICATIONS.md §Worker Deployment.
 */

import prisma from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import { sendViaBrevo } from './brevo.provider';
import { renderTemplate } from './email.renderer';
import {
  claimPendingDeliveries,
  recordAttemptSuccess,
  recordAttemptFailure,
  recoverStuckDeliveries,
} from './email.delivery.service';

const workerLog = logger.child({ module: 'email.worker' });

let workerTimer: ReturnType<typeof setTimeout> | null = null;
let isShuttingDown = false;

// ---------------------------------------------------------------------------
// processDelivery — sends one email delivery record
// ---------------------------------------------------------------------------

async function processDelivery(deliveryId: string): Promise<void> {
  const delivery = await prisma.emailDelivery.findUnique({
    where: { id: deliveryId },
    select: {
      id: true, recipientEmail: true, recipientName: true, subject: true,
      templateId: true, templateData: true, attemptCount: true,
    },
  });

  if (!delivery) {
    workerLog.warn({ deliveryId }, 'Delivery record not found — skipping');
    return;
  }

  const attemptNumber = (delivery.attemptCount ?? 0) + 1;

  // Render template
  let htmlBody: string;
  let textBody: string;
  try {
    const rendered = renderTemplate(delivery.templateId, delivery.templateData as Record<string, unknown>);
    htmlBody = rendered.htmlBody;
    textBody = rendered.textBody;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    workerLog.error({ deliveryId, templateId: delivery.templateId, err: msg }, 'Template render failed — permanent failure');
    await recordAttemptFailure(deliveryId, attemptNumber, `Template render error: ${msg}`, null, true);
    return;
  }

  // Send via Brevo
  const result = await sendViaBrevo({
    to: delivery.recipientEmail,
    toName: delivery.recipientName ?? undefined,
    subject: delivery.subject,
    htmlBody,
    textBody,
    tags: ['padp-digital', delivery.templateId],
  });

  if (result.accepted) {
    await recordAttemptSuccess(deliveryId, attemptNumber, result.messageId);
    workerLog.info({ deliveryId, messageId: result.messageId, attempt: attemptNumber }, 'Email delivery accepted by Brevo');
  } else {
    await recordAttemptFailure(
      deliveryId,
      attemptNumber,
      result.errorMessage ?? 'Unknown error',
      result.httpStatus,
      result.permanent
    );
  }
}

// ---------------------------------------------------------------------------
// runOnce — one worker poll cycle
// ---------------------------------------------------------------------------

async function runOnce(): Promise<void> {
  try {
    // Recover stuck records first (startup + each cycle)
    await recoverStuckDeliveries();

    const ids = await claimPendingDeliveries(env.EMAIL_WORKER_BATCH_SIZE);
    if (ids.length === 0) return;

    workerLog.info({ count: ids.length }, 'Processing email batch');

    await Promise.allSettled(ids.map((id) => processDelivery(id)));
  } catch (err) {
    workerLog.error({ err }, 'Worker poll cycle error');
  }
}

// ---------------------------------------------------------------------------
// start / stop
// ---------------------------------------------------------------------------

export function startEmailWorker(): void {
  if (!env.EMAIL_WORKER_ENABLED && !env.isTest) {
    workerLog.info('Email worker disabled (EMAIL_WORKER_ENABLED=false)');
    return;
  }

  workerLog.info({ intervalMs: env.EMAIL_WORKER_INTERVAL_MS }, 'Email worker starting');

  const schedule = (): void => {
    if (isShuttingDown) return;
    workerTimer = setTimeout(async () => {
      await runOnce();
      schedule();
    }, env.EMAIL_WORKER_INTERVAL_MS);
  };

  // Run immediately on start, then schedule
  void runOnce().then(schedule);
}

export function stopEmailWorker(): void {
  isShuttingDown = true;
  if (workerTimer) {
    clearTimeout(workerTimer);
    workerTimer = null;
    workerLog.info('Email worker stopped');
  }
}

// ---------------------------------------------------------------------------
// Standalone entry point — run with: node dist/modules/notifications/email.worker.js
// ---------------------------------------------------------------------------

if (require.main === module) {
  workerLog.info('Starting PADP Digital email worker (standalone mode)');

  // Override env flag when running standalone
  process.env.EMAIL_WORKER_ENABLED = 'true';

  startEmailWorker();

  const shutdown = async (signal: string): Promise<void> => {
    workerLog.info({ signal }, 'Shutting down email worker');
    stopEmailWorker();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}
