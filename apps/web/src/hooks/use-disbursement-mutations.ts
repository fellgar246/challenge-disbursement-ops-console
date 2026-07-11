'use client';

import type { Disbursement, ListDisbursementsResponse } from '@disbursement-ops/shared';
import {
  type InfiniteData,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import {
  approveDisbursement,
  rejectDisbursement,
} from '../lib/api-client';
import { ApiClientError, isConflictError, isNotFoundError } from '../lib/api-error';
import { getConfig } from '../lib/config';
import type { AppliedFilters } from '../lib/filters';
import { queryKeys } from '../lib/query-keys';

type Snapshot = {
  queryKey: readonly unknown[];
  data: InfiniteData<ListDisbursementsResponse> | undefined;
};

function createOptimisticDisbursement(
  disbursement: Disbursement,
  status: 'approved' | 'rejected',
  actorId: string,
  rejectReason?: string,
): Disbursement {
  return {
    ...disbursement,
    status,
    decided_at: new Date().toISOString(),
    decided_by: actorId,
    reject_reason: status === 'rejected' ? (rejectReason ?? 'Pendiente de confirmación') : null,
  };
}

function parseFiltersFromQueryKey(queryKey: readonly unknown[]): AppliedFilters {
  const filters: AppliedFilters = {};

  if (queryKey.length < 3 || typeof queryKey[2] !== 'string') {
    return filters;
  }

  try {
    const parsed = JSON.parse(queryKey[2]) as {
      status: AppliedFilters['status'] | null;
      distribuidor_id: string | null;
      amount_min_cents: number | null;
      amount_max_cents: number | null;
    };

    if (parsed.status) {
      filters.status = parsed.status;
    }
    if (parsed.distribuidor_id) {
      filters.distribuidor_id = parsed.distribuidor_id;
    }
    if (parsed.amount_min_cents !== null && parsed.amount_min_cents !== undefined) {
      filters.amount_min_cents = parsed.amount_min_cents;
    }
    if (parsed.amount_max_cents !== null && parsed.amount_max_cents !== undefined) {
      filters.amount_max_cents = parsed.amount_max_cents;
    }
  } catch {
    // ignore malformed keys
  }

  return filters;
}

function applyOptimisticDecision(
  queryClient: ReturnType<typeof useQueryClient>,
  disbursementId: string,
  buildUpdate: (filters: AppliedFilters, item: Disbursement) => Disbursement | null,
): Snapshot[] {
  const snapshots: Snapshot[] = [];
  const listQueries = queryClient.getQueriesData<InfiniteData<ListDisbursementsResponse>>({
    queryKey: queryKeys.disbursements.lists(),
  });

  for (const [queryKey, data] of listQueries) {
    snapshots.push({ queryKey, data });

    if (!data) {
      continue;
    }

    const filters = parseFiltersFromQueryKey(queryKey);
    const updatedPages = data.pages.map((page) => ({
      ...page,
      data: page.data
        .map((item) => {
          if (item.id !== disbursementId) {
            return item;
          }
          return buildUpdate(filters, item);
        })
        .filter((item): item is Disbursement => item !== null),
    }));

    queryClient.setQueryData<InfiniteData<ListDisbursementsResponse>>(queryKey, {
      ...data,
      pages: updatedPages,
    });
  }

  return snapshots;
}

function restoreSnapshots(
  queryClient: ReturnType<typeof useQueryClient>,
  snapshots: Snapshot[],
): void {
  for (const snapshot of snapshots) {
    queryClient.setQueryData(snapshot.queryKey, snapshot.data);
  }
}

function reconcileAuthoritative(
  queryClient: ReturnType<typeof useQueryClient>,
  disbursementId: string,
  data: Disbursement,
): void {
  applyOptimisticDecision(queryClient, disbursementId, (filters) => {
    if (filters.status === 'pending') {
      return null;
    }
    return data;
  });
}

export function useApproveDisbursement() {
  const queryClient = useQueryClient();
  const { actorId } = getConfig();

  return useMutation({
    mutationFn: (disbursement: Disbursement) => approveDisbursement(disbursement.id, actorId),
    onMutate: async (disbursement) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.disbursements.lists() });

      const snapshots = applyOptimisticDecision(queryClient, disbursement.id, (filters, item) => {
        if (filters.status === 'pending') {
          return null;
        }
        return createOptimisticDisbursement(item, 'approved', actorId);
      });

      return { snapshots };
    },
    onError: (error, disbursement, context) => {
      if (context?.snapshots) {
        restoreSnapshots(queryClient, context.snapshots);
      }

      if (error instanceof ApiClientError && (isConflictError(error) || isNotFoundError(error))) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.disbursements.lists() });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.disbursement.detail(disbursement.id),
        });
      }
    },
    onSuccess: (data) => {
      reconcileAuthoritative(queryClient, data.id, data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.disbursement.detail(data.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.disbursements.lists() });
    },
  });
}

export function useRejectDisbursement() {
  const queryClient = useQueryClient();
  const { actorId } = getConfig();

  return useMutation({
    mutationFn: ({ disbursement, reason }: { disbursement: Disbursement; reason: string }) =>
      rejectDisbursement(disbursement.id, actorId, reason),
    onMutate: async ({ disbursement, reason }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.disbursements.lists() });

      const snapshots = applyOptimisticDecision(queryClient, disbursement.id, (filters, item) => {
        if (filters.status === 'pending') {
          return null;
        }
        return createOptimisticDisbursement(item, 'rejected', actorId, reason);
      });

      return { snapshots };
    },
    onError: (error, variables, context) => {
      if (context?.snapshots) {
        restoreSnapshots(queryClient, context.snapshots);
      }

      if (error instanceof ApiClientError && (isConflictError(error) || isNotFoundError(error))) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.disbursements.lists() });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.disbursement.detail(variables.disbursement.id),
        });
      }
    },
    onSuccess: (data) => {
      reconcileAuthoritative(queryClient, data.id, data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.disbursement.detail(data.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.disbursements.lists() });
    },
  });
}
