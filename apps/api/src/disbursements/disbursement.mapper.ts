import {
  AuditEvent,
  AuditEventSchema,
  Disbursement,
  DisbursementDetail,
  DisbursementDetailSchema,
  DisbursementSchema,
} from '@disbursement-ops/shared';
import { AuditEvent as PrismaAuditEvent, Disbursement as PrismaDisbursement } from '@prisma/client';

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

export function mapAuditEventToHttp(record: PrismaAuditEvent): AuditEvent {
  return AuditEventSchema.parse({
    id: record.id,
    disbursement_id: record.disbursementId,
    from_status: record.fromStatus,
    to_status: record.toStatus,
    actor_id: record.actor,
    created_at: record.createdAt.toISOString(),
    reason: record.reason ?? null,
  });
}

export function mapDisbursementDetailToHttp(
  record: PrismaDisbursement,
  auditEvents: PrismaAuditEvent[],
): DisbursementDetail {
  return DisbursementDetailSchema.parse({
    ...mapDisbursementToHttp(record),
    audit_log: auditEvents.map(mapAuditEventToHttp),
  });
}
