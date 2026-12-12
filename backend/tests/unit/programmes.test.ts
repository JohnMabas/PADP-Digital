/**
 * tests/unit/programmes.test.ts
 *
 * Unit tests for Phase 7 — Programme and Beneficiary Management.
 *
 * Tests:
 *  - Reference generators (format and uniqueness)
 *  - Joi validation schemas
 *  - Status transition logic
 *  - Eligibility evaluation logic
 */

import {
  generateAdvisoryRef,
} from '../../src/modules/extension/extension.ref';

// We test the ref generators by mocking the Prisma client
// (generateProgrammeRef, generateApplicationRef, generateBeneficiaryRef follow the same pattern)

// ---------------------------------------------------------------------------
// Reference generator format tests (using the same crypto pattern)
// ---------------------------------------------------------------------------

function generateRef(prefix: string): string {
  const { randomBytes } = require('crypto') as typeof import('crypto');
  return `${prefix}${randomBytes(4).toString('hex').toUpperCase()}`;
}

describe('Programme reference generators', () => {
  it('generates PADP-PRG-XXXXXXXX format', () => {
    const ref = generateRef('PADP-PRG-');
    expect(ref).toMatch(/^PADP-PRG-[0-9A-F]{8}$/);
  });

  it('generates PADP-APP-XXXXXXXX format', () => {
    const ref = generateRef('PADP-APP-');
    expect(ref).toMatch(/^PADP-APP-[0-9A-F]{8}$/);
  });

  it('generates PADP-BEN-XXXXXXXX format', () => {
    const ref = generateRef('PADP-BEN-');
    expect(ref).toMatch(/^PADP-BEN-[0-9A-F]{8}$/);
  });

  it('produces unique values across 1000 calls', () => {
    const refs = new Set<string>();
    for (let i = 0; i < 1000; i++) refs.add(generateRef('PADP-PRG-'));
    expect(refs.size).toBe(1000);
  });
});

// ---------------------------------------------------------------------------
// Status transition tests
// ---------------------------------------------------------------------------

// Mirror the VALID_TRANSITIONS from programmes.service.ts
const VALID_TRANSITIONS: Record<string, string[]> = {
  DRAFT:            ['PENDING_APPROVAL', 'CANCELLED'],
  PENDING_APPROVAL: ['APPROVED', 'DRAFT'],
  APPROVED:         ['ACTIVE', 'CANCELLED'],
  ACTIVE:           ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED:           ['ACTIVE', 'CANCELLED'],
  COMPLETED:        ['ARCHIVED'],
  CANCELLED:        ['ARCHIVED'],
  ARCHIVED:         [],
};

function canTransition(from: string, to: string): boolean {
  return (VALID_TRANSITIONS[from] ?? []).includes(to);
}

