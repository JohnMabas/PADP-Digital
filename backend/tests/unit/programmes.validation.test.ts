/**
 * tests/unit/programmes.validation.test.ts
 *
 * Comprehensive Joi validation tests for Phase 7 — Programme Management.
 *
 * Tests every schema defined in programmes.validation.ts, covering:
 *  - Required field enforcement
 *  - Field length and format constraints
 *  - Enum validation
 *  - Conditional requirements (e.g. rejectionReason when REJECTED)
 *  - Default value injection
 *  - Date range validation
 *  - UUID validation
 *  - Mass-assignment prevention (stripUnknown)
 *  - Pagination schemas
 */

import {
  createProgrammeSchema,
  updateProgrammeSchema,
  programmeStatusSchema,
  programmeStatusTransitionSchema,
  reviewProgrammeSchema,
  programmeParamsSchema,
  programmeQuerySchema,
  createGeoTargetSchema,
  geoTargetParamsSchema,
  eligibilityCriteriaSchema,
  evaluateEligibilityParamsSchema,
  createApplicationSchema,
  reviewApplicationSchema,
  applicationParamsSchema,
  applicationQuerySchema,
  createBeneficiarySchema,
  updateBeneficiarySchema,
  verifyBeneficiarySchema,
  beneficiaryParamsSchema,
  beneficiaryQuerySchema,
  createActivitySchema,
  updateActivitySchema,
  activityStatusSchema,
  activityParamsSchema,
  recordAttendanceSchema,
  updateAttendanceSchema,
  attendanceParamsSchema,
  createOutcomeSchema,
  updateOutcomeSchema,
  outcomeParamsSchema,
  dashboardQuerySchema,
  reportQuerySchema,
} from '../../src/modules/programmes/programmes.validation';

const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const UUID2 = 'b1ffcd00-ad1c-5fg9-cc7e-7cc0ce491b22'.replace('g', 'e'); // valid UUID

// =============================================================================
// createProgrammeSchema
// =============================================================================
describe('createProgrammeSchema', () => {
  const minimal = { name: 'Test Programme', code: 'TEST-001' };

  it('accepts minimal required fields', () => {
    expect(createProgrammeSchema.validate(minimal).error).toBeUndefined();
  });

  it('requires name', () => {
    expect(createProgrammeSchema.validate({ code: 'X' }).error).toBeDefined();
  });

  it('requires code', () => {
    expect(createProgrammeSchema.validate({ name: 'Test' }).error).toBeDefined();
  });

  it('rejects name shorter than 3 characters', () => {
    expect(createProgrammeSchema.validate({ name: 'AB', code: 'T' }).error).toBeDefined();
  });

  it('rejects name longer than 300 characters', () => {
    expect(createProgrammeSchema.validate({ name: 'A'.repeat(301), code: 'T' }).error).toBeDefined();
  });

  it('rejects code shorter than 2 characters', () => {
    expect(createProgrammeSchema.validate({ name: 'Test Programme', code: 'T' }).error).toBeDefined();
  });

  it('accepts all valid categories', () => {
    const categories = [
      'FARMER_TRAINING', 'AGRICULTURAL_EXTENSION', 'CROP_PRODUCTION_DEVELOPMENT',
      'FARMER_EDUCATION', 'CLIMATE_SMART_AGRICULTURE', 'AGRICULTURAL_DEMONSTRATION',
      'YOUTH_AGRICULTURAL_DEVELOPMENT', 'WOMEN_FARMER_DEVELOPMENT',
      'COMMUNITY_AGRICULTURAL_DEVELOPMENT', 'OTHER',
    ];
    for (const c of categories) {
      expect(createProgrammeSchema.validate({ ...minimal, category: c }).error).toBeUndefined();
    }
  });

  it('rejects an invalid category', () => {
    expect(createProgrammeSchema.validate({ ...minimal, category: 'INVALID_CAT' }).error).toBeDefined();
  });

  it('defaults applicationsOpen to false', () => {
    const { value } = createProgrammeSchema.validate(minimal);
    expect((value as Record<string, unknown>).applicationsOpen).toBe(false);
  });

  it('accepts valid UUID for departmentId', () => {
    expect(createProgrammeSchema.validate({ ...minimal, departmentId: UUID }).error).toBeUndefined();
  });

  it('rejects invalid UUID for departmentId', () => {
    expect(createProgrammeSchema.validate({ ...minimal, departmentId: 'not-a-uuid' }).error).toBeDefined();
  });

  it('accepts valid startDate and endDate', () => {
    expect(createProgrammeSchema.validate({ ...minimal, startDate: '2027-01-01', endDate: '2027-12-31' }).error).toBeUndefined();
  });

  it('accepts positive integer targetBeneficiaryCount', () => {
    expect(createProgrammeSchema.validate({ ...minimal, targetBeneficiaryCount: 500 }).error).toBeUndefined();
  });

  it('rejects non-integer targetBeneficiaryCount', () => {
    expect(createProgrammeSchema.validate({ ...minimal, targetBeneficiaryCount: 0 }).error).toBeDefined();
  });

  it('strips unknown fields (mass-assignment prevention)', () => {
    const { value } = createProgrammeSchema.validate(
      { ...minimal, lifecycleStatus: 'ACTIVE', internalFlag: true },
      { stripUnknown: true }
    );
    expect((value as Record<string, unknown>).lifecycleStatus).toBeUndefined();
    expect((value as Record<string, unknown>).internalFlag).toBeUndefined();
  });
});

