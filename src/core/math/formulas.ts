import { BALANCE } from '../../data/balance';
import { D, Decimal } from './decimal';

/** Inimigos comuns na onda n (GDD 4.2). */
export function enemiesInWave(n: number): number {
  return Math.min(BALANCE.waveBase + Math.floor(BALANCE.wavePerWave * n), BALANCE.waveCap);
}

/** HP de um inimigo com HP base `base` na onda n. */
export function enemyHp(base: number, n: number, biomeMult = 1): Decimal {
  return D(base).mul(D(BALANCE.hpGrowth).pow(n - 1)).mul(biomeMult);
}

/** Recompensa de um inimigo com recompensa base `base` na onda n. */
export function enemyReward(base: number, n: number): Decimal {
  return D(base).mul(D(BALANCE.rewardGrowth).pow(n - 1));
}

/** Custo para subir do nivel L para L+1. */
export function levelCost(base: number, level: number): Decimal {
  return D(base).mul(D(BALANCE.costGrowth).pow(level - 1));
}

/** Custo total para subir `count` niveis a partir de `level` (soma geometrica fechada). */
export function levelCostBulk(base: number, level: number, count: number): Decimal {
  if (count <= 0) return D(0);
  const r = BALANCE.costGrowth;
  const first = levelCost(base, level);
  return first.mul(D(r).pow(count).sub(1)).div(r - 1);
}

/** Maior numero de niveis comprados com `budget` a partir de `level`, limitado por `cap` niveis. */
export function maxAffordableLevels(base: number, level: number, budget: Decimal, cap: number): number {
  const first = levelCost(base, level);
  if (budget.lt(first)) return 0;
  const r = BALANCE.costGrowth;
  // budget >= first*(r^k-1)/(r-1)  =>  k <= log_r(budget*(r-1)/first + 1)
  const k = Math.floor(budget.mul(r - 1).div(first).add(1).log10() / Math.log10(r));
  let n = Math.max(0, Math.min(k, cap));
  while (n > 0 && levelCostBulk(base, level, n).gt(budget)) n--;
  return n;
}

/** Dano por ataque de uma formiga de nivel L (GDD 4.4). */
export function antDamage(base: number, level: number, mult: Decimal = D(1)): Decimal {
  return D(base).mul(level).mul(2 ** Math.floor(level / BALANCE.evolveEvery)).mul(mult);
}

/** HP de uma formiga de nivel L. */
export function antHp(base: number, level: number): number {
  return base * (1 + 0.12 * (level - 1)) * 1.5 ** Math.floor(level / BALANCE.evolveEvery);
}

/** Reducao de dano por armadura/resistencia (0..0.95). Valores negativos aumentam o dano. */
export function mitigation(resist: number): number {
  return 1 - Math.min(0.95, resist);
}
