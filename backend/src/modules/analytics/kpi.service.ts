/**
 * src/modules/analytics/kpi.service.ts
 *
 * KPI (Key Performance Indicator) calculations — Phase 9.
 *
 * Every KPI defines:
 *  - numerator: what is counted as the success measure
 *  - denominator: the base population
 *  - formula: numerator / denominator * 100
 *  - period: the reporting window
 *
 * [REQUIRES PADP VALIDATION] No official performance targets are set here.
 * Target values must be formally approved by PADP before implementation.
 */

import prisma from '../../config/database';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';

export interface KpiQuery {
  dateFrom?: Date;
  dateTo?: Date;
  zoneId?: string;
}

function safe(numerator: number, denominator: number): number {
  if (denominator === 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10; // 1 dp percentage
}

export async function getKpiMetrics(scope: GeographicalScope, q: KpiQuery): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmerBase = { deletedAt: null, ...geoFilter, ...(q.zoneId ? { zoneId: q.zoneId } : {}) };
  const dateRange = q.dateFrom || q.dateTo
    ? { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) }
    : undefined;
  const now = new Date();

  // -------------------------------------------------------------------------
  // 1. Farmer registration
  // -------------------------------------------------------------------------
  const totalFarmers   = await prisma.farmer.count({ where: farmerBase });
  const verifiedFarmers = await prisma.farmer.count({ where: { ...farmerBase, verificationStatus: 'VERIFIED' } });
  const newFarmers      = dateRange
    ? await prisma.farmer.count({ where: { ...farmerBase, createdAt: dateRange } })
    : null;

  // -------------------------------------------------------------------------
  // 2. Extension service delivery
  // -------------------------------------------------------------------------
  const visitWhere = { farmer: farmerBase, ...(dateRange ? { visitDate: dateRange } : {}) };
  const completedVisits = await prisma.extensionVisit.count({ where: { ...visitWhere, visitStatus: 'COMPLETED' } });
  const farmersReached  = await prisma.extensionVisit.findMany({ where: visitWhere, select: { farmerId: true }, distinct: ['farmerId'] }).then((r) => r.length);

  const followUpWhere = { farmer: farmerBase };
  const totalFollowUps     = await prisma.extensionFollowUp.count({ where: followUpWhere });
  const completedFollowUps = await prisma.extensionFollowUp.count({ where: { ...followUpWhere, status: 'COMPLETED' } });

  const totalEnquiries    = await prisma.farmerEnquiry.count({ where: { farmer: farmerBase } });
  const resolvedEnquiries = await prisma.farmerEnquiry.count({ where: { farmer: farmerBase, status: { in: ['RESOLVED', 'CLOSED'] } } });

  // -------------------------------------------------------------------------
  // 3. Programme implementation
  // -------------------------------------------------------------------------
  const activePrograms  = await prisma.programme.count({ where: { lifecycleStatus: 'ACTIVE' } });
  const totalBen        = await prisma.programmeBeneficiary.count({ where: { farmer: farmerBase } });
  const approvedApps    = await prisma.programmeApplication.count({ where: { status: 'APPROVED' } });
  const rejectedApps    = await prisma.programmeApplication.count({ where: { status: 'REJECTED' } });
  const totalAct        = await prisma.programmeActivity.count({});
  const completedAct    = await prisma.programmeActivity.count({ where: { status: 'COMPLETED' } });
  const totalAtt        = await prisma.programmeAttendance.count({ where: { status: { in: ['PRESENT', 'ABSENT', 'EXCUSED'] } } });
  const presentAtt      = await prisma.programmeAttendance.count({ where: { status: 'PRESENT' } });

  // -------------------------------------------------------------------------
  // 4. Data quality
  // -------------------------------------------------------------------------
  const missingPhone = await prisma.farmer.count({ where: { ...farmerBase, phoneNumber: null } });
  const missingCell  = await prisma.farmer.count({ where: { ...farmerBase, cellId: null } });
  const missingZone  = await prisma.farmer.count({ where: { ...farmerBase, zoneId: null } });
  const potentialDuplicates = await prisma.duplicateReview.count({ where: { status: 'PENDING' } });

  return {
    calculatedAt: now.toISOString(),
    period: { from: q.dateFrom ?? null, to: q.dateTo ?? null },
    farmerRegistration: {
      total: totalFarmers,
      verified: verifiedFarmers,
      verificationRate: { value: safe(verifiedFarmers, totalFarmers), numerator: verifiedFarmers, denominator: totalFarmers, unit: '%' },
      newInPeriod: newFarmers,
    },
    extensionServiceDelivery: {
      completedVisits,
      farmersReached,
      followUpCompletionRate: { value: safe(completedFollowUps, totalFollowUps), numerator: completedFollowUps, denominator: totalFollowUps, unit: '%' },
      enquiryResolutionRate:  { value: safe(resolvedEnquiries, totalEnquiries), numerator: resolvedEnquiries, denominator: totalEnquiries, unit: '%' },
    },
    programmeImplementation: {
      activePrograms,
      totalBeneficiaries: totalBen,
      applicationApprovalRate: { value: safe(approvedApps, approvedApps + rejectedApps), numerator: approvedApps, denominator: approvedApps + rejectedApps, unit: '%' },
      activityCompletionRate:  { value: safe(completedAct, totalAct), numerator: completedAct, denominator: totalAct, unit: '%' },
      attendanceRate:          { value: safe(presentAtt, totalAtt), numerator: presentAtt, denominator: totalAtt, unit: '%' },
    },
    dataQuality: {
      farmersWithoutPhone:     { count: missingPhone, rate: safe(missingPhone, totalFarmers) },
      farmersWithoutCell:      { count: missingCell,  rate: safe(missingCell,  totalFarmers) },
      farmersWithoutZone:      { count: missingZone,  rate: safe(missingZone,  totalFarmers) },
      pendingDuplicateReviews: potentialDuplicates,
    },
    note: '[REQUIRES PADP VALIDATION] No official performance targets have been set. These are raw metrics only.',
  };
}
