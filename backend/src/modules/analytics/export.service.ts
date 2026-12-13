/**
 * src/modules/analytics/export.service.ts
 *
 * CSV and Excel-compatible export service — Phase 9.
 *
 * Rules:
 *  - Prevents spreadsheet formula injection (cells starting with = + - @ |)
 *  - Escapes CSV values correctly
 *  - Safe filenames only
 *  - Does not load unlimited records (max 10,000 rows per export)
 *  - Does not expose passwords, tokens, or sensitive session data
 *  - Synchronous streaming for datasets up to MAX_ROWS
 */

import * as XLSX from 'xlsx';
import prisma from '../../config/database';
import { logger } from '../../infrastructure/logging';
import type { Prisma } from '@prisma/client';

const exportLog = logger.child({ module: 'export.service' });

export const MAX_EXPORT_ROWS = 10000;

// ---------------------------------------------------------------------------
// Formula injection prevention
// ---------------------------------------------------------------------------

export function sanitizeCellValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  // Prevent formula injection: prefix with single quote if starts with dangerous chars
  if (/^[=+\-@|]/.test(str)) return `'${str}`;
  return str;
}

// ---------------------------------------------------------------------------
// CSV builder
// ---------------------------------------------------------------------------

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const escape = (v: unknown): string => {
    const s = sanitizeCellValue(v);
    // Quote fields containing commas, quotes, or newlines
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines: string[] = [headers.map(escape).join(',')];
  for (const row of rows) {
    lines.push(row.map(escape).join(','));
  }
  return lines.join('\r\n');
}

// ---------------------------------------------------------------------------
// Excel builder (using xlsx)
// ---------------------------------------------------------------------------

