import { describe, expect, it } from 'vitest';
import {
  activeSeasonalEvent,
  buyEventShopItem,
  claimEventMilestone,
  easterDate,
  grantEventCurrency,
  syncSeasonalEvent,
} from '../../src/core/events/events';
import { createInitialState } from '../../src/core/state/state';

describe('F15 — Eventos sazonais', () => {
  it('detecta datas de borda corretamente (Natal na virada de ano, Halloween, Junina, Verao, Pascoa Computus, Lunar 2026-2035)', () => {
    expect(easterDate(2026)).toBe('2026-04-05');
    expect(easterDate(2027)).toBe('2027-03-28');
    expect(easterDate(2030)).toBe('2030-04-21');

    expect(activeSeasonalEvent('2026-12-15')?.id).toBe('christmas');
    expect(activeSeasonalEvent('2026-12-31')?.id).toBe('christmas');
    expect(activeSeasonalEvent('2027-01-01')?.id).toBe('christmas');
    expect(activeSeasonalEvent('2027-01-06')?.id).toBe('christmas');
    expect(activeSeasonalEvent('2027-01-07')).toBeNull();

    expect(activeSeasonalEvent('2026-10-20')?.id).toBe('halloween');
    expect(activeSeasonalEvent('2026-11-03')?.id).toBe('halloween');
    expect(activeSeasonalEvent('2026-11-04')).toBeNull();

    expect(activeSeasonalEvent('2026-06-15')?.id).toBe('junina');
    expect(activeSeasonalEvent('2026-08-01')?.id).toBe('summer');
    expect(activeSeasonalEvent('2026-02-17')?.id).toBe('lunar');
    expect(activeSeasonalEvent('2035-02-08')?.id).toBe('lunar');
    expect(activeSeasonalEvent('2026-04-05')?.id).toBe('easter');

    // override dev
    expect(activeSeasonalEvent('2026-05-01', 'halloween')?.id).toBe('halloween');
  });

  it('converte moeda 10:1 em Gemas apos 7 dias do fim do evento e desbloqueia Rainha na trilha/loja', () => {
    const s = createInitialState(1);
    syncSeasonalEvent(s, '2026-10-31');
    expect(s.activeEventId).toBe('halloween');
    grantEventCurrency(s, 1500);
    expect(s.eventCurrency.halloween).toBe(1500);

    // resgata marco 10 -> desbloqueia Rainha Abobora
    expect(claimEventMilestone(s, 'halloween', 10)).toBe(true);
    expect(s.ownedQueens).toContain('pumpkin');

    // compra na loja do evento
    expect(buyEventShopItem(s, 'halloween', 'halloween_gems_sm')).toBe(true);
    expect(s.gems).toBe(25);
    expect(s.eventCurrency.halloween).toBe(1400);

    // 3 dias apos fim -> ainda nao converte
    expect(syncSeasonalEvent(s, '2026-11-04')).toHaveLength(0);
    expect(s.eventCurrency.halloween).toBe(1400);

    // >= 7 dias apos ultimo visto (2026-10-31 -> 2026-11-08) -> converte 1400 -> +140 gemas
    const conv = syncSeasonalEvent(s, '2026-11-08');
    expect(conv).toHaveLength(1);
    expect(conv[0]!.gemsGained).toBe(140);
    expect(s.eventCurrency.halloween).toBe(0);
    expect(s.gems).toBe(165);
  });
});
