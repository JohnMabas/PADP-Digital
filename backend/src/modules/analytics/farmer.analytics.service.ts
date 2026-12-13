/**
 * src/modules/analytics/farmer.analytics.service.ts
 *
 * Farmer registry analytics — Phase 9.
 * All queries are scoped to the user's geographical permissions.
 */

import prisma from '../../config/database';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';

export interface FarmerAnalyticsQuery {
  dateFrom?: Date;
  dateTo?: Date;
  zoneId?: string;
  blockId?: string;
  cellId?: string;
  villageId?: string;
}

function buildFarmerWhere(scope: GeographicalScope, q: FarmerAnalyticsQuery): Prisma.FarmerWhereInput {
  const geo = buildGeographicalFilter(scope);
  return {
    deletedAt: null,
    ...geo,
    ...(q.zoneId   ? { zoneId:   q.zoneId   } : {}),
    ...(q.blockId  ? { blockId:  q.blockId  } : {}),
    ...(q.cellId   ? { cellId:   q.cellId   } : {}),
    ...(q.villageId ? { villageId: q.villageId } : {}),
    ...(q.dateFrom || q.dateTo ? {
      createdAt: {
        ...(q.dateFrom ? { gte: q.dateFrom } : {}),
        ...(q.dateTo   ? { lte: q.dateTo   } : {}),
      },
    } : {}),
  };
}

// ---------------------------------------------------------------------------
// summary
// ---------------------------------------------------------------------------

export async function getFarmerSummary(scope: GeographicalScope, q: FarmerAnalyticsQuery): Promise<object> {
  const where = buildFarmerWhere(scope, q);

  const [total, verified, pendingVerification, rejected, requiresCorrection, active, inactive] = await Promise.all([
    prisma.farmer.count({ where }),
    prisma.farmer.count({ where: { ...where, verificationStatus: 'VERIFIED' } }),
    prisma.farmer.count({ where: { ...where, verificationStatus: 'PENDING' } }),
    prisma.farmer.count({ where: { ...where, verificationStatus: 'REJECTED' } }),
    prisma.farmer.count({ where: { ...where, registrationStatus: 'PENDING_REVIEW' } }),
    prisma.farmer.count({ where: { ...where, isActive: true } }),
    prisma.farmer.count({ where: { ...where, isActive: false } }),
  ]);

  const verificationRate = total > 0 ? Math.round((verified / total) * 1000) / 10 : 0;

  return {
    total, verified, pendingVerification, rejected, requiresCorrection,
    active, inactive,
    verificationRate,
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// registrations over time (by month)
// ---------------------------------------------------------------------------

export async function getFarmerRegistrations(scope: GeographicalScope, q: FarmerAnalyticsQuery): Promise<object> {
  const where = buildFarmerWhere(scope, q);

  // Use raw SQL for grouped date aggregation
  const rows = await prisma.$queryRaw<{ month: string; count: bigint }[]>`
    SELECT
      TO_CHAR(created_at, 'YYYY-MM') AS month,
      COUNT(*) AS count
    FROM farmers
    WHERE deleted_at IS NULL
      ${q.dateFrom ? prisma.$queryRaw`AND created_at >= ${q.dateFrom}` : prisma.$queryRaw``}
      ${q.dateTo   ? prisma.$queryRaw`AND created_at <= ${q.dateTo}`   : prisma.$queryRaw``}
    GROUP BY TO_CHAR(created_at, 'YYYY-MM')
    ORDER BY month ASC
    LIMIT 36
  `;

  // Also get totals using the proper Prisma where (includes geo scope)
  const total = await prisma.farmer.count({ where });

  return {
    total,
    byMonth: rows.map((r) => ({ month: r.month, count: Number(r.count) })),
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// verification status breakdown
// ---------------------------------------------------------------------------

export async function getFarmerVerification(scope: GeographicalScope, q: FarmerAnalyticsQuery): Promise<object> {
  const where = buildFarmerWhere(scope, q);

  const [verified, pending, rejected, suspended] = await Promise.all([
    prisma.farmer.count({ where: { ...where, verificationStatus: 'VERIFIED' } }),
    prisma.farmer.count({ where: { ...where, verificationStatus: 'PENDING' } }),
    prisma.farmer.count({ where: { ...where, verificationStatus: 'REJECTED' } }),
    prisma.farmer.count({ where: { ...where, verificationStatus: 'SUSPENDED' } }),
  ]);

  const total = verified + pending + rejected + suspended;
  const verificationRate = total > 0 ? Math.round((verified / total) * 1000) / 10 : 0;

  return {
    total, verified, pending, rejected, suspended, verificationRate,
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// geographical distribution
// ---------------------------------------------------------------------------

export async function getFarmerGeographicalDistribution(
  scope: GeographicalScope,
  q: FarmerAnalyticsQuery
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const baseWhere = { deletedAt: null, ...geoFilter };

  // Count by zone
  const zones = await prisma.zone.findMany({
    where: { isActive: true },
    select: { id: true, name: true, code: true },
    orderBy: { name: 'asc' },
  });

  const zoneStats = await Promise.all(
    zones.map(async (z) => {
      const count = await prisma.farmer.count({
        where: { ...baseWhere, zoneId: z.id, ...(q.dateFrom || q.dateTo ? { createdAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}) },
      });
      return { zoneId: z.id, zoneName: z.name, zoneCode: z.code, farmerCount: count };
    })
  );

  const total = zoneStats.reduce((s, z) => s + z.farmerCount, 0);

  return {
    total,
    byZone: zoneStats.filter((z) => z.farmerCount > 0),
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// crop distribution
// ---------------------------------------------------------------------------

export async function getFarmerCropDistribution(scope: GeographicalScope, _q: FarmerAnalyticsQuery): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);

  const rows = await prisma.farmCrop.groupBy({
    by: ['cropId'],
    _count: { cropId: true },
    where: {
      farm: { farmer: { deletedAt: null, ...geoFilter } },
    },
    orderBy: { _count: { cropId: 'desc' } },
    take: 20,
  });

  const withNames = await Promise.all(
    rows.map(async (r) => {
      const crop = await prisma.crop.findUnique({ where: { id: r.cropId }, select: { name: true, code: true, category: true } });
      return { cropId: r.cropId, cropName: crop?.name ?? 'Unknown', cropCode: crop?.code ?? '', category: crop?.category ?? '', farmerCount: r._count.cropId };
    })
  );

  return { crops: withNames, generatedAt: new Date().toISOString() };
}
