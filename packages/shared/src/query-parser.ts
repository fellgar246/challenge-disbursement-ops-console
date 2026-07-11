import { z } from 'zod';
import { DisbursementStatusSchema } from './schemas';

export const DISBURSEMENT_ID_PATTERN = /^dsb_[a-zA-Z0-9]+$/;

export const DisbursementIdSchema = z
  .string()
  .regex(DISBURSEMENT_ID_PATTERN, 'Disbursement id must match dsb_<alphanumeric>');
export type DisbursementId = z.infer<typeof DisbursementIdSchema>;

export const DEFAULT_LIST_LIMIT = 50;
export const MIN_LIST_LIMIT = 1;
export const MAX_LIST_LIMIT = 100;

export type ValidationFieldErrors = Record<string, string>;

export type ParseListDisbursementsQueryResult =
  | {
      success: true;
      data: ListDisbursementsQuery;
    }
  | {
      success: false;
      message: string;
      fields: ValidationFieldErrors;
    };

export const ListDisbursementsQuerySchema = z
  .object({
    status: DisbursementStatusSchema.optional(),
    distribuidor_id: z.string().min(1).optional(),
    amount_min_cents: z.number().int().min(0).optional(),
    amount_max_cents: z.number().int().min(0).optional(),
    limit: z.number().int().min(MIN_LIST_LIMIT).max(MAX_LIST_LIMIT),
    cursor: z.string().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    if (
      value.amount_min_cents !== undefined &&
      value.amount_max_cents !== undefined &&
      value.amount_min_cents > value.amount_max_cents
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'amount_min_cents cannot be greater than amount_max_cents',
        path: ['amount_min_cents'],
      });
    }
  });
export type ListDisbursementsQuery = z.infer<typeof ListDisbursementsQuerySchema>;

function readSingleQueryValue(
  raw: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = raw[key];
  if (value === undefined) {
    return undefined;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return undefined;
    }

    const first = value[0];
    return typeof first === 'string' ? first : String(first);
  }

  return typeof value === 'string' ? value : String(value);
}

function parseOptionalStatus(
  raw: Record<string, unknown>,
  fields: ValidationFieldErrors,
): 'pending' | 'approved' | 'rejected' | undefined {
  const value = readSingleQueryValue(raw, 'status');
  if (value === undefined) {
    return undefined;
  }

  const parsed = DisbursementStatusSchema.safeParse(value);
  if (!parsed.success) {
    fields['status'] = 'must be one of pending, approved, rejected';
    return undefined;
  }

  return parsed.data;
}

function parseOptionalDistribuidorId(
  raw: Record<string, unknown>,
  fields: ValidationFieldErrors,
): string | undefined {
  const value = readSingleQueryValue(raw, 'distribuidor_id');
  if (value === undefined) {
    return undefined;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    fields['distribuidor_id'] = 'must not be empty';
    return undefined;
  }

  return trimmed;
}

function parseOptionalNonNegativeInteger(
  raw: Record<string, unknown>,
  key: string,
  fields: ValidationFieldErrors,
): number | undefined {
  const value = readSingleQueryValue(raw, key);
  if (value === undefined) {
    return undefined;
  }

  if (value.trim() === '') {
    fields[key] = 'must be a non-negative integer';
    return undefined;
  }

  if (!/^-?\d+$/.test(value.trim())) {
    fields[key] = 'must be a non-negative integer';
    return undefined;
  }

  const parsed = Number(value.trim());
  if (!Number.isSafeInteger(parsed)) {
    fields[key] = 'must be a safe integer';
    return undefined;
  }

  if (parsed < 0) {
    fields[key] = 'must be greater than or equal to 0';
    return undefined;
  }

  return parsed;
}

function parseLimit(raw: Record<string, unknown>, fields: ValidationFieldErrors): number {
  const value = readSingleQueryValue(raw, 'limit');
  if (value === undefined) {
    return DEFAULT_LIST_LIMIT;
  }

  if (value.trim() === '') {
    fields['limit'] = 'must be an integer between 1 and 100';
    return DEFAULT_LIST_LIMIT;
  }

  if (!/^-?\d+$/.test(value.trim())) {
    fields['limit'] = 'must be an integer between 1 and 100';
    return DEFAULT_LIST_LIMIT;
  }

  const parsed = Number(value.trim());
  if (!Number.isSafeInteger(parsed)) {
    fields['limit'] = 'must be an integer between 1 and 100';
    return DEFAULT_LIST_LIMIT;
  }

  if (parsed < MIN_LIST_LIMIT || parsed > MAX_LIST_LIMIT) {
    fields['limit'] = 'must be an integer between 1 and 100';
    return DEFAULT_LIST_LIMIT;
  }

  return parsed;
}

function parseOptionalCursor(
  raw: Record<string, unknown>,
  fields: ValidationFieldErrors,
): string | undefined {
  const value = readSingleQueryValue(raw, 'cursor');
  if (value === undefined) {
    return undefined;
  }

  if (value.trim() === '') {
    fields['cursor'] = 'must be a non-empty opaque value';
    return undefined;
  }

  return value;
}

export function parseListDisbursementsQuery(
  raw: Record<string, unknown>,
): ParseListDisbursementsQueryResult {
  const fields: ValidationFieldErrors = {};

  const candidate = {
    status: parseOptionalStatus(raw, fields),
    distribuidor_id: parseOptionalDistribuidorId(raw, fields),
    amount_min_cents: parseOptionalNonNegativeInteger(raw, 'amount_min_cents', fields),
    amount_max_cents: parseOptionalNonNegativeInteger(raw, 'amount_max_cents', fields),
    limit: parseLimit(raw, fields),
    cursor: parseOptionalCursor(raw, fields),
  };

  if (Object.keys(fields).length > 0) {
    const firstField = Object.keys(fields)[0] ?? 'query';
    return {
      success: false,
      message: fields[firstField] ?? 'Invalid query parameters',
      fields,
    };
  }

  const parsed = ListDisbursementsQuerySchema.safeParse(candidate);
  if (!parsed.success) {
    const zodFields: ValidationFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path[0];
      if (typeof path === 'string') {
        zodFields[path] = issue.message;
      }
    }

    const firstField = Object.keys(zodFields)[0] ?? 'query';
    return {
      success: false,
      message: zodFields[firstField] ?? 'Invalid query parameters',
      fields: zodFields,
    };
  }

  return {
    success: true,
    data: parsed.data,
  };
}

export function parseDisbursementIdParam(
  id: string,
):
  | { success: true; data: string }
  | { success: false; message: string; fields: ValidationFieldErrors } {
  const parsed = DisbursementIdSchema.safeParse(id);
  if (!parsed.success) {
    return {
      success: false,
      message: 'Disbursement id must match dsb_<alphanumeric>',
      fields: {
        id: 'must match dsb_<alphanumeric>',
      },
    };
  }

  return {
    success: true,
    data: parsed.data,
  };
}
