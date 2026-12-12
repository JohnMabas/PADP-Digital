/**
 * src/modules/extension/visits.service.ts
 *
 * Extension visit management service — Phase 6.
 *
 * Rules:
 *  - Every visit links to a valid farmer within the officer's geographical scope.
 *  - Farm (if supplied) must belong to the farmer.
 *  - Status transitions are validated before applying.
 *  - Completed/Cancelled visits cannot be edited without special handling.
 *  - All writes are wrapped in Prisma transactions with AuditLog entries.
 */

import prisma from '../../config/database';
import { generateVisitRef } from './extension.ref';
import {
  NotFoundError,
  BusinessRuleError,
  AuthorizationError,
} from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma, VisitStatus } from '@prisma/client';
import { logger } from '../../infrastructure/logging';

const svcLog = logger.child({ module: 'visits.service' });

// ---------------------------------------------------------------------------
// Valid status transitions
// ---------------------------------------------------------------------------

const VALID_TRANSITIONS: Record<string, VisitStatus[]> = {
  PLANNED:     ['IN_PROGRESS', 'CANCELLED', 'RESCHEDULED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED', 'RESCHEDULED'],
  RESCHEDULED: ['PLANNED', 'IN_PROGRESS', 'CANCELLED'],
  COMPLETED:   [],
  CANCELLED:   [],
};

// ---------------------------------------------------------------------------
// Select shapes
// ---------------------------------------------------------------------------

const visitListSelect = {
  id: true,
  visitReference: true,
  officerId: true,
  createdById: true,
  farmerId: true,
  farmId: true,
  visitDate: true,
  visitType: true,
  visitStatus: true,
  purposeNotes: true,
  createdAt: true,
  updatedAt: true,
  officer: { select: { id: true, fullName: true, role: true } },
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true, cellId: true } },
} as const;

const visitDetailSelect = {
  id: true,
  visitReference: true,
  officerId: true,
  createdById: true,
  farmerId: true,
  farmId: true,
  visitDate: true,
  visitType: true,
  visitStatus: true,
  purposeNotes: true,
  activitiesDiscussed: true,
  farmerChallenges: true,
  observations: true,
  cropsObserved: true,
  farmCondition: true,
  problemsIdentified: true,
  remarks: true,
  weatherConditions: true,
  gpsLatitude: true,
  gpsLongitude: true,
  originalVisitDate: true,
  createdAt: true,
  updatedAt: true,
  officer: { select: { id: true, fullName: true, role: true } },
  createdBy: { select: { id: true, fullName: true } },
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true, cellId: true, zoneId: true, blockId: true } },
  farm: { select: { id: true, name: true, landSizeHa: true, landSizeUnit: true } },
  _count: { select: { fieldObservations: true, extRecommendations: true, extFollowUps: true } },
} as const;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function resolveFarmerInScope(farmerId: string, scope: GeographicalScope) {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, isActive: true, ...geoFilter },
    select: { id: true, cellId: true },
  });
  if (!farmer) throw new AuthorizationError('Farmer not found within your authorised scope.');
  return farmer;
}

// ---------------------------------------------------------------------------
// createVisit
// ---------------------------------------------------------------------------

export interface CreateVisitInput {
  farmerId: string;
  farmId?: string | null;
  officerId?: string | null;
  visitDate: Date;
  visitType?: string;
  visitStatus?: string;
  purposeNotes?: string | null;
  activitiesDiscussed?: string | null;
  farmerChallenges?: string | null;
  cropsObserved?: string | null;
  farmCondition?: string | null;
  problemsIdentified?: string | null;
  remarks?: string | null;
  weatherConditions?: string | null;
  gpsLatitude?: number | null;
  gpsLongitude?: number | null;
}

