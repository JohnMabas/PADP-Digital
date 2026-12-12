/**
 * src/modules/programmes/programmes.validation.ts
 *
 * Joi validation schemas for the Phase 7 Programme module.
 */

import Joi from 'joi';

const uuid = Joi.string().uuid({ version: 'uuidv4' });

const pagination = {
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(20),
};

const LIFECYCLE_STATUSES = ['DRAFT','PENDING_APPROVAL','APPROVED','ACTIVE','PAUSED','COMPLETED','CANCELLED','ARCHIVED'] as const;
const CATEGORIES = ['FARMER_TRAINING','AGRICULTURAL_EXTENSION','CROP_PRODUCTION_DEVELOPMENT','FARMER_EDUCATION','CLIMATE_SMART_AGRICULTURE','AGRICULTURAL_DEMONSTRATION','YOUTH_AGRICULTURAL_DEVELOPMENT','WOMEN_FARMER_DEVELOPMENT','COMMUNITY_AGRICULTURAL_DEVELOPMENT','OTHER'] as const;
const APP_STATUSES = ['DRAFT','SUBMITTED','UNDER_REVIEW','REQUIRES_INFORMATION','APPROVED','REJECTED','WITHDRAWN'] as const;
const BEN_STATUSES = ['PENDING','UNDER_REVIEW','APPROVED','REJECTED','ACTIVE','COMPLETED','WITHDRAWN','SUSPENDED'] as const;
const REG_SOURCES = ['OFFICER_ASSISTED','FARMER_APPLICATION','ADMINISTRATIVE','BULK_IMPORT'] as const;
const ACTIVITY_TYPES = ['FARMER_TRAINING','AGRICULTURAL_DEMONSTRATION','WORKSHOP','COMMUNITY_MEETING','FIELD_DEMONSTRATION','EXTENSION_SESSION','OTHER'] as const;
const ACTIVITY_STATUSES = ['PLANNED','IN_PROGRESS','COMPLETED','CANCELLED'] as const;
const ATTENDANCE_STATUSES = ['PRESENT','ABSENT','EXCUSED','PENDING'] as const;
const OUTCOME_CATEGORIES = ['TRAINING_COMPLETED','DEMONSTRATION_PARTICIPATION','PRACTICE_ADOPTION','ACTIVITY_COMPLETION','SKILL_ACQUISITION','OTHER'] as const;

// ---------------------------------------------------------------------------
// Programme
// ---------------------------------------------------------------------------

export const createProgrammeSchema = Joi.object({
  name: Joi.string().trim().min(3).max(300).required(),
  code: Joi.string().trim().min(2).max(50).uppercase().required(),
  description: Joi.string().trim().max(2000).optional().allow(null),
  objectives: Joi.string().trim().max(3000).optional().allow(null),
  programmeType: Joi.string().trim().max(200).optional().allow(null),
  category: Joi.string().valid(...CATEGORIES).optional().allow(null),
  startDate: Joi.date().iso().optional().allow(null),
  endDate: Joi.date().iso().min(Joi.ref('startDate')).optional().allow(null),
  departmentId: uuid.optional().allow(null),
  managerId: uuid.optional().allow(null),
  targetBeneficiaryCount: Joi.number().integer().min(1).optional().allow(null),
  implementationNotes: Joi.string().trim().max(5000).optional().allow(null),
  monitoringRequirements: Joi.string().trim().max(2000).optional().allow(null),
  expectedOutcomes: Joi.string().trim().max(2000).optional().allow(null),
  applicationsOpen: Joi.boolean().default(false),
  applicationOpenDate: Joi.date().iso().optional().allow(null),
  applicationCloseDate: Joi.date().iso().optional().allow(null),
  notes: Joi.string().trim().max(5000).optional().allow(null),
});

export const updateProgrammeSchema = Joi.object({
  name: Joi.string().trim().min(3).max(300).optional(),
  description: Joi.string().trim().max(2000).optional().allow(null),
  objectives: Joi.string().trim().max(3000).optional().allow(null),
  programmeType: Joi.string().trim().max(200).optional().allow(null),
  category: Joi.string().valid(...CATEGORIES).optional().allow(null),
  startDate: Joi.date().iso().optional().allow(null),
  endDate: Joi.date().iso().optional().allow(null),
  departmentId: uuid.optional().allow(null),
  managerId: uuid.optional().allow(null),
  targetBeneficiaryCount: Joi.number().integer().min(1).optional().allow(null),
  implementationNotes: Joi.string().trim().max(5000).optional().allow(null),
  monitoringRequirements: Joi.string().trim().max(2000).optional().allow(null),
  expectedOutcomes: Joi.string().trim().max(2000).optional().allow(null),
  applicationsOpen: Joi.boolean().optional(),
  applicationOpenDate: Joi.date().iso().optional().allow(null),
  applicationCloseDate: Joi.date().iso().optional().allow(null),
  notes: Joi.string().trim().max(5000).optional().allow(null),
}).min(1);

