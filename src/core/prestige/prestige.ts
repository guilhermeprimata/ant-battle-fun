import { BALANCE } from '../../data/balance';
import { D, type Decimal } from '../math/decimal';
import { researchLevel } from '../research/research';
import type { GameState } from '../types';

/** Feromon bruto correspondente a maior onda alcancada (GDD 6). */
export function grossPheromone(state: GameState): Decimal {
  if (state.maxWave < BALANCE.swarmMinWave) return D(0);
  const territoryMult = 1 + 0.05 * state.territories.length;
  const researchMult = 1 + 0.1 * researchLevel(state, 'eco_pheromone');
  const val = Math.floor((state.maxWave / 20) ** 2.2 * territoryMult * researchMult);
  return D(val);
}

/** Ganho incremental de Feromon ao Enxamear agora. */
export function previewSwarmPheromone(state: GameState): Decimal {
  const gross = grossPheromone(state);
  const diff = gross.sub(state.pheromoneClaimed);
  return diff.gt(0) ? diff : D(0);
}

export function canSwarm(state: GameState): boolean {
  return state.maxWave >= BALANCE.swarmMinWave && previewSwarmPheromone(state).gt(0);
}

/** Onda inicial apos Enxamear (Memoria da Colonia). */
export function startWaveAfterSwarm(state: GameState): number {
  const pct = Math.min(0.5, researchLevel(state, 'col_memory') * 0.1);
  if (pct <= 0) return 1;
  return Math.max(1, Math.floor(state.maxWave * pct));
}
