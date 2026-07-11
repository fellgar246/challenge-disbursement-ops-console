import { describe, expect, it } from 'vitest';
import {
  ListDisbursementsQuerySchema,
  RejectDisbursementBodySchema,
} from './index';

describe('ListDisbursementsQuerySchema', () => {
  it('rejects amount_min_cents greater than amount_max_cents', () => {
    const result = ListDisbursementsQuerySchema.safeParse({
      amount_min_cents: 5000,
      amount_max_cents: 1000,
    });

    expect(result.success).toBe(false);
  });

  it('defaults limit to 50', () => {
    const result = ListDisbursementsQuerySchema.parse({});
    expect(result.limit).toBe(50);
  });
});

describe('RejectDisbursementBodySchema', () => {
  it('trims reject reason before validation', () => {
    const result = RejectDisbursementBodySchema.parse({
      reject_reason: '  valid reason  ',
    });

    expect(result.reject_reason).toBe('valid reason');
  });
});