export async function createVisit(
  input: CreateVisitInput,
  createdById: string,
  scope: GeographicalScope
): Promise<object> {
  await resolveFarmerInScope(input.farmerId, scope);

  if (input.farmId) {
    const farm = await prisma.farm.findFirst({
      where: { id: input.farmId, farmerId: input.farmerId },
      select: { id: true },
    });
    if (!farm) throw new BusinessRuleError('The selected farm does not belong to this farmer.');
  }

  const officerId = input.officerId ?? createdById;

  const visit = await prisma.$transaction(async (tx) => {
    const visitReference = await generateVisitRef(tx);
    const created = await tx.extensionVisit.create({
      data: {
        visitReference,
        officerId,
        createdById,
        farmerId: input.farmerId,
        farmId: input.farmId ?? null,
        visitDate: input.visitDate,
        visitType: (input.visitType ?? 'SCHEDULED') as never,
        visitStatus: (input.visitStatus ?? 'PLANNED') as VisitStatus,
        purposeNotes: input.purposeNotes ?? null,
        activitiesDiscussed: input.activitiesDiscussed ?? null,
        farmerChallenges: input.farmerChallenges ?? null,
        cropsObserved: input.cropsObserved ?? null,
        farmCondition: input.farmCondition ?? null,
        problemsIdentified: input.problemsIdentified ?? null,
        remarks: input.remarks ?? null,
        weatherConditions: input.weatherConditions ?? null,
        gpsLatitude: input.gpsLatitude ?? null,
        gpsLongitude: input.gpsLongitude ?? null,
      },
      select: visitDetailSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'EXTENSION_VISIT_CREATED',
        entityType: 'ExtensionVisit',
        entityId: created.id,
        description: `Extension visit ${created.visitReference} created`,
        metadata: { visitReference: created.visitReference, farmerId: input.farmerId } as Prisma.InputJsonValue,
      },
    });

    svcLog.info({ visitId: created.id, visitReference: created.visitReference }, 'Visit created');
    return created;
  });

  return visit;
}

// ---------------------------------------------------------------------------
// getVisit
// ---------------------------------------------------------------------------

export async function getVisit(visitId: string, scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const visit = await prisma.extensionVisit.findFirst({
    where: { id: visitId, farmer: { deletedAt: null, ...geoFilter } },
    select: visitDetailSelect,
  });
  if (!visit) throw new NotFoundError('Extension visit not found.');
  return visit;
}

// ---------------------------------------------------------------------------
// listVisits
// ---------------------------------------------------------------------------

export interface VisitQueryInput {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  farmerId?: string;
  officerId?: string;
  visitStatus?: string;
  visitType?: string;
  zoneId?: string;
  blockId?: string;
  cellId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  search?: string;
}

