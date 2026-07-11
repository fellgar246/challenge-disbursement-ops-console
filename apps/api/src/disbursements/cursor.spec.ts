import {
  CURSOR_VERSION,
  CursorDecodeError,
  decodeCursor,
  encodeCursor,
} from './cursor';

describe('cursor', () => {
  const createdAt = new Date('2026-05-20T10:30:00.000Z');
  const id = 'dsb_abc123';

  it('encodes and decodes a valid cursor', () => {
    const encoded = encodeCursor(createdAt, id);
    const decoded = decodeCursor(encoded);

    expect(decoded).toEqual({
      v: CURSOR_VERSION,
      created_at: createdAt.toISOString(),
      id,
    });
  });

  it('rejects invalid base64', () => {
    expect(() => decodeCursor('%%%')).toThrow(CursorDecodeError);
  });

  it('rejects invalid JSON', () => {
    const invalidJson = Buffer.from('not-json', 'utf8').toString('base64url');
    expect(() => decodeCursor(invalidJson)).toThrow(CursorDecodeError);
  });

  it('rejects an incomplete payload', () => {
    const incomplete = Buffer.from(JSON.stringify({ v: 1 }), 'utf8').toString('base64url');
    expect(() => decodeCursor(incomplete)).toThrow(CursorDecodeError);
  });

  it('rejects an invalid date', () => {
    const invalidDate = Buffer.from(
      JSON.stringify({ v: 1, created_at: 'not-a-date', id }),
      'utf8',
    ).toString('base64url');
    expect(() => decodeCursor(invalidDate)).toThrow(CursorDecodeError);
  });

  it('rejects an invalid id', () => {
    const invalidId = Buffer.from(
      JSON.stringify({ v: 1, created_at: createdAt.toISOString(), id: 'bad-id' }),
      'utf8',
    ).toString('base64url');
    expect(() => decodeCursor(invalidId)).toThrow(CursorDecodeError);
  });

  it('rejects an unknown cursor version', () => {
    const unknownVersion = Buffer.from(
      JSON.stringify({ v: 99, created_at: createdAt.toISOString(), id }),
      'utf8',
    ).toString('base64url');
    expect(() => decodeCursor(unknownVersion)).toThrow(CursorDecodeError);
  });
});
