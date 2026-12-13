/**
 * src/modules/ai/ai.validation.ts
 * Joi schemas for Phase 11 AI endpoints.
 */
import Joi from 'joi';

const uuid = Joi.string().uuid({ version: 'uuidv4' });
const pagination = { page: Joi.number().integer().min(1).default(1), pageSize: Joi.number().integer().min(1).max(100).default(20) };

const LANG_CODES = ['en', 'ha', 'yo', 'ig', 'pcm'] as const;
const DRAFT_TYPES = ['summary', 'simplification', 'translation', 'faq', 'key_points'] as const;
const K_CATEGORIES = ['AGRICULTURAL_GUIDANCE','PLATFORM_DOCUMENTATION','PROGRAMME_INFORMATION','ADVISORY_CONTENT','FAQ','OFFICIAL_NOTICE','OTHER'] as const;
const K_STATUSES = ['DRAFT','PENDING_REVIEW','APPROVED','ARCHIVED','REJECTED'] as const;

export const agriculturalAssistantSchema = Joi.object({
  question:       Joi.string().trim().min(2).max(5000).required(),
  language:       Joi.string().valid(...LANG_CODES).default('en'),
  conversationId: uuid.optional().allow(null),
});

export const platformAssistantSchema = Joi.object({
  question:       Joi.string().trim().min(2).max(5000).required(),
  language:       Joi.string().valid(...LANG_CODES).default('en'),
  conversationId: uuid.optional().allow(null),
});

export const translateSchema = Joi.object({
  text:           Joi.string().trim().min(1).max(5000).required(),
  targetLanguage: Joi.string().valid(...LANG_CODES).required(),
});

export const searchSchema = Joi.object({
  query:    Joi.string().trim().min(2).max(1000).required(),
  language: Joi.string().valid(...LANG_CODES).default('en'),
});

export const summarizeAdvisorySchema = Joi.object({
  draftType: Joi.string().valid(...DRAFT_TYPES).default('summary'),
  language:  Joi.string().valid(...LANG_CODES).default('en'),
});

export const reviewDraftSchema = Joi.object({
  decision:        Joi.string().valid('APPROVED', 'REJECTED').required(),
  rejectionReason: Joi.string().trim().max(1000).when('decision', {
    is: 'REJECTED', then: Joi.required(), otherwise: Joi.optional().allow(null),
  }),
});

export const advisoryParamsSchema = Joi.object({ advisoryId: uuid.required() });
export const draftParamsSchema    = Joi.object({ draftId: uuid.required() });
export const convParamsSchema     = Joi.object({ conversationId: uuid.required() });
export const convListSchema       = Joi.object({ ...pagination });

export const knowledgeSourceCreateSchema = Joi.object({
  title:       Joi.string().trim().min(3).max(300).required(),
  description: Joi.string().trim().max(1000).optional().allow(null),
  category:    Joi.string().valid(...K_CATEGORIES).required(),
  content:     Joi.string().trim().min(10).max(50000).required(),
  language:    Joi.string().valid(...LANG_CODES).default('en'),
});

export const knowledgeSourceListSchema = Joi.object({
  ...pagination,
  status:   Joi.string().valid(...K_STATUSES).optional(),
  category: Joi.string().valid(...K_CATEGORIES).optional(),
});

export const knowledgeSourceParamsSchema = Joi.object({ sourceId: uuid.required() });

export const usageQuerySchema = Joi.object({
  days: Joi.number().integer().min(1).max(90).default(7),
});
