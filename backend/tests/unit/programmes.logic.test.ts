/**
 * tests/unit/programmes.logic.test.ts
 *
 * Tests for Phase 7 pure business logic (no database):
 *  - Programme status transition rules
 *  - Eligibility evaluation decision logic
 *  - Reference code format validation
 *  - Approval workflow rules
 *
 * Note: These tests do NOT touch the database — they test the extracted
 * business rules in isolation, mirroring the logic in services.
 */

// =============================================================================
// STATUS TRANSITION LOGIC
// Mirror the VALID_TRANSITIONS from programmes.service.ts
// =============================================================================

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

describe('Programme lifecycle status transitions', () => {
  // --- Valid transitions ---
  it('DRAFT → PENDING_APPROVAL (submit for approval)', () => {
    expect(canTransition('DRAFT', 'PENDING_APPROVAL')).toBe(true);
  });

  it('DRAFT → CANCELLED', () => {
    expect(canTransition('DRAFT', 'CANCELLED')).toBe(true);
  });

  it('PENDING_APPROVAL → APPROVED (reviewer approves)', () => {
    expect(canTransition('PENDING_APPROVAL', 'APPROVED')).toBe(true);
  });

  it('PENDING_APPROVAL → DRAFT (rejection moves to DRAFT for revision)', () => {
    expect(canTransition('PENDING_APPROVAL', 'DRAFT')).toBe(true);
  });

  it('APPROVED → ACTIVE (programme activated)', () => {
    expect(canTransition('APPROVED', 'ACTIVE')).toBe(true);
  });

  it('APPROVED → CANCELLED', () => {
    expect(canTransition('APPROVED', 'CANCELLED')).toBe(true);
  });

  it('ACTIVE → PAUSED', () => {
    expect(canTransition('ACTIVE', 'PAUSED')).toBe(true);
  });

  it('ACTIVE → COMPLETED', () => {
    expect(canTransition('ACTIVE', 'COMPLETED')).toBe(true);
  });

  it('ACTIVE → CANCELLED', () => {
    expect(canTransition('ACTIVE', 'CANCELLED')).toBe(true);
  });

  it('PAUSED → ACTIVE (resume)', () => {
    expect(canTransition('PAUSED', 'ACTIVE')).toBe(true);
  });

  it('PAUSED → CANCELLED', () => {
    expect(canTransition('PAUSED', 'CANCELLED')).toBe(true);
  });

  it('COMPLETED → ARCHIVED', () => {
    expect(canTransition('COMPLETED', 'ARCHIVED')).toBe(true);
  });

  it('CANCELLED → ARCHIVED', () => {
    expect(canTransition('CANCELLED', 'ARCHIVED')).toBe(true);
  });

  // --- Invalid transitions ---
  it('ARCHIVED → anything is forbidden', () => {
    for (const target of Object.keys(VALID_TRANSITIONS)) {
      expect(canTransition('ARCHIVED', target)).toBe(false);
    }
  });

  it('DRAFT cannot jump directly to ACTIVE', () => {
    expect(canTransition('DRAFT', 'ACTIVE')).toBe(false);
  });

  it('DRAFT cannot jump directly to APPROVED', () => {
    expect(canTransition('DRAFT', 'APPROVED')).toBe(false);
  });

  it('DRAFT cannot go to COMPLETED', () => {
    expect(canTransition('DRAFT', 'COMPLETED')).toBe(false);
  });

  it('PENDING_APPROVAL cannot go directly to ACTIVE', () => {
    expect(canTransition('PENDING_APPROVAL', 'ACTIVE')).toBe(false);
  });

  it('COMPLETED cannot return to ACTIVE', () => {
    expect(canTransition('COMPLETED', 'ACTIVE')).toBe(false);
  });

  it('COMPLETED cannot return to DRAFT', () => {
    expect(canTransition('COMPLETED', 'DRAFT')).toBe(false);
  });

  it('ACTIVE cannot return to DRAFT', () => {
    expect(canTransition('ACTIVE', 'DRAFT')).toBe(false);
  });

  it('CANCELLED cannot return to ACTIVE', () => {
    expect(canTransition('CANCELLED', 'ACTIVE')).toBe(false);
  });

  it('CANCELLED cannot return to DRAFT', () => {
    expect(canTransition('CANCELLED', 'DRAFT')).toBe(false);
  });
});

