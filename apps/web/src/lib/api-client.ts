import {
  ApiErrorSchema,
  DecisionResponseSchema,
  GetDisbursementResponseSchema,
  ListDisbursementsResponseSchema,
  type DecisionResponse,
  type Disbursement,
  type DisbursementDetail,
  type ListDisbursementsResponse,
} from '@disbursement-ops/shared';
import {
  createInvalidResponseError,
  createNetworkError,
  mapApiError,
  type ApiClientError,
} from './api-error';
import { getConfig } from './config';
import type { AppliedFilters } from './filters';

export type ListParams = AppliedFilters & {
  cursor?: string;
  limit?: number;
};

async function parseJsonResponse(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function extractRequestId(response: Response, body: unknown): string | null {
  const headerId = response.headers.get('X-Request-Id');
  if (headerId) {
    return headerId;
  }

  const parsed = ApiErrorSchema.safeParse(body);
  if (parsed.success) {
    return parsed.data.error.request_id;
  }

  return null;
}

async function handleErrorResponse(response: Response): Promise<ApiClientError> {
  const body = await parseJsonResponse(response);
  const requestId = extractRequestId(response, body);
  const parsed = ApiErrorSchema.safeParse(body);

  if (parsed.success) {
    return mapApiError(
      response.status,
      parsed.data.error.code,
      parsed.data.error.message,
      parsed.data.error.details,
      parsed.data.error.request_id ?? requestId,
    );
  }

  return mapApiError(response.status, null, '', null, requestId);
}

function buildListUrl(params: ListParams): string {
  const { apiUrl } = getConfig();
  const url = new URL(`${apiUrl}/v1/disbursements`);

  if (params.status) {
    url.searchParams.set('status', params.status);
  }

  if (params.distribuidor_id) {
    url.searchParams.set('distribuidor_id', params.distribuidor_id);
  }

  if (params.amount_min_cents !== undefined) {
    url.searchParams.set('amount_min_cents', String(params.amount_min_cents));
  }

  if (params.amount_max_cents !== undefined) {
    url.searchParams.set('amount_max_cents', String(params.amount_max_cents));
  }

  if (params.cursor) {
    url.searchParams.set('cursor', params.cursor);
  }

  if (params.limit !== undefined) {
    url.searchParams.set('limit', String(params.limit));
  }

  return url.toString();
}

export async function listDisbursements(
  params: ListParams,
): Promise<ListDisbursementsResponse> {
  let response: Response;

  try {
    response = await fetch(buildListUrl(params));
  } catch {
    throw createNetworkError();
  }

  const body = await parseJsonResponse(response);

  if (!response.ok) {
    throw await handleErrorResponse(response);
  }

  const parsed = ListDisbursementsResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw createInvalidResponseError(extractRequestId(response, body));
  }

  return parsed.data;
}

export async function getDisbursement(id: string): Promise<DisbursementDetail> {
  const { apiUrl } = getConfig();
  let response: Response;

  try {
    response = await fetch(`${apiUrl}/v1/disbursements/${encodeURIComponent(id)}`);
  } catch {
    throw createNetworkError();
  }

  const body = await parseJsonResponse(response);

  if (!response.ok) {
    throw await handleErrorResponse(response);
  }

  const parsed = GetDisbursementResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw createInvalidResponseError(extractRequestId(response, body));
  }

  return parsed.data.data;
}

export async function approveDisbursement(id: string, actorId: string): Promise<Disbursement> {
  const { apiUrl } = getConfig();
  let response: Response;

  try {
    response = await fetch(`${apiUrl}/v1/disbursements/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      headers: {
        'X-Actor-Id': actorId,
      },
    });
  } catch {
    throw createNetworkError();
  }

  const body = await parseJsonResponse(response);

  if (!response.ok) {
    throw await handleErrorResponse(response);
  }

  const parsed = DecisionResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw createInvalidResponseError(extractRequestId(response, body));
  }

  return parsed.data.data;
}

export async function rejectDisbursement(
  id: string,
  actorId: string,
  reason: string,
): Promise<Disbursement> {
  const { apiUrl } = getConfig();
  let response: Response;

  try {
    response = await fetch(`${apiUrl}/v1/disbursements/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Actor-Id': actorId,
      },
      body: JSON.stringify({ reason }),
    });
  } catch {
    throw createNetworkError();
  }

  const body = await parseJsonResponse(response);

  if (!response.ok) {
    throw await handleErrorResponse(response);
  }

  const parsed = DecisionResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw createInvalidResponseError(extractRequestId(response, body));
  }

  return parsed.data.data;
}

export type { DecisionResponse };
