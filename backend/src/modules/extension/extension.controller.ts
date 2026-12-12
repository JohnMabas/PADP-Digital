/**
 * src/modules/extension/extension.controller.ts
 *
 * Thin HTTP controllers for the Phase 6 Extension module.
 * No business logic — parse request → call service → return response.
 */

import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendCreated, sendPaginated } from '../../common/responses/apiResponse';
import { BusinessRuleError } from '../../common/errors/AppError';

// Services
import { createVisit, getVisit, listVisits, updateVisit, updateVisitStatus, listFarmerVisits } from './visits.service';
import { createObservation, getObservation, listObservations, listVisitObservations, updateObservation } from './observations.service';
import { createRecommendation, getRecommendation, listRecommendations, updateRecommendation } from './recommendations.service';
import { createEnquiry, getEnquiry, listEnquiries, updateEnquiry, assignEnquiry, respondToEnquiry, resolveEnquiry } from './enquiries.service';
import { createAdvisory, getAdvisory, listAdvisories, updateAdvisory, submitForReview, reviewAdvisory, publishAdvisory, archiveAdvisory } from './advisories.service';
import { createFollowUp, getFollowUp, listFollowUps, updateFollowUp, completeFollowUp, rescheduleFollowUp } from './followups.service';
import { getDashboardMetrics, getVisitReport, getEnquiryReport, getFollowUpReport } from './analytics.service';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function scope(req: Request) {
  if (!req.userPermissions) throw new BusinessRuleError('User permissions not loaded.');
  return req.userPermissions.scope;
}
function uid(req: Request): string {
  if (!req.user) throw new BusinessRuleError('User not authenticated.');
  return req.user.id;
}
function pid(req: Request, name: string): string {
  return req.params[name] as string;
}

// ===========================================================================
// VISITS
// ===========================================================================

export async function createVisitHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createVisit(req.body as never, uid(req), scope(req)), 'Visit created.'); }
  catch (err) { next(err); }
}
export async function listVisitsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listVisits(req.query as never, scope(req));
    sendPaginated(res, r.visits, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getVisitHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getVisit(pid(req, 'visitId'), scope(req))); }
  catch (err) { next(err); }
}
export async function updateVisitHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateVisit(pid(req, 'visitId'), req.body as never, uid(req), scope(req)), 'Visit updated.'); }
  catch (err) { next(err); }
}
export async function updateVisitStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { status: never; notes?: string; newVisitDate?: string };
    const r = await updateVisitStatus(pid(req, 'visitId'), body.status, uid(req), scope(req), body.notes, body.newVisitDate ? new Date(body.newVisitDate) : undefined);
    sendSuccess(res, r, 'Visit status updated.');
  } catch (err) { next(err); }
}
export async function listFarmerVisitsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query['page'] ?? 1);
    const pageSize = Number(req.query['pageSize'] ?? 20);
    const r = await listFarmerVisits(pid(req, 'farmerId'), scope(req), page, pageSize);
    sendPaginated(res, r.visits, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}

// ===========================================================================
// OBSERVATIONS
// ===========================================================================

export async function createObservationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createObservation(pid(req, 'visitId'), req.body as never, uid(req), scope(req)), 'Observation recorded.'); }
  catch (err) { next(err); }
}
export async function listObservationsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listObservations(req.query as never, scope(req));
    sendPaginated(res, r.observations, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getObservationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getObservation(pid(req, 'observationId'), scope(req))); }
  catch (err) { next(err); }
}
export async function updateObservationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateObservation(pid(req, 'observationId'), req.body as never, uid(req), scope(req)), 'Observation updated.'); }
  catch (err) { next(err); }
}
export async function listVisitObservationsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await listVisitObservations(pid(req, 'visitId'), scope(req))); }
  catch (err) { next(err); }
}

// ===========================================================================
// RECOMMENDATIONS
// ===========================================================================

export async function createRecommendationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = { ...req.body as object, visitId: pid(req, 'visitId') };
    sendCreated(res, await createRecommendation(body as never, uid(req), scope(req)), 'Recommendation created.');
  } catch (err) { next(err); }
}
export async function listRecommendationsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listRecommendations(req.query as never, scope(req));
    sendPaginated(res, r.recommendations, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getRecommendationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getRecommendation(pid(req, 'recommendationId'), scope(req))); }
  catch (err) { next(err); }
}
export async function updateRecommendationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateRecommendation(pid(req, 'recommendationId'), req.body as never, uid(req), scope(req)), 'Recommendation updated.'); }
  catch (err) { next(err); }
}

// ===========================================================================
// ENQUIRIES
// ===========================================================================

