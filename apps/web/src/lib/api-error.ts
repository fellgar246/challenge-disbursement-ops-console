import { ERROR_CODES } from '@disbursement-ops/shared';

export class ApiClientError extends Error {
  readonly status: number | null;
  readonly code: string | null;
  readonly details: unknown;
  readonly requestId: string | null;
  readonly isNetworkError: boolean;
  readonly isInvalidResponse: boolean;

  constructor(options: {
    message: string;
    status?: number | null;
    code?: string | null;
    details?: unknown;
    requestId?: string | null;
    isNetworkError?: boolean;
    isInvalidResponse?: boolean;
  }) {
    super(options.message);
    this.name = 'ApiClientError';
    this.status = options.status ?? null;
    this.code = options.code ?? null;
    this.details = options.details ?? null;
    this.requestId = options.requestId ?? null;
    this.isNetworkError = options.isNetworkError ?? false;
    this.isInvalidResponse = options.isInvalidResponse ?? false;
  }
}

export function createNetworkError(): ApiClientError {
  return new ApiClientError({
    message: 'No pudimos conectar con el servidor. Revisa la conexión e inténtalo de nuevo.',
    isNetworkError: true,
  });
}

export function createInvalidResponseError(requestId: string | null): ApiClientError {
  return new ApiClientError({
    message: 'No pudimos completar la operación. Inténtalo de nuevo.',
    requestId,
    isInvalidResponse: true,
  });
}

export function mapApiError(
  status: number,
  code: string | null,
  message: string,
  details: unknown,
  requestId: string | null,
): ApiClientError {
  let userMessage = 'No pudimos completar la operación. Inténtalo de nuevo.';

  if (status === 404) {
    userMessage = 'La dispersión ya no está disponible.';
  } else if (status === 409 || code === ERROR_CODES.INVALID_STATE_TRANSITION) {
    userMessage =
      'Esta dispersión ya fue decidida por otro operador. Actualizamos la información con el estado más reciente.';
  } else if (status >= 500) {
    userMessage = 'No pudimos completar la operación. Inténtalo de nuevo.';
  } else if (message) {
    userMessage = message;
  }

  return new ApiClientError({
    status,
    code,
    message: userMessage,
    details,
    requestId,
  });
}

export function isConflictError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.status === 409 || error.code === ERROR_CODES.INVALID_STATE_TRANSITION)
  );
}

export function isNotFoundError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.status === 404 || error.code === ERROR_CODES.DISBURSEMENT_NOT_FOUND)
  );
}

export function isRetryableError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.isNetworkError || (error.status !== null && error.status >= 500))
  );
}

export function asApiClientError(error: unknown): ApiClientError | null {
  return error instanceof ApiClientError ? error : null;
}
