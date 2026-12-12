/**
 * src/modules/programmes/programmes.ref.ts
 *
 * Unique reference code generators for Phase 7 programme entities.
 *
 * Formats:
 *   PADP-PRG-XXXXXXXX  — Programmes
 *   PADP-APP-XXXXXXXX  — Applications
 *   PADP-BEN-XXXXXXXX  — Beneficiaries
 */

import { randomBytes } from 'crypto';
import type { Prisma } from '@prisma/client';
import { InternalError } from '../../common/errors/AppError';

const MAX_RETRIES = 5;

function randomHex8(): string {
  return randomBytes(4).toString('hex').toUpperCase();
}

async function makeUnique<T>(
  prefix: string,
  checkFn: (candidate: string) => Promise<T | null>
): Promise<string> {
  for (let i = 0; i < MAX_RETRIES; i++) {
    const candidate = `${prefix}${randomHex8()}`;
    const existing = await checkFn(candidate);
    if (!existing) return candidate;
  }
  throw new InternalError(`Failed to generate unique reference for prefix ${prefix}.`);
}

export async function generateProgrammeRef(
  tx: Pick<Prisma.TransactionClient, 'programme'>
): Promise<string> {
  return makeUnique('PADP-PRG-', (c) =>
    tx.programme.findUnique({ where: { programmeRef: c }, select: { id: true } })
  );
}

export async function generateApplicationRef(
  tx: Pick<Prisma.TransactionClient, 'programmeApplication'>
): Promise<string> {
  return makeUnique('PADP-APP-', (c) =>
    tx.programmeApplication.findUnique({ where: { applicationRef: c }, select: { id: true } })
  );
}

export async function generateBeneficiaryRef(
  tx: Pick<Prisma.TransactionClient, 'programmeBeneficiary'>
): Promise<string> {
  return makeUnique('PADP-BEN-', (c) =>
    tx.programmeBeneficiary.findUnique({ where: { beneficiaryRef: c }, select: { id: true } })
  );
}
