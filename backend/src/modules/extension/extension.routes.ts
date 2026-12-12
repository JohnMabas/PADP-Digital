/**
 * src/modules/extension/extension.routes.ts
 *
 * Phase 6 — Extension Services routes.
 * Mounted at /api/v1/extension in src/routes/index.ts.
 *
 * Also handles GET /api/v1/farmers/:farmerId/extension-visits
 * which is exported separately and mounted in the main router.
 */

import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission, loadPermissionsMiddleware } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';

// Validation schemas (read from the generated validation file)
import {  createVisitSchema,
  updateVisitSchema,
  visitStatusSchema,
  visitQuerySchema,
  createObservationSchema,
  updateObservationSchema,
  observationQuerySchema,
  createRecommendationSchema,
  updateRecommendationSchema,
  recommendationQuerySchema,
  createEnquirySchema,
  updateEnquirySchema,
  assignEnquirySchema,
  respondEnquirySchema,
  resolveEnquirySchema,
  enquiryQuerySchema,
  createAdvisorySchema,
  updateAdvisorySchema,
  reviewAdvisorySchema,
  publishAdvisorySchema,
  advisoryQuerySchema,
  createFollowUpSchema,
  updateFollowUpSchema,
  completeFollowUpSchema,
  rescheduleFollowUpSchema,
  followUpQuerySchema,
  dashboardQuerySchema,
} from './extension.validation';

// Controllers
import {
  createVisitHandler,
  listVisitsHandler,
  getVisitHandler,
  updateVisitHandler,
  updateVisitStatusHandler,
  listFarmerVisitsHandler,
  createObservationHandler,
  listObservationsHandler,
  getObservationHandler,
  updateObservationHandler,
  listVisitObservationsHandler,
  createRecommendationHandler,
  listRecommendationsHandler,
  getRecommendationHandler,
  updateRecommendationHandler,
  createEnquiryHandler,
  listEnquiriesHandler,
  getEnquiryHandler,
  updateEnquiryHandler,
  assignEnquiryHandler,
  respondEnquiryHandler,
  resolveEnquiryHandler,
  createAdvisoryHandler,
  listAdvisoriesHandler,
  getAdvisoryHandler,
  updateAdvisoryHandler,
  submitReviewHandler,
  reviewAdvisoryHandler,
  publishAdvisoryHandler,
  archiveAdvisoryHandler,
  createFollowUpHandler,
  listFollowUpsHandler,
  getFollowUpHandler,
  updateFollowUpHandler,
  completeFollowUpHandler,
  rescheduleFollowUpHandler,
  dashboardHandler,
  visitReportHandler,
  enquiryReportHandler,
  followUpReportHandler,
} from './extension.controller';

export const extensionRouter = Router();

// ===========================================================================
// EXTENSION VISITS
// ===========================================================================

extensionRouter.post(
  '/visits',
  authenticate,
  requirePermission('extension.visits.create'),
  validate(createVisitSchema, 'body'),
  createVisitHandler
);

extensionRouter.get(
  '/visits',
  authenticate,
  requirePermission('extension.visits.view'),
  validate(visitQuerySchema, 'query'),
  listVisitsHandler
);

extensionRouter.get(
  '/visits/:visitId',
  authenticate,
  requirePermission('extension.visits.view'),
  getVisitHandler
);

extensionRouter.patch(
  '/visits/:visitId',
  authenticate,
  requirePermission('extension.visits.update'),
  validate(updateVisitSchema, 'body'),
  updateVisitHandler
);

extensionRouter.patch(
  '/visits/:visitId/status',
  authenticate,
  requirePermission('extension.visits.update'),
  validate(visitStatusSchema, 'body'),
  updateVisitStatusHandler
);

// ===========================================================================
// FIELD OBSERVATIONS (under visit)
// ===========================================================================

