'use client';

import type { DraftFilters, StatusFilterValue } from '../lib/filters';

type FilterFormProps = {
  draft: DraftFilters;
  validationErrors: Partial<Record<keyof DraftFilters, string>>;
  onDraftChange: (draft: DraftFilters) => void;
  onApply: () => void;
  onClear: () => void;
};

const STATUS_OPTIONS: Array<{ value: StatusFilterValue; label: string }> = [
  { value: 'pending', label: 'Pendientes' },
  { value: 'approved', label: 'Aprobadas' },
  { value: 'rejected', label: 'Rechazadas' },
  { value: 'all', label: 'Todos los estados' },
];

export function FilterForm({
  draft,
  validationErrors,
  onDraftChange,
  onApply,
  onClear,
}: FilterFormProps) {
  return (
    <form
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-status" className="block text-sm font-medium text-slate-700">
            Estado
          </label>
          <select
            id="filter-status"
            value={draft.status}
            onChange={(event) =>
              onDraftChange({
                ...draft,
                status: event.target.value as StatusFilterValue,
              })
            }
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-distribuidor"
            className="block text-sm font-medium text-slate-700"
          >
            Distribuidor (ID exacto)
          </label>
          <input
            id="filter-distribuidor"
            type="text"
            value={draft.distribuidor_id}
            onChange={(event) =>
              onDraftChange({ ...draft, distribuidor_id: event.target.value })
            }
            placeholder="dist_001"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="filter-min" className="block text-sm font-medium text-slate-700">
            Monto mínimo (MXN)
          </label>
          <input
            id="filter-min"
            type="text"
            inputMode="decimal"
            value={draft.amount_min_mxn}
            onChange={(event) =>
              onDraftChange({ ...draft, amount_min_mxn: event.target.value })
            }
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            aria-invalid={validationErrors.amount_min_mxn ? true : undefined}
          />
          {validationErrors.amount_min_mxn ? (
            <p className="mt-1 text-xs text-rose-700">{validationErrors.amount_min_mxn}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="filter-max" className="block text-sm font-medium text-slate-700">
            Monto máximo (MXN)
          </label>
          <input
            id="filter-max"
            type="text"
            inputMode="decimal"
            value={draft.amount_max_mxn}
            onChange={(event) =>
              onDraftChange({ ...draft, amount_max_mxn: event.target.value })
            }
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            aria-invalid={validationErrors.amount_max_mxn ? true : undefined}
          />
          {validationErrors.amount_max_mxn ? (
            <p className="mt-1 text-xs text-rose-700">{validationErrors.amount_max_mxn}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="submit"
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Aplicar filtros
        </button>
        <button
          type="button"
          onClick={onClear}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Limpiar filtros
        </button>
      </div>
    </form>
  );
}
