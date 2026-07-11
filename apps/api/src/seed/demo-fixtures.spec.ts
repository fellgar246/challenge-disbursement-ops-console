import {
  buildDemoAuditEvents,
  buildDemoDisbursements,
  DEMO_AUDIT_EVENT_COUNT,
  DEMO_DISBURSEMENT_COUNT,
} from './demo-fixtures';

describe('demo fixtures', () => {
  it('creates deterministic disbursement ids', () => {
    const disbursements = buildDemoDisbursements();
    expect(disbursements).toHaveLength(DEMO_DISBURSEMENT_COUNT);
    expect(disbursements[0]?.id).toBe('dsb_demo001');
    expect(disbursements[29]?.id).toBe('dsb_demo030');
  });

  it('creates consistent status distribution', () => {
    const disbursements = buildDemoDisbursements();
    const pending = disbursements.filter((item) => item.status === 'pending');
    const approved = disbursements.filter((item) => item.status === 'approved');
    const rejected = disbursements.filter((item) => item.status === 'rejected');

    expect(pending).toHaveLength(20);
    expect(approved).toHaveLength(5);
    expect(rejected).toHaveLength(5);
  });

  it('creates coherent audit events for terminal disbursements', () => {
    const disbursements = buildDemoDisbursements();
    const auditEvents = buildDemoAuditEvents(disbursements);

    expect(auditEvents).toHaveLength(DEMO_AUDIT_EVENT_COUNT);
    expect(auditEvents.every((event) => event.fromStatus === 'pending')).toBe(true);
    expect(auditEvents.every((event) => event.actor.length > 0)).toBe(true);
  });
});
