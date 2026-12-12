/**
 * src/modules/farmers/farms.service.ts
 *
 * Farm management service.
 *
 * A farmer may own or operate multiple farms.
 * Each farm may be in a different cell from the farmer's residential cell.
 * Farm locations are validated against the officer's geographical scope.
 */

import prisma from '../../config/database';
import {
  NotFoundError,
  BusinessRuleError,
  AuthorizationError,
} from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';

export interface CreateFarmInput {
  name?: string | null;
  cellId?: string | null;
  villageId?: string | null;
  landSizeHa?: number | null;
  landSizeUnit?: string;
  landOwnership?: string;
  gpsLatitude?: number | null;
  gpsLongitude?: number | null;
  primaryCrop?: string | null;
  farmingActivities?: string | null;
  soilType?: string | null;
  irrigated?: boolean;
  description?: string | null;
}

export interface UpdateFarmInput extends Partial<CreateFarmInput> {
  isActive?: boolean;
}

const farmSelect = {
  id: true,
  farmerId: true,
  name: true,
  cellId: true,
  villageId: true,
  landSizeHa: true,
  landSizeUnit: true,
  landOwnership: true,
  gpsLatitude: true,
  gpsLongitude: true,
  primaryCrop: true,
  farmingActivities: true,
  soilType: true,
  irrigated: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  cell: { select: { id: true, name: true } },
  village: { select: { id: true, name: true } },
  farmCrops: {
    select: {
      id: true,
      cultivatedAreaHa: true,
      areaUnit: true,
      plantingSeason: true,
      productionPeriod: true,
      notes: true,
      crop: { select: { id: true, name: true, code: true, category: true } },
    },
  },
} as const;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function resolveFarmerOwnership(
  farmerId: string,
  scope: GeographicalScope
): Promise<{ id: string }> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, isActive: true, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new NotFoundError('Farmer not found within your authorised scope.');
  return farmer;
}

// ---------------------------------------------------------------------------
// createFarm
// ---------------------------------------------------------------------------

export async function createFarm(
  farmerId: string,
  input: CreateFarmInput,
  createdById: string,
  scope: GeographicalScope
): Promise<object> {
  await resolveFarmerOwnership(farmerId, scope);

  // If a cellId is provided for the farm, it must be in scope
  if (input.cellId) {
    const geoFilter = buildGeographicalFilter(scope);
    const cell = await prisma.cell.findFirst({
      where: { id: input.cellId, isActive: true, ...geoFilter },
      select: { id: true },
    });
    if (!cell) {
      throw new AuthorizationError(
        'The farm cell is outside your authorised scope, or does not exist.'
      );
    }

    if (input.villageId) {
      const village = await prisma.village.findFirst({
        where: { id: input.villageId, cellId: input.cellId, isActive: true },
        select: { id: true },
      });
      if (!village) {
        throw new BusinessRuleError(
          'The selected village does not belong to the selected cell.'
        );
      }
    }
  }

  const farm = await prisma.$transaction(async (tx) => {
    const newFarm = await tx.farm.create({
      data: {
        farmerId,
        name: input.name ?? null,
        cellId: input.cellId ?? null,
        villageId: input.villageId ?? null,
        landSizeHa: input.landSizeHa ?? null,
        landSizeUnit: (input.landSizeUnit ?? 'HECTARES') as never,
        landOwnership: (input.landOwnership ?? 'OWNED') as never,
        gpsLatitude: input.gpsLatitude ?? null,
        gpsLongitude: input.gpsLongitude ?? null,
        primaryCrop: input.primaryCrop ?? null,
        farmingActivities: input.farmingActivities ?? null,
        soilType: input.soilType ?? null,
        irrigated: input.irrigated ?? false,
        description: input.description ?? null,
      },
      select: farmSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'FARM_CREATED',
        entityType: 'Farm',
        entityId: newFarm.id,
        description: `Farm created for farmer`,
        metadata: {
          farmId: newFarm.id,
          farmerId,
          cellId: input.cellId,
        },
      },
    });

    return newFarm;
  });

  return farm;
}

// ---------------------------------------------------------------------------
// getFarm
// ---------------------------------------------------------------------------

export async function getFarm(
  farmerId: string,
  farmId: string,
  scope: GeographicalScope
): Promise<object> {
  await resolveFarmerOwnership(farmerId, scope);

  const farm = await prisma.farm.findFirst({
    where: { id: farmId, farmerId },
    select: farmSelect,
  });

  if (!farm) throw new NotFoundError('Farm not found.');
  return farm;
}

// ---------------------------------------------------------------------------
// listFarmerFarms
// ---------------------------------------------------------------------------

export async function listFarmerFarms(
  farmerId: string,
  scope: GeographicalScope
): Promise<object[]> {
  await resolveFarmerOwnership(farmerId, scope);

  return prisma.farm.findMany({
    where: { farmerId },
    select: farmSelect,
    orderBy: { createdAt: 'asc' },
  });
}

// ---------------------------------------------------------------------------
// updateFarm
// ---------------------------------------------------------------------------

export async function updateFarm(
  farmerId: string,
  farmId: string,
  input: UpdateFarmInput,
  updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  await resolveFarmerOwnership(farmerId, scope);

  const existing = await prisma.farm.findFirst({
    where: { id: farmId, farmerId },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError('Farm not found.');

  if (input.cellId) {
    const geoFilter = buildGeographicalFilter(scope);
    const cell = await prisma.cell.findFirst({
      where: { id: input.cellId, isActive: true, ...geoFilter },
      select: { id: true },
    });
    if (!cell) {
      throw new AuthorizationError('The farm cell is outside your authorised scope.');
    }
  }

  const updateData: Prisma.FarmUpdateInput = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.cellId !== undefined) updateData.cell = input.cellId ? { connect: { id: input.cellId } } : { disconnect: true };
  if (input.villageId !== undefined) {
    if (input.villageId) {
      updateData.village = { connect: { id: input.villageId } };
    } else {
      updateData.village = { disconnect: true };
    }
  }
  if (input.landSizeHa !== undefined) updateData.landSizeHa = input.landSizeHa !== null ? input.landSizeHa : null;
  if (input.landSizeUnit !== undefined) updateData.landSizeUnit = input.landSizeUnit as never;
  if (input.landOwnership !== undefined) updateData.landOwnership = input.landOwnership as never;
  if (input.gpsLatitude !== undefined) updateData.gpsLatitude = input.gpsLatitude !== null ? input.gpsLatitude : null;
  if (input.gpsLongitude !== undefined) updateData.gpsLongitude = input.gpsLongitude !== null ? input.gpsLongitude : null;
  if (input.primaryCrop !== undefined) updateData.primaryCrop = input.primaryCrop;
  if (input.farmingActivities !== undefined) updateData.farmingActivities = input.farmingActivities;
  if (input.soilType !== undefined) updateData.soilType = input.soilType;
  if (input.irrigated !== undefined) updateData.irrigated = input.irrigated;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  const farm = await prisma.$transaction(async (tx) => {
    const updated = await tx.farm.update({
      where: { id: farmId },
      data: updateData,
      select: farmSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'FARM_UPDATED',
        entityType: 'Farm',
        entityId: farmId,
        description: `Farm ${farmId} updated`,
        metadata: { farmId, farmerId },
      },
    });

    return updated;
  });

  return farm;
}
