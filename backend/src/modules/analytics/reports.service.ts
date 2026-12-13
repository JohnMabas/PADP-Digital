/**
 * src/modules/analytics/reports.service.ts
 * Report generation services — Phase 9.
 */
import prisma from '../../config/database';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';

export interface ReportQuery {
  page?: number; pageSize?: number;
  dateFrom?: Date; dateTo?: Date;
  zoneId?: string; blockId?: string; cellId?: string;
  status?: string; departmentId?: string; officerId?: string;
  programmeId?: string; category?: string;
}

function pg(q: ReportQuery) {
  const p = q.page ?? 1;
  const ps = Math.min(q.pageSize ?? 50, 500);
  return { p, ps, skip: (p - 1) * ps };
}

function farmerGeo(scope: GeographicalScope, q: ReportQuery): Prisma.FarmerWhereInput {
  const geo = buildGeographicalFilter(scope);
  return {
    deletedAt: null, ...geo,
    ...(q.zoneId  ? { zoneId: q.zoneId }   : {}),
    ...(q.blockId ? { blockId: q.blockId } : {}),
    ...(q.cellId  ? { cellId: q.cellId }   : {}),
    ...(q.dateFrom || q.dateTo ? { createdAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}),
  };
}

// --- Farmer reports ---

export async function getFarmerRegistrationReport(scope: GeographicalScope, q: ReportQuery) {
  const { p, ps, skip } = pg(q);
  const where: Prisma.FarmerWhereInput = { ...farmerGeo(scope, q), ...(q.status ? { verificationStatus: q.status as never } : {}) };
  const [data, total] = await prisma.$transaction([
    prisma.farmer.findMany({
      where, skip, take: ps, orderBy: { createdAt: 'desc' },
      select: { id: true, farmerCode: true, firstName: true, lastName: true, phoneNumber: true, verificationStatus: true, registrationStatus: true, registrationDate: true, createdAt: true, registeredBy: { select: { id: true, fullName: true } }, cell: { select: { name: true } } },
    }),
    prisma.farmer.count({ where }),
  ]);
  return { data, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps), reportType: 'farmer_registration', generatedAt: new Date().toISOString(), filters: q };
}

export async function getFarmerVerificationReport(scope: GeographicalScope, q: ReportQuery) {
  const { p, ps, skip } = pg(q);
  const geo = buildGeographicalFilter(scope);
  const where: Prisma.FarmerWhereInput = { deletedAt: null, ...geo, ...(q.status ? { verificationStatus: q.status as never } : {}), ...(q.dateFrom || q.dateTo ? { verifiedAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}) };
  const [data, total] = await prisma.$transaction([
    prisma.farmer.findMany({
      where, skip, take: ps, orderBy: { verifiedAt: 'desc' },
      select: { id: true, farmerCode: true, firstName: true, lastName: true, verificationStatus: true, verifiedAt: true, verifiedBy: { select: { id: true, fullName: true } }, cell: { select: { name: true } } },
    }),
    prisma.farmer.count({ where }),
  ]);
  return { data, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps), reportType: 'farmer_verification', generatedAt: new Date().toISOString(), filters: q };
}

// --- Extension reports ---

export async function getExtensionVisitReport(scope: GeographicalScope, q: ReportQuery) {
  const { p, ps, skip } = pg(q);
  const farmerWhere = farmerGeo(scope, q);
  const where: Prisma.ExtensionVisitWhereInput = { farmer: farmerWhere, ...(q.officerId ? { officerId: q.officerId } : {}), ...(q.status ? { visitStatus: q.status as never } : {}), ...(q.dateFrom || q.dateTo ? { visitDate: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}) };
  const [data, total] = await prisma.$transaction([
    prisma.extensionVisit.findMany({ where, skip, take: ps, orderBy: { visitDate: 'desc' }, select: { id: true, visitReference: true, visitDate: true, visitType: true, visitStatus: true, farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } }, officer: { select: { id: true, fullName: true } }, createdAt: true } }),
    prisma.extensionVisit.count({ where }),
  ]);
  return { data, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps), reportType: 'extension_visits', generatedAt: new Date().toISOString(), filters: q };
}

export async function getEnquiryReport(scope: GeographicalScope, q: ReportQuery) {
  const { p, ps, skip } = pg(q);
  const farmerWhere = farmerGeo(scope, q);
  const where: Prisma.FarmerEnquiryWhereInput = { farmer: farmerWhere, ...(q.status ? { status: q.status as never } : {}), ...(q.category ? { category: q.category as never } : {}), ...(q.officerId ? { assignedToId: q.officerId } : {}), ...(q.dateFrom || q.dateTo ? { createdAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}) };
  const [data, total] = await prisma.$transaction([
    prisma.farmerEnquiry.findMany({ where, skip, take: ps, orderBy: { createdAt: 'desc' }, select: { id: true, enquiryRef: true, subject: true, category: true, priority: true, status: true, farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } }, assignedTo: { select: { id: true, fullName: true } }, createdAt: true, resolvedAt: true } }),
    prisma.farmerEnquiry.count({ where }),
  ]);
  return { data, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps), reportType: 'enquiries', generatedAt: new Date().toISOString(), filters: q };
}