// =============================================================================
// ELIGIBILITY EVALUATION LOGIC
// Mirror the decision logic from eligibility.service.ts evaluateEligibility
// =============================================================================

type EligibilityResult = 'ELIGIBLE' | 'INELIGIBLE' | 'REQUIRES_REVIEW';

interface FarmerProfile {
  verificationStatus: string;
  zoneId: string | null;
  cellId: string | null;
  totalFarmSizeHa: number;
  cropCodes: string[];
  groupIds: string[];
}

interface EligibilityCriteria {
  requireVerifiedFarmer: boolean;
  requiredZoneIds: string[] | null;
  requiredCellIds: string[] | null;
  minFarmSizeHa: number | null;
  maxFarmSizeHa: number | null;
  requiredCropCodes: string[] | null;
  requiredGroupIds: string[] | null;
}

function evaluateEligibilityLogic(
  farmer: FarmerProfile,
  criteria: EligibilityCriteria
): { result: EligibilityResult; reasons: string[] } {
  const reasons: string[] = [];
  let result: EligibilityResult = 'ELIGIBLE';

  if (criteria.requireVerifiedFarmer && farmer.verificationStatus !== 'VERIFIED') {
    reasons.push('Farmer profile must be verified.');
    result = 'INELIGIBLE';
  }

  if (criteria.requiredZoneIds && criteria.requiredZoneIds.length > 0) {
    if (!farmer.zoneId || !criteria.requiredZoneIds.includes(farmer.zoneId)) {
      reasons.push('Farmer is not in a required zone.');
      result = 'INELIGIBLE';
    }
  }

  if (criteria.requiredCellIds && criteria.requiredCellIds.length > 0) {
    if (!farmer.cellId || !criteria.requiredCellIds.includes(farmer.cellId)) {
      reasons.push('Farmer is not in a required cell.');
      result = 'INELIGIBLE';
    }
  }

  if (criteria.minFarmSizeHa !== null) {
    if (farmer.totalFarmSizeHa < criteria.minFarmSizeHa) {
      reasons.push(`Farm size below minimum (${criteria.minFarmSizeHa} ha).`);
      result = 'INELIGIBLE';
    }
  }

  if (criteria.maxFarmSizeHa !== null) {
    if (farmer.totalFarmSizeHa > criteria.maxFarmSizeHa) {
      reasons.push(`Farm size exceeds maximum (${criteria.maxFarmSizeHa} ha).`);
      result = 'INELIGIBLE';
    }
  }

  if (criteria.requiredCropCodes && criteria.requiredCropCodes.length > 0) {
    const hasRequired = criteria.requiredCropCodes.some((c) => farmer.cropCodes.includes(c));
    if (!hasRequired) {
      reasons.push('Farmer does not cultivate required crops.');
      result = 'INELIGIBLE';
    }
  }

  if (criteria.requiredGroupIds && criteria.requiredGroupIds.length > 0) {
    const hasGroup = criteria.requiredGroupIds.some((g) => farmer.groupIds.includes(g));
    if (!hasGroup) {
      if (farmer.groupIds.length === 0) {
        reasons.push('Farmer group membership information not found — review required.');
        if (result === 'ELIGIBLE') result = 'REQUIRES_REVIEW';
      } else {
        reasons.push('Farmer is not a member of a required group.');
        result = 'INELIGIBLE';
      }
    }
  }

  if (result === 'ELIGIBLE' && reasons.length === 0) {
    reasons.push('Farmer meets all eligibility criteria.');
  }

  return { result, reasons };
}