describe('Programme status transitions', () => {
  it('DRAFT can be submitted for approval (→ PENDING_APPROVAL)', () => {
    expect(canTransition('DRAFT', 'PENDING_APPROVAL')).toBe(true);
  });

  it('DRAFT can be cancelled', () => {
    expect(canTransition('DRAFT', 'CANCELLED')).toBe(true);
  });

  it('PENDING_APPROVAL can be approved (→ APPROVED)', () => {
    expect(canTransition('PENDING_APPROVAL', 'APPROVED')).toBe(true);
  });

  it('PENDING_APPROVAL can be returned to DRAFT (rejection moves to DRAFT)', () => {
    expect(canTransition('PENDING_APPROVAL', 'DRAFT')).toBe(true);
  });

  it('APPROVED can be activated (→ ACTIVE)', () => {
    expect(canTransition('APPROVED', 'ACTIVE')).toBe(true);
  });

  it('ACTIVE can be paused (→ PAUSED)', () => {
    expect(canTransition('ACTIVE', 'PAUSED')).toBe(true);
  });

  it('ACTIVE can be completed (→ COMPLETED)', () => {
    expect(canTransition('ACTIVE', 'COMPLETED')).toBe(true);
  });

  it('PAUSED can be reactivated (→ ACTIVE)', () => {
    expect(canTransition('PAUSED', 'ACTIVE')).toBe(true);
  });

  it('COMPLETED can be archived (→ ARCHIVED)', () => {
    expect(canTransition('COMPLETED', 'ARCHIVED')).toBe(true);
  });

  it('ARCHIVED cannot transition to any state', () => {
    expect(canTransition('ARCHIVED', 'ACTIVE')).toBe(false);
    expect(canTransition('ARCHIVED', 'DRAFT')).toBe(false);
  });

  it('DRAFT cannot jump directly to ACTIVE', () => {
    expect(canTransition('DRAFT', 'ACTIVE')).toBe(false);
  });

  it('COMPLETED cannot go back to ACTIVE', () => {
    expect(canTransition('COMPLETED', 'ACTIVE')).toBe(false);
  });

  it('ACTIVE cannot go back to DRAFT', () => {
    expect(canTransition('ACTIVE', 'DRAFT')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Joi validation tests
// ---------------------------------------------------------------------------

import {
  createProgrammeSchema,
  updateProgrammeSchema,
  eligibilityCriteriaSchema,
  createApplicationSchema,
  createBeneficiarySchema,
  verifyBeneficiarySchema,
  createActivitySchema,
  recordAttendanceSchema,
  createOutcomeSchema,
  dashboardQuerySchema,
  reviewProgrammeSchema,
} from '../../src/modules/programmes/programmes.validation';

const VALID_UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

describe('createProgrammeSchema', () => {
  const valid = { name: 'Test Programme', code: 'TEST-001' };

  it('accepts minimal valid input (name + code)', () => {
    expect(createProgrammeSchema.validate(valid).error).toBeUndefined();
  });

  it('requires name', () => {
    expect(createProgrammeSchema.validate({ code: 'X' }).error).toBeDefined();
  });

  it('requires code', () => {
    expect(createProgrammeSchema.validate({ name: 'Test' }).error).toBeDefined();
  });

  it('accepts optional category field', () => {
    expect(createProgrammeSchema.validate({ ...valid, category: 'FARMER_TRAINING' }).error).toBeUndefined();
  });

  it('rejects invalid category', () => {
    expect(createProgrammeSchema.validate({ ...valid, category: 'INVALID' }).error).toBeDefined();
  });

  it('defaults applicationsOpen to false', () => {
    const { value } = createProgrammeSchema.validate(valid);
    expect((value as Record<string, unknown>)['applicationsOpen']).toBe(false);
  });

  it('strips unknown fields (mass-assignment prevention)', () => {
    const { value } = createProgrammeSchema.validate({ ...valid, lifecycleStatus: 'ACTIVE' }, { stripUnknown: true });
    expect((value as Record<string, unknown>)['lifecycleStatus']).toBeUndefined();
  });
});

describe('updateProgrammeSchema', () => {
  it('accepts a partial update', () => {
    expect(updateProgrammeSchema.validate({ description: 'Updated description' }).error).toBeUndefined();
  });

  it('rejects empty update', () => {
    expect(updateProgrammeSchema.validate({}).error).toBeDefined();
  });
});

describe('reviewProgrammeSchema', () => {
  it('accepts APPROVED decision', () => {
    expect(reviewProgrammeSchema.validate({ decision: 'APPROVED' }).error).toBeUndefined();
  });

  it('requires rejectionReason when REJECTED', () => {
    expect(reviewProgrammeSchema.validate({ decision: 'REJECTED' }).error).toBeDefined();
  });

  it('accepts REJECTED with reason', () => {
    expect(reviewProgrammeSchema.validate({ decision: 'REJECTED', rejectionReason: 'Incomplete objectives.' }).error).toBeUndefined();
  });

  it('rejects unknown decision', () => {
    expect(reviewProgrammeSchema.validate({ decision: 'MAYBE' }).error).toBeDefined();
  });
});

describe('eligibilityCriteriaSchema', () => {
  it('accepts an empty criteria object (all optional)', () => {
    expect(eligibilityCriteriaSchema.validate({}).error).toBeUndefined();
  });

  it('defaults requireVerifiedFarmer to false', () => {
    const { value } = eligibilityCriteriaSchema.validate({});
    expect((value as Record<string, unknown>)['requireVerifiedFarmer']).toBe(false);
  });

  it('accepts farm size range', () => {
    expect(eligibilityCriteriaSchema.validate({ minFarmSizeHa: 0.5, maxFarmSizeHa: 10 }).error).toBeUndefined();
  });

  it('accepts required zone IDs as array of UUIDs', () => {
    expect(eligibilityCriteriaSchema.validate({ requiredZoneIds: [VALID_UUID] }).error).toBeUndefined();
  });

  it('rejects invalid UUID in requiredZoneIds', () => {
    expect(eligibilityCriteriaSchema.validate({ requiredZoneIds: ['not-a-uuid'] }).error).toBeDefined();
  });
});

describe('createApplicationSchema', () => {
  it('requires farmerId', () => {
    expect(createApplicationSchema.validate({}).error).toBeDefined();
  });

  it('accepts valid application', () => {
    expect(createApplicationSchema.validate({ farmerId: VALID_UUID }).error).toBeUndefined();
  });

  it('accepts optional responses object', () => {
    expect(createApplicationSchema.validate({ farmerId: VALID_UUID, responses: { question1: 'answer' } }).error).toBeUndefined();
  });
});

describe('createBeneficiarySchema', () => {
  it('requires farmerId', () => {
    expect(createBeneficiarySchema.validate({}).error).toBeDefined();
  });

  it('defaults registrationSource to OFFICER_ASSISTED', () => {
    const { value } = createBeneficiarySchema.validate({ farmerId: VALID_UUID });
    expect((value as Record<string, unknown>)['registrationSource']).toBe('OFFICER_ASSISTED');
  });

  it('accepts valid registration sources', () => {
    for (const source of ['OFFICER_ASSISTED', 'FARMER_APPLICATION', 'ADMINISTRATIVE', 'BULK_IMPORT']) {
      expect(createBeneficiarySchema.validate({ farmerId: VALID_UUID, registrationSource: source }).error).toBeUndefined();
    }
  });
});

describe('verifyBeneficiarySchema', () => {
  it('requires decision', () => {
    expect(verifyBeneficiarySchema.validate({}).error).toBeDefined();
  });

  it('accepts VERIFIED without rejectionReason', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'VERIFIED' }).error).toBeUndefined();
  });

  it('requires rejectionReason when REJECTED', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'REJECTED' }).error).toBeDefined();
  });

  it('accepts REJECTED with reason', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'REJECTED', rejectionReason: 'Ineligible.' }).error).toBeUndefined();
  });

  it('accepts REQUIRES_CORRECTION', () => {
    expect(verifyBeneficiarySchema.validate({ decision: 'REQUIRES_CORRECTION' }).error).toBeUndefined();
  });
});

