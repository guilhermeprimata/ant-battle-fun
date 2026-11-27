import Decimal from 'break_infinity.js';

export { Decimal };
export type D = Decimal;

/** Atalho para criar Decimal. */
export function D(v: number | string | Decimal): Decimal {
  return new Decimal(v);
}

export const ZERO = new Decimal(0);
export const ONE = new Decimal(1);

/** Verdadeiro se o valor e um Decimal finito e valido (sem NaN/Infinity). */
export function isSane(v: Decimal): boolean {
  return !Number.isNaN(v.mantissa) && Number.isFinite(v.mantissa) && Number.isFinite(v.exponent);
}