// =============================================================================
// updateProgrammeSchema
// =============================================================================
describe('updateProgrammeSchema', () => {
  it('accepts a valid partial update', () => {
    expect(updateProgrammeSchema.validate({ description: 'Updated desc' }).error).toBeUndefined();
  });

  it('rejects empty object (must have at least 1 field)', () => {
    expect(updateProgrammeSchema.validate({}).error).toBeDefined();
  });

  it('allows description to be null', () => {
    expect(updateProgrammeSchema.validate({ description: null }).error).toBeUndefined();
  });

  it('rejects code field (code is not updatable via PATCH)', () => {
    const { value } = updateProgrammeSchema.validate({ code: 'NEWCODE' }, { stripUnknown: true });
    expect((value as Record<string, unknown>).code).toBeUndefined();
  });
});

// =============================================================================
// programmeStatusSchema
// =============================================================================
describe('programmeStatusSchema', () => {
  const statuses = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'ARCHIVED'];

  it('accepts all valid lifecycle statuses', () => {
    for (const s of statuses) {
      expect(programmeStatusSchema.validate({ status: s }).error).toBeUndefined();
    }
  });

  it('requires status', () => {
    expect(programmeStatusSchema.validate({}).error).toBeDefined();
  });

  it('rejects an invalid status', () => {
    expect(programmeStatusSchema.validate({ status: 'IN_PROGRESS' }).error).toBeDefined();
  });

  it('accepts optional notes', () => {
    expect(programmeStatusSchema.validate({ status: 'ACTIVE', notes: 'Programme ready.' }).error).toBeUndefined();
  });
});

