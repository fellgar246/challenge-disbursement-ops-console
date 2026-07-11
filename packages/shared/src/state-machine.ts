import type { DisbursementAction, DisbursementStatus } from './schemas';

export type StateMachineOutcome = 'transition' | 'replay' | 'conflict';

export function evaluateDisbursementAction(
  currentStatus: DisbursementStatus,
  action: DisbursementAction,
): StateMachineOutcome {
  if (currentStatus === 'pending') {
    return 'transition';
  }

  if (action === 'approve' && currentStatus === 'approved') {
    return 'replay';
  }

  if (action === 'reject' && currentStatus === 'rejected') {
    return 'replay';
  }

  return 'conflict';
}
