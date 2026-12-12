/**
 * src/modules/extension/extension.validation.ts
 *
 * Joi validation schemas for the Phase 6 Extension module.
 *
 * Covers: Visits, Field Observations, Recommendations, Enquiries,
 *         Advisories, Follow-Ups, and dashboard queries.
 *
 * Rules (skills.md §8):
 *  - stripUnknown: true prevents mass-assignment (enforced by validate middleware).
 *  - abortEarly: false collects all errors (enforced by validate middleware).
 *  - UUIDs validated with .uuid({ version: 'uuidv4' }).
 *  - Enum fields validated with .valid() against the full Prisma enum values.
 *  - Conditional requirements (e.g. RESCHEDULED → originalVisitDate) use .when().
 *  - All query params use sensible defaults; pagination mirrors farmers module.
 */

import Joi from 'joi';

// ---------------------------------------------------------------------------
// Reusable primitives
// ---------------------------------------------------------------------------

const uuid = Joi.string().uuid({ version: 'uuidv4' });

const paginationFields = {
  page:     Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(20),
};

const sortOrderValues = ['asc', 'desc'] as const;

// ---------------------------------------------------------------------------
// Enum value sets (mirror Prisma schema exactly)
// ---------------------------------------------------------------------------

const VISIT_TYPE_VALUES         = ['SCHEDULED', 'UNSCHEDULED', 'FOLLOW_UP'] as const;
const VISIT_STATUS_VALUES       = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'RESCHEDULED'] as const;
const OBS_CATEGORY_VALUES       = ['PEST_PROBLEM', 'CROP_DISEASE', 'SOIL_CONDITION', 'WATER_IRRIGATION', 'WEED_MANAGEMENT', 'CROP_GROWTH', 'WEATHER_CHALLENGE', 'FARM_MANAGEMENT', 'OTHER'] as const;
const OBS_SEVERITY_VALUES       = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'] as const;
const REC_STATUS_VALUES         = ['PROVIDED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'NOT_IMPLEMENTED', 'NEEDS_REVIEW'] as const;
const REC_CATEGORY_VALUES       = ['CROP_PRODUCTION', 'PEST_MANAGEMENT', 'DISEASE_CONTROL', 'SOIL_MANAGEMENT', 'IRRIGATION', 'FARM_MANAGEMENT', 'HARVEST_POST_HARVEST', 'OTHER'] as const;
const ENQ_PRIORITY_VALUES       = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
const ENQ_STATUS_VALUES         = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESPONDED', 'RESOLVED', 'CLOSED'] as const;
const ENQ_CATEGORY_VALUES       = ['CROP_PRODUCTION', 'PEST_MANAGEMENT', 'PLANT_DISEASE', 'SOIL_MANAGEMENT', 'IRRIGATION', 'LIVESTOCK', 'FARM_MANAGEMENT', 'WEATHER_CHALLENGES', 'OTHER'] as const;
const ADV_LIFECYCLE_VALUES      = ['DRAFT', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'REJECTED', 'ARCHIVED'] as const;
const ADV_CATEGORY_VALUES       = ['CROP_PRODUCTION', 'PEST_DISEASE_PREVENTION', 'SOIL_MANAGEMENT', 'IRRIGATION_WATER', 'WEATHER_GUIDANCE', 'FARM_MANAGEMENT', 'HARVEST_POST_HARVEST', 'OTHER'] as const;
const EXT_FOLLOW_UP_STATUS_VALUES = ['PENDING', 'SCHEDULED', 'COMPLETED', 'OVERDUE', 'CANCELLED', 'RESCHEDULED'] as const;

// ===========================================================================
// SECTION 1 — EXTENSION VISITS
// ===========================================================================

/**
 * POST /api/v1/extension/visits
 * Record a new field visit.
 */
export const createVisitSchema = Joi.object({
  visitType:            Joi.string().valid(...VISIT_TYPE_VALUES).default('SCHEDULED'),
  visitStatus:          Joi.string().valid(...VISIT_STATUS_VALUES).default('PLANNED'),
  farmerId:             uuid.required(),
  farmId:               uuid.optional().allow(null),
  officerId:            uuid.optional().allow(null),
  visitDate:            Joi.date().iso().required(),
  purposeNotes:         Joi.string().trim().max(1000).optional().allow(null),
  activitiesDiscussed:  Joi.string().trim().optional().allow(null),
  farmerChallenges:     Joi.string().trim().optional().allow(null),
  cropsObserved:        Joi.string().trim().optional().allow(null),
  farmCondition:        Joi.string().trim().optional().allow(null),
  problemsIdentified:   Joi.string().trim().optional().allow(null),
  remarks:              Joi.string().trim().optional().allow(null),
  weatherConditions:    Joi.string().trim().optional().allow(null),
  gpsLatitude:          Joi.number().min(-90).max(90).optional().allow(null),
  gpsLongitude:         Joi.number().min(-180).max(180).optional().allow(null),
});

/**
 * PATCH /api/v1/extension/visits/:visitId
 * Update a visit record. At least one field must be supplied.
 */
export const updateVisitSchema = Joi.object({
  visitType:            Joi.string().valid(...VISIT_TYPE_VALUES).optional(),
  visitStatus:          Joi.string().valid(...VISIT_STATUS_VALUES).optional(),
  farmerId:             uuid.optional(),
  farmId:               uuid.optional().allow(null),
  officerId:            uuid.optional().allow(null),
  visitDate:            Joi.date().iso().optional(),
  purposeNotes:         Joi.string().trim().max(1000).optional().allow(null),
  activitiesDiscussed:  Joi.string().trim().optional().allow(null),
  farmerChallenges:     Joi.string().trim().optional().allow(null),
  cropsObserved:        Joi.string().trim().optional().allow(null),
  farmCondition:        Joi.string().trim().optional().allow(null),
  problemsIdentified:   Joi.string().trim().optional().allow(null),
  remarks:              Joi.string().trim().optional().allow(null),
  weatherConditions:    Joi.string().trim().optional().allow(null),
  gpsLatitude:          Joi.number().min(-90).max(90).optional().allow(null),
  gpsLongitude:         Joi.number().min(-180).max(180).optional().allow(null),
}).min(1);

/**
 * PATCH /api/v1/extension/visits/:visitId/status
 * Transition a visit to a new lifecycle status.
 * originalVisitDate is required when transitioning to RESCHEDULED.
 */
export const visitStatusSchema = Joi.object({
  status:            Joi.string().valid(...VISIT_STATUS_VALUES).required(),
  notes:             Joi.string().trim().optional().allow(null),
  originalVisitDate: Joi.date().iso().when('status', {
    is:        'RESCHEDULED',
    then:      Joi.required(),
    otherwise: Joi.optional().allow(null),
  }),
});

/**
 * URL params for routes with :visitId.
 */
export const visitParamsSchema = Joi.object({
  visitId: uuid.required(),
});

/**
 * GET /api/v1/extension/visits — query parameters.
 */
export const visitQuerySchema = Joi.object({
  ...paginationFields,
  sortBy:      Joi.string().valid('visitDate', 'createdAt', 'visitStatus', 'visitType').default('visitDate'),
  sortOrder:   Joi.string().valid(...sortOrderValues).default('desc'),
  farmerId:    uuid.optional(),
  officerId:   uuid.optional(),
  visitStatus: Joi.string().valid(...VISIT_STATUS_VALUES).optional(),
  visitType:   Joi.string().valid(...VISIT_TYPE_VALUES).optional(),
  zoneId:      uuid.optional(),
  blockId:     uuid.optional(),
  cellId:      uuid.optional(),
  dateFrom:    Joi.date().iso().optional(),
  dateTo:      Joi.date().iso().min(Joi.ref('dateFrom')).optional(),
  search:      Joi.string().trim().max(200).optional().allow(''),
});

// ===========================================================================
// SECTION 2 — FIELD OBSERVATIONS
// ===========================================================================

/**
 * POST /api/v1/extension/visits/:visitId/observations
 * Record a structured field observation during a visit.
 */
export const createObservationSchema = Joi.object({
  category:    Joi.string().valid(...OBS_CATEGORY_VALUES).required(),
  description: Joi.string().trim().max(2000).required(),
  cropInvolved: Joi.string().trim().max(200).optional().allow(null),
  severity:    Joi.string().valid(...OBS_SEVERITY_VALUES).optional().allow(null),
  observedAt:  Joi.date().iso().optional().allow(null),
  imageUrl:    Joi.string().uri().optional().allow(null),
  farmId:      uuid.optional().allow(null),
});

/**
 * PATCH /api/v1/extension/visits/:visitId/observations/:observationId
 * Update a field observation. At least one field must be supplied.
 */
export const updateObservationSchema = Joi.object({
  category:    Joi.string().valid(...OBS_CATEGORY_VALUES).optional(),
  description: Joi.string().trim().max(2000).optional(),
  cropInvolved: Joi.string().trim().max(200).optional().allow(null),
  severity:    Joi.string().valid(...OBS_SEVERITY_VALUES).optional().allow(null),
  observedAt:  Joi.date().iso().optional().allow(null),
  imageUrl:    Joi.string().uri().optional().allow(null),
  farmId:      uuid.optional().allow(null),
}).min(1);

/**
 * URL params for routes with :visitId and :observationId.
 */
export const observationParamsSchema = Joi.object({
  visitId:       uuid.required(),
  observationId: uuid.required(),
});

/**
 * GET /api/v1/extension/observations — query parameters.
 */
export const observationQuerySchema = Joi.object({
  ...paginationFields,
  category:  Joi.string().valid(...OBS_CATEGORY_VALUES).optional(),
  severity:  Joi.string().valid(...OBS_SEVERITY_VALUES).optional(),
  visitId:   uuid.optional(),
  farmerId:  uuid.optional(),
  dateFrom:  Joi.date().iso().optional(),
  dateTo:    Joi.date().iso().min(Joi.ref('dateFrom')).optional(),
});

// ===========================================================================
// SECTION 3 — EXTENSION RECOMMENDATIONS
// ===========================================================================

/**
 * POST /api/v1/extension/recommendations
 * Record an agricultural recommendation.
 * farmerId is required; at least one of visitId/observationId/enquiryId is
 * typically provided to link the recommendation to its source.
 */
export const createRecommendationSchema = Joi.object({
  visitId:            uuid.optional().allow(null),
  observationId:      uuid.optional().allow(null),
  enquiryId:          uuid.optional().allow(null),
  farmerId:           uuid.required(),
  category:           Joi.string().valid(...REC_CATEGORY_VALUES).required(),
  title:              Joi.string().trim().max(300).required(),
  recommendation:     Joi.string().trim().max(3000).required(),
  status:             Joi.string().valid(...REC_STATUS_VALUES).default('PROVIDED'),
  expectedActionDate: Joi.date().iso().optional().allow(null),
});

/**
 * PATCH /api/v1/extension/recommendations/:recommendationId
 * Update a recommendation. At least one field must be supplied.
 */
export const updateRecommendationSchema = Joi.object({
  visitId:            uuid.optional().allow(null),
  observationId:      uuid.optional().allow(null),
  enquiryId:          uuid.optional().allow(null),
  farmerId:           uuid.optional(),
  category:           Joi.string().valid(...REC_CATEGORY_VALUES).optional(),
  title:              Joi.string().trim().max(300).optional(),
  recommendation:     Joi.string().trim().max(3000).optional(),
  status:             Joi.string().valid(...REC_STATUS_VALUES).optional(),
  expectedActionDate: Joi.date().iso().optional().allow(null),
}).min(1);

/**
 * URL params for routes with :recommendationId.
 */
export const recommendationParamsSchema = Joi.object({
  recommendationId: uuid.required(),
});

/**
 * GET /api/v1/extension/recommendations — query parameters.
 */
export const recommendationQuerySchema = Joi.object({
  ...paginationFields,
  status:    Joi.string().valid(...REC_STATUS_VALUES).optional(),
  category:  Joi.string().valid(...REC_CATEGORY_VALUES).optional(),
  farmerId:  uuid.optional(),
  officerId: uuid.optional(),
});

// ===========================================================================
// SECTION 4 — FARMER ENQUIRIES
// ===========================================================================

/**
 * POST /api/v1/extension/enquiries
 * Submit a formal agricultural enquiry on behalf of a farmer.
 */
export const createEnquirySchema = Joi.object({
  farmerId:     uuid.required(),
  farmId:       uuid.optional().allow(null),
  subject:      Joi.string().trim().max(300).required(),
  description:  Joi.string().trim().max(3000).required(),
  category:     Joi.string().valid(...ENQ_CATEGORY_VALUES).required(),
  priority:     Joi.string().valid(...ENQ_PRIORITY_VALUES).default('NORMAL'),
  assignedToId: uuid.optional().allow(null),
});

/**
 * PATCH /api/v1/extension/enquiries/:enquiryId
 * Update enquiry details. At least one field must be supplied.
 */
export const updateEnquirySchema = Joi.object({
  subject:     Joi.string().trim().max(300).optional(),
  description: Joi.string().trim().max(3000).optional(),
  category:    Joi.string().valid(...ENQ_CATEGORY_VALUES).optional(),
  priority:    Joi.string().valid(...ENQ_PRIORITY_VALUES).optional(),
}).min(1);

/**
 * POST /api/v1/extension/enquiries/:enquiryId/assign
 * Assign an enquiry to an officer.
 */
export const assignEnquirySchema = Joi.object({
  assignedToId: uuid.required(),
  notes:        Joi.string().trim().max(500).optional().allow(null),
});

/**
 * POST /api/v1/extension/enquiries/:enquiryId/respond
 * Record an officer's response to an enquiry.
 */
export const respondEnquirySchema = Joi.object({
  responseText:    Joi.string().trim().min(10).max(5000).required(),
  resolutionNotes: Joi.string().trim().optional().allow(null),
});

/**
 * POST /api/v1/extension/enquiries/:enquiryId/resolve
 * Mark an enquiry as resolved.
 */
export const resolveEnquirySchema = Joi.object({
  resolutionNotes: Joi.string().trim().min(10).max(2000).required(),
});

/**
 * URL params for routes with :enquiryId.
 */
export const enquiryParamsSchema = Joi.object({
  enquiryId: uuid.required(),
});

/**
 * GET /api/v1/extension/enquiries — query parameters.
 */
export const enquiryQuerySchema = Joi.object({
  ...paginationFields,
  status:       Joi.string().valid(...ENQ_STATUS_VALUES).optional(),
  priority:     Joi.string().valid(...ENQ_PRIORITY_VALUES).optional(),
  category:     Joi.string().valid(...ENQ_CATEGORY_VALUES).optional(),
  farmerId:     uuid.optional(),
  assignedToId: uuid.optional(),
  dateFrom:     Joi.date().iso().optional(),
  dateTo:       Joi.date().iso().min(Joi.ref('dateFrom')).optional(),
  search:       Joi.string().trim().max(200).optional().allow(''),
});

// ===========================================================================
// SECTION 5 — EXTENSION ADVISORIES
// ===========================================================================

/**
 * POST /api/v1/extension/advisories
 * Draft a new agricultural advisory notice.
 */
export const createAdvisorySchema = Joi.object({
  title:          Joi.string().trim().max(300).required(),
  content:        Joi.string().trim().max(10000).required(),
  category:       Joi.string().valid(...ADV_CATEGORY_VALUES).optional().allow(null),
  language:       Joi.string().trim().max(10).default('en'),
  topic:          Joi.string().trim().max(200).optional().allow(null),
  targetCrop:     Joi.string().trim().max(200).optional().allow(null),
  targetZones:    Joi.array().items(uuid).optional().allow(null),
  targetAudience: Joi.string().trim().max(500).optional().allow(null),
  mediaUrl:       Joi.string().uri().optional().allow(null),
  expiresAt:      Joi.date().iso().optional().allow(null),
});

/**
 * PATCH /api/v1/extension/advisories/:advisoryId
 * Update advisory content. At least one field must be supplied.
 */
export const updateAdvisorySchema = Joi.object({
  title:          Joi.string().trim().max(300).optional(),
  content:        Joi.string().trim().max(10000).optional(),
  category:       Joi.string().valid(...ADV_CATEGORY_VALUES).optional(),
  language:       Joi.string().trim().max(10).optional(),
  topic:          Joi.string().trim().max(200).optional().allow(null),
  targetCrop:     Joi.string().trim().max(200).optional().allow(null),
  targetZones:    Joi.array().items(uuid).optional().allow(null),
  targetAudience: Joi.string().trim().max(500).optional().allow(null),
  mediaUrl:       Joi.string().uri().optional().allow(null),
  expiresAt:      Joi.date().iso().optional().allow(null),
}).min(1);

/**
 * POST /api/v1/extension/advisories/:advisoryId/review
 * Approve or reject a pending advisory.
 * rejectionReason is required when decision is REJECTED.
 */
export const reviewAdvisorySchema = Joi.object({
  decision:        Joi.string().valid('APPROVED', 'REJECTED').required(),
  rejectionReason: Joi.string().trim().when('decision', {
    is:        'REJECTED',
    then:      Joi.required(),
    otherwise: Joi.optional().allow(null),
  }),
  notes: Joi.string().trim().optional().allow(null),
});

/**
 * POST /api/v1/extension/advisories/:advisoryId/publish
 * Publish an approved advisory, optionally scheduling its publish date.
 */
export const publishAdvisorySchema = Joi.object({
  publishedAt: Joi.date().iso().optional().allow(null),
});

/**
 * URL params for routes with :advisoryId.
 */
export const advisoryParamsSchema = Joi.object({
  advisoryId: uuid.required(),
});

/**
 * GET /api/v1/extension/advisories — query parameters.
 */
export const advisoryQuerySchema = Joi.object({
  ...paginationFields,
  status:         Joi.string().valid(...ADV_LIFECYCLE_VALUES).optional(),
  category:       Joi.string().valid(...ADV_CATEGORY_VALUES).optional(),
  language:       Joi.string().trim().max(10).optional().allow(''),
  search:         Joi.string().trim().max(200).optional().allow(''),
  includeExpired: Joi.boolean().default(false),
});

// ===========================================================================
// SECTION 6 — EXTENSION FOLLOW-UPS
// ===========================================================================

/**
 * POST /api/v1/extension/follow-ups
 * Schedule a follow-up action linked to a visit, observation,
 * recommendation, or enquiry.
 */
export const createFollowUpSchema = Joi.object({
  farmerId:         uuid.required(),
  visitId:          uuid.optional().allow(null),
  observationId:    uuid.optional().allow(null),
  recommendationId: uuid.optional().allow(null),
  enquiryId:        uuid.optional().allow(null),
  officerId:        uuid.optional().allow(null),
  scheduledDate:    Joi.date().iso().required(),
  purpose:          Joi.string().trim().max(1000).optional().allow(null),
  notes:            Joi.string().trim().max(2000).optional().allow(null),
});

/**
 * PATCH /api/v1/extension/follow-ups/:followUpId
 * Update a follow-up record. At least one field must be supplied.
 */
export const updateFollowUpSchema = Joi.object({
  farmerId:         uuid.optional(),
  visitId:          uuid.optional().allow(null),
  observationId:    uuid.optional().allow(null),
  recommendationId: uuid.optional().allow(null),
  enquiryId:        uuid.optional().allow(null),
  officerId:        uuid.optional().allow(null),
  scheduledDate:    Joi.date().iso().optional(),
  purpose:          Joi.string().trim().max(1000).optional().allow(null),
  notes:            Joi.string().trim().max(2000).optional().allow(null),
  status:           Joi.string().valid(...EXT_FOLLOW_UP_STATUS_VALUES).optional(),
  outcome:          Joi.string().trim().max(2000).optional().allow(null),
}).min(1);

/**
 * POST /api/v1/extension/follow-ups/:followUpId/complete
 * Mark a follow-up as completed with an outcome summary.
 */
export const completeFollowUpSchema = Joi.object({
  outcome:     Joi.string().trim().min(10).max(2000).required(),
  completedAt: Joi.date().iso().optional().allow(null),
});

/**
 * POST /api/v1/extension/follow-ups/:followUpId/reschedule
 * Reschedule a follow-up to a new date.
 */
export const rescheduleFollowUpSchema = Joi.object({
  newScheduledDate: Joi.date().iso().required(),
  notes:            Joi.string().trim().optional().allow(null),
});

/**
 * URL params for routes with :followUpId.
 */
export const followUpParamsSchema = Joi.object({
  followUpId: uuid.required(),
});

/**
 * GET /api/v1/extension/follow-ups — query parameters.
 */
export const followUpQuerySchema = Joi.object({
  ...paginationFields,
  status:             Joi.string().valid(...EXT_FOLLOW_UP_STATUS_VALUES).optional(),
  farmerId:           uuid.optional(),
  officerId:          uuid.optional(),
  scheduledDateFrom:  Joi.date().iso().optional(),
  scheduledDateTo:    Joi.date().iso().min(Joi.ref('scheduledDateFrom')).optional(),
  overdueOnly:        Joi.boolean().optional(),
});

// ===========================================================================
// SECTION 7 — DASHBOARD
// ===========================================================================

/**
 * GET /api/v1/extension/dashboard — query parameters.
 * All filters are optional; omitting all returns platform-wide totals.
 */
export const dashboardQuerySchema = Joi.object({
  zoneId:    uuid.optional(),
  blockId:   uuid.optional(),
  cellId:    uuid.optional(),
  officerId: uuid.optional(),
  dateFrom:  Joi.date().iso().optional(),
  dateTo:    Joi.date().iso().min(Joi.ref('dateFrom')).optional(),
});
