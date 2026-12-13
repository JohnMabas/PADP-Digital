/**
 * src/modules/ussd/ussd.validation.ts
 * Joi schemas for Phase 12 USSD endpoints.
 */
import Joi from 'joi';

const uuid = Joi.string().uuid({ version: 'uuidv4' });
const pagination = { page: Joi.number().integer().min(1).default(1), pageSize: Joi.number().integer().min(1).max(100).default(20) };

// Generic USSD callback — provider-agnostic shape
export const ussdCallbackSchema = Joi.object({
  sessionId:   Joi.string().max(200).required(),
  phoneNumber: Joi.string().max(30).optional().allow('', null),
  text:        Joi.string().max(500).optional().allow('', null).default(''),
  serviceCode: Joi.string().max(50).optional().allow('', null),
  networkCode: Joi.string().max(50).optional().allow('', null),
}).unknown(true); // providers add extra fields

export const registrationListSchema = Joi.object({
  ...pagination,
  status: Joi.string().valid('PENDING_VERIFICATION','UNDER_REVIEW','APPROVED','REJECTED','LINKED_TO_EXISTING').optional(),
  phone:  Joi.string().max(30).optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo:   Joi.date().iso().optional(),
});

export const registrationParamsSchema = Joi.object({ requestId: uuid.required() });

export const rejectRegistrationSchema = Joi.object({
  reason: Joi.string().trim().min(5).max(500).required(),
});

export const approveRegistrationSchema = Joi.object({
  notes: Joi.string().trim().max(500).optional().allow(null),
});

export const sessionListSchema = Joi.object({
  ...pagination,
  status:   Joi.string().valid('ACTIVE','EXPIRED','TERMINATED','ERROR').optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo:   Joi.date().iso().optional(),
});

export const analyticsQuerySchema = Joi.object({
  dateFrom: Joi.date().iso().optional(),
  dateTo:   Joi.date().iso().optional(),
});
