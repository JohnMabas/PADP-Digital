/**
 * tests/unit/extension.validation.test.ts
 *
 * Unit tests for Phase 6 extension Joi validation schemas.
 */

import {
  createVisitSchema,
  visitStatusSchema,
  createObservationSchema,
  createRecommendationSchema,
  createEnquirySchema,
  assignEnquirySchema,
  respondEnquirySchema,
  createAdvisorySchema,
  reviewAdvisorySchema,
  createFollowUpSchema,
  completeFollowUpSchema,
  rescheduleFollowUpSchema,
  dashboardQuerySchema,
} from '../../src/modules/extension/extension.validation';

const VALID_UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const ANOTHER_UUID = 'b1ffcd00-1d1c-5fg9-cc7e-7cc0ce481b22'.replace('g', 'e'); // valid UUID

describe('createVisitSchema', () => {
  const valid = { farmerId: VALID_UUID, visitDate: '2026-12-15T09:00:00Z' };

  it('accepts minimal valid input', () => {
    const { error } = createVisitSchema.validate(valid);
    expect(error).toBeUndefined();
  });

  it('requires farmerId', () => {
    const { error } = createVisitSchema.validate({ visitDate: '2026-12-15T09:00:00Z' });
    expect(error).toBeDefined();
    expect(error?.details[0].path).toContain('farmerId');
  });

  it('requires visitDate', () => {
    const { error } = createVisitSchema.validate({ farmerId: VALID_UUID });
    expect(error).toBeDefined();
  });

  it('rejects an invalid visitType', () => {
    const { error } = createVisitSchema.validate({ ...valid, visitType: 'SURPRISE' });
    expect(error).toBeDefined();
  });

  it('accepts all valid visitType values', () => {
    for (const t of ['SCHEDULED', 'UNSCHEDULED', 'FOLLOW_UP']) {
      const { error } = createVisitSchema.validate({ ...valid, visitType: t });
      expect(error).toBeUndefined();
    }
  });

  it('defaults visitStatus to PLANNED', () => {
    const { value } = createVisitSchema.validate(valid);
    expect((value as Record<string, unknown>)['visitStatus']).toBe('PLANNED');
  });

  it('strips unknown fields', () => {
    const { value } = createVisitSchema.validate({ ...valid, createdById: 'hack' }, { stripUnknown: true });
    expect((value as Record<string, unknown>)['createdById']).toBeUndefined();
  });
});

describe('visitStatusSchema', () => {
  it('accepts COMPLETED status', () => {
    const { error } = visitStatusSchema.validate({ status: 'COMPLETED' });
    expect(error).toBeUndefined();
  });

  it('requires status field', () => {
    const { error } = visitStatusSchema.validate({});
    expect(error).toBeDefined();
  });

  it('rejects invalid status', () => {
    const { error } = visitStatusSchema.validate({ status: 'DONE' });
    expect(error).toBeDefined();
  });
});

describe('createObservationSchema', () => {
  it('requires category and description', () => {
    expect(createObservationSchema.validate({}).error).toBeDefined();
    expect(createObservationSchema.validate({ category: 'PEST_PROBLEM' }).error).toBeDefined();
    expect(createObservationSchema.validate({ description: 'Some obs' }).error).toBeDefined();
  });

  it('accepts valid observation', () => {
    const { error } = createObservationSchema.validate({
      category: 'CROP_DISEASE',
      description: 'Fungal infection on tomato leaves',
      severity: 'HIGH',
    });
    expect(error).toBeUndefined();
  });

  it('rejects invalid severity', () => {
    const { error } = createObservationSchema.validate({
      category: 'PEST_PROBLEM',
      description: 'Locusts',
      severity: 'EXTREME',
    });
    expect(error).toBeDefined();
  });
});

describe('createRecommendationSchema', () => {
  const valid = {
    farmerId: VALID_UUID,
    category: 'PEST_MANAGEMENT',
    title: 'Apply pesticide',
    recommendation: 'Apply recommended pesticide within 48 hours.',
  };

  it('accepts valid recommendation', () => {
    expect(createRecommendationSchema.validate(valid).error).toBeUndefined();
  });

  it('requires farmerId', () => {
    const { farmerId: _, ...rest } = valid;
    expect(createRecommendationSchema.validate(rest).error).toBeDefined();
  });

  it('requires title and recommendation text', () => {
    expect(createRecommendationSchema.validate({ farmerId: VALID_UUID, category: 'OTHER' }).error).toBeDefined();
  });
});

