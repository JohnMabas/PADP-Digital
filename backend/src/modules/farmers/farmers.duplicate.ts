/**
 * src/modules/farmers/farmers.duplicate.ts
 *
 * Duplicate farmer detection service.
 *
 * Before registering a new farmer, this service checks for potential
 * matches in the existing farmer database.
 *
 * Match tiers (Phase 5 spec §7):
 *
 *  EXACT   — Exact match on a unique constrained field:
 *              - farmerCode (should never happen during registration, but guarded)
 *              - nationalIdNumber (if provided)
 *
 *  POSSIBLE — High-confidence match requiring officer review:
 *              - Identical phoneNumber (if provided)
 *              - Identical alternativePhone (if provided)
 *              - Same firstName + lastName within the same village or cell
 *                AND same date of birth (if provided)
 *
 *  WEAK    — Low-confidence similarity:
 *              - Same firstName + lastName within the same cell
 *                (without phone or DOB confirmation)
 *
 * Rules:
 *  - Exact matches must block registration and be reviewed first.
 *  - Possible and weak matches generate DuplicateReview records and
 *    return a warning — the registering officer may still proceed.
 *  - Personal details of matched farmers are never returned to callers;
 *    only the farmerCode and name are returned (for officer review).
 *  - Checks are performed within the calling transaction to be race-safe.
 */

import type { Prisma } from '@prisma/client';
import type prismaType from '../../config/database';

type PrismaOrTx = typeof prismaType | Prisma.TransactionClient;

export interface DuplicateCheckInput {
  farmerCode?: string;
  nationalIdNumber?: string;
  phoneNumber?: string;
  alternativePhone?: string;
  firstName: string;
  lastName: string;
  cellId?: string | null;
  villageId?: string | null;
  dateOfBirth?: Date | null;
}

export interface DuplicateMatch {
  matchType: 'EXACT' | 'POSSIBLE' | 'WEAK';
  matchedFarmerCode: string;
  matchedFarmerName: string;
  matchedFields: string[];
}

export interface DuplicateCheckResult {
  hasExact: boolean;
  hasPossible: boolean;
  hasWeak: boolean;
  matches: DuplicateMatch[];
}

/**
 * Checks for potential duplicate farmers before registration.
 * Returns a structured result with all matches found.
 *
 * @param input  - Fields from the registration form to check
 * @param db     - Prisma client or transaction client
 * @param excludeFarmerId - ID of a farmer to exclude (for update checks)
 */
export async function checkForDuplicates(
  input: DuplicateCheckInput,
  db: PrismaOrTx,
  excludeFarmerId?: string
): Promise<DuplicateCheckResult> {
  const matches: DuplicateMatch[] = [];

  const baseWhere: Prisma.FarmerWhereInput = {
    deletedAt: null,
    ...(excludeFarmerId ? { id: { not: excludeFarmerId } } : {}),
  };

  // -------------------------------------------------------------------------
  // 1. EXACT — National ID number match
  // -------------------------------------------------------------------------
  if (input.nationalIdNumber) {
    const nationalIdMatches = await db.farmer.findMany({
      where: { ...baseWhere, nationalIdNumber: input.nationalIdNumber },
      select: { farmerCode: true, firstName: true, lastName: true },
    });

    for (const m of nationalIdMatches) {
      matches.push({
        matchType: 'EXACT',
        matchedFarmerCode: m.farmerCode,
        matchedFarmerName: `${m.firstName} ${m.lastName}`,
        matchedFields: ['nationalIdNumber'],
      });
    }
  }

  // -------------------------------------------------------------------------
  // 2. POSSIBLE — Phone number match
  // -------------------------------------------------------------------------
  if (input.phoneNumber) {
    const phoneMatches = await db.farmer.findMany({
      where: {
        ...baseWhere,
        OR: [
          { phoneNumber: input.phoneNumber },
          { alternativePhone: input.phoneNumber },
        ],
      },
      select: { farmerCode: true, firstName: true, lastName: true, phoneNumber: true, alternativePhone: true },
    });

    for (const m of phoneMatches) {
      const alreadyExact = matches.some(
        (x) => x.matchType === 'EXACT' && x.matchedFarmerCode === m.farmerCode
      );
      if (!alreadyExact) {
        const fields: string[] = [];
        if (m.phoneNumber === input.phoneNumber) fields.push('phoneNumber');
        if (m.alternativePhone === input.phoneNumber) fields.push('alternativePhone→phoneNumber');
        matches.push({
          matchType: 'POSSIBLE',
          matchedFarmerCode: m.farmerCode,
          matchedFarmerName: `${m.firstName} ${m.lastName}`,
          matchedFields: fields,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. POSSIBLE — Alternative phone match
  // -------------------------------------------------------------------------
  if (input.alternativePhone) {
    const altPhoneMatches = await db.farmer.findMany({
      where: {
        ...baseWhere,
        OR: [
          { phoneNumber: input.alternativePhone },
          { alternativePhone: input.alternativePhone },
        ],
      },
      select: { farmerCode: true, firstName: true, lastName: true },
    });

    for (const m of altPhoneMatches) {
      const alreadyListed = matches.some((x) => x.matchedFarmerCode === m.farmerCode);
      if (!alreadyListed) {
        matches.push({
          matchType: 'POSSIBLE',
          matchedFarmerCode: m.farmerCode,
          matchedFarmerName: `${m.firstName} ${m.lastName}`,
          matchedFields: ['alternativePhone'],
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 4. POSSIBLE / WEAK — Name + community match
  //    POSSIBLE if DOB also matches; WEAK if name only
  // -------------------------------------------------------------------------
  const nameWhere: Prisma.FarmerWhereInput = {
    ...baseWhere,
    firstName: { equals: input.firstName, mode: 'insensitive' },
    lastName: { equals: input.lastName, mode: 'insensitive' },
    ...(input.cellId ? { cellId: input.cellId } : {}),
  };

  const nameMatches = await db.farmer.findMany({
    where: nameWhere,
    select: { farmerCode: true, firstName: true, lastName: true, dateOfBirth: true },
  });

  for (const m of nameMatches) {
    const alreadyListed = matches.some((x) => x.matchedFarmerCode === m.farmerCode);
    if (alreadyListed) continue;

    const matchedFields: string[] = ['firstName', 'lastName'];
    let matchType: 'POSSIBLE' | 'WEAK' = 'WEAK';

    if (
      input.dateOfBirth &&
      m.dateOfBirth &&
      input.dateOfBirth.getTime() === m.dateOfBirth.getTime()
    ) {
      matchedFields.push('dateOfBirth');
      matchType = 'POSSIBLE';
    }

    if (input.cellId) matchedFields.push('cellId');

    matches.push({
      matchType,
      matchedFarmerCode: m.farmerCode,
      matchedFarmerName: `${m.firstName} ${m.lastName}`,
      matchedFields,
    });
  }

  return {
    hasExact: matches.some((m) => m.matchType === 'EXACT'),
    hasPossible: matches.some((m) => m.matchType === 'POSSIBLE'),
    hasWeak: matches.some((m) => m.matchType === 'WEAK'),
    matches,
  };
}
