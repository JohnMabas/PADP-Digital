/**
 * src/routes/index.ts
 *
 * Root API router. Mounts all module routers under /api/v1.
 *
 * Rules (from skills.md §31):
 *  - All routes use the /api/v1 prefix.
 *  - Route files only define path patterns and attach middleware + controllers.
 *  - No business logic in route files.
 *  - Each module's router is registered here as the platform grows.
 *
 * To add a new module router in a future phase:
 *   import { farmersRouter } from '../modules/farmers/farmers.routes';
 *   router.use('/farmers', farmersRouter);
 */

import { Router } from 'express';
import { healthRateLimiter } from '../common/middleware/security';
import { healthCheck, databaseCheck, livenessCheck, readinessCheck } from '../health/health.controller';
import { authRouter } from '../modules/auth/auth.routes';
import { rbacRouter } from '../modules/rbac/rbac.routes';
import { farmersRouter, cropsRouter } from '../modules/farmers/farmers.routes';
import { extensionRouter, farmerExtensionRouter } from '../modules/extension/extension.routes';
import {
  programmesRouter,
  programmeApplicationsRouter,
  programmeBeneficiariesRouter,
  programmeActivitiesRouter,
  programmeAttendanceRouter,
  programmeOutcomesRouter,
  farmerProgrammesRouter,
} from '../modules/programmes/programmes.routes';
import {
  notificationsRouter,
  emailDeliveriesRouter,
  brevoWebhookRouter,
} from '../modules/notifications/notifications.routes';
import { analyticsRouter, reportsRouter } from '../modules/analytics/analytics.routes';
import { mediaRouter } from '../modules/media/media.routes';
import { aiRouter } from '../modules/ai/ai.routes';
import { ussdRouter } from '../modules/ussd/ussd.routes';
import { customerCareRouter } from '../modules/customercare/cc.routes';


export const apiRouter = Router();

// Health checks
apiRouter.get('/health', healthRateLimiter, healthCheck);
apiRouter.get('/health/live', healthRateLimiter, livenessCheck);
apiRouter.get('/health/ready', healthRateLimiter, readinessCheck);
apiRouter.get('/health/db', healthRateLimiter, databaseCheck);

// Authentication — Phase 3
apiRouter.use('/auth', authRouter);

// RBAC — Phase 4
apiRouter.use('/rbac', rbacRouter);

// Farmer Registry — Phase 5
apiRouter.use('/farmers', farmersRouter);
apiRouter.use('/crops', cropsRouter);

// Nested extension visits under farmers
apiRouter.use('/farmers/:farmerId/extension-visits', farmerExtensionRouter);

// Nested programme memberships under farmers — Phase 7
apiRouter.use('/farmers/:farmerId/programmes', farmerProgrammesRouter);

// Extension Services — Phase 6
apiRouter.use('/extension', extensionRouter);

// Programme Management — Phase 7
apiRouter.use('/programmes', programmesRouter);
apiRouter.use('/programme-applications', programmeApplicationsRouter);
apiRouter.use('/programme-beneficiaries', programmeBeneficiariesRouter);
apiRouter.use('/programme-activities', programmeActivitiesRouter);
apiRouter.use('/programme-attendance', programmeAttendanceRouter);
apiRouter.use('/programme-outcomes', programmeOutcomesRouter);

// Customer Care — Phase 13
apiRouter.use('/customer-care', customerCareRouter);

// USSD — Phase 12
apiRouter.use('/ussd', ussdRouter);

// AI and Multilingual — Phase 11
apiRouter.use('/ai', aiRouter);

// Media — Phase 10
apiRouter.use('/media', mediaRouter);

// Analytics and Reporting — Phase 9
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/reports', reportsRouter);

// Notifications — Phase 8
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/admin/email-deliveries', emailDeliveriesRouter);
apiRouter.use('/webhooks/brevo', brevoWebhookRouter);

// ---------------------------------------------------------------------------
// Module routers — added in future phases:
//
// Phase B4:  apiRouter.use('/organisation',  organisationRouter);
// Phase B6:  apiRouter.use('/extension',     extensionRouter);
// Phase B7:  apiRouter.use('/notifications', notificationsRouter);
// Phase B8:  apiRouter.use('/programmes',    programmesRouter);
// Phase B9:  apiRouter.use('/reports',       reportingRouter);
//
// REMOVED:   Agricultural Input and Inventory Management has been removed
//            from the PADP Digital project scope. Do not add input routes.
// ---------------------------------------------------------------------------

// Analytics and Reporting — Phase 9
