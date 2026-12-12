/**
 * src/modules/programmes/activities.service.ts
 *
 * Programme activities, attendance, and outcomes — Phase 7.
 */

import prisma from '../../config/database';
import { NotFoundError, ConflictError, BusinessRuleError } from '../../common/errors/AppError';
import type { Prisma } from '@prisma/client';

// ---------------------------------------------------------------------------
// ACTIVITIES
// ---------------------------------------------------------------------------

const activitySelect = {
  id: true, programmeId: true, title: true, description: true, activityType: true,
  status: true, scheduledDate: true, actualDate: true, location: true, officerId: true,
  notes: true, outcomes: true, createdAt: true, updatedAt: true,
  programme: { select: { id: true, name: true } },
  officer: { select: { id: true, fullName: true } },
  _count: { select: { attendance: true, programmeOutcomes: true } },
} as const;

export async function createActivity(
  programmeId: string,
  input: {
    title: string; description?: string | null; activityType?: string; scheduledDate: Date;
    actualDate?: Date | null; location?: string | null; officerId?: string | null; notes?: string | null;
  },
  createdById: string
): Promise<object> {
  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true, lifecycleStatus: true } });
  if (!p) throw new NotFoundError('Programme not found.');

  const activity = await prisma.$transaction(async (tx) => {
    const created = await tx.programmeActivity.create({
      data: {
        programmeId,
        title: input.title,
        description: input.description ?? null,
        activityType: (input.activityType ?? 'OTHER') as never,
        status: 'PLANNED',
        scheduledDate: input.scheduledDate,
        actualDate: input.actualDate ?? null,
        location: input.location ?? null,
        officerId: input.officerId ?? createdById,
        notes: input.notes ?? null,
      },
      select: activitySelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById, action: 'PROGRAMME_ACTIVITY_CREATED',
        entityType: 'ProgrammeActivity', entityId: created.id,
        description: `Activity "${created.title}" created for programme`,
        metadata: { programmeId, activityType: input.activityType } as Prisma.InputJsonValue,
      },
    });

    return created;
  });

  return activity;
}

export async function getActivity(activityId: string): Promise<object> {
  const a = await prisma.programmeActivity.findUnique({ where: { id: activityId }, select: activitySelect });
  if (!a) throw new NotFoundError('Activity not found.');
  return a;
}

export async function listProgrammeActivities(
  programmeId: string,
  page = 1,
  pageSize = 20
): Promise<{ activities: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true } });
  if (!p) throw new NotFoundError('Programme not found.');
  const skip = (page - 1) * pageSize;

  const [activities, total] = await prisma.$transaction([
    prisma.programmeActivity.findMany({ where: { programmeId }, select: activitySelect, orderBy: { scheduledDate: 'asc' }, skip, take: pageSize }),
    prisma.programmeActivity.count({ where: { programmeId } }),
  ]);

  return { activities, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function updateActivity(
  activityId: string,
  input: { title?: string; description?: string | null; activityType?: string; scheduledDate?: Date; actualDate?: Date | null; location?: string | null; notes?: string | null; outcomes?: string | null },
  updatedById: string
): Promise<object> {
  const existing = await prisma.programmeActivity.findUnique({ where: { id: activityId }, select: { id: true, status: true } });
  if (!existing) throw new NotFoundError('Activity not found.');
  if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
    throw new BusinessRuleError(`Cannot update a ${existing.status.toLowerCase()} activity.`);
  }

  const updateData: Prisma.ProgrammeActivityUpdateInput = {};
  if (input.title !== undefined) updateData.title = input.title;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.activityType !== undefined) updateData.activityType = input.activityType as never;
  if (input.scheduledDate !== undefined) updateData.scheduledDate = input.scheduledDate;
  if (input.actualDate !== undefined) updateData.actualDate = input.actualDate;
  if (input.location !== undefined) updateData.location = input.location;
  if (input.notes !== undefined) updateData.notes = input.notes;
  if (input.outcomes !== undefined) updateData.outcomes = input.outcomes;

  const updated = await prisma.$transaction(async (tx) => {
    const a = await tx.programmeActivity.update({ where: { id: activityId }, data: updateData, select: activitySelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById, action: 'PROGRAMME_ACTIVITY_UPDATED',
        entityType: 'ProgrammeActivity', entityId: activityId,
        description: `Activity "${a.title}" updated`,
        metadata: {} as Prisma.InputJsonValue,
      },
    });
    return a;
  });

  return updated;
}

