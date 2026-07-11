import { INestApplication } from '@nestjs/common';
import { DisbursementStatus, PrismaClient } from '@prisma/client';
import request from 'supertest';
import {
  createIntegrationTestApp,
  createTestPrismaClient,
  migrateTestDatabase,
  resetTestDatabase,
} from '../test/integration/test-database';

async function createPendingDisbursement(
  prisma: PrismaClient,
  id: string,
): Promise<void> {
  await prisma.disbursement.create({
    data: {
      id,
      tenderoId: `usr_${id}`,
      distribuidorId: 'dist_001',
      amountCents: 100000,
      currency: 'MXN',
      status: DisbursementStatus.pending,
      createdAt: new Date('2026-03-01T10:00:00.000Z'),
    },
  });
}

describe('Disbursement decisions (integration)', () => {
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
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('approves a pending disbursement', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest101');

    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest101/approve')
      .set('X-Actor-Id', 'ops_demo')
      .expect(200);

    expect(response.body.data).toMatchObject({
      id: 'dsb_itest101',
      status: 'approved',
      decided_by: 'ops_demo',
      reject_reason: null,
    });
    expect(response.body.data.decided_at).toBeTruthy();

    const auditEvents = await prisma.auditEvent.findMany({
      where: { disbursementId: 'dsb_itest101' },
    });
    expect(auditEvents).toHaveLength(1);
    expect(auditEvents[0]).toMatchObject({
      fromStatus: 'pending',
      toStatus: 'approved',
      actor: 'ops_demo',
      reason: null,
    });
  });

  it('replays approve without duplicating audit events', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest102');

    const first = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest102/approve')
      .set('X-Actor-Id', 'ops_demo')
      .expect(200);

    const second = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest102/approve')
      .set('X-Actor-Id', 'ops_other')
      .expect(200);

    expect(second.body.data.decided_at).toBe(first.body.data.decided_at);
    expect(second.body.data.decided_by).toBe('ops_demo');

    const auditEvents = await prisma.auditEvent.findMany({
      where: { disbursementId: 'dsb_itest102' },
    });
    expect(auditEvents).toHaveLength(1);
  });

  it('returns conflict when rejecting an approved disbursement', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest103');

    await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest103/approve')
      .set('X-Actor-Id', 'ops_demo')
      .expect(200);

    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest103/reject')
      .set('X-Actor-Id', 'ops_other')
      .send({ reason: 'Documentación incompleta' })
      .expect(409);

    expect(response.body.error).toMatchObject({
      code: 'INVALID_STATE_TRANSITION',
      details: {
        current_status: 'approved',
        requested_action: 'reject',
      },
    });

    const auditEvents = await prisma.auditEvent.findMany({
      where: { disbursementId: 'dsb_itest103' },
    });
    expect(auditEvents).toHaveLength(1);
  });

  it('rejects a pending disbursement with normalized reason', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest104');

    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest104/reject')
      .set('X-Actor-Id', 'ops_demo')
      .send({ reason: '  Documentación incompleta  ' })
      .expect(200);

    expect(response.body.data).toMatchObject({
      status: 'rejected',
      decided_by: 'ops_demo',
      reject_reason: 'Documentación incompleta',
    });

    const auditEvents = await prisma.auditEvent.findMany({
      where: { disbursementId: 'dsb_itest104' },
    });
    expect(auditEvents).toHaveLength(1);
    expect(auditEvents[0]?.reason).toBe('Documentación incompleta');
  });

  it('replays reject preserving first actor and reason', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest105');

    const first = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest105/reject')
      .set('X-Actor-Id', 'ops_demo')
      .send({ reason: 'Original reason' })
      .expect(200);

    const second = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest105/reject')
      .set('X-Actor-Id', 'ops_other')
      .send({ reason: 'Different reason' })
      .expect(200);

    expect(second.body.data.decided_at).toBe(first.body.data.decided_at);
    expect(second.body.data.decided_by).toBe('ops_demo');
    expect(second.body.data.reject_reason).toBe('Original reason');

    const auditEvents = await prisma.auditEvent.findMany({
      where: { disbursementId: 'dsb_itest105' },
    });
    expect(auditEvents).toHaveLength(1);
  });

  it('returns conflict when approving a rejected disbursement', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest106');

    await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest106/reject')
      .set('X-Actor-Id', 'ops_demo')
      .send({ reason: 'Rejected once' })
      .expect(200);

    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest106/approve')
      .set('X-Actor-Id', 'ops_other')
      .expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');

    const disbursement = await prisma.disbursement.findUniqueOrThrow({
      where: { id: 'dsb_itest106' },
    });
    expect(disbursement.status).toBe('rejected');
  });

  it('returns 404 for approve on missing disbursement', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_nonexistent/approve')
      .set('X-Actor-Id', 'ops_demo')
      .expect(404);

    expect(response.body.error.code).toBe('DISBURSEMENT_NOT_FOUND');
  });

  it('returns 404 for reject on missing disbursement', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_nonexistent/reject')
      .set('X-Actor-Id', 'ops_demo')
      .send({ reason: 'Valid reason' })
      .expect(404);

    expect(response.body.error.code).toBe('DISBURSEMENT_NOT_FOUND');
  });

  it('returns 400 when actor is missing', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest107');

    const approveResponse = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest107/approve')
      .expect(400);
    expect(approveResponse.body.error.code).toBe('VALIDATION_ERROR');

    const rejectResponse = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest107/reject')
      .send({ reason: 'Valid reason' })
      .expect(400);
    expect(rejectResponse.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for invalid actor and reject body', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest108');

    const invalidActor = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest108/approve')
      .set('X-Actor-Id', '   ')
      .expect(400);
    expect(invalidActor.body.error.code).toBe('VALIDATION_ERROR');

    const missingReason = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest108/reject')
      .set('X-Actor-Id', 'ops_demo')
      .send({})
      .expect(400);
    expect(missingReason.body.error.code).toBe('VALIDATION_ERROR');

    const shortReason = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest108/reject')
      .set('X-Actor-Id', 'ops_demo')
      .send({ reason: 'ab' })
      .expect(400);
    expect(shortReason.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for invalid disbursement id format', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/invalid/approve')
      .set('X-Actor-Id', 'ops_demo')
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns detail with ordered audit log', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest109');

    await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest109/approve')
      .set('X-Actor-Id', 'ops_demo')
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/v1/disbursements/dsb_itest109')
      .expect(200);

    expect(response.body.data.audit_log).toHaveLength(1);
    expect(response.body.data.audit_log[0]).toMatchObject({
      disbursement_id: 'dsb_itest109',
      from_status: 'pending',
      to_status: 'approved',
      actor_id: 'ops_demo',
      reason: null,
    });
  });

  it('handles concurrent approve requests with a single transition', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest110');

    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post('/v1/disbursements/dsb_itest110/approve')
        .set('X-Actor-Id', 'ops_a'),
      request(app.getHttpServer())
        .post('/v1/disbursements/dsb_itest110/approve')
        .set('X-Actor-Id', 'ops_b'),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const disbursement = await prisma.disbursement.findUniqueOrThrow({
      where: { id: 'dsb_itest110' },
    });
    const auditEvents = await prisma.auditEvent.findMany({
      where: { disbursementId: 'dsb_itest110' },
    });

    expect(disbursement.status).toBe('approved');
    expect(auditEvents).toHaveLength(1);
    expect(first.body.data.decided_at).toBe(second.body.data.decided_at);
    expect(first.body.data.decided_by).toBe(second.body.data.decided_by);
  });

  it('handles concurrent reject requests with a single transition', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest111');

    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post('/v1/disbursements/dsb_itest111/reject')
        .set('X-Actor-Id', 'ops_a')
        .send({ reason: 'Reason A' }),
      request(app.getHttpServer())
        .post('/v1/disbursements/dsb_itest111/reject')
        .set('X-Actor-Id', 'ops_b')
        .send({ reason: 'Reason B' }),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const disbursement = await prisma.disbursement.findUniqueOrThrow({
      where: { id: 'dsb_itest111' },
    });
    const auditEvents = await prisma.auditEvent.findMany({
      where: { disbursementId: 'dsb_itest111' },
    });

    expect(disbursement.status).toBe('rejected');
    expect(auditEvents).toHaveLength(1);
    expect(first.body.data.decided_at).toBe(second.body.data.decided_at);
    expect(first.body.data.decided_by).toBe(second.body.data.decided_by);
    expect(first.body.data.reject_reason).toBe(second.body.data.reject_reason);
  });

  it('handles concurrent approve and reject with one winner', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest112');

    const [approveResponse, rejectResponse] = await Promise.all([
      request(app.getHttpServer())
        .post('/v1/disbursements/dsb_itest112/approve')
        .set('X-Actor-Id', 'ops_a'),
      request(app.getHttpServer())
        .post('/v1/disbursements/dsb_itest112/reject')
        .set('X-Actor-Id', 'ops_b')
        .send({ reason: 'Concurrent rejection' }),
    ]);

    const statuses = [approveResponse.status, rejectResponse.status].sort();
    expect(statuses).toEqual([200, 409]);

    const disbursement = await prisma.disbursement.findUniqueOrThrow({
      where: { id: 'dsb_itest112' },
    });
    const auditEvents = await prisma.auditEvent.findMany({
      where: { disbursementId: 'dsb_itest112' },
    });

    expect(auditEvents).toHaveLength(1);
    expect(disbursement.status).toBe(auditEvents[0]?.toStatus);
    expect(
      approveResponse.status === 200 ? 'approved' : rejectResponse.status === 200 ? 'rejected' : null,
    ).toBe(disbursement.status);
  });

  it('rolls back disbursement update when audit insert violates uniqueness', async () => {
    await createPendingDisbursement(prisma, 'dsb_itest113');

    await prisma.auditEvent.create({
      data: {
        id: 'aud_conflict001',
        disbursementId: 'dsb_itest113',
        fromStatus: DisbursementStatus.pending,
        toStatus: DisbursementStatus.approved,
        actor: 'ops_fixture',
        reason: null,
        createdAt: new Date('2026-03-01T11:00:00.000Z'),
      },
    });

    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_itest113/approve')
      .set('X-Actor-Id', 'ops_demo')
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');

    const disbursement = await prisma.disbursement.findUniqueOrThrow({
      where: { id: 'dsb_itest113' },
    });
    expect(disbursement.status).toBe('pending');
    expect(disbursement.decidedAt).toBeNull();
    expect(disbursement.decidedBy).toBeNull();
  });
});