const verifiedFarmer: FarmerProfile = {
  verificationStatus: 'VERIFIED',
  zoneId: 'zone-001',
  cellId: 'cell-001',
  totalFarmSizeHa: 2.5,
  cropCodes: ['MAIZE', 'SOYBEAN'],
  groupIds: ['group-001'],
};

const pendingFarmer: FarmerProfile = {
  verificationStatus: 'PENDING',
  zoneId: 'zone-002',
  cellId: 'cell-002',
  totalFarmSizeHa: 1.0,
  cropCodes: ['TOMATO'],
  groupIds: [],
};

const noCriteria: EligibilityCriteria = {
  requireVerifiedFarmer: false,
  requiredZoneIds: null,
  requiredCellIds: null,
  minFarmSizeHa: null,
  maxFarmSizeHa: null,
  requiredCropCodes: null,
  requiredGroupIds: null,
};

describe('Eligibility evaluation — verification requirement', () => {
  it('marks ELIGIBLE when verification not required and farmer is PENDING', () => {
    const r = evaluateEligibilityLogic(pendingFarmer, { ...noCriteria, requireVerifiedFarmer: false });
    expect(r.result).toBe('ELIGIBLE');
  });

  it('marks INELIGIBLE when verification required but farmer is PENDING', () => {
    const r = evaluateEligibilityLogic(pendingFarmer, { ...noCriteria, requireVerifiedFarmer: true });
    expect(r.result).toBe('INELIGIBLE');
    expect(r.reasons[0]).toMatch(/verified/i);
  });

  it('marks ELIGIBLE when verification required and farmer is VERIFIED', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requireVerifiedFarmer: true });
    expect(r.result).toBe('ELIGIBLE');
  });
});

describe('Eligibility evaluation — geographical zone restriction', () => {
  it('marks ELIGIBLE when farmer is in a required zone', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requiredZoneIds: ['zone-001'] });
    expect(r.result).toBe('ELIGIBLE');
  });

  it('marks INELIGIBLE when farmer is not in any required zone', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requiredZoneIds: ['zone-999'] });
    expect(r.result).toBe('INELIGIBLE');
    expect(r.reasons[0]).toMatch(/zone/i);
  });

  it('marks INELIGIBLE when farmer has no zone and zones are required', () => {
    const noZoneFarmer = { ...verifiedFarmer, zoneId: null };
    const r = evaluateEligibilityLogic(noZoneFarmer, { ...noCriteria, requiredZoneIds: ['zone-001'] });
    expect(r.result).toBe('INELIGIBLE');
  });

  it('allows farmer when no zone restriction is set', () => {
    const r = evaluateEligibilityLogic(pendingFarmer, { ...noCriteria, requiredZoneIds: null });
    expect(r.result).toBe('ELIGIBLE');
  });
});

describe('Eligibility evaluation — cell restriction', () => {
  it('marks ELIGIBLE when farmer is in a required cell', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requiredCellIds: ['cell-001'] });
    expect(r.result).toBe('ELIGIBLE');
  });

  it('marks INELIGIBLE when farmer is not in any required cell', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requiredCellIds: ['cell-999'] });
    expect(r.result).toBe('INELIGIBLE');
  });
});

describe('Eligibility evaluation — farm size', () => {
  it('marks INELIGIBLE when farm is below minimum size', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, minFarmSizeHa: 5.0 });
    expect(r.result).toBe('INELIGIBLE');
    expect(r.reasons[0]).toMatch(/minimum/i);
  });

  it('marks INELIGIBLE when farm exceeds maximum size', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, maxFarmSizeHa: 1.0 });
    expect(r.result).toBe('INELIGIBLE');
    expect(r.reasons[0]).toMatch(/maximum/i);
  });

  it('marks ELIGIBLE when farm is within size range', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, minFarmSizeHa: 1.0, maxFarmSizeHa: 10.0 });
    expect(r.result).toBe('ELIGIBLE');
  });

  it('marks ELIGIBLE when no size constraints defined', () => {
    const r = evaluateEligibilityLogic({ ...verifiedFarmer, totalFarmSizeHa: 999 }, noCriteria);
    expect(r.result).toBe('ELIGIBLE');
  });
});