export async function updateActivityStatus(
  activityId: string,
  status: string,
  updatedById: string,
  actualDate?: Date | null,
  outcomes?: string | null
): Promise<object> {
  const existing = await prisma.programmeActivity.findUnique({ where: { id: activityId }, select: { id: true, status: true } });
  if (!existing) throw new NotFoundError('Activity not found.');

  const updateData: Prisma.ProgrammeActivityUpdateInput = { status: status as never };
  if (actualDate !== undefined) updateData.actualDate = actualDate;
  if (outcomes !== undefined) updateData.outcomes = outcomes;

  const updated = await prisma.$transaction(async (tx) => {
    const a = await tx.programmeActivity.update({ where: { id: activityId }, data: updateData, select: activitySelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById, action: 'PROGRAMME_ACTIVITY_STATUS_CHANGED',
        entityType: 'ProgrammeActivity', entityId: activityId,
        description: `Activity status: ${existing.status} → ${status}`,
        metadata: { from: existing.status, to: status } as Prisma.InputJsonValue,
      },
    });
    return a;
  });

  return updated;
}

// ---------------------------------------------------------------------------
// ATTENDANCE
// ---------------------------------------------------------------------------

const attendanceSelect = {
  id: true, activityId: true, beneficiaryId: true, status: true, attendanceDate: true,
  recordedById: true, notes: true, createdAt: true, updatedAt: true,
  beneficiary: { select: { id: true, beneficiaryRef: true, farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } } } },
  recordedBy: { select: { id: true, fullName: true } },
} as const;

export async function recordAttendance(
  activityId: string,
  input: { beneficiaryId: string; status?: string; attendanceDate?: Date | null; notes?: string | null },
  recordedById: string
): Promise<object> {
  const activity = await prisma.programmeActivity.findUnique({ where: { id: activityId }, select: { id: true, programmeId: true } });
  if (!activity) throw new NotFoundError('Activity not found.');

  // Validate beneficiary belongs to this programme
  const beneficiary = await prisma.programmeBeneficiary.findFirst({
    where: { id: input.beneficiaryId, programmeId: activity.programmeId },
    select: { id: true },
  });
  if (!beneficiary) throw new NotFoundError('Beneficiary not found in this programme.');

  // Prevent duplicate
  const existing = await prisma.programmeAttendance.findUnique({
    where: { activityId_beneficiaryId: { activityId, beneficiaryId: input.beneficiaryId } },
    select: { id: true },
  });
  if (existing) throw new ConflictError('Attendance already recorded for this beneficiary and activity.');

  const attendance = await prisma.$transaction(async (tx) => {
    const created = await tx.programmeAttendance.create({
      data: {
        activityId,
        beneficiaryId: input.beneficiaryId,
        status: (input.status ?? 'PRESENT') as never,
        attendanceDate: input.attendanceDate ?? new Date(),
        recordedById,
        notes: input.notes ?? null,
      },
      select: attendanceSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: recordedById, action: 'ATTENDANCE_RECORDED',
        entityType: 'ProgrammeAttendance', entityId: created.id,
        description: `Attendance recorded for activity`,
        metadata: { activityId, beneficiaryId: input.beneficiaryId, status: input.status } as Prisma.InputJsonValue,
      },
    });
    return created;
  });

  return attendance;
}

export async function listActivityAttendance(activityId: string): Promise<object[]> {
  const a = await prisma.programmeActivity.findUnique({ where: { id: activityId }, select: { id: true } });
  if (!a) throw new NotFoundError('Activity not found.');
  return prisma.programmeAttendance.findMany({ where: { activityId }, select: attendanceSelect });
}