describe('Seed endpoint (integration)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  const originalNodeEnv = process.env['NODE_ENV'];

  beforeAll(async () => {
    migrateTestDatabase();
    prisma = createTestPrismaClient();
    await prisma.$connect();
    app = await createIntegrationTestApp(prisma);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    process.env['NODE_ENV'] = 'development';
  });

  afterAll(async () => {
    process.env['NODE_ENV'] = originalNodeEnv;
    await app.close();
    await prisma.$disconnect();
  });

  it('creates demo data on first run', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/seed')
      .expect(200);

    expect(response.body.data).toMatchObject({
      total_demo_disbursements: 30,
      total_demo_audit_events: 10,
    });
    expect(response.body.data.created_disbursements).toBe(30);
    expect(response.body.data.created_audit_events).toBe(10);
  });

  it('does not duplicate demo data on second run', async () => {
    await request(app.getHttpServer()).post('/v1/disbursements/seed').expect(200);

    const second = await request(app.getHttpServer())
      .post('/v1/disbursements/seed')
      .expect(200);

    expect(second.body.data.created_disbursements).toBe(0);
    expect(second.body.data.created_audit_events).toBe(0);

    const [disbursementCount, auditCount] = await Promise.all([
      prisma.disbursement.count(),
      prisma.auditEvent.count(),
    ]);
    expect(disbursementCount).toBe(30);
    expect(auditCount).toBe(10);
  });

  it('preserves operator decisions across seed reruns', async () => {
    await request(app.getHttpServer()).post('/v1/disbursements/seed').expect(200);

    const approved = await request(app.getHttpServer())
      .post('/v1/disbursements/dsb_demo001/approve')
      .set('X-Actor-Id', 'ops_block3')
      .expect(200);

    await request(app.getHttpServer()).post('/v1/disbursements/seed').expect(200);

    const detail = await request(app.getHttpServer())
      .get('/v1/disbursements/dsb_demo001')
      .expect(200);

    expect(detail.body.data.status).toBe('approved');
    expect(detail.body.data.decided_by).toBe('ops_block3');
    expect(detail.body.data.decided_at).toBe(approved.body.data.decided_at);
    expect(detail.body.data.audit_log).toHaveLength(1);
  });

  it('returns 404 in production without modifying data', async () => {
    process.env['NODE_ENV'] = 'production';

    const response = await request(app.getHttpServer())
      .post('/v1/disbursements/seed')
      .expect(404);

    expect(response.body.error.code).toBe('ROUTE_NOT_AVAILABLE');

    const disbursementCount = await prisma.disbursement.count();
    expect(disbursementCount).toBe(0);
  });
});
