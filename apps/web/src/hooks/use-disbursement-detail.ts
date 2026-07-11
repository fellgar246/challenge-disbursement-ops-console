'use client';

import { useQuery } from '@tanstack/react-query';
import { getDisbursement } from '../lib/api-client';
import { queryKeys } from '../lib/query-keys';

export function useDisbursementDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.disbursement.detail(id),
    queryFn: () => getDisbursement(id),
    retry: (failureCount, error) => {
      const status = (error as { status?: number }).status;
      if (status === 404) {
        return false;
      }
      return failureCount < 2;
    },
  });
}
