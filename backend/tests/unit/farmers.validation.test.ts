/**
 * tests/unit/farmers.validation.test.ts
 *
 * Unit tests for the Phase 5 Joi validation schemas.
 */

import {
  createFarmerSchema,
  updateFarmerSchema,
  createFarmSchema,
  verifyFarmerSchema,
  checkDuplicatesSchema,
  farmerQuerySchema,
} from '../../src/modules/farmers/farmers.validation';

const VALID_UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

describe('createFarmerSchema', () => {
  const validBase = {
    firstName: 'John',
    lastName: 'Doe',
    cellId: VALID_UUID,
  };

  it('accepts minimal valid input (name + cellId only)', () => {
    const { error } = createFarmerSchema.validate(validBase);
    expect(error).toBeUndefined();
  });

  it('accepts registration without phone number', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, phoneNumber: undefined });
    expect(error).toBeUndefined();
  });

  it('accepts registration without email', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, email: undefined });
    expect(error).toBeUndefined();
  });

  it('accepts registration without national ID', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, nationalIdNumber: undefined });
    expect(error).toBeUndefined();
  });

  it('requires firstName', () => {
    const { error } = createFarmerSchema.validate({ lastName: 'Doe', cellId: VALID_UUID });
    expect(error).toBeDefined();
    expect(error?.details[0].path).toContain('firstName');
  });

  it('requires lastName', () => {
    const { error } = createFarmerSchema.validate({ firstName: 'John', cellId: VALID_UUID });
    expect(error).toBeDefined();
    expect(error?.details[0].path).toContain('lastName');
  });

  it('requires cellId', () => {
    const { error } = createFarmerSchema.validate({ firstName: 'John', lastName: 'Doe' });
    expect(error).toBeDefined();
    expect(error?.details[0].path).toContain('cellId');
  });

  it('rejects an invalid cellId (not a UUID)', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, cellId: 'not-a-uuid' });
    expect(error).toBeDefined();
  });

  it('rejects an invalid Nigerian phone number', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, phoneNumber: '1234567890' });
    expect(error).toBeDefined();
    expect(error?.details[0].message).toContain('Nigerian mobile number');
  });

  it('accepts a valid Nigerian phone number (08XX format)', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, phoneNumber: '08012345678' });
    expect(error).toBeUndefined();
  });

  it('accepts a valid Nigerian phone number (+234 format)', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, phoneNumber: '+2348012345678' });
    expect(error).toBeUndefined();
  });

  it('rejects an invalid email', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, email: 'not-an-email' });
    expect(error).toBeDefined();
  });

  it('strips unknown fields (mass-assignment prevention)', () => {
    // The validate() middleware passes { stripUnknown: true } — simulate that here
    const { value, error } = createFarmerSchema.validate(
      {
        firstName: 'Jane',
        lastName: 'Doe',
        cellId: VALID_UUID,
        farmerCode: 'PADP-FRM-HACKER',
        registeredById: 'some-user-id',
      },
      { stripUnknown: true }
    );
    expect(error).toBeUndefined();
    expect((value as Record<string, unknown>)['farmerCode']).toBeUndefined();
    expect((value as Record<string, unknown>)['registeredById']).toBeUndefined();
  });

  it('rejects firstName that is too long', () => {
    const { error } = createFarmerSchema.validate({ ...validBase, firstName: 'A'.repeat(101) });
    expect(error).toBeDefined();
  });

  it('defaults registrationStatus to PENDING_REVIEW', () => {
    const { value } = createFarmerSchema.validate(validBase);
    expect((value as Record<string, unknown>)['registrationStatus']).toBe('PENDING_REVIEW');
  });

  it('defaults acknowledgeDuplicate to false', () => {
    const { value } = createFarmerSchema.validate(validBase);
    expect((value as Record<string, unknown>)['acknowledgeDuplicate']).toBe(false);
  });
});

describe('updateFarmerSchema', () => {
  it('accepts a partial update (one field only)', () => {
    const { error } = updateFarmerSchema.validate({ firstName: 'Jane' });
    expect(error).toBeUndefined();
  });

  it('rejects an empty update (requires at least one field)', () => {
    const { error } = updateFarmerSchema.validate({});
    expect(error).toBeDefined();
  });

  it('strips unknown fields', () => {
    const { value } = updateFarmerSchema.validate(
      { firstName: 'Jane', farmerCode: 'HACK' },
      { stripUnknown: true }
    );
    expect((value as Record<string, unknown>)['farmerCode']).toBeUndefined();
  });
});

