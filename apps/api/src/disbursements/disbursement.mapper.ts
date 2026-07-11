import { Disbursement, DisbursementSchema } from '@disbursement-ops/shared';
import { Disbursement as PrismaDisbursement } from '@prisma/client';

export function mapDisbursementToHttp(record: PrismaDisbursement): Disbursement {
  return DisbursementSchema.parse({
    id: record.id,
    tendero_id: record.tenderoId,
    distribuidor_id: record.distribuidorId,
    amount_cents: record.amountCents,
    currency: record.currency,
    status: record.status,
    created_at: record.createdAt.toISOString(),
    decided_at: record.decidedAt?.toISOString() ?? null,
    decided_by: record.decidedBy ?? null,
    reject_reason: record.rejectReason ?? null,
  });
}
