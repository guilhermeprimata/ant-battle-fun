import { BALANCE } from '../../data/balance';
import { QUEEN_MAP } from '../../data/queens';
import { TROPHY_MAP } from '../../data/rivals';
import { D, Decimal } from '../math/decimal';
import { researchLevel } from '../research/research';
import type { DmgType, GameState } from '../types';

export interface Modifiers {
  foodGlobal: Decimal;
  workerProd: Decimal;
  damageGlobal: Decimal;
  attackRate: number;
  rangeMult: number;
  levelCap: number;
  critChance: number;
  critMult: number;
  bossDmgMult: number;
  typeDmg: Record<DmgType, number>;
  abilityMult: number;
  antCost: number;
  chamberCost: number;
  sellRefund: number;
  crumbValueMult: number;
  crumbChanceAdd: number;
  queenHp: number;
  antHpMult: number;
  queenRegenPerSec: number;
  energyMult: number;
  larvaIntervalSec: number;
  farmAutoSec: number;
  offlineCapSec: number;
  offlineWaveRatio: number;
  nightPatrolWaves: number;
  startFood: number;
  larvaeBonus: number;
  speed3Unlocked: boolean;
  autoEvo: boolean;
  warSlots: number;
  warHpMult: number;
  warDmgMult: number;
  warEnergyMult: number;
  warCostMult: number;
  trophySlots: number;
  rematchExtra: number;
  desertImmune: boolean;
  extraMinis: number;
  offlineFoodMult: number;
}

/**
 * Pipeline centralizado de modificadores (GDD 3, 6, 7):
 * - Bonus dentro da mesma fonte somam (1 + k * lvl).
 * - Fontes distintas multiplicam (camaras * feromonNaoGasto * pesquisa * territorios * rainha).
 */
