/**
 * src/modules/analytics/geography.analytics.service.ts
 *
 * Geographical analytics — Phase 9.
 * Aggregates data across the Zone → Block → Cell → Village hierarchy.
 * Always respects the user's geographical scope.
 */

import prisma from '../../config/database';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import { NotFoundError, AuthorizationError } from '../../common/errors/AppError';

// ---------------------------------------------------------------------------
// Institution-wide geographic summary (zone-level rollup)
// ---------------------------------------------------------------------------

export async function getGeographySummary(scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);

  const zones = await prisma.zone.findMany({
    where: { isActive: true },
    select: { id: true, name: true, code: true },
    orderBy: { name: 'asc' },
  });

  const zoneSummaries = await Promise.all(
    zones.map(async (z) => {
      const farmerWhere = { deletedAt: null, ...geoFilter, zoneId: z.id };
      const [farmers, verifiedFarmers, visits, openEnquiries, activeProgrammes] = await Promise.all([
        prisma.farmer.count({ where: farmerWhere }),
        prisma.farmer.count({ where: { ...farmerWhere, verificationStatus: 'VERIFIED' } }),
        prisma.extensionVisit.count({ where: { farmer: farmerWhere } }),
        prisma.farmerEnquiry.count({ where: { farmer: farmerWhere, status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] } } }),
        prisma.programme.count({ where: { lifecycleStatus: 'ACTIVE', geographicalTargets: { some: { zoneId: z.id } } } }),
      ]);
      return { zoneId: z.id, zoneName: z.name, zoneCode: z.code, farmers, verifiedFarmers, visits, openEnquiries, activeProgrammes };
    })
  );

  return {
    zones: zoneSummaries.filter((z) => z.farmers > 0 || z.activeProgrammes > 0),
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Zone drill-down
// ---------------------------------------------------------------------------

export async function getZoneSummary(zoneId: string, scope: GeographicalScope): Promise<object> {
  const zone = await prisma.zone.findUnique({ where: { id: zoneId }, select: { id: true, name: true, code: true, isActive: true } });
  if (!zone || !zone.isActive) throw new NotFoundError('Zone not found.');

  // Scope check
  if (scope.zoneIds !== null && !scope.zoneIds.includes(zoneId)) {
    throw new AuthorizationError('You do not have access to this zone.');
  }

  const farmerWhere = { deletedAt: null, zoneId };

  const blocks = await prisma.block.findMany({
    where: { zoneId, isActive: true },
    select: { id: true, name: true, code: true },
    orderBy: { name: 'asc' },
  });

  const blockStats = await Promise.all(
    blocks.map(async (b) => {
      const bFarmerWhere = { deletedAt: null, blockId: b.id };
      const farmers = await prisma.farmer.count({ where: bFarmerWhere });
      const verified = await prisma.farmer.count({ where: { ...bFarmerWhere, verificationStatus: 'VERIFIED' } });
      return { blockId: b.id, blockName: b.name, blockCode: b.code, farmers, verified };
    })
  );

  const [totalFarmers, verifiedFarmers, totalVisits, completedVisits, openEnquiries, pendingFollowUps] = await Promise.all([
    prisma.farmer.count({ where: farmerWhere }),
    prisma.farmer.count({ where: { ...farmerWhere, verificationStatus: 'VERIFIED' } }),
    prisma.extensionVisit.count({ where: { farmer: farmerWhere } }),
    prisma.extensionVisit.count({ where: { farmer: farmerWhere, visitStatus: 'COMPLETED' } }),
    prisma.farmerEnquiry.count({ where: { farmer: farmerWhere, status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] } } }),
    prisma.extensionFollowUp.count({ where: { farmer: farmerWhere, status: { in: ['PENDING', 'SCHEDULED'] } } }),
  ]);

  return {
    zone: { id: zone.id, name: zone.name, code: zone.code },
    farmers: { total: totalFarmers, verified: verifiedFarmers },
    visits: { total: totalVisits, completed: completedVisits },
    openEnquiries, pendingFollowUps,
    blocks: blockStats,
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Block drill-down
// ---------------------------------------------------------------------------

export async function getBlockSummary(blockId: string, scope: GeographicalScope): Promise<object> {
  const block = await prisma.block.findUnique({ where: { id: blockId }, select: { id: true, name: true, code: true, zoneId: true, isActive: true } });
  if (!block || !block.isActive) throw new NotFoundError('Block not found.');

  if (scope.zoneIds !== null && !scope.zoneIds.includes(block.zoneId)) {
    throw new AuthorizationError('You do not have access to this block.');
  }
  if (scope.blockIds !== null && !scope.blockIds.includes(blockId)) {
    throw new AuthorizationError('You do not have access to this block.');
  }

  const farmerWhere = { deletedAt: null, blockId };
  const cells = await prisma.cell.findMany({ where: { blockId, isActive: true }, select: { id: true, name: true, code: true }, orderBy: { name: 'asc' } });

  const cellStats = await Promise.all(
    cells.map(async (c) => {
      const farmers = await prisma.farmer.count({ where: { deletedAt: null, cellId: c.id } });
      const verified = await prisma.farmer.count({ where: { deletedAt: null, cellId: c.id, verificationStatus: 'VERIFIED' } });
      return { cellId: c.id, cellName: c.name, cellCode: c.code, farmers, verified };
    })
  );

  const [totalFarmers, verifiedFarmers, totalVisits, completedVisits] = await Promise.all([
    prisma.farmer.count({ where: farmerWhere }),
    prisma.farmer.count({ where: { ...farmerWhere, verificationStatus: 'VERIFIED' } }),
    prisma.extensionVisit.count({ where: { farmer: farmerWhere } }),
    prisma.extensionVisit.count({ where: { farmer: farmerWhere, visitStatus: 'COMPLETED' } }),
  ]);

  return {
    block: { id: block.id, name: block.name, code: block.code, zoneId: block.zoneId },
    farmers: { total: totalFarmers, verified: verifiedFarmers },
    visits: { total: totalVisits, completed: completedVisits },
    cells: cellStats,
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Cell drill-down
// ---------------------------------------------------------------------------

export async function getCellSummary(cellId: string, scope: GeographicalScope): Promise<object> {
  const cell = await prisma.cell.findUnique({ where: { id: cellId }, select: { id: true, name: true, code: true, blockId: true, isActive: true } });
  if (!cell || !cell.isActive) throw new NotFoundError('Cell not found.');

  if (scope.cellIds !== null && !scope.cellIds.includes(cellId)) {
    throw new AuthorizationError('You do not have access to this cell.');
  }

  const farmerWhere = { deletedAt: null, cellId };
  const villages = await prisma.village.findMany({ where: { cellId, isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } });

  const villageStats = await Promise.all(
    villages.map(async (v) => {
      const farmers = await prisma.farmer.count({ where: { deletedAt: null, villageId: v.id } });
      return { villageId: v.id, villageName: v.name, farmers };
    })
  );

  const [totalFarmers, verifiedFarmers, totalVisits, pendingFollowUps, openEnquiries] = await Promise.all([
    prisma.farmer.count({ where: farmerWhere }),
    prisma.farmer.count({ where: { ...farmerWhere, verificationStatus: 'VERIFIED' } }),
    prisma.extensionVisit.count({ where: { farmer: farmerWhere } }),
    prisma.extensionFollowUp.count({ where: { farmer: farmerWhere, status: { in: ['PENDING', 'SCHEDULED'] } } }),
    prisma.farmerEnquiry.count({ where: { farmer: farmerWhere, status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] } } }),
  ]);

  return {
    cell: { id: cell.id, name: cell.name, code: cell.code, blockId: cell.blockId },
    farmers: { total: totalFarmers, verified: verifiedFarmers },
    visits: totalVisits, pendingFollowUps, openEnquiries,
    villages: villageStats,
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Village summary
// ---------------------------------------------------------------------------

export async function getVillageSummary(villageId: string, scope: GeographicalScope): Promise<object> {
  const village = await prisma.village.findUnique({ where: { id: villageId }, select: { id: true, name: true, cellId: true, isActive: true } });
  if (!village || !village.isActive) throw new NotFoundError('Village not found.');

  if (scope.cellIds !== null && !scope.cellIds.includes(village.cellId)) {
    throw new AuthorizationError('You do not have access to this village.');
  }

  const farmerWhere = { deletedAt: null, villageId };
  const [farmers, verified, visits] = await Promise.all([
    prisma.farmer.count({ where: farmerWhere }),
    prisma.farmer.count({ where: { ...farmerWhere, verificationStatus: 'VERIFIED' } }),
    prisma.extensionVisit.count({ where: { farmer: farmerWhere } }),
  ]);

  return {
    village: { id: village.id, name: village.name, cellId: village.cellId },
    farmers: { total: farmers, verified },
    visits,
    generatedAt: new Date().toISOString(),
  };
}
