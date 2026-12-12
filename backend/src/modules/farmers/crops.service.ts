/**
 * src/modules/farmers/crops.service.ts
 *
 * Crop catalogue and farm-crop association service.
 *
 * The crop catalogue is institution-wide (not scoped geographically).
 * Farm-crop associations link catalogue entries to specific farm records.
 */

import prisma from '../../config/database';
import {
  NotFoundError,
  ConflictError,
} from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';

// ---------------------------------------------------------------------------
// Crop catalogue
// ---------------------------------------------------------------------------

export interface CreateCropInput {
  name: string;
  code: string;
  category: string;
  description?: string | null;
}

export interface UpdateCropInput {
  name?: string;
  category?: string;
  description?: string | null;
  isActive?: boolean;
}

const cropSelect = {
  id: true,
  name: true,
  code: true,
  category: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function createCrop(input: CreateCropInput, createdById: string): Promise<object> {
  const existing = await prisma.crop.findFirst({
    where: { OR: [{ name: { equals: input.name, mode: 'insensitive' } }, { code: input.code }] },
    select: { id: true },
  });
  if (existing) throw new ConflictError('A crop with this name or code already exists.');

  const crop = await prisma.$transaction(async (tx) => {
    const newCrop = await tx.crop.create({
      data: {
        name: input.name,
        code: input.code.toUpperCase(),
        category: input.category as never,
        description: input.description ?? null,
      },
      select: cropSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'CROP_CREATED',
        entityType: 'Crop',
        entityId: newCrop.id,
        description: `Crop catalogue entry created: ${newCrop.name}`,
        metadata: { cropCode: newCrop.code, category: newCrop.category },
      },
    });

    return newCrop;
  });

  return crop;
}

export async function updateCrop(
  cropId: string,
  input: UpdateCropInput,
  updatedById: string
): Promise<object> {
  const existing = await prisma.crop.findUnique({ where: { id: cropId }, select: { id: true, name: true } });
  if (!existing) throw new NotFoundError('Crop not found.');

  const updateData: Prisma.CropUpdateInput = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.category !== undefined) updateData.category = input.category as never;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  const crop = await prisma.$transaction(async (tx) => {
    const updated = await tx.crop.update({ where: { id: cropId }, data: updateData, select: cropSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'CROP_UPDATED',
        entityType: 'Crop',
        entityId: cropId,
        description: `Crop ${existing.name} updated`,
        metadata: {},
      },
    });
    return updated;
  });

  return crop;
}

