/**
 * src/modules/analytics/analytics.controller.ts
 * Thin HTTP controllers for Phase 9 analytics and reporting.
 */
import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendPaginated } from '../../common/responses/apiResponse';
import { AuthorizationError } from '../../common/errors/AppError';
import { loadUserPermissions } from '../rbac/rbac.service';

import { getFarmerSummary, getFarmerRegistrations, getFarmerVerification, getFarmerGeographicalDistribution, getFarmerCropDistribution } from './farmer.analytics.service';
import { getExtensionSummary, getVisitAnalytics, getOfficerActivity, getFollowUpAnalytics, getEnquiryAnalytics, getAdvisoryAnalytics } from './extension.analytics.service';
import { getProgrammeSummary, getApplicationAnalytics, getBeneficiaryAnalytics, getActivityAnalytics, getAttendanceAnalytics, getOutcomeAnalytics } from './programme.analytics.service';
import { getGeographySummary, getZoneSummary, getBlockSummary, getCellSummary, getVillageSummary } from './geography.analytics.service';
import { getKpiMetrics } from './kpi.service';
import { getDashboardSummary, getDashboardTrends, getInstitutionDashboard } from './dashboard.service';
import { getFarmerRegistrationReport, getFarmerVerificationReport, getExtensionVisitReport, getEnquiryReport, getFollowUpReport, getProgrammeStatusReport, getBeneficiaryReport, getProgrammeApplicationReport } from './reports.service';
import { createExport, getExportHistory, getExportRecord } from './export.service';

function uid(req: Request): string {
  if (!req.user) throw new AuthorizationError('Authentication required.');
  return req.user.id;
}

async function scope(req: Request) {
  const perms = await loadUserPermissions(uid(req));
  return perms.scope;
}

// === DASHBOARD ===
export async function dashboardHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getDashboardSummary(uid(req))); } catch (e) { next(e); }
}
export async function dashboardSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getInstitutionDashboard(await scope(req))); } catch (e) { next(e); }
}
export async function dashboardTrendsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getDashboardTrends(await scope(req))); } catch (e) { next(e); }
}

// === FARMER ANALYTICS ===
export async function farmerSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getFarmerSummary(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function farmerRegistrationsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getFarmerRegistrations(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function farmerVerificationHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getFarmerVerification(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function farmerGeographyHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getFarmerGeographicalDistribution(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function farmerCropsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getFarmerCropDistribution(await scope(req), req.query as never)); } catch (e) { next(e); }
}

// === EXTENSION ANALYTICS ===
export async function extensionSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getExtensionSummary(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function extensionVisitsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getVisitAnalytics(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function extensionOfficersHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getOfficerActivity(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function extensionFollowUpsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getFollowUpAnalytics(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function extensionEnquiriesHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getEnquiryAnalytics(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function extensionAdvisoriesHandler(_req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getAdvisoryAnalytics()); } catch (e) { next(e); }
}

// === PROGRAMME ANALYTICS ===
export async function programmeSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getProgrammeSummary(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function programmeApplicationsAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getApplicationAnalytics(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function programmeBeneficiariesAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getBeneficiaryAnalytics(await scope(req), req.query as never)); } catch (e) { next(e); }
}
export async function programmeActivitiesAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getActivityAnalytics(req.query as never)); } catch (e) { next(e); }
}
export async function programmeAttendanceAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getAttendanceAnalytics(req.query as never)); } catch (e) { next(e); }
}
export async function programmeOutcomesAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getOutcomeAnalytics(req.query as never)); } catch (e) { next(e); }
}

// === GEOGRAPHY ANALYTICS ===
export async function geographySummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getGeographySummary(await scope(req))); } catch (e) { next(e); }
}
export async function zoneSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getZoneSummary(req.params['zoneId'] as string, await scope(req))); } catch (e) { next(e); }
}
export async function blockSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getBlockSummary(req.params['blockId'] as string, await scope(req))); } catch (e) { next(e); }
}
export async function cellSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getCellSummary(req.params['cellId'] as string, await scope(req))); } catch (e) { next(e); }
}
export async function villageSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getVillageSummary(req.params['villageId'] as string, await scope(req))); } catch (e) { next(e); }
}

// === KPI ===
export async function kpiHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getKpiMetrics(await scope(req), req.query as never)); } catch (e) { next(e); }
}

