/**
 * src/modules/extension/observations.service.ts
 *
 * Field observation management — Phase 6.
 */

import prisma from '../../config/database';
import { NotFoundError, BusinessRuleError, AuthorizationError } from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';

const obsSelect = {
  id: true,
  visitId: true,
  farmerId: true,
  farmId: true,
  officerId: true,
  category: true,
  description: true,
  cropInvolved: true,
  severity: true,
  observedAt: true,
  imageUrl: true,
  createdAt: true,
  updatedAt: true,
  officer: { select: { id: true, fullName: true } },
  visit: { select: { id: true, visitReference: true } },
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
} as const;

async function resolveVisitInScope(visitId: string, scope: GeographicalScope) {
  const geoFilter = buildGeographicalFilter(scope);
  const visit = await prisma.extensionVisit.findFirst({
    where: { id: visitId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, farmerId: true, visitStatus: true },
  });
  if (!visit) throw new AuthorizationError('Extension visit not found within your authorised scope.');
  return visit;
}

export interface CreateObservationInput {
  category: string;
  description: string;
  cropInvolved?: string | null;
  severity?: string | null;
  observedAt?: Date | null;
  imageUrl?: string | null;
  farmId?: string | null;
}

export async function createObservation(
  visitId: string,
  input: CreateObservationInput,
  createdById: string,
  scope: GeographicalScope
): Promise<object> {
  const visit = await resolveVisitInScope(visitId, scope);

  if (input.farmId) {
    const farm = await prisma.farm.findFirst({
      where: { id: input.farmId, farmerId: visit.farmerId },
      select: { id: true },
    });
    if (!farm) throw new BusinessRuleError('Farm does not belong to this visit\'s farmer.');
  }

  const obs = await prisma.$transaction(async (tx) => {
    const created = await tx.fieldObservation.create({
      data: {
        visitId,
        farmerId: visit.farmerId,
        farmId: input.farmId ?? null,
        officerId: createdById,
        category: input.category as never,
        description: input.description,
        cropInvolved: input.cropInvolved ?? null,
        severity: input.severity ? (input.severity as never) : null,
        observedAt: input.observedAt ?? new Date(),
        imageUrl: input.imageUrl ?? null,
      },
      select: obsSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'FIELD_OBSERVATION_CREATED',
        entityType: 'FieldObservation',
        entityId: created.id,
        description: `Field observation recorded for visit ${visitId}`,
        metadata: { visitId, category: input.category } as Prisma.InputJsonValue,
      },
    });

    return created;
  });

  return obs;
}

export async function getObservation(observationId: string, scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const obs = await prisma.fieldObservation.findFirst({
    where: { id: observationId, farmer: { deletedAt: null, ...geoFilter } },
    select: obsSelect,
  });
  if (!obs) throw new NotFoundError('Field observation not found.');
  return obs;
}

export interface ObservationQueryInput {
  page?: number;
  pageSize?: number;
  category?: string;
  severity?: string;
  visitId?: string;
  farmerId?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export async function listObservations(
  query: ObservationQueryInput,
  scope: GeographicalScope
): Promise<{ observations: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;
  const geoFilter = buildGeographicalFilter(scope);

  const where: Prisma.FieldObservationWhereInput = {
    farmer: { deletedAt: null, ...geoFilter },
    ...(query.category ? { category: query.category as never } : {}),
    ...(query.severity ? { severity: query.severity as never } : {}),
    ...(query.visitId ? { visitId: query.visitId } : {}),
    ...(query.farmerId ? { farmerId: query.farmerId } : {}),
    ...(query.dateFrom || query.dateTo ? {
      observedAt: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const [observations, total] = await prisma.$transaction([
    prisma.fieldObservation.findMany({ where, select: obsSelect, orderBy: { observedAt: 'desc' }, skip, take: pageSize }),
    prisma.fieldObservation.count({ where }),
  ]);

  return { observations, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function listVisitObservations(visitId: string, scope: GeographicalScope): Promise<object[]> {
  await resolveVisitInScope(visitId, scope);
  return prisma.fieldObservation.findMany({ where: { visitId }, select: obsSelect, orderBy: { observedAt: 'asc' } });
}

export async function updateObservation(
  observationId: string,
  input: Partial<CreateObservationInput>,
  updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.fieldObservation.findFirst({
    where: { id: observationId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError('Field observation not found.');

  const updateData: Prisma.FieldObservationUpdateInput = {};
  if (input.category !== undefined) updateData.category = input.category as never;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.cropInvolved !== undefined) updateData.cropInvolved = input.cropInvolved;
  if (input.severity !== undefined) updateData.severity = input.severity ? (input.severity as never) : null;
  if (input.observedAt !== undefined) updateData.observedAt = input.observedAt ?? undefined;
  if (input.imageUrl !== undefined) updateData.imageUrl = input.imageUrl;

  const updated = await prisma.$transaction(async (tx) => {
    const obs = await tx.fieldObservation.update({ where: { id: observationId }, data: updateData, select: obsSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'FIELD_OBSERVATION_UPDATED',
        entityType: 'FieldObservation',
        entityId: observationId,
        description: `Field observation ${observationId} updated`,
        metadata: {} as Prisma.InputJsonValue,
      },
    });
    return obs;
  });

  return updated;
}
