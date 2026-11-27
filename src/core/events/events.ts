import { EVENT_MAP, LUNAR_NEW_YEAR_DATES, type EventId, type SeasonalEventDef } from '../../data/events';
import { computeModifiers, idleFoodPerSec } from '../economy/modifiers';
import type { GameState } from '../types';

function toUtcDays(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1) / 86_400_000);
}

/** Algoritmo Computus Gregoriano (Meeus/Jones/Butcher) retornando YYYY-MM-DD do Domingo de Pascoa. */
export function easterDate(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Retorna o evento sazonal ativo para uma data YYYY-MM-DD (ou override ?event=). */
export function activeSeasonalEvent(isoDate: string, overrideId?: string | null): SeasonalEventDef | null {
  if (overrideId && EVENT_MAP[overrideId]) return EVENT_MAP[overrideId]!;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dayNum = toUtcDays(isoDate);

  // Natal: 15 dez a 6 jan (cruza virada de ano)
  if ((m === 12 && d >= 15) || (m === 1 && d <= 6)) return EVENT_MAP.christmas!;

  // Halloween: 20 out a 3 nov
  if ((m === 10 && d >= 20) || (m === 11 && d <= 3)) return EVENT_MAP.halloween!;

  // Festa Junina: 1 jun a 30 jun
  if (m === 6) return EVENT_MAP.junina!;

  // Verao: 15 jul a 15 ago
  if ((m === 7 && d >= 15) || (m === 8 && d <= 15)) return EVENT_MAP.summer!;

  // Ano Novo Lunar (tabela 2026-2035: -2 dias a +12 dias)
  const lunar = LUNAR_NEW_YEAR_DATES[y];
  if (lunar) {
    const ld = toUtcDays(lunar);
    if (dayNum >= ld - 2 && dayNum <= ld + 12) return EVENT_MAP.lunar!;
  }

  // Pascoa (Computus: -7 dias a +7 dias)
  const ed = toUtcDays(easterDate(y));
  if (dayNum >= ed - 7 && dayNum <= ed + 7) return EVENT_MAP.easter!;

  return null;
}

export interface EventConversion {
  eventId: EventId;
  currencySpent: number;
  gemsGained: number;
}

/** Sincroniza evento ativo e converte moedas de eventos encerrados ha >=7 dias (10:1 em Gemas). */
export function syncSeasonalEvent(state: GameState, todayIso: string, overrideId?: string | null): EventConversion[] {
  const ev = activeSeasonalEvent(todayIso, overrideId);
  state.activeEventId = ev?.id ?? '';
  if (ev) state.eventLastSeen[ev.id] = todayIso;

  const todayNum = toUtcDays(todayIso);
  const conversions: EventConversion[] = [];
  for (const [id, bal] of Object.entries(state.eventCurrency)) {
    if (bal <= 0 || id === state.activeEventId) continue;
    const last = state.eventLastSeen[id];
    if (!last || todayNum - toUtcDays(last) >= 7) {
      const gems = Math.max(1, Math.floor(bal / 10));
      state.gems += gems;
      state.eventCurrency[id] = 0;
      conversions.push({ eventId: id as EventId, currencySpent: bal, gemsGained: gems });
    }
  }
  return conversions;
}

export function grantEventCurrency(state: GameState, amount: number): void {
  const id = state.activeEventId;
  if (!id || amount <= 0) return;
  state.eventCurrency[id] = (state.eventCurrency[id] ?? 0) + amount;
  state.eventProgress[id] = (state.eventProgress[id] ?? 0) + amount;
}

export function claimEventMilestone(state: GameState, eventId: string, step: number): boolean {
  const ev = EVENT_MAP[eventId];
  if (!ev) return false;
  const ms = ev.milestones.find((m) => m.step === step);
  if (!ms) return false;
  const claimed = (state.eventClaimedMilestones[eventId] ??= []);
  if (claimed.includes(step)) return false;
  if ((state.eventProgress[eventId] ?? 0) < ms.target) return false;

  claimed.push(step);
  if (ms.rewardKind === 'gems') {
    state.gems += ms.amount;
  } else if (ms.rewardKind === 'queen' && ms.queenId) {
    if (!state.ownedQueens.includes(ms.queenId)) state.ownedQueens.push(ms.queenId);
    else state.gems += 100;
  }
  return true;
}

export function buyEventShopItem(state: GameState, eventId: string, itemId: string): boolean {
  const ev = EVENT_MAP[eventId];
  if (!ev) return false;
  const item = ev.shop.find((i) => i.id === itemId);
  if (!item) return false;
  const bought = (state.eventShopBought[eventId] ??= []);
  if (item.kind !== 'timeskip' && bought.includes(itemId)) return false;
  const bal = state.eventCurrency[eventId] ?? 0;
  if (bal < item.cost) return false;

  state.eventCurrency[eventId] = bal - item.cost;
  if (item.kind === 'queen' && item.queenId) {
    if (!state.ownedQueens.includes(item.queenId)) state.ownedQueens.push(item.queenId);
    bought.push(itemId);
  } else if (item.kind === 'gems' && item.gems) {
    state.gems += item.gems;
    bought.push(itemId);
  } else if (item.kind === 'timeskip') {
    const mods = computeModifiers(state);
    const rate = idleFoodPerSec(state, mods).add(state.waveFoodEma.mul(0.5));
    state.food = state.food.add(rate.mul(7200));
  }
  return true;
}
