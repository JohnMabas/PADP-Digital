/**
 * src/modules/ai/ai.controller.ts
 * Thin HTTP controllers for Phase 11 AI endpoints.
 */
import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendCreated, sendPaginated, sendNoContent } from '../../common/responses/apiResponse';
import { AuthorizationError } from '../../common/errors/AppError';
import { loadUserPermissions } from '../rbac/rbac.service';
import {
  askAgriculturalAssistant, askPlatformAssistant, translateContent, aiSearch,
  summarizeAdvisory, reviewAdvisoryDraft, createKnowledgeSource, approveKnowledgeSource,
  listKnowledgeSources, listConversations, getConversation, deleteConversation, SUPPORTED_LANGUAGES,
} from './ai.service';
import { getUsageSummary, getAdminUsageSummary } from './ai.usage.service';

function uid(req: Request): string {
  if (!req.user) throw new AuthorizationError('Authentication required.');
  return req.user.id;
}

// ===========================================================================
// AI FEATURES
// ===========================================================================

export async function agriculturalAssistantHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { question, language, conversationId } = req.body as { question: string; language?: string; conversationId?: string };
    sendSuccess(res, await askAgriculturalAssistant(question, req.user?.id ?? null, language, conversationId));
  } catch (e) { next(e); }
}

export async function platformAssistantHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { question, language, conversationId } = req.body as { question: string; language?: string; conversationId?: string };
    sendSuccess(res, await askPlatformAssistant(question, req.user?.id ?? null, language, conversationId));
  } catch (e) { next(e); }
}

export async function translateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { text, targetLanguage } = req.body as { text: string; targetLanguage: string };
    sendSuccess(res, await translateContent(text, targetLanguage, req.user?.id ?? null));
  } catch (e) { next(e); }
}

export async function searchHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { query } = req.body as { query: string };
    const perms = req.user ? await loadUserPermissions(req.user.id) : null;
    sendSuccess(res, await aiSearch(query, req.user?.id ?? null, perms?.scope));
  } catch (e) { next(e); }
}

export async function summarizeAdvisoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { draftType, language } = req.body as { draftType?: string; language?: string };
    sendCreated(res, await summarizeAdvisory(req.params['advisoryId'] as string, draftType ?? 'summary', language ?? 'en', uid(req)), 'Advisory draft created.');
  } catch (e) { next(e); }
}

export async function reviewDraftHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { decision, rejectionReason } = req.body as { decision: 'APPROVED' | 'REJECTED'; rejectionReason?: string };
    sendSuccess(res, await reviewAdvisoryDraft(req.params['draftId'] as string, decision, uid(req), rejectionReason));
  } catch (e) { next(e); }
}

export async function listLanguagesHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, { languages: Object.entries(SUPPORTED_LANGUAGES).map(([code, name]) => ({ code, name })), note: '[REQUIRES PADP VALIDATION] Final language list must be approved by PADP.' });
  } catch (e) { next(e); }
}

// ===========================================================================
// KNOWLEDGE SOURCES
// ===========================================================================

export async function createKnowledgeSourceHandler(req: Request, res: Response, next: NextFunction) {
  try { sendCreated(res, await createKnowledgeSource(req.body as never, uid(req)), 'Knowledge source created.'); } catch (e) { next(e); }
}

export async function approveKnowledgeSourceHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await approveKnowledgeSource(req.params['sourceId'] as string, uid(req)), 'Knowledge source approved.'); } catch (e) { next(e); }
}

export async function listKnowledgeSourcesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const r = await listKnowledgeSources(req.query as never) as { sources: object[]; total: number; page: number; pageSize: number; totalPages: number };
    sendPaginated(res, r.sources, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (e) { next(e); }
}

// ===========================================================================
// CONVERSATIONS
// ===========================================================================

export async function listConversationsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const page = Number((req.query as Record<string, string>).page ?? 1);
    const pageSize = Number((req.query as Record<string, string>).pageSize ?? 20);
    const r = await listConversations(uid(req), page, pageSize) as { conversations: object[]; total: number; page: number; pageSize: number; totalPages: number };
    sendPaginated(res, r.conversations, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (e) { next(e); }
}

export async function getConversationHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getConversation(req.params['conversationId'] as string, uid(req))); } catch (e) { next(e); }
}

export async function deleteConversationHandler(req: Request, res: Response, next: NextFunction) {
  try { await deleteConversation(req.params['conversationId'] as string, uid(req)); sendNoContent(res); } catch (e) { next(e); }
}

// ===========================================================================
// USAGE
// ===========================================================================

export async function usageHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const days = Number((req.query as Record<string, string>).days ?? 7);
    sendSuccess(res, await getUsageSummary(uid(req), days));
  } catch (e) { next(e); }
}

export async function adminUsageHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const days = Number((req.query as Record<string, string>).days ?? 7);
    sendSuccess(res, await getAdminUsageSummary(days));
  } catch (e) { next(e); }
}