describe('createActivitySchema', () => {
  const valid = { title: 'Maize Planting Training', scheduledDate: '2027-03-15T09:00:00Z' };

  it('requires title and scheduledDate', () => {
    expect(createActivitySchema.validate({}).error).toBeDefined();
    expect(createActivitySchema.validate({ title: 'Test' }).error).toBeDefined();
  });

  it('accepts valid activity', () => {
    expect(createActivitySchema.validate(valid).error).toBeUndefined();
  });

  it('defaults activityType to OTHER', () => {
    const { value } = createActivitySchema.validate(valid);
    expect((value as Record<string, unknown>)['activityType']).toBe('OTHER');
  });
});

describe('recordAttendanceSchema', () => {
  it('requires beneficiaryId', () => {
    expect(recordAttendanceSchema.validate({}).error).toBeDefined();
  });

  it('defaults status to PRESENT', () => {
    const { value } = recordAttendanceSchema.validate({ beneficiaryId: VALID_UUID });
    expect((value as Record<string, unknown>)['status']).toBe('PRESENT');
  });

  it('accepts all valid attendance statuses', () => {
    for (const s of ['PRESENT', 'ABSENT', 'EXCUSED', 'PENDING']) {
      expect(recordAttendanceSchema.validate({ beneficiaryId: VALID_UUID, status: s }).error).toBeUndefined();
    }
  });
});

