import { ActorIdSchema } from './schemas';
import type { ValidationFieldErrors } from './query-parser';

export type ParseActorIdResult =
  | { success: true; data: string }
  | { success: false; message: string; fields: ValidationFieldErrors };

export function parseActorIdHeader(
  headerValue: string | string[] | undefined,
): ParseActorIdResult {
  if (headerValue === undefined) {
    return {
      success: false,
      message: 'X-Actor-Id header is required',
      fields: { 'X-Actor-Id': 'is required' },
    };
  }

  if (Array.isArray(headerValue)) {
    return {
      success: false,
      message: 'X-Actor-Id must be a single string',
      fields: { 'X-Actor-Id': 'must be a single string' },
    };
  }

  const parsed = ActorIdSchema.safeParse(headerValue);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Invalid actor id';
    return {
      success: false,
      message,
      fields: { 'X-Actor-Id': message },
    };
  }

  return { success: true, data: parsed.data };
}
