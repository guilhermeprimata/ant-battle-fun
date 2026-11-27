import { signal } from '@preact/signals';
import ptBR from './pt-BR.json';
import enUS from './en-US.json';
import esES from './es-ES.json';
import zhCN from './zh-CN.json';
import ruRU from './ru-RU.json';

export type Locale = 'pt-BR' | 'en-US' | 'es-ES' | 'zh-CN' | 'ru-RU';
export const LOCALES: Locale[] = ['pt-BR', 'en-US', 'es-ES', 'zh-CN', 'ru-RU'];

type Dict = Record<string, string>;
const dicts: Record<Locale, Dict> = {
  'pt-BR': ptBR as Dict,
  'en-US': enUS as Dict,
  'es-ES': esES as Dict,
  'zh-CN': zhCN as Dict,
  'ru-RU': ruRU as Dict,
};

export const locale = signal<Locale>('pt-BR');

export function detectBrowserLocale(navLang?: string): Locale {
  const raw = (navLang ?? (typeof navigator !== 'undefined' ? navigator.language : '')).toLowerCase();
  if (raw.startsWith('en')) return 'en-US';
  if (raw.startsWith('es')) return 'es-ES';
  if (raw.startsWith('zh')) return 'zh-CN';
  if (raw.startsWith('ru')) return 'ru-RU';
  return 'pt-BR';
}

export function setLocale(l: Locale): void {
  locale.value = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

/**
 * Traduz uma chave. Params: {n} interpolacao. Plural: se params.count existir,
 * tenta `chave.one`/`chave.other` (etc.) via Intl.PluralRules antes da chave pura.
 * Fallback: pt-BR, depois a propria chave.
 */
export function t(key: string, params?: Record<string, string | number>): string {
  const loc = locale.value;
  let k = key;
  if (params && typeof params.count === 'number') {
    const cat = new Intl.PluralRules(loc).select(params.count);
    const pk = `${key}.${cat}`;
    if (dicts[loc][pk] !== undefined || dicts['pt-BR'][pk] !== undefined) k = pk;
  }
  const raw = dicts[loc][k] ?? dicts['pt-BR'][k] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_m, name: string) => String(params[name] ?? `{${name}}`));
}

export function dictionary(l: Locale): Dict {
  return dicts[l];
}