describe('createFarmSchema', () => {
  it('accepts an empty farm (all optional)', () => {
    const { error } = createFarmSchema.validate({});
    expect(error).toBeUndefined();
  });

  it('accepts a farm with valid GPS coordinates', () => {
    const { error } = createFarmSchema.validate({ gpsLatitude: 9.0558, gpsLongitude: 7.4989 });
    expect(error).toBeUndefined();
  });

  it('rejects GPS latitude out of range', () => {
    const { error } = createFarmSchema.validate({ gpsLatitude: 100 });
    expect(error).toBeDefined();
  });

  it('rejects negative land size', () => {
    const { error } = createFarmSchema.validate({ landSizeHa: -1 });
    expect(error).toBeDefined();
  });

  it('defaults landSizeUnit to HECTARES', () => {
    const { value } = createFarmSchema.validate({ name: 'Test Farm' });
    expect((value as Record<string, unknown>)['landSizeUnit']).toBe('HECTARES');
  });

  it('accepts valid landSizeUnit values', () => {
    for (const unit of ['HECTARES', 'ACRES', 'PLOTS', 'OTHER']) {
      const { error } = createFarmSchema.validate({ landSizeUnit: unit });
      expect(error).toBeUndefined();
    }
  });
});

describe('verifyFarmerSchema', () => {
  it('accepts VERIFIED decision', () => {
    const { error } = verifyFarmerSchema.validate({ decision: 'VERIFIED' });
    expect(error).toBeUndefined();
  });

  it('requires rejectionReason when decision is REJECTED', () => {
    const { error } = verifyFarmerSchema.validate({ decision: 'REJECTED' });
    expect(error).toBeDefined();
  });

  it('accepts REJECTED with rejectionReason', () => {
    const { error } = verifyFarmerSchema.validate({
      decision: 'REJECTED',
      rejectionReason: 'Incomplete information provided',
    });
    expect(error).toBeUndefined();
  });

  it('requires correctionNotes when decision is REQUIRES_CORRECTION', () => {
    const { error } = verifyFarmerSchema.validate({ decision: 'REQUIRES_CORRECTION' });
    expect(error).toBeDefined();
  });

  it('rejects an unknown decision value', () => {
    const { error } = verifyFarmerSchema.validate({ decision: 'APPROVE' });
    expect(error).toBeDefined();
  });
});

describe('checkDuplicatesSchema', () => {
  it('requires firstName and lastName', () => {
    const { error } = checkDuplicatesSchema.validate({});
    expect(error).toBeDefined();
  });

  it('accepts minimal input', () => {
    const { error } = checkDuplicatesSchema.validate({ firstName: 'John', lastName: 'Doe' });
    expect(error).toBeUndefined();
  });

  it('accepts full input with all optional fields', () => {
    const { error } = checkDuplicatesSchema.validate({
      firstName: 'John',
      lastName: 'Doe',
      phoneNumber: '08012345678',
      nationalIdNumber: 'AB12345678',
      cellId: VALID_UUID,
      dateOfBirth: '1990-01-01',
    });
    expect(error).toBeUndefined();
  });
});

describe('farmerQuerySchema', () => {
  it('provides defaults for page and pageSize', () => {
    const { value } = farmerQuerySchema.validate({});
    expect((value as Record<string, unknown>)['page']).toBe(1);
    expect((value as Record<string, unknown>)['pageSize']).toBe(20);
  });

  it('rejects pageSize above 100', () => {
    const { error } = farmerQuerySchema.validate({ pageSize: 101 });
    expect(error).toBeDefined();
  });

  it('accepts valid verificationStatus filter', () => {
    const { error } = farmerQuerySchema.validate({ verificationStatus: 'VERIFIED' });
    expect(error).toBeUndefined();
  });

  it('rejects an invalid verificationStatus', () => {
    const { error } = farmerQuerySchema.validate({ verificationStatus: 'APPROVED' });
    expect(error).toBeDefined();
  });

  it('strips unknown query fields', () => {
    const { value } = farmerQuerySchema.validate(
      { unknownFilter: 'hack' },
      { stripUnknown: true }
    );
    expect((value as Record<string, unknown>)['unknownFilter']).toBeUndefined();
  });
});
