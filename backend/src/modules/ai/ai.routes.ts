/**
 * src/modules/ai/ai.routes.ts
 * Phase 11 — AI and Multilingual routes. Mounted at /api/v1/ai
 */
import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import {
  agriculturalAssistantSchema, platformAssistantSchema, translateSchema, searchSchema,
  summarizeAdvisorySchema, reviewDraftSchema, advisoryParamsSchema, draftParamsSchema,
  convParamsSchema, convListSchema, knowledgeSourceCreateSchema, knowledgeSourceListSchema,
  knowledgeSourceParamsSchema, usageQuerySchema,
} from './ai.validation';
import {
  agriculturalAssistantHandler, platformAssistantHandler, translateHandler, searchHandler,
  summarizeAdvisoryHandler, reviewDraftHandler, listLanguagesHandler,
  createKnowledgeSourceHandler, approveKnowledgeSourceHandler, listKnowledgeSourcesHandler,
  listConversationsHandler, getConversationHandler, deleteConversationHandler,
  usageHandler, adminUsageHandler,
} from './ai.controller';

export const aiRouter = Router();

// Languages list (public — no auth required)
aiRouter.get('/languages', listLanguagesHandler);

// AI features — require authentication and ai.use permission
aiRouter.post('/agricultural-assistant', authenticate, requirePermission('ai.use'),     validate(agriculturalAssistantSchema, 'body'), agriculturalAssistantHandler);
aiRouter.post('/platform-assistant',    authenticate, requirePermission('ai.use'),     validate(platformAssistantSchema, 'body'),    platformAssistantHandler);
aiRouter.post('/translate',             authenticate, requirePermission('ai.translate'), validate(translateSchema, 'body'),            translateHandler);
aiRouter.post('/search',                authenticate, requirePermission('ai.search'),   validate(searchSchema, 'body'),               searchHandler);

// Advisory summarisation
aiRouter.post('/advisory/:advisoryId/summarize',      authenticate, requirePermission('ai.summarize_advisory'), validate(advisoryParamsSchema, 'params'), validate(summarizeAdvisorySchema, 'body'),  summarizeAdvisoryHandler);
aiRouter.post('/advisory-drafts/:draftId/review',     authenticate, requirePermission('ai.advisory_draft.review'), validate(draftParamsSchema, 'params'), validate(reviewDraftSchema, 'body'),       reviewDraftHandler);

// Conversations
aiRouter.get('/conversations',                        authenticate, requirePermission('ai.view_conversations'), validate(convListSchema, 'query'),        listConversationsHandler);
aiRouter.get('/conversations/:conversationId',        authenticate, requirePermission('ai.view_conversations'), validate(convParamsSchema, 'params'),     getConversationHandler);
aiRouter.delete('/conversations/:conversationId',     authenticate, requirePermission('ai.view_conversations'), validate(convParamsSchema, 'params'),     deleteConversationHandler);

// Knowledge sources
aiRouter.post('/knowledge-sources',                   authenticate, requirePermission('ai.knowledge.create'),  validate(knowledgeSourceCreateSchema, 'body'),  createKnowledgeSourceHandler);
aiRouter.get('/knowledge-sources',                    authenticate, requirePermission('ai.knowledge.view'),    validate(knowledgeSourceListSchema, 'query'),   listKnowledgeSourcesHandler);
aiRouter.post('/knowledge-sources/:sourceId/approve', authenticate, requirePermission('ai.knowledge.approve'), validate(knowledgeSourceParamsSchema, 'params'), approveKnowledgeSourceHandler);

// Usage
aiRouter.get('/usage',                                authenticate, requirePermission('ai.view_usage'),       validate(usageQuerySchema, 'query'),  usageHandler);
aiRouter.get('/admin/usage',                          authenticate, requirePermission('ai.admin_usage'),      validate(usageQuerySchema, 'query'),  adminUsageHandler);
