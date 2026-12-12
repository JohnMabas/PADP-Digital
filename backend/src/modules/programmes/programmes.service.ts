/**
 * src/modules/programmes/programmes.service.ts
 *
 * Programme management — core service (Phase 7).
 * Covers CRUD, approval workflow, status transitions.
 */

import prisma from '../../config/database';
import { generateProgrammeRef } from './programmes.ref';
import {
  NotFoundError,
  ConflictError,
  BusinessRuleError,
} from '../../common/errors/AppError';
import type { Prisma, ProgrammeLifecycleStatus } from '@prisma/client';
import { logger } from '../../infrastructure/logging';

const svcLog = logger.child({ module: 'programmes.service' });

// ---------------------------------------------------------------------------
// Valid status transitions
// ---------------------------------------------------------------------------

const VALID_TRANSITIONS: Record<string, ProgrammeLifecycleStatus[]> = {
  DRAFT:            ['PENDING_APPROVAL', 'CANCELLED'],
  PENDING_APPROVAL: ['APPROVED', 'DRAFT'],
  APPROVED:         ['ACTIVE', 'CANCELLED'],
  ACTIVE:           ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED:           ['ACTIVE', 'CANCELLED'],
  COMPLETED:        ['ARCHIVED'],
  CANCELLED:        ['ARCHIVED'],
  ARCHIVED:         [],
};

// REJECTED is handled as a special case tracked in approvalHistory
// It maps back to DRAFT lifecycle status (the programme can be resubmitted)
// [REQUIRES PADP VALIDATION] self-approval guard is documented below

// ---------------------------------------------------------------------------
// Select shapes
// ---------------------------------------------------------------------------

const programmeListSelect = {
  id: true,
  programmeRef: true,
  name: true,
  code: true,
  description: true,
  category: true,
  programmeType: true,
  startDate: true,
  endDate: true,
  lifecycleStatus: true,
  status: true,
  applicationsOpen: true,
  applicationOpenDate: true,
  applicationCloseDate: true,
  targetBeneficiaryCount: true,
  departmentId: true,
  managerId: true,
  createdAt: true,
  updatedAt: true,
  department: { select: { id: true, name: true } },
  manager: { select: { id: true, fullName: true } },
  _count: { select: { beneficiaries: true, applications: true, activities: true } },
} as const;

const programmeDetailSelect = {
  id: true,
  programmeRef: true,
  name: true,
  code: true,
  description: true,
  objectives: true,
  category: true,
  programmeType: true,
  startDate: true,
  endDate: true,
  lifecycleStatus: true,
  status: true,
  targetZones: true,
  targetBeneficiaryCount: true,
  implementationNotes: true,
  monitoringRequirements: true,
  expectedOutcomes: true,
  applicationsOpen: true,
  applicationOpenDate: true,
  applicationCloseDate: true,
  submittedById: true,
  submittedAt: true,
  reviewedById: true,
  reviewedAt: true,
  rejectionReason: true,
  notes: true,
  departmentId: true,
  managerId: true,
  createdAt: true,
  updatedAt: true,
  department: { select: { id: true, name: true } },
  manager: { select: { id: true, fullName: true } },
  submittedBy: { select: { id: true, fullName: true } },
  reviewedBy: { select: { id: true, fullName: true } },
  _count: { select: { beneficiaries: true, applications: true, activities: true } },
} as const;

// ---------------------------------------------------------------------------
// createProgramme
// ---------------------------------------------------------------------------

export async function createProgramme(
  input: {
    name: string; code: string; description?: string | null; objectives?: string | null;
    programmeType?: string | null; category?: string | null; startDate?: Date | null;
    endDate?: Date | null; departmentId?: string | null; managerId?: string | null;
    targetBeneficiaryCount?: number | null; implementationNotes?: string | null;
    monitoringRequirements?: string | null; expectedOutcomes?: string | null;
    applicationsOpen?: boolean; applicationOpenDate?: Date | null;
    applicationCloseDate?: Date | null; notes?: string | null;
  },
  createdById: string
): Promise<object> {
  const existing = await prisma.programme.findUnique({ where: { code: input.code }, select: { id: true } });
  if (existing) throw new ConflictError(`A programme with code "${input.code}" already exists.`);

  const managerId = input.managerId ?? createdById;

  const programme = await prisma.$transaction(async (tx) => {
    const ref = await generateProgrammeRef(tx);
    const created = await tx.programme.create({
      data: {
        programmeRef: ref,
        name: input.name,
        code: input.code,
        description: input.description ?? null,
        objectives: input.objectives ?? null,
        programmeType: input.programmeType ?? null,
        category: input.category ? (input.category as never) : null,
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        lifecycleStatus: 'DRAFT',
        status: 'DRAFT',
        departmentId: input.departmentId ?? null,
        managerId,
        targetBeneficiaryCount: input.targetBeneficiaryCount ?? null,
        implementationNotes: input.implementationNotes ?? null,
        monitoringRequirements: input.monitoringRequirements ?? null,
        expectedOutcomes: input.expectedOutcomes ?? null,
        applicationsOpen: input.applicationsOpen ?? false,
        applicationOpenDate: input.applicationOpenDate ?? null,
        applicationCloseDate: input.applicationCloseDate ?? null,
        notes: input.notes ?? null,
      },
      select: programmeDetailSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'PROGRAMME_CREATED',
        entityType: 'Programme',
        entityId: created.id,
        description: `Programme "${created.name}" created as DRAFT`,
        metadata: { programmeRef: ref, code: input.code } as Prisma.InputJsonValue,
      },
    });

    svcLog.info({ programmeId: created.id, ref }, 'Programme created');
    return created;
  });

  return programme;
}

