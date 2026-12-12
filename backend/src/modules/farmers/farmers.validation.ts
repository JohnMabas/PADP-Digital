/**
 * src/modules/farmers/farmers.validation.ts
 *
 * Joi validation schemas for the Phase 5 Farmer Registry module.
 *
 * Rules (skills.md §8):
 *  - Every incoming request is validated before it reaches a controller.
 *  - stripUnknown: true prevents mass-assignment.
 *  - Phone numbers validated against Nigerian mobile number patterns.
 *  - UUIDs validated with Joi .uuid().
 *  - Enum fields validated with .valid() against the allowed set.
 *  - Date ranges validated to prevent obviously invalid input.
 *  - Required vs optional clearly marked on every field.
 */

import Joi from 'joi';

// ---------------------------------------------------------------------------
// Reusable sub-schemas
// ---------------------------------------------------------------------------

const uuid = Joi.string().uuid({ version: 'uuidv4' });

/**
 * Nigerian phone number pattern.
 * Accepts: +234XXXXXXXXXX  |  0XXXXXXXXXX  (11 digits starting with 0)
 */
const nigerianPhone = Joi.string()
  .pattern(/^(\+234|0)[789][01]\d{8}$/)
  .messages({
    'string.pattern.base': 'Phone number must be a valid Nigerian mobile number (e.g. 08012345678 or +2348012345678)',
  });

const paginationFields = {
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(20),
};

const sortOrderValues = ['asc', 'desc'] as const;

// ---------------------------------------------------------------------------
// Farmer schemas
// ---------------------------------------------------------------------------

/**
 * POST /api/v1/farmers
 * Register a new farmer.
 */
export const createFarmerSchema = Joi.object({
  // Identity
  firstName: Joi.string().trim().min(1).max(100).required(),
  lastName: Joi.string().trim().min(1).max(100).required(),
  otherName: Joi.string().trim().max(100).optional().allow('', null),
  gender: Joi.string().valid('MALE', 'FEMALE', 'OTHER').optional().allow(null),
  dateOfBirth: Joi.date().iso().max('now').optional().allow(null),

  // Contact — all optional (farmers may have no phone or email)
  phoneNumber: nigerianPhone.optional().allow(null),
  alternativePhone: nigerianPhone.optional().allow(null),
  email: Joi.string().email().max(200).lowercase().optional().allow(null),
  address: Joi.string().trim().max(500).optional().allow(null),

  // Identity document — optional
  nationalIdNumber: Joi.string().trim().max(50).optional().allow(null),

  // Profile image URL — Cloudinary Phase 10, accept URL string for now
  profilePhotoUrl: Joi.string().uri().max(1000).optional().allow(null),
  profilePhotoId: Joi.string().max(200).optional().allow(null),

  // Geographical placement — cellId is required
  cellId: uuid.required(),
  villageId: uuid.optional().allow(null),
  // zoneId and blockId are derived from cellId on the backend; not accepted from client
  // to prevent bypass of geographical scope checks.

  // Registration
  registrationStatus: Joi.string()
    .valid('DRAFT', 'PENDING_REVIEW', 'ACTIVE')
    .default('PENDING_REVIEW'),
  registrationDate: Joi.date().iso().max('now').optional().allow(null),

  notes: Joi.string().trim().max(5000).optional().allow(null),

  // Allow caller to signal they acknowledge a possible duplicate and proceed
  acknowledgeDuplicate: Joi.boolean().default(false),
});

/**
 * PATCH /api/v1/farmers/:farmerId
 * Update a farmer's profile.
 */
export const updateFarmerSchema = Joi.object({
  firstName: Joi.string().trim().min(1).max(100).optional(),
  lastName: Joi.string().trim().min(1).max(100).optional(),
  otherName: Joi.string().trim().max(100).optional().allow('', null),
  gender: Joi.string().valid('MALE', 'FEMALE', 'OTHER').optional().allow(null),
  dateOfBirth: Joi.date().iso().max('now').optional().allow(null),
  phoneNumber: nigerianPhone.optional().allow(null),
  alternativePhone: nigerianPhone.optional().allow(null),
  email: Joi.string().email().max(200).lowercase().optional().allow(null),
  address: Joi.string().trim().max(500).optional().allow(null),
  nationalIdNumber: Joi.string().trim().max(50).optional().allow(null),
  profilePhotoUrl: Joi.string().uri().max(1000).optional().allow(null),
  profilePhotoId: Joi.string().max(200).optional().allow(null),
  cellId: uuid.optional(),
  villageId: uuid.optional().allow(null),
  notes: Joi.string().trim().max(5000).optional().allow(null),
  changeReason: Joi.string().trim().max(500).optional().allow(null),
}).min(1); // At least one field must be provided

/**
 * GET /api/v1/farmers — query parameters
 */
