/**
 * src/modules/programmes/beneficiaries.service.ts
 *
 * Programme beneficiary management and verification — Phase 7.
 */

import prisma from '../../config/database';
import { generateBeneficiaryRef } from './programmes.ref';
import { evaluateEligibility } from './eligibility.service';
import { NotFoundError, ConflictError, BusinessRuleError } from '../../common/errors/AppError';
import type { Prisma, VerificationStatus } from '@prisma/client';

const benSelect = {
  id: true, beneficiaryRef: true, programmeId: true, farmerId: true, applicationId: true,
  lifecycleStatus: true, status: true, eligibilityStatus: true, registrationSource: true,
  enrolledAt: true, enrolledById: true, verificationStatus: true, verifiedById: true, verifiedAt: true,
  rejectionReason: true, notes: true, createdAt: true, updatedAt: true,
  programme: { select: { id: true, name: true, programmeRef: true } },
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
  enrolledBy: { select: { id: true, fullName: true } },
  verifiedBy: { select: { id: true, fullName: true } },
  _count: { select: { attendance: true, outcomes: true } },
} as const;

export async function createBeneficiary(
  programmeId: string,
  input: { farmerId: string; applicationId?: string | null; registrationSource?: string; notes?: string | null },
  enrolledById: string
): Promise<object> {
  const programme = await prisma.programme.findUnique({
    where: { id: programmeId },
    select: { id: true, lifecycleStatus: true },
  });
  if (!programme) throw new NotFoundError('Programme not found.');

  const allowedStatuses = ['APPROVED', 'ACTIVE'];
  if (!allowedStatuses.includes(programme.lifecycleStatus)) {
    throw new BusinessRuleError(`Cannot enrol beneficiaries in a programme with status "${programme.lifecycleStatus}".`);
  }

  const existing = await prisma.programmeBeneficiary.findFirst({
    where: { programmeId, farmerId: input.farmerId },
    select: { id: true, lifecycleStatus: true },
  });
  if (existing) {
    throw new ConflictError(`This farmer is already enrolled in this programme (status: ${existing.lifecycleStatus}).`);
  }

  // Evaluate eligibility from backend farmer data
  const eligibility = await evaluateEligibility(programmeId, input.farmerId);

  const ben = await prisma.$transaction(async (tx) => {
    const ref = await generateBeneficiaryRef(tx);
    const created = await tx.programmeBeneficiary.create({
      data: {
        beneficiaryRef: ref,
        programmeId,
        farmerId: input.farmerId,
        applicationId: input.applicationId ?? null,
        lifecycleStatus: 'PENDING',
        status: 'ACTIVE',
        eligibilityStatus: eligibility.result,
        registrationSource: (input.registrationSource ?? 'OFFICER_ASSISTED') as never,
        enrolledById,
        verificationStatus: 'PENDING',
        notes: input.notes ?? null,
      },
      select: benSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: enrolledById, action: 'BENEFICIARY_CREATED',
        entityType: 'ProgrammeBeneficiary', entityId: created.id,
        description: `Beneficiary ${ref} enrolled in programme`,
        metadata: { beneficiaryRef: ref, programmeId, farmerId: input.farmerId, eligibilityResult: eligibility.result } as Prisma.InputJsonValue,
      },
    });

    return created;
  });

  return ben;
}

export async function getBeneficiary(beneficiaryId: string): Promise<object> {
  const b = await prisma.programmeBeneficiary.findUnique({ where: { id: beneficiaryId }, select: benSelect });
  if (!b) throw new NotFoundError('Beneficiary not found.');
  return b;
}

