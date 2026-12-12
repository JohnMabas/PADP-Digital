/**
 * src/modules/farmers/farmers.controller.ts
 *
 * Thin HTTP controller for the Farmer Registry module.
 *
 * Rules (skills.md §6):
 *  - Controllers are thin: parse request → call service → return response.
 *  - No business logic or Prisma queries here.
 *  - All errors are passed to next(err) for the global error handler.
 *  - Geographical scope is loaded from req.userPermissions (attached by middleware).
 */

import type { Request, Response, NextFunction } from 'express';
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  sendNoContent,
} from '../../common/responses/apiResponse';
import {
  registerFarmer,
  getFarmer,
  listFarmers,
  updateFarmer,
  setFarmerActiveStatus,
  verifyFarmer,
  getFarmerHistory,
  resolveDuplicateReview,
  getDuplicateReviews,
} from './farmers.service';
import {
  createFarm,
  getFarm,
  listFarmerFarms,
  updateFarm,
} from './farms.service';
import {
  createCrop,
  updateCrop,
  listCrops,
  getCrop,
  addFarmCrop,
  updateFarmCrop,
  removeFarmCrop,
  listFarmerCrops,
} from './crops.service';
import {
  addGroupMembership,
  removeGroupMembership,
  listFarmerGroups,
} from './groups.service';
import { checkForDuplicates } from './farmers.duplicate';
import prisma from '../../config/database';
import { BusinessRuleError } from '../../common/errors/AppError';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getScope(req: Request) {
  if (!req.userPermissions) throw new BusinessRuleError('User permissions not loaded.');
  return req.userPermissions.scope;
}

function getUserId(req: Request): string {
  if (!req.user) throw new BusinessRuleError('User not authenticated.');
  return req.user.id;
}

/** Express params are typed as Record<string, string> in validated routes */
function pid(req: Request, name: string): string {
  return req.params[name] as string;
}

// ===========================================================================
// FARMER ENDPOINTS
// ===========================================================================

export async function createFarmerHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await registerFarmer(req.body as never, getUserId(req), getScope(req));
    sendCreated(res, result, 'Farmer registered successfully.');
  } catch (err) { next(err); }
}

export async function listFarmersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listFarmers(req.query as never, getScope(req));
    sendPaginated(res, result.farmers, {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
    });
  } catch (err) { next(err); }
}

export async function getFarmerHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farmer = await getFarmer(pid(req, 'farmerId'), getScope(req));
    sendSuccess(res, farmer);
  } catch (err) { next(err); }
}

export async function updateFarmerHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farmer = await updateFarmer(pid(req, 'farmerId'), req.body as never, getUserId(req), getScope(req));
    sendSuccess(res, farmer, 'Farmer profile updated.');
  } catch (err) { next(err); }
}

export async function deactivateFarmerHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farmer = await setFarmerActiveStatus(pid(req, 'farmerId'), false, getUserId(req), getScope(req));
    sendSuccess(res, farmer, 'Farmer deactivated.');
  } catch (err) { next(err); }
}

export async function reactivateFarmerHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farmer = await setFarmerActiveStatus(pid(req, 'farmerId'), true, getUserId(req), getScope(req));
    sendSuccess(res, farmer, 'Farmer reactivated.');
  } catch (err) { next(err); }
}

export async function verifyFarmerHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as {
      decision: 'VERIFIED' | 'REJECTED' | 'REQUIRES_CORRECTION';
      notes?: string;
      rejectionReason?: string;
      correctionNotes?: string;
    };
    const farmer = await verifyFarmer(
      pid(req, 'farmerId'),
      body.decision,
      getUserId(req),
      getScope(req),
      { notes: body.notes, rejectionReason: body.rejectionReason, correctionNotes: body.correctionNotes }
    );
    sendSuccess(res, farmer, `Farmer verification decision recorded: ${body.decision}`);
  } catch (err) { next(err); }
}

export async function requestCorrectionHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { correctionNotes: string };
    const farmer = await verifyFarmer(
      pid(req, 'farmerId'),
      'REQUIRES_CORRECTION',
      getUserId(req),
      getScope(req),
      { correctionNotes: body.correctionNotes, notes: body.correctionNotes }
    );
    sendSuccess(res, farmer, 'Correction request recorded.');
  } catch (err) { next(err); }
}

export async function getFarmerHistoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query['page'] ?? 1);
    const pageSize = Number(req.query['pageSize'] ?? 20);
    const result = await getFarmerHistory(pid(req, 'farmerId'), getScope(req), page, pageSize);
    sendPaginated(res, result.history, {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
    });
  } catch (err) { next(err); }
}

