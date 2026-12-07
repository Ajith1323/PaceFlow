/** Body-measurement conversions. Storage is always metric; conversion happens at the UI edge. */

export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;

export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const lbToKg = (lb: number) => lb * KG_PER_LB;

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
}

export const feetInchesToCm = (feet: number, inches: number) => (feet * 12 + inches) * CM_PER_INCH;

/** Rounds to `decimals` places without floating-point artefacts like 70.00000001. */
export function roundTo(value: number, decimals = 1): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/**
 * Parses user-typed numbers. Accepts "72", "72.5" and the comma decimal "72,5".
 * Returns undefined for blank input and NaN for anything unparseable.
 */
export function parseDecimal(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return undefined;
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}
