/**
 * src/modules/customercare/cc.ref.ts
 * Ticket reference generator for Phase 13.
 * Format: PADP-TKT-XXXXXXXX
 */
import { randomBytes } from 'crypto';
import type { Prisma } from '@prisma/client';
import { InternalError } from '../../common/errors/AppError';

export async function generateTicketRef(tx: Pick<Prisma.TransactionClient, 'supportTicket'>): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const ref = `PADP-TKT-${randomBytes(4).toString('hex').toUpperCase()}`;
    const existing = await tx.supportTicket.findUnique({ where: { ticketReference: ref }, select: { id: true } });
    if (!existing) return ref;
  }
  throw new InternalError('Failed to generate unique ticket reference.');
}
