/**
 * src/modules/ai/ai.usage.service.ts
 * AI usage tracking and daily rate-limiting — Phase 11.
 */
import prisma from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import type { AIFeatureType, AIRequestStatus } from '@prisma/client';

const usageLog = logger.child({ module: 'ai.usage.service' });

export interface UsageLogEntry {
  userId?: string | null; featureType: AIFeatureType; modelName: string;
  inputTokens?: number | null; outputTokens?: number | null;
  status: AIRequestStatus; errorCategory?: string | null; durationMs?: number | null;
}

export async function logUsage(entry: UsageLogEntry): Promise<void> {
  try {
    await prisma.aIUsageLog.create({ data: { userId: entry.userId ?? null, featureType: entry.featureType, modelName: entry.modelName, inputTokens: entry.inputTokens ?? null, outputTokens: entry.outputTokens ?? null, status: entry.status, errorCategory: entry.errorCategory ?? null, durationMs: entry.durationMs ?? null } });
  } catch (err) { usageLog.error({ err }, 'Failed to log AI usage'); }
}

export async function checkDailyLimit(userId?: string | null): Promise<{ allowed: boolean; count: number; limit: number }> {
  const limit = env.GEMINI_DAILY_USAGE_LIMIT || 100;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (userId) {
    const count = await prisma.aIUsageLog.count({ where: { userId, status: 'SUCCESS', createdAt: { gte: today } } });
    return { allowed: count < limit, count, limit };
  }
  const count = await prisma.aIUsageLog.count({ where: { status: 'SUCCESS', createdAt: { gte: today } } });
  return { allowed: count < limit * 10, count, limit: limit * 10 };
}

export async function getUsageSummary(userId?: string | null, days = 7): Promise<object> {
  const from = new Date(); from.setDate(from.getDate() - days);
  const where = { ...(userId ? { userId } : {}), createdAt: { gte: from } };
  const [total, byStatus, byFeature] = await Promise.all([
    prisma.aIUsageLog.count({ where }),
    prisma.aIUsageLog.groupBy({ by: ['status'], _count: { id: true }, where }),
    prisma.aIUsageLog.groupBy({ by: ['featureType'], _count: { id: true }, where }),
  ]);
  return { total, byStatus: byStatus.map((r) => ({ status: r.status, count: r._count.id })), byFeature: byFeature.map((r) => ({ feature: r.featureType, count: r._count.id })), periodDays: days, generatedAt: new Date().toISOString() };
}

export async function getAdminUsageSummary(days = 7): Promise<object> {
  const from = new Date(); from.setDate(from.getDate() - days);
  const w = { createdAt: { gte: from } };
  const [total, byStatus, byFeature, byModel] = await Promise.all([
    prisma.aIUsageLog.count({ where: w }),
    prisma.aIUsageLog.groupBy({ by: ['status'], _count: { id: true }, where: w }),
    prisma.aIUsageLog.groupBy({ by: ['featureType'], _count: { id: true }, where: w }),
    prisma.aIUsageLog.groupBy({ by: ['modelName'], _count: { id: true }, where: w }),
  ]);
  return { total, byStatus: byStatus.map((r) => ({ status: r.status, count: r._count.id })), byFeature: byFeature.map((r) => ({ feature: r.featureType, count: r._count.id })), byModel: byModel.map((r) => ({ model: r.modelName, count: r._count.id })), periodDays: days, generatedAt: new Date().toISOString() };
}