// ---------------------------------------------------------------------------
// getProgramme
// ---------------------------------------------------------------------------

export async function getProgramme(programmeId: string): Promise<object> {
  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: programmeDetailSelect });
  if (!p) throw new NotFoundError('Programme not found.');
  return p;
}

// ---------------------------------------------------------------------------
// listProgrammes
// ---------------------------------------------------------------------------

export async function listProgrammes(query: {
  page?: number; pageSize?: number; sortBy?: string; sortOrder?: 'asc' | 'desc';
  search?: string; status?: string; category?: string;
  departmentId?: string; managerId?: string; dateFrom?: Date; dateTo?: Date;
}): Promise<{ programmes: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where: Prisma.ProgrammeWhereInput = {
    ...(query.status ? { lifecycleStatus: query.status as never } : {}),
    ...(query.category ? { category: query.category as never } : {}),
    ...(query.departmentId ? { departmentId: query.departmentId } : {}),
    ...(query.managerId ? { managerId: query.managerId } : {}),
    ...(query.dateFrom || query.dateTo ? {
      startDate: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
    ...(query.search ? {
      OR: [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { programmeRef: { contains: query.search, mode: 'insensitive' } },
      ],
    } : {}),
  };

  const sortField = query.sortBy ?? 'createdAt';
  const [programmes, total] = await prisma.$transaction([
    prisma.programme.findMany({
      where, select: programmeListSelect,
      orderBy: { [sortField]: query.sortOrder ?? 'desc' }, skip, take: pageSize,
    }),
    prisma.programme.count({ where }),
  ]);

  return { programmes, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

// ---------------------------------------------------------------------------
// updateProgramme
// ---------------------------------------------------------------------------

export async function updateProgramme(
  programmeId: string,
  input: Record<string, unknown>,
  updatedById: string
): Promise<object> {
  const existing = await prisma.programme.findUnique({
    where: { id: programmeId },
    select: { id: true, lifecycleStatus: true, name: true, programmeRef: true },
  });
  if (!existing) throw new NotFoundError('Programme not found.');

  const editable: ProgrammeLifecycleStatus[] = ['DRAFT', 'PAUSED'];
  if (!editable.includes(existing.lifecycleStatus)) {
    throw new BusinessRuleError(
      `Cannot edit a programme with status "${existing.lifecycleStatus}". Only DRAFT or PAUSED programmes can be updated.`
    );
  }

  const updateData: Prisma.ProgrammeUpdateInput = {};
  const fields = ['name','description','objectives','programmeType','category','startDate','endDate',
    'departmentId','managerId','targetBeneficiaryCount','implementationNotes','monitoringRequirements',
    'expectedOutcomes','applicationsOpen','applicationOpenDate','applicationCloseDate','notes'];

  for (const f of fields) {
    if (f in input) {
      if (f === 'category') {
        (updateData as Record<string, unknown>)[f] = input[f] ? input[f] : null;
      } else if (f === 'departmentId' || f === 'managerId') {
        (updateData as Record<string, unknown>)[f] = input[f] ?? null;
      } else {
        (updateData as Record<string, unknown>)[f] = input[f];
      }
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const p = await tx.programme.update({ where: { id: programmeId }, data: updateData, select: programmeDetailSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'PROGRAMME_UPDATED',
        entityType: 'Programme',
        entityId: programmeId,
        description: `Programme "${existing.name}" updated`,
        metadata: { programmeRef: existing.programmeRef } as Prisma.InputJsonValue,
      },
    });
    return p;
  });

  return updated;
}

// ---------------------------------------------------------------------------
// transitionProgrammeStatus
// ---------------------------------------------------------------------------

export async function transitionProgrammeStatus(
  programmeId: string,
  newStatus: ProgrammeLifecycleStatus | 'REJECT',
  actorId: string,
  notes?: string | null,
  rejectionReason?: string | null
): Promise<object> {
  const existing = await prisma.programme.findUnique({
    where: { id: programmeId },
    select: { id: true, lifecycleStatus: true, name: true, managerId: true, programmeRef: true },
  });
  if (!existing) throw new NotFoundError('Programme not found.');

  // Handle rejection specially: transitions PENDING_APPROVAL → DRAFT with reason stored
  const isRejection = newStatus === 'REJECT';
  const targetStatus: ProgrammeLifecycleStatus = isRejection ? 'DRAFT' : (newStatus as ProgrammeLifecycleStatus);
  const auditAction = isRejection ? 'REJECTED' : newStatus;

  if (isRejection) {
    if (existing.lifecycleStatus !== 'PENDING_APPROVAL') {
      throw new BusinessRuleError('Only programmes with PENDING_APPROVAL status can be rejected.');
    }
    if (!rejectionReason) throw new BusinessRuleError('A rejection reason is required.');
  } else {
    const allowed = VALID_TRANSITIONS[existing.lifecycleStatus] ?? [];
    if (!allowed.includes(targetStatus)) {
      throw new BusinessRuleError(
        `Cannot transition from ${existing.lifecycleStatus} to ${targetStatus}. Allowed: ${allowed.join(', ') || 'none'}.`
      );
    }
  }

  // Self-approval guard: manager cannot approve their own programme
  // [REQUIRES PADP VALIDATION] — make configurable if policy changes
  if (targetStatus === 'APPROVED' && existing.managerId === actorId) {
    throw new BusinessRuleError(
      'The programme manager cannot approve their own programme. [REQUIRES PADP VALIDATION]'
    );
  }

  const updateData: Prisma.ProgrammeUpdateInput = {
    lifecycleStatus: targetStatus,
    status: mapToLegacyStatus(targetStatus),
  };

  if (targetStatus === 'PENDING_APPROVAL') {
    updateData.submittedBy = { connect: { id: actorId } };
    updateData.submittedAt = new Date();
  }
  if (targetStatus === 'APPROVED' || isRejection) {
    updateData.reviewedBy = { connect: { id: actorId } };
    updateData.reviewedAt = new Date();
    if (isRejection) updateData.rejectionReason = rejectionReason ?? null;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const p = await tx.programme.update({ where: { id: programmeId }, data: updateData, select: programmeDetailSelect });

    await tx.programmeApprovalHistory.create({
      data: {
        programmeId,
        actorId,
        action: auditAction as string,
        fromStatus: existing.lifecycleStatus,
        toStatus: targetStatus,
        notes: notes ?? rejectionReason ?? null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: actorId,
        action: `PROGRAMME_${auditAction}`,
        entityType: 'Programme',
        entityId: programmeId,
        description: `Programme "${existing.name}" status: ${existing.lifecycleStatus} → ${targetStatus}`,
        metadata: { from: existing.lifecycleStatus, to: targetStatus, notes, rejectionReason } as Prisma.InputJsonValue,
      },
    });

    return p;
  });

  // Fire-and-forget notifications after programme transitions
  if (targetStatus === 'APPROVED' || isRejection) {
    void (async () => {
      try {
        const manager = await prisma.user.findUnique({
          where: { id: existing.managerId },
          select: { email: true, fullName: true },
        });
        if (manager?.email) {
          const { notifyProgrammeApproved, notifyProgrammeRejected } = await import('../notifications/notification.service');
          if (targetStatus === 'APPROVED') {
            await notifyProgrammeApproved({
              managerUserId: existing.managerId,
              managerEmail: manager.email,
              managerName: manager.fullName,
              programmeName: existing.name,
              programmeRef: existing.programmeRef ?? programmeId,
              programmeId,
            });
          } else {
            await notifyProgrammeRejected({
              managerUserId: existing.managerId,
              managerEmail: manager.email,
              managerName: manager.fullName,
              programmeName: existing.name,
              programmeRef: existing.programmeRef ?? programmeId,
              rejectionReason: rejectionReason ?? 'No reason provided',
              programmeId,
            });
          }
        }
      } catch (e) {
        svcLog.error({ e }, 'Notification error after programme transition — ignored');
      }
    })();
  }

  return updated;
}

function mapToLegacyStatus(ls: ProgrammeLifecycleStatus): 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' {
  if (ls === 'ACTIVE') return 'ACTIVE';
  if (ls === 'COMPLETED') return 'COMPLETED';
  if (ls === 'CANCELLED') return 'CANCELLED';
  return 'DRAFT';
}

// ---------------------------------------------------------------------------
// getProgrammeHistory
// ---------------------------------------------------------------------------

export async function getProgrammeHistory(programmeId: string): Promise<object[]> {
  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true } });
  if (!p) throw new NotFoundError('Programme not found.');

  return prisma.programmeApprovalHistory.findMany({
    where: { programmeId },
    select: { id: true, action: true, fromStatus: true, toStatus: true, notes: true, createdAt: true, actorId: true },
    orderBy: { createdAt: 'desc' },
  });
}
