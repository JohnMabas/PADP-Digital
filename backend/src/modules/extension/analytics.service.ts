/**
 * src/modules/extension/analytics.service.ts
 *
 * Extension analytics and reporting — Phase 6.
 * All metrics respect geographical scope and date range filters.
 */

import prisma from '../../config/database';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';

export interface DashboardQuery {
  zoneId?: string;
  blockId?: string;
  cellId?: string;
  officerId?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

function buildFarmerGeoFilter(scope: GeographicalScope, query: DashboardQuery): Prisma.FarmerWhereInput {
  const baseGeo = buildGeographicalFilter(scope);
  return {
    deletedAt: null,
    ...baseGeo,
    ...(query.cellId ? { cellId: query.cellId } : {}),
    ...(query.blockId ? { blockId: query.blockId } : {}),
    ...(query.zoneId ? { zoneId: query.zoneId } : {}),
  };
}

export async function getDashboardMetrics(
  query: DashboardQuery,
  scope: GeographicalScope
): Promise<object> {
  const farmerWhere = buildFarmerGeoFilter(scope, query);

  const visitDateFilter: Prisma.ExtensionVisitWhereInput['visitDate'] =
    query.dateFrom || query.dateTo
      ? {
          ...(query.dateFrom ? { gte: query.dateFrom } : {}),
          ...(query.dateTo ? { lte: query.dateTo } : {}),
        }
      : undefined;

  const visitWhere: Prisma.ExtensionVisitWhereInput = {
    farmer: farmerWhere,
    ...(query.officerId ? { officerId: query.officerId } : {}),
    ...(visitDateFilter ? { visitDate: visitDateFilter } : {}),
  };

  const enquiryWhere: Prisma.FarmerEnquiryWhereInput = {
    farmer: farmerWhere,
    ...(query.dateFrom || query.dateTo ? {
      createdAt: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const followUpWhere: Prisma.ExtensionFollowUpWhereInput = {
    farmer: farmerWhere,
    ...(query.officerId ? { officerId: query.officerId } : {}),
    ...(query.dateFrom || query.dateTo ? {
      scheduledDate: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const now = new Date();

  const [
    visitTotal, visitPlanned, visitInProgress, visitCompleted, visitCancelled,
    farmersReached,
    enquiryTotal, enquiryOpen, enquiryInProgress, enquiryResponded, enquiryResolved, enquiryClosed,
    followUpTotal, followUpPending, followUpScheduled, followUpCompleted, followUpCancelled, followUpOverdue,
    advisoryTotal, advisoryPublished, advisoryDraft, advisoryPendingReview,
    recTotal, recProvided, recCompleted, recNotImplemented,
  ] = await Promise.all([
    prisma.extensionVisit.count({ where: visitWhere }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'PLANNED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'IN_PROGRESS' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'COMPLETED' } }),
    prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'CANCELLED' } }),
    prisma.extensionVisit.findMany({
      where: visitWhere,
      select: { farmerId: true },
      distinct: ['farmerId'],
    }).then((r) => r.length),
    prisma.farmerEnquiry.count({ where: enquiryWhere }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'OPEN' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'IN_PROGRESS' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'RESPONDED' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'RESOLVED' } }),
    prisma.farmerEnquiry.count({ where: { ...enquiryWhere, status: 'CLOSED' } }),
    prisma.extensionFollowUp.count({ where: followUpWhere }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'PENDING' } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'SCHEDULED' } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'COMPLETED' } }),
    prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'CANCELLED' } }),
    prisma.extensionFollowUp.count({
      where: { ...followUpWhere, scheduledDate: { lt: now }, status: { notIn: ['COMPLETED', 'CANCELLED'] } },
    }),
    prisma.advisory.count({}),
    prisma.advisory.count({ where: { lifecycleStatus: 'PUBLISHED' } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'DRAFT' } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'PENDING_REVIEW' } }),
    prisma.extensionRecommendation.count({ where: { farmer: farmerWhere } }),
    prisma.extensionRecommendation.count({ where: { farmer: farmerWhere, status: 'PROVIDED' } }),
    prisma.extensionRecommendation.count({ where: { farmer: farmerWhere, status: 'COMPLETED' } }),
    prisma.extensionRecommendation.count({ where: { farmer: farmerWhere, status: 'NOT_IMPLEMENTED' } }),
  ]);

  return {
    visits: {
      total: visitTotal,
      planned: visitPlanned,
      inProgress: visitInProgress,
      completed: visitCompleted,
      cancelled: visitCancelled,
      rescheduled: visitTotal - visitPlanned - visitInProgress - visitCompleted - visitCancelled,
    },
    farmersReached,
    enquiries: {
      total: enquiryTotal,
      open: enquiryOpen,
      inProgress: enquiryInProgress,
      responded: enquiryResponded,
      resolved: enquiryResolved,
      closed: enquiryClosed,
    },
    followUps: {
      total: followUpTotal,
      pending: followUpPending,
      scheduled: followUpScheduled,
      completed: followUpCompleted,
      overdue: followUpOverdue,
      cancelled: followUpCancelled,
    },
    advisories: {
      total: advisoryTotal,
      published: advisoryPublished,
      draft: advisoryDraft,
      pendingReview: advisoryPendingReview,
    },
    recommendations: {
      total: recTotal,
      provided: recProvided,
      completed: recCompleted,
      notImplemented: recNotImplemented,
    },
  };
}

