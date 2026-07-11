'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { asApiClientError } from '../../../lib/api-error';
import { formatAmount, formatDate, statusLabel } from '../../../lib/format';
import { useDisbursementDetail } from '../../../hooks/use-disbursement-detail';
import { StatusBadge } from '../../../components/StatusBadge';

export default function DisbursementDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const detailQuery = useDisbursementDetail(id);

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <p role="status" className="text-slate-600">
          Cargando detalle…
        </p>
      </div>
    );
  }

  if (detailQuery.isError) {
    const error = asApiClientError(detailQuery.error);
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Link href="/" className="text-sm text-blue-700 hover:underline">
          ← Volver a la consola
        </Link>
        <div role="alert" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-6 text-rose-900">
          <p>{error?.message ?? 'No pudimos cargar el detalle.'}</p>
          {error?.requestId ? (
            <p className="mt-2 text-sm">Referencia: {error.requestId}</p>
          ) : null}
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="mt-4 rounded-md bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-800"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const disbursement = detailQuery.data;
  if (!disbursement) {
    return null;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/" className="text-sm text-blue-700 hover:underline">
        ← Volver a la consola
      </Link>

      <header className="mt-4">
        <h1 className="text-2xl font-semibold text-slate-900">Detalle de dispersión</h1>
        <p className="mt-1 font-mono text-sm text-slate-600">{disbursement.id}</p>
      </header>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-slate-500">Tendero</dt>
            <dd className="font-medium text-slate-900">{disbursement.tendero_id}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Distribuidor</dt>
            <dd className="font-medium text-slate-900">{disbursement.distribuidor_id}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Monto</dt>
            <dd className="font-medium text-slate-900">
              {formatAmount(disbursement.amount_cents, disbursement.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Moneda</dt>
            <dd className="font-medium text-slate-900">{disbursement.currency}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Estado</dt>
            <dd>
              <StatusBadge
                status={disbursement.status}
                label={statusLabel(disbursement.status)}
              />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Creada</dt>
            <dd>
              <time dateTime={disbursement.created_at}>
                {formatDate(disbursement.created_at)}
              </time>
            </dd>
          </div>
          {disbursement.decided_at ? (
            <div>
              <dt className="text-sm text-slate-500">Decidida</dt>
              <dd>
                <time dateTime={disbursement.decided_at}>
                  {formatDate(disbursement.decided_at)}
                </time>
              </dd>
            </div>
          ) : null}
          {disbursement.decided_by ? (
            <div>
              <dt className="text-sm text-slate-500">Actor</dt>
              <dd className="font-medium text-slate-900">{disbursement.decided_by}</dd>
            </div>
          ) : null}
          {disbursement.reject_reason ? (
            <div className="sm:col-span-2">
              <dt className="text-sm text-slate-500">Motivo de rechazo</dt>
              <dd className="font-medium text-slate-900">{disbursement.reject_reason}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-slate-900">Audit log</h2>
        {disbursement.audit_log.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No hay eventos de auditoría registrados.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Desde</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Hacia</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Actor</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Fecha</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Motivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {disbursement.audit_log.map((event: (typeof disbursement.audit_log)[number]) => (
                  <tr key={event.id}>
                    <td className="px-4 py-3">{statusLabel(event.from_status)}</td>
                    <td className="px-4 py-3">{statusLabel(event.to_status)}</td>
                    <td className="px-4 py-3">{event.actor_id}</td>
                    <td className="px-4 py-3">
                      <time dateTime={event.created_at}>{formatDate(event.created_at)}</time>
                    </td>
                    <td className="px-4 py-3">{event.reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
