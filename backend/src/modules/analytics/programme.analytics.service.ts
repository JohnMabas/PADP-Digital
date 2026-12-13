/**
 * src/modules/analytics/programme.analytics.service.ts
 *
 * Programme and beneficiary analytics — Phase 9.
 * Builds on the Phase 7 analytics service with richer aggregations.
 */

import prisma from '../../config/database';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';

export interface ProgrammeAnalyticsQuery {
  dateFrom?: Date;
  dateTo?: Date;
  programmeId?: string;
  departmentId?: string;
  category?: string;
  zoneId?: string;
  blockId?: string;
  cellId?: string;
  status?: string;
}

function beneficiaryGeoWhere(scope: GeographicalScope, q: ProgrammeAnalyticsQuery) {
  const geo = buildGeographicalFilter(scope);
  return {
    farmer: {
      deletedAt: null,
      ...geo,
      ...(q.zoneId  ? { zoneId:  q.zoneId  } : {}),
      ...(q.blockId ? { blockId: q.blockId } : {}),
      ...(q.cellId  ? { cellId:  q.cellId  } : {}),
    },
    ...(q.programmeId ? { programmeId: q.programmeId } : {}),
  };
}

// ---------------------------------------------------------------------------
// summary
// ---------------------------------------------------------------------------

