/**
 * src/modules/analytics/analytics.validation.ts
 * Joi schemas for Phase 9 — Analytics and Reporting.
 */
import Joi from 'joi';

const uuid = Joi.string().uuid({ version: 'uuidv4' });
const isoDate = Joi.date().iso();
const pagination = { page: Joi.number().integer().min(1).default(1), pageSize: Joi.number().integer().min(1).max(500).default(50) };

const dateRange = {
  dateFrom: isoDate.optional(),
  dateTo:   isoDate.optional(),
};

const geoFilters = {
  zoneId:    uuid.optional(),
  blockId:   uuid.optional(),
  cellId:    uuid.optional(),
  villageId: uuid.optional(),
};

const LIFECYCLE_STATUSES = ['DRAFT','PENDING_APPROVAL','APPROVED','ACTIVE','PAUSED','COMPLETED','CANCELLED','ARCHIVED'] as const;
const CATEGORIES = ['FARMER_TRAINING','AGRICULTURAL_EXTENSION','CROP_PRODUCTION_DEVELOPMENT','FARMER_EDUCATION','CLIMATE_SMART_AGRICULTURE','AGRICULTURAL_DEMONSTRATION','YOUTH_AGRICULTURAL_DEVELOPMENT','WOMEN_FARMER_DEVELOPMENT','COMMUNITY_AGRICULTURAL_DEVELOPMENT','OTHER'] as const;
const EXPORT_FORMATS = ['csv','xlsx'] as const;
const REPORT_TYPES = ['farmer_registration','farmer_verification','extension_visits','enquiries','follow_ups','programme_status','beneficiaries','programme_applications'] as const;

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
export const dashboardQuerySchema = Joi.object({ ...dateRange, ...geoFilters, departmentId: uuid.optional() });

// ---------------------------------------------------------------------------
// Farmer analytics
// ---------------------------------------------------------------------------
export const farmerAnalyticsSchema = Joi.object({ ...dateRange, ...geoFilters });

// ---------------------------------------------------------------------------
// Extension analytics
// ---------------------------------------------------------------------------
export const extensionAnalyticsSchema = Joi.object({
  ...dateRange, ...geoFilters,
  officerId:      uuid.optional(),
  visitType:      Joi.string().valid('SCHEDULED','UNSCHEDULED','FOLLOW_UP').optional(),
  visitStatus:    Joi.string().valid('PLANNED','IN_PROGRESS','COMPLETED','CANCELLED','RESCHEDULED').optional(),
  enquiryCategory: Joi.string().optional(),
  enquiryStatus:  Joi.string().optional(),
});

// ---------------------------------------------------------------------------
// Programme analytics
// ---------------------------------------------------------------------------
export const programmeAnalyticsSchema = Joi.object({
  ...dateRange, ...geoFilters,
  programmeId:  uuid.optional(),
  departmentId: uuid.optional(),
  category:     Joi.string().valid(...CATEGORIES).optional(),
  status:       Joi.string().valid(...LIFECYCLE_STATUSES).optional(),
});

// ---------------------------------------------------------------------------
// Geography
// ---------------------------------------------------------------------------
export const geographyParamsSchema = Joi.object({ id: uuid.required() });

// ---------------------------------------------------------------------------
// KPI
// ---------------------------------------------------------------------------
export const kpiQuerySchema = Joi.object({ ...dateRange, zoneId: uuid.optional() });

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
export const reportQuerySchema = Joi.object({
  ...pagination, ...dateRange, ...geoFilters,
  status:       Joi.string().optional(),
  departmentId: uuid.optional(),
  officerId:    uuid.optional(),
  programmeId:  uuid.optional(),
  category:     Joi.string().optional(),
});

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------
export const exportRequestSchema = Joi.object({
  reportType: Joi.string().valid(...REPORT_TYPES).required(),
  format:     Joi.string().valid(...EXPORT_FORMATS).required(),
  filters:    Joi.object({
    dateFrom:    isoDate.optional(),
    dateTo:      isoDate.optional(),
    zoneId:      uuid.optional(),
    cellId:      uuid.optional(),
    programmeId: uuid.optional(),
    status:      Joi.string().optional(),
    officerId:   uuid.optional(),
  }).default({}),
});

export const exportParamsSchema = Joi.object({ exportId: uuid.required() });

// ---------------------------------------------------------------------------
// Report history
// ---------------------------------------------------------------------------
export const reportHistoryQuerySchema = Joi.object({ ...pagination });
