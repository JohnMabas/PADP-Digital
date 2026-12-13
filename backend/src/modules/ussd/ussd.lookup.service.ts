/**
 * src/modules/ussd/ussd.lookup.service.ts
 * USSD farmer lookup, officer lookup, geography, advisory, and analytics — Phase 12.
 */
import prisma from '../../config/database';

// ---------------------------------------------------------------------------
// Farmer lookup by phone
// ---------------------------------------------------------------------------
export async function lookupFarmerByPhone(phone: string): Promise<{ found: boolean; count: number; farmer?: { farmerCode: string; firstName: string; lastName: string; verificationStatus: string } | null }> {
  const farmers = await prisma.farmer.findMany({
    where: { phoneNumber: phone, deletedAt: null, isActive: true },
    select: { id: true, farmerCode: true, firstName: true, lastName: true, verificationStatus: true },
    take: 2,
  });
  if (farmers.length === 0) return { found: false, count: 0 };
  if (farmers.length > 1) return { found: true, count: farmers.length }; // multiple — do not expose
  return { found: true, count: 1, farmer: farmers[0] };
}

// ---------------------------------------------------------------------------
// Extension officer lookup by cell/block/zone
// ---------------------------------------------------------------------------
export async function findOfficersByArea(opts: { cellId?: string; blockId?: string; zoneId?: string }): Promise<string> {
  const where = {
    isActive: true,
    OR: [
      ...(opts.cellId  ? [{ cellId:  opts.cellId  }] : []),
      ...(opts.blockId ? [{ blockId: opts.blockId }] : []),
      ...(opts.zoneId  ? [{ zoneId:  opts.zoneId  }] : []),
    ],
  };
  if (where.OR.length === 0) return 'No area specified.';

  const assignments = await prisma.staffAssignment.findMany({
    where, take: 3,
    include: { user: { select: { fullName: true, phoneNumber: true } } },
  });

  if (assignments.length === 0) return 'No extension officer assigned to this area.\n\nContact PADP head office for assistance.';

  return assignments.map((a) => `${a.user.fullName}${a.user.phoneNumber ? '\n' + a.user.phoneNumber : ''}`).join('\n\n');
}

// ---------------------------------------------------------------------------
// Zone list (paginated) for USSD selection
// ---------------------------------------------------------------------------
export async function listZonesShort(page = 1): Promise<{ items: string; hasMore: boolean }> {
  const ps = 5; const skip = (page - 1) * ps;
  const zones = await prisma.zone.findMany({ where: { isActive: true }, select: { id: true, name: true, code: true }, orderBy: { name: 'asc' }, skip, take: ps + 1 });
  const hasMore = zones.length > ps; const items = zones.slice(0, ps);
  const text = items.map((z, i) => `${skip + i + 1}. ${z.name}`).join('\n');
  return { items: text, hasMore };
}

export async function getZoneById(id: string): Promise<{ id: string; name: string } | null> {
  return prisma.zone.findUnique({ where: { id }, select: { id: true, name: true } });
}

// ---------------------------------------------------------------------------
// Published advisory — short summary for USSD
// ---------------------------------------------------------------------------
export async function getLatestAdvisories(limit = 3): Promise<string> {
  const advisories = await prisma.advisory.findMany({
    where: { lifecycleStatus: 'PUBLISHED' },
    select: { title: true, content: true },
    orderBy: { publishedAt: 'desc' },
    take: limit,
  });
  if (advisories.length === 0) return 'No advisories available at this time.';
  return advisories.map((a, i) => `${i + 1}. ${a.title}`).join('\n');
}

export async function getAdvisoryContent(index: number): Promise<string> {
  const advisories = await prisma.advisory.findMany({
    where: { lifecycleStatus: 'PUBLISHED' },
    select: { title: true, content: true },
    orderBy: { publishedAt: 'desc' },
    take: 5,
  });
  const a = advisories[index - 1];
  if (!a) return 'Advisory not found.';
  // Truncate for USSD
  const short = a.content.slice(0, 150).replace(/\n/g, ' ');
  return `${a.title}\n\n${short}${a.content.length > 150 ? '...' : ''}`;
}

// ---------------------------------------------------------------------------
// USSD analytics
// ---------------------------------------------------------------------------
export async function getUssdAnalytics(query: { dateFrom?: Date; dateTo?: Date }): Promise<object> {
  const dateWhere = query.dateFrom || query.dateTo
    ? { createdAt: { ...(query.dateFrom ? { gte: query.dateFrom } : {}), ...(query.dateTo ? { lte: query.dateTo } : {}) } }
    : {};

  const [totalSessions, activeSessions, expiredSessions, terminatedSessions,
    totalRegistrations, pendingRegistrations, approvedRegistrations, rejectedRegistrations,
    totalLogs] = await Promise.all([
    prisma.uSSDSession.count({ where: dateWhere }),
    prisma.uSSDSession.count({ where: { ...dateWhere, status: 'ACTIVE' } }),
    prisma.uSSDSession.count({ where: { ...dateWhere, status: 'EXPIRED' } }),
    prisma.uSSDSession.count({ where: { ...dateWhere, status: 'TERMINATED' } }),
    prisma.uSSDRegistrationRequest.count({ where: dateWhere }),
    prisma.uSSDRegistrationRequest.count({ where: { ...dateWhere, status: 'PENDING_VERIFICATION' } }),
    prisma.uSSDRegistrationRequest.count({ where: { ...dateWhere, status: 'APPROVED' } }),
    prisma.uSSDRegistrationRequest.count({ where: { ...dateWhere, status: 'REJECTED' } }),
    prisma.uSSDRequestLog.count({ where: dateWhere }),
  ]);

  return {
    sessions: { total: totalSessions, active: activeSessions, expired: expiredSessions, terminated: terminatedSessions },
    registrations: { total: totalRegistrations, pending: pendingRegistrations, approved: approvedRegistrations, rejected: rejectedRegistrations },
    requestLogs: totalLogs,
    generatedAt: new Date().toISOString(),
  };
}
