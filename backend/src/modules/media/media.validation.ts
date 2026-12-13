/**
 * src/modules/media/media.validation.ts
 * Joi schemas for Phase 10 media endpoints.
 */
import Joi from 'joi';

const uuid = Joi.string().uuid({ version: 'uuidv4' });

const PURPOSES = [
  'FARMER_PROFILE', 'STAFF_PROFILE', 'PROGRAMME_MEDIA', 'ADVISORY_MEDIA',
  'FIELD_OBSERVATION', 'EXTENSION_VISIT_EVIDENCE', 'ANNOUNCEMENT_MEDIA', 'OTHER',
] as const;

const RESOURCE_TYPES = ['Farmer', 'User', 'Programme', 'Advisory', 'FieldObservation', 'ExtensionVisit', 'Other'] as const;

export const uploadMediaSchema = Joi.object({
  purpose:      Joi.string().valid(...PURPOSES).required(),
  resourceType: Joi.string().valid(...RESOURCE_TYPES).required(),
  resourceId:   uuid.required(),
});

export const mediaParamsSchema = Joi.object({
  mediaId: uuid.required(),
});

export const resourceMediaParamsSchema = Joi.object({
  resourceType: Joi.string().valid(...RESOURCE_TYPES).required(),
  resourceId:   uuid.required(),
});

export const resourceMediaQuerySchema = Joi.object({
  page:     Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(50).default(20),
});

export const deliveryUrlSchema = Joi.object({
  mediaId: uuid.required(),
  width:   Joi.number().integer().min(1).max(2000).optional(),
  height:  Joi.number().integer().min(1).max(2000).optional(),
});