export async function listProgrammeBeneficiaries(
  programmeId: string,
  query: { page?: number; pageSize?: number; lifecycleStatus?: string; verificationStatus?: string; farmerId?: string; registrationSource?: string }
): Promise<{ beneficiaries: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true } });
  if (!p) throw new NotFoundError('Programme not found.');

  const where: Prisma.ProgrammeBeneficiaryWhereInput = {
    programmeId,
    ...(query.lifecycleStatus ? { lifecycleStatus: query.lifecycleStatus as never } : {}),
    ...(query.verificationStatus ? { verificationStatus: query.verificationStatus as VerificationStatus } : {}),
    ...(query.farmerId ? { farmerId: query.farmerId } : {}),
    ...(query.registrationSource ? { registrationSource: query.registrationSource as never } : {}),
  };

  const [beneficiaries, total] = await prisma.$transaction([
    prisma.programmeBeneficiary.findMany({ where, select: benSelect, orderBy: { enrolledAt: 'desc' }, skip, take: pageSize }),
    prisma.programmeBeneficiary.count({ where }),
  ]);

  return { beneficiaries, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function updateBeneficiary(
  beneficiaryId: string,
  input: { lifecycleStatus?: string; notes?: string | null },
  updatedById: string
): Promise<object> {
  const existing = await prisma.programmeBeneficiary.findUnique({
    where: { id: beneficiaryId }, select: { id: true, beneficiaryRef: true },
  });
  if (!existing) throw new NotFoundError('Beneficiary not found.');

  const updateData: Prisma.ProgrammeBeneficiaryUpdateInput = {};
  if (input.lifecycleStatus !== undefined) updateData.lifecycleStatus = input.lifecycleStatus as never;
  if (input.notes !== undefined) updateData.notes = input.notes;

  const updated = await prisma.$transaction(async (tx) => {
    const b = await tx.programmeBeneficiary.update({ where: { id: beneficiaryId }, data: updateData, select: benSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById, action: 'BENEFICIARY_UPDATED',
        entityType: 'ProgrammeBeneficiary', entityId: beneficiaryId,
        description: `Beneficiary ${existing.beneficiaryRef} updated`,
        metadata: { beneficiaryRef: existing.beneficiaryRef } as Prisma.InputJsonValue,
      },
    });
    return b;
  });

  return updated;
}

export async function verifyBeneficiary(
  beneficiaryId: string,
  decision: 'VERIFIED' | 'REJECTED' | 'REQUIRES_CORRECTION',
  verifiedById: string,
  notes?: string | null,
  rejectionReason?: string | null
): Promise<object> {
  const existing = await prisma.programmeBeneficiary.findUnique({
    where: { id: beneficiaryId },
    select: { id: true, enrolledById: true, beneficiaryRef: true, verificationStatus: true },
  });
  if (!existing) throw new NotFoundError('Beneficiary not found.');

  // Self-verification guard
  if (existing.enrolledById === verifiedById) {
    throw new BusinessRuleError('The officer who enrolled this beneficiary cannot verify them.');
  }

  const newVStatus: VerificationStatus = decision === 'VERIFIED' ? 'VERIFIED'
    : decision === 'REJECTED' ? 'REJECTED'
    : 'PENDING';

  const newLifecycle = decision === 'VERIFIED' ? 'APPROVED'
    : decision === 'REJECTED' ? 'REJECTED'
    : 'UNDER_REVIEW';

  const updated = await prisma.$transaction(async (tx) => {
    const b = await tx.programmeBeneficiary.update({
      where: { id: beneficiaryId },
      data: {
        verificationStatus: newVStatus,
        lifecycleStatus: newLifecycle as never,
        verifiedById: decision === 'VERIFIED' ? verifiedById : null,
        verifiedAt: decision === 'VERIFIED' ? new Date() : null,
        rejectionReason: decision === 'REJECTED' ? (rejectionReason ?? null) : null,
      },
      select: benSelect,
    });

    await tx.beneficiaryVerificationHistory.create({
      data: {
        beneficiaryId,
        actorId: verifiedById,
        decision,
        notes: notes ?? rejectionReason ?? null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: verifiedById, action: `BENEFICIARY_${decision}`,
        entityType: 'ProgrammeBeneficiary', entityId: beneficiaryId,
        description: `Beneficiary ${existing.beneficiaryRef} verification: ${decision}`,
        metadata: { beneficiaryRef: existing.beneficiaryRef, decision } as Prisma.InputJsonValue,
      },
    });

    return b;
  });

  return updated;
}

export async function listFarmerProgrammes(
  farmerId: string,
  page = 1,
  pageSize = 20
): Promise<{ programmes: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const farmer = await prisma.farmer.findFirst({ where: { id: farmerId, deletedAt: null }, select: { id: true } });
  if (!farmer) throw new NotFoundError('Farmer not found.');

  const skip = (page - 1) * pageSize;
  const where: Prisma.ProgrammeBeneficiaryWhereInput = { farmerId };

  const [programmes, total] = await prisma.$transaction([
    prisma.programmeBeneficiary.findMany({
      where, skip, take: pageSize,
      select: {
        id: true, beneficiaryRef: true, lifecycleStatus: true, verificationStatus: true, enrolledAt: true,
        programme: { select: { id: true, name: true, programmeRef: true, lifecycleStatus: true } },
      },
      orderBy: { enrolledAt: 'desc' },
    }),
    prisma.programmeBeneficiary.count({ where }),
  ]);

  return { programmes, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}
