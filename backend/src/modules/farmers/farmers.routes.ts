/**
 * src/modules/farmers/farmers.routes.ts
 *
 * Phase 5 — Farmer Registry routes.
 *
 * All routes under /api/v1/farmers and /api/v1/crops.
 *
 * Rules (skills.md §6, Phase 5 spec §14):
 *  - authenticate runs first on every protected route.
 *  - requirePermission enforces RBAC.
 *  - loadPermissionsMiddleware loads scope for endpoints that only need scope, not a specific perm check.
 *  - validate() runs before controllers.
 *  - No business logic in route files.
 *
 * Route prefix is /api/v1/farmers and /api/v1/crops — mounted in src/routes/index.ts.
 */

import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import {
  requirePermission,
  loadPermissionsMiddleware,
} from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';

// Validation schemas
import {
  createFarmerSchema,
  updateFarmerSchema,
  farmerQuerySchema,
  farmerParamsSchema,
  farmParamsSchema,
  createFarmSchema,
  updateFarmSchema,
  createCropSchema,
  updateCropSchema,
  cropParamsSchema,
  cropQuerySchema,
  addFarmCropSchema,
  updateFarmCropSchema,
  farmCropParamsSchema,
  addGroupMembershipSchema,
  removeGroupMembershipSchema,
  groupMemberParamsSchema,
  verifyFarmerSchema,
  requestCorrectionSchema,
  checkDuplicatesSchema,
  resolveDuplicateSchema,
  duplicateReviewParamsSchema,
} from './farmers.validation';

// Controller functions
import {
  createFarmerHandler,
  listFarmersHandler,
  getFarmerHandler,
  updateFarmerHandler,
  deactivateFarmerHandler,
  reactivateFarmerHandler,
  verifyFarmerHandler,
  requestCorrectionHandler,
  getFarmerHistoryHandler,
  checkDuplicatesHandler,
  listDuplicateReviewsHandler,
  resolveDuplicateHandler,
  listFarmerFarmsHandler,
  createFarmHandler,
  getFarmHandler,
  updateFarmHandler,
  listCropsHandler,
  createCropHandler,
  getCropHandler,
  updateCropHandler,
  listFarmerCropsHandler,
  addFarmerCropHandler,
  updateFarmerCropHandler,
  removeFarmerCropHandler,
  listFarmerGroupsHandler,
  addFarmerGroupHandler,
  removeFarmerGroupHandler,
} from './farmers.controller';

// ===========================================================================
// Farmers router
// ===========================================================================

export const farmersRouter = Router();

// ---------------------------------------------------------------------------
// Duplicate check — place BEFORE /:farmerId to avoid route collision
// ---------------------------------------------------------------------------

farmersRouter.post(
  '/check-duplicates',
  authenticate,
  requirePermission('farmers.create'),
  validate(checkDuplicatesSchema, 'body'),
  checkDuplicatesHandler
);

// ---------------------------------------------------------------------------
// Duplicate reviews list
// ---------------------------------------------------------------------------

farmersRouter.get(
  '/duplicate-reviews',
  authenticate,
  requirePermission('farmers.view'),
  listDuplicateReviewsHandler
);

// ---------------------------------------------------------------------------
// Resolve a duplicate review
// ---------------------------------------------------------------------------

farmersRouter.post(
  '/duplicate-reviews/:duplicateReviewId/resolve',
  authenticate,
  requirePermission('farmers.verify'),
  validate(duplicateReviewParamsSchema, 'params'),
  validate(resolveDuplicateSchema, 'body'),
  resolveDuplicateHandler
);

// ---------------------------------------------------------------------------
// Farmer CRUD
// ---------------------------------------------------------------------------

farmersRouter.post(
  '/',
  authenticate,
  requirePermission('farmers.create'),
  validate(createFarmerSchema, 'body'),
  createFarmerHandler
);

farmersRouter.get(
  '/',
  authenticate,
  requirePermission('farmers.view'),
  validate(farmerQuerySchema, 'query'),
  listFarmersHandler
);

farmersRouter.get(
  '/:farmerId',
  authenticate,
  requirePermission('farmers.view'),
  validate(farmerParamsSchema, 'params'),
  getFarmerHandler
);

farmersRouter.patch(
  '/:farmerId',
  authenticate,
  requirePermission('farmers.update'),
  validate(farmerParamsSchema, 'params'),
  validate(updateFarmerSchema, 'body'),
  updateFarmerHandler
);

// ---------------------------------------------------------------------------
// Farmer status management
// ---------------------------------------------------------------------------

farmersRouter.patch(
  '/:farmerId/deactivate',
  authenticate,
  requirePermission('farmers.deactivate'),
  validate(farmerParamsSchema, 'params'),
  deactivateFarmerHandler
);

