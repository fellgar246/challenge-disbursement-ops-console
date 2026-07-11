import { INestApplication } from '@nestjs/common';
import { DisbursementStatus, PrismaClient } from '@prisma/client';
import request from 'supertest';
import {
  createIntegrationTestApp,
  createTestPrismaClient,
  migrateTestDatabase,
  resetTestDatabase,
} from '../test/integration/test-database';

type FixtureInput = {
  id: string;
  tenderoId: string;
  distribuidorId: string;
  amountCents: number;
  status: DisbursementStatus;
  createdAt: Date;
  decidedAt?: Date | null;
  decidedBy?: string | null;
  rejectReason?: string | null;
};

const SAME_TIMESTAMP = new Date('2026-01-15T12:00:00.000Z');

function buildFixture(input: FixtureInput) {
  return {
    id: input.id,
    tenderoId: input.tenderoId,
    distribuidorId: input.distribuidorId,
    amountCents: input.amountCents,
    currency: 'MXN',
    status: input.status,
    createdAt: input.createdAt,
    decidedAt: input.decidedAt ?? null,
    decidedBy: input.decidedBy ?? null,
    rejectReason: input.rejectReason ?? null,
  };
}

async function seedFixtures(prisma: PrismaClient): Promise<void> {
  const fixtures = [
    buildFixture({
      id: 'dsb_itest010',
      tenderoId: 'usr_it010',
      distribuidorId: 'dist_001',
      amountCents: 300000,
      status: DisbursementStatus.pending,
      createdAt: new Date('2026-02-10T10:00:00.000Z'),
    }),
    buildFixture({
      id: 'dsb_itest009',
      tenderoId: 'usr_it009',
      distribuidorId: 'dist_002',
      amountCents: 150000,
      status: DisbursementStatus.approved,
      createdAt: new Date('2026-02-09T10:00:00.000Z'),
      decidedAt: new Date('2026-02-09T11:00:00.000Z'),
      decidedBy: 'ops_demo',
    }),
    buildFixture({
      id: 'dsb_itest008',
      tenderoId: 'usr_it008',
      distribuidorId: 'dist_001',
      amountCents: 200000,
      status: DisbursementStatus.rejected,
      createdAt: new Date('2026-02-08T10:00:00.000Z'),
      decidedAt: new Date('2026-02-08T11:00:00.000Z'),
      decidedBy: 'ops_demo',
      rejectReason: 'Rejected in integration test',
    }),
    buildFixture({
      id: 'dsb_itest007',
      tenderoId: 'usr_it007',
      distribuidorId: 'dist_003',
      amountCents: 100000,
      status: DisbursementStatus.pending,
      createdAt: SAME_TIMESTAMP,
    }),
    buildFixture({
      id: 'dsb_itest006',
      tenderoId: 'usr_it006',
      distribuidorId: 'dist_001',
      amountCents: 125000,
      status: DisbursementStatus.pending,
      createdAt: SAME_TIMESTAMP,
    }),
    buildFixture({
      id: 'dsb_itest005',
      tenderoId: 'usr_it005',
      distribuidorId: 'dist_001',
      amountCents: 175000,
      status: DisbursementStatus.pending,
      createdAt: SAME_TIMESTAMP,
    }),
    buildFixture({
      id: 'dsb_itest004',
      tenderoId: 'usr_it004',
      distribuidorId: 'dist_002',
      amountCents: 50000,
      status: DisbursementStatus.pending,
      createdAt: new Date('2026-01-10T10:00:00.000Z'),
    }),
  ];

  await prisma.disbursement.createMany({ data: fixtures });
}

