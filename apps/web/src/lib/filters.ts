import type { DisbursementStatus } from '@disbursement-ops/shared';
import { DisbursementStatusSchema } from '@disbursement-ops/shared';
import { parseMxnToCents } from './amount';

export type StatusFilterValue = DisbursementStatus | 'all';

export type AppliedFilters = {
  status?: DisbursementStatus;
  distribuidor_id?: string;
  amount_min_cents?: number;
  amount_max_cents?: number;
};

export type DraftFilters = {
  status: StatusFilterValue;
  distribuidor_id: string;
  amount_min_mxn: string;
  amount_max_mxn: string;
};

export const DEFAULT_APPLIED_FILTERS: AppliedFilters = {
  status: 'pending',
};

export const DEFAULT_DRAFT_FILTERS: DraftFilters = {
  status: 'pending',
  distribuidor_id: '',
  amount_min_mxn: '',
  amount_max_mxn: '',
};

export function appliedFiltersToDraft(applied: AppliedFilters): DraftFilters {
  return {
    status: applied.status ?? 'all',
    distribuidor_id: applied.distribuidor_id ?? '',
    amount_min_mxn:
      applied.amount_min_cents !== undefined
        ? String(applied.amount_min_cents / 100)
        : '',
    amount_max_mxn:
      applied.amount_max_cents !== undefined
        ? String(applied.amount_max_cents / 100)
        : '',
  };
}

export function validateDraftFilters(draft: DraftFilters): {
  valid: boolean;
  errors: Partial<Record<keyof DraftFilters, string>>;
  applied?: AppliedFilters;
} {
  const errors: Partial<Record<keyof DraftFilters, string>> = {};

  const minResult = parseMxnToCents(draft.amount_min_mxn);
  if (!minResult.success) {
    errors.amount_min_mxn = minResult.error;
  }

  const maxResult = parseMxnToCents(draft.amount_max_mxn);
  if (!maxResult.success) {
    errors.amount_max_mxn = maxResult.error;
  }

  if (minResult.success && maxResult.success) {
    const min = minResult.cents;
    const max = maxResult.cents;
    if (min !== undefined && max !== undefined && min > max) {
      errors.amount_max_mxn = 'El monto máximo debe ser mayor o igual al mínimo.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const applied: AppliedFilters = {};

  if (draft.status !== 'all') {
    applied.status = draft.status;
  }

  const distribuidor = draft.distribuidor_id.trim();
  if (distribuidor) {
    applied.distribuidor_id = distribuidor;
  }

  if (minResult.success && minResult.cents !== undefined) {
    applied.amount_min_cents = minResult.cents;
  }

  if (maxResult.success && maxResult.cents !== undefined) {
    applied.amount_max_cents = maxResult.cents;
  }

  return { valid: true, errors, applied };
}

export function parseFiltersFromSearchParams(
  params: URLSearchParams,
): { filters: AppliedFilters; warnings: string[] } {
  const warnings: string[] = [];
  const filters: AppliedFilters = { ...DEFAULT_APPLIED_FILTERS };

  const status = params.get('status');
  if (status === null) {
    return { filters, warnings };
  }

  if (status === '') {
    delete filters.status;
    return { filters, warnings };
  }

  const parsedStatus = DisbursementStatusSchema.safeParse(status);
  if (parsedStatus.success) {
    filters.status = parsedStatus.data;
  } else {
    warnings.push('Estado inválido en la URL; se usará pendientes.');
  }

  const distribuidor = params.get('distribuidor_id');
  if (distribuidor !== null && distribuidor.trim() !== '') {
    filters.distribuidor_id = distribuidor.trim();
  }

  const minParam = params.get('amount_min_cents');
  if (minParam !== null && minParam.trim() !== '') {
    const min = Number(minParam);
    if (Number.isSafeInteger(min) && min >= 0) {
      filters.amount_min_cents = min;
    } else {
      warnings.push('Monto mínimo inválido en la URL; se omitirá.');
    }
  }

  const maxParam = params.get('amount_max_cents');
  if (maxParam !== null && maxParam.trim() !== '') {
    const max = Number(maxParam);
    if (Number.isSafeInteger(max) && max >= 0) {
      filters.amount_max_cents = max;
    } else {
      warnings.push('Monto máximo inválido en la URL; se omitirá.');
    }
  }

  if (
    filters.amount_min_cents !== undefined &&
    filters.amount_max_cents !== undefined &&
    filters.amount_min_cents > filters.amount_max_cents
  ) {
    delete filters.amount_min_cents;
    delete filters.amount_max_cents;
    warnings.push('Rango de montos inválido en la URL; se omitirá.');
  }

  return { filters, warnings };
}

export function filtersToSearchParams(filters: AppliedFilters): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.status) {
    params.set('status', filters.status);
  }

  if (filters.distribuidor_id) {
    params.set('distribuidor_id', filters.distribuidor_id);
  }

  if (filters.amount_min_cents !== undefined) {
    params.set('amount_min_cents', String(filters.amount_min_cents));
  }

  if (filters.amount_max_cents !== undefined) {
    params.set('amount_max_cents', String(filters.amount_max_cents));
  }

  return params;
}

export function isDefaultPendingFilters(filters: AppliedFilters): boolean {
  return (
    filters.status === 'pending' &&
    !filters.distribuidor_id &&
    filters.amount_min_cents === undefined &&
    filters.amount_max_cents === undefined
  );
}

export function serializeFiltersKey(filters: AppliedFilters): string {
  return JSON.stringify({
    status: filters.status ?? null,
    distribuidor_id: filters.distribuidor_id ?? null,
    amount_min_cents: filters.amount_min_cents ?? null,
    amount_max_cents: filters.amount_max_cents ?? null,
  });
}
