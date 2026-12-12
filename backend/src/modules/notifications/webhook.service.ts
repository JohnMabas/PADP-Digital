/**
 * src/modules/notifications/webhook.service.ts
 *
 * Brevo webhook event handler.
 *
 * Authentication:
 *  Brevo does not natively sign webhook payloads with HMAC on the free/standard tier.
 *  On supported plans, Brevo can be configured to send a shared secret in a custom header.
 *  We support optional shared-secret verification via BREVO_WEBHOOK_SECRET.
 *  If the secret is not configured, we log a warning and accept the event (dev-only posture).
 *  In production, BREVO_WEBHOOK_SECRET must be set.
 *
 *  [REQUIRES PADP VALIDATION] Confirm the Brevo plan level and whether custom header
 *  authentication is available and configured.
 *
 * Idempotency:
 *  Every event is stored with a deduplication key (messageId + eventType + timestamp).
 *  Duplicate webhook deliveries are silently ignored.
 */

import prisma from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import type { Prisma } from '@prisma/client';

const webhookLog = logger.child({ module: 'webhook.service' });

// Brevo event types that indicate permanent delivery failure
const HARD_FAIL_EVENTS = new Set(['hard_bounce', 'invalid_email', 'blocked']);
// Soft failures (may be transient)
const SOFT_FAIL_EVENTS = new Set(['soft_bounce', 'complaint']);
// Delivery confirmation
const DELIVERY_EVENTS = new Set(['delivered', 'click', 'open']);

export interface BrevoWebhookPayload {
  event?: string;
  'message-id'?: string;
  email?: string;
  ts?: number;
  date?: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// verifyWebhookRequest
// Returns false if the request should be rejected.
// ---------------------------------------------------------------------------

export function verifyWebhookRequest(
  headerSecret: string | undefined
): boolean {
  if (!env.BREVO_WEBHOOK_SECRET) {
    // Secret not configured — accept but warn (dev posture only)
    webhookLog.warn('BREVO_WEBHOOK_SECRET not set — webhook authentication bypassed. Set in production.');
    return true;
  }
  if (headerSecret !== env.BREVO_WEBHOOK_SECRET) {
    webhookLog.warn('Webhook request rejected — invalid secret');
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// processWebhookEvent — idempotent event processing
// ---------------------------------------------------------------------------

export async function processWebhookEvent(payload: BrevoWebhookPayload): Promise<{ processed: boolean; reason?: string }> {
  const eventType = payload.event;
  const messageId = payload['message-id'];
  const ts = payload.ts ?? Math.floor(Date.now() / 1000);

  if (!eventType) {
    return { processed: false, reason: 'Missing event type' };
  }

  // Build deduplication key
  const dedupKey = `${messageId ?? 'no-id'}|${eventType}|${ts}`;

  // Idempotency check
  const existing = await prisma.emailProviderEvent.findUnique({
    where: { deduplicationKey: dedupKey },
    select: { id: true },
  });
  if (existing) {
    webhookLog.info({ dedupKey, eventType }, 'Duplicate webhook event — ignored');
    return { processed: true, reason: 'duplicate' };
  }

  // Find the matching delivery by providerMessageId
  let deliveryId: string | null = null;
  if (messageId) {
    const delivery = await prisma.emailDelivery.findFirst({
      where: { providerMessageId: messageId },
      select: { id: true },
    });
    deliveryId = delivery?.id ?? null;
  }

  // Store the event
  await prisma.emailProviderEvent.create({
    data: {
      providerMessageId: messageId ?? null,
      deliveryId: deliveryId ?? null,
      eventType,
      eventTimestamp: payload.date ? new Date(payload.date) : new Date(ts * 1000),
      rawPayload: payload as Prisma.InputJsonValue,
      deduplicationKey: dedupKey,
    },
  });

  // Update delivery status
  if (deliveryId) {
    await updateDeliveryFromEvent(deliveryId, eventType);
  }

  webhookLog.info({ eventType, messageId, deliveryId }, 'Webhook event processed');
  return { processed: true };
}

async function updateDeliveryFromEvent(deliveryId: string, eventType: string): Promise<void> {
  if (DELIVERY_EVENTS.has(eventType)) {
    await prisma.emailDelivery.updateMany({
      where: { id: deliveryId, status: { not: 'DELIVERED' } },
      data: { status: 'DELIVERED' },
    });
  } else if (HARD_FAIL_EVENTS.has(eventType)) {
    await prisma.emailDelivery.update({
      where: { id: deliveryId },
      data: { status: 'FAILED', isPermanentFailure: true, failureReason: `Brevo event: ${eventType}` },
    });
  } else if (SOFT_FAIL_EVENTS.has(eventType)) {
    await prisma.emailDelivery.updateMany({
      where: { id: deliveryId, status: { not: 'FAILED' } },
      data: { status: 'FAILED', failureReason: `Brevo event: ${eventType}` },
    });
  }
}
