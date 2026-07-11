const MAX_SAFE_CENTS = 9_007_199_254_740_991;

export type ParseMxnResult =
  | { success: true; cents: number | undefined }
  | { success: false; error: string };

export function parseMxnToCents(value: string): ParseMxnResult {
  const trimmed = value.trim();

  if (trimmed === '') {
    return { success: true, cents: undefined };
  }

  if (!/^\d+(\.\d{0,2})?$/.test(trimmed)) {
    return { success: false, error: 'Ingresa un monto válido en MXN.' };
  }

  const [wholePart, fractionalPart = ''] = trimmed.split('.');
  const whole = BigInt(wholePart ?? '0');
  const fraction = fractionalPart.padEnd(2, '0').slice(0, 2);
  const cents = whole * 100n + BigInt(fraction);

  if (cents < 0n) {
    return { success: false, error: 'El monto no puede ser negativo.' };
  }

  if (cents > BigInt(MAX_SAFE_CENTS)) {
    return { success: false, error: 'El monto está fuera del rango permitido.' };
  }

  return { success: true, cents: Number(cents) };
}

export function formatCentsToMxnInput(cents: number | undefined): string {
  if (cents === undefined) {
    return '';
  }

  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  if (fraction === 0) {
    return String(whole);
  }

  return `${whole}.${String(fraction).padStart(2, '0')}`;
}