export const programmeStatusSchema = Joi.object({
  status: Joi.string().valid(...LIFECYCLE_STATUSES).required(),
  notes: Joi.string().trim().max(1000).optional().allow(null),
});

// Generic status transition schema used by PATCH /status
// The specific action endpoints (approve, reject, etc.) have dedicated schemas.
export const programmeStatusTransitionSchema = Joi.object({
  status: Joi.string().valid(...LIFECYCLE_STATUSES, 'REJECT').required(),
  notes: Joi.string().trim().max(1000).optional().allow(null),
  rejectionReason: Joi.string().trim().max(1000).optional().allow(null),
});

export const reviewProgrammeSchema = Joi.object({
  decision: Joi.string().valid('APPROVED', 'REJECTED').required(),
  notes: Joi.string().trim().max(1000).optional().allow(null),
  rejectionReason: Joi.string().trim().max(1000).when('decision', {
    is: 'REJECTED',
    then: Joi.required(),
    otherwise: Joi.optional().allow(null),
  }),
});

export const programmeParamsSchema = Joi.object({ programmeId: uuid.required() });

export const programmeQuerySchema = Joi.object({
  ...pagination,
  sortBy: Joi.string().valid('createdAt','name','startDate').default('createdAt'),
  sortOrder: Joi.string().valid('asc','desc').default('desc'),
  search: Joi.string().trim().max(200).optional().allow(''),
  status: Joi.string().valid(...LIFECYCLE_STATUSES).optional(),
  category: Joi.string().valid(...CATEGORIES).optional(),
  departmentId: uuid.optional(),
  managerId: uuid.optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo: Joi.date().iso().optional(),
});

// ---------------------------------------------------------------------------
// Geographical targets
// ---------------------------------------------------------------------------

export const createGeoTargetSchema = Joi.object({
  zoneId: uuid.optional().allow(null),
  blockId: uuid.optional().allow(null),
  cellId: uuid.optional().allow(null),
  villageId: uuid.optional().allow(null),
}).or('zoneId','blockId','cellId','villageId');

export const geoTargetParamsSchema = Joi.object({
  programmeId: uuid.required(),
  targetId: uuid.required(),
});

// ---------------------------------------------------------------------------
// Eligibility criteria
// ---------------------------------------------------------------------------

export const eligibilityCriteriaSchema = Joi.object({
  requireVerifiedFarmer: Joi.boolean().default(false),
  minFarmSizeHa: Joi.number().positive().max(100000).precision(4).optional().allow(null),
  maxFarmSizeHa: Joi.number().positive().max(100000).precision(4).optional().allow(null),
  requiredZoneIds: Joi.array().items(uuid).optional().allow(null),
  requiredCellIds: Joi.array().items(uuid).optional().allow(null),
  requiredCropCodes: Joi.array().items(Joi.string().max(50)).optional().allow(null),
  requiredGroupIds: Joi.array().items(uuid).optional().allow(null),
  additionalRequirements: Joi.string().trim().max(2000).optional().allow(null),
});

export const evaluateEligibilityParamsSchema = Joi.object({
  programmeId: uuid.required(),
  farmerId: uuid.required(),
});

// ---------------------------------------------------------------------------
// Applications
// ---------------------------------------------------------------------------

export const createApplicationSchema = Joi.object({
  farmerId: uuid.required(),
  responses: Joi.object().optional().allow(null),
  notes: Joi.string().trim().max(2000).optional().allow(null),
});

export const reviewApplicationSchema = Joi.object({
  decision: Joi.string().valid('APPROVED','REJECTED','REQUIRES_INFORMATION').required(),
  decisionReason: Joi.string().trim().max(1000).when('decision', {
    is: Joi.valid('REJECTED','REQUIRES_INFORMATION'),
    then: Joi.required(),
    otherwise: Joi.optional().allow(null),
  }),
});

export const applicationParamsSchema = Joi.object({ applicationId: uuid.required() });

export const applicationQuerySchema = Joi.object({
  ...pagination,
  status: Joi.string().valid(...APP_STATUSES).optional(),
  farmerId: uuid.optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo: Joi.date().iso().optional(),
});

// ---------------------------------------------------------------------------
// Beneficiaries
// ---------------------------------------------------------------------------

export const createBeneficiarySchema = Joi.object({
  farmerId: uuid.required(),
  applicationId: uuid.optional().allow(null),
  registrationSource: Joi.string().valid(...REG_SOURCES).default('OFFICER_ASSISTED'),
  notes: Joi.string().trim().max(2000).optional().allow(null),
});

export const updateBeneficiarySchema = Joi.object({
  lifecycleStatus: Joi.string().valid(...BEN_STATUSES).optional(),
  notes: Joi.string().trim().max(2000).optional().allow(null),
}).min(1);

