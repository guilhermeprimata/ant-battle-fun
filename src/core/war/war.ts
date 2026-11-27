import { ANTS } from '../../data/ants';
import { RIVAL_MAP } from '../../data/rivals';
import type { RivalData } from '../../data/schemas';
import { computeModifiers } from '../economy/modifiers';
import { D, type Decimal } from '../math/decimal';
import { hashString, Rng } from '../math/rng';
import { recordMissionProgress } from '../missions/missions';
import type { GameState } from '../types';

const ANT_MAP = Object.fromEntries(ANTS.map((a) => [a.id, a]));

export interface WarUnit {
  id: number;
  def: string;
  lane: number;
  x: number;
  hp: number;
  maxHp: number;
  dmg: number;
  range: number;
  rate: number;
  speed: number;
  cd: number;
  retreatT: number;
}

export interface WarDefender {
  id: number;
  def: string;
  lane: number;
  x: number;
  hp: number;
  maxHp: number;
  dmg: number;
  range: number;
  rate: number;
  cd: number;
}

export interface WarResult {
  rivalId: string;
  won: boolean;
  stars: number;
  elapsedSec: number;
  initialCount: number;
  survived: number;
  survivorsByDef: Record<string, number>;
  gemsGained: number;
  foodGained: Decimal;
  trophyId: string | null;
}

export function hordeCapacity(state: GameState): number {
  return 6 + computeModifiers(state).warSlots;
}

export function hordeUsed(roster: Record<string, number>): number {
  let sum = 0;
  for (const [id, n] of Object.entries(roster)) {
    const def = ANT_MAP[id];
    if (def && n > 0) sum += n * def.larvae;
  }
  return sum;
}

export function trainUnitCost(defId: string, state: GameState): Decimal {
  const def = ANT_MAP[defId];
  if (!def) return D(0);
  const mods = computeModifiers(state);
  const matching = state.ants.filter((a) => a.def === defId);
  const avgLvl = matching.length > 0 ? matching.reduce((s, a) => s + a.level, 0) / matching.length : 1;
  return D(def.cost * 2 * 1.08 ** (avgLvl - 1) * mods.warCostMult);
}

export function trainHordeUnit(state: GameState, defId: string, count = 1): number {
  const def = ANT_MAP[defId];
  if (!def || count <= 0) return 0;
  const cap = hordeCapacity(state);
  let bought = 0;
  for (let i = 0; i < count; i++) {
    if (hordeUsed(state.hordeRoster) + def.larvae > cap) break;
    const cost = trainUnitCost(defId, state);
    if (state.food.lt(cost)) break;
    state.food = state.food.sub(cost);
    state.hordeRoster[defId] = (state.hordeRoster[defId] ?? 0) + 1;
    bought++;
  }
  return bought;
}

/** Monta sugestao equilibrada de horda cabendo na capacidade do Quartel. */
export function recommendedHorde(rival: RivalData, state: GameState): Record<string, number> {
  const cap = hordeCapacity(state);
  const out: Record<string, number> = {};
  let left = cap;
  const order = rival.defenses.length >= 4 ? ['cutter', 'soldier', 'spitter', 'bomber'] : ['soldier', 'spitter', 'cutter', 'bomber'];
  let idx = 0;
  while (left > 0 && idx < 40) {
    const id = order[idx % order.length]!;
    const def = ANT_MAP[id]!;
    if (def.larvae <= left) {
      out[id] = (out[id] ?? 0) + 1;
      left -= def.larvae;
    }
    idx++;
  }
  return out;
}

export function equipTrophy(state: GameState, trophyId: string): boolean {
  if (!state.trophies.includes(trophyId)) return false;
  if (state.equippedTrophies.includes(trophyId)) {
    state.equippedTrophies = state.equippedTrophies.filter((x) => x !== trophyId);
    return true;
  }
  const max = computeModifiers(state).trophySlots;
  if (state.equippedTrophies.length >= max) return false;
  state.equippedTrophies.push(trophyId);
  return true;
}

export function canRematch(state: GameState, rivalId: string, todayKey: string): boolean {
  if (!state.territories.includes(rivalId)) return true; // ainda nao conquistado
  const used = state.rematchDay === todayKey ? (state.rematchCounts[rivalId] ?? 0) : 0;
  return used < 1 + computeModifiers(state).rematchExtra;
}

