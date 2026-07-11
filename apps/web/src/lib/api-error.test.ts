import { describe, expect, it } from 'vitest';
import { ApiClientError, createNetworkError, isConflictError, mapApiError } from './api-error';
import { ERROR_CODES } from '@disbursement-ops/shared';

describe('api-error', () => {
  it('creates network error with Spanish message', () => {
    const error = createNetworkError();
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error.isNetworkError).toBe(true);
    expect(error.message).toMatch(/conectar/i);
  });

  it('maps 409 conflict to specific message', () => {
    const error = mapApiError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      'Cannot reject',
      null,
      'req_conflict',
    );

    expect(isConflictError(error)).toBe(true);
    expect(error.message).toMatch(/otro operador/i);
    expect(error.requestId).toBe('req_conflict');
  });

  it('maps 404 to not found message', () => {
    const error = mapApiError(
      404,
      ERROR_CODES.DISBURSEMENT_NOT_FOUND,
      'Not found',
      null,
      'req_nf',
    );

    expect(error.message).toMatch(/no está disponible/i);
  });
});