export async function getFollowUpReport(scope: GeographicalScope, q: ReportQuery) {
  const { p, ps, skip } = pg(q);
  const farmerWhere = farmerGeo(scope, q);
  const now = new Date();
  const where: Prisma.ExtensionFollowUpWhereInput = { farmer: farmerWhere, ...(q.officerId ? { officerId: q.officerId } : {}), ...(q.status ? { status: q.status as never } : {}), ...(q.dateFrom || q.dateTo ? { scheduledDate: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}) };
  const [rawData, total] = await prisma.$transaction([
    prisma.extensionFollowUp.findMany({ where, skip, take: ps, orderBy: { scheduledDate: 'asc' }, select: { id: true, followUpRef: true, scheduledDate: true, status: true, purpose: true, outcome: true, completedAt: true, farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } }, officer: { select: { id: true, fullName: true } } } }),
    prisma.extensionFollowUp.count({ where }),
  ]);
  const data = rawData.map((f) => ({ ...f, isOverdue: f.scheduledDate < now && !['COMPLETED', 'CANCELLED', 'RESCHEDULED'].includes(f.status) }));
  return { data, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps), reportType: 'follow_ups', generatedAt: new Date().toISOString(), filters: q };
}

// --- Programme reports ---

export async function getProgrammeStatusReport(q: ReportQuery) {
  const { p, ps, skip } = pg(q);
  const where: Prisma.ProgrammeWhereInput = { ...(q.status ? { lifecycleStatus: q.status as never } : {}), ...(q.category ? { category: q.category as never } : {}), ...(q.departmentId ? { departmentId: q.departmentId } : {}), ...(q.dateFrom || q.dateTo ? { startDate: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}) };
  const [data, total] = await prisma.$transaction([
    prisma.programme.findMany({ where, skip, take: ps, orderBy: { createdAt: 'desc' }, select: { id: true, programmeRef: true, name: true, category: true, lifecycleStatus: true, startDate: true, endDate: true, targetBeneficiaryCount: true, department: { select: { id: true, name: true } }, manager: { select: { id: true, fullName: true } }, _count: { select: { beneficiaries: true, applications: true } }, createdAt: true } }),
    prisma.programme.count({ where }),
  ]);
  return { data, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps), reportType: 'programme_status', generatedAt: new Date().toISOString(), filters: q };
}

export async function getBeneficiaryReport(scope: GeographicalScope, q: ReportQuery) {
  const { p, ps, skip } = pg(q);
  const geo = buildGeographicalFilter(scope);
  const where: Prisma.ProgrammeBeneficiaryWhereInput = { farmer: { deletedAt: null, ...geo, ...(q.zoneId ? { zoneId: q.zoneId } : {}), ...(q.cellId ? { cellId: q.cellId } : {}) }, ...(q.programmeId ? { programmeId: q.programmeId } : {}), ...(q.status ? { lifecycleStatus: q.status as never } : {}), ...(q.dateFrom || q.dateTo ? { enrolledAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}) };
  const [data, total] = await prisma.$transaction([
    prisma.programmeBeneficiary.findMany({ where, skip, take: ps, orderBy: { enrolledAt: 'desc' }, select: { id: true, beneficiaryRef: true, lifecycleStatus: true, verificationStatus: true, registrationSource: true, enrolledAt: true, programme: { select: { id: true, name: true, programmeRef: true } }, farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } }, enrolledBy: { select: { id: true, fullName: true } } } }),
    prisma.programmeBeneficiary.count({ where }),
  ]);
  return { data, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps), reportType: 'beneficiaries', generatedAt: new Date().toISOString(), filters: q };
}

export async function getProgrammeApplicationReport(q: ReportQuery) {
  const { p, ps, skip } = pg(q);
  const where: Prisma.ProgrammeApplicationWhereInput = { ...(q.programmeId ? { programmeId: q.programmeId } : {}), ...(q.status ? { status: q.status as never } : {}), ...(q.dateFrom || q.dateTo ? { createdAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}) };
  const [data, total] = await prisma.$transaction([
    prisma.programmeApplication.findMany({ where, skip, take: ps, orderBy: { createdAt: 'desc' }, select: { id: true, applicationRef: true, status: true, eligibilityResult: true, submittedAt: true, createdAt: true, programme: { select: { id: true, name: true } }, farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } }, reviewedBy: { select: { id: true, fullName: true } } } }),
    prisma.programmeApplication.count({ where }),
  ]);
  return { data, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps), reportType: 'programme_applications', generatedAt: new Date().toISOString(), filters: q };
}