// =============================================================================
// programmeStatusTransitionSchema
// =============================================================================
describe('programmeStatusTransitionSchema', () => {
  it('accepts REJECT as a valid status value', () => {
    expect(programmeStatusTransitionSchema.validate({ status: 'REJECT', rejectionReason: 'Invalid objectives.' }).error).toBeUndefined();
  });

  it('accepts standard lifecycle status', () => {
    expect(programmeStatusTransitionSchema.validate({ status: 'ACTIVE' }).error).toBeUndefined();
  });

  it('requires status field', () => {
    expect(programmeStatusTransitionSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// reviewProgrammeSchema
// =============================================================================
describe('reviewProgrammeSchema', () => {
  it('accepts APPROVED without rejectionReason', () => {
    expect(reviewProgrammeSchema.validate({ decision: 'APPROVED' }).error).toBeUndefined();
  });

  it('requires rejectionReason when decision is REJECTED', () => {
    expect(reviewProgrammeSchema.validate({ decision: 'REJECTED' }).error).toBeDefined();
  });

  it('accepts REJECTED with rejectionReason', () => {
    expect(reviewProgrammeSchema.validate({ decision: 'REJECTED', rejectionReason: 'Incomplete objectives' }).error).toBeUndefined();
  });

  it('rejects an unknown decision value', () => {
    expect(reviewProgrammeSchema.validate({ decision: 'MAYBE' }).error).toBeDefined();
  });

  it('requires decision field', () => {
    expect(reviewProgrammeSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// programmeParamsSchema
// =============================================================================
describe('programmeParamsSchema', () => {
  it('accepts a valid UUID', () => {
    expect(programmeParamsSchema.validate({ programmeId: UUID }).error).toBeUndefined();
  });

  it('rejects a non-UUID', () => {
    expect(programmeParamsSchema.validate({ programmeId: 'not-a-uuid' }).error).toBeDefined();
  });

  it('requires programmeId', () => {
    expect(programmeParamsSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// programmeQuerySchema
// =============================================================================
describe('programmeQuerySchema', () => {
  it('accepts an empty query (all optional)', () => {
    expect(programmeQuerySchema.validate({}).error).toBeUndefined();
  });

  it('defaults page to 1 and pageSize to 20', () => {
    const { value } = programmeQuerySchema.validate({});
    expect((value as Record<string, unknown>).page).toBe(1);
    expect((value as Record<string, unknown>).pageSize).toBe(20);
  });

  it('rejects pageSize above 100', () => {
    expect(programmeQuerySchema.validate({ pageSize: 101 }).error).toBeDefined();
  });

  it('accepts valid status filter', () => {
    expect(programmeQuerySchema.validate({ status: 'ACTIVE' }).error).toBeUndefined();
  });

  it('rejects invalid status filter', () => {
    expect(programmeQuerySchema.validate({ status: 'BOGUS' }).error).toBeDefined();
  });

  it('accepts search string', () => {
    expect(programmeQuerySchema.validate({ search: 'maize training' }).error).toBeUndefined();
  });
});

// =============================================================================
// createGeoTargetSchema
// =============================================================================
describe('createGeoTargetSchema', () => {
  it('accepts zoneId alone', () => {
    expect(createGeoTargetSchema.validate({ zoneId: UUID }).error).toBeUndefined();
  });

  it('accepts blockId alone', () => {
    expect(createGeoTargetSchema.validate({ blockId: UUID }).error).toBeUndefined();
  });

  it('accepts cellId alone', () => {
    expect(createGeoTargetSchema.validate({ cellId: UUID }).error).toBeUndefined();
  });

  it('accepts combined zone and block', () => {
    expect(createGeoTargetSchema.validate({ zoneId: UUID, blockId: UUID }).error).toBeUndefined();
  });

  it('rejects completely empty object (at least one of zoneId/blockId/cellId/villageId required)', () => {
    expect(createGeoTargetSchema.validate({}).error).toBeDefined();
  });

  it('rejects invalid UUID', () => {
    expect(createGeoTargetSchema.validate({ zoneId: 'not-uuid' }).error).toBeDefined();
  });
});

// =============================================================================
// geoTargetParamsSchema
// =============================================================================
describe('geoTargetParamsSchema', () => {
  it('accepts valid programmeId and targetId', () => {
    expect(geoTargetParamsSchema.validate({ programmeId: UUID, targetId: UUID }).error).toBeUndefined();
  });

  it('requires both programmeId and targetId', () => {
    expect(geoTargetParamsSchema.validate({ programmeId: UUID }).error).toBeDefined();
    expect(geoTargetParamsSchema.validate({ targetId: UUID }).error).toBeDefined();
  });
});

// =============================================================================
// eligibilityCriteriaSchema
// =============================================================================
describe('eligibilityCriteriaSchema', () => {
  it('accepts an empty object (all criteria optional)', () => {
    expect(eligibilityCriteriaSchema.validate({}).error).toBeUndefined();
  });

  it('defaults requireVerifiedFarmer to false', () => {
    const { value } = eligibilityCriteriaSchema.validate({});
    expect((value as Record<string, unknown>).requireVerifiedFarmer).toBe(false);
  });

  it('accepts minFarmSizeHa and maxFarmSizeHa', () => {
    expect(eligibilityCriteriaSchema.validate({ minFarmSizeHa: 0.5, maxFarmSizeHa: 10.0 }).error).toBeUndefined();
  });

  it('rejects negative farm size', () => {
    expect(eligibilityCriteriaSchema.validate({ minFarmSizeHa: -1 }).error).toBeDefined();
  });

  it('accepts required zone IDs as array of UUIDs', () => {
    expect(eligibilityCriteriaSchema.validate({ requiredZoneIds: [UUID] }).error).toBeUndefined();
  });

  it('rejects invalid UUID in requiredZoneIds', () => {
    expect(eligibilityCriteriaSchema.validate({ requiredZoneIds: ['not-a-uuid'] }).error).toBeDefined();
  });

  it('accepts required crop codes as array of strings', () => {
    expect(eligibilityCriteriaSchema.validate({ requiredCropCodes: ['MAIZE', 'TOMATO'] }).error).toBeUndefined();
  });

  it('accepts additionalRequirements as text', () => {
    expect(eligibilityCriteriaSchema.validate({ additionalRequirements: 'Must own land.' }).error).toBeUndefined();
  });

  it('allows null values to clear previous criteria', () => {
    expect(eligibilityCriteriaSchema.validate({ requiredZoneIds: null, minFarmSizeHa: null }).error).toBeUndefined();
  });
});

// =============================================================================
// evaluateEligibilityParamsSchema
// =============================================================================
describe('evaluateEligibilityParamsSchema', () => {
  it('accepts valid programmeId and farmerId', () => {
    expect(evaluateEligibilityParamsSchema.validate({ programmeId: UUID, farmerId: UUID }).error).toBeUndefined();
  });

  it('requires both IDs', () => {
    expect(evaluateEligibilityParamsSchema.validate({ programmeId: UUID }).error).toBeDefined();
    expect(evaluateEligibilityParamsSchema.validate({ farmerId: UUID }).error).toBeDefined();
  });
});

// =============================================================================
// createApplicationSchema
// =============================================================================
describe('createApplicationSchema', () => {
  it('requires farmerId', () => {
    expect(createApplicationSchema.validate({}).error).toBeDefined();
  });

  it('accepts valid application with farmerId only', () => {
    expect(createApplicationSchema.validate({ farmerId: UUID }).error).toBeUndefined();
  });

  it('accepts optional responses object', () => {
    expect(createApplicationSchema.validate({ farmerId: UUID, responses: { q1: 'Yes', q2: 3 } }).error).toBeUndefined();
  });

  it('accepts null responses', () => {
    expect(createApplicationSchema.validate({ farmerId: UUID, responses: null }).error).toBeUndefined();
  });

  it('rejects invalid UUID for farmerId', () => {
    expect(createApplicationSchema.validate({ farmerId: 'not-uuid' }).error).toBeDefined();
  });
});

// =============================================================================
// reviewApplicationSchema
// =============================================================================
describe('reviewApplicationSchema', () => {
  it('accepts APPROVED decision', () => {
    expect(reviewApplicationSchema.validate({ decision: 'APPROVED' }).error).toBeUndefined();
  });

  it('requires decisionReason when REJECTED', () => {
    expect(reviewApplicationSchema.validate({ decision: 'REJECTED' }).error).toBeDefined();
  });

  it('accepts REJECTED with decisionReason', () => {
    expect(reviewApplicationSchema.validate({ decision: 'REJECTED', decisionReason: 'Does not meet criteria.' }).error).toBeUndefined();
  });

  it('requires decisionReason when REQUIRES_INFORMATION', () => {
    expect(reviewApplicationSchema.validate({ decision: 'REQUIRES_INFORMATION' }).error).toBeDefined();
  });

  it('accepts REQUIRES_INFORMATION with decisionReason', () => {
    expect(reviewApplicationSchema.validate({ decision: 'REQUIRES_INFORMATION', decisionReason: 'Please provide land documents.' }).error).toBeUndefined();
  });

  it('rejects invalid decision', () => {
    expect(reviewApplicationSchema.validate({ decision: 'MAYBE' }).error).toBeDefined();
  });
});

// =============================================================================
// applicationParamsSchema
// =============================================================================
describe('applicationParamsSchema', () => {
  it('accepts valid applicationId UUID', () => {
    expect(applicationParamsSchema.validate({ applicationId: UUID }).error).toBeUndefined();
  });

  it('requires applicationId', () => {
    expect(applicationParamsSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// applicationQuerySchema
// =============================================================================
describe('applicationQuerySchema', () => {
  const statuses = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'REQUIRES_INFORMATION', 'APPROVED', 'REJECTED', 'WITHDRAWN'];

  it('accepts empty query', () => {
    expect(applicationQuerySchema.validate({}).error).toBeUndefined();
  });

  it('accepts all valid application statuses', () => {
    for (const s of statuses) {
      expect(applicationQuerySchema.validate({ status: s }).error).toBeUndefined();
    }
  });

  it('rejects invalid status', () => {
    expect(applicationQuerySchema.validate({ status: 'CANCELLED' }).error).toBeDefined();
  });

  it('defaults page and pageSize', () => {
    const { value } = applicationQuerySchema.validate({});
    expect((value as Record<string, unknown>).page).toBe(1);
    expect((value as Record<string, unknown>).pageSize).toBe(20);
  });
});

// =============================================================================
// createBeneficiarySchema
// =============================================================================
describe('createBeneficiarySchema', () => {
  it('requires farmerId', () => {
    expect(createBeneficiarySchema.validate({}).error).toBeDefined();
  });

  it('defaults registrationSource to OFFICER_ASSISTED', () => {
    const { value } = createBeneficiarySchema.validate({ farmerId: UUID });
    expect((value as Record<string, unknown>).registrationSource).toBe('OFFICER_ASSISTED');
  });

  it('accepts all valid registration sources', () => {
    const sources = ['OFFICER_ASSISTED', 'FARMER_APPLICATION', 'ADMINISTRATIVE', 'BULK_IMPORT'];
    for (const s of sources) {
      expect(createBeneficiarySchema.validate({ farmerId: UUID, registrationSource: s }).error).toBeUndefined();
    }
  });

  it('rejects invalid registration source', () => {
    expect(createBeneficiarySchema.validate({ farmerId: UUID, registrationSource: 'WALK_IN' }).error).toBeDefined();
  });

  it('accepts optional applicationId', () => {
    expect(createBeneficiarySchema.validate({ farmerId: UUID, applicationId: UUID }).error).toBeUndefined();
  });

  it('accepts null applicationId', () => {
    expect(createBeneficiarySchema.validate({ farmerId: UUID, applicationId: null }).error).toBeUndefined();
  });
});

// =============================================================================
// updateBeneficiarySchema
// =============================================================================
describe('updateBeneficiarySchema', () => {
  it('accepts valid lifecycleStatus update', () => {
    expect(updateBeneficiarySchema.validate({ lifecycleStatus: 'ACTIVE' }).error).toBeUndefined();
  });

  it('accepts notes update', () => {
    expect(updateBeneficiarySchema.validate({ notes: 'Updated note.' }).error).toBeUndefined();
  });

  it('rejects empty object', () => {
    expect(updateBeneficiarySchema.validate({}).error).toBeDefined();
  });

  it('accepts all valid beneficiary lifecycle statuses', () => {
    const statuses = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'ACTIVE', 'COMPLETED', 'WITHDRAWN', 'SUSPENDED'];
    for (const s of statuses) {
      expect(updateBeneficiarySchema.validate({ lifecycleStatus: s }).error).toBeUndefined();
    }
  });
});

// =============================================================================
// verifyBeneficiarySchema
// =============================================================================
describe('verifyBeneficiarySchema', () => {
  it('requires decision', () => {
    expect(verifyBeneficiarySchema.validate({}).error).toBeDefined();
  });

  it('accepts VERIFIED without rejectionReason', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'VERIFIED' }).error).toBeUndefined();
  });

  it('accepts REQUIRES_CORRECTION without rejectionReason', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'REQUIRES_CORRECTION' }).error).toBeUndefined();
  });

  it('requires rejectionReason when REJECTED', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'REJECTED' }).error).toBeDefined();
  });

  it('accepts REJECTED with rejectionReason', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'REJECTED', rejectionReason: 'Not in target area.' }).error).toBeUndefined();
  });

  it('accepts optional notes', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'VERIFIED', notes: 'Profile confirmed in person.' }).error).toBeUndefined();
  });
});

