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
import { healthCheck, databaseCheck } from '../health/health.controller';
import { authRouter } from '../modules/auth/auth.routes';
import { rbacRouter } from '../modules/rbac/rbac.routes';

export const apiRouter = Router();

// ---------------------------------------------------------------------------
// Health checks
// ---------------------------------------------------------------------------

apiRouter.get('/health', healthRateLimiter, healthCheck);
apiRouter.get('/health/db', healthRateLimiter, databaseCheck);

// ---------------------------------------------------------------------------
// Authentication — Phase 3
// ---------------------------------------------------------------------------

apiRouter.use('/auth', authRouter);

// ---------------------------------------------------------------------------
// RBAC — Phase 4
// ---------------------------------------------------------------------------

apiRouter.use('/rbac', rbacRouter);

// ---------------------------------------------------------------------------
// Module routers — added in future phases:
//
// Phase B4:  apiRouter.use('/organisation',  organisationRouter);
// Phase B5:  apiRouter.use('/farmers',       farmersRouter);
// Phase B6:  apiRouter.use('/extension',     extensionRouter);
// Phase B7:  apiRouter.use('/notifications', notificationsRouter);
// Phase B8:  apiRouter.use('/programmes',    programmesRouter);
// Phase B9:  apiRouter.use('/reports',       reportingRouter);
// Phase B10: apiRouter.use('/customer-care', customerCareRouter);
//
// REMOVED:   Agricultural Input and Inventory Management has been removed
//            from the PADP Digital project scope. Do not add input routes.
// ---------------------------------------------------------------------------
