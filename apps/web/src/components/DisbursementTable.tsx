'use client';

import type { Disbursement } from '@disbursement-ops/shared';
import Link from 'next/link';
import { formatAmount, formatDate, statusLabel } from '../lib/format';
import { StatusBadge } from './StatusBadge';

type DisbursementTableProps = {
  disbursements: Disbursement[];
  pendingIds: Set<string>;
  onApprove: (disbursement: Disbursement) => void;
  onReject: (disbursement: Disbursement) => void;
};

export function DisbursementTable({
  disbursements,
  pendingIds,
  onApprove,
  onReject,
}: DisbursementTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th scope="col" className="px-4 py-3 text-left font-medium text-slate-700">
              ID
            </th>
            <th scope="col" className="px-4 py-3 text-left font-medium text-slate-700">
              Tendero
            </th>
            <th scope="col" className="px-4 py-3 text-left font-medium text-slate-700">
              Distribuidor
            </th>
            <th scope="col" className="px-4 py-3 text-left font-medium text-slate-700">
              Monto
            </th>
            <th scope="col" className="px-4 py-3 text-left font-medium text-slate-700">
              Estado
            </th>
            <th scope="col" className="px-4 py-3 text-left font-medium text-slate-700">
              Creada
            </th>
            <th scope="col" className="px-4 py-3 text-left font-medium text-slate-700">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {disbursements.map((disbursement) => {
            const isPending = disbursement.status === 'pending';
            const isDeciding = pendingIds.has(disbursement.id);

            return (
              <tr key={disbursement.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs text-slate-800">
                  <Link
                    href={`/disbursements/${disbursement.id}`}
                    className="text-blue-700 underline-offset-2 hover:underline"
                  >
                    {disbursement.id}
                  </Link>
                </td>
                <td className="px-4 py-3 text-slate-700">{disbursement.tendero_id}</td>
                <td className="px-4 py-3 text-slate-700">{disbursement.distribuidor_id}</td>
                <td className="px-4 py-3 text-slate-900">
                  {formatAmount(disbursement.amount_cents, disbursement.currency)}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge
                    status={disbursement.status}
                    label={statusLabel(disbursement.status)}
                  />
                </td>
                <td className="px-4 py-3 text-slate-700">
                  <time dateTime={disbursement.created_at}>{formatDate(disbursement.created_at)}</time>
                </td>
                <td className="px-4 py-3">
                  {isPending ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onApprove(disbursement)}
                        disabled={isDeciding}
                        className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isDeciding ? 'Procesando…' : 'Aprobar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onReject(disbursement)}
                        disabled={isDeciding}
                        className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isDeciding ? 'Procesando…' : 'Rechazar'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {disbursement.decided_by
                        ? `Decidida por ${disbursement.decided_by}`
                        : 'Sin acciones'}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
