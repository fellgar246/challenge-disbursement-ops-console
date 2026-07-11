'use client';

import * as Dialog from '@radix-ui/react-dialog';
import type { Disbursement } from '@disbursement-ops/shared';
import { useEffect, useId, useRef } from 'react';
import { formatAmount } from '../lib/format';

type RejectDialogProps = {
  disbursement: Disbursement | null;
  open: boolean;
  reason: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  validationError: string | null;
  onOpenChange: (open: boolean) => void;
  onReasonChange: (reason: string) => void;
  onConfirm: () => void;
};

export function RejectDialog({
  disbursement,
  open,
  reason,
  isSubmitting,
  errorMessage,
  validationError,
  onOpenChange,
  onReasonChange,
  onConfirm,
}: RejectDialogProps) {
  const textareaId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => textareaRef.current?.focus(), 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open]);

  if (!disbursement) {
    return null;
  }

  const amount = formatAmount(disbursement.amount_cents, disbursement.currency);
  const displayError = validationError ?? errorMessage;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40" />
        <Dialog.Content
          aria-describedby="reject-dialog-description"
          className="fixed left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-6 shadow-xl focus:outline-none"
        >
          <Dialog.Title className="text-lg font-semibold text-slate-900">
            Rechazar dispersión
          </Dialog.Title>
          <Dialog.Description id="reject-dialog-description" className="mt-3 text-slate-600">
            Rechazar {disbursement.id} ({amount}). El motivo es obligatorio.
          </Dialog.Description>

          <div className="mt-4">
            <label htmlFor={textareaId} className="block text-sm font-medium text-slate-700">
              Motivo de rechazo
            </label>
            <textarea
              ref={textareaRef}
              id={textareaId}
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              rows={4}
              maxLength={500}
              aria-invalid={displayError ? true : undefined}
              aria-describedby={displayError ? errorId : undefined}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-200"
            />
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
              <span>Mínimo 3 caracteres después de recortar espacios.</span>
              <span>{reason.trim().length}/500</span>
            </div>
            {displayError ? (
              <p id={errorId} role="alert" className="mt-2 text-sm text-rose-700">
                {displayError}
              </p>
            ) : null}
          </div>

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
              type="button"
              className="rounded-md bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={onConfirm}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Rechazando…' : 'Confirmar rechazo'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
