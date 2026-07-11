import 'dotenv/config';
import { DisbursementStatus, PrismaClient } from '@prisma/client';

type SeedDisbursement = {
  id: string;
  tenderoId: string;
  distribuidorId: string;
  amountCents: number;
  status: DisbursementStatus;
  createdAt: Date;
  decidedAt: Date | null;
  decidedBy: string | null;
  rejectReason: string | null;
};

type SeedAuditEvent = {
  id: string;
  disbursementId: string;
  fromStatus: DisbursementStatus;
  toStatus: DisbursementStatus;
  actor: string;
  reason: string | null;
  createdAt: Date;
};

const DISTRIBUTORS = ['dist_001', 'dist_002', 'dist_003'] as const;
const AMOUNTS = [50000, 75000, 100000, 125000, 150000, 175000, 200000, 250000, 300000, 350000];

function padId(value: number): string {
  return value.toString().padStart(3, '0');
}

function buildDisbursements(): SeedDisbursement[] {
  const records: SeedDisbursement[] = [];

  for (let index = 1; index <= 30; index += 1) {
    const idSuffix = padId(index);
    const status: DisbursementStatus =
      index <= 20 ? 'pending' : index <= 25 ? 'approved' : 'rejected';

    const createdAt = new Date(Date.UTC(2026, 4, 31 - index, 10, 0, 0));
    const decidedAt =
      status === 'pending' ? null : new Date(Date.UTC(2026, 4, 31 - index, 15, 30, 0));
    const decidedBy = status === 'pending' ? null : index % 2 === 0 ? 'ops_demo' : 'ops_reviewer_a';
    const rejectReason =
      status === 'rejected' ? `Demo rejection reason for disbursement ${idSuffix}` : null;

    records.push({
      id: `dsb_demo${idSuffix}`,
      tenderoId: `usr_t${idSuffix}`,
      distribuidorId: DISTRIBUTORS[index % DISTRIBUTORS.length] ?? 'dist_001',
      amountCents: AMOUNTS[index % AMOUNTS.length] ?? 100000,
      status,
      createdAt,
      decidedAt,
      decidedBy,
      rejectReason,
    });
  }

  return records;
}

function buildAuditEvents(disbursements: SeedDisbursement[]): SeedAuditEvent[] {
  return disbursements
    .filter((record) => record.status !== 'pending')
    .map((record, index) => ({
      id: `aud_demo${padId(index + 1)}`,
      disbursementId: record.id,
      fromStatus: 'pending',
      toStatus: record.status,
      actor: record.decidedBy ?? 'ops_demo',
      reason: record.rejectReason,
      createdAt: record.decidedAt ?? record.createdAt,
    }));
}

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  const disbursements = buildDisbursements();
  const auditEvents = buildAuditEvents(disbursements);

  for (const disbursement of disbursements) {
    await prisma.disbursement.upsert({
      where: { id: disbursement.id },
      create: {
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
      update: {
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
  }

  for (const event of auditEvents) {
    await prisma.auditEvent.upsert({
      where: { id: event.id },
      create: {
        id: event.id,
        disbursementId: event.disbursementId,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        actor: event.actor,
        reason: event.reason,
        createdAt: event.createdAt,
      },
      update: {
        disbursementId: event.disbursementId,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        actor: event.actor,
        reason: event.reason,
        createdAt: event.createdAt,
      },
    });
  }
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await seedDatabase(prisma);
    console.log('Seed completed: 30 disbursements with deterministic demo data.');
  } finally {
    await prisma.$disconnect();
  }
}

void main();
