/**
 * src/modules/programmes/applications.service.ts
 *
 * Programme application management — Phase 7.
 */

import prisma from '../../config/database';
import { generateApplicationRef, generateBeneficiaryRef } from './programmes.ref';
import { evaluateEligibility } from './eligibility.service';
import { NotFoundError, ConflictError, BusinessRuleError } from '../../common/errors/AppError';
import type { Prisma } from '@prisma/client';

const appSelect = {
  id: true, applicationRef: true, programmeId: true, farmerId: true, submittedById: true,
  status: true, eligibilityResult: true, eligibilityNotes: true, responses: true,
  reviewedById: true, reviewedAt: true, decisionReason: true, submittedAt: true,
  createdAt: true, updatedAt: true,
  programme: { select: { id: true, name: true, programmeRef: true } },
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
  submittedBy: { select: { id: true, fullName: true } },
  reviewedBy: { select: { id: true, fullName: true } },
} as const;

export async function createApplication(
  programmeId: string,
  input: { farmerId: string; responses?: Record<string, unknown> | null; notes?: string | null },
  submittedById: string
): Promise<object> {
  const programme = await prisma.programme.findUnique({
    where: { id: programmeId },
    select: { id: true, lifecycleStatus: true, applicationsOpen: true, applicationOpenDate: true, applicationCloseDate: true },
  });
  if (!programme) throw new NotFoundError('Programme not found.');

  if (!programme.applicationsOpen) {
    throw new BusinessRuleError('This programme is not currently accepting applications.');
  }

  const now = new Date();
  if (programme.applicationOpenDate && now < programme.applicationOpenDate) {
    throw new BusinessRuleError('The application window has not yet opened.');
  }
  if (programme.applicationCloseDate && now > programme.applicationCloseDate) {
    throw new BusinessRuleError('The application window has closed.');
  }

  // Prevent duplicate active application
  const existingApp = await prisma.programmeApplication.findFirst({
    where: {
      programmeId, farmerId: input.farmerId,
      status: { notIn: ['WITHDRAWN', 'REJECTED'] },
    },
    select: { id: true, status: true },
  });
  if (existingApp) {
    throw new ConflictError(`An active application already exists for this farmer in this programme (status: ${existingApp.status}).`);
  }

  // Evaluate eligibility on the backend
  const eligibility = await evaluateEligibility(programmeId, input.farmerId);

  const app = await prisma.$transaction(async (tx) => {
    const ref = await generateApplicationRef(tx);
    const created = await tx.programmeApplication.create({
      data: {
        applicationRef: ref,
        programmeId,
        farmerId: input.farmerId,
        submittedById,
        status: 'DRAFT',
        eligibilityResult: eligibility.result,
        eligibilityNotes: eligibility.reasons.join(' | '),
        responses: (input.responses as Prisma.InputJsonValue) ?? null,
      },
      select: appSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: submittedById, action: 'PROGRAMME_APPLICATION_CREATED',
        entityType: 'ProgrammeApplication', entityId: created.id,
        description: `Application ${ref} created for programme`,
        metadata: { applicationRef: ref, programmeId, farmerId: input.farmerId, eligibilityResult: eligibility.result } as Prisma.InputJsonValue,
      },
    });

    return created;
  });

  return app;
}

export async function submitApplication(applicationId: string, actorId: string): Promise<object> {
  const existing = await prisma.programmeApplication.findUnique({
    where: { id: applicationId },
    select: { id: true, status: true, applicationRef: true, programmeId: true, farmerId: true },
  });
  if (!existing) throw new NotFoundError('Application not found.');
  if (existing.status !== 'DRAFT') throw new BusinessRuleError('Only DRAFT applications can be submitted.');

  const updated = await prisma.$transaction(async (tx) => {
    const app = await tx.programmeApplication.update({
      where: { id: applicationId },
      data: { status: 'SUBMITTED', submittedAt: new Date() },
      select: appSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: actorId, action: 'PROGRAMME_APPLICATION_SUBMITTED',
        entityType: 'ProgrammeApplication', entityId: applicationId,
        description: `Application ${existing.applicationRef} submitted`,
        metadata: { applicationRef: existing.applicationRef } as Prisma.InputJsonValue,
      },
    });
    return app;
  });

  return updated;
}

