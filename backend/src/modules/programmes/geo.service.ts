/**
 * src/modules/programmes/geo.service.ts
 *
 * Programme geographical targeting — Phase 7.
 */

import prisma from '../../config/database';
import { NotFoundError, ConflictError, BusinessRuleError } from '../../common/errors/AppError';
import type { Prisma } from '@prisma/client';

const targetSelect = {
  id: true, programmeId: true, zoneId: true, blockId: true, cellId: true, villageId: true, createdAt: true,
  zone:  { select: { id: true, name: true } },
  block: { select: { id: true, name: true } },
  cell:  { select: { id: true, name: true } },
} as const;

async function resolveProgramme(programmeId: string) {
  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true, lifecycleStatus: true } });
  if (!p) throw new NotFoundError('Programme not found.');
  return p;
}

export async function addGeographicalTarget(
  programmeId: string,
  input: { zoneId?: string | null; blockId?: string | null; cellId?: string | null; villageId?: string | null },
  actorId: string
): Promise<object> {
  await resolveProgramme(programmeId);

  // Validate parent-child consistency
  if (input.blockId) {
    const block = await prisma.block.findUnique({ where: { id: input.blockId }, select: { zoneId: true } });
    if (!block) throw new BusinessRuleError('Block not found.');
    if (input.zoneId && block.zoneId !== input.zoneId) {
      throw new BusinessRuleError('The selected block does not belong to the selected zone.');
    }
  }
  if (input.cellId) {
    const cell = await prisma.cell.findUnique({ where: { id: input.cellId }, select: { blockId: true } });
    if (!cell) throw new BusinessRuleError('Cell not found.');
    if (input.blockId && cell.blockId !== input.blockId) {
      throw new BusinessRuleError('The selected cell does not belong to the selected block.');
    }
  }

  // Prevent duplicate
  const existing = await prisma.programmeGeographicalTarget.findFirst({
    where: {
      programmeId,
      zoneId: input.zoneId ?? null,
      blockId: input.blockId ?? null,
      cellId: input.cellId ?? null,
      villageId: input.villageId ?? null,
    },
    select: { id: true },
  });
  if (existing) throw new ConflictError('This geographical target is already assigned to the programme.');

  const target = await prisma.$transaction(async (tx) => {
    const created = await tx.programmeGeographicalTarget.create({
      data: {
        programmeId,
        zoneId: input.zoneId ?? null,
        blockId: input.blockId ?? null,
        cellId: input.cellId ?? null,
        villageId: input.villageId ?? null,
      },
      select: targetSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: actorId, action: 'PROGRAMME_GEO_TARGET_ADDED',
        entityType: 'ProgrammeGeographicalTarget', entityId: created.id,
        description: `Geographical target added to programme`,
        metadata: { programmeId, zoneId: input.zoneId, blockId: input.blockId, cellId: input.cellId } as Prisma.InputJsonValue,
      },
    });
    return created;
  });

  return target;
}

export async function listGeographicalTargets(programmeId: string): Promise<object[]> {
  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true } });
  if (!p) throw new NotFoundError('Programme not found.');

  return prisma.programmeGeographicalTarget.findMany({
    where: { programmeId }, select: targetSelect, orderBy: { createdAt: 'asc' },
  });
}

export async function removeGeographicalTarget(
  programmeId: string, targetId: string, actorId: string
): Promise<void> {
  const target = await prisma.programmeGeographicalTarget.findFirst({
    where: { id: targetId, programmeId }, select: { id: true },
  });
  if (!target) throw new NotFoundError('Geographical target not found.');

  await prisma.$transaction(async (tx) => {
    await tx.programmeGeographicalTarget.delete({ where: { id: targetId } });
    await tx.auditLog.create({
      data: {
        userId: actorId, action: 'PROGRAMME_GEO_TARGET_REMOVED',
        entityType: 'ProgrammeGeographicalTarget', entityId: targetId,
        description: `Geographical target removed from programme`,
        metadata: { programmeId } as Prisma.InputJsonValue,
      },
    });
  });
}
