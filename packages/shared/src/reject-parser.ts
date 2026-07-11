import { RejectDisbursementBodySchema } from './schemas';
import type { ValidationFieldErrors } from './query-parser';

export type ParseRejectBodyResult =
  | { success: true; data: { reason: string } }
  | { success: false; message: string; fields: ValidationFieldErrors };

export function parseRejectDisbursementBody(
  body: unknown,
): ParseRejectBodyResult {
  if (body === undefined || body === null) {
    return {
      success: false,
      message: 'Request body is required',
      fields: { body: 'is required' },
    };
  }

  const parsed = RejectDisbursementBodySchema.safeParse(body);
  if (!parsed.success) {
    const fields: ValidationFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path[0];
      if (typeof path === 'string') {
        fields[path] = issue.message;
      }
    }

    const firstField = Object.keys(fields)[0] ?? 'reason';
    return {
      success: false,
      message: fields[firstField] ?? 'Invalid reject body',
      fields,
    };
  }

  return { success: true, data: parsed.data };
}
