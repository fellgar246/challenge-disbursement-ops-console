import { PrismaClient } from '@prisma/client';
import {
  buildDemoAuditEvents,
  buildDemoDisbursements,
  DEMO_AUDIT_EVENT_COUNT,
  DEMO_DISBURSEMENT_COUNT,
} from './demo-fixtures';

export type EnsureDemoDataResult = {
  created_disbursements: number;
  created_audit_events: number;
  total_demo_disbursements: number;
  total_demo_audit_events: number;
};

export async function ensureDemoData(prisma: PrismaClient): Promise<EnsureDemoDataResult> {
  const disbursements = buildDemoDisbursements();
  const auditEvents = buildDemoAuditEvents(disbursements);

  let createdDisbursements = 0;
  let createdAuditEvents = 0;

  await prisma.$transaction(async (tx) => {
    for (const disbursement of disbursements) {
      const existing = await tx.disbursement.findUnique({
        where: { id: disbursement.id },
        select: { id: true },
      });

      if (!existing) {
        await tx.disbursement.create({
          data: {
            id: disbursement.id,
            tenderoId: disbursement.tenderoId,
            distribuidorId: disbursement.distribuidorId,
            amountCents: disbursement.amountCents,
            currency: 'MXN',
            status: disbursement.status,
            createdAt: disbursement.createdAt,
            decidedAt: disbursement.decidedAt,
            decidedBy: disbursement.decidedBy,
            rejectReason: disbursement.rejectReason,
          },
        });
        createdDisbursements += 1;
      }
    }

    for (const event of auditEvents) {
      const existing = await tx.auditEvent.findUnique({
        where: { id: event.id },
        select: { id: true },
      });

      if (!existing) {
        await tx.auditEvent.create({
          data: {
            id: event.id,
            disbursementId: event.disbursementId,
            fromStatus: event.fromStatus,
            toStatus: event.toStatus,
            actor: event.actor,
            reason: event.reason,
            createdAt: event.createdAt,
          },
        });
        createdAuditEvents += 1;
      }
    }
  });

  return {
    created_disbursements: createdDisbursements,
    created_audit_events: createdAuditEvents,
    total_demo_disbursements: DEMO_DISBURSEMENT_COUNT,
    total_demo_audit_events: DEMO_AUDIT_EVENT_COUNT,
  };
}
