import type { DisbursementStatus } from '@disbursement-ops/shared';

const currencyFormatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
});

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatAmount(amountCents: number, currency: string): string {
  if (currency === 'MXN') {
    return currencyFormatter.format(amountCents / 100);
  }

  return `${amountCents / 100} ${currency}`;
}

export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function statusLabel(status: DisbursementStatus): string {
  switch (status) {
    case 'pending':
      return 'Pendiente';
    case 'approved':
      return 'Aprobada';
    case 'rejected':
      return 'Rechazada';
  }
}
