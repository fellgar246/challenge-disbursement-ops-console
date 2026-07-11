import type { AppliedFilters } from './filters';
import { serializeFiltersKey } from './filters';

export const queryKeys = {
  disbursements: {
    all: ['disbursements'] as const,
    lists: () => [...queryKeys.disbursements.all, 'list'] as const,
    list: (filters: AppliedFilters) =>
      [...queryKeys.disbursements.lists(), serializeFiltersKey(filters)] as const,
  },
  disbursement: {
    all: ['disbursement'] as const,
    detail: (id: string) => [...queryKeys.disbursement.all, id] as const,
  },
};