extensionRouter.post(
  '/visits/:visitId/observations',
  authenticate,
  requirePermission('extension.observations.create'),
  validate(createObservationSchema, 'body'),
  createObservationHandler
);

extensionRouter.get(
  '/visits/:visitId/observations',
  authenticate,
  requirePermission('extension.observations.view'),
  listVisitObservationsHandler
);

// ===========================================================================
// FIELD OBSERVATIONS (top-level)
// ===========================================================================

extensionRouter.get(
  '/observations',
  authenticate,
  requirePermission('extension.observations.view'),
  validate(observationQuerySchema, 'query'),
  listObservationsHandler
);

extensionRouter.get(
  '/observations/:observationId',
  authenticate,
  requirePermission('extension.observations.view'),
  getObservationHandler
);

extensionRouter.patch(
  '/observations/:observationId',
  authenticate,
  requirePermission('extension.observations.update'),
  validate(updateObservationSchema, 'body'),
  updateObservationHandler
);

// ===========================================================================
// RECOMMENDATIONS (under visit)
// ===========================================================================

extensionRouter.post(
  '/visits/:visitId/recommendations',
  authenticate,
  requirePermission('extension.recommendations.create'),
  validate(createRecommendationSchema, 'body'),
  createRecommendationHandler
);

// ===========================================================================
// RECOMMENDATIONS (top-level)
// ===========================================================================

extensionRouter.get(
  '/recommendations',
  authenticate,
  requirePermission('extension.recommendations.view'),
  validate(recommendationQuerySchema, 'query'),
  listRecommendationsHandler
);

extensionRouter.get(
  '/recommendations/:recommendationId',
  authenticate,
  requirePermission('extension.recommendations.view'),
  getRecommendationHandler
);

extensionRouter.patch(
  '/recommendations/:recommendationId',
  authenticate,
  requirePermission('extension.recommendations.update'),
  validate(updateRecommendationSchema, 'body'),
  updateRecommendationHandler
);

// ===========================================================================
// FARMER ENQUIRIES
// ===========================================================================

extensionRouter.post(
  '/enquiries',
  authenticate,
  requirePermission('extension.enquiries.create'),
  validate(createEnquirySchema, 'body'),
  createEnquiryHandler
);

extensionRouter.get(
  '/enquiries',
  authenticate,
  requirePermission('extension.enquiries.view'),
  validate(enquiryQuerySchema, 'query'),
  listEnquiriesHandler
);

extensionRouter.get(
  '/enquiries/:enquiryId',
  authenticate,
  requirePermission('extension.enquiries.view'),
  getEnquiryHandler
);

extensionRouter.patch(
  '/enquiries/:enquiryId',
  authenticate,
  requirePermission('extension.enquiries.create'),
  validate(updateEnquirySchema, 'body'),
  updateEnquiryHandler
);

extensionRouter.patch(
  '/enquiries/:enquiryId/assign',
  authenticate,
  requirePermission('extension.enquiries.assign'),
  validate(assignEnquirySchema, 'body'),
  assignEnquiryHandler
);

extensionRouter.post(
  '/enquiries/:enquiryId/respond',
  authenticate,
  requirePermission('extension.enquiries.respond'),
  validate(respondEnquirySchema, 'body'),
  respondEnquiryHandler
);

extensionRouter.patch(
  '/enquiries/:enquiryId/resolve',
  authenticate,
  requirePermission('extension.enquiries.respond'),
  validate(resolveEnquirySchema, 'body'),
  resolveEnquiryHandler
);

// ===========================================================================
// ADVISORIES
// ===========================================================================

extensionRouter.post(
  '/advisories',
  authenticate,
  requirePermission('extension.advisories.create'),
  validate(createAdvisorySchema, 'body'),
  createAdvisoryHandler
);

extensionRouter.get(
  '/advisories',
  authenticate,
  loadPermissionsMiddleware(),
  validate(advisoryQuerySchema, 'query'),
  listAdvisoriesHandler
);

