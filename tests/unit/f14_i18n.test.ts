import { describe, expect, it } from 'vitest';
import { detectBrowserLocale, dictionary, LOCALES, setLocale, t } from '../../src/i18n';
import { formatDate, formatNumber } from '../../src/i18n/format';

describe('F14 — Internacionalizacao completa', () => {
  it('todos os 5 idiomas possuem todas as chaves de pt-BR sem valores vazios', () => {
    const baseKeys = Object.keys(dictionary('pt-BR'));
    expect(baseKeys.length).toBeGreaterThan(400);
    for (const loc of LOCALES) {
      const d = dictionary(loc);
      for (const k of baseKeys) {
        expect(d[k], `Falta chave ${k} em ${loc}`).toBeTruthy();
      }
    }
  });

  it('deteccao automatica de idioma e formatacao por locale', () => {
    expect(detectBrowserLocale('en-GB')).toBe('en-US');
    expect(detectBrowserLocale('es-MX')).toBe('es-ES');
    expect(detectBrowserLocale('zh-Hans-CN')).toBe('zh-CN');
    expect(detectBrowserLocale('ru-RU')).toBe('ru-RU');
    expect(detectBrowserLocale('fr-FR')).toBe('pt-BR');

    setLocale('ru-RU');
    expect(t('enemies.count', { count: 2 })).toContain('врага');
    setLocale('zh-CN');
    expect(t('tab.shop')).toBe('商店');
    setLocale('pt-BR');

    expect(formatNumber(12345, 'suffix', 'en-US')).toContain('K');
    expect(formatDate('2026-08-15', 'en-US')).toContain('2026');
  });
});
