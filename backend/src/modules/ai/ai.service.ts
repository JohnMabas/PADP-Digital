/**
 * src/modules/ai/ai.service.ts
 *
 * Core AI service — Phase 11.
 * Orchestrates all AI features: agricultural assistant, platform assistant,
 * translation, search, and advisory summarisation.
 * Wraps Gemini calls with usage tracking, rate-limit checks, and safety.
 */

import prisma from '../../config/database';
import { generateContent, GeminiError } from './gemini.provider';
import { logUsage, checkDailyLimit } from './ai.usage.service';
import {
  validateUserInput, detectPromptInjection,
  AGRICULTURAL_SYSTEM_PROMPT, PLATFORM_SYSTEM_PROMPT,
  TRANSLATION_SYSTEM_PROMPT, SEARCH_SYSTEM_PROMPT, SUMMARISATION_SYSTEM_PROMPT,
} from './ai.context.service';
import { BusinessRuleError, NotFoundError } from '../../common/errors/AppError';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import type { AIFeatureType, AIRequestStatus, Prisma } from '@prisma/client';

const aiLog = logger.child({ module: 'ai.service' });

// SUPPORTED LANGUAGES [REQUIRES PADP VALIDATION]
export const SUPPORTED_LANGUAGES: Record<string, string> = {
  en: 'English', ha: 'Hausa', yo: 'Yoruba', ig: 'Igbo', pcm: 'Nigerian Pidgin',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function runAI(opts: {
  userId?: string | null;
  featureType: AIFeatureType;
  systemInstruction: string;
  userMessage: string;
  conversationId?: string | null;
  language?: string;
  history?: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
}): Promise<{ text: string; conversationId: string | null; fromStub: boolean }> {
  // 1. Rate limit check
  const limitCheck = await checkDailyLimit(opts.userId);
  if (!limitCheck.allowed) {
    await logUsage({ userId: opts.userId, featureType: opts.featureType, modelName: env.GEMINI_MODEL || 'gemini-1.5-flash', status: 'QUOTA_EXCEEDED', errorCategory: 'DAILY_LIMIT' });
    throw new BusinessRuleError('AI daily usage limit reached. Please try again tomorrow.', 'AI_QUOTA_EXCEEDED');
  }

  // 2. Prompt injection check
  if (detectPromptInjection(opts.userMessage)) {
    aiLog.warn({ userId: opts.userId, feature: opts.featureType }, 'Potential prompt injection detected');
    throw new BusinessRuleError('Your message contains content that cannot be processed.', 'AI_SAFETY_VIOLATION');
  }

  // 3. Store conversation + user message
  let conversationId = opts.conversationId ?? null;
  if (opts.userId) {
    const conv = conversationId
      ? await prisma.aIConversation.findFirst({ where: { id: conversationId, userId: opts.userId, status: 'ACTIVE' }, select: { id: true } })
      : await prisma.aIConversation.create({ data: { userId: opts.userId, featureType: opts.featureType, language: opts.language ?? 'en', title: opts.userMessage.slice(0, 60) }, select: { id: true } });
    if (!conv) throw new NotFoundError('Conversation not found.');
    conversationId = conv.id;

    await prisma.aIMessage.create({
      data: { conversationId, role: 'USER', content: opts.userMessage.slice(0, 10000), language: opts.language ?? 'en' },
    });
  }

  // 4. Call Gemini
  const start = Date.now();
  let status: AIRequestStatus = 'SUCCESS';
  let errorCategory: string | null = null;
  let resultText = '';
  let fromStub = false;

  try {
    const result = await generateContent({ systemInstruction: opts.systemInstruction, userMessage: opts.userMessage, history: opts.history });
    resultText = result.text;
    fromStub = result.fromStub;

    await logUsage({ userId: opts.userId, featureType: opts.featureType, modelName: result.modelName, inputTokens: result.inputTokens, outputTokens: result.outputTokens, status: 'SUCCESS', durationMs: result.durationMs });
  } catch (err) {
    const durationMs = Date.now() - start;
    if (err instanceof GeminiError) {
      status = err.type as AIRequestStatus;
      errorCategory = err.type;
      await logUsage({ userId: opts.userId, featureType: opts.featureType, modelName: env.GEMINI_MODEL || 'gemini-1.5-flash', status, errorCategory, durationMs });
      resultText = `AI assistance is temporarily unavailable (${err.type}). Please try again later or contact your PADP extension officer.`;
    } else {
      await logUsage({ userId: opts.userId, featureType: opts.featureType, modelName: env.GEMINI_MODEL || 'gemini-1.5-flash', status: 'FAILED', durationMs });
      resultText = 'AI assistance is temporarily unavailable. Please try again later.';
    }
  }

  // 5. Store assistant reply
  if (conversationId) {
    await prisma.aIMessage.create({
      data: { conversationId, role: 'ASSISTANT', content: resultText.slice(0, 10000), language: opts.language ?? 'en' },
    });
  }

  return { text: resultText, conversationId, fromStub };
}

// ---------------------------------------------------------------------------
// Agricultural Assistant
// ---------------------------------------------------------------------------

export async function askAgriculturalAssistant(
  question: string, userId?: string | null, language = 'en', conversationId?: string | null
): Promise<object> {
  validateUserInput(question);
  const langName = SUPPORTED_LANGUAGES[language] ?? language;
  const prompt = language !== 'en'
    ? `Please respond in ${langName}.\n\n${question}`
    : question;

  const result = await runAI({ userId, featureType: 'AGRICULTURAL_ASSISTANT', systemInstruction: AGRICULTURAL_SYSTEM_PROMPT, userMessage: prompt, conversationId, language });
  return { answer: result.text, conversationId: result.conversationId, language, fromStub: result.fromStub };
}

// ---------------------------------------------------------------------------
// Platform Assistant
// ---------------------------------------------------------------------------

export async function askPlatformAssistant(
  question: string, userId?: string | null, language = 'en', conversationId?: string | null
): Promise<object> {
  validateUserInput(question);
  const langName = SUPPORTED_LANGUAGES[language] ?? language;
  const prompt = language !== 'en' ? `Please respond in ${langName}.\n\n${question}` : question;

  const result = await runAI({ userId, featureType: 'PLATFORM_ASSISTANT', systemInstruction: PLATFORM_SYSTEM_PROMPT, userMessage: prompt, conversationId, language });
  return { answer: result.text, conversationId: result.conversationId, language, fromStub: result.fromStub };
}

// ---------------------------------------------------------------------------
// Translation
// ---------------------------------------------------------------------------

export async function translateContent(
  text: string, targetLanguage: string, userId?: string | null
): Promise<object> {
  validateUserInput(text);
  if (!SUPPORTED_LANGUAGES[targetLanguage]) {
    throw new BusinessRuleError(`Language "${targetLanguage}" is not supported. Supported: ${Object.keys(SUPPORTED_LANGUAGES).join(', ')}`);
  }
  const langName = SUPPORTED_LANGUAGES[targetLanguage];
  const prompt = `Translate the following text into ${langName}:\n\n---\n${text}\n---`;

  const result = await runAI({ userId, featureType: 'TRANSLATION', systemInstruction: TRANSLATION_SYSTEM_PROMPT, userMessage: prompt, language: targetLanguage });
  return { original: text, translated: result.text, targetLanguage, languageName: langName, fromStub: result.fromStub };
}

// ---------------------------------------------------------------------------
// AI-Assisted Search
// ---------------------------------------------------------------------------

export async function aiSearch(
  query: string, userId?: string | null, _scope?: { zoneIds: string[] | null }
): Promise<object> {
  validateUserInput(query);

  // Retrieve approved knowledge sources
  const sources = await prisma.aIKnowledgeSource.findMany({
    where: { status: 'APPROVED' },
    select: { id: true, title: true, content: true, category: true },
    take: 5,
    orderBy: { publishedAt: 'desc' },
  });

  // Also search published advisories
  const advisories = await prisma.advisory.findMany({
    where: { lifecycleStatus: 'PUBLISHED' },
    select: { id: true, title: true, content: true, topic: true },
    take: 5,
    orderBy: { publishedAt: 'desc' },
  });

  const context = [
    ...sources.map((s) => `[${s.category}] ${s.title}:\n${s.content.slice(0, 500)}`),
    ...advisories.map((a) => `[Advisory] ${a.title}:\n${a.content.slice(0, 500)}`),
  ].join('\n\n---\n\n');

  const prompt = context.length > 0
    ? `Using the following approved knowledge base, answer the query: "${query}"\n\nKNOWLEDGE BASE:\n${context}`
    : `Query: "${query}"\n\nNote: No approved knowledge base content is currently available.`;

  const result = await runAI({ userId, featureType: 'SEARCH', systemInstruction: SEARCH_SYSTEM_PROMPT, userMessage: prompt });
  return {
    query,
    answer: result.text,
    sourcesUsed: sources.map((s) => ({ id: s.id, title: s.title })),
    advisoriesUsed: advisories.map((a) => ({ id: a.id, title: a.title })),
    fromStub: result.fromStub,
  };
}

// ---------------------------------------------------------------------------
// Advisory Summarisation
// ---------------------------------------------------------------------------

export async function summarizeAdvisory(
  advisoryId: string, draftType: string, language: string, userId: string
): Promise<object> {
  const advisory = await prisma.advisory.findUnique({
    where: { id: advisoryId },
    select: { id: true, title: true, content: true, lifecycleStatus: true, topic: true },
  });
  if (!advisory) throw new NotFoundError('Advisory not found.');
  if (advisory.lifecycleStatus !== 'PUBLISHED' && advisory.lifecycleStatus !== 'APPROVED') {
    throw new BusinessRuleError('Only published or approved advisories can be summarised.');
  }

  const langName = SUPPORTED_LANGUAGES[language] ?? 'English';
  const prompt = `Advisory title: "${advisory.title}"\nTopic: ${advisory.topic ?? 'General'}\nType requested: ${draftType}\nOutput language: ${langName}\n\n---ADVISORY CONTENT---\n${advisory.content}`;

  const result = await runAI({ userId, featureType: 'ADVISORY_SUMMARISATION', systemInstruction: SUMMARISATION_SYSTEM_PROMPT, userMessage: prompt, language });

  // Save as draft requiring review
  const draft = await prisma.aIAdvisoryDraft.create({
    data: {
      advisoryId,
      generatedContent: result.text,
      draftType,
      language,
      status: 'PENDING_REVIEW',
      modelName: env.GEMINI_MODEL || 'gemini-1.5-flash',
    },
    select: { id: true, advisoryId: true, draftType: true, language: true, status: true, generatedContent: true, createdAt: true },
  });

  return { draft, fromStub: result.fromStub, note: 'AI-generated draft. Requires review and approval before official use.' };
}

// ---------------------------------------------------------------------------
// Advisory Draft Review
// ---------------------------------------------------------------------------

export async function reviewAdvisoryDraft(
  draftId: string, decision: 'APPROVED' | 'REJECTED', reviewerId: string, rejectionReason?: string
): Promise<object> {
  const draft = await prisma.aIAdvisoryDraft.findUnique({ where: { id: draftId }, select: { id: true, status: true } });
  if (!draft) throw new NotFoundError('Advisory draft not found.');
  if (draft.status !== 'PENDING_REVIEW') throw new BusinessRuleError('Only drafts with PENDING_REVIEW status can be reviewed.');

  return prisma.aIAdvisoryDraft.update({
    where: { id: draftId },
    data: { status: decision, reviewedById: reviewerId, reviewedAt: new Date(), rejectionReason: decision === 'REJECTED' ? (rejectionReason ?? null) : null },
    select: { id: true, status: true, reviewedAt: true },
  });
}

// ---------------------------------------------------------------------------
// Knowledge Source management
// ---------------------------------------------------------------------------

export async function createKnowledgeSource(input: { title: string; description?: string; category: string; content: string; language?: string }, userId: string): Promise<object> {
  return prisma.aIKnowledgeSource.create({
    data: { title: input.title, description: input.description ?? null, category: input.category as never, content: input.content, language: input.language ?? 'en', status: 'DRAFT', createdById: userId },
    select: { id: true, title: true, category: true, status: true, language: true, createdAt: true },
  });
}

export async function approveKnowledgeSource(sourceId: string, approverId: string): Promise<object> {
  const src = await prisma.aIKnowledgeSource.findUnique({ where: { id: sourceId }, select: { id: true, status: true } });
  if (!src) throw new NotFoundError('Knowledge source not found.');
  if (src.status !== 'PENDING_REVIEW') throw new BusinessRuleError('Only sources with PENDING_REVIEW status can be approved.');
  return prisma.aIKnowledgeSource.update({ where: { id: sourceId }, data: { status: 'APPROVED', approvedById: approverId, approvedAt: new Date(), publishedAt: new Date() }, select: { id: true, title: true, status: true, approvedAt: true } });
}

export async function listKnowledgeSources(query: { status?: string; category?: string; page?: number; pageSize?: number }): Promise<object> {
  const page = query.page ?? 1; const ps = Math.min(query.pageSize ?? 20, 100); const skip = (page - 1) * ps;
  const where: Prisma.AIKnowledgeSourceWhereInput = { ...(query.status ? { status: query.status as never } : {}), ...(query.category ? { category: query.category as never } : {}) };
  const [sources, total] = await prisma.$transaction([
    prisma.aIKnowledgeSource.findMany({ where, skip, take: ps, orderBy: { createdAt: 'desc' }, select: { id: true, title: true, category: true, status: true, language: true, version: true, publishedAt: true, createdAt: true } }),
    prisma.aIKnowledgeSource.count({ where }),
  ]);
  return { sources, total, page, pageSize: ps, totalPages: Math.ceil(total / ps) };
}

// ---------------------------------------------------------------------------
// Conversation management
// ---------------------------------------------------------------------------

export async function listConversations(userId: string, page = 1, pageSize = 20): Promise<object> {
  const skip = (page - 1) * pageSize;
  const where = { userId, status: { not: 'DELETED' as const } };
  const [conversations, total] = await prisma.$transaction([
    prisma.aIConversation.findMany({ where, skip, take: pageSize, orderBy: { updatedAt: 'desc' }, select: { id: true, featureType: true, language: true, status: true, title: true, createdAt: true, updatedAt: true, _count: { select: { messages: true } } } }),
    prisma.aIConversation.count({ where }),
  ]);
  return { conversations, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getConversation(conversationId: string, userId: string): Promise<object> {
  const conv = await prisma.aIConversation.findFirst({
    where: { id: conversationId, userId, status: { not: 'DELETED' } },
    include: { messages: { orderBy: { createdAt: 'asc' }, select: { id: true, role: true, content: true, language: true, createdAt: true } } },
  });
  if (!conv) throw new NotFoundError('Conversation not found.');
  return conv;
}

export async function deleteConversation(conversationId: string, userId: string): Promise<void> {
  const conv = await prisma.aIConversation.findFirst({ where: { id: conversationId, userId }, select: { id: true } });
  if (!conv) throw new NotFoundError('Conversation not found.');
  await prisma.aIConversation.update({ where: { id: conversationId }, data: { status: 'DELETED' } });
}
