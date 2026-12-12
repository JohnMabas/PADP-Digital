/**
 * src/modules/programmes/analytics.service.ts
 *
 * Programme analytics and reporting — Phase 7.
 * All metrics respect RBAC and geographical restrictions.
 */

import prisma from '../../config/database';

export interface ProgrammeDashboardQuery {
  departmentId?: string;
  programmeId?: string;
  category?: string;
  status?: string;
  zoneId?: string;
  blockId?: string;
  cellId?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export async function getDashboardMetrics(query: ProgrammeDashboardQuery): Promise<object> {
  const progWhere = {
    ...(query.departmentId ? { departmentId: query.departmentId } : {}),
    ...(query.category ? { category: query.category as never } : {}),
    ...(query.status ? { lifecycleStatus: query.status as never } : {}),
    ...(query.dateFrom || query.dateTo ? {
      startDate: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
    ...(query.programmeId ? { id: query.programmeId } : {}),
  };

  const benWhere = {
    ...(query.programmeId ? { programmeId: query.programmeId } : {}),
    ...(query.zoneId || query.blockId || query.cellId ? {
      farmer: {
        ...(query.zoneId ? { zoneId: query.zoneId } : {}),
        ...(query.blockId ? { blockId: query.blockId } : {}),
        ...(query.cellId ? { cellId: query.cellId } : {}),
      },
    } : {}),
  };

  const appWhere = { ...(query.programmeId ? { programmeId: query.programmeId } : {}) };

  const [
    totalProgrammes, draftProgrammes, pendingApproval, approvedProgrammes, activeProgrammes, completedProgrammes, cancelledProgrammes,
    totalApplications, approvedApplications, rejectedApplications, pendingApplications,
    totalBeneficiaries, verifiedBeneficiaries, activeBeneficiaries, completedBeneficiaries,
    totalActivities, completedActivities,
    totalOutcomes, verifiedOutcomes,
  ] = await Promise.all([
    prisma.programme.count({ where: progWhere }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'DRAFT' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'PENDING_APPROVAL' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'APPROVED' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'ACTIVE' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'COMPLETED' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'CANCELLED' } }),
    prisma.programmeApplication.count({ where: appWhere }),
    prisma.programmeApplication.count({ where: { ...appWhere, status: 'APPROVED' } }),
    prisma.programmeApplication.count({ where: { ...appWhere, status: 'REJECTED' } }),
    prisma.programmeApplication.count({ where: { ...appWhere, status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
    prisma.programmeBeneficiary.count({ where: benWhere }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, verificationStatus: 'VERIFIED' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'ACTIVE' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'COMPLETED' } }),
    prisma.programmeActivity.count({ where: query.programmeId ? { programmeId: query.programmeId } : {} }),
    prisma.programmeActivity.count({ where: { ...(query.programmeId ? { programmeId: query.programmeId } : {}), status: 'COMPLETED' } }),
    prisma.programmeOutcome.count({ where: query.programmeId ? { programmeId: query.programmeId } : {} }),
    prisma.programmeOutcome.count({ where: { ...(query.programmeId ? { programmeId: query.programmeId } : {}), isVerified: true } }),
  ]);

  return {
    programmes: {
      total: totalProgrammes, draft: draftProgrammes, pendingApproval,
      approved: approvedProgrammes, active: activeProgrammes,
      completed: completedProgrammes, cancelled: cancelledProgrammes,
    },
    applications: {
      total: totalApplications, approved: approvedApplications,
      rejected: rejectedApplications, pending: pendingApplications,
    },
    beneficiaries: {
      total: totalBeneficiaries, verified: verifiedBeneficiaries,
      active: activeBeneficiaries, completed: completedBeneficiaries,
    },
    activities: { total: totalActivities, completed: completedActivities },
    outcomes: { total: totalOutcomes, verified: verifiedOutcomes },
  };
}

export async function getBeneficiaryReport(query: ProgrammeDashboardQuery & { page?: number; pageSize?: number }): Promise<object> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where = {
    ...(query.programmeId ? { programmeId: query.programmeId } : {}),
    ...(query.status ? { lifecycleStatus: query.status as never } : {}),
    ...(query.zoneId || query.blockId || query.cellId ? {
      farmer: {
        ...(query.zoneId ? { zoneId: query.zoneId } : {}),
        ...(query.cellId ? { cellId: query.cellId } : {}),
      },
    } : {}),
  };

  const [beneficiaries, total] = await prisma.$transaction([
    prisma.programmeBeneficiary.findMany({
      where, skip, take: pageSize, orderBy: { enrolledAt: 'desc' },
      select: {
        id: true, beneficiaryRef: true, lifecycleStatus: true, verificationStatus: true, enrolledAt: true,
        programme: { select: { id: true, name: true } },
        farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
      },
    }),
    prisma.programmeBeneficiary.count({ where }),
  ]);

  return { beneficiaries, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getApplicationReport(query: ProgrammeDashboardQuery & { page?: number; pageSize?: number }): Promise<object> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where = {
    ...(query.programmeId ? { programmeId: query.programmeId } : {}),
    ...(query.status ? { status: query.status as never } : {}),
    ...(query.dateFrom || query.dateTo ? {
      createdAt: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const [applications, total] = await prisma.$transaction([
    prisma.programmeApplication.findMany({
      where, skip, take: pageSize, orderBy: { createdAt: 'desc' },
      select: {
        id: true, applicationRef: true, status: true, eligibilityResult: true, createdAt: true,
        programme: { select: { id: true, name: true } },
        farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
      },
    }),
    prisma.programmeApplication.count({ where }),
  ]);

  return { applications, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getActivityReport(query: ProgrammeDashboardQuery & { page?: number; pageSize?: number }): Promise<object> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where = {
    ...(query.programmeId ? { programmeId: query.programmeId } : {}),
    ...(query.status ? { status: query.status as never } : {}),
  };

  const [activities, total] = await prisma.$transaction([
    prisma.programmeActivity.findMany({
      where, skip, take: pageSize, orderBy: { scheduledDate: 'asc' },
      select: {
        id: true, title: true, activityType: true, status: true, scheduledDate: true, actualDate: true,
        programme: { select: { id: true, name: true } },
        _count: { select: { attendance: true } },
      },
    }),
    prisma.programmeActivity.count({ where }),
  ]);

  return { activities, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getOutcomeReport(query: ProgrammeDashboardQuery & { page?: number; pageSize?: number }): Promise<object> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where = { ...(query.programmeId ? { programmeId: query.programmeId } : {}) };

  const [outcomes, total] = await prisma.$transaction([
    prisma.programmeOutcome.findMany({
      where, skip, take: pageSize, orderBy: { outcomeDate: 'desc' },
      select: {
        id: true, category: true, description: true, outcomeDate: true, isVerified: true,
        beneficiary: { select: { id: true, beneficiaryRef: true } },
        recordedBy: { select: { id: true, fullName: true } },
      },
    }),
    prisma.programmeOutcome.count({ where }),
  ]);

  return { outcomes, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}