export async function getProgrammeSummary(scope: GeographicalScope, q: ProgrammeAnalyticsQuery): Promise<object> {
  const progWhere: Prisma.ProgrammeWhereInput = {
    ...(q.departmentId ? { departmentId: q.departmentId } : {}),
    ...(q.category     ? { category: q.category as never }  : {}),
    ...(q.status       ? { lifecycleStatus: q.status as never } : {}),
    ...(q.programmeId  ? { id: q.programmeId }               : {}),
    ...(q.dateFrom || q.dateTo ? {
      startDate: {
        ...(q.dateFrom ? { gte: q.dateFrom } : {}),
        ...(q.dateTo   ? { lte: q.dateTo   } : {}),
      },
    } : {}),
  };

  const benWhere = beneficiaryGeoWhere(scope, q);

  const [
    total, draft, pendingApproval, approved, active, paused, completed, cancelled,
    totalApps, approvedApps, rejectedApps, pendingApps,
    totalBen, verifiedBen, activeBen, completedBen,
    totalAct, completedAct,
    totalOut, verifiedOut,
  ] = await Promise.all([
    prisma.programme.count({ where: progWhere }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'DRAFT' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'PENDING_APPROVAL' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'APPROVED' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'ACTIVE' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'PAUSED' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'COMPLETED' } }),
    prisma.programme.count({ where: { ...progWhere, lifecycleStatus: 'CANCELLED' } }),
    prisma.programmeApplication.count({ where: q.programmeId ? { programmeId: q.programmeId } : {} }),
    prisma.programmeApplication.count({ where: { ...(q.programmeId ? { programmeId: q.programmeId } : {}), status: 'APPROVED' } }),
    prisma.programmeApplication.count({ where: { ...(q.programmeId ? { programmeId: q.programmeId } : {}), status: 'REJECTED' } }),
    prisma.programmeApplication.count({ where: { ...(q.programmeId ? { programmeId: q.programmeId } : {}), status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
    prisma.programmeBeneficiary.count({ where: benWhere }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, verificationStatus: 'VERIFIED' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'ACTIVE' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'COMPLETED' } }),
    prisma.programmeActivity.count({ where: q.programmeId ? { programmeId: q.programmeId } : {} }),
    prisma.programmeActivity.count({ where: { ...(q.programmeId ? { programmeId: q.programmeId } : {}), status: 'COMPLETED' } }),
    prisma.programmeOutcome.count({ where: q.programmeId ? { programmeId: q.programmeId } : {} }),
    prisma.programmeOutcome.count({ where: { ...(q.programmeId ? { programmeId: q.programmeId } : {}), isVerified: true } }),
  ]);

  const appApprovalRate    = (approvedApps + rejectedApps) > 0 ? Math.round((approvedApps / (approvedApps + rejectedApps)) * 1000) / 10 : 0;
  const actCompletionRate  = totalAct > 0 ? Math.round((completedAct / totalAct) * 1000) / 10 : 0;

  return {
    programmes: { total, draft, pendingApproval, approved, active, paused, completed, cancelled },
    applications: { total: totalApps, approved: approvedApps, rejected: rejectedApps, pending: pendingApps, approvalRate: appApprovalRate },
    beneficiaries: { total: totalBen, verified: verifiedBen, active: activeBen, completed: completedBen },
    activities: { total: totalAct, completed: completedAct, completionRate: actCompletionRate },
    outcomes: { total: totalOut, verified: verifiedOut },
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// application breakdown
// ---------------------------------------------------------------------------

export async function getApplicationAnalytics(_scope: GeographicalScope, q: ProgrammeAnalyticsQuery): Promise<object> {
  const where: Prisma.ProgrammeApplicationWhereInput = {
    ...(q.programmeId ? { programmeId: q.programmeId } : {}),
    ...(q.status ? { status: q.status as never } : {}),
    ...(q.dateFrom || q.dateTo ? { createdAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}),
  };

  const [total, draft, submitted, underReview, requiresInfo, approved, rejected, withdrawn] = await Promise.all([
    prisma.programmeApplication.count({ where }),
    prisma.programmeApplication.count({ where: { ...where, status: 'DRAFT' } }),
    prisma.programmeApplication.count({ where: { ...where, status: 'SUBMITTED' } }),
    prisma.programmeApplication.count({ where: { ...where, status: 'UNDER_REVIEW' } }),
    prisma.programmeApplication.count({ where: { ...where, status: 'REQUIRES_INFORMATION' } }),
    prisma.programmeApplication.count({ where: { ...where, status: 'APPROVED' } }),
    prisma.programmeApplication.count({ where: { ...where, status: 'REJECTED' } }),
    prisma.programmeApplication.count({ where: { ...where, status: 'WITHDRAWN' } }),
  ]);

  const decided = approved + rejected;
  const approvalRate = decided > 0 ? Math.round((approved / decided) * 1000) / 10 : 0;

  return { total, draft, submitted, underReview, requiresInfo, approved, rejected, withdrawn, approvalRate, generatedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------------------
// beneficiary breakdown
// ---------------------------------------------------------------------------

export async function getBeneficiaryAnalytics(scope: GeographicalScope, q: ProgrammeAnalyticsQuery): Promise<object> {
  const benWhere = beneficiaryGeoWhere(scope, q);

  const [total, pending, underReview, approved, rejected, active, completed, withdrawn, suspended] = await Promise.all([
    prisma.programmeBeneficiary.count({ where: benWhere }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'PENDING' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'UNDER_REVIEW' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'APPROVED' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'REJECTED' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'ACTIVE' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'COMPLETED' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'WITHDRAWN' } }),
    prisma.programmeBeneficiary.count({ where: { ...benWhere, lifecycleStatus: 'SUSPENDED' } }),
  ]);

  return { total, pending, underReview, approved, rejected, active, completed, withdrawn, suspended, generatedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------------------
// activity and attendance
// ---------------------------------------------------------------------------

export async function getActivityAnalytics(q: ProgrammeAnalyticsQuery): Promise<object> {
  const actWhere: Prisma.ProgrammeActivityWhereInput = {
    ...(q.programmeId ? { programmeId: q.programmeId } : {}),
    ...(q.dateFrom || q.dateTo ? { scheduledDate: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}),
  };

  const [total, planned, inProgress, completed, cancelled] = await Promise.all([
    prisma.programmeActivity.count({ where: actWhere }),
    prisma.programmeActivity.count({ where: { ...actWhere, status: 'PLANNED' } }),
    prisma.programmeActivity.count({ where: { ...actWhere, status: 'IN_PROGRESS' } }),
    prisma.programmeActivity.count({ where: { ...actWhere, status: 'COMPLETED' } }),
    prisma.programmeActivity.count({ where: { ...actWhere, status: 'CANCELLED' } }),
  ]);

  const completionRate = total > 0 ? Math.round((completed / total) * 1000) / 10 : 0;

  return { total, planned, inProgress, completed, cancelled, completionRate, generatedAt: new Date().toISOString() };
}

export async function getAttendanceAnalytics(q: ProgrammeAnalyticsQuery): Promise<object> {
  const attWhere: Prisma.ProgrammeAttendanceWhereInput = {
    ...(q.programmeId ? { activity: { programmeId: q.programmeId } } : {}),
  };

  const [total, present, absent, excused, pending] = await Promise.all([
    prisma.programmeAttendance.count({ where: attWhere }),
    prisma.programmeAttendance.count({ where: { ...attWhere, status: 'PRESENT' } }),
    prisma.programmeAttendance.count({ where: { ...attWhere, status: 'ABSENT' } }),
    prisma.programmeAttendance.count({ where: { ...attWhere, status: 'EXCUSED' } }),
    prisma.programmeAttendance.count({ where: { ...attWhere, status: 'PENDING' } }),
  ]);

  const attendanceRate = (present + absent + excused) > 0
    ? Math.round((present / (present + absent + excused)) * 1000) / 10
    : 0;

  return { total, present, absent, excused, pending, attendanceRate, generatedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------------------
// outcome analytics
// ---------------------------------------------------------------------------

export async function getOutcomeAnalytics(q: ProgrammeAnalyticsQuery): Promise<object> {
  const where: Prisma.ProgrammeOutcomeWhereInput = {
    ...(q.programmeId ? { programmeId: q.programmeId } : {}),
    ...(q.dateFrom || q.dateTo ? { outcomeDate: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}),
  };

  const [total, verified, unverified] = await Promise.all([
    prisma.programmeOutcome.count({ where }),
    prisma.programmeOutcome.count({ where: { ...where, isVerified: true } }),
    prisma.programmeOutcome.count({ where: { ...where, isVerified: false } }),
  ]);

  return { total, verified, unverified, generatedAt: new Date().toISOString() };
}
