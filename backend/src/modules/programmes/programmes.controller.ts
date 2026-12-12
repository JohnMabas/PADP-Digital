/**
 * src/modules/programmes/programmes.controller.ts
 *
 * Thin HTTP controllers for the Phase 7 Programme module.
 */

import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendCreated, sendPaginated, sendNoContent } from '../../common/responses/apiResponse';
import { BusinessRuleError } from '../../common/errors/AppError';

import { createProgramme, getProgramme, listProgrammes, updateProgramme, transitionProgrammeStatus, getProgrammeHistory } from './programmes.service';
import { addGeographicalTarget, listGeographicalTargets, removeGeographicalTarget } from './geo.service';
import { upsertEligibilityCriteria, getEligibilityCriteria, evaluateEligibility } from './eligibility.service';
import { createApplication, getApplication, listProgrammeApplications, submitApplication, reviewApplication, withdrawApplication } from './applications.service';
import { createBeneficiary, getBeneficiary, listProgrammeBeneficiaries, updateBeneficiary, verifyBeneficiary, listFarmerProgrammes } from './beneficiaries.service';
import { createActivity, getActivity, listProgrammeActivities, updateActivity, updateActivityStatus, recordAttendance, listActivityAttendance, updateAttendance, createOutcome, listBeneficiaryOutcomes, updateOutcome } from './activities.service';
import { getDashboardMetrics, getBeneficiaryReport, getApplicationReport, getActivityReport, getOutcomeReport } from './analytics.service';

function uid(req: Request): string {
  if (!req.user) throw new BusinessRuleError('User not authenticated.');
  return req.user.id;
}
function pid(req: Request, name: string): string {
  return req.params[name] as string;
}

// ===========================================================================
// PROGRAMMES
// ===========================================================================
export async function createProgrammeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createProgramme(req.body as never, uid(req)), 'Programme created.'); } catch (err) { next(err); }
}
export async function listProgrammesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listProgrammes(req.query as never);
    sendPaginated(res, r.programmes, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getProgrammeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getProgramme(pid(req, 'programmeId'))); } catch (err) { next(err); }
}
export async function updateProgrammeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateProgramme(pid(req, 'programmeId'), req.body as never, uid(req)), 'Programme updated.'); } catch (err) { next(err); }
}
export async function transitionStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { status: never; notes?: string; rejectionReason?: string };
    sendSuccess(res, await transitionProgrammeStatus(pid(req, 'programmeId'), body.status, uid(req), body.notes, body.rejectionReason));
  } catch (err) { next(err); }
}
export async function submitReviewHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await transitionProgrammeStatus(pid(req, 'programmeId'), 'PENDING_APPROVAL', uid(req), (req.body as {notes?:string}).notes), 'Submitted for review.'); } catch (err) { next(err); }
}
export async function approveProgrammeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await transitionProgrammeStatus(pid(req, 'programmeId'), 'APPROVED', uid(req), (req.body as {notes?:string}).notes), 'Programme approved.'); } catch (err) { next(err); }
}
export async function rejectProgrammeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { notes?: string; rejectionReason: string };
    sendSuccess(res, await transitionProgrammeStatus(pid(req, 'programmeId'), 'REJECT', uid(req), body.notes, body.rejectionReason), 'Programme rejected.');
  } catch (err) { next(err); }
}
export async function activateProgrammeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await transitionProgrammeStatus(pid(req, 'programmeId'), 'ACTIVE', uid(req)), 'Programme activated.'); } catch (err) { next(err); }
}
export async function pauseProgrammeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await transitionProgrammeStatus(pid(req, 'programmeId'), 'PAUSED', uid(req), (req.body as {notes?:string}).notes), 'Programme paused.'); } catch (err) { next(err); }
}
export async function completeProgrammeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await transitionProgrammeStatus(pid(req, 'programmeId'), 'COMPLETED', uid(req), (req.body as {notes?:string}).notes), 'Programme completed.'); } catch (err) { next(err); }
}
export async function getProgrammeHistoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getProgrammeHistory(pid(req, 'programmeId'))); } catch (err) { next(err); }
}

// ===========================================================================
// GEOGRAPHICAL TARGETS
// ===========================================================================
export async function addGeoTargetHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await addGeographicalTarget(pid(req, 'programmeId'), req.body as never, uid(req)), 'Target added.'); } catch (err) { next(err); }
}
export async function listGeoTargetsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await listGeographicalTargets(pid(req, 'programmeId'))); } catch (err) { next(err); }
}
export async function removeGeoTargetHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { await removeGeographicalTarget(pid(req, 'programmeId'), pid(req, 'targetId'), uid(req)); sendNoContent(res); } catch (err) { next(err); }
}

// ===========================================================================
// ELIGIBILITY
// ===========================================================================
export async function upsertEligibilityHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await upsertEligibilityCriteria(pid(req, 'programmeId'), req.body as never, uid(req)), 'Eligibility criteria saved.'); } catch (err) { next(err); }
}
export async function getEligibilityHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getEligibilityCriteria(pid(req, 'programmeId'))); } catch (err) { next(err); }
}
export async function evaluateEligibilityHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await evaluateEligibility(pid(req, 'programmeId'), pid(req, 'farmerId'))); } catch (err) { next(err); }
}

