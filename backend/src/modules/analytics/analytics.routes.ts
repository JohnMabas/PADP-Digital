/**
 * src/modules/analytics/analytics.routes.ts
 * Phase 9 — Analytics and Reporting routes.
 */
import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import {
  dashboardQuerySchema, farmerAnalyticsSchema, extensionAnalyticsSchema,
  programmeAnalyticsSchema, geographyParamsSchema, kpiQuerySchema,
  reportQuerySchema, exportRequestSchema, exportParamsSchema, reportHistoryQuerySchema,
} from './analytics.validation';
import {
  dashboardHandler, dashboardSummaryHandler, dashboardTrendsHandler,
  farmerSummaryHandler, farmerRegistrationsHandler, farmerVerificationHandler, farmerGeographyHandler, farmerCropsHandler,
  extensionSummaryHandler, extensionVisitsHandler, extensionOfficersHandler, extensionFollowUpsHandler, extensionEnquiriesHandler, extensionAdvisoriesHandler,
  programmeSummaryHandler, programmeApplicationsAnalyticsHandler, programmeBeneficiariesAnalyticsHandler, programmeActivitiesAnalyticsHandler, programmeAttendanceAnalyticsHandler, programmeOutcomesAnalyticsHandler,
  geographySummaryHandler, zoneSummaryHandler, blockSummaryHandler, cellSummaryHandler, villageSummaryHandler,
  kpiHandler,
  reportFarmersHandler, reportFarmerVerificationHandler, reportExtensionHandler, reportEnquiriesHandler, reportFollowUpsHandler, reportProgrammesHandler, reportBeneficiariesHandler, reportApplicationsHandler,
  exportRequestHandler, exportHistoryHandler, exportRecordHandler,
} from './analytics.controller';

// ===========================================================================
// ANALYTICS router  — /api/v1/analytics
// ===========================================================================
export const analyticsRouter = Router();

// Dashboard
analyticsRouter.get('/dashboard',         authenticate, requirePermission('analytics.dashboard'), validate(dashboardQuerySchema, 'query'), dashboardHandler);
analyticsRouter.get('/dashboard/summary', authenticate, requirePermission('analytics.dashboard'), validate(dashboardQuerySchema, 'query'), dashboardSummaryHandler);
analyticsRouter.get('/dashboard/trends',  authenticate, requirePermission('analytics.dashboard'), dashboardTrendsHandler);
analyticsRouter.get('/dashboard/kpi',     authenticate, requirePermission('analytics.kpi'),       validate(kpiQuerySchema, 'query'),      kpiHandler);

// Farmer analytics
analyticsRouter.get('/farmers/summary',                  authenticate, requirePermission('analytics.farmers'), validate(farmerAnalyticsSchema, 'query'), farmerSummaryHandler);
analyticsRouter.get('/farmers/registrations',            authenticate, requirePermission('analytics.farmers'), validate(farmerAnalyticsSchema, 'query'), farmerRegistrationsHandler);
analyticsRouter.get('/farmers/verification',             authenticate, requirePermission('analytics.farmers'), validate(farmerAnalyticsSchema, 'query'), farmerVerificationHandler);
analyticsRouter.get('/farmers/geographical-distribution',authenticate, requirePermission('analytics.farmers'), validate(farmerAnalyticsSchema, 'query'), farmerGeographyHandler);
analyticsRouter.get('/farmers/crops',                    authenticate, requirePermission('analytics.farmers'), validate(farmerAnalyticsSchema, 'query'), farmerCropsHandler);

// Extension analytics
analyticsRouter.get('/extension/summary',          authenticate, requirePermission('analytics.extension'), validate(extensionAnalyticsSchema, 'query'), extensionSummaryHandler);
analyticsRouter.get('/extension/visits',           authenticate, requirePermission('analytics.extension'), validate(extensionAnalyticsSchema, 'query'), extensionVisitsHandler);
analyticsRouter.get('/extension/officers',         authenticate, requirePermission('analytics.extension'), validate(extensionAnalyticsSchema, 'query'), extensionOfficersHandler);
analyticsRouter.get('/extension/follow-ups',       authenticate, requirePermission('analytics.extension'), validate(extensionAnalyticsSchema, 'query'), extensionFollowUpsHandler);
analyticsRouter.get('/extension/enquiries',        authenticate, requirePermission('analytics.extension'), validate(extensionAnalyticsSchema, 'query'), extensionEnquiriesHandler);
analyticsRouter.get('/extension/advisories',       authenticate, requirePermission('analytics.extension'), extensionAdvisoriesHandler);