export async function reviewApplication(
  applicationId: string,
  decision: 'APPROVED' | 'REJECTED' | 'REQUIRES_INFORMATION',
  reviewedById: string,
  decisionReason?: string | null
): Promise<object> {
  const existing = await prisma.programmeApplication.findUnique({
    where: { id: applicationId },
    select: { id: true, status: true, applicationRef: true, programmeId: true, farmerId: true },
  });
  if (!existing) throw new NotFoundError('Application not found.');

  const reviewable = ['SUBMITTED', 'UNDER_REVIEW', 'REQUIRES_INFORMATION'];
  if (!reviewable.includes(existing.status)) {
    throw new BusinessRuleError(`Cannot review an application with status "${existing.status}".`);
  }

  const newStatus = decision === 'APPROVED' ? 'APPROVED'
    : decision === 'REJECTED' ? 'REJECTED'
    : 'REQUIRES_INFORMATION';

  const updated = await prisma.$transaction(async (tx) => {
    const app = await tx.programmeApplication.update({
      where: { id: applicationId },
      data: { status: newStatus as never, reviewedById, reviewedAt: new Date(), decisionReason: decisionReason ?? null },
      select: appSelect,
    });

    // If approved, create beneficiary record automatically
    if (decision === 'APPROVED') {
      const ref = await generateBeneficiaryRef(tx);
      await tx.programmeBeneficiary.create({
        data: {
          beneficiaryRef: ref,
          programmeId: existing.programmeId,
          farmerId: existing.farmerId,
          applicationId,
          lifecycleStatus: 'APPROVED',
          status: 'ACTIVE',
          eligibilityStatus: 'ELIGIBLE',
          registrationSource: 'FARMER_APPLICATION',
          enrolledById: reviewedById,
          verificationStatus: 'PENDING',
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: reviewedById, action: `PROGRAMME_APPLICATION_${decision}`,
        entityType: 'ProgrammeApplication', entityId: applicationId,
        description: `Application ${existing.applicationRef} decision: ${decision}`,
        metadata: { applicationRef: existing.applicationRef, decision, decisionReason } as Prisma.InputJsonValue,
      },
    });

    return app;
  });

  // Fire-and-forget notification after application decision
  if (decision === 'APPROVED' || decision === 'REJECTED') {
    void (async () => {
      try {
        const prog = await prisma.programme.findUnique({ where: { id: existing.programmeId }, select: { name: true } });
        const farmer = await prisma.farmer.findUnique({ where: { id: existing.farmerId }, select: { email: true, firstName: true, lastName: true } });
        const beneficiaryRef = decision === 'APPROVED'
          ? await prisma.programmeBeneficiary.findFirst({ where: { applicationId }, select: { beneficiaryRef: true } }).then((b) => b?.beneficiaryRef ?? null)
          : null;
        if (farmer?.email) {
          const { notifyApplicationApproved, notifyApplicationRejected } = await import('../notifications/notification.service');
          if (decision === 'APPROVED') {
            await notifyApplicationApproved({ recipientEmail: farmer.email, recipientName: `${farmer.firstName} ${farmer.lastName}`, applicationRef: existing.applicationRef, programmeName: prog?.name ?? '', beneficiaryRef, applicationId });
          } else {
            await notifyApplicationRejected({ recipientEmail: farmer.email, recipientName: `${farmer.firstName} ${farmer.lastName}`, applicationRef: existing.applicationRef, programmeName: prog?.name ?? '', reason: decisionReason ?? 'No reason provided', applicationId });
          }
        }
      } catch (_e) { /* notification failure must not affect the response */ }
    })();
  }

  return updated;
}

export async function withdrawApplication(applicationId: string, actorId: string): Promise<object> {
  const existing = await prisma.programmeApplication.findUnique({
    where: { id: applicationId },
    select: { id: true, status: true, applicationRef: true },
  });
  if (!existing) throw new NotFoundError('Application not found.');
  if (['APPROVED', 'REJECTED', 'WITHDRAWN'].includes(existing.status)) {
    throw new BusinessRuleError(`Cannot withdraw an application with status "${existing.status}".`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const app = await tx.programmeApplication.update({
      where: { id: applicationId },
      data: { status: 'WITHDRAWN' },
      select: appSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: actorId, action: 'PROGRAMME_APPLICATION_WITHDRAWN',
        entityType: 'ProgrammeApplication', entityId: applicationId,
        description: `Application ${existing.applicationRef} withdrawn`,
        metadata: { applicationRef: existing.applicationRef } as Prisma.InputJsonValue,
      },
    });
    return app;
  });

  return updated;
}

export async function getApplication(applicationId: string): Promise<object> {
  const app = await prisma.programmeApplication.findUnique({ where: { id: applicationId }, select: appSelect });
  if (!app) throw new NotFoundError('Application not found.');
  return app;
}

export async function listProgrammeApplications(
  programmeId: string,
  query: { page?: number; pageSize?: number; status?: string; farmerId?: string; dateFrom?: Date; dateTo?: Date }
): Promise<{ applications: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const p = await prisma.programme.findUnique({ where: { id: programmeId }, select: { id: true } });
  if (!p) throw new NotFoundError('Programme not found.');

  const where: Prisma.ProgrammeApplicationWhereInput = {
    programmeId,
    ...(query.status ? { status: query.status as never } : {}),
    ...(query.farmerId ? { farmerId: query.farmerId } : {}),
    ...(query.dateFrom || query.dateTo ? {
      createdAt: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const [applications, total] = await prisma.$transaction([
    prisma.programmeApplication.findMany({ where, select: appSelect, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.programmeApplication.count({ where }),
  ]);

  return { applications, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}
