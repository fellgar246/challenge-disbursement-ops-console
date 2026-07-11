import { execSync } from 'node:child_process';
import path from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../app.module';
import { ApiExceptionFilter } from '../../common/api-exception.filter';
import { requestIdMiddleware } from '../../common/request-id';
import { PrismaService } from '../../prisma/prisma.module';

export const TEST_DATABASE_URL =
  process.env['TEST_DATABASE_URL'] ??
  'postgresql://disbursement:disbursement@127.0.0.1:5433/disbursement_ops?schema=integration_test';

export function migrateTestDatabase(): void {
  const apiRoot = path.join(__dirname, '../../..');
  execSync('npx prisma migrate deploy', {
    cwd: apiRoot,
    env: {
      ...process.env,
      DATABASE_URL: TEST_DATABASE_URL,
    },
    stdio: 'pipe',
  });
}

export function createTestPrismaClient(): PrismaClient {
  return new PrismaClient({
    datasources: {
      db: {
        url: TEST_DATABASE_URL,
      },
    },
  });
}

export async function createIntegrationTestApp(
  prisma: PrismaClient,
): Promise<INestApplication> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();

  const app = moduleFixture.createNestApplication();
  app.use(requestIdMiddleware);
  app.useGlobalFilters(new ApiExceptionFilter());
  await app.init();
  return app;
}

export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.auditEvent.deleteMany();
  await prisma.disbursement.deleteMany();
}
