import { DisbursementStatus } from '@prisma/client';
import { mapDisbursementToHttp } from './disbursement.mapper';

describe('mapDisbursementToHttp', () => {
  const baseRecord = {
    id: 'dsb_test001',
    tenderoId: 'usr_t001',
    distribuidorId: 'dist_001',
    amountCents: 250000,
    currency: 'MXN',
    createdAt: new Date('2026-05-20T10:30:00.000Z'),
  };

  it('keeps decision fields null for pending disbursements', () => {
    const mapped = mapDisbursementToHttp({
      ...baseRecord,
      status: DisbursementStatus.pending,
      decidedAt: null,
      decidedBy: null,
      rejectReason: null,
    });

    expect(mapped).toEqual({
      id: 'dsb_test001',
      tendero_id: 'usr_t001',
      distribuidor_id: 'dist_001',
      amount_cents: 250000,
      currency: 'MXN',
      status: 'pending',
      created_at: '2026-05-20T10:30:00.000Z',
      decided_at: null,
      decided_by: null,
      reject_reason: null,
    });
  });

  it('serializes approved decision fields', () => {
    const mapped = mapDisbursementToHttp({
      ...baseRecord,
      status: DisbursementStatus.approved,
      decidedAt: new Date('2026-05-21T12:00:00.000Z'),
      decidedBy: 'ops_demo',
      rejectReason: null,
    });

    expect(mapped.decided_at).toBe('2026-05-21T12:00:00.000Z');
    expect(mapped.decided_by).toBe('ops_demo');
    expect(mapped.reject_reason).toBeNull();
  });

  it('serializes rejected decision fields', () => {
    const mapped = mapDisbursementToHttp({
      ...baseRecord,
      status: DisbursementStatus.rejected,
      decidedAt: new Date('2026-05-21T12:00:00.000Z'),
      decidedBy: 'ops_demo',
      rejectReason: 'Insufficient documentation',
    });

    expect(mapped.reject_reason).toBe('Insufficient documentation');
  });

  it('does not expose internal persistence field names', () => {
    const mapped = mapDisbursementToHttp({
      ...baseRecord,
      status: DisbursementStatus.pending,
      decidedAt: null,
      decidedBy: null,
      rejectReason: null,
    });

    expect(mapped).not.toHaveProperty('tenderoId');
    expect(mapped).not.toHaveProperty('distribuidorId');
    expect(mapped).not.toHaveProperty('amountCents');
    expect(mapped).not.toHaveProperty('createdAt');
  });
});
