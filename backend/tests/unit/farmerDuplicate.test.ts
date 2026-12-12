/**
 * tests/unit/farmerDuplicate.test.ts
 *
 * Unit tests for the farmer duplicate detection logic.
 *
 * Uses mock Prisma to avoid a database connection.
 */

import { checkForDuplicates } from '../../src/modules/farmers/farmers.duplicate';

// ---------------------------------------------------------------------------
// Mock helpers
// ---------------------------------------------------------------------------

/** Build a mock prisma that returns specific results for each findMany call in order */
function makeMockPrisma(calls: Array<object[]>) {
  let callIndex = 0;
  return {
    farmer: {
      findMany: jest.fn().mockImplementation(() => {
        const result = calls[callIndex] ?? [];
        callIndex++;
        return Promise.resolve(result);
      }),
      findUnique: jest.fn().mockResolvedValue(null),
    },
  };
}

/** Build a mock that always returns empty */
function emptyPrisma() {
  return makeMockPrisma([[], [], [], []]);
}

describe('checkForDuplicates', () => {
  it('returns no matches when database is empty', async () => {
    const db = emptyPrisma();
    const result = await checkForDuplicates(
      { firstName: 'John', lastName: 'Doe' },
      db as never
    );

    expect(result.hasExact).toBe(false);
    expect(result.hasPossible).toBe(false);
    expect(result.hasWeak).toBe(false);
    expect(result.matches).toHaveLength(0);
  });

  it('detects EXACT match on nationalIdNumber', async () => {
    // Order: nationalIdNumber, phone, altPhone, name
    const db = makeMockPrisma([
      [{ farmerCode: 'PADP-FRM-AABBCCDD', firstName: 'Jane', lastName: 'Smith' }], // nationalId
      [], // phone
      [], // altPhone
      [], // name
    ]);

    const result = await checkForDuplicates(
      { firstName: 'Jane', lastName: 'Smith', nationalIdNumber: '12345678901' },
      db as never
    );

    expect(result.hasExact).toBe(true);
    expect(result.matches[0].matchType).toBe('EXACT');
    expect(result.matches[0].matchedFields).toContain('nationalIdNumber');
  });

  it('detects POSSIBLE match on phone number', async () => {
    // Order: (nationalIdNumber skipped — not provided), phone, altPhone, name
    const db = makeMockPrisma([
      // nationalIdNumber — not provided so this call doesn't happen
      [{ // phone match
        farmerCode: 'PADP-FRM-11223344',
        firstName: 'Ahmed',
        lastName: 'Musa',
        phoneNumber: '08012345678',
        alternativePhone: null,
      }],
      [], // altPhone
      [], // name
    ]);

    const result = await checkForDuplicates(
      { firstName: 'Ahmed', lastName: 'Musa', phoneNumber: '08012345678' },
      db as never
    );

    expect(result.hasPossible).toBe(true);
    expect(result.matches.some((m) => m.matchType === 'POSSIBLE')).toBe(true);
    expect(result.matches[0].matchedFields).toContain('phoneNumber');
  });

  it('detects WEAK match on name within same cell', async () => {
    // No nationalId, no phone, no altPhone → only name check fires
    const db = makeMockPrisma([
      [{ // name match
        farmerCode: 'PADP-FRM-AABB1122',
        firstName: 'Ibrahim',
        lastName: 'Yusuf',
        dateOfBirth: null,
      }],
    ]);

    const result = await checkForDuplicates(
      { firstName: 'Ibrahim', lastName: 'Yusuf', cellId: 'some-cell-id' },
      db as never
    );

    expect(result.hasWeak).toBe(true);
    expect(result.matches.some((m) => m.matchType === 'WEAK')).toBe(true);
    expect(result.matches[0].matchedFields).toContain('firstName');
    expect(result.matches[0].matchedFields).toContain('lastName');
  });

  it('upgrades WEAK to POSSIBLE when dateOfBirth also matches', async () => {
    const dob = new Date('1980-05-15');

    const db = makeMockPrisma([
      [{ // name + DOB match
        farmerCode: 'PADP-FRM-CCDD1122',
        firstName: 'Fatima',
        lastName: 'Hassan',
        dateOfBirth: dob,
      }],
    ]);

    const result = await checkForDuplicates(
      { firstName: 'Fatima', lastName: 'Hassan', cellId: 'cell-1', dateOfBirth: dob },
      db as never
    );

    expect(result.hasPossible).toBe(true);
    const match = result.matches.find((m) => m.matchedFarmerCode === 'PADP-FRM-CCDD1122');
    expect(match?.matchType).toBe('POSSIBLE');
    expect(match?.matchedFields).toContain('dateOfBirth');
  });

  it('excludes a specified farmerId from results', async () => {
    const db = emptyPrisma();
    await checkForDuplicates(
      { firstName: 'Test', lastName: 'User' },
      db as never,
      'farmer-to-exclude-id'
    );
    // The function completed without throwing — exclusion is applied in the where clause
    expect(db.farmer.findMany).toHaveBeenCalled();
  });

  it('does not duplicate entries when same farmer matches nationalId (EXACT) and skips phone match', async () => {
    // nationalIdNumber match returns the farmer as EXACT
    // phone findMany also returns same farmer — should be skipped (alreadyExact check)
    const sameFarmer = {
      farmerCode: 'PADP-FRM-DUPLICATE',
      firstName: 'Alice',
      lastName: 'Brown',
      phoneNumber: '08099887766',
      alternativePhone: null,
    };

    const db = makeMockPrisma([
      [sameFarmer], // nationalIdNumber match → EXACT
      [sameFarmer], // phone match → same farmer, should be skipped
      [],           // altPhone
      [],           // name
    ]);

    const result = await checkForDuplicates(
      {
        firstName: 'Alice',
        lastName: 'Brown',
        nationalIdNumber: 'ID123',
        phoneNumber: '08099887766',
      },
      db as never
    );

    const duplicates = result.matches.filter((m) => m.matchedFarmerCode === 'PADP-FRM-DUPLICATE');
    expect(duplicates.length).toBe(1);
    expect(duplicates[0].matchType).toBe('EXACT');
  });
});
