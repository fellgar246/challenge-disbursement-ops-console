import type { DisbursementStatus } from '@disbursement-ops/shared';

const STATUS_STYLES: Record<DisbursementStatus, string> = {
  pending: 'bg-amber-100 text-amber-900 ring-amber-200',
  approved: 'bg-emerald-100 text-emerald-900 ring-emerald-200',
  rejected: 'bg-rose-100 text-rose-900 ring-rose-200',
};

type StatusBadgeProps = {
  status: DisbursementStatus;
  label: string;
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      {label}
    </span>
  );
}