export function computeModifiers(state: GameState): Modifiers {
  const ch = state.chambers;
  const r = (id: string) => researchLevel(state, id);

  // Feromon nao gasto: +1% dano e +1% comida por Feromon
  const pheroBonus = D(1).add(state.pheromone.mul(0.01));

  // Territorios conquistados (exclui suspensos por contra-ataque): +3% comida idle + 1% por estrela
  const activeTerrs = state.territories.filter((id) => (state.suspendedTerritories[id] ?? 0) <= state.tick);
  const totalStars = activeTerrs.reduce((sum, id) => sum + (state.territoryStars[id] ?? 0), 0);
  const territoryFood = 1 + (activeTerrs.length * 0.03 + totalStars * 0.01) * (1 + 0.1 * r('war_territory'));

  // Trofeus equipados
  let tPhys = 0;
  let tAcid = 0;
  let tFire = 0;
  let tFood = 0;
  let tHp = 0;
  let tRate = 0;
  for (const tid of state.equippedTrophies) {
    const tr = TROPHY_MAP[tid];
    if (!tr) continue;
    if (tr.stat === 'phys') tPhys += tr.bonus;
    else if (tr.stat === 'acid') tAcid += tr.bonus;
    else if (tr.stat === 'fire') tFire += tr.bonus;
    else if (tr.stat === 'food') tFood += tr.bonus;
    else if (tr.stat === 'hp') tHp += tr.bonus;
    else if (tr.stat === 'rate') tRate += tr.bonus;
  }

  // Aura da Rainha equipada
  const aura = QUEEN_MAP[state.equippedQueen]?.aura;
  const qFood = aura === 'food10' ? 1.1 : aura === 'killFood20' ? 1.2 : 1;
  const qAcid = aura === 'acid15' ? 1.15 : 1;
  const qAntHp = aura === 'antHp20' ? 1.2 : 1;
  const qDmg = aura === 'nightDmg' ? 1.15 : aura === 'desertImmune' ? 1.1 : 1;
  const qCrit = aura === 'crit10' ? 0.1 : 0;
  const qWar = aura === 'war25' ? 1.25 : 1;

  const foodResearch = (1 + 0.15 * r('eco_food')) * (1 + 0.1 * r('eco_inf_food')) * (1 + tFood) * qFood;
  const foodGlobal = D(foodResearch).mul(pheroBonus);

  const workerProd = D(1 + 0.08 * ch.fungus)
    .mul(1 + 0.2 * r('eco_workers'))
    .mul(territoryFood);

  const dmgResearch = (1 + 0.1 * r('mil_dmg')) * (1 + 0.08 * r('mil_inf_dmg')) * qDmg;
  const damageGlobal = D(1 + 0.02 * ch.throne).mul(dmgResearch).mul(pheroBonus);

  const hpInf = 1 + 0.08 * r('col_inf_hp');
  const queenHp = (1 + 0.1 * ch.throne) * (1 + 0.15 * r('col_queen_hp')) * hpInf * (1 + tHp);
  const antHpMult = (1 + 0.1 * r('col_ant_hp')) * hpInf * (1 + tHp) * qAntHp;

  const offlineCapSec = Math.min(
    BALANCE.maxOfflineCapSec,
    BALANCE.baseOfflineCapSec + ch.pantry * 1800 + r('eco_offline') * 7200,
  );

  return {
    foodGlobal,
    workerProd,
    damageGlobal,
    attackRate: (1 + 0.05 * r('mil_rate')) * (1 + tRate),
    rangeMult: 1 + 0.05 * r('mil_range'),
    levelCap: BALANCE.levelCapBase + r('mil_cap') * 25,
    critChance: Math.min(0.75, 0.05 * r('mil_crit_chance') + qCrit),
    critMult: 2 + 0.25 * r('mil_crit_dmg'),
    bossDmgMult: 1 + 0.15 * r('mil_boss'),
    typeDmg: {
      physical: (1 + 0.12 * r('mil_phys')) * (1 + tPhys),
      acid: (1 + 0.12 * r('mil_acid')) * (1 + tAcid) * qAcid,
      fire: (1 + 0.12 * r('mil_fire')) * (1 + tFire),
      poison: 1,
    },
    abilityMult: 1 + 0.2 * r('mil_ability'),
    antCost: Math.max(0.5, 1 - 0.03 * r('eco_ant_cost')),
    chamberCost: Math.max(0.5, 1 - 0.03 * r('eco_chamber_cost')),
    sellRefund: Math.min(0.95, BALANCE.sellRefund + 0.05 * r('eco_sell')),
    crumbValueMult: 2 ** r('eco_crumbs'),
    crumbChanceAdd: 0.02 * r('eco_crumb_chance'),
    queenHp,
    antHpMult,
    queenRegenPerSec: BALANCE.queenRegenPerSec + 0.01 * r('col_queen_regen'),
    energyMult: 1 + 0.15 * r('col_energy'),
    larvaIntervalSec: Math.max(4, BALANCE.larvaIntervalSec * (1 - 0.1 * r('col_larva_speed'))),
    farmAutoSec: Math.max(15, BALANCE.autoAdvanceFarmSec - 10 * r('col_farm_auto')),
    offlineCapSec,
    offlineWaveRatio: 0.5 + 0.1 * r('eco_ema'),
    nightPatrolWaves: r('col_night_patrol') * 2,
    startFood: BALANCE.startFood + r('eco_start_food') * 500,
    larvaeBonus: ch.nursery * 2 + r('col_larvae') * 2,
    speed3Unlocked: r('col_speed3') > 0,
    autoEvo: r('col_auto_evo') > 0,
    warSlots: ch.barracks + r('war_slots'),
    warHpMult: (1 + 0.1 * r('war_hp')) * (1 + 0.08 * r('war_inf_power')) * qWar,
    warDmgMult: (1 + 0.1 * r('war_dmg')) * (1 + 0.08 * r('war_inf_power')) * qWar,
    warEnergyMult: 1 + 0.2 * r('war_energy'),
    warCostMult: Math.max(0.4, 1 - 0.1 * r('war_cost')),
    trophySlots: 3 + r('war_trophy'),
    rematchExtra: r('war_rematch'),
    desertImmune: aura === 'desertImmune',
    extraMinis: aura === 'mini1' ? 1 : 0,
    offlineFoodMult: aura === 'offline25' ? 1.25 : 1,
  };
}

/** Limite de larvas atual da colonia. */
export function larvaeCap(state: GameState, mods = computeModifiers(state)): number {
  return BALANCE.startLarvae + mods.larvaeBonus;
}

/** Comida/s gerada de forma idle pelas Operarias e multiplicadores. */
export function idleFoodPerSec(state: GameState, mods = computeModifiers(state)): Decimal {
  if (state.chambers.workers <= 0) return D(0);
  return D(state.chambers.workers).mul(mods.workerProd).mul(mods.foodGlobal);
}