export async function listVisits(
  query: VisitQueryInput,
  scope: GeographicalScope
): Promise<{ visits: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;
  const geoFilter = buildGeographicalFilter(scope);

  const farmerWhere: Prisma.FarmerWhereInput = {
    deletedAt: null,
    ...geoFilter,
    ...(query.farmerId ? { id: query.farmerId } : {}),
    ...(query.cellId ? { cellId: query.cellId } : {}),
    ...(query.blockId ? { blockId: query.blockId } : {}),
    ...(query.zoneId ? { zoneId: query.zoneId } : {}),
  };

  const where: Prisma.ExtensionVisitWhereInput = {
    farmer: farmerWhere,
    ...(query.officerId ? { officerId: query.officerId } : {}),
    ...(query.visitStatus ? { visitStatus: query.visitStatus as VisitStatus } : {}),
    ...(query.visitType ? { visitType: query.visitType as never } : {}),
    ...(query.dateFrom || query.dateTo ? {
      visitDate: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const sortField = query.sortBy ?? 'visitDate';
  const sortOrder = query.sortOrder ?? 'desc';

  const [visits, total] = await prisma.$transaction([
    prisma.extensionVisit.findMany({
      where,
      select: visitListSelect,
      orderBy: { [sortField]: sortOrder },
      skip,
      take: pageSize,
    }),
    prisma.extensionVisit.count({ where }),
  ]);

  return { visits, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

// ---------------------------------------------------------------------------
// updateVisit
// ---------------------------------------------------------------------------

export async function updateVisit(
  visitId: string,
  input: Partial<CreateVisitInput>,
  updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.extensionVisit.findFirst({
    where: { id: visitId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, visitReference: true, visitStatus: true, farmerId: true },
  });
  if (!existing) throw new NotFoundError('Extension visit not found.');

  if (existing.visitStatus === 'COMPLETED' || existing.visitStatus === 'CANCELLED') {
    throw new BusinessRuleError(
      `Cannot edit a ${existing.visitStatus.toLowerCase()} visit. Only status transitions are permitted.`
    );
  }

  const updateData: Prisma.ExtensionVisitUpdateInput = {};
  if (input.visitDate !== undefined) updateData.visitDate = input.visitDate;
  if (input.visitType !== undefined) updateData.visitType = input.visitType as never;
  if (input.farmId !== undefined) {
    if (input.farmId) {
      const farm = await prisma.farm.findFirst({ where: { id: input.farmId, farmerId: existing.farmerId }, select: { id: true } });
      if (!farm) throw new BusinessRuleError('Farm does not belong to this farmer.');
      updateData.farm = { connect: { id: input.farmId } };
    } else {
      updateData.farm = { disconnect: true };
    }
  }
  if (input.officerId !== undefined) updateData.officer = { connect: { id: input.officerId! } };
  if (input.purposeNotes !== undefined) updateData.purposeNotes = input.purposeNotes;
  if (input.activitiesDiscussed !== undefined) updateData.activitiesDiscussed = input.activitiesDiscussed;
  if (input.farmerChallenges !== undefined) updateData.farmerChallenges = input.farmerChallenges;
  if (input.cropsObserved !== undefined) updateData.cropsObserved = input.cropsObserved;
  if (input.farmCondition !== undefined) updateData.farmCondition = input.farmCondition;
  if (input.problemsIdentified !== undefined) updateData.problemsIdentified = input.problemsIdentified;
  if (input.remarks !== undefined) updateData.remarks = input.remarks;
  if (input.weatherConditions !== undefined) updateData.weatherConditions = input.weatherConditions;
  if (input.gpsLatitude !== undefined) updateData.gpsLatitude = input.gpsLatitude;
  if (input.gpsLongitude !== undefined) updateData.gpsLongitude = input.gpsLongitude;

  const updated = await prisma.$transaction(async (tx) => {
    const v = await tx.extensionVisit.update({
      where: { id: visitId },
      data: updateData,
      select: visitDetailSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'EXTENSION_VISIT_UPDATED',
        entityType: 'ExtensionVisit',
        entityId: visitId,
        description: `Extension visit ${existing.visitReference} updated`,
        metadata: { visitReference: existing.visitReference } as Prisma.InputJsonValue,
      },
    });
    return v;
  });

  return updated;
}

// ---------------------------------------------------------------------------
// updateVisitStatus
// ---------------------------------------------------------------------------

export async function updateVisitStatus(
  visitId: string,
  newStatus: VisitStatus,
  updatedById: string,
  scope: GeographicalScope,
  notes?: string | null,
  newVisitDate?: Date | null
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.extensionVisit.findFirst({
    where: { id: visitId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, visitReference: true, visitStatus: true, visitDate: true },
  });
  if (!existing) throw new NotFoundError('Extension visit not found.');

  const allowed = VALID_TRANSITIONS[existing.visitStatus] ?? [];
  if (!allowed.includes(newStatus)) {
    throw new BusinessRuleError(
      `Cannot transition from ${existing.visitStatus} to ${newStatus}. Allowed transitions: ${allowed.join(', ') || 'none'}.`
    );
  }

  const updateData: Prisma.ExtensionVisitUpdateInput = { visitStatus: newStatus };
  if (newStatus === 'RESCHEDULED' && newVisitDate) {
    updateData.originalVisitDate = existing.visitDate;
    updateData.visitDate = newVisitDate;
  }
  if (notes) updateData.remarks = notes;

  const updated = await prisma.$transaction(async (tx) => {
    const v = await tx.extensionVisit.update({ where: { id: visitId }, data: updateData, select: visitDetailSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'EXTENSION_VISIT_STATUS_CHANGED',
        entityType: 'ExtensionVisit',
        entityId: visitId,
        description: `Visit ${existing.visitReference} status: ${existing.visitStatus} → ${newStatus}`,
        metadata: { visitReference: existing.visitReference, from: existing.visitStatus, to: newStatus } as Prisma.InputJsonValue,
      },
    });
    return v;
  });

  return updated;
}

// ---------------------------------------------------------------------------
// listFarmerVisits
// ---------------------------------------------------------------------------

export async function listFarmerVisits(
  farmerId: string,
  scope: GeographicalScope,
  page = 1,
  pageSize = 20
): Promise<{ visits: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  await resolveFarmerInScope(farmerId, scope);
  const skip = (page - 1) * pageSize;

  const [visits, total] = await prisma.$transaction([
    prisma.extensionVisit.findMany({
      where: { farmerId },
      select: visitListSelect,
      orderBy: { visitDate: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.extensionVisit.count({ where: { farmerId } }),
  ]);

  return { visits, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}