// Programme analytics
analyticsRouter.get('/programmes/summary',      authenticate, requirePermission('analytics.programmes'), validate(programmeAnalyticsSchema, 'query'), programmeSummaryHandler);
analyticsRouter.get('/programmes/applications', authenticate, requirePermission('analytics.programmes'), validate(programmeAnalyticsSchema, 'query'), programmeApplicationsAnalyticsHandler);
analyticsRouter.get('/programmes/beneficiaries',authenticate, requirePermission('analytics.programmes'), validate(programmeAnalyticsSchema, 'query'), programmeBeneficiariesAnalyticsHandler);
analyticsRouter.get('/programmes/activities',   authenticate, requirePermission('analytics.programmes'), validate(programmeAnalyticsSchema, 'query'), programmeActivitiesAnalyticsHandler);
analyticsRouter.get('/programmes/attendance',   authenticate, requirePermission('analytics.programmes'), validate(programmeAnalyticsSchema, 'query'), programmeAttendanceAnalyticsHandler);
analyticsRouter.get('/programmes/outcomes',     authenticate, requirePermission('analytics.programmes'), validate(programmeAnalyticsSchema, 'query'), programmeOutcomesAnalyticsHandler);

// Geography analytics
analyticsRouter.get('/geography',                authenticate, requirePermission('analytics.geography'), geographySummaryHandler);
analyticsRouter.get('/geography/zones/:zoneId',  authenticate, requirePermission('analytics.geography'), validate(geographyParamsSchema, 'params'), zoneSummaryHandler);
analyticsRouter.get('/geography/blocks/:blockId',authenticate, requirePermission('analytics.geography'), validate(geographyParamsSchema, 'params'), blockSummaryHandler);
analyticsRouter.get('/geography/cells/:cellId',  authenticate, requirePermission('analytics.geography'), validate(geographyParamsSchema, 'params'), cellSummaryHandler);
analyticsRouter.get('/geography/villages/:villageId', authenticate, requirePermission('analytics.geography'), validate(geographyParamsSchema, 'params'), villageSummaryHandler);

// ===========================================================================
// REPORTS router  — /api/v1/reports
// ===========================================================================
export const reportsRouter = Router();

// Specific report paths before generic /exports/:id
reportsRouter.get('/exports',              authenticate, requirePermission('reports.history'), validate(reportHistoryQuerySchema, 'query'), exportHistoryHandler);
reportsRouter.get('/exports/:exportId',    authenticate, requirePermission('reports.history'), validate(exportParamsSchema, 'params'), exportRecordHandler);
reportsRouter.post('/export',              authenticate, requirePermission('reports.export'),  validate(exportRequestSchema, 'body'), exportRequestHandler);

reportsRouter.get('/farmers',              authenticate, requirePermission('reports.view'), validate(reportQuerySchema, 'query'), reportFarmersHandler);
reportsRouter.get('/farmers/verification', authenticate, requirePermission('reports.view'), validate(reportQuerySchema, 'query'), reportFarmerVerificationHandler);
reportsRouter.get('/extension/visits',     authenticate, requirePermission('reports.view'), validate(reportQuerySchema, 'query'), reportExtensionHandler);
reportsRouter.get('/extension/enquiries',  authenticate, requirePermission('reports.view'), validate(reportQuerySchema, 'query'), reportEnquiriesHandler);
reportsRouter.get('/extension/follow-ups', authenticate, requirePermission('reports.view'), validate(reportQuerySchema, 'query'), reportFollowUpsHandler);
reportsRouter.get('/programmes',           authenticate, requirePermission('reports.view'), validate(reportQuerySchema, 'query'), reportProgrammesHandler);
reportsRouter.get('/programmes/beneficiaries', authenticate, requirePermission('reports.view'), validate(reportQuerySchema, 'query'), reportBeneficiariesHandler);
reportsRouter.get('/programmes/applications',  authenticate, requirePermission('reports.view'), validate(reportQuerySchema, 'query'), reportApplicationsHandler);
