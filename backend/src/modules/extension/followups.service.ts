/**
 * src/modules/extension/followups.service.ts
 *
 * Extension follow-up management — Phase 6.
 */

import prisma from '../../config/database';
import { NotFoundError, BusinessRuleError, AuthorizationError } from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';
import { generateFollowUpRef } from './extension.ref';

const fupSelect = {
  id: true,
  followUpRef: true,
  farmerId: true,
  visitId: true,
  observationId: true,
  recommendationId: true,
  enquiryId: true,
  officerId: true,
  scheduledDate: true,
  purpose: true,
  status: true,
  notes: true,
  outcome: true,
  completedAt: true,
  previousScheduledDate: true,
  createdAt: true,
  updatedAt: true,
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
  officer: { select: { id: true, fullName: true } },
  visit: { select: { id: true, visitReference: true } },
} as const;

export interface CreateFollowUpInput {
  farmerId: string;
  visitId?: string | null;
  observationId?: string | null;
  recommendationId?: string | null;
  enquiryId?: string | null;
  officerId?: string | null;
  scheduledDate: Date;
  purpose?: string | null;
  notes?: string | null;
}

export async function createFollowUp(
  input: CreateFollowUpInput,
  createdById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: input.farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new AuthorizationError('Farmer not found within your authorised scope.');

  const officerId = input.officerId ?? createdById;

  const fup = await prisma.$transaction(async (tx) => {
    const ref = await generateFollowUpRef(tx);
    const created = await tx.extensionFollowUp.create({
      data: {
        followUpRef: ref,
        farmerId: input.farmerId,
        visitId: input.visitId ?? null,
        observationId: input.observationId ?? null,
        recommendationId: input.recommendationId ?? null,
        enquiryId: input.enquiryId ?? null,
        officerId,
        scheduledDate: input.scheduledDate,
        purpose: input.purpose ?? null,
        status: 'PENDING',
        notes: input.notes ?? null,
      },
      select: fupSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'EXTENSION_FOLLOW_UP_CREATED',
        entityType: 'ExtensionFollowUp',
        entityId: created.id,
        description: `Follow-up ${ref} created`,
        metadata: { followUpRef: ref, farmerId: input.farmerId } as Prisma.InputJsonValue,
      },
    });
    return created;
  });

  return fup;
}

export async function getFollowUp(followUpId: string, scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const fup = await prisma.extensionFollowUp.findFirst({
    where: { id: followUpId, farmer: { deletedAt: null, ...geoFilter } },
    select: fupSelect,
  });
  if (!fup) throw new NotFoundError('Follow-up not found.');
  return fup;
}

export interface FollowUpQueryInput {
  page?: number;
  pageSize?: number;
  status?: string;
  farmerId?: string;
  officerId?: string;
  scheduledDateFrom?: Date;
  scheduledDateTo?: Date;
  overdueOnly?: boolean;
}

