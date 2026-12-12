/**
 * src/modules/notifications/notifications.controller.ts
 *
 * Thin HTTP controllers for the Phase 8 notifications module.
 */

import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendPaginated, sendNoContent } from '../../common/responses/apiResponse';
import { BusinessRuleError, AuthorizationError } from '../../common/errors/AppError';

import { listNotifications, getNotification, markRead, markAllRead, archiveNotification, deleteNotification, getUnreadCount } from './inapp.service';
import { getOrCreatePreference, updatePreference } from './preference.service';
import { getDeliveries, getDelivery, manualRetry } from './email.delivery.service';
import { verifyWebhookRequest, processWebhookEvent } from './webhook.service';
import type { BrevoWebhookPayload } from './webhook.service';

function uid(req: Request): string {
  if (!req.user) throw new AuthorizationError('Authentication required.');
  return req.user.id;
}

// ===========================================================================
// IN-APP NOTIFICATIONS
// ===========================================================================

export async function listNotificationsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listNotifications(uid(req), req.query as never);
    sendPaginated(res, r.notifications, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}

export async function getUnreadCountHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getUnreadCount(uid(req))); } catch (err) { next(err); }
}

export async function getNotificationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getNotification(req.params['id'] as string, uid(req))); } catch (err) { next(err); }
}

export async function markReadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await markRead(req.params['id'] as string, uid(req)), 'Notification marked as read.'); } catch (err) { next(err); }
}

export async function markAllReadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await markAllRead(uid(req)), 'All notifications marked as read.'); } catch (err) { next(err); }
}

export async function archiveNotificationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await archiveNotification(req.params['id'] as string, uid(req)), 'Notification archived.'); } catch (err) { next(err); }
}

export async function deleteNotificationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { await deleteNotification(req.params['id'] as string, uid(req)); sendNoContent(res); } catch (err) { next(err); }
}

// ===========================================================================
// NOTIFICATION PREFERENCES
// ===========================================================================

export async function getPreferenceHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getOrCreatePreference(uid(req))); } catch (err) { next(err); }
}

export async function updatePreferenceHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updatePreference(uid(req), req.body as never), 'Preferences updated.'); } catch (err) { next(err); }
}

// ===========================================================================
// ADMIN — EMAIL DELIVERIES
// ===========================================================================

export async function listDeliveriesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await getDeliveries(req.query as never);
    sendPaginated(res, r.deliveries, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}

export async function getDeliveryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const d = await getDelivery(req.params['id'] as string);
    if (!d) { res.status(404).json({ success: false, message: 'Email delivery not found.', error: { code: 'NOT_FOUND' } }); return; }
    sendSuccess(res, d);
  } catch (err) { next(err); }
}

export async function retryDeliveryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await manualRetry(req.params['id'] as string);
    sendSuccess(res, { id: req.params['id'] }, 'Delivery scheduled for retry.');
  } catch (err) {
    if (err instanceof Error && (err.message.includes('not found') || err.message.includes('Cannot retry'))) {
      next(new BusinessRuleError(err.message));
    } else { next(err); }
  }
}

// ===========================================================================
// BREVO WEBHOOK
// ===========================================================================

export async function brevoWebhookHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Check secret header (X-Brevo-Webhook-Secret or similar configured header)
    const headerSecret = req.headers['x-brevo-webhook-secret'] as string | undefined
      ?? req.headers['x-sib-signature'] as string | undefined;

    if (!verifyWebhookRequest(headerSecret)) {
      res.status(401).json({ success: false, message: 'Webhook authentication failed.', error: { code: 'UNAUTHORIZED' } });
      return;
    }

    const result = await processWebhookEvent(req.body as BrevoWebhookPayload);
    res.status(200).json({ success: true, ...result });
  } catch (err) { next(err); }
}
