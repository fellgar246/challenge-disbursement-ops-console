'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { listDisbursements } from '../lib/api-client';
import type { AppliedFilters } from '../lib/filters';
import { queryKeys } from '../lib/query-keys';

export function useDisbursementsList(filters: AppliedFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.disbursements.list(filters),
    queryFn: ({ pageParam }) =>
      listDisbursements({
        ...filters,
        cursor: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.has_more ? (lastPage.pagination.next_cursor ?? undefined) : undefined,
  });
}