export async function listFollowUps(
  query: FollowUpQueryInput,
  scope: GeographicalScope
): Promise<{ followUps: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;
  const geoFilter = buildGeographicalFilter(scope);
  const now = new Date();

  const where: Prisma.ExtensionFollowUpWhereInput = {
    farmer: { deletedAt: null, ...geoFilter },
    ...(query.status ? { status: query.status as never } : {}),
    ...(query.farmerId ? { farmerId: query.farmerId } : {}),
    ...(query.officerId ? { officerId: query.officerId } : {}),
    ...(query.scheduledDateFrom || query.scheduledDateTo ? {
      scheduledDate: {
        ...(query.scheduledDateFrom ? { gte: query.scheduledDateFrom } : {}),
        ...(query.scheduledDateTo ? { lte: query.scheduledDateTo } : {}),
      },
    } : {}),
    ...(query.overdueOnly ? {
      scheduledDate: { lt: now },
      status: { notIn: ['COMPLETED', 'CANCELLED'] },
    } : {}),
  };

  const [followUps, total] = await prisma.$transaction([
    prisma.extensionFollowUp.findMany({ where, select: fupSelect, orderBy: { scheduledDate: 'asc' }, skip, take: pageSize }),
    prisma.extensionFollowUp.count({ where }),
  ]);

  return { followUps, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function updateFollowUp(
  followUpId: string,
  input: { purpose?: string | null; notes?: string | null; scheduledDate?: Date; status?: string },
  updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.extensionFollowUp.findFirst({
    where: { id: followUpId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, followUpRef: true, status: true },
  });
  if (!existing) throw new NotFoundError('Follow-up not found.');
  if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
    throw new BusinessRuleError(`Cannot update a ${existing.status.toLowerCase()} follow-up.`);
  }

  const updateData: Prisma.ExtensionFollowUpUpdateInput = {};
  if (input.purpose !== undefined) updateData.purpose = input.purpose;
  if (input.notes !== undefined) updateData.notes = input.notes;
  if (input.scheduledDate !== undefined) updateData.scheduledDate = input.scheduledDate;
  if (input.status !== undefined) updateData.status = input.status as never;

  const updated = await prisma.$transaction(async (tx) => {
    const fup = await tx.extensionFollowUp.update({ where: { id: followUpId }, data: updateData, select: fupSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'EXTENSION_FOLLOW_UP_UPDATED',
        entityType: 'ExtensionFollowUp',
        entityId: followUpId,
        description: `Follow-up ${existing.followUpRef} updated`,
        metadata: { followUpRef: existing.followUpRef } as Prisma.InputJsonValue,
      },
    });
    return fup;
  });
  return updated;
}

export async function completeFollowUp(
  followUpId: string,
  outcome: string,
  updatedById: string,
  scope: GeographicalScope,
  completedAt?: Date | null
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.extensionFollowUp.findFirst({
    where: { id: followUpId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, followUpRef: true, status: true },
  });
  if (!existing) throw new NotFoundError('Follow-up not found.');
  if (existing.status === 'COMPLETED') throw new BusinessRuleError('Follow-up is already completed.');
  if (existing.status === 'CANCELLED') throw new BusinessRuleError('Cannot complete a cancelled follow-up.');

  const updated = await prisma.$transaction(async (tx) => {
    const fup = await tx.extensionFollowUp.update({
      where: { id: followUpId },
      data: { status: 'COMPLETED', outcome, completedAt: completedAt ?? new Date() },
      select: fupSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'EXTENSION_FOLLOW_UP_COMPLETED',
        entityType: 'ExtensionFollowUp',
        entityId: followUpId,
        description: `Follow-up ${existing.followUpRef} completed`,
        metadata: { followUpRef: existing.followUpRef } as Prisma.InputJsonValue,
      },
    });
    return fup;
  });
  return updated;
}

export async function rescheduleFollowUp(
  followUpId: string,
  newScheduledDate: Date,
  updatedById: string,
  scope: GeographicalScope,
  notes?: string | null
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.extensionFollowUp.findFirst({
    where: { id: followUpId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, followUpRef: true, status: true, scheduledDate: true },
  });
  if (!existing) throw new NotFoundError('Follow-up not found.');
  if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
    throw new BusinessRuleError(`Cannot reschedule a ${existing.status.toLowerCase()} follow-up.`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const fup = await tx.extensionFollowUp.update({
      where: { id: followUpId },
      data: {
        previousScheduledDate: existing.scheduledDate,
        scheduledDate: newScheduledDate,
        status: 'RESCHEDULED',
        ...(notes ? { notes } : {}),
      },
      select: fupSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'EXTENSION_FOLLOW_UP_RESCHEDULED',
        entityType: 'ExtensionFollowUp',
        entityId: followUpId,
        description: `Follow-up ${existing.followUpRef} rescheduled`,
        metadata: {
          followUpRef: existing.followUpRef,
          previousDate: existing.scheduledDate.toISOString(),
          newDate: newScheduledDate.toISOString(),
        } as Prisma.InputJsonValue,
      },
    });
    return fup;
  });
  return updated;
}
