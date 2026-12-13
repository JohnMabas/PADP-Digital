/**
 * src/modules/analytics/extension.analytics.service.ts
 *
 * Extension service analytics — Phase 9.
 * Delegates detailed metrics to Phase 6 extension analytics service,
 * adding richer aggregations for the unified analytics layer.
 */

import prisma from '../../config/database';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';

export interface ExtensionAnalyticsQuery {
  dateFrom?: Date;
  dateTo?: Date;
  zoneId?: string;
  blockId?: string;
  cellId?: string;
  officerId?: string;
  visitType?: string;
  visitStatus?: string;
  enquiryCategory?: string;
  enquiryStatus?: string;
}

function buildFarmerGeoWhere(scope: GeographicalScope, q: ExtensionAnalyticsQuery): Prisma.FarmerWhereInput {
  const geo = buildGeographicalFilter(scope);
  return {
    deletedAt: null,
    ...geo,
    ...(q.zoneId  ? { zoneId:  q.zoneId  } : {}),
    ...(q.blockId ? { blockId: q.blockId } : {}),
    ...(q.cellId  ? { cellId:  q.cellId  } : {}),
  };
}

function dateFilter(q: ExtensionAnalyticsQuery, field = 'visitDate') {
  if (!q.dateFrom && !q.dateTo) return {};
  return { [field]: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } };
}

// ---------------------------------------------------------------------------
// summary
// ---------------------------------------------------------------------------

