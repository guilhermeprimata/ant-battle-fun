import { computeModifiers, idleFoodPerSec } from '../economy/modifiers';
import { D, type Decimal } from '../math/decimal';
import type { GameState } from '../types';

const MAX_SANITY_SEC = 30 * 86400;

export interface OfflineReport {
  elapsedSec: number;
  cappedSec: number;
  foodGained: Decimal;
  larvaeGained: number;
  wavesAdvanced: number;
}

/**
 * Calcula e aplica progresso offline (GDD 3.2, 7):
 * - Relogio negativo -> 0; teto absoluto de 30 dias, limitado pela Despensa + pesquisa (8h..24h).
 * - Patrulha Noturna permite avancar ate +10 ondas offline (1 onda a cada 10 min).
 */
export function applyOfflineProgress(state: GameState, lastSavedAt: number, nowMs: number): OfflineReport {
  const rawSec = (nowMs - lastSavedAt) / 1000;
  if (!Number.isFinite(rawSec) || rawSec <= 0) {
    return { elapsedSec: 0, cappedSec: 0, foodGained: D(0), larvaeGained: 0, wavesAdvanced: 0 };
  }
  const mods = computeModifiers(state);
  const elapsedSec = Math.min(rawSec, MAX_SANITY_SEC);
  const cappedSec = Math.min(elapsedSec, mods.offlineCapSec);

  const idlePart = idleFoodPerSec(state, mods).mul(cappedSec);
  const wavePart = state.waveFoodEma.mul(cappedSec * mods.offlineWaveRatio).mul(mods.foodGlobal);
  const foodGained = idlePart.add(wavePart).mul(mods.offlineFoodMult);
  state.food = state.food.add(foodGained);

  let larvaeGained = 0;
  if (state.larvae < state.larvaeMax) {
    const total = state.larvaTimer + cappedSec;
    const hatched = Math.floor(total / mods.larvaIntervalSec);
    larvaeGained = Math.min(state.larvaeMax - state.larvae, hatched);
    state.larvae += larvaeGained;
    state.larvaTimer = state.larvae >= state.larvaeMax ? 0 : total % mods.larvaIntervalSec;
  }

  let wavesAdvanced = 0;
  if (mods.nightPatrolWaves > 0 && state.ants.length > 0 && !state.farm) {
    wavesAdvanced = Math.min(mods.nightPatrolWaves, Math.floor(cappedSec / 600));
    if (wavesAdvanced > 0) {
      state.wave += wavesAdvanced;
      state.maxWave = Math.max(state.maxWave, state.wave);
    }
  }

  return { elapsedSec, cappedSec, foodGained, larvaeGained, wavesAdvanced };
}
