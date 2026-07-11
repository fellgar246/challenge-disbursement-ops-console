'use client';

import type { Disbursement } from '@disbursement-ops/shared';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { asApiClientError, isConflictError, isNotFoundError } from '../lib/api-error';
import { getConfig } from '../lib/config';
import {
  appliedFiltersToDraft,
  DEFAULT_APPLIED_FILTERS,
  DEFAULT_DRAFT_FILTERS,
  filtersToSearchParams,
  isDefaultPendingFilters,
  parseFiltersFromSearchParams,
  validateDraftFilters,
  type AppliedFilters,
  type DraftFilters,
} from '../lib/filters';
import { useApproveDisbursement, useRejectDisbursement } from '../hooks/use-disbursement-mutations';
import { useDisbursementsList } from '../hooks/use-disbursements-list';
import { ApproveDialog } from './ApproveDialog';
import { DisbursementTable } from './DisbursementTable';
import { FilterForm } from './FilterForm';
import { RejectDialog } from './RejectDialog';

export function OperationsConsole() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const { actorId } = getConfig();

  const initialFilters = useMemo(() => {
    const parsed = parseFiltersFromSearchParams(new URLSearchParams(searchParamsKey));
    return parsed;
  }, [searchParamsKey]);

  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>(initialFilters.filters);
  const [draftFilters, setDraftFilters] = useState<DraftFilters>(
    appliedFiltersToDraft(initialFilters.filters),
  );
  const [validationErrors, setValidationErrors] = useState<
    Partial<Record<keyof DraftFilters, string>>
  >({});
  const [urlWarnings, setUrlWarnings] = useState<string[]>(initialFilters.warnings);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<Disbursement | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Disbursement | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectValidationError, setRejectValidationError] = useState<string | null>(null);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [rejectError, setRejectError] = useState<string | null>(null);

  const approveTriggerRef = useRef<HTMLButtonElement | null>(null);
  const rejectTriggerRef = useRef<HTMLButtonElement | null>(null);

  const listQuery = useDisbursementsList(appliedFilters);
  const approveMutation = useApproveDisbursement();
  const rejectMutation = useRejectDisbursement();

  const disbursements = useMemo(() => {
    const seen = new Set<string>();
    const items: Disbursement[] = [];

    for (const page of listQuery.data?.pages ?? []) {
      for (const item of page.data) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          items.push(item);
        }
      }
    }

    return items;
  }, [listQuery.data]);

  const pendingIds = useMemo(() => {
    const ids = new Set<string>();
    if (approveMutation.isPending && approveTarget) {
      ids.add(approveTarget.id);
    }
    if (rejectMutation.isPending && rejectTarget) {
      ids.add(rejectTarget.id);
    }
    return ids;
  }, [approveMutation.isPending, approveTarget, rejectMutation.isPending, rejectTarget]);

  const syncUrl = useCallback(
    (filters: AppliedFilters) => {
      const params = filtersToSearchParams(filters);
      const query = params.toString();
      router.replace(query ? `/?${query}` : '/');
    },
    [router],
  );

  useEffect(() => {
    const parsed = parseFiltersFromSearchParams(new URLSearchParams(searchParamsKey));
    setAppliedFilters(parsed.filters);
    setDraftFilters(appliedFiltersToDraft(parsed.filters));
    setUrlWarnings(parsed.warnings);
  }, [searchParamsKey]);

  const handleApplyFilters = () => {
    const result = validateDraftFilters(draftFilters);
    if (!result.valid || !result.applied) {
      setValidationErrors(result.errors);
      return;
    }

    setValidationErrors({});
    setAppliedFilters(result.applied);
    syncUrl(result.applied);
  };

  const handleClearFilters = () => {
    setDraftFilters(DEFAULT_DRAFT_FILTERS);
    setValidationErrors({});
    setAppliedFilters(DEFAULT_APPLIED_FILTERS);
    syncUrl(DEFAULT_APPLIED_FILTERS);
  };

  const handleApproveOpen = (disbursement: Disbursement, trigger: HTMLButtonElement) => {
    approveTriggerRef.current = trigger;
    setApproveError(null);
    setApproveTarget(disbursement);
  };

  const handleRejectOpen = (disbursement: Disbursement, trigger: HTMLButtonElement) => {
    rejectTriggerRef.current = trigger;
    setRejectError(null);
    setRejectValidationError(null);
    setRejectReason('');
    setRejectTarget(disbursement);
  };

  const handleApproveConfirm = async () => {
    if (!approveTarget) {
      return;
    }

    setApproveError(null);

    try {
      await approveMutation.mutateAsync(approveTarget);
      setApproveTarget(null);
      setFeedback('Dispersión aprobada.');
      approveTriggerRef.current?.focus();
    } catch (error) {
      const apiError = asApiClientError(error);
      const message = apiError?.message ?? 'No fue posible aprobar la dispersión.';
      setApproveError(message);

      if (apiError && (isConflictError(apiError) || isNotFoundError(apiError))) {
        setApproveTarget(null);
        setFeedback(message);
        approveTriggerRef.current?.focus();
      }
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget) {
      return;
    }

    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setRejectValidationError('El motivo debe tener al menos 3 caracteres.');
      return;
    }

    if (trimmed.length > 500) {
      setRejectValidationError('El motivo no puede exceder 500 caracteres.');
      return;
    }

    setRejectValidationError(null);
    setRejectError(null);

    try {
      await rejectMutation.mutateAsync({ disbursement: rejectTarget, reason: trimmed });
      setRejectTarget(null);
      setRejectReason('');
      setFeedback('Dispersión rechazada.');
      rejectTriggerRef.current?.focus();
    } catch (error) {
      const apiError = asApiClientError(error);
      setRejectError(apiError?.message ?? 'No fue posible rechazar la dispersión.');

      if (apiError && (isConflictError(apiError) || isNotFoundError(apiError))) {
        // keep modal open briefly with error, user can close
      }
    }
  };

  const showInitialLoading = listQuery.isLoading;
  const showInitialError = listQuery.isError && !listQuery.data;
  const showEmpty = !showInitialLoading && !showInitialError && disbursements.length === 0;
  const showTable = disbursements.length > 0;

  const emptyMessage = isDefaultPendingFilters(appliedFilters)
    ? 'No hay dispersiones pendientes por revisar.'
    : 'No encontramos dispersiones con estos filtros.';

  const listError = asApiClientError(listQuery.error);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Consola de dispersiones
        </h1>
        <p className="mt-2 text-slate-600">
          Revisa, aprueba o rechaza solicitudes de crédito pendientes.
        </p>
        <p className="mt-1 text-sm text-slate-500">Operador: {actorId}</p>
      </header>

      <div aria-live="polite" className="mb-4 min-h-[1.5rem] text-sm text-emerald-800">
        {feedback}
      </div>

      {urlWarnings.length > 0 ? (
        <div
          role="status"
          className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {urlWarnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      ) : null}

      <FilterForm
        draft={draftFilters}
        validationErrors={validationErrors}
        onDraftChange={setDraftFilters}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
      />

      <section className="mt-6" aria-busy={showInitialLoading}>
        {showInitialLoading ? (
          <div
            role="status"
            className="rounded-lg border border-slate-200 bg-white p-8 text-center text-slate-600"
          >
            Cargando dispersiones…
          </div>
        ) : null}

        {showInitialError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-rose-900"
          >
            <p>{listError?.message ?? 'No pudimos cargar las dispersiones.'}</p>
            {listError?.requestId ? (
              <p className="mt-2 text-sm text-rose-700">Referencia: {listError.requestId}</p>
            ) : null}
            <button
              type="button"
              onClick={() => void listQuery.refetch()}
              className="mt-4 rounded-md bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-800"
            >
              Reintentar
            </button>
          </div>
        ) : null}

        {showEmpty ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
            <p className="text-slate-700">{emptyMessage}</p>
            {!isDefaultPendingFilters(appliedFilters) ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Limpiar filtros
              </button>
            ) : null}
          </div>
        ) : null}

        {showTable ? (
          <>
            <DisbursementTable
              disbursements={disbursements}
              pendingIds={pendingIds}
              onApprove={(disbursement) => {
                const trigger = document.activeElement;
                if (trigger instanceof HTMLButtonElement) {
                  handleApproveOpen(disbursement, trigger);
                } else {
                  handleApproveOpen(disbursement, document.createElement('button'));
                }
              }}
              onReject={(disbursement) => {
                const trigger = document.activeElement;
                if (trigger instanceof HTMLButtonElement) {
                  handleRejectOpen(disbursement, trigger);
                } else {
                  handleRejectOpen(disbursement, document.createElement('button'));
                }
              }}
            />

            {listQuery.hasNextPage ? (
              <div className="mt-4 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => void listQuery.fetchNextPage()}
                  disabled={listQuery.isFetchingNextPage}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {listQuery.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
                </button>
                {listQuery.isFetchNextPageError ? (
                  <div role="alert" className="text-sm text-rose-700">
                    <p>
                      {asApiClientError(listQuery.error)?.message ??
                        'No logramos cargar más resultados.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void listQuery.fetchNextPage()}
                      className="mt-2 underline"
                    >
                      Reintentar
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      <ApproveDialog
        disbursement={approveTarget}
        open={approveTarget !== null}
        isSubmitting={approveMutation.isPending}
        errorMessage={approveError}
        onOpenChange={(open) => {
          if (!open && !approveMutation.isPending) {
            setApproveTarget(null);
            setApproveError(null);
            approveTriggerRef.current?.focus();
          }
        }}
        onConfirm={() => void handleApproveConfirm()}
      />

      <RejectDialog
        disbursement={rejectTarget}
        open={rejectTarget !== null}
        reason={rejectReason}
        isSubmitting={rejectMutation.isPending}
        errorMessage={rejectError}
        validationError={rejectValidationError}
        onOpenChange={(open) => {
          if (!open && !rejectMutation.isPending) {
            setRejectTarget(null);
            setRejectReason('');
            setRejectError(null);
            setRejectValidationError(null);
            rejectTriggerRef.current?.focus();
          }
        }}
        onReasonChange={setRejectReason}
        onConfirm={() => void handleRejectConfirm()}
      />
    </div>
  );
}
