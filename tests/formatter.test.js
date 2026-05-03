import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { formatIndianNumber, formatINR } from '../js/formatter.js';

describe('Property 11: Indian number formatting round-trip structure', () => {
  it('round-trip: removing commas from formatIndianNumber yields the original number', () => {
    fc.assert(
      fc.property(
        fc.nat({ max: 999_999_999_999 }),
        (n) => {
          const formatted = formatIndianNumber(n);
          const parsed = Number(formatted.replace(/,/g, ''));
          expect(parsed).toBe(n);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('last group before any comma contains exactly 3 digits', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1000, max: 999_999_999_999 }),
        (n) => {
          const formatted = formatIndianNumber(n);
          const groups = formatted.split(',');
          const lastGroup = groups[groups.length - 1];
          expect(lastGroup).toHaveLength(3);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('all groups except the first and last contain exactly 2 digits, and the first group has 1 or 2 digits', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100_000, max: 999_999_999_999 }),
        (n) => {
          const formatted = formatIndianNumber(n);
          const groups = formatted.split(',');
          // First group: 1 or 2 digits (leading group)
          expect(groups[0].length).toBeGreaterThanOrEqual(1);
          expect(groups[0].length).toBeLessThanOrEqual(2);
          // Middle groups (if any): exactly 2 digits each
          for (let i = 1; i < groups.length - 1; i++) {
            expect(groups[i]).toHaveLength(2);
          }
          // Last group: already tested as 3 digits in another test
        }
      ),
      { numRuns: 200 }
    );
  });

  it('numbers with 3 or fewer digits have no commas', () => {
    fc.assert(
      fc.property(
        fc.nat({ max: 999 }),
        (n) => {
          const formatted = formatIndianNumber(n);
          expect(formatted).not.toContain(',');
          expect(formatted).toBe(String(n));
        }
      ),
      { numRuns: 100 }
    );
  });

  it('formatINR prefixes with ₹ and matches formatIndianNumber', () => {
    fc.assert(
      fc.property(
        fc.nat({ max: 999_999_999_999 }),
        (n) => {
          expect(formatINR(n)).toBe('₹' + formatIndianNumber(n));
        }
      ),
      { numRuns: 100 }
    );
  });
});