export async function getVisitReport(
  query: DashboardQuery,
  scope: GeographicalScope,
  page = 1,
  pageSize = 20
): Promise<{ visits: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const farmerWhere = buildFarmerGeoFilter(scope, query);
  const skip = (page - 1) * pageSize;

  const visitWhere: Prisma.ExtensionVisitWhereInput = {
    farmer: farmerWhere,
    ...(query.officerId ? { officerId: query.officerId } : {}),
    ...(query.dateFrom || query.dateTo ? {
      visitDate: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const [visits, total] = await prisma.$transaction([
    prisma.extensionVisit.findMany({
      where: visitWhere,
      select: {
        id: true, visitReference: true, visitDate: true, visitType: true, visitStatus: true,
        officer: { select: { id: true, fullName: true } },
        farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
      },
      orderBy: { visitDate: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.extensionVisit.count({ where: visitWhere }),
  ]);

  return { visits, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getEnquiryReport(
  query: DashboardQuery,
  scope: GeographicalScope,
  page = 1,
  pageSize = 20
): Promise<{ enquiries: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const farmerWhere = buildFarmerGeoFilter(scope, query);
  const skip = (page - 1) * pageSize;

  const where: Prisma.FarmerEnquiryWhereInput = {
    farmer: farmerWhere,
    ...(query.dateFrom || query.dateTo ? {
      createdAt: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const [enquiries, total] = await prisma.$transaction([
    prisma.farmerEnquiry.findMany({
      where,
      select: {
        id: true, enquiryRef: true, subject: true, category: true, priority: true, status: true, createdAt: true,
        farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
        assignedTo: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.farmerEnquiry.count({ where }),
  ]);

  return { enquiries, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getFollowUpReport(
  query: DashboardQuery,
  scope: GeographicalScope,
  page = 1,
  pageSize = 20
): Promise<{ followUps: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const farmerWhere = buildFarmerGeoFilter(scope, query);
  const skip = (page - 1) * pageSize;

  const where: Prisma.ExtensionFollowUpWhereInput = {
    farmer: farmerWhere,
    ...(query.officerId ? { officerId: query.officerId } : {}),
    ...(query.dateFrom || query.dateTo ? {
      scheduledDate: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
  };

  const [followUps, total] = await prisma.$transaction([
    prisma.extensionFollowUp.findMany({
      where,
      select: {
        id: true, followUpRef: true, scheduledDate: true, status: true, purpose: true, outcome: true,
        farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
        officer: { select: { id: true, fullName: true } },
      },
      orderBy: { scheduledDate: 'asc' },
      skip,
      take: pageSize,
    }),
    prisma.extensionFollowUp.count({ where }),
  ]);

  return { followUps, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}