describe('Disbursements API (integration)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    migrateTestDatabase();
    prisma = createTestPrismaClient();
    await prisma.$connect();
    app = await createIntegrationTestApp(prisma);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    await seedFixtures(prisma);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('returns records ordered by created_at desc and id desc', async () => {
    const response = await request(app.getHttpServer()).get('/v1/disbursements').expect(200);

    expect(response.body.data.map((item: { id: string }) => item.id)).toEqual([
      'dsb_itest010',
      'dsb_itest009',
      'dsb_itest008',
      'dsb_itest007',
      'dsb_itest006',
      'dsb_itest005',
      'dsb_itest004',
    ]);

    expect(response.body.data[0]).toMatchObject({
      tendero_id: 'usr_it010',
      distribuidor_id: 'dist_001',
      amount_cents: 300000,
      currency: 'MXN',
      status: 'pending',
    });
    expect(response.body.data[0].created_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('respects limit and pagination metadata', async () => {
    const firstPage = await request(app.getHttpServer())
      .get('/v1/disbursements?limit=3')
      .expect(200);

    expect(firstPage.body.data).toHaveLength(3);
    expect(firstPage.body.pagination.has_more).toBe(true);
    expect(firstPage.body.pagination.next_cursor).toBeTruthy();

    const secondPage = await request(app.getHttpServer())
      .get(`/v1/disbursements?limit=3&cursor=${firstPage.body.pagination.next_cursor}`)
      .expect(200);

    expect(secondPage.body.data).toHaveLength(3);
    expect(secondPage.body.pagination.has_more).toBe(true);

    const firstIds = firstPage.body.data.map((item: { id: string }) => item.id);
    const secondIds = secondPage.body.data.map((item: { id: string }) => item.id);
    expect(firstIds.some((id: string) => secondIds.includes(id))).toBe(false);

    const thirdPage = await request(app.getHttpServer())
      .get(`/v1/disbursements?limit=3&cursor=${secondPage.body.pagination.next_cursor}`)
      .expect(200);

    expect(thirdPage.body.data).toHaveLength(1);
    expect(thirdPage.body.pagination.has_more).toBe(false);
    expect(thirdPage.body.pagination.next_cursor).toBeNull();
  });

  it('paginates equal timestamps without duplicates or gaps', async () => {
    const firstPage = await request(app.getHttpServer())
      .get('/v1/disbursements?limit=2')
      .expect(200);

    expect(firstPage.body.data.map((item: { id: string }) => item.id)).toEqual([
      'dsb_itest010',
      'dsb_itest009',
    ]);

    const secondPage = await request(app.getHttpServer())
      .get(`/v1/disbursements?limit=2&cursor=${firstPage.body.pagination.next_cursor}`)
      .expect(200);

    expect(secondPage.body.data.map((item: { id: string }) => item.id)).toEqual([
      'dsb_itest008',
      'dsb_itest007',
    ]);

    const thirdPage = await request(app.getHttpServer())
      .get(`/v1/disbursements?limit=2&cursor=${secondPage.body.pagination.next_cursor}`)
      .expect(200);

    expect(thirdPage.body.data.map((item: { id: string }) => item.id)).toEqual([
      'dsb_itest006',
      'dsb_itest005',
    ]);

    const fourthPage = await request(app.getHttpServer())
      .get(`/v1/disbursements?limit=2&cursor=${thirdPage.body.pagination.next_cursor}`)
      .expect(200);

    expect(fourthPage.body.data.map((item: { id: string }) => item.id)).toEqual(['dsb_itest004']);
    expect(fourthPage.body.pagination.next_cursor).toBeNull();

    const allIds = [
      ...firstPage.body.data,
      ...secondPage.body.data,
      ...thirdPage.body.data,
      ...fourthPage.body.data,
    ].map((item: { id: string }) => item.id);

    expect(new Set(allIds).size).toBe(7);
    expect(allIds).toEqual([
      'dsb_itest010',
      'dsb_itest009',
      'dsb_itest008',
      'dsb_itest007',
      'dsb_itest006',
      'dsb_itest005',
      'dsb_itest004',
    ]);
  });

  it('filters by status', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements?status=approved')
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe('dsb_itest009');
  });

  it('filters by distribuidor_id', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements?distribuidor_id=dist_001')
      .expect(200);

    expect(response.body.data.every((item: { distribuidor_id: string }) => item.distribuidor_id === 'dist_001')).toBe(
      true,
    );
    expect(response.body.data).toHaveLength(4);
  });

  it('filters by amount_min_cents', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements?amount_min_cents=200000')
      .expect(200);

    expect(response.body.data.every((item: { amount_cents: number }) => item.amount_cents >= 200000)).toBe(
      true,
    );
  });

  it('filters by amount_max_cents', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements?amount_max_cents=125000')
      .expect(200);

    expect(response.body.data.every((item: { amount_cents: number }) => item.amount_cents <= 125000)).toBe(
      true,
    );
  });

  it('filters by combined status, distribuidor_id and amount range', async () => {
    const response = await request(app.getHttpServer())
      .get(
        '/v1/disbursements?status=pending&distribuidor_id=dist_001&amount_min_cents=100000&amount_max_cents=200000',
      )
      .expect(200);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'dsb_itest006',
          status: 'pending',
          distribuidor_id: 'dist_001',
          amount_cents: 125000,
        }),
        expect.objectContaining({
          id: 'dsb_itest005',
          status: 'pending',
          distribuidor_id: 'dist_001',
          amount_cents: 175000,
        }),
      ]),
    );
    expect(response.body.data).toHaveLength(2);
  });

  it('returns an empty list with 200', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements?status=pending&distribuidor_id=dist_999')
      .expect(200);

    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toEqual({
      next_cursor: null,
      has_more: false,
    });
  });

  it('returns detail for an existing disbursement', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements/dsb_itest010')
      .expect(200);

    expect(response.body.data.id).toBe('dsb_itest010');
    expect(response.body.data.audit_log).toEqual([]);
    expect(response.headers['x-request-id']).toBeDefined();
  });

  it('returns 404 for a valid but missing id', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements/dsb_nonexistent')
      .expect(404);

    expect(response.body.error).toMatchObject({
      code: 'DISBURSEMENT_NOT_FOUND',
      message: 'Disbursement dsb_nonexistent was not found',
      details: null,
    });
    expect(response.body.error.request_id).toBeDefined();
    expect(response.headers['x-request-id']).toBeDefined();
  });

  it('returns 400 for an invalid id format', async () => {
    const response = await request(app.getHttpServer()).get('/v1/disbursements/invalid').expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.request_id).toBeDefined();
  });

  it('returns 400 for an invalid cursor', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements?cursor=invalid')
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toMatchObject({
      fields: {
        cursor: expect.any(String),
      },
    });
  });

  it('returns 400 for an inverted amount range', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/disbursements?amount_min_cents=5000&amount_max_cents=1000')
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for an out-of-range limit', async () => {
    const response = await request(app.getHttpServer()).get('/v1/disbursements?limit=0').expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