export async function listCrops(
  query: { category?: string; search?: string; isActive?: boolean; page?: number; pageSize?: number }
): Promise<{ crops: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 50;
  const skip = (page - 1) * pageSize;

  const where: Prisma.CropWhereInput = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : { isActive: true }),
    ...(query.category ? { category: query.category as never } : {}),
    ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
  };

  const [crops, total] = await prisma.$transaction([
    prisma.crop.findMany({ where, select: cropSelect, orderBy: { name: 'asc' }, skip, take: pageSize }),
    prisma.crop.count({ where }),
  ]);

  return { crops, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getCrop(cropId: string): Promise<object> {
  const crop = await prisma.crop.findUnique({ where: { id: cropId }, select: cropSelect });
  if (!crop) throw new NotFoundError('Crop not found.');
  return crop;
}

// ---------------------------------------------------------------------------
// Farm-crop associations
// ---------------------------------------------------------------------------

export interface AddFarmCropInput {
  farmId: string;
  cropId: string;
  cultivatedAreaHa?: number | null;
  areaUnit?: string;
  plantingSeason?: string | null;
  productionPeriod?: string | null;
  notes?: string | null;
}

export interface UpdateFarmCropInput {
  cultivatedAreaHa?: number | null;
  areaUnit?: string;
  plantingSeason?: string | null;
  productionPeriod?: string | null;
  notes?: string | null;
}

const farmCropSelect = {
  id: true,
  farmId: true,
  cultivatedAreaHa: true,
  areaUnit: true,
  plantingSeason: true,
  productionPeriod: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  crop: { select: { id: true, name: true, code: true, category: true } },
  farm: { select: { id: true, name: true } },
} as const;

export async function addFarmCrop(
  farmerId: string,
  input: AddFarmCropInput,
  createdById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new NotFoundError('Farmer not found within your authorised scope.');

  const farm = await prisma.farm.findFirst({
    where: { id: input.farmId, farmerId },
    select: { id: true },
  });
  if (!farm) throw new NotFoundError('Farm not found for this farmer.');

  const crop = await prisma.crop.findUnique({ where: { id: input.cropId }, select: { id: true, name: true, isActive: true } });
  if (!crop) throw new NotFoundError('Crop not found in catalogue.');
  if (!crop.isActive) throw new NotFoundError('This crop is no longer active in the catalogue.');

  const existing = await prisma.farmCrop.findUnique({
    where: { farmId_cropId: { farmId: input.farmId, cropId: input.cropId } },
    select: { id: true },
  });
  if (existing) throw new ConflictError('This crop is already associated with the selected farm.');

  const farmCrop = await prisma.$transaction(async (tx) => {
    const created = await tx.farmCrop.create({
      data: {
        farmId: input.farmId,
        cropId: input.cropId,
        cultivatedAreaHa: input.cultivatedAreaHa ?? null,
        areaUnit: (input.areaUnit ?? 'HECTARES') as never,
        plantingSeason: input.plantingSeason ?? null,
        productionPeriod: input.productionPeriod ?? null,
        notes: input.notes ?? null,
      },
      select: farmCropSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'FARM_CROP_ADDED',
        entityType: 'FarmCrop',
        entityId: created.id,
        description: `Crop ${crop.name} added to farm`,
        metadata: { farmId: input.farmId, farmerId, cropId: input.cropId },
      },
    });

    return created;
  });

  return farmCrop;
}

export async function updateFarmCrop(
  farmerId: string,
  farmCropId: string,
  input: UpdateFarmCropInput,
  _updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new NotFoundError('Farmer not found within your authorised scope.');

  const existing = await prisma.farmCrop.findFirst({
    where: { id: farmCropId, farm: { farmerId } },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError('Farm crop association not found.');

  const updated = await prisma.farmCrop.update({
    where: { id: farmCropId },
    data: {
      cultivatedAreaHa: input.cultivatedAreaHa !== undefined ? input.cultivatedAreaHa : undefined,
      areaUnit: input.areaUnit !== undefined ? (input.areaUnit as never) : undefined,
      plantingSeason: input.plantingSeason !== undefined ? input.plantingSeason : undefined,
      productionPeriod: input.productionPeriod !== undefined ? input.productionPeriod : undefined,
      notes: input.notes !== undefined ? input.notes : undefined,
    },
    select: farmCropSelect,
  });

  return updated;
}

export async function removeFarmCrop(
  farmerId: string,
  farmCropId: string,
  removedById: string,
  scope: GeographicalScope
): Promise<void> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new NotFoundError('Farmer not found within your authorised scope.');

  const existing = await prisma.farmCrop.findFirst({
    where: { id: farmCropId, farm: { farmerId } },
    select: { id: true, cropId: true },
  });
  if (!existing) throw new NotFoundError('Farm crop association not found.');

  await prisma.$transaction(async (tx) => {
    await tx.farmCrop.delete({ where: { id: farmCropId } });

    await tx.auditLog.create({
      data: {
        userId: removedById,
        action: 'FARM_CROP_REMOVED',
        entityType: 'FarmCrop',
        entityId: farmCropId,
        description: `Crop association removed from farm`,
        metadata: { farmerId, cropId: existing.cropId },
      },
    });
  });
}

export async function listFarmerCrops(
  farmerId: string,
  scope: GeographicalScope
): Promise<object[]> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new NotFoundError('Farmer not found.');

  return prisma.farmCrop.findMany({
    where: { farm: { farmerId } },
    select: farmCropSelect,
    orderBy: { createdAt: 'asc' },
  });
}
