import { BALANCE } from '../../data/balance';
import { D, Decimal } from '../math/decimal';
import type { GameState } from '../types';

export interface Modifiers {
  /** Multiplicador global de Comida (kills, migalhas, idle). */
  foodGlobal: Decimal;
  /** Multiplicador da producao das Operarias (Camara de Fungos, etc.). */
  workerProd: Decimal;
  /** Multiplicador global de dano das formigas. */
  damageGlobal: Decimal;
  /** Multiplicador na velocidade de ataque. */
  attackRate: number;
  /** Fator de custo de upgrades de formigas (<= 1). */
  antCost: number;
  /** Multiplicador no HP maximo da Rainha. */
  queenHp: number;
  /** Limite maximo de progresso offline em segundos. */
  offlineCapSec: number;
  /** Bonus de limite de larvas alem da base inicial. */
  larvaeBonus: number;
  /** Slots extras para Guerra de Hordas. */
  warSlots: number;
}

/**
 * Pipeline centralizado de modificadores:
 * - Dentro de uma mesma fonte (ex.: niveis de uma camara, nos de pesquisa) os bonus somam (1 + k * lvl).
 * - Entre fontes distintas (camaras * feromon * pesquisa * rainha * territorios) os fatores multiplicam.
 */
export function computeModifiers(state: GameState): Modifiers {
  const ch = state.chambers;
  const workerProd = D(1 + 0.08 * ch.fungus);
  const damageGlobal = D(1 + 0.02 * ch.throne);
  const queenHp = 1 + 0.1 * ch.throne;
  const offlineCapSec = Math.min(BALANCE.maxOfflineCapSec, BALANCE.baseOfflineCapSec + ch.pantry * 1800);
  return {
    foodGlobal: D(1),
    workerProd,
    damageGlobal,
    attackRate: 1,
    antCost: 1,
    queenHp,
    offlineCapSec,
    larvaeBonus: ch.nursery * 2,
    warSlots: ch.barracks,
  };
}

/** Limite de larvas atual da colônia. */
export function larvaeCap(state: GameState, mods = computeModifiers(state)): number {
  return BALANCE.startLarvae + mods.larvaeBonus;
}

/** Comida/s gerada de forma idle pelas Operarias e multiplicadores. */
export function idleFoodPerSec(state: GameState, mods = computeModifiers(state)): Decimal {
  if (state.chambers.workers <= 0) return D(0);
  return D(state.chambers.workers).mul(mods.workerProd).mul(mods.foodGlobal);
}
