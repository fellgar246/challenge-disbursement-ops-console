import { describe, expect, it } from 'vitest';
import { parseMxnToCents } from './amount';

describe('parseMxnToCents', () => {
  it('returns undefined for empty input', () => {
    expect(parseMxnToCents('')).toEqual({ success: true, cents: undefined });
    expect(parseMxnToCents('   ')).toEqual({ success: true, cents: undefined });
  });

  it('converts valid MXN amounts to centavos', () => {
    expect(parseMxnToCents('0')).toEqual({ success: true, cents: 0 });
    expect(parseMxnToCents('1')).toEqual({ success: true, cents: 100 });
    expect(parseMxnToCents('1.5')).toEqual({ success: true, cents: 150 });
    expect(parseMxnToCents('1.50')).toEqual({ success: true, cents: 150 });
    expect(parseMxnToCents('1000')).toEqual({ success: true, cents: 100000 });
    expect(parseMxnToCents('1000.01')).toEqual({ success: true, cents: 100001 });
    expect(parseMxnToCents('1000.5')).toEqual({ success: true, cents: 100050 });
    expect(parseMxnToCents('1000.50')).toEqual({ success: true, cents: 100050 });
  });

  it('rejects invalid values', () => {
    expect(parseMxnToCents('-1').success).toBe(false);
    expect(parseMxnToCents('1.001').success).toBe(false);
    expect(parseMxnToCents('abc').success).toBe(false);
    expect(parseMxnToCents('1,000').success).toBe(false);
    expect(parseMxnToCents('.').success).toBe(false);
  });
});
