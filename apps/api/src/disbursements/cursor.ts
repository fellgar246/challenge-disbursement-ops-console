import { DISBURSEMENT_ID_PATTERN } from '@disbursement-ops/shared';

export const CURSOR_VERSION = 1;

export type CursorPayload = {
  v: number;
  created_at: string;
  id: string;
};

export class CursorDecodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CursorDecodeError';
  }
}

function isValidIsoDateTime(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  const parsed = Date.parse(value);
  return !Number.isNaN(parsed) && new Date(parsed).toISOString() === value;
}

export function encodeCursor(createdAt: Date, id: string): string {
  if (!DISBURSEMENT_ID_PATTERN.test(id)) {
    throw new CursorDecodeError('Disbursement id must match dsb_<alphanumeric>');
  }

  const payload: CursorPayload = {
    v: CURSOR_VERSION,
    created_at: createdAt.toISOString(),
    id,
  };

  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): CursorPayload {
  if (cursor.trim() === '') {
    throw new CursorDecodeError('Cursor must not be empty');
  }

  let decoded: string;
  try {
    decoded = Buffer.from(cursor, 'base64url').toString('utf8');
  } catch {
    throw new CursorDecodeError('Cursor is not valid base64url');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(decoded) as unknown;
  } catch {
    throw new CursorDecodeError('Cursor payload is not valid JSON');
  }

  if (typeof parsedJson !== 'object' || parsedJson === null) {
    throw new CursorDecodeError('Cursor payload is invalid');
  }

  const payload = parsedJson as Record<string, unknown>;

  if (payload['v'] !== CURSOR_VERSION) {
    throw new CursorDecodeError('Cursor version is not supported');
  }

  if (!isValidIsoDateTime(payload['created_at'])) {
    throw new CursorDecodeError('Cursor created_at must be a valid ISO datetime');
  }

  const id = payload['id'];
  if (typeof id !== 'string' || !DISBURSEMENT_ID_PATTERN.test(id)) {
    throw new CursorDecodeError('Cursor id must match dsb_<alphanumeric>');
  }

  return {
    v: CURSOR_VERSION,
    created_at: payload['created_at'],
    id,
  };
}