export async function getExtensionSummary(scope: GeographicalScope, q: ExtensionAnalyticsQuery): Promise<object> {
  const farmerWhere = buildFarmerGeoWhere(scope, q);
  const now = new Date();

  const visitWhere: Prisma.ExtensionVisitWhereInput = {
    farmer: farmerWhere,
    ...(q.officerId ? { officerId: q.officerId } : {}),
    ...(q.visitType ? { visitType: q.visitType as never } : {}),
    ...dateFilter(q, 'visitDate'),
  };

  const followUpWhere: Prisma.ExtensionFollowUpWhereInput = {
    farmer: farmerWhere,
    ...(q.officerId ? { officerId: q.officerId } : {}),
  };

  const enquiryWhere: Prisma.FarmerEnquiryWhereInput = {
    farmer: farmerWhere,
    ...(q.enquiryCategory ? { category: q.enquiryCategory as never } : {}),
    ...(q.enquiryStatus   ? { status: q.enquiryStatus as never }   : {}),
    ...dateFilter(q, 'createdAt'),
  };

  const [
    visitTotal, visitCompleted, visitPlanned, visitCancelled,
    farmersReachedList,
    followUpTotal, followUpPending, followUpOverdue, followUpCompleted,
    enquiryTotal, enquiryOpen, enquiryResolved,
    advisoryPublished, advisoryTotal,
    recTotal, recCompleted,
  ] = await Promise.all([
    prisma.extensionVisit.count({ where: visitWhere }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'COMPLETED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'PLANNED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'CANCELLED' } }),
    prisma.extensionVisit.findMany({ where: visitWhere, select: { farmerId: true }, distinct: ['farmerId'] }),
    prisma.extensionFollowUp.count({ where: followUpWhere }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: { in: ['PENDING', 'SCHEDULED'] } } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, scheduledDate: { lt: now }, status: { notIn: ['COMPLETED', 'CANCELLED'] } } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'COMPLETED' } }),
    prisma.farmerEnquiry.count({ where: enquiryWhere }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'OPEN' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: { in: ['RESOLVED', 'CLOSED'] } } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'PUBLISHED' } }),
    prisma.advisory.count({}),
    prisma.extensionRecommendation.count({ where: { farmer: farmerWhere } }),
    prisma.extensionRecommendation.count({ where: { farmer: farmerWhere, status: 'COMPLETED' } }),
  ]);

  const followUpCompletionRate = followUpTotal > 0 ? Math.round((followUpCompleted / followUpTotal) * 1000) / 10 : 0;
  const enquiryResolutionRate  = enquiryTotal  > 0 ? Math.round((enquiryResolved  / enquiryTotal)  * 1000) / 10 : 0;

  return {
    visits: { total: visitTotal, completed: visitCompleted, planned: visitPlanned, cancelled: visitCancelled },
    farmersReached: farmersReachedList.length,
    followUps: { total: followUpTotal, pending: followUpPending, overdue: followUpOverdue, completed: followUpCompleted, completionRate: followUpCompletionRate },
    enquiries: { total: enquiryTotal, open: enquiryOpen, resolved: enquiryResolved, resolutionRate: enquiryResolutionRate },
    advisories: { total: advisoryTotal, published: advisoryPublished },
    recommendations: { total: recTotal, completed: recCompleted },
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// visit breakdown
// ---------------------------------------------------------------------------

export async function getVisitAnalytics(scope: GeographicalScope, q: ExtensionAnalyticsQuery): Promise<object> {
  const farmerWhere = buildFarmerGeoWhere(scope, q);
  const visitWhere: Prisma.ExtensionVisitWhereInput = {
    farmer: farmerWhere,
    ...(q.officerId ? { officerId: q.officerId } : {}),
    ...dateFilter(q, 'visitDate'),
  };

  const [total, planned, inProgress, completed, cancelled, rescheduled, scheduled, unscheduled, followUpType] = await Promise.all([
    prisma.extensionVisit.count({ where: visitWhere }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'PLANNED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'IN_PROGRESS' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'COMPLETED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'CANCELLED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'RESCHEDULED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitType: 'SCHEDULED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitType: 'UNSCHEDULED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitType: 'FOLLOW_UP' } }),
  ]);

  return {
    byStatus: { total, planned, inProgress, completed, cancelled, rescheduled },
    byType: { scheduled: scheduled, unscheduled, followUp: followUpType },
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// officer activity
// ---------------------------------------------------------------------------

export async function getOfficerActivity(scope: GeographicalScope, q: ExtensionAnalyticsQuery): Promise<object> {
  const farmerWhere = buildFarmerGeoWhere(scope, q);

  const rows = await prisma.extensionVisit.groupBy({
    by: ['officerId'],
    _count: { id: true },
    where: { farmer: farmerWhere, ...dateFilter(q, 'visitDate') },
    orderBy: { _count: { id: 'desc' } },
    take: 20,
  });

  const withNames = await Promise.all(
    rows.map(async (r) => {
      const user = await prisma.user.findUnique({ where: { id: r.officerId }, select: { fullName: true } });
      return { officerId: r.officerId, officerName: user?.fullName ?? 'Unknown', visitCount: r._count.id };
    })
  );

  return { officers: withNames, generatedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------------------
// follow-up analytics
// ---------------------------------------------------------------------------

export async function getFollowUpAnalytics(scope: GeographicalScope, q: ExtensionAnalyticsQuery): Promise<object> {
  const farmerWhere = buildFarmerGeoWhere(scope, q);
  const now = new Date();

  const followUpWhere: Prisma.ExtensionFollowUpWhereInput = {
    farmer: farmerWhere,
    ...(q.officerId ? { officerId: q.officerId } : {}),
    ...dateFilter(q, 'scheduledDate'),
  };

  const [total, pending, scheduled, completed, overdue, cancelled, rescheduled] = await Promise.all([
    prisma.extensionFollowUp.count({ where: followUpWhere }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'PENDING' } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'SCHEDULED' } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'COMPLETED' } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, scheduledDate: { lt: now }, status: { notIn: ['COMPLETED', 'CANCELLED', 'RESCHEDULED'] } } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'CANCELLED' } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'RESCHEDULED' } }),
  ]);

  const completionRate = total > 0 ? Math.round((completed / total) * 1000) / 10 : 0;

  return { total, pending, scheduled, completed, overdue, cancelled, rescheduled, completionRate, generatedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------------------
// enquiry analytics
// ---------------------------------------------------------------------------

export async function getEnquiryAnalytics(scope: GeographicalScope, q: ExtensionAnalyticsQuery): Promise<object> {
  const farmerWhere = buildFarmerGeoWhere(scope, q);
  const enquiryWhere: Prisma.FarmerEnquiryWhereInput = {
    farmer: farmerWhere,
    ...(q.enquiryCategory ? { category: q.enquiryCategory as never } : {}),
    ...dateFilter(q, 'createdAt'),
  };

  const [total, open, assigned, inProgress, responded, resolved, closed] = await Promise.all([
    prisma.farmerEnquiry.count({ where: enquiryWhere }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'OPEN' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'ASSIGNED' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'IN_PROGRESS' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'RESPONDED' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'RESOLVED' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'CLOSED' } }),
  ]);

  const resolutionRate = total > 0 ? Math.round(((resolved + closed) / total) * 1000) / 10 : 0;

  return { total, open, assigned, inProgress, responded, resolved, closed, resolutionRate, generatedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------------------
// advisory analytics
// ---------------------------------------------------------------------------

export async function getAdvisoryAnalytics(): Promise<object> {
  const [total, draft, pendingReview, approved, published, rejected, archived] = await Promise.all([
    prisma.advisory.count({}),
    prisma.advisory.count({ where: { lifecycleStatus: 'DRAFT' } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'PENDING_REVIEW' } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'APPROVED' } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'PUBLISHED' } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'REJECTED' } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'ARCHIVED' } }),
  ]);

  return { total, draft, pendingReview, approved, published, rejected, archived, generatedAt: new Date().toISOString() };
}
