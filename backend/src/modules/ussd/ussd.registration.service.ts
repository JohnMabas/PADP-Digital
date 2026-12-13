/**
 * src/modules/ussd/ussd.registration.service.ts
 * USSD farmer registration request management — Phase 12.
 * Registration requests remain PENDING until an authorised officer reviews them.
 */
import prisma from '../../config/database';
import { randomBytes } from 'crypto';
import { logger } from '../../infrastructure/logging';
import type { Prisma } from '@prisma/client';
import { NotFoundError, BusinessRuleError, ConflictError } from '../../common/errors/AppError';

const regLog = logger.child({ module: 'ussd.registration.service' });

async function generateRequestRef(tx: Prisma.TransactionClient): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const ref = `PADP-REQ-${randomBytes(4).toString('hex').toUpperCase()}`;
    const existing = await tx.uSSDRegistrationRequest.findUnique({ where: { requestRef: ref }, select: { id: true } });
    if (!existing) return ref;
  }
  throw new Error('Failed to generate unique request reference.');
}

// ---------------------------------------------------------------------------
// createRegistrationRequest — called at end of USSD flow
// ---------------------------------------------------------------------------
export async function createRegistrationRequest(input: {
  sessionId: string; callerPhone: string; fullName: string;
  zoneId?: string | null; blockId?: string | null; cellId?: string | null; villageId?: string | null; mainCrop?: string | null;
}): Promise<{ id: string; requestRef: string }> {
  // Prevent duplicate active requests from the same phone
  const existing = await prisma.uSSDRegistrationRequest.findFirst({
    where: { callerPhone: input.callerPhone, status: { in: ['PENDING_VERIFICATION', 'UNDER_REVIEW'] } },
    select: { id: true, requestRef: true },
  });
  if (existing) throw new ConflictError(`An active registration request already exists: ${existing.requestRef}`);

  const result = await prisma.$transaction(async (tx) => {
    const ref = await generateRequestRef(tx);
    const req = await tx.uSSDRegistrationRequest.create({
      data: {
        requestRef: ref,
        sessionId: input.sessionId,
        callerPhone: input.callerPhone,
        fullName: input.fullName,
        zoneId: input.zoneId ?? null,
        blockId: input.blockId ?? null,
        cellId: input.cellId ?? null,
        villageId: input.villageId ?? null,
        mainCrop: input.mainCrop ?? null,
        status: 'PENDING_VERIFICATION',
      },
      select: { id: true, requestRef: true },
    });

    await tx.uSSDRegistrationHistory.create({
      data: { requestId: req.id, fromStatus: '', toStatus: 'PENDING_VERIFICATION', action: 'SUBMITTED_VIA_USSD', reason: 'Self-submitted via USSD' },
    });

    regLog.info({ requestId: req.id, ref }, 'USSD registration request created');
    return req;
  });

  return result;
}

// ---------------------------------------------------------------------------
// listRegistrationRequests — admin
// ---------------------------------------------------------------------------
export async function listRegistrationRequests(query: { page?: number; pageSize?: number; status?: string; phone?: string; dateFrom?: Date; dateTo?: Date }): Promise<object> {
  const page = query.page ?? 1; const ps = Math.min(query.pageSize ?? 20, 100); const skip = (page - 1) * ps;
  const where: Prisma.USSDRegistrationRequestWhereInput = {
    ...(query.status ? { status: query.status as never } : {}),
    ...(query.phone ? { callerPhone: { contains: query.phone } } : {}),
    ...(query.dateFrom || query.dateTo ? { createdAt: { ...(query.dateFrom ? { gte: query.dateFrom } : {}), ...(query.dateTo ? { lte: query.dateTo } : {}) } } : {}),
  };
  const [requests, total] = await prisma.$transaction([
    prisma.uSSDRegistrationRequest.findMany({ where, skip, take: ps, orderBy: { createdAt: 'desc' }, select: { id: true, requestRef: true, fullName: true, callerPhone: true, zoneId: true, blockId: true, cellId: true, mainCrop: true, status: true, createdAt: true, reviewedAt: true } }),
    prisma.uSSDRegistrationRequest.count({ where }),
  ]);
  return { requests, total, page, pageSize: ps, totalPages: Math.ceil(total / ps) };
}

export async function getRegistrationRequest(requestId: string): Promise<object> {
  const req = await prisma.uSSDRegistrationRequest.findUnique({
    where: { id: requestId },
    include: { history: { orderBy: { createdAt: 'asc' } } },
  });
  if (!req) throw new NotFoundError('Registration request not found.');
  return req;
}

// ---------------------------------------------------------------------------
// approveRegistrationRequest — officer-initiated
// ---------------------------------------------------------------------------
export async function approveRegistrationRequest(requestId: string, reviewerId: string, notes?: string | null): Promise<object> {
  const req = await prisma.uSSDRegistrationRequest.findUnique({ where: { id: requestId }, select: { id: true, status: true, requestRef: true, linkedFarmerId: true } });
  if (!req) throw new NotFoundError('Registration request not found.');
  if (!['PENDING_VERIFICATION', 'UNDER_REVIEW'].includes(req.status)) {
    throw new BusinessRuleError(`Cannot approve a request with status "${req.status}".`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.uSSDRegistrationRequest.update({
      where: { id: requestId },
      data: { status: 'APPROVED', reviewedById: reviewerId, reviewedAt: new Date(), reviewNotes: notes ?? null },
      select: { id: true, requestRef: true, status: true },
    });
    await tx.uSSDRegistrationHistory.create({
      data: { requestId, fromStatus: req.status, toStatus: 'APPROVED', action: 'APPROVED_BY_OFFICER', actorId: reviewerId, reason: notes ?? null },
    });
    await tx.auditLog.create({
      data: { userId: reviewerId, action: 'USSD_REGISTRATION_APPROVED', entityType: 'USSDRegistrationRequest', entityId: requestId, description: `Registration request ${req.requestRef} approved`, metadata: { requestRef: req.requestRef } as Prisma.InputJsonValue },
    });
    return r;
  });
  return updated;
}

// ---------------------------------------------------------------------------
// rejectRegistrationRequest
// ---------------------------------------------------------------------------
export async function rejectRegistrationRequest(requestId: string, reviewerId: string, reason: string): Promise<object> {
  const req = await prisma.uSSDRegistrationRequest.findUnique({ where: { id: requestId }, select: { id: true, status: true, requestRef: true } });
  if (!req) throw new NotFoundError('Registration request not found.');
  if (!['PENDING_VERIFICATION', 'UNDER_REVIEW'].includes(req.status)) {
    throw new BusinessRuleError(`Cannot reject a request with status "${req.status}".`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.uSSDRegistrationRequest.update({
      where: { id: requestId },
      data: { status: 'REJECTED', reviewedById: reviewerId, reviewedAt: new Date(), reviewNotes: reason },
      select: { id: true, requestRef: true, status: true },
    });
    await tx.uSSDRegistrationHistory.create({
      data: { requestId, fromStatus: req.status, toStatus: 'REJECTED', action: 'REJECTED_BY_OFFICER', actorId: reviewerId, reason },
    });
    await tx.auditLog.create({
      data: { userId: reviewerId, action: 'USSD_REGISTRATION_REJECTED', entityType: 'USSDRegistrationRequest', entityId: requestId, description: `Registration request ${req.requestRef} rejected`, metadata: { requestRef: req.requestRef, reason } as Prisma.InputJsonValue },
    });
    return r;
  });
  return updated;
}
