/**
 * src/modules/farmers/farmers.code.ts
 *
 * Unique farmer identification code generator.
 *
 * Code format: PADP-FRM-XXXXXXXX
 *   - PADP: platform prefix
 *   - FRM:  entity type (Farmer)
 *   - XXXXXXXX: 8 cryptographically random uppercase hex characters
 *
 * Rules (skills.md §18, Phase 5 spec §6):
 *  - Every farmer receives a unique code at registration.
 *  - Codes do not expose personal information (no names, no sequential IDs).
 *  - The random segment is generated using Node's crypto.randomBytes, not Math.random().
 *  - Database uniqueness is enforced by a UNIQUE constraint on farmers.farmer_code.
 *  - On the rare collision (8-hex random space = 4 billion values), we retry up to 5 times.
 *  - Callers must call within a Prisma transaction to prevent race conditions.
 *
 * Usage:
 *   const code = await generateUniqueFarmerCode(tx);
 */

import { randomBytes } from 'crypto';
import type { Prisma } from '@prisma/client';
import { InternalError } from '../../common/errors/AppError';

const PREFIX = 'PADP-FRM-';
const MAX_RETRIES = 5;

/**
 * Generates a candidate code without collision checking.
 * Returns e.g. "PADP-FRM-3A7F2C1B"
 */
export function generateFarmerCodeCandidate(): string {
  return `${PREFIX}${randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Generates a farmer code that is unique in the database.
 * Must be called with a Prisma transaction client to avoid race conditions.
 *
 * @param tx - Prisma transaction client (or the global prisma singleton)
 * @returns A unique farmer code string
 * @throws InternalError if all retries are exhausted (astronomically unlikely)
 */
export async function generateUniqueFarmerCode(
  tx: Pick<Prisma.TransactionClient, 'farmer'>
): Promise<string> {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const candidate = generateFarmerCodeCandidate();

    const existing = await tx.farmer.findUnique({
      where: { farmerCode: candidate },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }
  }

  throw new InternalError(
    `Failed to generate a unique farmer code after ${MAX_RETRIES} attempts. This should not happen.`
  );
}