// === REPORTS ===
export async function reportFarmersHandler(req: Request, res: Response, next: NextFunction) {
  try { const r = await getFarmerRegistrationReport(await scope(req), req.query as never); sendPaginated(res, (r as {data: object[]}).data, { total: (r as {total: number}).total, page: (r as {page: number}).page, pageSize: (r as {pageSize: number}).pageSize, totalPages: (r as {totalPages: number}).totalPages }); } catch (e) { next(e); }
}
export async function reportFarmerVerificationHandler(req: Request, res: Response, next: NextFunction) {
  try { const r = await getFarmerVerificationReport(await scope(req), req.query as never); sendPaginated(res, (r as {data: object[]}).data, { total: (r as {total: number}).total, page: (r as {page: number}).page, pageSize: (r as {pageSize: number}).pageSize, totalPages: (r as {totalPages: number}).totalPages }); } catch (e) { next(e); }
}
export async function reportExtensionHandler(req: Request, res: Response, next: NextFunction) {
  try { const r = await getExtensionVisitReport(await scope(req), req.query as never); sendPaginated(res, (r as {data: object[]}).data, { total: (r as {total: number}).total, page: (r as {page: number}).page, pageSize: (r as {pageSize: number}).pageSize, totalPages: (r as {totalPages: number}).totalPages }); } catch (e) { next(e); }
}
export async function reportEnquiriesHandler(req: Request, res: Response, next: NextFunction) {
  try { const r = await getEnquiryReport(await scope(req), req.query as never); sendPaginated(res, (r as {data: object[]}).data, { total: (r as {total: number}).total, page: (r as {page: number}).page, pageSize: (r as {pageSize: number}).pageSize, totalPages: (r as {totalPages: number}).totalPages }); } catch (e) { next(e); }
}
export async function reportFollowUpsHandler(req: Request, res: Response, next: NextFunction) {
  try { const r = await getFollowUpReport(await scope(req), req.query as never); sendPaginated(res, (r as {data: object[]}).data, { total: (r as {total: number}).total, page: (r as {page: number}).page, pageSize: (r as {pageSize: number}).pageSize, totalPages: (r as {totalPages: number}).totalPages }); } catch (e) { next(e); }
}
export async function reportProgrammesHandler(req: Request, res: Response, next: NextFunction) {
  try { const r = await getProgrammeStatusReport(req.query as never); sendPaginated(res, (r as {data: object[]}).data, { total: (r as {total: number}).total, page: (r as {page: number}).page, pageSize: (r as {pageSize: number}).pageSize, totalPages: (r as {totalPages: number}).totalPages }); } catch (e) { next(e); }
}
export async function reportBeneficiariesHandler(req: Request, res: Response, next: NextFunction) {
  try { const r = await getBeneficiaryReport(await scope(req), req.query as never); sendPaginated(res, (r as {data: object[]}).data, { total: (r as {total: number}).total, page: (r as {page: number}).page, pageSize: (r as {pageSize: number}).pageSize, totalPages: (r as {totalPages: number}).totalPages }); } catch (e) { next(e); }
}
export async function reportApplicationsHandler(req: Request, res: Response, next: NextFunction) {
  try { const r = await getProgrammeApplicationReport(req.query as never); sendPaginated(res, (r as {data: object[]}).data, { total: (r as {total: number}).total, page: (r as {page: number}).page, pageSize: (r as {pageSize: number}).pageSize, totalPages: (r as {totalPages: number}).totalPages }); } catch (e) { next(e); }
}

// === EXPORTS ===
export async function exportRequestHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = uid(req);
    const perms = await loadUserPermissions(userId);
    const { buffer, filename, contentType, rowCount } = await createExport(req.body as never, { zoneIds: perms.scope.zoneIds, cellIds: perms.scope.cellIds ?? undefined }, userId);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Row-Count', String(rowCount));
    res.send(buffer);
  } catch (e) { next(e); }
}
export async function exportHistoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const page = Number((req.query as Record<string, string>).page ?? 1);
    const pageSize = Number((req.query as Record<string, string>).pageSize ?? 20);
    const r = await getExportHistory(uid(req), page, pageSize);
    sendPaginated(res, r.exports, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (e) { next(e); }
}
export async function exportRecordHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const record = await getExportRecord(req.params['exportId'] as string, uid(req));
    if (!record) { res.status(404).json({ success: false, message: 'Export not found.', error: { code: 'NOT_FOUND' } }); return; }
    sendSuccess(res, record);
  } catch (e) { next(e); }
}
