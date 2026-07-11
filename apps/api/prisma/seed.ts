import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { ensureDemoData } from '../src/seed/ensure-demo-data';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await ensureDemoData(prisma);
    console.log(
      `Seed completed: ${result.total_demo_disbursements} disbursements with deterministic demo data.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main();