export async function checkDuplicatesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as Record<string, unknown>;
    const result = await checkForDuplicates(
      {
        firstName: body['firstName'] as string,
        lastName: body['lastName'] as string,
        nationalIdNumber: body['nationalIdNumber'] as string | undefined,
        phoneNumber: body['phoneNumber'] as string | undefined,
        alternativePhone: body['alternativePhone'] as string | undefined,
        cellId: body['cellId'] as string | undefined,
        villageId: body['villageId'] as string | undefined,
        dateOfBirth: body['dateOfBirth'] ? new Date(body['dateOfBirth'] as string) : undefined,
      },
      prisma,
      body['excludeFarmerId'] as string | undefined
    );
    sendSuccess(res, result, 'Duplicate check completed.');
  } catch (err) { next(err); }
}

export async function listDuplicateReviewsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query['page'] ?? 1);
    const pageSize = Number(req.query['pageSize'] ?? 20);
    const status = req.query['status'] as string | undefined;
    const result = await getDuplicateReviews(getScope(req), status, page, pageSize);
    sendPaginated(res, result.reviews, {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
    });
  } catch (err) { next(err); }
}

export async function resolveDuplicateHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { resolution: 'CONFIRMED_DUPLICATE' | 'CONFIRMED_UNIQUE'; notes?: string };
    const result = await resolveDuplicateReview(
      pid(req, 'duplicateReviewId'),
      body.resolution,
      getUserId(req),
      getScope(req),
      body.notes
    );
    sendSuccess(res, result, 'Duplicate review resolved.');
  } catch (err) { next(err); }
}

// ===========================================================================
// FARM ENDPOINTS
// ===========================================================================

export async function listFarmerFarmsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farms = await listFarmerFarms(pid(req, 'farmerId'), getScope(req));
    sendSuccess(res, farms);
  } catch (err) { next(err); }
}

export async function createFarmHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farm = await createFarm(pid(req, 'farmerId'), req.body as never, getUserId(req), getScope(req));
    sendCreated(res, farm, 'Farm registered successfully.');
  } catch (err) { next(err); }
}

export async function getFarmHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farm = await getFarm(pid(req, 'farmerId'), pid(req, 'farmId'), getScope(req));
    sendSuccess(res, farm);
  } catch (err) { next(err); }
}

export async function updateFarmHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farm = await updateFarm(pid(req, 'farmerId'), pid(req, 'farmId'), req.body as never, getUserId(req), getScope(req));
    sendSuccess(res, farm, 'Farm updated.');
  } catch (err) { next(err); }
}

// ===========================================================================
// CROP CATALOGUE ENDPOINTS
// ===========================================================================

export async function listCropsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listCrops(req.query as never);
    sendPaginated(res, result.crops, {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
    });
  } catch (err) { next(err); }
}

export async function createCropHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const crop = await createCrop(req.body as never, getUserId(req));
    sendCreated(res, crop, 'Crop added to catalogue.');
  } catch (err) { next(err); }
}

export async function getCropHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const crop = await getCrop(pid(req, 'cropId'));
    sendSuccess(res, crop);
  } catch (err) { next(err); }
}

export async function updateCropHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const crop = await updateCrop(pid(req, 'cropId'), req.body as never, getUserId(req));
    sendSuccess(res, crop, 'Crop updated.');
  } catch (err) { next(err); }
}

// ===========================================================================
// FARMER CROP ASSOCIATIONS
// ===========================================================================

export async function listFarmerCropsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const crops = await listFarmerCrops(pid(req, 'farmerId'), getScope(req));
    sendSuccess(res, crops);
  } catch (err) { next(err); }
}

export async function addFarmerCropHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farmCrop = await addFarmCrop(pid(req, 'farmerId'), req.body as never, getUserId(req), getScope(req));
    sendCreated(res, farmCrop, 'Crop association added.');
  } catch (err) { next(err); }
}

export async function updateFarmerCropHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const farmCrop = await updateFarmCrop(
      pid(req, 'farmerId'), pid(req, 'farmCropId'), req.body as never, getUserId(req), getScope(req)
    );
    sendSuccess(res, farmCrop, 'Crop association updated.');
  } catch (err) { next(err); }
}

export async function removeFarmerCropHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await removeFarmCrop(pid(req, 'farmerId'), pid(req, 'farmCropId'), getUserId(req), getScope(req));
    sendNoContent(res);
  } catch (err) { next(err); }
}

// ===========================================================================
// GROUP MEMBERSHIP ENDPOINTS
// ===========================================================================

export async function listFarmerGroupsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const groups = await listFarmerGroups(pid(req, 'farmerId'), getScope(req));
    sendSuccess(res, groups);
  } catch (err) { next(err); }
}

export async function addFarmerGroupHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const membership = await addGroupMembership(pid(req, 'farmerId'), req.body as never, getUserId(req), getScope(req));
    sendCreated(res, membership, 'Farmer added to group.');
  } catch (err) { next(err); }
}

export async function removeFarmerGroupHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as { leftAt?: string; reason?: string };
    const membership = await removeGroupMembership(
      pid(req, 'farmerId'),
      pid(req, 'groupMemberId'),
      getUserId(req),
      getScope(req),
      { leftAt: body.leftAt ? new Date(body.leftAt) : undefined, reason: body.reason }
    );
    sendSuccess(res, membership, 'Farmer removed from group.');
  } catch (err) { next(err); }
}