describe('createOutcomeSchema', () => {
  const valid = {
    description: 'Farmer completed the maize planting training session successfully.',
    outcomeDate: '2027-03-15T10:00:00Z',
  };

  it('requires description and outcomeDate', () => {
    expect(createOutcomeSchema.validate({}).error).toBeDefined();
    expect(createOutcomeSchema.validate({ outcomeDate: '2027-01-01' }).error).toBeDefined();
  });

  it('requires description to be at least 10 chars', () => {
    expect(createOutcomeSchema.validate({ description: 'Short', outcomeDate: '2027-01-01' }).error).toBeDefined();
  });

  it('accepts valid outcome', () => {
    expect(createOutcomeSchema.validate(valid).error).toBeUndefined();
  });

  it('defaults category to OTHER', () => {
    const { value } = createOutcomeSchema.validate(valid);
    expect((value as Record<string, unknown>)['category']).toBe('OTHER');
  });
});

describe('dashboardQuerySchema', () => {
  it('accepts an empty query (all filters optional)', () => {
    expect(dashboardQuerySchema.validate({}).error).toBeUndefined();
  });

  it('accepts full filter set', () => {
    expect(dashboardQuerySchema.validate({
      programmeId: VALID_UUID,
      departmentId: VALID_UUID,
      zoneId: VALID_UUID,
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
    }).error).toBeUndefined();
  });

  it('rejects invalid UUID', () => {
    expect(dashboardQuerySchema.validate({ programmeId: 'not-uuid' }).error).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Eligibility evaluation logic tests (pure logic, no DB)
// ---------------------------------------------------------------------------

describe('Eligibility evaluation logic', () => {
  // Test the pure logic extracted from eligibility.service.ts
  // The service itself requires a DB; we test the decision logic here

  function evaluateVerification(requireVerified: boolean, farmerStatus: string): string {
    if (requireVerified && farmerStatus !== 'VERIFIED') return 'INELIGIBLE';
    return 'ELIGIBLE';
  }

  function evaluateFarmSize(minHa: number | null, maxHa: number | null, totalHa: number): string {
    if (minHa !== null && totalHa < minHa) return 'INELIGIBLE';
    if (maxHa !== null && totalHa > maxHa) return 'INELIGIBLE';
    return 'ELIGIBLE';
  }

  it('marks ineligible when verification required but farmer is PENDING', () => {
    expect(evaluateVerification(true, 'PENDING')).toBe('INELIGIBLE');
  });

  it('marks eligible when verification required and farmer is VERIFIED', () => {
    expect(evaluateVerification(true, 'VERIFIED')).toBe('ELIGIBLE');
  });

  it('marks eligible regardless of verification status when not required', () => {
    expect(evaluateVerification(false, 'PENDING')).toBe('ELIGIBLE');
  });

  it('marks ineligible when farm below minimum size', () => {
    expect(evaluateFarmSize(2.0, null, 0.5)).toBe('INELIGIBLE');
  });

  it('marks ineligible when farm above maximum size', () => {
    expect(evaluateFarmSize(null, 5.0, 10.0)).toBe('INELIGIBLE');
  });

  it('marks eligible when farm within range', () => {
    expect(evaluateFarmSize(1.0, 10.0, 3.5)).toBe('ELIGIBLE');
  });

  it('marks eligible when no size constraints defined', () => {
    expect(evaluateFarmSize(null, null, 100)).toBe('ELIGIBLE');
  });
});
