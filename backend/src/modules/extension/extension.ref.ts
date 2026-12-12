/**
 * src/modules/extension/extension.ref.ts
 *
 * Unique reference code generators for Phase 6 extension entities.
 *
 * Formats:
 *   PADP-VIS-XXXXXXXX  — Extension visits
 *   PADP-REC-XXXXXXXX  — Extension recommendations
 *   PADP-ENQ-XXXXXXXX  — Farmer enquiries
 *   PADP-FUP-XXXXXXXX  — Extension follow-ups
 *
 * Each generator checks uniqueness inside the caller's transaction (race-safe).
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
  throw new InternalError(`Failed to generate unique reference for prefix ${prefix} after ${MAX_RETRIES} attempts.`);
}

export async function generateVisitRef(
  tx: Pick<Prisma.TransactionClient, 'extensionVisit'>
): Promise<string> {
  return makeUnique('PADP-VIS-', (c) =>
    tx.extensionVisit.findUnique({ where: { visitReference: c }, select: { id: true } })
  );
}

export async function generateRecommendationRef(
  tx: Pick<Prisma.TransactionClient, 'extensionRecommendation'>
): Promise<string> {
  return makeUnique('PADP-REC-', (c) =>
    tx.extensionRecommendation.findUnique({ where: { recommendationRef: c }, select: { id: true } })
  );
}

export async function generateEnquiryRef(
  tx: Pick<Prisma.TransactionClient, 'farmerEnquiry'>
): Promise<string> {
  return makeUnique('PADP-ENQ-', (c) =>
    tx.farmerEnquiry.findUnique({ where: { enquiryRef: c }, select: { id: true } })
  );
}

export async function generateFollowUpRef(
  tx: Pick<Prisma.TransactionClient, 'extensionFollowUp'>
): Promise<string> {
  return makeUnique('PADP-FUP-', (c) =>
    tx.extensionFollowUp.findUnique({ where: { followUpRef: c }, select: { id: true } })
  );
}

export function generateAdvisoryRef(): string {
  return `PADP-ADV-${randomHex8()}`;
}

export function generateAdvisorySlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
    .replace(/^-|-$/g, '');
  return `${base}-${randomHex8().toLowerCase()}`;
}