describe('createEnquirySchema', () => {
  const valid = {
    farmerId: VALID_UUID,
    subject: 'Crop yellowing',
    description: 'My maize leaves are turning yellow. What could be the cause?',
    category: 'CROP_PRODUCTION',
  };

  it('accepts valid enquiry', () => {
    expect(createEnquirySchema.validate(valid).error).toBeUndefined();
  });

  it('defaults priority to NORMAL', () => {
    const { value } = createEnquirySchema.validate(valid);
    expect((value as Record<string, unknown>)['priority']).toBe('NORMAL');
  });

  it('rejects invalid category', () => {
    expect(createEnquirySchema.validate({ ...valid, category: 'MAGIC' }).error).toBeDefined();
  });
});

describe('assignEnquirySchema', () => {
  it('requires assignedToId as UUID', () => {
    expect(assignEnquirySchema.validate({}).error).toBeDefined();
    expect(assignEnquirySchema.validate({ assignedToId: 'not-uuid' }).error).toBeDefined();
    expect(assignEnquirySchema.validate({ assignedToId: VALID_UUID }).error).toBeUndefined();
  });
});

describe('respondEnquirySchema', () => {
  it('requires responseText with minimum 10 chars', () => {
    expect(respondEnquirySchema.validate({ responseText: 'short' }).error).toBeDefined();
    expect(respondEnquirySchema.validate({ responseText: 'This is a valid response with enough characters.' }).error).toBeUndefined();
  });
});

describe('createAdvisorySchema', () => {
  const valid = {
    title: 'Maize Planting Season Advisory',
    content: 'This advisory provides guidance on optimal maize planting practices for the upcoming season.',
  };

  it('accepts valid advisory', () => {
    expect(createAdvisorySchema.validate(valid).error).toBeUndefined();
  });

  it('requires title and content', () => {
    expect(createAdvisorySchema.validate({}).error).toBeDefined();
    expect(createAdvisorySchema.validate({ title: 'Only title' }).error).toBeDefined();
  });

  it('defaults language to en', () => {
    const { value } = createAdvisorySchema.validate(valid);
    expect((value as Record<string, unknown>)['language']).toBe('en');
  });

  it('accepts optional fields', () => {
    const { error } = createAdvisorySchema.validate({
      ...valid,
      category: 'CROP_PRODUCTION',
      targetZones: [VALID_UUID],
      expiresAt: '2027-06-30T00:00:00Z',
    });
    expect(error).toBeUndefined();
  });
});

describe('reviewAdvisorySchema', () => {
  it('accepts APPROVED decision without rejectionReason', () => {
    expect(reviewAdvisorySchema.validate({ decision: 'APPROVED' }).error).toBeUndefined();
  });

  it('requires rejectionReason when decision is REJECTED', () => {
    expect(reviewAdvisorySchema.validate({ decision: 'REJECTED' }).error).toBeDefined();
    expect(reviewAdvisorySchema.validate({ decision: 'REJECTED', rejectionReason: 'Insufficient evidence cited.' }).error).toBeUndefined();
  });

  it('rejects unknown decision values', () => {
    expect(reviewAdvisorySchema.validate({ decision: 'MAYBE' }).error).toBeDefined();
  });
});

describe('createFollowUpSchema', () => {
  it('requires farmerId and scheduledDate', () => {
    expect(createFollowUpSchema.validate({}).error).toBeDefined();
    expect(createFollowUpSchema.validate({ farmerId: VALID_UUID }).error).toBeDefined();
    expect(createFollowUpSchema.validate({ farmerId: VALID_UUID, scheduledDate: '2026-12-20T10:00:00Z' }).error).toBeUndefined();
  });
});

describe('completeFollowUpSchema', () => {
  it('requires outcome with minimum length', () => {
    expect(completeFollowUpSchema.validate({}).error).toBeDefined();
    expect(completeFollowUpSchema.validate({ outcome: 'short' }).error).toBeDefined();
    expect(completeFollowUpSchema.validate({ outcome: 'Farmer was advised on proper fertiliser application techniques.' }).error).toBeUndefined();
  });
});

describe('rescheduleFollowUpSchema', () => {
  it('requires newScheduledDate', () => {
    expect(rescheduleFollowUpSchema.validate({}).error).toBeDefined();
    expect(rescheduleFollowUpSchema.validate({ newScheduledDate: '2026-12-25T10:00:00Z' }).error).toBeUndefined();
  });
});

describe('dashboardQuerySchema', () => {
  it('accepts an empty query (all optional)', () => {
    expect(dashboardQuerySchema.validate({}).error).toBeUndefined();
  });

  it('accepts full filter set', () => {
    const { error } = dashboardQuerySchema.validate({
      zoneId: VALID_UUID,
      blockId: VALID_UUID,
      cellId: VALID_UUID,
      officerId: VALID_UUID,
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
    });
    expect(error).toBeUndefined();
  });

  it('rejects invalid UUID in zoneId', () => {
    expect(dashboardQuerySchema.validate({ zoneId: 'not-a-uuid' }).error).toBeDefined();
  });
});
