import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APPLIED_FILTERS,
  filtersToSearchParams,
  isDefaultPendingFilters,
  parseFiltersFromSearchParams,
  validateDraftFilters,
} from './filters';

describe('filters', () => {
  it('defaults to pending when no URL params', () => {
    const result = parseFiltersFromSearchParams(new URLSearchParams());
    expect(result.filters).toEqual(DEFAULT_APPLIED_FILTERS);
  });

  it('serializes applied filters to URL params', () => {
    const params = filtersToSearchParams({
      status: 'approved',
      distribuidor_id: 'dist_001',
      amount_min_cents: 100000,
    });

    expect(params.get('status')).toBe('approved');
    expect(params.get('distribuidor_id')).toBe('dist_001');
    expect(params.get('amount_min_cents')).toBe('100000');
    expect(params.get('amount_max_cents')).toBeNull();
  });

  it('omits status for all statuses', () => {
    const result = validateDraftFilters({
      status: 'all',
      distribuidor_id: '',
      amount_min_mxn: '',
      amount_max_mxn: '',
    });

    expect(result.valid).toBe(true);
    expect(result.applied?.status).toBeUndefined();
  });

  it('detects inverted amount range', () => {
    const result = validateDraftFilters({
      status: 'pending',
      distribuidor_id: '',
      amount_min_mxn: '2000',
      amount_max_mxn: '1000',
    });

    expect(result.valid).toBe(false);
    expect(result.errors.amount_max_mxn).toMatch(/máximo/i);
  });

  it('converts MXN draft values to centavos', () => {
    const result = validateDraftFilters({
      status: 'pending',
      distribuidor_id: 'dist_001',
      amount_min_mxn: '1000.5',
      amount_max_mxn: '',
    });

    expect(result.valid).toBe(true);
    expect(result.applied).toEqual({
      status: 'pending',
      distribuidor_id: 'dist_001',
      amount_min_cents: 100050,
    });
  });

  it('identifies default pending filters', () => {
    expect(isDefaultPendingFilters({ status: 'pending' })).toBe(true);
    expect(isDefaultPendingFilters({ status: 'approved' })).toBe(false);
  });

  it('normalizes invalid URL status', () => {
    const result = parseFiltersFromSearchParams(new URLSearchParams('status=invalid'));
    expect(result.filters.status).toBe('pending');
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});