/** Simulacao deterministica de batalha na Guerra de Hordas (3 faixas, 90s, 3 levas, 3 habilidades). */
export class WarBattle {
  readonly rival: RivalData;
  readonly dt = 0.05;
  readonly maxTime = 90;
  elapsed = 0;
  hallHp: number;
  readonly hallMaxHp: number;
  energy = 30;
  frenzyT = 0;
  units: WarUnit[] = [];
  defenders: WarDefender[] = [];
  reserveWaves: { def: string; lane: number }[][] = [[], [], []];
  waveIdx = 0;
  initialCount = 0;
  finished = false;
  won = false;
  private nextId = 1;
  private rng: Rng;
  private warHpMult: number;
  private warDmgMult: number;
  private warEnergyMult: number;
  private unitScale: number;

  constructor(rival: RivalData, roster: Record<string, number>, state: GameState, seed = 1) {
    this.rival = rival;
    this.hallHp = rival.hallHp;
    this.hallMaxHp = rival.hallHp;
    this.rng = new Rng(seed);
    const mods = computeModifiers(state);
    this.warHpMult = mods.warHpMult;
    this.warDmgMult = mods.warDmgMult * Math.min(1e6, mods.damageGlobal.toNumber());
    this.warEnergyMult = mods.warEnergyMult;
    const maxAntLvl = state.ants.reduce((m, a) => Math.max(m, a.level), 1);
    this.unitScale = 1 + 0.18 * (maxAntLvl - 1) + 0.04 * state.maxWave;

    // cria defensores rivais
    for (const d of rival.defenses) {
      const ad = ANT_MAP[d.def] ?? ANTS[0]!;
      const scale = 1 + 0.16 * (d.level - 1);
      this.defenders.push({
        id: this.nextId++,
        def: ad.id,
        lane: d.lane,
        x: d.x,
        hp: ad.hp * 1.4 * scale,
        maxHp: ad.hp * 1.4 * scale,
        dmg: Math.max(4, ad.damage) * scale,
        range: Math.max(1.2, ad.range * 0.7),
        rate: ad.rate,
        cd: 0,
      });
    }

    // distribui a horda em 3 levas pelas 3 faixas
    const flat: string[] = [];
    for (const [id, n] of Object.entries(roster)) {
      for (let i = 0; i < n; i++) flat.push(id);
    }
    this.initialCount = flat.length;
    flat.forEach((def, i) => {
      const wave = i % 3;
      const lane = i % 3;
      this.reserveWaves[wave]!.push({ def, lane });
    });

    // libera 1a leva imediatamente
    this.releaseWave();
  }

  hasReserveWaves(): boolean {
    return this.waveIdx < this.reserveWaves.length && this.reserveWaves.slice(this.waveIdx).some((w) => w.length > 0);
  }

  releaseWave(): boolean {
    if (this.finished || this.waveIdx >= this.reserveWaves.length) return false;
    const wave = this.reserveWaves[this.waveIdx++]!;
    for (const item of wave) {
      const ad = ANT_MAP[item.def] ?? ANTS[0]!;
      const hp = ad.hp * 1.5 * this.warHpMult * this.unitScale;
      const dmg = Math.max(6, ad.damage || 6) * this.warDmgMult * this.unitScale;
      this.units.push({
        id: this.nextId++,
        def: ad.id,
        lane: item.lane,
        x: 0.2 + this.rng.next() * 0.5,
        hp,
        maxHp: hp,
        dmg,
        range: Math.max(0.8, ad.range * 0.65),
        rate: ad.rate,
        speed: ad.blocker ? 1.0 : 1.4,
        cd: 0,
        retreatT: 0,
      });
    }
    return wave.length > 0;
  }

