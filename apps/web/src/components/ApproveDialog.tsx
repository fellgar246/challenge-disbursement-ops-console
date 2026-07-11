'use client';

import * as Dialog from '@radix-ui/react-dialog';
import type { Disbursement } from '@disbursement-ops/shared';
import { useEffect, useRef } from 'react';
import { formatAmount } from '../lib/format';

type ApproveDialogProps = {
  disbursement: Disbursement | null;
  open: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function ApproveDialog({
  disbursement,
  open,
  isSubmitting,
  errorMessage,
  onOpenChange,
  onConfirm,
}: ApproveDialogProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => confirmRef.current?.focus(), 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open]);

  if (!disbursement) {
    return null;
  }

  const amount = formatAmount(disbursement.amount_cents, disbursement.currency);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40" />
        <Dialog.Content
          aria-describedby="approve-dialog-description"
          className="fixed left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-6 shadow-xl focus:outline-none"
        >
          <Dialog.Title className="text-lg font-semibold text-slate-900">
            Aprobar dispersión
          </Dialog.Title>
          <Dialog.Description id="approve-dialog-description" className="mt-3 text-slate-600">
            ¿Confirmas la aprobación de {disbursement.id} por {amount}?
          </Dialog.Description>

          {errorMessage ? (
            <p role="alert" className="mt-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorMessage}
            </p>
          ) : null}

          <div className="mt-6 flex justify-end gap-3">
            <Dialog.Close asChild>
              <button
                type="button"
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                disabled={isSubmitting}
              >
                Cancelar
              </button>
            </Dialog.Close>
            <button
              ref={confirmRef}
              type="button"
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={onConfirm}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Aprobando…' : 'Aprobar'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