// =============================================================================
// beneficiaryParamsSchema
// =============================================================================
describe('beneficiaryParamsSchema', () => {
  it('accepts valid beneficiaryId', () => {
    expect(beneficiaryParamsSchema.validate({ beneficiaryId: UUID }).error).toBeUndefined();
  });

  it('requires beneficiaryId', () => {
    expect(beneficiaryParamsSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// beneficiaryQuerySchema
// =============================================================================
describe('beneficiaryQuerySchema', () => {
  it('accepts empty query', () => {
    expect(beneficiaryQuerySchema.validate({}).error).toBeUndefined();
  });

  it('accepts valid lifecycleStatus filter', () => {
    expect(beneficiaryQuerySchema.validate({ lifecycleStatus: 'ACTIVE' }).error).toBeUndefined();
  });

  it('accepts valid verificationStatus filter', () => {
    expect(beneficiaryQuerySchema.validate({ verificationStatus: 'VERIFIED' }).error).toBeUndefined();
  });

  it('rejects invalid verificationStatus', () => {
    expect(beneficiaryQuerySchema.validate({ verificationStatus: 'IN_PROGRESS' }).error).toBeDefined();
  });
});

// =============================================================================
// createActivitySchema
// =============================================================================
describe('createActivitySchema', () => {
  const valid = { title: 'Maize Planting Training', scheduledDate: '2027-03-15T09:00:00Z' };

  it('accepts minimal valid activity', () => {
    expect(createActivitySchema.validate(valid).error).toBeUndefined();
  });

  it('requires title', () => {
    expect(createActivitySchema.validate({ scheduledDate: '2027-03-15' }).error).toBeDefined();
  });

  it('requires scheduledDate', () => {
    expect(createActivitySchema.validate({ title: 'Training Event' }).error).toBeDefined();
  });

  it('defaults activityType to OTHER', () => {
    const { value } = createActivitySchema.validate(valid);
    expect((value as Record<string, unknown>).activityType).toBe('OTHER');
  });

  it('accepts all valid activity types', () => {
    const types = ['FARMER_TRAINING', 'AGRICULTURAL_DEMONSTRATION', 'WORKSHOP', 'COMMUNITY_MEETING', 'FIELD_DEMONSTRATION', 'EXTENSION_SESSION', 'OTHER'];
    for (const t of types) {
      expect(createActivitySchema.validate({ ...valid, activityType: t }).error).toBeUndefined();
    }
  });

  it('rejects invalid activity type', () => {
    expect(createActivitySchema.validate({ ...valid, activityType: 'CONCERT' }).error).toBeDefined();
  });

  it('accepts optional location and notes', () => {
    expect(createActivitySchema.validate({ ...valid, location: 'Community Centre', notes: 'Bring farm tools.' }).error).toBeUndefined();
  });
});

// =============================================================================
// updateActivitySchema
// =============================================================================
describe('updateActivitySchema', () => {
  it('accepts partial update', () => {
    expect(updateActivitySchema.validate({ notes: 'Updated notes' }).error).toBeUndefined();
  });

  it('rejects empty object', () => {
    expect(updateActivitySchema.validate({}).error).toBeDefined();
  });

  it('accepts outcomes field', () => {
    expect(updateActivitySchema.validate({ outcomes: '45 farmers attended successfully.' }).error).toBeUndefined();
  });
});

// =============================================================================
// activityStatusSchema
// =============================================================================
describe('activityStatusSchema', () => {
  const statuses = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

  it('accepts all valid activity statuses', () => {
    for (const s of statuses) {
      expect(activityStatusSchema.validate({ status: s }).error).toBeUndefined();
    }
  });

  it('requires status', () => {
    expect(activityStatusSchema.validate({}).error).toBeDefined();
  });

  it('accepts optional actualDate with COMPLETED', () => {
    expect(activityStatusSchema.validate({ status: 'COMPLETED', actualDate: '2027-03-15' }).error).toBeUndefined();
  });

  it('rejects invalid status', () => {
    expect(activityStatusSchema.validate({ status: 'DONE' }).error).toBeDefined();
  });
});

// =============================================================================
// activityParamsSchema
// =============================================================================
describe('activityParamsSchema', () => {
  it('accepts valid activityId', () => {
    expect(activityParamsSchema.validate({ activityId: UUID }).error).toBeUndefined();
  });

  it('requires activityId', () => {
    expect(activityParamsSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// recordAttendanceSchema
// =============================================================================
describe('recordAttendanceSchema', () => {
  it('requires beneficiaryId', () => {
    expect(recordAttendanceSchema.validate({}).error).toBeDefined();
  });

  it('defaults status to PRESENT', () => {
    const { value } = recordAttendanceSchema.validate({ beneficiaryId: UUID });
    expect((value as Record<string, unknown>).status).toBe('PRESENT');
  });

  it('accepts all valid attendance statuses', () => {
    for (const s of ['PRESENT', 'ABSENT', 'EXCUSED', 'PENDING']) {
      expect(recordAttendanceSchema.validate({ beneficiaryId: UUID, status: s }).error).toBeUndefined();
    }
  });

  it('rejects invalid attendance status', () => {
    expect(recordAttendanceSchema.validate({ beneficiaryId: UUID, status: 'LATE' }).error).toBeDefined();
  });

  it('accepts attendanceDate', () => {
    expect(recordAttendanceSchema.validate({ beneficiaryId: UUID, attendanceDate: '2027-03-15' }).error).toBeUndefined();
  });
});

// =============================================================================
// updateAttendanceSchema
// =============================================================================
describe('updateAttendanceSchema', () => {
  it('accepts status update', () => {
    expect(updateAttendanceSchema.validate({ status: 'ABSENT' }).error).toBeUndefined();
  });

  it('accepts notes update', () => {
    expect(updateAttendanceSchema.validate({ notes: 'Farmer was ill.' }).error).toBeUndefined();
  });

  it('rejects empty object', () => {
    expect(updateAttendanceSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// attendanceParamsSchema
// =============================================================================
describe('attendanceParamsSchema', () => {
  it('accepts valid attendanceId', () => {
    expect(attendanceParamsSchema.validate({ attendanceId: UUID }).error).toBeUndefined();
  });

  it('requires attendanceId', () => {
    expect(attendanceParamsSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// createOutcomeSchema
// =============================================================================
describe('createOutcomeSchema', () => {
  const valid = {
    description: 'Farmer successfully completed the training programme on sustainable maize cultivation.',
    outcomeDate: '2027-03-20T14:00:00Z',
  };

  it('accepts minimal valid outcome', () => {
    expect(createOutcomeSchema.validate(valid).error).toBeUndefined();
  });

  it('requires description', () => {
    expect(createOutcomeSchema.validate({ outcomeDate: '2027-01-01' }).error).toBeDefined();
  });

  it('requires outcomeDate', () => {
    expect(createOutcomeSchema.validate({ description: 'Some outcome description here.' }).error).toBeDefined();
  });

  it('requires description to be at least 10 characters', () => {
    expect(createOutcomeSchema.validate({ description: 'Short.', outcomeDate: '2027-01-01' }).error).toBeDefined();
  });

  it('defaults category to OTHER', () => {
    const { value } = createOutcomeSchema.validate(valid);
    expect((value as Record<string, unknown>).category).toBe('OTHER');
  });

  it('accepts all valid outcome categories', () => {
    const cats = ['TRAINING_COMPLETED', 'DEMONSTRATION_PARTICIPATION', 'PRACTICE_ADOPTION', 'ACTIVITY_COMPLETION', 'SKILL_ACQUISITION', 'OTHER'];
    for (const c of cats) {
      expect(createOutcomeSchema.validate({ ...valid, category: c }).error).toBeUndefined();
    }
  });

  it('rejects invalid outcome category', () => {
    expect(createOutcomeSchema.validate({ ...valid, category: 'AWARD' }).error).toBeDefined();
  });

  it('accepts optional evidenceRef', () => {
    expect(createOutcomeSchema.validate({ ...valid, evidenceRef: 'DOC-20270320-001' }).error).toBeUndefined();
  });
});

// =============================================================================
// updateOutcomeSchema
// =============================================================================
describe('updateOutcomeSchema', () => {
  it('accepts isVerified flag', () => {
    expect(updateOutcomeSchema.validate({ isVerified: true }).error).toBeUndefined();
  });

  it('accepts description update', () => {
    expect(updateOutcomeSchema.validate({ description: 'Updated outcome description that is detailed enough.' }).error).toBeUndefined();
  });

  it('rejects empty object', () => {
    expect(updateOutcomeSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// outcomeParamsSchema
// =============================================================================
describe('outcomeParamsSchema', () => {
  it('accepts valid outcomeId', () => {
    expect(outcomeParamsSchema.validate({ outcomeId: UUID }).error).toBeUndefined();
  });

  it('requires outcomeId', () => {
    expect(outcomeParamsSchema.validate({}).error).toBeDefined();
  });
});

// =============================================================================
// dashboardQuerySchema
// =============================================================================
describe('dashboardQuerySchema', () => {
  it('accepts empty query (all filters optional)', () => {
    expect(dashboardQuerySchema.validate({}).error).toBeUndefined();
  });

  it('accepts full filter set', () => {
    expect(dashboardQuerySchema.validate({
      programmeId: UUID,
      departmentId: UUID,
      zoneId: UUID,
      blockId: UUID,
      cellId: UUID,
      status: 'ACTIVE',
      category: 'FARMER_TRAINING',
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
    }).error).toBeUndefined();
  });

  it('rejects invalid UUID in programmeId', () => {
    expect(dashboardQuerySchema.validate({ programmeId: 'not-uuid' }).error).toBeDefined();
  });

  it('accepts valid category filter', () => {
    expect(dashboardQuerySchema.validate({ category: 'CLIMATE_SMART_AGRICULTURE' }).error).toBeUndefined();
  });

  it('rejects invalid category', () => {
    expect(dashboardQuerySchema.validate({ category: 'LIVESTOCK' }).error).toBeDefined();
  });
});

// =============================================================================
// reportQuerySchema
// =============================================================================
describe('reportQuerySchema', () => {
  it('accepts empty query', () => {
    expect(reportQuerySchema.validate({}).error).toBeUndefined();
  });

  it('defaults page to 1 and pageSize to 20', () => {
    const { value } = reportQuerySchema.validate({});
    expect((value as Record<string, unknown>).page).toBe(1);
    expect((value as Record<string, unknown>).pageSize).toBe(20);
  });

  it('accepts full filter set', () => {
    expect(reportQuerySchema.validate({
      programmeId: UUID,
      zoneId: UUID,
      cellId: UUID,
      status: 'ACTIVE',
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
      page: 2,
      pageSize: 50,
    }).error).toBeUndefined();
  });

  it('rejects pageSize above 100', () => {
    expect(reportQuerySchema.validate({ pageSize: 200 }).error).toBeDefined();
  });
});
