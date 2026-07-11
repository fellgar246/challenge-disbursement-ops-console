import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIST_LIMIT,
  ListDisbursementsQuerySchema,
  parseDisbursementIdParam,
  parseListDisbursementsQuery,
  RejectDisbursementBodySchema,
} from './index';

describe('parseListDisbursementsQuery', () => {
  it('uses limit 50 for an empty query', () => {
    const result = parseListDisbursementsQuery({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(50);
    }
  });

  it('accepts a valid status', () => {
    const result = parseListDisbursementsQuery({ status: 'pending' });
    expect(result).toEqual({
      success: true,
      data: { status: 'pending', limit: DEFAULT_LIST_LIMIT },
    });
  });

  it('rejects an invalid status', () => {
    const result = parseListDisbursementsQuery({ status: 'unknown' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['status']).toBeDefined();
    }
  });

  it('accepts the minimum limit', () => {
    const result = parseListDisbursementsQuery({ limit: '1' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(1);
    }
  });

  it('accepts the maximum limit', () => {
    const result = parseListDisbursementsQuery({ limit: '100' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(100);
    }
  });

  it('rejects a decimal limit', () => {
    const result = parseListDisbursementsQuery({ limit: '10.5' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['limit']).toBeDefined();
    }
  });

  it('rejects limit zero', () => {
    const result = parseListDisbursementsQuery({ limit: '0' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['limit']).toBeDefined();
    }
  });

  it('rejects limit greater than 100', () => {
    const result = parseListDisbursementsQuery({ limit: '101' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['limit']).toBeDefined();
    }
  });

  it('accepts a valid minimum amount', () => {
    const result = parseListDisbursementsQuery({ amount_min_cents: '0' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amount_min_cents).toBe(0);
    }
  });

  it('accepts a valid maximum amount', () => {
    const result = parseListDisbursementsQuery({ amount_max_cents: '250000' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amount_max_cents).toBe(250000);
    }
  });

  it('rejects an inverted amount range', () => {
    const result = parseListDisbursementsQuery({
      amount_min_cents: '5000',
      amount_max_cents: '1000',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['amount_min_cents']).toBeDefined();
    }
  });

  it('rejects an empty distributor id', () => {
    const result = parseListDisbursementsQuery({ distribuidor_id: '   ' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['distribuidor_id']).toBeDefined();
    }
  });

  it('rejects non-numeric amount values', () => {
    const result = parseListDisbursementsQuery({ amount_min_cents: 'abc' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['amount_min_cents']).toBeDefined();
    }
  });

  it('does not coerce an empty amount string to zero', () => {
    const result = parseListDisbursementsQuery({ amount_min_cents: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['amount_min_cents']).toBeDefined();
    }
  });

  it('rejects an empty cursor', () => {
    const result = parseListDisbursementsQuery({ cursor: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['cursor']).toBeDefined();
    }
  });

  it('trims distribuidor_id before validation', () => {
    const result = parseListDisbursementsQuery({ distribuidor_id: ' dist_001 ' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.distribuidor_id).toBe('dist_001');
    }
  });
});

describe('ListDisbursementsQuerySchema', () => {
  it('rejects amount_min_cents greater than amount_max_cents', () => {
    const result = ListDisbursementsQuerySchema.safeParse({
      amount_min_cents: 5000,
      amount_max_cents: 1000,
      limit: 50,
    });

    expect(result.success).toBe(false);
  });

  it('defaults limit to 50', () => {
    const result = ListDisbursementsQuerySchema.parse({ limit: 50 });
    expect(result.limit).toBe(50);
  });
});

describe('parseDisbursementIdParam', () => {
  it('accepts a valid disbursement id', () => {
    const result = parseDisbursementIdParam('dsb_abc123');
    expect(result).toEqual({ success: true, data: 'dsb_abc123' });
  });

  it('rejects an invalid disbursement id', () => {
    const result = parseDisbursementIdParam('invalid');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fields['id']).toBeDefined();
    }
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