farmersRouter.patch(
  '/:farmerId/reactivate',
  authenticate,
  requirePermission('farmers.deactivate'), // same permission — deactivate covers both
  validate(farmerParamsSchema, 'params'),
  reactivateFarmerHandler
);

// ---------------------------------------------------------------------------
// Farmer verification
// ---------------------------------------------------------------------------

farmersRouter.post(
  '/:farmerId/verify',
  authenticate,
  requirePermission('farmers.verify'),
  validate(farmerParamsSchema, 'params'),
  validate(verifyFarmerSchema, 'body'),
  verifyFarmerHandler
);

farmersRouter.post(
  '/:farmerId/request-correction',
  authenticate,
  requirePermission('farmers.verify'),
  validate(farmerParamsSchema, 'params'),
  validate(requestCorrectionSchema, 'body'),
  requestCorrectionHandler
);

// ---------------------------------------------------------------------------
// Farmer history
// ---------------------------------------------------------------------------

farmersRouter.get(
  '/:farmerId/history',
  authenticate,
  requirePermission('farmers.view'),
  validate(farmerParamsSchema, 'params'),
  getFarmerHistoryHandler
);

// ---------------------------------------------------------------------------
// Farms
// ---------------------------------------------------------------------------

farmersRouter.get(
  '/:farmerId/farms',
  authenticate,
  requirePermission('farmers.view'),
  validate(farmerParamsSchema, 'params'),
  listFarmerFarmsHandler
);

farmersRouter.post(
  '/:farmerId/farms',
  authenticate,
  requirePermission('farmers.update'),
  validate(farmerParamsSchema, 'params'),
  validate(createFarmSchema, 'body'),
  createFarmHandler
);

farmersRouter.get(
  '/:farmerId/farms/:farmId',
  authenticate,
  requirePermission('farmers.view'),
  validate(farmParamsSchema, 'params'),
  getFarmHandler
);

farmersRouter.patch(
  '/:farmerId/farms/:farmId',
  authenticate,
  requirePermission('farmers.update'),
  validate(farmParamsSchema, 'params'),
  validate(updateFarmSchema, 'body'),
  updateFarmHandler
);

// ---------------------------------------------------------------------------
// Farmer crop associations
// ---------------------------------------------------------------------------

farmersRouter.get(
  '/:farmerId/crops',
  authenticate,
  requirePermission('farmers.view'),
  validate(farmerParamsSchema, 'params'),
  listFarmerCropsHandler
);

farmersRouter.post(
  '/:farmerId/crops',
  authenticate,
  requirePermission('farmers.update'),
  validate(farmerParamsSchema, 'params'),
  validate(addFarmCropSchema, 'body'),
  addFarmerCropHandler
);

farmersRouter.patch(
  '/:farmerId/crops/:farmCropId',
  authenticate,
  requirePermission('farmers.update'),
  validate(farmCropParamsSchema, 'params'),
  validate(updateFarmCropSchema, 'body'),
  updateFarmerCropHandler
);

farmersRouter.delete(
  '/:farmerId/crops/:farmCropId',
  authenticate,
  requirePermission('farmers.update'),
  validate(farmCropParamsSchema, 'params'),
  removeFarmerCropHandler
);

// ---------------------------------------------------------------------------
// Group memberships
// ---------------------------------------------------------------------------

farmersRouter.get(
  '/:farmerId/groups',
  authenticate,
  requirePermission('farmers.view'),
  validate(farmerParamsSchema, 'params'),
  listFarmerGroupsHandler
);

farmersRouter.post(
  '/:farmerId/groups',
  authenticate,
  requirePermission('farmers.update'),
  validate(farmerParamsSchema, 'params'),
  validate(addGroupMembershipSchema, 'body'),
  addFarmerGroupHandler
);

farmersRouter.delete(
  '/:farmerId/groups/:groupMemberId',
  authenticate,
  requirePermission('farmers.update'),
  validate(groupMemberParamsSchema, 'params'),
  validate(removeGroupMembershipSchema, 'body'),
  removeFarmerGroupHandler
);

// ===========================================================================
// Crop catalogue router (institution-wide, no farmer ID)
// ===========================================================================

export const cropsRouter = Router();

cropsRouter.get(
  '/',
  authenticate,
  loadPermissionsMiddleware(),
  validate(cropQuerySchema, 'query'),
  listCropsHandler
);

cropsRouter.post(
  '/',
  authenticate,
  requirePermission('farmers.create'), // Catalogue management requires farmer registry access
  validate(createCropSchema, 'body'),
  createCropHandler
);

cropsRouter.get(
  '/:cropId',
  authenticate,
  loadPermissionsMiddleware(),
  validate(cropParamsSchema, 'params'),
  getCropHandler
);

cropsRouter.patch(
  '/:cropId',
  authenticate,
  requirePermission('farmers.update'),
  validate(cropParamsSchema, 'params'),
  validate(updateCropSchema, 'body'),
  updateCropHandler
);
