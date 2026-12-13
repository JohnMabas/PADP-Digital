import { describe, expect, it } from 'vitest';
import { formatDate, truncate } from '@/lib/utils/format';

describe('format utils', () => {
  it('formats valid dates', () => {
    expect(formatDate('2026-12-13T00:00:00.000Z')).toContain('2026');
  });

  it('returns em dash for invalid date', () => {
    expect(formatDate('nope')).toBe('—');
  });

  it('truncates long strings', () => {
    expect(truncate('Plateau Agricultural Development Programme', 10)).toBe('Plateau A…');
  });
});