export const farmerQuerySchema = Joi.object({
  ...paginationFields,
  sortBy: Joi.string()
    .valid('createdAt', 'firstName', 'lastName', 'farmerCode', 'registrationDate')
    .default('createdAt'),
  sortOrder: Joi.string().valid(...sortOrderValues).default('desc'),

  // Filters
  search: Joi.string().trim().max(200).optional().allow(''),
  farmerCode: Joi.string().trim().max(30).optional().allow(''),
  phoneNumber: Joi.string().trim().max(20).optional().allow(''),
  verificationStatus: Joi.string()
    .valid('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED')
    .optional(),
  registrationStatus: Joi.string()
    .valid('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'INACTIVE', 'FLAGGED')
    .optional(),
  zoneId: uuid.optional(),
  blockId: uuid.optional(),
  cellId: uuid.optional(),
  villageId: uuid.optional(),
  groupId: uuid.optional(),
  cropId: uuid.optional(),
  isActive: Joi.boolean().optional(),
  registrationDateFrom: Joi.date().iso().optional(),
  registrationDateTo: Joi.date().iso().min(Joi.ref('registrationDateFrom')).optional(),
});

/**
 * URL params for routes with :farmerId
 */
export const farmerParamsSchema = Joi.object({
  farmerId: uuid.required(),
});

/**
 * URL params for routes with :farmerId and :farmId
 */
export const farmParamsSchema = Joi.object({
  farmerId: uuid.required(),
  farmId: uuid.required(),
});

// ---------------------------------------------------------------------------
// Farm schemas
// ---------------------------------------------------------------------------

const landSizeUnits = ['HECTARES', 'ACRES', 'PLOTS', 'OTHER'] as const;
const landOwnershipValues = ['OWNED', 'LEASED', 'COMMUNAL', 'OTHER'] as const;

/**
 * POST /api/v1/farmers/:farmerId/farms
 */
export const createFarmSchema = Joi.object({
  name: Joi.string().trim().max(200).optional().allow(null),
  cellId: uuid.optional().allow(null),
  villageId: uuid.optional().allow(null),
  landSizeHa: Joi.number().positive().max(100000).precision(4).optional().allow(null),
  landSizeUnit: Joi.string().valid(...landSizeUnits).default('HECTARES'),
  landOwnership: Joi.string().valid(...landOwnershipValues).default('OWNED'),
  gpsLatitude: Joi.number().min(-90).max(90).optional().allow(null),
  gpsLongitude: Joi.number().min(-180).max(180).optional().allow(null),
  primaryCrop: Joi.string().trim().max(200).optional().allow(null),
  farmingActivities: Joi.string().trim().max(500).optional().allow(null),
  soilType: Joi.string().trim().max(200).optional().allow(null),
  irrigated: Joi.boolean().default(false),
  description: Joi.string().trim().max(1000).optional().allow(null),
});

/**
 * PATCH /api/v1/farmers/:farmerId/farms/:farmId
 */
export const updateFarmSchema = Joi.object({
  name: Joi.string().trim().max(200).optional().allow(null),
  cellId: uuid.optional().allow(null),
  villageId: uuid.optional().allow(null),
  landSizeHa: Joi.number().positive().max(100000).precision(4).optional().allow(null),
  landSizeUnit: Joi.string().valid(...landSizeUnits).optional(),
  landOwnership: Joi.string().valid(...landOwnershipValues).optional(),
  gpsLatitude: Joi.number().min(-90).max(90).optional().allow(null),
  gpsLongitude: Joi.number().min(-180).max(180).optional().allow(null),
  primaryCrop: Joi.string().trim().max(200).optional().allow(null),
  farmingActivities: Joi.string().trim().max(500).optional().allow(null),
  soilType: Joi.string().trim().max(200).optional().allow(null),
  irrigated: Joi.boolean().optional(),
  description: Joi.string().trim().max(1000).optional().allow(null),
  isActive: Joi.boolean().optional(),
}).min(1);

// ---------------------------------------------------------------------------
// Crop and FarmCrop schemas
// ---------------------------------------------------------------------------

const cropCategories = [
  'CEREAL', 'LEGUME', 'TUBER', 'VEGETABLE', 'FRUIT',
  'CASH_CROP', 'TREE_CROP', 'SPICE', 'OTHER',
] as const;

/**
 * POST /api/v1/crops — create a crop in the catalogue (admin/manager only)
 */
export const createCropSchema = Joi.object({
  name: Joi.string().trim().min(2).max(200).required(),
  code: Joi.string().trim().min(2).max(50).uppercase().required(),
  category: Joi.string().valid(...cropCategories).required(),
  description: Joi.string().trim().max(500).optional().allow(null),
});

/**
 * PATCH /api/v1/crops/:cropId
 */
export const updateCropSchema = Joi.object({
  name: Joi.string().trim().min(2).max(200).optional(),
  category: Joi.string().valid(...cropCategories).optional(),
  description: Joi.string().trim().max(500).optional().allow(null),
  isActive: Joi.boolean().optional(),
}).min(1);

export const cropParamsSchema = Joi.object({
  cropId: uuid.required(),
});

export const cropQuerySchema = Joi.object({
  ...paginationFields,
  category: Joi.string().valid(...cropCategories).optional(),
  search: Joi.string().trim().max(200).optional().allow(''),
  isActive: Joi.boolean().default(true),
});

/**
 * POST /api/v1/farmers/:farmerId/crops
 * Associate a crop with a farm belonging to the farmer.
 */
export const addFarmCropSchema = Joi.object({
  farmId: uuid.required(),
  cropId: uuid.required(),
  cultivatedAreaHa: Joi.number().positive().max(100000).precision(4).optional().allow(null),
  areaUnit: Joi.string().valid(...landSizeUnits).default('HECTARES'),
  plantingSeason: Joi.string().trim().max(200).optional().allow(null),
  productionPeriod: Joi.string().trim().max(200).optional().allow(null),
  notes: Joi.string().trim().max(500).optional().allow(null),
});

/**
 * PATCH /api/v1/farmers/:farmerId/crops/:farmCropId
 */
export const updateFarmCropSchema = Joi.object({
  cultivatedAreaHa: Joi.number().positive().max(100000).precision(4).optional().allow(null),
  areaUnit: Joi.string().valid(...landSizeUnits).optional(),
  plantingSeason: Joi.string().trim().max(200).optional().allow(null),
  productionPeriod: Joi.string().trim().max(200).optional().allow(null),
  notes: Joi.string().trim().max(500).optional().allow(null),
}).min(1);

export const farmCropParamsSchema = Joi.object({
  farmerId: uuid.required(),
  farmCropId: uuid.required(),
});

// ---------------------------------------------------------------------------
// Farmer group membership schemas
// ---------------------------------------------------------------------------

const groupMemberRoles = ['MEMBER', 'LEADER', 'SECRETARY'] as const;

/**
 * POST /api/v1/farmers/:farmerId/groups
 */
export const addGroupMembershipSchema = Joi.object({
  groupId: uuid.required(),
  role: Joi.string().valid(...groupMemberRoles).default('MEMBER'),
  joinedAt: Joi.date().iso().max('now').optional().allow(null),
});

/**
 * DELETE /api/v1/farmers/:farmerId/groups/:groupMemberId — remove membership
 * (body: reason for leaving)
 */
export const removeGroupMembershipSchema = Joi.object({
  leftAt: Joi.date().iso().max('now').optional().allow(null),
  reason: Joi.string().trim().max(500).optional().allow(null),
});

export const groupMemberParamsSchema = Joi.object({
  farmerId: uuid.required(),
  groupMemberId: uuid.required(),
});

// ---------------------------------------------------------------------------
// Farmer verification schemas
// ---------------------------------------------------------------------------

/**
 * POST /api/v1/farmers/:farmerId/verify
 */
export const verifyFarmerSchema = Joi.object({
  decision: Joi.string().valid('VERIFIED', 'REJECTED', 'REQUIRES_CORRECTION').required(),
  notes: Joi.string().trim().max(1000).optional().allow(null),
  rejectionReason: Joi.string().trim().max(500).when('decision', {
    is: 'REJECTED',
    then: Joi.required(),
    otherwise: Joi.optional().allow(null),
  }),
  correctionNotes: Joi.string().trim().max(1000).when('decision', {
    is: 'REQUIRES_CORRECTION',
    then: Joi.required(),
    otherwise: Joi.optional().allow(null),
  }),
});

/**
 * POST /api/v1/farmers/:farmerId/request-correction
 */
export const requestCorrectionSchema = Joi.object({
  correctionNotes: Joi.string().trim().min(10).max(1000).required(),
  fieldsToCorrect: Joi.array()
    .items(Joi.string().trim().max(100))
    .min(1)
    .optional(),
});

// ---------------------------------------------------------------------------
// Duplicate check schema
// ---------------------------------------------------------------------------

/**
 * POST /api/v1/farmers/check-duplicates
 */
export const checkDuplicatesSchema = Joi.object({
  firstName: Joi.string().trim().min(1).max(100).required(),
  lastName: Joi.string().trim().min(1).max(100).required(),
  phoneNumber: nigerianPhone.optional().allow(null),
  alternativePhone: nigerianPhone.optional().allow(null),
  nationalIdNumber: Joi.string().trim().max(50).optional().allow(null),
  cellId: uuid.optional().allow(null),
  villageId: uuid.optional().allow(null),
  dateOfBirth: Joi.date().iso().max('now').optional().allow(null),
  excludeFarmerId: uuid.optional().allow(null),
});

/**
 * POST /api/v1/farmers/check-duplicates/:duplicateReviewId/resolve
 */
export const resolveDuplicateSchema = Joi.object({
  resolution: Joi.string()
    .valid('CONFIRMED_DUPLICATE', 'CONFIRMED_UNIQUE')
    .required(),
  notes: Joi.string().trim().max(1000).optional().allow(null),
});

export const duplicateReviewParamsSchema = Joi.object({
  duplicateReviewId: uuid.required(),
});
