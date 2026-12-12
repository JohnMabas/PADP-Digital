/**
 * src/modules/extension/recommendations.service.ts
 *
 * Extension recommendations management — Phase 6.
 */

import prisma from '../../config/database';
import { NotFoundError, AuthorizationError } from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';
import { generateRecommendationRef } from './extension.ref';

const recSelect = {
  id: true,
  recommendationRef: true,
  visitId: true,
  observationId: true,
  enquiryId: true,
  farmerId: true,
  officerId: true,
  category: true,
  title: true,
  recommendation: true,
  status: true,
  expectedActionDate: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
  officer: { select: { id: true, fullName: true } },
  visit: { select: { id: true, visitReference: true } },
} as const;

export interface CreateRecommendationInput {
  visitId?: string | null;
  observationId?: string | null;
  enquiryId?: string | null;
  farmerId: string;
  category: string;
  title: string;
  recommendation: string;
  status?: string;
  expectedActionDate?: Date | null;
}

export async function createRecommendation(
  input: CreateRecommendationInput,
  createdById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: input.farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new AuthorizationError('Farmer not found within your authorised scope.');

  const rec = await prisma.$transaction(async (tx) => {
    const ref = await generateRecommendationRef(tx);
    const created = await tx.extensionRecommendation.create({
      data: {
        recommendationRef: ref,
        visitId: input.visitId ?? null,
        observationId: input.observationId ?? null,
        enquiryId: input.enquiryId ?? null,
        farmerId: input.farmerId,
        officerId: createdById,
        category: input.category as never,
        title: input.title,
        recommendation: input.recommendation,
        status: (input.status ?? 'PROVIDED') as never,
        expectedActionDate: input.expectedActionDate ?? null,
      },
      select: recSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'EXTENSION_RECOMMENDATION_CREATED',
        entityType: 'ExtensionRecommendation',
        entityId: created.id,
        description: `Recommendation ${ref} created for farmer`,
        metadata: { recommendationRef: ref, farmerId: input.farmerId } as Prisma.InputJsonValue,
      },
    });
    return created;
  });

  return rec;
}

export async function getRecommendation(recommendationId: string, scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const rec = await prisma.extensionRecommendation.findFirst({
    where: { id: recommendationId, farmer: { deletedAt: null, ...geoFilter } },
    select: recSelect,
  });
  if (!rec) throw new NotFoundError('Recommendation not found.');
  return rec;
}

export interface RecQueryInput {
  page?: number;
  pageSize?: number;
  status?: string;
  category?: string;
  farmerId?: string;
  officerId?: string;
}

export async function listRecommendations(
  query: RecQueryInput,
  scope: GeographicalScope
): Promise<{ recommendations: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;
  const geoFilter = buildGeographicalFilter(scope);

  const where: Prisma.ExtensionRecommendationWhereInput = {
    farmer: { deletedAt: null, ...geoFilter },
    ...(query.status ? { status: query.status as never } : {}),
    ...(query.category ? { category: query.category as never } : {}),
    ...(query.farmerId ? { farmerId: query.farmerId } : {}),
    ...(query.officerId ? { officerId: query.officerId } : {}),
  };

  const [recommendations, total] = await prisma.$transaction([
    prisma.extensionRecommendation.findMany({ where, select: recSelect, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.extensionRecommendation.count({ where }),
  ]);

  return { recommendations, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function updateRecommendation(
  recommendationId: string,
  input: { title?: string; recommendation?: string; status?: string; expectedActionDate?: Date | null; completedAt?: Date | null },
  updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.extensionRecommendation.findFirst({
    where: { id: recommendationId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, recommendationRef: true },
  });
  if (!existing) throw new NotFoundError('Recommendation not found.');

  const updateData: Prisma.ExtensionRecommendationUpdateInput = {};
  if (input.title !== undefined) updateData.title = input.title;
  if (input.recommendation !== undefined) updateData.recommendation = input.recommendation;
  if (input.expectedActionDate !== undefined) updateData.expectedActionDate = input.expectedActionDate ?? undefined;
  if (input.status !== undefined) {
    updateData.status = input.status as never;
    if (input.status === 'COMPLETED' && !input.completedAt) updateData.completedAt = new Date();
  }
  if (input.completedAt !== undefined) updateData.completedAt = input.completedAt ?? undefined;

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.extensionRecommendation.update({ where: { id: recommendationId }, data: updateData, select: recSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'EXTENSION_RECOMMENDATION_UPDATED',
        entityType: 'ExtensionRecommendation',
        entityId: recommendationId,
        description: `Recommendation ${existing.recommendationRef} updated`,
        metadata: { recommendationRef: existing.recommendationRef } as Prisma.InputJsonValue,
      },
    });
    return rec;
  });

  return updated;
}
