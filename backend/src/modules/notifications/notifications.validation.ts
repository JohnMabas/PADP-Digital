/**
 * src/modules/notifications/notifications.validation.ts
 *
 * Joi validation schemas for Phase 8 — Notifications and Email.
 */

import Joi from 'joi';

const uuid = Joi.string().uuid({ version: 'uuidv4' });
const pagination = {
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(20),
};

const NOTIFICATION_STATUSES = ['UNREAD', 'READ', 'ARCHIVED'] as const;
const NOTIFICATION_CATEGORIES = ['ACCOUNT', 'FARMER', 'EXTENSION', 'ENQUIRY', 'ADVISORY', 'PROGRAMME', 'APPLICATION', 'BENEFICIARY', 'SYSTEM', 'SECURITY'] as const;
const EMAIL_DELIVERY_STATUSES = ['PENDING', 'PROCESSING', 'ACCEPTED', 'DELIVERED', 'FAILED', 'RETRY_SCHEDULED', 'CANCELLED'] as const;

// ---------------------------------------------------------------------------
// Notification list query
// ---------------------------------------------------------------------------

export const notificationListSchema = Joi.object({
  ...pagination,
  status: Joi.string().valid(...NOTIFICATION_STATUSES).optional(),
  category: Joi.string().valid(...NOTIFICATION_CATEGORIES).optional(),
});

// ---------------------------------------------------------------------------
// Notification params
// ---------------------------------------------------------------------------

export const notificationParamsSchema = Joi.object({
  id: uuid.required(),
});

// ---------------------------------------------------------------------------
// Notification preferences
// ---------------------------------------------------------------------------

const categoryPrefsSchema = Joi.object().pattern(
  Joi.string().valid(...NOTIFICATION_CATEGORIES),
  Joi.boolean()
).optional();

export const updatePreferenceSchema = Joi.object({
  inAppEnabled: Joi.boolean().optional(),
  emailEnabled: Joi.boolean().optional(),
  emailCategories: categoryPrefsSchema,
  inAppCategories: categoryPrefsSchema,
}).min(1);

// ---------------------------------------------------------------------------
// Email delivery admin list
// ---------------------------------------------------------------------------

export const emailDeliveryListSchema = Joi.object({
  ...pagination,
  status: Joi.string().valid(...EMAIL_DELIVERY_STATUSES).optional(),
  templateId: Joi.string().max(100).optional(),
  userId: uuid.optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo: Joi.date().iso().optional(),
});

export const emailDeliveryParamsSchema = Joi.object({
  id: uuid.required(),
});

// ---------------------------------------------------------------------------
// Webhook payload (structural validation after signature check)
// ---------------------------------------------------------------------------

export const webhookPayloadSchema = Joi.object({
  event: Joi.string().max(100).required(),
  'message-id': Joi.string().max(500).optional().allow(null, ''),
  email: Joi.string().email().optional().allow(null, ''),
  ts: Joi.number().optional(),
  date: Joi.string().optional().allow(null, ''),
}).unknown(true); // Brevo sends many additional fields