export const verifyBeneficiarySchema = Joi.object({
  decision: Joi.string().valid('VERIFIED','REJECTED','REQUIRES_CORRECTION').required(),
  notes: Joi.string().trim().max(1000).optional().allow(null),
  rejectionReason: Joi.string().trim().max(500).when('decision', {
    is: 'REJECTED',
    then: Joi.required(),
    otherwise: Joi.optional().allow(null),
  }),
});

export const beneficiaryParamsSchema = Joi.object({ beneficiaryId: uuid.required() });

export const beneficiaryQuerySchema = Joi.object({
  ...pagination,
  lifecycleStatus: Joi.string().valid(...BEN_STATUSES).optional(),
  verificationStatus: Joi.string().valid('PENDING','VERIFIED','REJECTED','REQUIRES_CORRECTION').optional(),
  farmerId: uuid.optional(),
  registrationSource: Joi.string().valid(...REG_SOURCES).optional(),
});

// ---------------------------------------------------------------------------
// Activities
// ---------------------------------------------------------------------------

export const createActivitySchema = Joi.object({
  title: Joi.string().trim().min(3).max(300).required(),
  description: Joi.string().trim().max(2000).optional().allow(null),
  activityType: Joi.string().valid(...ACTIVITY_TYPES).default('OTHER'),
  scheduledDate: Joi.date().iso().required(),
  actualDate: Joi.date().iso().optional().allow(null),
  location: Joi.string().trim().max(500).optional().allow(null),
  officerId: uuid.optional().allow(null),
  notes: Joi.string().trim().max(2000).optional().allow(null),
});

export const updateActivitySchema = Joi.object({
  title: Joi.string().trim().min(3).max(300).optional(),
  description: Joi.string().trim().max(2000).optional().allow(null),
  activityType: Joi.string().valid(...ACTIVITY_TYPES).optional(),
  scheduledDate: Joi.date().iso().optional(),
  actualDate: Joi.date().iso().optional().allow(null),
  location: Joi.string().trim().max(500).optional().allow(null),
  notes: Joi.string().trim().max(2000).optional().allow(null),
  outcomes: Joi.string().trim().max(2000).optional().allow(null),
}).min(1);

export const activityStatusSchema = Joi.object({
  status: Joi.string().valid(...ACTIVITY_STATUSES).required(),
  actualDate: Joi.date().iso().optional().allow(null),
  outcomes: Joi.string().trim().max(2000).optional().allow(null),
});

export const activityParamsSchema = Joi.object({ activityId: uuid.required() });

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

export const recordAttendanceSchema = Joi.object({
  beneficiaryId: uuid.required(),
  status: Joi.string().valid(...ATTENDANCE_STATUSES).default('PRESENT'),
  attendanceDate: Joi.date().iso().optional().allow(null),
  notes: Joi.string().trim().max(500).optional().allow(null),
});

export const updateAttendanceSchema = Joi.object({
  status: Joi.string().valid(...ATTENDANCE_STATUSES).optional(),
  notes: Joi.string().trim().max(500).optional().allow(null),
}).min(1);

export const attendanceParamsSchema = Joi.object({ attendanceId: uuid.required() });

// ---------------------------------------------------------------------------
// Outcomes
// ---------------------------------------------------------------------------

export const createOutcomeSchema = Joi.object({
  activityId: uuid.optional().allow(null),
  category: Joi.string().valid(...OUTCOME_CATEGORIES).default('OTHER'),
  description: Joi.string().trim().min(10).max(2000).required(),
  outcomeDate: Joi.date().iso().required(),
  evidenceRef: Joi.string().trim().max(500).optional().allow(null),
});

export const updateOutcomeSchema = Joi.object({
  category: Joi.string().valid(...OUTCOME_CATEGORIES).optional(),
  description: Joi.string().trim().min(10).max(2000).optional(),
  outcomeDate: Joi.date().iso().optional(),
  isVerified: Joi.boolean().optional(),
  evidenceRef: Joi.string().trim().max(500).optional().allow(null),
}).min(1);

export const outcomeParamsSchema = Joi.object({ outcomeId: uuid.required() });

// ---------------------------------------------------------------------------
// Dashboard and reports
// ---------------------------------------------------------------------------

export const dashboardQuerySchema = Joi.object({
  departmentId: uuid.optional(),
  programmeId: uuid.optional(),
  category: Joi.string().valid(...CATEGORIES).optional(),
  status: Joi.string().valid(...LIFECYCLE_STATUSES).optional(),
  zoneId: uuid.optional(),
  blockId: uuid.optional(),
  cellId: uuid.optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo: Joi.date().iso().optional(),
});

export const reportQuerySchema = Joi.object({
  ...pagination,
  programmeId: uuid.optional(),
  status: Joi.string().optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo: Joi.date().iso().optional(),
  zoneId: uuid.optional(),
  cellId: uuid.optional(),
});
