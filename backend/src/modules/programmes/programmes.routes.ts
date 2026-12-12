/**
 * src/modules/programmes/programmes.routes.ts
 *
 * Phase 7 — Programme Management routes.
 * Mounted at /api/v1/programmes, /api/v1/programme-applications,
 *            /api/v1/programme-beneficiaries, /api/v1/programme-activities,
 *            /api/v1/programme-attendance, /api/v1/programme-outcomes
 */

import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';

import {
  createProgrammeSchema, updateProgrammeSchema, programmeQuerySchema, programmeParamsSchema,
  programmeStatusTransitionSchema, reviewProgrammeSchema, createGeoTargetSchema, geoTargetParamsSchema,
  eligibilityCriteriaSchema, evaluateEligibilityParamsSchema,
  createApplicationSchema, applicationQuerySchema, applicationParamsSchema, reviewApplicationSchema,
  createBeneficiarySchema, beneficiaryQuerySchema, beneficiaryParamsSchema, updateBeneficiarySchema, verifyBeneficiarySchema,
  createActivitySchema, updateActivitySchema, activityStatusSchema, activityParamsSchema,
  recordAttendanceSchema, updateAttendanceSchema, attendanceParamsSchema,
  createOutcomeSchema, updateOutcomeSchema, outcomeParamsSchema,
  dashboardQuerySchema, reportQuerySchema,
} from './programmes.validation';

import {
  createProgrammeHandler, listProgrammesHandler, getProgrammeHandler, updateProgrammeHandler,
  transitionStatusHandler,
  submitReviewHandler, approveProgrammeHandler, rejectProgrammeHandler,
  activateProgrammeHandler, pauseProgrammeHandler, completeProgrammeHandler, getProgrammeHistoryHandler,
  addGeoTargetHandler, listGeoTargetsHandler, removeGeoTargetHandler,
  upsertEligibilityHandler, getEligibilityHandler, evaluateEligibilityHandler,
  createApplicationHandler, listApplicationsHandler, getApplicationHandler, submitApplicationHandler,
  reviewApplicationHandler, withdrawApplicationHandler,
  createBeneficiaryHandler, listBeneficiariesHandler, getBeneficiaryHandler, updateBeneficiaryHandler,
  verifyBeneficiaryHandler, listFarmerProgrammesHandler,
  createActivityHandler, listActivitiesHandler, getActivityHandler, updateActivityHandler, updateActivityStatusHandler,
  recordAttendanceHandler, listAttendanceHandler, updateAttendanceHandler,
  createOutcomeHandler, listOutcomesHandler, updateOutcomeHandler,
  dashboardHandler, beneficiaryReportHandler, applicationReportHandler, activityReportHandler, outcomeReportHandler,
} from './programmes.controller';

// ===========================================================================
// PROGRAMMES router
// ===========================================================================
export const programmesRouter = Router();

// Analytics — before /:programmeId to avoid route conflicts
programmesRouter.get('/dashboard', authenticate, requirePermission('programmes.reports.view'), validate(dashboardQuerySchema, 'query'), dashboardHandler);
programmesRouter.get('/reports/beneficiaries', authenticate, requirePermission('programmes.reports.view'), validate(reportQuerySchema, 'query'), beneficiaryReportHandler);
programmesRouter.get('/reports/applications', authenticate, requirePermission('programmes.reports.view'), validate(reportQuerySchema, 'query'), applicationReportHandler);
programmesRouter.get('/reports/activities', authenticate, requirePermission('programmes.reports.view'), validate(reportQuerySchema, 'query'), activityReportHandler);
programmesRouter.get('/reports/outcomes', authenticate, requirePermission('programmes.reports.view'), validate(reportQuerySchema, 'query'), outcomeReportHandler);

// CRUD
programmesRouter.post('/', authenticate, requirePermission('programmes.create'), validate(createProgrammeSchema, 'body'), createProgrammeHandler);
programmesRouter.get('/', authenticate, requirePermission('programmes.view'), validate(programmeQuerySchema, 'query'), listProgrammesHandler);
programmesRouter.get('/:programmeId', authenticate, requirePermission('programmes.view'), validate(programmeParamsSchema, 'params'), getProgrammeHandler);
programmesRouter.patch('/:programmeId', authenticate, requirePermission('programmes.update'), validate(programmeParamsSchema, 'params'), validate(updateProgrammeSchema, 'body'), updateProgrammeHandler);