  castAbility(kind: 'acidRain' | 'frenzy' | 'retreat'): boolean {
    if (this.finished) return false;
    const cost = kind === 'retreat' ? 40 : 50;
    if (this.energy < cost) return false;
    this.energy -= cost;
    if (kind === 'acidRain') {
      const dmg = 90 * this.warDmgMult * this.unitScale;
      for (const d of this.defenders) if (d.hp > 0) d.hp -= dmg;
      this.hallHp = Math.max(0, this.hallHp - dmg * 0.4);
    } else if (kind === 'frenzy') {
      this.frenzyT = 8;
    } else {
      for (const u of this.units) {
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.25);
        u.retreatT = 2;
      }
    }
    return true;
  }

  tick(): void {
    if (this.finished) return;
    this.elapsed += this.dt;
    this.energy = Math.min(100, this.energy + 6 * this.warEnergyMult * this.dt);
    if (this.frenzyT > 0) this.frenzyT = Math.max(0, this.frenzyT - this.dt);

    // libera levas restantes automaticamente a cada 12s se jogador nao clicou
    if (this.waveIdx === 1 && this.elapsed >= 12) this.releaseWave();
    if (this.waveIdx === 2 && this.elapsed >= 24) this.releaseWave();

    const frenzy = this.frenzyT > 0 ? 1.5 : 1;

    // unidades da horda
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      u.cd = Math.max(0, u.cd - this.dt);
      if (u.retreatT > 0) {
        u.retreatT = Math.max(0, u.retreatT - this.dt);
        u.x = Math.max(0.2, u.x - u.speed * 0.8 * this.dt);
        continue;
      }
      const defTarget = this.defenders.find((d) => d.hp > 0 && d.lane === u.lane && d.x >= u.x - 0.3 && d.x - u.x <= u.range);
      if (defTarget) {
        if (u.cd <= 0) {
          u.cd = 1 / (u.rate * frenzy);
          defTarget.hp -= u.dmg;
          if (defTarget.hp <= 0) this.energy = Math.min(100, this.energy + 8);
        }
      } else if (10 - u.x <= u.range) {
        if (u.cd <= 0) {
          u.cd = 1 / (u.rate * frenzy);
          this.hallHp = Math.max(0, this.hallHp - u.dmg);
        }
      } else {
        u.x = Math.min(10, u.x + u.speed * frenzy * this.dt);
      }
    }

    // defensores rivais
    for (const d of this.defenders) {
      if (d.hp <= 0) continue;
      d.cd = Math.max(0, d.cd - this.dt);
      if (d.cd > 0) continue;
      const target = this.units.find((u) => u.hp > 0 && u.lane === d.lane && Math.abs(u.x - d.x) <= d.range);
      if (target) {
        d.cd = 1 / d.rate;
        target.hp -= d.dmg;
      }
    }

    this.units = this.units.filter((u) => u.hp > 0);
    this.defenders = this.defenders.filter((d) => d.hp > 0);

    if (this.hallHp <= 0) {
      this.finished = true;
      this.won = true;
    } else if (this.elapsed >= this.maxTime || (this.units.length === 0 && !this.hasReserveWaves())) {
      this.finished = true;
      this.won = false;
    }
  }

  result(): WarResult {
    const survivorsByDef: Record<string, number> = {};
    let survived = 0;
    for (const u of this.units) {
      survivorsByDef[u.def] = (survivorsByDef[u.def] ?? 0) + 1;
      survived++;
    }
    for (let w = this.waveIdx; w < this.reserveWaves.length; w++) {
      for (const item of this.reserveWaves[w]!) {
        survivorsByDef[item.def] = (survivorsByDef[item.def] ?? 0) + 1;
        survived++;
      }
    }
    let stars = 0;
    if (this.won) {
      stars = 1;
      const casualties = this.initialCount - survived;
      if (this.initialCount > 0 && casualties < this.initialCount * 0.5) {
        stars = 2;
        if (this.elapsed < 45) stars = 3;
      }
    }
    return {
      rivalId: this.rival.id,
      won: this.won,
      stars,
      elapsedSec: this.elapsed,
      initialCount: this.initialCount,
      survived,
      survivorsByDef,
      gemsGained: 0,
      foodGained: D(0),
      trophyId: null,
    };
  }

  hash(): string {
    return hashString(`${this.elapsed.toFixed(2)}|${this.hallHp.toFixed(2)}|${this.units.length}|${this.defenders.length}`).toString(16);
  }
}

/** Aplica resultado de batalha ao estado persistente (territorio, estrelas, trofeu, gemas, sobreviventes). */
export function applyWarResult(state: GameState, res: WarResult, todayKey: string): WarResult {
  const rival = RIVAL_MAP[res.rivalId];
  state.hordeRoster = { ...res.survivorsByDef };
  if (!rival || !res.won) return res;

  const firstWin = !state.territories.includes(rival.id);
  const prevStars = state.territoryStars[rival.id] ?? 0;
  let gems = 0;
  let trophyId: string | null = null;
  let foodGained = D(0);

  if (firstWin) {
    state.territories.push(rival.id);
    gems += 25;
    if (!state.trophies.includes(rival.trophy.id)) {
      state.trophies.push(rival.trophy.id);
      trophyId = rival.trophy.id;
    }
  } else {
    // revanche diaria da comida
    if (state.rematchDay !== todayKey) {
      state.rematchDay = todayKey;
      state.rematchCounts = {};
    }
    state.rematchCounts[rival.id] = (state.rematchCounts[rival.id] ?? 0) + 1;
    foodGained = D(rival.power * 20);
    state.food = state.food.add(foodGained);
  }

  if (res.stars >= 3 && prevStars < 3) gems += 15;
  state.territoryStars[rival.id] = Math.max(prevStars, res.stars);
  state.gems += gems;
  state.stats.warWins++;
  recordMissionProgress(state, 'warWins', 1, todayKey);

  return { ...res, gemsGained: gems, foodGained, trophyId };
}
