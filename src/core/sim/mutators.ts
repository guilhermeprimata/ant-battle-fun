import { hashString, Rng } from '../math/rng';

export type AbyssMutatorId = 'haste' | 'armored' | 'frenzied_ants' | 'regen_horde' | 'gold_rush' | 'air_assault';

export const ABYSS_MUTATORS: AbyssMutatorId[] = ['haste', 'armored', 'frenzied_ants', 'regen_horde', 'gold_rush', 'air_assault'];

export interface MutatorEffects {
  enemySpeedMult: number;
  enemyHpMult: number;
  enemyArmorAdd: number;
  enemyRegenPerSec: number;
  antRateMult: number;
  rewardMult: number;
  flyingSpeedMult: number;
}

/** Sorteia 1-2 mutadores deterministicos para ondas do Abismo Infinito (onda 301+). */
export function mutatorsForWave(wave: number): AbyssMutatorId[] {
  if (wave < 301) return [];
  const rng = new Rng(hashString(`abyss:${wave}`));
  const pool = [...ABYSS_MUTATORS];
  const count = wave >= 350 ? 2 : 1;
  const out: AbyssMutatorId[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(rng.next() * pool.length);
    out.push(pool.splice(idx, 1)[0]!);
  }
  return out;
}

export function computeMutatorEffects(ids: string[]): MutatorEffects {
  const fx: MutatorEffects = {
    enemySpeedMult: 1,
    enemyHpMult: 1,
    enemyArmorAdd: 0,
    enemyRegenPerSec: 0,
    antRateMult: 1,
    rewardMult: 1,
    flyingSpeedMult: 1,
  };
  for (const id of ids) {
    if (id === 'haste') fx.enemySpeedMult *= 1.25;
    if (id === 'armored') fx.enemyArmorAdd += 0.2;
    if (id === 'frenzied_ants') {
      fx.antRateMult *= 1.2;
      fx.enemyHpMult *= 1.3;
    }
    if (id === 'regen_horde') fx.enemyRegenPerSec += 0.02;
    if (id === 'gold_rush') {
      fx.rewardMult *= 2;
      fx.enemyHpMult *= 1.35;
    }
    if (id === 'air_assault') {
      fx.flyingSpeedMult *= 1.3;
      fx.rewardMult *= 1.25;
    }
  }
  return fx;
}