export async function createEnquiryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createEnquiry(req.body as never, uid(req), scope(req)), 'Enquiry registered.'); }
  catch (err) { next(err); }
}
export async function listEnquiriesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listEnquiries(req.query as never, scope(req));
    sendPaginated(res, r.enquiries, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getEnquiryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getEnquiry(pid(req, 'enquiryId'), scope(req))); }
  catch (err) { next(err); }
}
export async function updateEnquiryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateEnquiry(pid(req, 'enquiryId'), req.body as never, uid(req), scope(req)), 'Enquiry updated.'); }
  catch (err) { next(err); }
}
export async function assignEnquiryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { assignedToId: string; notes?: string };
    sendSuccess(res, await assignEnquiry(pid(req, 'enquiryId'), body.assignedToId, uid(req), scope(req), body.notes), 'Enquiry assigned.');
  } catch (err) { next(err); }
}
export async function respondEnquiryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { responseText: string; resolutionNotes?: string };
    sendSuccess(res, await respondToEnquiry(pid(req, 'enquiryId'), body.responseText, uid(req), scope(req), body.resolutionNotes), 'Response recorded.');
  } catch (err) { next(err); }
}
export async function resolveEnquiryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { resolutionNotes: string };
    sendSuccess(res, await resolveEnquiry(pid(req, 'enquiryId'), body.resolutionNotes, uid(req), scope(req)), 'Enquiry resolved.');
  } catch (err) { next(err); }
}

// ===========================================================================
// ADVISORIES
// ===========================================================================

export async function createAdvisoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createAdvisory(req.body as never, uid(req)), 'Advisory created.'); }
  catch (err) { next(err); }
}
export async function listAdvisoriesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listAdvisories(req.query as never);
    sendPaginated(res, r.advisories, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getAdvisoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getAdvisory(pid(req, 'advisoryId'))); }
  catch (err) { next(err); }
}
export async function updateAdvisoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateAdvisory(pid(req, 'advisoryId'), req.body as never, uid(req)), 'Advisory updated.'); }
  catch (err) { next(err); }
}
export async function submitReviewHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await submitForReview(pid(req, 'advisoryId'), uid(req)), 'Advisory submitted for review.'); }
  catch (err) { next(err); }
}
export async function reviewAdvisoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { decision: 'APPROVED' | 'REJECTED'; rejectionReason?: string; notes?: string };
    sendSuccess(res, await reviewAdvisory(pid(req, 'advisoryId'), body.decision, uid(req), body.rejectionReason, body.notes), `Advisory ${body.decision.toLowerCase()}.`);
  } catch (err) { next(err); }
}
export async function publishAdvisoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { publishedAt?: string };
    sendSuccess(res, await publishAdvisory(pid(req, 'advisoryId'), uid(req), body.publishedAt ? new Date(body.publishedAt) : undefined), 'Advisory published.');
  } catch (err) { next(err); }
}
export async function archiveAdvisoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await archiveAdvisory(pid(req, 'advisoryId'), uid(req)), 'Advisory archived.'); }
  catch (err) { next(err); }
}

// ===========================================================================
// FOLLOW-UPS
// ===========================================================================

export async function createFollowUpHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendCreated(res, await createFollowUp(req.body as never, uid(req), scope(req)), 'Follow-up scheduled.'); }
  catch (err) { next(err); }
}
export async function listFollowUpsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listFollowUps(req.query as never, scope(req));
    sendPaginated(res, r.followUps, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function getFollowUpHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getFollowUp(pid(req, 'followUpId'), scope(req))); }
  catch (err) { next(err); }
}
export async function updateFollowUpHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await updateFollowUp(pid(req, 'followUpId'), req.body as never, uid(req), scope(req)), 'Follow-up updated.'); }
  catch (err) { next(err); }
}
export async function completeFollowUpHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { outcome: string; completedAt?: string };
    sendSuccess(res, await completeFollowUp(pid(req, 'followUpId'), body.outcome, uid(req), scope(req), body.completedAt ? new Date(body.completedAt) : undefined), 'Follow-up completed.');
  } catch (err) { next(err); }
}
export async function rescheduleFollowUpHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { newScheduledDate: string; notes?: string };
    sendSuccess(res, await rescheduleFollowUp(pid(req, 'followUpId'), new Date(body.newScheduledDate), uid(req), scope(req), body.notes), 'Follow-up rescheduled.');
  } catch (err) { next(err); }
}

// ===========================================================================
// ANALYTICS
// ===========================================================================

export async function dashboardHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getDashboardMetrics(req.query as never, scope(req))); }
  catch (err) { next(err); }
}
export async function visitReportHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query['page'] ?? 1);
    const pageSize = Number(req.query['pageSize'] ?? 20);
    const r = await getVisitReport(req.query as never, scope(req), page, pageSize);
    sendPaginated(res, r.visits, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function enquiryReportHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query['page'] ?? 1);
    const pageSize = Number(req.query['pageSize'] ?? 20);
    const r = await getEnquiryReport(req.query as never, scope(req), page, pageSize);
    sendPaginated(res, r.enquiries, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
export async function followUpReportHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query['page'] ?? 1);
    const pageSize = Number(req.query['pageSize'] ?? 20);
    const r = await getFollowUpReport(req.query as never, scope(req), page, pageSize);
    sendPaginated(res, r.followUps, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}