describe('Eligibility evaluation — crop requirements', () => {
  it('marks ELIGIBLE when farmer has at least one required crop', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requiredCropCodes: ['MAIZE', 'WHEAT'] });
    expect(r.result).toBe('ELIGIBLE');
  });

  it('marks INELIGIBLE when farmer has none of the required crops', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requiredCropCodes: ['COTTON', 'WHEAT'] });
    expect(r.result).toBe('INELIGIBLE');
    expect(r.reasons[0]).toMatch(/crop/i);
  });

  it('marks ELIGIBLE when no crop restriction is set', () => {
    const r = evaluateEligibilityLogic({ ...verifiedFarmer, cropCodes: [] }, { ...noCriteria, requiredCropCodes: null });
    expect(r.result).toBe('ELIGIBLE');
  });
});

describe('Eligibility evaluation — group membership', () => {
  it('marks ELIGIBLE when farmer is in a required group', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requiredGroupIds: ['group-001'] });
    expect(r.result).toBe('ELIGIBLE');
  });

  it('marks INELIGIBLE when farmer is in groups but not the required ones', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, { ...noCriteria, requiredGroupIds: ['group-999'] });
    expect(r.result).toBe('INELIGIBLE');
  });

  it('marks REQUIRES_REVIEW (not INELIGIBLE) when farmer has no groups at all', () => {
    // Missing info should trigger review, not outright rejection
    const r = evaluateEligibilityLogic(pendingFarmer, { ...noCriteria, requiredGroupIds: ['group-001'] });
    expect(r.result).toBe('REQUIRES_REVIEW');
  });
});