extensionRouter.get(
  '/advisories/:advisoryId',
  authenticate,
  loadPermissionsMiddleware(),
  getAdvisoryHandler
);

extensionRouter.patch(
  '/advisories/:advisoryId',
  authenticate,
  requirePermission('extension.advisories.create'),
  validate(updateAdvisorySchema, 'body'),
  updateAdvisoryHandler
);

extensionRouter.post(
  '/advisories/:advisoryId/submit-review',
  authenticate,
  requirePermission('extension.advisories.create'),
  submitReviewHandler
);

extensionRouter.post(
  '/advisories/:advisoryId/approve',
  authenticate,
  requirePermission('extension.advisories.approve'),
  validate(reviewAdvisorySchema, 'body'),
  reviewAdvisoryHandler
);

extensionRouter.post(
  '/advisories/:advisoryId/reject',
  authenticate,
  requirePermission('extension.advisories.review'),
  validate(reviewAdvisorySchema, 'body'),
  reviewAdvisoryHandler
);

extensionRouter.post(
  '/advisories/:advisoryId/publish',
  authenticate,
  requirePermission('extension.advisories.publish'),
  validate(publishAdvisorySchema, 'body'),
  publishAdvisoryHandler
);

extensionRouter.patch(
  '/advisories/:advisoryId/archive',
  authenticate,
  requirePermission('extension.advisories.create'),
  archiveAdvisoryHandler
);

// ===========================================================================
// FOLLOW-UPS
// ===========================================================================

extensionRouter.post(
  '/follow-ups',
  authenticate,
  requirePermission('extension.followups.create'),
  validate(createFollowUpSchema, 'body'),
  createFollowUpHandler
);

extensionRouter.get(
  '/follow-ups',
  authenticate,
  requirePermission('extension.followups.view'),
  validate(followUpQuerySchema, 'query'),
  listFollowUpsHandler
);

extensionRouter.get(
  '/follow-ups/:followUpId',
  authenticate,
  requirePermission('extension.followups.view'),
  getFollowUpHandler
);

extensionRouter.patch(
  '/follow-ups/:followUpId',
  authenticate,
  requirePermission('extension.followups.update'),
  validate(updateFollowUpSchema, 'body'),
  updateFollowUpHandler
);

extensionRouter.patch(
  '/follow-ups/:followUpId/complete',
  authenticate,
  requirePermission('extension.followups.update'),
  validate(completeFollowUpSchema, 'body'),
  completeFollowUpHandler
);

extensionRouter.patch(
  '/follow-ups/:followUpId/reschedule',
  authenticate,
  requirePermission('extension.followups.update'),
  validate(rescheduleFollowUpSchema, 'body'),
  rescheduleFollowUpHandler
);

// ===========================================================================
// ANALYTICS & REPORTS
// ===========================================================================

extensionRouter.get(
  '/dashboard',
  authenticate,
  requirePermission('extension.reports.view'),
  validate(dashboardQuerySchema, 'query'),
  dashboardHandler
);

extensionRouter.get(
  '/reports/visits',
  authenticate,
  requirePermission('extension.reports.view'),
  validate(dashboardQuerySchema, 'query'),
  visitReportHandler
);

extensionRouter.get(
  '/reports/enquiries',
  authenticate,
  requirePermission('extension.reports.view'),
  validate(dashboardQuerySchema, 'query'),
  enquiryReportHandler
);

extensionRouter.get(
  '/reports/follow-ups',
  authenticate,
  requirePermission('extension.reports.view'),
  validate(dashboardQuerySchema, 'query'),
  followUpReportHandler
);

// ===========================================================================
// Farmer extension visits (nested under /farmers/:farmerId)
// Exported for mounting in the main routes index
// ===========================================================================

export const farmerExtensionRouter = Router({ mergeParams: true });

farmerExtensionRouter.get(
  '/',
  authenticate,
  requirePermission('extension.visits.view'),
  listFarmerVisitsHandler
);