// Status transitions — dedicated action endpoints (preferred)
programmesRouter.post('/:programmeId/submit-review', authenticate, requirePermission('programmes.submit_review'), validate(programmeParamsSchema, 'params'), submitReviewHandler);
programmesRouter.post('/:programmeId/approve', authenticate, requirePermission('programmes.approve'), validate(programmeParamsSchema, 'params'), approveProgrammeHandler);
programmesRouter.post('/:programmeId/reject', authenticate, requirePermission('programmes.reject'), validate(programmeParamsSchema, 'params'), validate(reviewProgrammeSchema, 'body'), rejectProgrammeHandler);
programmesRouter.post('/:programmeId/activate', authenticate, requirePermission('programmes.activate'), validate(programmeParamsSchema, 'params'), activateProgrammeHandler);
programmesRouter.post('/:programmeId/pause', authenticate, requirePermission('programmes.pause'), validate(programmeParamsSchema, 'params'), pauseProgrammeHandler);
programmesRouter.post('/:programmeId/complete', authenticate, requirePermission('programmes.complete'), validate(programmeParamsSchema, 'params'), completeProgrammeHandler);

// PATCH /status — generic status transition (requires programmes.update + relevant specific permission)
programmesRouter.patch('/:programmeId/status', authenticate, requirePermission('programmes.update'), validate(programmeParamsSchema, 'params'), validate(programmeStatusTransitionSchema, 'body'), transitionStatusHandler);

programmesRouter.get('/:programmeId/history', authenticate, requirePermission('programmes.view'), validate(programmeParamsSchema, 'params'), getProgrammeHistoryHandler);

// Geographical targets
programmesRouter.post('/:programmeId/geographical-targets', authenticate, requirePermission('programmes.update'), validate(programmeParamsSchema, 'params'), validate(createGeoTargetSchema, 'body'), addGeoTargetHandler);
programmesRouter.get('/:programmeId/geographical-targets', authenticate, requirePermission('programmes.view'), validate(programmeParamsSchema, 'params'), listGeoTargetsHandler);
programmesRouter.delete('/:programmeId/geographical-targets/:targetId', authenticate, requirePermission('programmes.update'), validate(geoTargetParamsSchema, 'params'), removeGeoTargetHandler);

// Eligibility
programmesRouter.post('/:programmeId/eligibility-criteria', authenticate, requirePermission('programmes.eligibility.manage'), validate(programmeParamsSchema, 'params'), validate(eligibilityCriteriaSchema, 'body'), upsertEligibilityHandler);
programmesRouter.get('/:programmeId/eligibility-criteria', authenticate, requirePermission('programmes.eligibility.view'), validate(programmeParamsSchema, 'params'), getEligibilityHandler);
programmesRouter.patch('/:programmeId/eligibility-criteria', authenticate, requirePermission('programmes.eligibility.manage'), validate(programmeParamsSchema, 'params'), validate(eligibilityCriteriaSchema, 'body'), upsertEligibilityHandler);
programmesRouter.post('/:programmeId/evaluate-eligibility/:farmerId', authenticate, requirePermission('programmes.eligibility.evaluate'), validate(evaluateEligibilityParamsSchema, 'params'), evaluateEligibilityHandler);

// Applications
programmesRouter.post('/:programmeId/applications', authenticate, requirePermission('programmes.applications.create'), validate(programmeParamsSchema, 'params'), validate(createApplicationSchema, 'body'), createApplicationHandler);
programmesRouter.get('/:programmeId/applications', authenticate, requirePermission('programmes.applications.view'), validate(programmeParamsSchema, 'params'), validate(applicationQuerySchema, 'query'), listApplicationsHandler);

// Beneficiaries
programmesRouter.post('/:programmeId/beneficiaries', authenticate, requirePermission('programmes.beneficiaries.create'), validate(programmeParamsSchema, 'params'), validate(createBeneficiarySchema, 'body'), createBeneficiaryHandler);
programmesRouter.get('/:programmeId/beneficiaries', authenticate, requirePermission('programmes.beneficiaries.view'), validate(programmeParamsSchema, 'params'), validate(beneficiaryQuerySchema, 'query'), listBeneficiariesHandler);

// Activities
programmesRouter.post('/:programmeId/activities', authenticate, requirePermission('programmes.activities.create'), validate(programmeParamsSchema, 'params'), validate(createActivitySchema, 'body'), createActivityHandler);
programmesRouter.get('/:programmeId/activities', authenticate, requirePermission('programmes.activities.view'), validate(programmeParamsSchema, 'params'), listActivitiesHandler);

