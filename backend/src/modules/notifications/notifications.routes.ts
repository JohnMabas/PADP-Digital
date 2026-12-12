/**
 * src/modules/notifications/notifications.routes.ts
 *
 * Phase 8 — Notifications routes.
 * Mounted at:
 *   /api/v1/notifications
 *   /api/v1/admin/email-deliveries
 *   /api/v1/webhooks/brevo
 */

import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';

import {
  notificationListSchema, notificationParamsSchema, updatePreferenceSchema,
  emailDeliveryListSchema, emailDeliveryParamsSchema, webhookPayloadSchema,
} from './notifications.validation';

import {
  listNotificationsHandler, getUnreadCountHandler, getNotificationHandler,
  markReadHandler, markAllReadHandler, archiveNotificationHandler, deleteNotificationHandler,
  getPreferenceHandler, updatePreferenceHandler,
  listDeliveriesHandler, getDeliveryHandler, retryDeliveryHandler,
  brevoWebhookHandler,
} from './notifications.controller';

// ===========================================================================
// In-app notifications
// ===========================================================================

export const notificationsRouter = Router();

// Specific paths before /:id to avoid conflicts
notificationsRouter.get('/unread-count', authenticate, requirePermission('notifications.view_own'), getUnreadCountHandler);
notificationsRouter.patch('/read-all', authenticate, requirePermission('notifications.mark_read'), markAllReadHandler);
notificationsRouter.get('/preferences', authenticate, requirePermission('notifications.manage_preferences'), getPreferenceHandler);
notificationsRouter.patch('/preferences', authenticate, requirePermission('notifications.manage_preferences'), validate(updatePreferenceSchema, 'body'), updatePreferenceHandler);

notificationsRouter.get('/', authenticate, requirePermission('notifications.view_own'), validate(notificationListSchema, 'query'), listNotificationsHandler);
notificationsRouter.get('/:id', authenticate, requirePermission('notifications.view_own'), validate(notificationParamsSchema, 'params'), getNotificationHandler);
notificationsRouter.patch('/:id/read', authenticate, requirePermission('notifications.mark_read'), validate(notificationParamsSchema, 'params'), markReadHandler);
notificationsRouter.patch('/:id/archive', authenticate, requirePermission('notifications.mark_read'), validate(notificationParamsSchema, 'params'), archiveNotificationHandler);
notificationsRouter.delete('/:id', authenticate, requirePermission('notifications.mark_read'), validate(notificationParamsSchema, 'params'), deleteNotificationHandler);

// ===========================================================================
// Admin — email deliveries
// ===========================================================================

export const emailDeliveriesRouter = Router();

emailDeliveriesRouter.get('/', authenticate, requirePermission('email_deliveries.view'), validate(emailDeliveryListSchema, 'query'), listDeliveriesHandler);
emailDeliveriesRouter.get('/:id', authenticate, requirePermission('email_deliveries.view'), validate(emailDeliveryParamsSchema, 'params'), getDeliveryHandler);
emailDeliveriesRouter.post('/:id/retry', authenticate, requirePermission('email_deliveries.retry'), validate(emailDeliveryParamsSchema, 'params'), retryDeliveryHandler);

// ===========================================================================
// Brevo webhook
// ===========================================================================

export const brevoWebhookRouter = Router();

// Webhook endpoint — no authenticate middleware (called by Brevo, not a logged-in user)
// Authentication is handled inside the controller via verifyWebhookRequest()
brevoWebhookRouter.post('/', validate(webhookPayloadSchema, 'body'), brevoWebhookHandler);
