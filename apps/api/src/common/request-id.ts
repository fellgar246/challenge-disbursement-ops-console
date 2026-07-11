import { randomUUID } from 'node:crypto';
import { Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'x-request-id';
export const REQUEST_ID_PROPERTY = 'requestId';
const MAX_REQUEST_ID_LENGTH = 64;
const REQUEST_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function resolveRequestId(headerValue: string | undefined): string {
  if (
    headerValue !== undefined &&
    headerValue.length > 0 &&
    headerValue.length <= MAX_REQUEST_ID_LENGTH &&
    REQUEST_ID_PATTERN.test(headerValue)
  ) {
    return headerValue;
  }

  return `req_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function getRequestId(request: Request): string {
  const value = (request as Request & { requestId?: string })[REQUEST_ID_PROPERTY];
  return value ?? resolveRequestId(request.header(REQUEST_ID_HEADER));
}

export function requestIdMiddleware(
  request: Request,
  response: Response,
  next: () => void,
): void {
  const requestId = resolveRequestId(request.header(REQUEST_ID_HEADER));
  (request as Request & { requestId: string })[REQUEST_ID_PROPERTY] = requestId;
  response.setHeader('X-Request-Id', requestId);
  next();
}
