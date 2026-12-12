/**
 * src/modules/programmes/eligibility.service.ts
 *
 * Eligibility criteria management and evaluation — Phase 7.
 * Eligibility is ALWAYS evaluated on the backend from authoritative farmer records.
 * Frontend-supplied results are never trusted.
 */

import prisma from '../../config/database';
import { NotFoundError } from '../../common/errors/AppError';
import { Prisma } from '@prisma/client';

const criteriaSelect = {
  id: true, programmeId: true, requireVerifiedFarmer: true,
  minFarmSizeHa: true, maxFarmSizeHa: true, requiredZoneIds: true,
  requiredCellIds: true, requiredCropCodes: true, requiredGroupIds: true,
  additionalRequirements: true, createdAt: true, updatedAt: true,
} as const;

export interface EligibilityCriteriaInput {
  requireVerifiedFarmer?: boolean;
  minFarmSizeHa?: number | null;
  maxFarmSizeHa?: number | null;
  requiredZoneIds?: string[] | null;
  requiredCellIds?: string[] | null;
  requiredCropCodes?: string[] | null;
  requiredGroupIds?: string[] | null;
  additionalRequirements?: string | null;
}

export async function upsertEligibilityCriteria(
  programmeId: string,
  input: EligibilityCriteriaInput,
  actorId: string
): Promise<object> {
  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true } });
  if (!p) throw new NotFoundError('Programme not found.');

  const criteria = await prisma.$transaction(async (tx) => {
    const upserted = await tx.programmeEligibilityCriteria.upsert({
      where: { programmeId },
      create: {
        programmeId,
        requireVerifiedFarmer: input.requireVerifiedFarmer ?? false,
        minFarmSizeHa: input.minFarmSizeHa ?? null,
        maxFarmSizeHa: input.maxFarmSizeHa ?? null,
        requiredZoneIds: (input.requiredZoneIds ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        requiredCellIds: (input.requiredCellIds ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        requiredCropCodes: (input.requiredCropCodes ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        requiredGroupIds: (input.requiredGroupIds ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        additionalRequirements: input.additionalRequirements ?? null,
      },
      update: {
        requireVerifiedFarmer: input.requireVerifiedFarmer,
        minFarmSizeHa: input.minFarmSizeHa,
        maxFarmSizeHa: input.maxFarmSizeHa,
        requiredZoneIds: (input.requiredZoneIds ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        requiredCellIds: (input.requiredCellIds ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        requiredCropCodes: (input.requiredCropCodes ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        requiredGroupIds: (input.requiredGroupIds ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        additionalRequirements: input.additionalRequirements,
      },
      select: criteriaSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: actorId, action: 'PROGRAMME_ELIGIBILITY_UPDATED',
        entityType: 'ProgrammeEligibilityCriteria', entityId: upserted.id,
        description: `Eligibility criteria updated for programme`,
        metadata: { programmeId } as Prisma.InputJsonValue,
      },
    });

    return upserted;
  });

  return criteria;
}

export async function getEligibilityCriteria(programmeId: string): Promise<object | null> {
  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true } });
  if (!p) throw new NotFoundError('Programme not found.');

  return prisma.programmeEligibilityCriteria.findUnique({ where: { programmeId }, select: criteriaSelect });
}

// ---------------------------------------------------------------------------
// evaluateEligibility
// Evaluates farmer eligibility against programme criteria.
// Returns the result and reasons — NEVER trusts frontend input.
// ---------------------------------------------------------------------------

export interface EligibilityEvaluation {
  result: 'ELIGIBLE' | 'INELIGIBLE' | 'REQUIRES_REVIEW';
  reasons: string[];
  farmerId: string;
  programmeId: string;
}

export async function evaluateEligibility(
  programmeId: string,
  farmerId: string
): Promise<EligibilityEvaluation> {
  const programme = await prisma.programme.findUnique({
    where: { id: programmeId },
    select: { id: true, lifecycleStatus: true },
  });
  if (!programme) throw new NotFoundError('Programme not found.');

  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null },
    select: {
      id: true,
      verificationStatus: true,
      cellId: true,
      zoneId: true,
      farms: {
        where: { isActive: true },
        select: {
          landSizeHa: true,
          farmCrops: { select: { crop: { select: { code: true } } } },
        },
      },
      groupMemberships: { where: { leftAt: null }, select: { groupId: true } },
    },
  });
  if (!farmer) throw new NotFoundError('Farmer not found.');

  const criteria = await prisma.programmeEligibilityCriteria.findUnique({ where: { programmeId } });

  // No criteria defined — everyone is eligible
  if (!criteria) {
    return { result: 'ELIGIBLE', reasons: ['No eligibility criteria defined for this programme.'], farmerId, programmeId };
  }

  const reasons: string[] = [];
  let result: 'ELIGIBLE' | 'INELIGIBLE' | 'REQUIRES_REVIEW' = 'ELIGIBLE';

  // 1. Verification status
  if (criteria.requireVerifiedFarmer && farmer.verificationStatus !== 'VERIFIED') {
    reasons.push(`Farmer profile must be verified. Current status: ${farmer.verificationStatus}.`);
    result = 'INELIGIBLE';
  }

  // 2. Zone restriction
  if (criteria.requiredZoneIds && Array.isArray(criteria.requiredZoneIds) && (criteria.requiredZoneIds as string[]).length > 0) {
    if (!farmer.zoneId || !(criteria.requiredZoneIds as string[]).includes(farmer.zoneId)) {
      reasons.push('Farmer is not in a required zone for this programme.');
      result = 'INELIGIBLE';
    }
  }

  // 3. Cell restriction
  if (criteria.requiredCellIds && Array.isArray(criteria.requiredCellIds) && (criteria.requiredCellIds as string[]).length > 0) {
    if (!farmer.cellId || !(criteria.requiredCellIds as string[]).includes(farmer.cellId)) {
      reasons.push('Farmer is not in a required cell for this programme.');
      result = 'INELIGIBLE';
    }
  }

  // 4. Farm size
  const totalFarmSize = farmer.farms.reduce((sum, f) => sum + Number(f.landSizeHa ?? 0), 0);
  if (criteria.minFarmSizeHa !== null && criteria.minFarmSizeHa !== undefined) {
    if (totalFarmSize < Number(criteria.minFarmSizeHa)) {
      reasons.push(`Total farm size (${totalFarmSize.toFixed(2)} ha) is below minimum (${criteria.minFarmSizeHa} ha).`);
      result = 'INELIGIBLE';
    }
  }
  if (criteria.maxFarmSizeHa !== null && criteria.maxFarmSizeHa !== undefined) {
    if (totalFarmSize > Number(criteria.maxFarmSizeHa)) {
      reasons.push(`Total farm size (${totalFarmSize.toFixed(2)} ha) exceeds maximum (${criteria.maxFarmSizeHa} ha).`);
      result = 'INELIGIBLE';
    }
  }

  // 5. Crop requirements
  if (criteria.requiredCropCodes && Array.isArray(criteria.requiredCropCodes) && (criteria.requiredCropCodes as string[]).length > 0) {
    const farmerCropCodes = farmer.farms.flatMap((f) => f.farmCrops.map((fc) => fc.crop.code));
    const hasRequired = (criteria.requiredCropCodes as string[]).some((c) => farmerCropCodes.includes(c));
    if (!hasRequired) {
      reasons.push('Farmer does not cultivate any of the required crops for this programme.');
      result = 'INELIGIBLE';
    }
  }

  // 6. Group membership
  if (criteria.requiredGroupIds && Array.isArray(criteria.requiredGroupIds) && (criteria.requiredGroupIds as string[]).length > 0) {
    const farmerGroupIds = farmer.groupMemberships.map((m) => m.groupId);
    const hasGroup = (criteria.requiredGroupIds as string[]).some((g) => farmerGroupIds.includes(g));
    if (!hasGroup) {
      if (farmerGroupIds.length === 0) {
        // Missing info — trigger review rather than outright rejection
        reasons.push('Farmer is not a member of a required farmer group. Review may be needed.');
        if (result === 'ELIGIBLE') result = 'REQUIRES_REVIEW';
      } else {
        reasons.push('Farmer is not a member of any of the required farmer groups.');
        result = 'INELIGIBLE';
      }
    }
  }

  if (result === 'ELIGIBLE' && reasons.length === 0) {
    reasons.push('Farmer meets all defined eligibility criteria.');
  }

  return { result, reasons, farmerId, programmeId };
}