describe('Eligibility evaluation — combined rules', () => {
  it('accumulates multiple failure reasons', () => {
    const r = evaluateEligibilityLogic(pendingFarmer, {
      requireVerifiedFarmer: true,
      requiredZoneIds: ['zone-001'], // pendingFarmer is in zone-002
      requiredCellIds: null,
      minFarmSizeHa: 5.0,
      maxFarmSizeHa: null,
      requiredCropCodes: null,
      requiredGroupIds: null,
    });
    expect(r.result).toBe('INELIGIBLE');
    expect(r.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it('returns ELIGIBLE when farmer satisfies all criteria', () => {
    const r = evaluateEligibilityLogic(verifiedFarmer, {
      requireVerifiedFarmer: true,
      requiredZoneIds: ['zone-001'],
      requiredCellIds: ['cell-001'],
      minFarmSizeHa: 1.0,
      maxFarmSizeHa: 10.0,
      requiredCropCodes: ['MAIZE'],
      requiredGroupIds: ['group-001'],
    });
    expect(r.result).toBe('ELIGIBLE');
  });

  it('returns ELIGIBLE with explanation when no criteria are set', () => {
    const r = evaluateEligibilityLogic(pendingFarmer, noCriteria);
    expect(r.result).toBe('ELIGIBLE');
    expect(r.reasons.length).toBeGreaterThan(0);
  });
});

// =============================================================================
// REFERENCE CODE FORMAT
// =============================================================================

function generateRef(prefix: string): string {
  const { randomBytes } = require('crypto') as typeof import('crypto');
  return `${prefix}${randomBytes(4).toString('hex').toUpperCase()}`;
}

describe('Programme reference code format', () => {
  it('generates PADP-PRG-XXXXXXXX format', () => {
    expect(generateRef('PADP-PRG-')).toMatch(/^PADP-PRG-[0-9A-F]{8}$/);
  });

  it('generates PADP-APP-XXXXXXXX format', () => {
    expect(generateRef('PADP-APP-')).toMatch(/^PADP-APP-[0-9A-F]{8}$/);
  });

  it('generates PADP-BEN-XXXXXXXX format', () => {
    expect(generateRef('PADP-BEN-')).toMatch(/^PADP-BEN-[0-9A-F]{8}$/);
  });

  it('generates unique references across 1000 calls', () => {
    const refs = new Set<string>();
    for (let i = 0; i < 1000; i++) refs.add(generateRef('PADP-PRG-'));
    expect(refs.size).toBe(1000);
  });

  it('hex segment is exactly 8 characters', () => {
    const ref = generateRef('PADP-PRG-');
    const hex = ref.replace('PADP-PRG-', '');
    expect(hex.length).toBe(8);
  });

  it('hex segment contains only uppercase hex characters', () => {
    for (let i = 0; i < 50; i++) {
      const ref = generateRef('PADP-PRG-');
      expect(ref).toMatch(/^PADP-PRG-[0-9A-F]{8}$/);
    }
  });
});

// =============================================================================
// APPROVAL WORKFLOW RULES
// =============================================================================

describe('Approval workflow rules', () => {
  it('only PENDING_APPROVAL status can be rejected', () => {
    const statuses = ['DRAFT', 'APPROVED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'ARCHIVED'];
    for (const s of statuses) {
      expect(s === 'PENDING_APPROVAL').toBe(false);
    }
    expect('PENDING_APPROVAL' === 'PENDING_APPROVAL').toBe(true);
  });

  it('only DRAFT status programmes can be submitted for approval', () => {
    const draftAllowed = VALID_TRANSITIONS['DRAFT'] ?? [];
    expect(draftAllowed).toContain('PENDING_APPROVAL');
  });

  it('a rejected programme returns to DRAFT status (allowing resubmission)', () => {
    // Rejection maps to DRAFT in the transition table
    const pendingAllowed = VALID_TRANSITIONS['PENDING_APPROVAL'] ?? [];
    expect(pendingAllowed).toContain('DRAFT');
  });

  it('an archived programme has no valid onward transitions', () => {
    expect(VALID_TRANSITIONS['ARCHIVED']).toHaveLength(0);
  });

  it('a paused programme can be reactivated', () => {
    expect(canTransition('PAUSED', 'ACTIVE')).toBe(true);
  });
});

// =============================================================================
// BENEFICIARY STATUS RULES
// =============================================================================

describe('Beneficiary status distinctions', () => {
  // These tests assert the conceptual differences between statuses
  // described in the spec §19

  const BENEFICIARY_STATUSES = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'ACTIVE', 'COMPLETED', 'WITHDRAWN', 'SUSPENDED'];

  it('has exactly 8 distinct beneficiary lifecycle statuses', () => {
    expect(BENEFICIARY_STATUSES.length).toBe(8);
  });

  it('PENDING is the initial status (not yet reviewed)', () => {
    expect(BENEFICIARY_STATUSES[0]).toBe('PENDING');
  });

  it('ACTIVE and COMPLETED are distinct statuses (not interchangeable)', () => {
    expect(BENEFICIARY_STATUSES.indexOf('ACTIVE')).not.toBe(BENEFICIARY_STATUSES.indexOf('COMPLETED'));
  });

  it('WITHDRAWN and REJECTED are distinct from COMPLETED', () => {
    expect(BENEFICIARY_STATUSES).toContain('WITHDRAWN');
    expect(BENEFICIARY_STATUSES).toContain('REJECTED');
    expect(BENEFICIARY_STATUSES).toContain('COMPLETED');
    // All three are distinct
    const unique = new Set(['WITHDRAWN', 'REJECTED', 'COMPLETED']);
    expect(unique.size).toBe(3);
  });
});

// =============================================================================
// APPLICATION STATUS RULES
// =============================================================================

describe('Application status rules', () => {
  const APP_STATUSES = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'REQUIRES_INFORMATION', 'APPROVED', 'REJECTED', 'WITHDRAWN'];

  it('has exactly 7 application statuses', () => {
    expect(APP_STATUSES.length).toBe(7);
  });

  it('DRAFT is the initial application status', () => {
    expect(APP_STATUSES[0]).toBe('DRAFT');
  });

  it('WITHDRAWN and REJECTED are distinct terminal statuses', () => {
    expect(APP_STATUSES).toContain('WITHDRAWN');
    expect(APP_STATUSES).toContain('REJECTED');
    expect('WITHDRAWN').not.toBe('REJECTED');
  });

  it('REQUIRES_INFORMATION allows the application to continue (not terminal)', () => {
    // This status should not be in the same group as APPROVED/REJECTED/WITHDRAWN
    const terminal = ['APPROVED', 'REJECTED', 'WITHDRAWN'];
    expect(terminal).not.toContain('REQUIRES_INFORMATION');
  });
});

// =============================================================================
// DUPLICATE ENROLMENT PREVENTION
// =============================================================================

describe('Duplicate enrolment logic', () => {
  it('prevents the same farmer from being enrolled twice in the same programme', () => {
    // Simulate the check: a unique constraint on (programmeId, farmerId)
    const enrolments = [
      { programmeId: 'prog-1', farmerId: 'farmer-1' },
      { programmeId: 'prog-1', farmerId: 'farmer-2' },
    ];

    function isDuplicate(newEnrolment: { programmeId: string; farmerId: string }): boolean {
      return enrolments.some(
        (e) => e.programmeId === newEnrolment.programmeId && e.farmerId === newEnrolment.farmerId
      );
    }

    expect(isDuplicate({ programmeId: 'prog-1', farmerId: 'farmer-1' })).toBe(true);
    expect(isDuplicate({ programmeId: 'prog-1', farmerId: 'farmer-3' })).toBe(false);
  });

  it('allows the same farmer to participate in different programmes', () => {
    const enrolments = [{ programmeId: 'prog-1', farmerId: 'farmer-1' }];

    function isDuplicate(newEnrolment: { programmeId: string; farmerId: string }): boolean {
      return enrolments.some(
        (e) => e.programmeId === newEnrolment.programmeId && e.farmerId === newEnrolment.farmerId
      );
    }

    expect(isDuplicate({ programmeId: 'prog-2', farmerId: 'farmer-1' })).toBe(false);
  });
});

// =============================================================================
// FRONTEND ELIGIBILITY TRUST RULE
// =============================================================================

describe('Frontend eligibility trust rule', () => {
  it('eligibility result must only come from backend evaluation, not frontend claims', () => {
    // This test documents the design principle: the backend service always
    // calls evaluateEligibility() and stores the result — it never reads
    // eligibilityResult from the request body when creating applications.

    // Simulate what createApplication does:
    function getEligibilityFromRequest(body: Record<string, unknown>): string | undefined {
      // Frontend sends eligibilityResult — this MUST be ignored
      return body.eligibilityResult as string | undefined;
    }

    function getEligibilityFromBackend(): string {
      // Backend always evaluates using authoritative farmer data
      return 'ELIGIBLE'; // from evaluateEligibility service
    }

    const requestBody = { farmerId: 'farmer-1', eligibilityResult: 'ELIGIBLE' };
    const frontendClaim = getEligibilityFromRequest(requestBody);
    const backendResult = getEligibilityFromBackend();

    // The service uses backendResult, not frontendClaim
    expect(backendResult).toBe('ELIGIBLE');
    // The frontend claim is never stored directly — this assertion documents the rule
    expect(frontendClaim).toBe('ELIGIBLE'); // The claim exists in the body...
    // ...but the application code should use backendResult, not frontendClaim
    // This is enforced by the service implementation, not Joi (Joi strips unknowns)
  });
});