export async function updateAttendance(
  attendanceId: string,
  input: { status?: string; notes?: string | null },
  _updatedById: string
): Promise<object> {
  const existing = await prisma.programmeAttendance.findUnique({ where: { id: attendanceId }, select: { id: true } });
  if (!existing) throw new NotFoundError('Attendance record not found.');

  const updated = await prisma.programmeAttendance.update({
    where: { id: attendanceId },
    data: {
      ...(input.status !== undefined ? { status: input.status as never } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    },
    select: attendanceSelect,
  });

  return updated;
}

// ---------------------------------------------------------------------------
// OUTCOMES
// ---------------------------------------------------------------------------

const outcomeSelect = {
  id: true, programmeId: true, beneficiaryId: true, activityId: true, category: true,
  description: true, outcomeDate: true, recordedById: true, isVerified: true, verifiedById: true, evidenceRef: true,
  createdAt: true, updatedAt: true,
  beneficiary: { select: { id: true, beneficiaryRef: true } },
  recordedBy: { select: { id: true, fullName: true } },
} as const;

export async function createOutcome(
  beneficiaryId: string,
  input: { activityId?: string | null; category?: string; description: string; outcomeDate: Date; evidenceRef?: string | null },
  recordedById: string
): Promise<object> {
  const beneficiary = await prisma.programmeBeneficiary.findUnique({
    where: { id: beneficiaryId },
    select: { id: true, programmeId: true },
  });
  if (!beneficiary) throw new NotFoundError('Beneficiary not found.');

  const outcome = await prisma.$transaction(async (tx) => {
    const created = await tx.programmeOutcome.create({
      data: {
        programmeId: beneficiary.programmeId,
        beneficiaryId,
        activityId: input.activityId ?? null,
        category: (input.category ?? 'OTHER') as never,
        description: input.description,
        outcomeDate: input.outcomeDate,
        recordedById,
        isVerified: false,
        evidenceRef: input.evidenceRef ?? null,
      },
      select: outcomeSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: recordedById, action: 'PROGRAMME_OUTCOME_CREATED',
        entityType: 'ProgrammeOutcome', entityId: created.id,
        description: `Outcome recorded for beneficiary`,
        metadata: { beneficiaryId, category: input.category } as Prisma.InputJsonValue,
      },
    });
    return created;
  });

  return outcome;
}

export async function listBeneficiaryOutcomes(beneficiaryId: string): Promise<object[]> {
  const b = await prisma.programmeBeneficiary.findUnique({ where: { id: beneficiaryId }, select: { id: true } });
  if (!b) throw new NotFoundError('Beneficiary not found.');
  return prisma.programmeOutcome.findMany({ where: { beneficiaryId }, select: outcomeSelect, orderBy: { outcomeDate: 'desc' } });
}

export async function updateOutcome(
  outcomeId: string,
  input: { category?: string; description?: string; outcomeDate?: Date; isVerified?: boolean; evidenceRef?: string | null },
  updatedById: string
): Promise<object> {
  const existing = await prisma.programmeOutcome.findUnique({ where: { id: outcomeId }, select: { id: true } });
  if (!existing) throw new NotFoundError('Outcome not found.');

  const updateData: Prisma.ProgrammeOutcomeUpdateInput = {};
  if (input.category !== undefined) updateData.category = input.category as never;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.outcomeDate !== undefined) updateData.outcomeDate = input.outcomeDate;
  if (input.evidenceRef !== undefined) updateData.evidenceRef = input.evidenceRef;
  if (input.isVerified !== undefined) {
    updateData.isVerified = input.isVerified;
    if (input.isVerified) {
      updateData.verifiedBy = { connect: { id: updatedById } };
    }
  }

  return prisma.programmeOutcome.update({ where: { id: outcomeId }, data: updateData, select: outcomeSelect });
}
