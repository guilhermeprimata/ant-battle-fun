import { BALANCE } from '../../data/balance';
import { computeModifiers, idleFoodPerSec } from '../economy/modifiers';
import { D, type Decimal } from '../math/decimal';
import type { GameState } from '../types';

const MAX_SANITY_SEC = 30 * 86400;

export interface OfflineReport {
  elapsedSec: number;
  cappedSec: number;
  foodGained: Decimal;
  larvaeGained: number;
}

/**
 * Calcula e aplica progresso offline (GDD 3.2):
 * - Relogio negativo -> 0; limite maximo absoluto de 30 dias, limitado pela Despensa (base 8h, max 24h).
 * - Comida = Idle/s * dt + (media movel de ondas * 0.5 * foodGlobal) * dt.
 */
export function applyOfflineProgress(state: GameState, lastSavedAt: number, nowMs: number): OfflineReport {
  const rawSec = (nowMs - lastSavedAt) / 1000;
  if (!Number.isFinite(rawSec) || rawSec <= 0) {
    return { elapsedSec: 0, cappedSec: 0, foodGained: D(0), larvaeGained: 0 };
  }
  const mods = computeModifiers(state);
  const elapsedSec = Math.min(rawSec, MAX_SANITY_SEC);
  const cappedSec = Math.min(elapsedSec, mods.offlineCapSec);

  const idlePart = idleFoodPerSec(state, mods).mul(cappedSec);
  const wavePart = state.waveFoodEma.mul(cappedSec * 0.5).mul(mods.foodGlobal);
  const foodGained = idlePart.add(wavePart);
  state.food = state.food.add(foodGained);

  let larvaeGained = 0;
  if (state.larvae < state.larvaeMax) {
    const total = state.larvaTimer + cappedSec;
    const hatched = Math.floor(total / BALANCE.larvaIntervalSec);
    larvaeGained = Math.min(state.larvaeMax - state.larvae, hatched);
    state.larvae += larvaeGained;
    state.larvaTimer = state.larvae >= state.larvaeMax ? 0 : total % BALANCE.larvaIntervalSec;
  }

  return { elapsedSec, cappedSec, foodGained, larvaeGained };
}
