/**
 * src/modules/ussd/ussd.session.service.ts
 * USSD session management — Phase 12.
 */
import prisma from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import { Prisma } from '@prisma/client';

const sessionLog = logger.child({ module: 'ussd.session.service' });

function expiryTime(): Date {
  const secs = env.USSD_SESSION_TIMEOUT_SECONDS || 180;
  return new Date(Date.now() + secs * 1000);
}

export async function getOrCreateSession(providerSessionId: string, callerPhone: string): Promise<{ session: { id: string; menuState: string; selectedLanguage: string; requestCount: number; sessionData: Prisma.JsonValue | null; lastInput: string | null; status: string }; isNew: boolean }> {
  const existing = await prisma.uSSDSession.findFirst({
    where: { providerSessionId, status: 'ACTIVE', expiresAt: { gt: new Date() } },
    select: { id: true, menuState: true, selectedLanguage: true, requestCount: true, sessionData: true, lastInput: true, status: true },
  });
  if (existing) return { session: existing, isNew: false };

  const session = await prisma.uSSDSession.create({
    data: { providerSessionId, callerPhone, menuState: 'MAIN', selectedLanguage: 'en', status: 'ACTIVE', expiresAt: expiryTime(), requestCount: 0 },
    select: { id: true, menuState: true, selectedLanguage: true, requestCount: true, sessionData: true, lastInput: true, status: true },
  });
  sessionLog.info({ sessionId: session.id }, 'USSD session created');
  return { session, isNew: true };
}

export async function updateSession(sessionId: string, updates: { menuState?: string; selectedLanguage?: string; sessionData?: Record<string, unknown> | null; lastInput?: string; requestCount?: number; status?: string }): Promise<void> {
  await prisma.uSSDSession.update({
    where: { id: sessionId },
    data: {
      ...(updates.menuState !== undefined ? { menuState: updates.menuState } : {}),
      ...(updates.selectedLanguage !== undefined ? { selectedLanguage: updates.selectedLanguage } : {}),
      ...(updates.sessionData !== undefined ? { sessionData: updates.sessionData as Prisma.InputJsonValue ?? Prisma.JsonNull } : {}),
      ...(updates.lastInput !== undefined ? { lastInput: updates.lastInput } : {}),
      ...(updates.requestCount !== undefined ? { requestCount: updates.requestCount } : {}),
      ...(updates.status !== undefined ? { status: updates.status as never } : {}),
      lastActivityAt: new Date(), expiresAt: expiryTime(),
    },
  });
}

export async function terminateSession(sessionId: string): Promise<void> {
  await prisma.uSSDSession.update({ where: { id: sessionId }, data: { status: 'TERMINATED' } });
}

export async function isDuplicateCallback(sessionId: string, input: string): Promise<boolean> {
  const s = await prisma.uSSDSession.findUnique({ where: { id: sessionId }, select: { lastInput: true } });
  return s?.lastInput === input;
}

export async function checkRateLimit(sessionId: string): Promise<boolean> {
  const max = env.USSD_MAX_REQUESTS_PER_SESSION || 15;
  const s = await prisma.uSSDSession.findUnique({ where: { id: sessionId }, select: { requestCount: true } });
  return (s?.requestCount ?? 0) < max;
}

export async function logRequest(opts: { sessionId?: string; providerSessionId?: string; requestType: string; menuState?: string; processingStatus: string; errorCategory?: string; durationMs?: number }): Promise<void> {
  try {
    await prisma.uSSDRequestLog.create({ data: { sessionId: opts.sessionId ?? null, providerSessionId: opts.providerSessionId ?? null, requestType: opts.requestType, menuState: opts.menuState ?? null, processingStatus: opts.processingStatus, errorCategory: opts.errorCategory ?? null, durationMs: opts.durationMs ?? null } });
  } catch { /* must not break response */ }
}

export async function cleanupExpiredSessions(): Promise<number> {
  const result = await prisma.uSSDSession.updateMany({ where: { status: 'ACTIVE', expiresAt: { lt: new Date() } }, data: { status: 'EXPIRED' } });
  return result.count;
}

export async function listSessions(query: { page?: number; pageSize?: number; status?: string; dateFrom?: Date; dateTo?: Date }): Promise<object> {
  const page = query.page ?? 1; const ps = Math.min(query.pageSize ?? 20, 100); const skip = (page - 1) * ps;
  const where: Prisma.USSDSessionWhereInput = { ...(query.status ? { status: query.status as never } : {}), ...(query.dateFrom || query.dateTo ? { createdAt: { ...(query.dateFrom ? { gte: query.dateFrom } : {}), ...(query.dateTo ? { lte: query.dateTo } : {}) } } : {}) };
  const [sessions, total] = await prisma.$transaction([
    prisma.uSSDSession.findMany({ where, skip, take: ps, orderBy: { createdAt: 'desc' }, select: { id: true, providerSessionId: true, menuState: true, selectedLanguage: true, status: true, requestCount: true, startedAt: true, lastActivityAt: true, expiresAt: true } }),
    prisma.uSSDSession.count({ where }),
  ]);
  return { sessions, total, page, pageSize: ps, totalPages: Math.ceil(total / ps) };
}