export function buildXlsx(headers: string[], rows: unknown[][]): Buffer {
  const sanitizedHeaders = headers.map(sanitizeCellValue);
  const sanitizedRows = rows.map((row) => row.map(sanitizeCellValue));
  const wsData = [sanitizedHeaders, ...sanitizedRows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

// ---------------------------------------------------------------------------
// Safe filename generator
// ---------------------------------------------------------------------------

export function safeFilename(reportType: string, format: 'csv' | 'xlsx'): string {
  const clean = reportType.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `padp_${clean}_${ts}.${format}`;
}

// ---------------------------------------------------------------------------
// Export type definitions
// ---------------------------------------------------------------------------

export interface ExportRequest {
  reportType: string;
  format: 'csv' | 'xlsx';
  filters: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Row serialisers — convert Prisma records to flat rows
// ---------------------------------------------------------------------------

function farmerRow(f: Record<string, unknown>): unknown[] {
  return [
    f.farmerCode, f.firstName, f.lastName, f.phoneNumber ?? '',
    f.verificationStatus, f.registrationStatus, f.registrationDate ?? '',
    (f.cell as Record<string, string> | null)?.name ?? '', f.createdAt,
  ];
}
const farmerHeaders = ['Farmer Code', 'First Name', 'Last Name', 'Phone', 'Verification Status', 'Registration Status', 'Registration Date', 'Cell', 'Created At'];

function visitRow(v: Record<string, unknown>): unknown[] {
  const farmer = v.farmer as Record<string, string> | null;
  const officer = v.officer as Record<string, string> | null;
  return [v.visitReference, v.visitDate, v.visitType, v.visitStatus, `${farmer?.firstName ?? ''} ${farmer?.lastName ?? ''}`.trim(), farmer?.farmerCode ?? '', officer?.fullName ?? ''];
}
const visitHeaders = ['Visit Reference', 'Visit Date', 'Visit Type', 'Visit Status', 'Farmer Name', 'Farmer Code', 'Officer'];

function beneficiaryRow(b: Record<string, unknown>): unknown[] {
  const farmer = b.farmer as Record<string, string> | null;
  const prog = b.programme as Record<string, string> | null;
  return [b.beneficiaryRef, `${farmer?.firstName ?? ''} ${farmer?.lastName ?? ''}`.trim(), farmer?.farmerCode ?? '', prog?.name ?? '', prog?.programmeRef ?? '', b.lifecycleStatus, b.verificationStatus, b.enrolledAt];
}
const beneficiaryHeaders = ['Beneficiary Ref', 'Farmer Name', 'Farmer Code', 'Programme', 'Programme Ref', 'Lifecycle Status', 'Verification Status', 'Enrolled At'];

function applicationRow(a: Record<string, unknown>): unknown[] {
  const farmer = a.farmer as Record<string, string> | null;
  const prog = a.programme as Record<string, string> | null;
  return [a.applicationRef, `${farmer?.firstName ?? ''} ${farmer?.lastName ?? ''}`.trim(), farmer?.farmerCode ?? '', prog?.name ?? '', a.status, a.eligibilityResult ?? '', a.submittedAt ?? '', a.createdAt];
}
const applicationHeaders = ['Application Ref', 'Farmer Name', 'Farmer Code', 'Programme', 'Status', 'Eligibility Result', 'Submitted At', 'Created At'];

function programmeRow(p: Record<string, unknown>): unknown[] {
  const dept = p.department as Record<string, string> | null;
  const mgr = p.manager as Record<string, string> | null;
  const cnt = p._count as Record<string, number> | null;
  return [p.programmeRef, p.name, p.category ?? '', p.lifecycleStatus, dept?.name ?? '', mgr?.fullName ?? '', p.startDate ?? '', p.endDate ?? '', p.targetBeneficiaryCount ?? '', cnt?.beneficiaries ?? 0, cnt?.applications ?? 0];
}
const programmeHeaders = ['Programme Ref', 'Name', 'Category', 'Status', 'Department', 'Manager', 'Start Date', 'End Date', 'Target Beneficiaries', 'Beneficiary Count', 'Application Count'];

// ---------------------------------------------------------------------------
// createExport — main entry point
// ---------------------------------------------------------------------------

export async function createExport(
  request: ExportRequest,
  scope: { zoneIds: string[] | null; cellIds?: string[] | null },
  requestedById: string
): Promise<{ buffer: Buffer; filename: string; contentType: string; rowCount: number }> {
  const { reportType, format, filters } = request;

  // Record export in audit trail
  const exportRecord = await prisma.reportExport.create({
    data: {
      requestedById,
      reportType,
      exportFormat: format,
      filters: filters as Prisma.InputJsonValue,
      status: 'PROCESSING',
    },
  });

  try {
    let headers: string[] = [];
    let rows: unknown[][] = [];

    const dateFrom = filters.dateFrom ? new Date(filters.dateFrom as string) : undefined;
    const dateTo   = filters.dateTo   ? new Date(filters.dateTo as string)   : undefined;

    // Geographical scope filter
    const geoScope = scope.zoneIds === null ? {} : { zoneId: scope.zoneIds.length > 0 ? { in: scope.zoneIds } : undefined };
    const farmerBase: Prisma.FarmerWhereInput = { deletedAt: null, ...geoScope };

    switch (reportType) {
      case 'farmer_registration': {
        headers = farmerHeaders;
        const data = await prisma.farmer.findMany({
          where: { ...farmerBase, ...(dateFrom || dateTo ? { createdAt: { ...(dateFrom ? { gte: dateFrom } : {}), ...(dateTo ? { lte: dateTo } : {}) } } : {}) },
          take: MAX_EXPORT_ROWS,
          orderBy: { createdAt: 'desc' },
          select: { farmerCode: true, firstName: true, lastName: true, phoneNumber: true, verificationStatus: true, registrationStatus: true, registrationDate: true, createdAt: true, cell: { select: { name: true } } },
        });
        rows = data.map(farmerRow as never);
        break;
      }

      case 'extension_visits': {
        headers = visitHeaders;
        const data = await prisma.extensionVisit.findMany({
          where: { farmer: farmerBase, ...(dateFrom || dateTo ? { visitDate: { ...(dateFrom ? { gte: dateFrom } : {}), ...(dateTo ? { lte: dateTo } : {}) } } : {}) },
          take: MAX_EXPORT_ROWS,
          orderBy: { visitDate: 'desc' },
          select: { visitReference: true, visitDate: true, visitType: true, visitStatus: true, farmer: { select: { farmerCode: true, firstName: true, lastName: true } }, officer: { select: { fullName: true } } },
        });
        rows = data.map(visitRow as never);
        break;
      }

      case 'beneficiaries': {
        headers = beneficiaryHeaders;
        const data = await prisma.programmeBeneficiary.findMany({
          where: { farmer: farmerBase, ...(filters.programmeId ? { programmeId: filters.programmeId as string } : {}) },
          take: MAX_EXPORT_ROWS,
          orderBy: { enrolledAt: 'desc' },
          select: { beneficiaryRef: true, lifecycleStatus: true, verificationStatus: true, enrolledAt: true, farmer: { select: { farmerCode: true, firstName: true, lastName: true } }, programme: { select: { name: true, programmeRef: true } } },
        });
        rows = data.map(beneficiaryRow as never);
        break;
      }

      case 'programme_applications': {
        headers = applicationHeaders;
        const data = await prisma.programmeApplication.findMany({
          where: { ...(filters.programmeId ? { programmeId: filters.programmeId as string } : {}), ...(dateFrom || dateTo ? { createdAt: { ...(dateFrom ? { gte: dateFrom } : {}), ...(dateTo ? { lte: dateTo } : {}) } } : {}) },
          take: MAX_EXPORT_ROWS,
          orderBy: { createdAt: 'desc' },
          select: { applicationRef: true, status: true, eligibilityResult: true, submittedAt: true, createdAt: true, farmer: { select: { farmerCode: true, firstName: true, lastName: true } }, programme: { select: { name: true } } },
        });
        rows = data.map(applicationRow as never);
        break;
      }

      case 'programme_status': {
        headers = programmeHeaders;
        const data = await prisma.programme.findMany({
          where: {},
          take: MAX_EXPORT_ROWS,
          orderBy: { createdAt: 'desc' },
          select: { programmeRef: true, name: true, category: true, lifecycleStatus: true, startDate: true, endDate: true, targetBeneficiaryCount: true, department: { select: { name: true } }, manager: { select: { fullName: true } }, _count: { select: { beneficiaries: true, applications: true } } },
        });
        rows = data.map(programmeRow as never);
        break;
      }

      default:
        throw new Error(`Unknown report type: ${reportType}`);
    }

    let buffer: Buffer;
    let contentType: string;
    if (format === 'csv') {
      buffer = Buffer.from(buildCsv(headers, rows), 'utf-8');
      contentType = 'text/csv';
    } else {
      buffer = buildXlsx(headers, rows);
      contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    }

    await prisma.reportExport.update({ where: { id: exportRecord.id }, data: { status: 'COMPLETED', completedAt: new Date(), rowCount: rows.length, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });

    exportLog.info({ reportType, format, rows: rows.length, userId: requestedById }, 'Report exported');
    return { buffer, filename: safeFilename(reportType, format), contentType, rowCount: rows.length };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await prisma.reportExport.update({ where: { id: exportRecord.id }, data: { status: 'FAILED', failureReason: msg.slice(0, 500) } });
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Export history
// ---------------------------------------------------------------------------

export async function getExportHistory(requestedById: string, page = 1, pageSize = 20) {
  const skip = (page - 1) * pageSize;
  const [exports, total] = await prisma.$transaction([
    prisma.reportExport.findMany({ where: { requestedById }, skip, take: pageSize, orderBy: { createdAt: 'desc' }, select: { id: true, reportType: true, exportFormat: true, status: true, rowCount: true, failureReason: true, completedAt: true, expiresAt: true, createdAt: true } }),
    prisma.reportExport.count({ where: { requestedById } }),
  ]);
  return { exports, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getExportRecord(exportId: string, requestedById: string) {
  return prisma.reportExport.findFirst({ where: { id: exportId, requestedById }, select: { id: true, reportType: true, exportFormat: true, filters: true, status: true, rowCount: true, failureReason: true, completedAt: true, expiresAt: true, createdAt: true } });
}
