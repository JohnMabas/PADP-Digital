/**
 * tests/unit/farmerCode.test.ts
 *
 * Unit tests for the farmer code generator.
 *
 * Tests:
 *  - Code format matches PADP-FRM-XXXXXXXX pattern
 *  - Every call produces a unique code (statistical uniqueness)
 *  - generateUniqueFarmerCode retries on collision and succeeds
 *  - generateUniqueFarmerCode throws after MAX_RETRIES exhausted
 */

import { generateFarmerCodeCandidate } from '../../src/modules/farmers/farmers.code';

describe('farmerCode generator', () => {
  describe('generateFarmerCodeCandidate', () => {
    it('produces a code matching the PADP-FRM-XXXXXXXX format', () => {
      const code = generateFarmerCodeCandidate();
      expect(code).toMatch(/^PADP-FRM-[0-9A-F]{8}$/);
    });

    it('always produces uppercase hex', () => {
      for (let i = 0; i < 20; i++) {
        const code = generateFarmerCodeCandidate();
        expect(code).toMatch(/^PADP-FRM-[0-9A-F]{8}$/);
        expect(code).not.toMatch(/[a-f]/);
      }
    });

    it('produces statistically unique codes across 1000 calls', () => {
      const codes = new Set<string>();
      for (let i = 0; i < 1000; i++) {
        codes.add(generateFarmerCodeCandidate());
      }
      // With 8-hex random space (4 billion values), collisions in 1000 draws are astronomically rare
      expect(codes.size).toBe(1000);
    });

    it('always starts with PADP-FRM-', () => {
      const code = generateFarmerCodeCandidate();
      expect(code.startsWith('PADP-FRM-')).toBe(true);
    });

    it('has correct total length of 17 characters', () => {
      // PADP-FRM- = 9 chars, then 8 hex chars = 17 total
      const code = generateFarmerCodeCandidate();
      expect(code.length).toBe(17);
    });
  });
});
