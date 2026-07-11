import { describe, expect, it } from 'vitest';
import { parseActorIdHeader } from './actor-parser';
import { parseRejectDisbursementBody } from './reject-parser';
import { evaluateDisbursementAction } from './state-machine';

describe('evaluateDisbursementAction', () => {
  it('allows transition from pending with approve', () => {
    expect(evaluateDisbursementAction('pending', 'approve')).toBe('transition');
  });

  it('allows transition from pending with reject', () => {
    expect(evaluateDisbursementAction('pending', 'reject')).toBe('transition');
  });

  it('replays approve on approved', () => {
    expect(evaluateDisbursementAction('approved', 'approve')).toBe('replay');
  });

  it('replays reject on rejected', () => {
    expect(evaluateDisbursementAction('rejected', 'reject')).toBe('replay');
  });

  it('conflicts when rejecting an approved disbursement', () => {
    expect(evaluateDisbursementAction('approved', 'reject')).toBe('conflict');
  });

  it('conflicts when approving a rejected disbursement', () => {
    expect(evaluateDisbursementAction('rejected', 'approve')).toBe('conflict');
  });
});

describe('parseActorIdHeader', () => {
  it('accepts a valid actor', () => {
    expect(parseActorIdHeader('ops_demo')).toEqual({ success: true, data: 'ops_demo' });
  });

  it('trims surrounding whitespace', () => {
    expect(parseActorIdHeader('  ops_demo  ')).toEqual({ success: true, data: 'ops_demo' });
  });

  it('rejects a missing actor', () => {
    expect(parseActorIdHeader(undefined).success).toBe(false);
  });

  it('rejects an empty actor', () => {
    expect(parseActorIdHeader('   ').success).toBe(false);
  });

  it('rejects an actor that is too long', () => {
    expect(parseActorIdHeader('a'.repeat(101)).success).toBe(false);
  });

  it('rejects an array header value', () => {
    expect(parseActorIdHeader(['ops_demo']).success).toBe(false);
  });

  it('rejects unsafe characters', () => {
    expect(parseActorIdHeader('ops<script>').success).toBe(false);
  });
});

describe('parseRejectDisbursementBody', () => {
  it('accepts a valid reason', () => {
    const result = parseRejectDisbursementBody({ reason: 'Documentación incompleta' });
    expect(result).toEqual({ success: true, data: { reason: 'Documentación incompleta' } });
  });

  it('trims reason before validation', () => {
    const result = parseRejectDisbursementBody({ reason: '  valid reason  ' });
    expect(result).toEqual({ success: true, data: { reason: 'valid reason' } });
  });

  it('rejects a missing body', () => {
    expect(parseRejectDisbursementBody(undefined).success).toBe(false);
  });

  it('rejects a non-string reason', () => {
    expect(parseRejectDisbursementBody({ reason: 123 }).success).toBe(false);
  });

  it('rejects an empty reason', () => {
    expect(parseRejectDisbursementBody({ reason: '   ' }).success).toBe(false);
  });

  it('rejects a reason with 2 characters', () => {
    expect(parseRejectDisbursementBody({ reason: 'ab' }).success).toBe(false);
  });

  it('accepts a reason with 3 characters', () => {
    expect(parseRejectDisbursementBody({ reason: 'abc' }).success).toBe(true);
  });

  it('accepts a reason with 500 characters', () => {
    expect(parseRejectDisbursementBody({ reason: 'a'.repeat(500) }).success).toBe(true);
  });

  it('rejects a reason with 501 characters', () => {
    expect(parseRejectDisbursementBody({ reason: 'a'.repeat(501) }).success).toBe(false);
  });
});
