/**
 * src/modules/analytics/dashboard.service.ts
 *
 * Role-scoped dashboard service — Phase 9.
 *
 * Returns dashboard data based on the authenticated user's permissions
 * and geographical scope. Never uses frontend-supplied role claims.
 */

import prisma from '../../config/database';
import { buildGeographicalFilter, loadUserPermissions } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';

// ---------------------------------------------------------------------------
// Institution-wide summary dashboard
// ---------------------------------------------------------------------------

export async function getInstitutionDashboard(scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmerBase = { deletedAt: null, ...geoFilter };
  const now = new Date();

  const [
    totalFarmers, verifiedFarmers, pendingVerification,
    totalFarms,
    activePrograms, pendingApprovalProgs,
    totalBeneficiaries,
    totalVisits, completedVisits,
    pendingFollowUps, overdueFollowUps,
    openEnquiries,
    publishedAdvisories,
  ] = await Promise.all([
    prisma.farmer.count({ where: farmerBase }),
    prisma.farmer.count({ where: { ...farmerBase, verificationStatus: 'VERIFIED' } }),
    prisma.farmer.count({ where: { ...farmerBase, verificationStatus: 'PENDING' } }),
    prisma.farm.count({ where: { farmer: farmerBase, isActive: true } }),
    prisma.programme.count({ where: { lifecycleStatus: 'ACTIVE' } }),
    prisma.programme.count({ where: { lifecycleStatus: 'PENDING_APPROVAL' } }),
    prisma.programmeBeneficiary.count({ where: { farmer: farmerBase } }),
    prisma.extensionVisit.count({ where: { farmer: farmerBase } }),
    prisma.extensionVisit.count({ where: { farmer: farmerBase, visitStatus: 'COMPLETED' } }),
    prisma.extensionFollowUp.count({ where: { farmer: farmerBase, status: { in: ['PENDING', 'SCHEDULED'] } } }),
    prisma.extensionFollowUp.count({ where: { farmer: farmerBase, scheduledDate: { lt: now }, status: { notIn: ['COMPLETED', 'CANCELLED', 'RESCHEDULED'] } } }),
    prisma.farmerEnquiry.count({ where: { farmer: farmerBase, status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] } } }),
    prisma.advisory.count({ where: { lifecycleStatus: 'PUBLISHED' } }),
  ]);

  return {
    farmers: { total: totalFarmers, verified: verifiedFarmers, pendingVerification },
    farms: { total: totalFarms },
    programmes: { active: activePrograms, pendingApproval: pendingApprovalProgs },
    beneficiaries: { total: totalBeneficiaries },
    visits: { total: totalVisits, completed: completedVisits },
    followUps: { pending: pendingFollowUps, overdue: overdueFollowUps },
    enquiries: { open: openEnquiries },
    advisories: { published: publishedAdvisories },
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Summary dashboard (auto-scoped from user permissions)
// ---------------------------------------------------------------------------

export async function getDashboardSummary(userId: string): Promise<object> {
  const perms = await loadUserPermissions(userId);
  const scope = perms.scope;
  const hasInstitutionWide = scope.zoneIds === null;

  if (hasInstitutionWide) {
    return getInstitutionDashboard(scope);
  }

  // Scoped dashboard — same data but limited to authorised geo
  return getInstitutionDashboard(scope);
}

// ---------------------------------------------------------------------------
// Trends — new farmers and visits over last 12 months
// ---------------------------------------------------------------------------

export async function getDashboardTrends(scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmerBase = { deletedAt: null, ...geoFilter };

  // Last 12 full months
  const months: { label: string; from: Date; to: Date }[] = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const from = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const to   = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);
    months.push({ label: `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}`, from, to });
  }

  const trends = await Promise.all(
    months.map(async (m) => {
      const [newFarmers, completedVisits] = await Promise.all([
        prisma.farmer.count({ where: { ...farmerBase, createdAt: { gte: m.from, lte: m.to } } }),
        prisma.extensionVisit.count({ where: { farmer: farmerBase, visitDate: { gte: m.from, lte: m.to }, visitStatus: 'COMPLETED' } }),
      ]);
      return { month: m.label, newFarmers, completedVisits };
    })
  );

  return { trends, generatedAt: new Date().toISOString() };
}
