/**
 * tests/unit/extension.ref.test.ts
 *
 * Unit tests for the Phase 6 extension reference generators.
 */

import {
  generateAdvisoryRef,
  generateAdvisorySlug,
} from '../../src/modules/extension/extension.ref';

describe('generateAdvisoryRef', () => {
  it('produces a code matching PADP-ADV-XXXXXXXX format', () => {
    const ref = generateAdvisoryRef();
    expect(ref).toMatch(/^PADP-ADV-[0-9A-F]{8}$/);
  });

  it('always produces uppercase hex', () => {
    for (let i = 0; i < 20; i++) {
      expect(generateAdvisoryRef()).toMatch(/^PADP-ADV-[0-9A-F]{8}$/);
    }
  });

  it('produces unique values across 1000 calls', () => {
    const set = new Set<string>();
    for (let i = 0; i < 1000; i++) set.add(generateAdvisoryRef());
    expect(set.size).toBe(1000);
  });
});

describe('generateAdvisorySlug', () => {
  it('lowercases the title', () => {
    const slug = generateAdvisorySlug('MAIZE FARMING TIPS');
    expect(slug).toMatch(/^maize-farming-tips-/);
  });

  it('replaces spaces with hyphens', () => {
    const slug = generateAdvisorySlug('Soil Management Guide');
    expect(slug).toContain('soil-management-guide');
  });

  it('strips special characters', () => {
    const slug = generateAdvisorySlug('Pest & Disease: Prevention!');
    expect(slug).not.toMatch(/[&:!]/);
  });

  it('appends 8 hex chars at the end for uniqueness', () => {
    const slug = generateAdvisorySlug('Test Advisory');
    const parts = slug.split('-');
    const suffix = parts[parts.length - 1];
    expect(suffix).toMatch(/^[0-9a-f]{8}$/);
  });

  it('produces unique slugs for the same title', () => {
    const s1 = generateAdvisorySlug('Same Title');
    const s2 = generateAdvisorySlug('Same Title');
    expect(s1).not.toBe(s2);
  });

  it('truncates very long titles to a reasonable length', () => {
    const longTitle = 'A'.repeat(200);
    const slug = generateAdvisorySlug(longTitle);
    // Should be truncated base + dash + 8 hex chars
    expect(slug.length).toBeLessThan(100);
  });
});
