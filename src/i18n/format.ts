import { Decimal, D } from '../core/math/decimal';

export type Notation = 'suffix' | 'scientific';

const BASE = ['', 'K', 'M', 'B', 'T'];

function suffixFor(i: number): string {
  if (i < BASE.length) return BASE[i]!;
  // aa, ab, ... az, ba ...
  const n = i - BASE.length;
  const a = String.fromCharCode(97 + (Math.floor(n / 26) % 26));
  const b = String.fromCharCode(97 + (n % 26));
  return a + b;
}

/** Formata numeros grandes: 1.23K, 4.56M ... aa, ab; ou notacao cientifica. */
export function formatNumber(v: number | Decimal, notation: Notation = 'suffix', locale = 'pt-BR'): string {
  const d = typeof v === 'number' ? D(v) : v;
  if (Number.isNaN(d.mantissa)) return '0';
  if (d.lt(1000)) {
    const n = d.toNumber();
    const digits = n < 10 && !Number.isInteger(n) ? 2 : n < 100 && !Number.isInteger(n) ? 1 : 0;
    return n.toLocaleString(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  }
  const e = d.exponent;
  if (notation === 'scientific') {
    return `${d.mantissa.toLocaleString(locale, { maximumFractionDigits: 2, minimumFractionDigits: 2 })}e${e}`;
  }
  const tier = Math.floor(e / 3);
  const scaled = d.mantissa * 10 ** (e - tier * 3);
  return `${scaled.toLocaleString(locale, { maximumFractionDigits: 2, minimumFractionDigits: 2 })}${suffixFor(tier)}`;
}

/** Duracao em segundos -> "1h 02m 03s". */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(r).padStart(2, '0')}s`;
  if (m > 0) return `${m}m ${String(r).padStart(2, '0')}s`;
  return `${r}s`;
}

/** Formata data YYYY-MM-DD pelo locale ativo. */
export function formatDate(isoDate: string, locale = 'pt-BR'): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(y, m - 1, d));
}