// ===========================================================================
// APPLICATIONS
// ===========================================================================
export async function createApplicationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createApplication(pid(req, 'programmeId'), req.body as never, uid(req)), 'Application created.'); } catch (err) { next(err); }
}
export async function listApplicationsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listProgrammeApplications(pid(req, 'programmeId'), req.query as never);
    sendPaginated(res, r.applications, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getApplicationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getApplication(pid(req, 'applicationId'))); } catch (err) { next(err); }
}
export async function submitApplicationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await submitApplication(pid(req, 'applicationId'), uid(req)), 'Application submitted.'); } catch (err) { next(err); }
}
export async function reviewApplicationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { decision: 'APPROVED'|'REJECTED'|'REQUIRES_INFORMATION'; decisionReason?: string };
    sendSuccess(res, await reviewApplication(pid(req, 'applicationId'), body.decision, uid(req), body.decisionReason), `Application ${body.decision.toLowerCase()}.`);
  } catch (err) { next(err); }
}
export async function withdrawApplicationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await withdrawApplication(pid(req, 'applicationId'), uid(req)), 'Application withdrawn.'); } catch (err) { next(err); }
}

// ===========================================================================
// BENEFICIARIES
// ===========================================================================
export async function createBeneficiaryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createBeneficiary(pid(req, 'programmeId'), req.body as never, uid(req)), 'Beneficiary registered.'); } catch (err) { next(err); }
}
export async function listBeneficiariesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listProgrammeBeneficiaries(pid(req, 'programmeId'), req.query as never);
    sendPaginated(res, r.beneficiaries, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getBeneficiaryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getBeneficiary(pid(req, 'beneficiaryId'))); } catch (err) { next(err); }
}
export async function updateBeneficiaryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateBeneficiary(pid(req, 'beneficiaryId'), req.body as never, uid(req)), 'Beneficiary updated.'); } catch (err) { next(err); }
}
export async function verifyBeneficiaryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { decision: 'VERIFIED'|'REJECTED'|'REQUIRES_CORRECTION'; notes?: string; rejectionReason?: string };
    sendSuccess(res, await verifyBeneficiary(pid(req, 'beneficiaryId'), body.decision, uid(req), body.notes, body.rejectionReason));
  } catch (err) { next(err); }
}
export async function listFarmerProgrammesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query['page'] ?? 1);
    const pageSize = Number(req.query['pageSize'] ?? 20);
    const r = await listFarmerProgrammes(pid(req, 'farmerId'), page, pageSize);
    sendPaginated(res, r.programmes, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}

// ===========================================================================
// ACTIVITIES
// ===========================================================================
export async function createActivityHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createActivity(pid(req, 'programmeId'), req.body as never, uid(req)), 'Activity created.'); } catch (err) { next(err); }
}
export async function listActivitiesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query['page'] ?? 1);
    const pageSize = Number(req.query['pageSize'] ?? 20);
    const r = await listProgrammeActivities(pid(req, 'programmeId'), page, pageSize);
    sendPaginated(res, r.activities, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getActivityHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getActivity(pid(req, 'activityId'))); } catch (err) { next(err); }
}
export async function updateActivityHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateActivity(pid(req, 'activityId'), req.body as never, uid(req)), 'Activity updated.'); } catch (err) { next(err); }
}
export async function updateActivityStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { status: string; actualDate?: string; outcomes?: string };
    sendSuccess(res, await updateActivityStatus(pid(req, 'activityId'), body.status, uid(req), body.actualDate ? new Date(body.actualDate) : undefined, body.outcomes));
  } catch (err) { next(err); }
}

// ===========================================================================
// ATTENDANCE
// ===========================================================================
export async function recordAttendanceHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await recordAttendance(pid(req, 'activityId'), req.body as never, uid(req)), 'Attendance recorded.'); } catch (err) { next(err); }
}
export async function listAttendanceHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await listActivityAttendance(pid(req, 'activityId'))); } catch (err) { next(err); }
}
export async function updateAttendanceHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateAttendance(pid(req, 'attendanceId'), req.body as never, uid(req)), 'Attendance updated.'); } catch (err) { next(err); }
}

// ===========================================================================
// OUTCOMES
// ===========================================================================
export async function createOutcomeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createOutcome(pid(req, 'beneficiaryId'), req.body as never, uid(req)), 'Outcome recorded.'); } catch (err) { next(err); }
}
export async function listOutcomesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await listBeneficiaryOutcomes(pid(req, 'beneficiaryId'))); } catch (err) { next(err); }
}
export async function updateOutcomeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateOutcome(pid(req, 'outcomeId'), req.body as never, uid(req)), 'Outcome updated.'); } catch (err) { next(err); }
}

// ===========================================================================
// ANALYTICS
// ===========================================================================
export async function dashboardHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getDashboardMetrics(req.query as never)); } catch (err) { next(err); }
}
export async function beneficiaryReportHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await getBeneficiaryReport(req.query as never) as {beneficiaries: object[]; total: number; page: number; pageSize: number; totalPages: number};
    sendPaginated(res, r.beneficiaries, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function applicationReportHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await getApplicationReport(req.query as never) as {applications: object[]; total: number; page: number; pageSize: number; totalPages: number};
    sendPaginated(res, r.applications, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function activityReportHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await getActivityReport(req.query as never) as {activities: object[]; total: number; page: number; pageSize: number; totalPages: number};
    sendPaginated(res, r.activities, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function outcomeReportHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await getOutcomeReport(req.query as never) as {outcomes: object[]; total: number; page: number; pageSize: number; totalPages: number};
    sendPaginated(res, r.outcomes, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