// ===========================================================================
// PROGRAMME APPLICATIONS
// ===========================================================================
export const programmeApplicationsRouter = Router();
programmeApplicationsRouter.get('/:applicationId', authenticate, requirePermission('programmes.applications.view'), validate(applicationParamsSchema, 'params'), getApplicationHandler);
programmeApplicationsRouter.post('/:applicationId/submit', authenticate, requirePermission('programmes.applications.create'), validate(applicationParamsSchema, 'params'), submitApplicationHandler);
programmeApplicationsRouter.post('/:applicationId/approve', authenticate, requirePermission('programmes.applications.approve'), validate(applicationParamsSchema, 'params'), validate(reviewApplicationSchema, 'body'), reviewApplicationHandler);
programmeApplicationsRouter.post('/:applicationId/reject', authenticate, requirePermission('programmes.applications.reject'), validate(applicationParamsSchema, 'params'), validate(reviewApplicationSchema, 'body'), reviewApplicationHandler);
programmeApplicationsRouter.post('/:applicationId/request-information', authenticate, requirePermission('programmes.applications.review'), validate(applicationParamsSchema, 'params'), validate(reviewApplicationSchema, 'body'), reviewApplicationHandler);
programmeApplicationsRouter.post('/:applicationId/withdraw', authenticate, requirePermission('programmes.applications.create'), validate(applicationParamsSchema, 'params'), withdrawApplicationHandler);

// ===========================================================================
// PROGRAMME BENEFICIARIES
// ===========================================================================
export const programmeBeneficiariesRouter = Router();
programmeBeneficiariesRouter.get('/:beneficiaryId', authenticate, requirePermission('programmes.beneficiaries.view'), validate(beneficiaryParamsSchema, 'params'), getBeneficiaryHandler);
programmeBeneficiariesRouter.patch('/:beneficiaryId', authenticate, requirePermission('programmes.beneficiaries.update'), validate(beneficiaryParamsSchema, 'params'), validate(updateBeneficiarySchema, 'body'), updateBeneficiaryHandler);
programmeBeneficiariesRouter.post('/:beneficiaryId/verify', authenticate, requirePermission('programmes.beneficiaries.verify'), validate(beneficiaryParamsSchema, 'params'), validate(verifyBeneficiarySchema, 'body'), verifyBeneficiaryHandler);
programmeBeneficiariesRouter.post('/:beneficiaryId/reject', authenticate, requirePermission('programmes.beneficiaries.verify'), validate(beneficiaryParamsSchema, 'params'), validate(verifyBeneficiarySchema, 'body'), verifyBeneficiaryHandler);
programmeBeneficiariesRouter.post('/:beneficiaryId/outcomes', authenticate, requirePermission('programmes.outcomes.manage'), validate(beneficiaryParamsSchema, 'params'), validate(createOutcomeSchema, 'body'), createOutcomeHandler);
programmeBeneficiariesRouter.get('/:beneficiaryId/outcomes', authenticate, requirePermission('programmes.activities.view'), validate(beneficiaryParamsSchema, 'params'), listOutcomesHandler);

// ===========================================================================
// PROGRAMME ACTIVITIES
// ===========================================================================
export const programmeActivitiesRouter = Router();
programmeActivitiesRouter.get('/:activityId', authenticate, requirePermission('programmes.activities.view'), validate(activityParamsSchema, 'params'), getActivityHandler);
programmeActivitiesRouter.patch('/:activityId', authenticate, requirePermission('programmes.activities.update'), validate(activityParamsSchema, 'params'), validate(updateActivitySchema, 'body'), updateActivityHandler);
programmeActivitiesRouter.patch('/:activityId/status', authenticate, requirePermission('programmes.activities.update'), validate(activityParamsSchema, 'params'), validate(activityStatusSchema, 'body'), updateActivityStatusHandler);
programmeActivitiesRouter.post('/:activityId/attendance', authenticate, requirePermission('programmes.attendance.manage'), validate(activityParamsSchema, 'params'), validate(recordAttendanceSchema, 'body'), recordAttendanceHandler);
programmeActivitiesRouter.get('/:activityId/attendance', authenticate, requirePermission('programmes.activities.view'), validate(activityParamsSchema, 'params'), listAttendanceHandler);

// ===========================================================================
// PROGRAMME ATTENDANCE
// ===========================================================================
export const programmeAttendanceRouter = Router();
programmeAttendanceRouter.patch('/:attendanceId', authenticate, requirePermission('programmes.attendance.manage'), validate(attendanceParamsSchema, 'params'), validate(updateAttendanceSchema, 'body'), updateAttendanceHandler);

// ===========================================================================
// PROGRAMME OUTCOMES
// ===========================================================================
export const programmeOutcomesRouter = Router();
programmeOutcomesRouter.patch('/:outcomeId', authenticate, requirePermission('programmes.outcomes.manage'), validate(outcomeParamsSchema, 'params'), validate(updateOutcomeSchema, 'body'), updateOutcomeHandler);

// ===========================================================================
// Farmer's programme list (nested under /farmers/:farmerId)
// ===========================================================================
export const farmerProgrammesRouter = Router({ mergeParams: true });
farmerProgrammesRouter.get('/', authenticate, requirePermission('programmes.view'), listFarmerProgrammesHandler);
