import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const [total, pending, approved, rejected, auditEvents] = await Promise.all([
    prisma.disbursement.count(),
    prisma.disbursement.count({ where: { status: 'pending' } }),
    prisma.disbursement.count({ where: { status: 'approved' } }),
    prisma.disbursement.count({ where: { status: 'rejected' } }),
    prisma.auditEvent.count(),
  ]);

  console.log('Database verification');
  console.log(`- Total disbursements: ${total}`);
  console.log(`- Pending: ${pending}`);
  console.log(`- Approved: ${approved}`);
  console.log(`- Rejected: ${rejected}`);
  console.log(`- Audit events: ${auditEvents}`);

  const invalidPending = await prisma.disbursement.count({
    where: {
      status: 'pending',
      OR: [{ decidedAt: { not: null } }, { decidedBy: { not: null } }, { rejectReason: { not: null } }],
    },
  });

  const invalidApproved = await prisma.disbursement.count({
    where: {
      status: 'approved',
      OR: [{ decidedAt: null }, { decidedBy: null }, { rejectReason: { not: null } }],
    },
  });

  const invalidRejected = await prisma.disbursement.count({
    where: {
      status: 'rejected',
      OR: [{ decidedAt: null }, { decidedBy: null }, { rejectReason: null }],
    },
  });

  if (invalidPending > 0 || invalidApproved > 0 || invalidRejected > 0) {
    throw new Error('Decision field consistency check failed.');
  }

  const duplicateTerminalAudit = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*) AS count
    FROM (
      SELECT disbursement_id, to_status
      FROM audit_events
      WHERE to_status IN ('approved', 'rejected')
      GROUP BY disbursement_id, to_status
      HAVING COUNT(*) > 1
    ) duplicates
  `;

  const duplicateCount = Number(duplicateTerminalAudit[0]?.count ?? 0);
  if (duplicateCount > 0) {
    throw new Error(`Found ${duplicateCount} duplicate terminal audit event groups.`);
  }

  const expectedAudit = approved + rejected;
  if (auditEvents !== expectedAudit) {
    throw new Error(`Expected ${expectedAudit} audit events, found ${auditEvents}.`);
  }

  console.log('Verification passed.');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
