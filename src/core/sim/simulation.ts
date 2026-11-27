import { BALANCE } from '../../data/balance';
import { CHAMBERS } from '../../data/chambers';
import { biomeForWave, buildWorld } from '../../data/world';
import { computeModifiers, idleFoodPerSec, larvaeCap, type Modifiers } from '../economy/modifiers';
import { D, Decimal } from '../math/decimal';
import {
  antDamage,
  antHp,
  enemiesInWave,
  enemyHp,
  enemyReward,
  geomCost,
  geomCostBulk,
  levelCost,
  levelCostBulk,
  maxAffordableGeom,
  maxAffordableLevels,
  mitigation,
} from '../math/formulas';
import { Rng } from '../math/rng';
import { grantEventCurrency } from '../events/events';
import { evaluateAchievements, recordMissionProgress } from '../missions/missions';
import { canSwarm, grossPheromone, previewSwarmPheromone, startWaveAfterSwarm } from '../prestige/prestige';
import { buyResearchNode, researchLevel } from '../research/research';
import { createInitialState } from '../state/state';
import type { AntInst, ChamberId, DmgType, Enemy, GameState, Minion, Pt, Priority, SimEvent, WorldConfig } from '../types';
import { effectiveBlockCount, isSwampPuddle, resolveEvo } from './traits';
import { computeMutatorEffects, mutatorsForWave } from './mutators';
import { generateWave } from './waves';

type Listener = (e: SimEvent) => void;

export class Simulation {
  readonly dt = BALANCE.tickMs / 1000;
  events: SimEvent[] = [];
  lastDefeatedWave = 1;
  private listeners: Listener[] = [];
  private cum: number[][] = [];

  constructor(
    public cfg: WorldConfig,
    public state: GameState = createInitialState(),
  ) {
    this.recomputePaths();
  }

  private recomputePaths(): void {
    this.cum = this.cfg.paths.map((p) => {
      const c = [0];
      for (let i = 1; i < p.length; i++) c.push(c[i - 1]! + dist(p[i - 1]!, p[i]!));
      return c;
    });
  }

  /** Troca o mapa/bioma mantendo formigas posicionadas (realoca se o tile mudou). */
  setWorld(next: WorldConfig): void {
    this.cfg = next;
    this.recomputePaths();
    const s = this.state;
    s.biomeId = next.biomeId ?? s.biomeId;
    s.enemies = [];
    s.minions = [];
    s.gooZones = [];
    s.crumbs = [];
    s.stompWarn = undefined;
    s.spawnQueue = [];
    s.waveActive = false;
    s.waveGap = BALANCE.waveGapSec;
    const used = new Set<string>();
    for (const a of s.ants) {
      const def = next.antDefs[a.def];
      const pool = def?.blocker ? next.pathTiles : next.buildable;
      const k = `${a.x},${a.y}`;
      if (pool.includes(k) && !used.has(k)) {
        used.add(k);
        continue;
      }
      const alt = pool.find((tk) => !used.has(tk));
      if (alt) {
        const [nx, ny] = alt.split(',').map(Number) as [number, number];
        a.x = nx;
        a.y = ny;
        used.add(alt);
      }
    }
    this.emit({ t: 'biomeChanged', biomeId: s.biomeId });
  }

  /** Pula para uma onda/bioma (debug/testes). */
  jumpToWave(wave: number): void {
    const s = this.state;
    s.wave = Math.max(1, wave);
    s.maxWave = Math.max(s.maxWave, s.wave);
    const b = biomeForWave(s.wave);
    if (b.id !== (this.cfg.biomeId ?? s.biomeId)) {
      this.setWorld(buildWorld(b.id));
    } else {
      s.enemies = [];
      s.minions = [];
      s.spawnQueue = [];
      s.waveActive = false;
      s.waveGap = 0.2;
    }
  }

  on(fn: Listener): void {
    this.listeners.push(fn);
  }

  private emit(e: SimEvent): void {
    this.events.push(e);
    for (const l of this.listeners) l(e);
  }

  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  modifiers(): Modifiers {
    return computeModifiers(this.state);
  }

  idleRate(): Decimal {
    return idleFoodPerSec(this.state, this.modifiers());
  }

  pathLength(lane: number): number {
    const c = this.cum[lane];
    return c ? c[c.length - 1]! : 0;
  }

  posOnPath(lane: number, d: number): Pt {
    const path = this.cfg.paths[lane]!;
    const c = this.cum[lane]!;
    if (d <= 0) return { ...path[0]! };
    for (let i = 1; i < c.length; i++) {
      if (d <= c[i]!) {
        const seg = c[i]! - c[i - 1]!;
        const t = seg === 0 ? 0 : (d - c[i - 1]!) / seg;
        const a = path[i - 1]!;
        const b = path[i]!;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      }
    }
    return { ...path[path.length - 1]! };
  }

  localWave(): number {
    return Math.max(1, this.state.wave - (this.cfg.biomeStartWave ?? 1) + 1);
  }

  unlockedLanes(): number {
    const lw = this.localWave();
    let n = 0;
    BALANCE.laneUnlockWaves.forEach((w, i) => {
      if (lw >= w && i < this.cfg.paths.length) n = i + 1;
    });
    return Math.max(1, n);
  }

  // ---------- comandos ----------
  larvaeUsed(): number {
    return this.state.ants.reduce((a, x) => a + (this.cfg.antDefs[x.def]?.larvae ?? 0), 0);
  }

  larvaeAvailable(): number {
    return Math.max(0, Math.min(Math.floor(this.state.larvae), this.state.larvaeMax) - this.larvaeUsed());
  }

  canPlaceAt(x: number, y: number, defId: string): boolean {
    const def = this.cfg.antDefs[defId];
    if (!def) return false;
    const key = `${x},${y}`;
    if (def.blocker ? !this.cfg.pathTiles.includes(key) : !this.cfg.buildable.includes(key)) return false;
    if (this.state.ants.some((a) => a.x === x && a.y === y)) return false;
    if (this.larvaeAvailable() < def.larvae) return false;
    return this.state.food.gte(def.cost);
  }

  placeAnt(x: number, y: number, defId: string): AntInst | null {
    const s = this.state;
    const def = this.cfg.antDefs[defId];
    if (!def || !this.canPlaceAt(x, y, defId)) return null;
    const cost = D(def.cost);
    s.food = s.food.sub(cost);
    const ant: AntInst = { id: s.nextId++, def: defId, x, y, level: 1, cd: 0, hp: antHp(def.hp, 1), prio: 'first', spent: cost };
    s.ants.push(ant);
    s.stats.antsPlaced++;
    recordMissionProgress(s, 'antsPlaced', 1);
    this.emit({ t: 'antPlaced', id: ant.id });
    return ant;
  }

  upgradeAnt(id: number, count = 1): number {
    const s = this.state;
    const ant = s.ants.find((a) => a.id === id);
    if (!ant) return 0;
    const def = this.cfg.antDefs[ant.def]!;
    const mods = this.modifiers();
    const room = mods.levelCap - ant.level;
    let n = Math.min(count, room);
    while (n > 0 && levelCostBulk(def.cost, ant.level, n).mul(mods.antCost).gt(s.food)) n--;
    if (n <= 0) return 0;
    const cost = levelCostBulk(def.cost, ant.level, n).mul(mods.antCost);
    s.food = s.food.sub(cost);
    ant.spent = ant.spent.add(cost);
    ant.level += n;
    // Auto-Evoluir: aplica ultimo ramo usado ao cruzar Nv25/Nv50
    if (mods.autoEvo) {
      const last = s.lastEvolutions[ant.def];
      if (ant.level >= 25 && !ant.branch1 && last?.b1) ant.branch1 = last.b1;
      if (ant.level >= 50 && ant.branch1 && !ant.branch2 && last?.b2) ant.branch2 = last.b2;
    }
    ant.hp = this.maxAntHp(ant);
    s.stats.upgradesDone += n;
    recordMissionProgress(s, 'upgrades', n);
    this.emit({ t: 'antUpgraded', id, level: ant.level });
    return n;
  }

  maxAntHp(ant: AntInst): number {
    const def = this.cfg.antDefs[ant.def]!;
    const evo = resolveEvo(ant);
    return antHp(def.hp, ant.level) * (evo.hpMult ?? 1) * this.modifiers().antHpMult;
  }

  evolveAnt(id: number, choice: 'A' | 'B' | '1' | '2'): boolean {
    const ant = this.state.ants.find((a) => a.id === id);
    if (!ant) return false;
    const rec = (this.state.lastEvolutions[ant.def] ??= {});
    if ((choice === 'A' || choice === 'B') && ant.level >= 25 && !ant.branch1) {
      ant.branch1 = choice;
      rec.b1 = choice;
      ant.hp = this.maxAntHp(ant);
      return true;
    }
    if ((choice === '1' || choice === '2') && ant.level >= 50 && ant.branch1 && !ant.branch2) {
      ant.branch2 = choice;
      rec.b2 = choice;
      ant.hp = this.maxAntHp(ant);
      return true;
    }
    return false;
  }

  respecAnt(id: number, free = false): boolean {
    const s = this.state;
    const ant = s.ants.find((a) => a.id === id);
    if (!ant || !ant.branch1) return false;
    if (!free && s.gems < BALANCE.respecGems) return false;
    if (!free) s.gems -= BALANCE.respecGems;
    ant.branch1 = undefined;
    ant.branch2 = undefined;
    ant.hp = this.maxAntHp(ant);
    return true;
  }

  upgradeAntMax(id: number): number {
    const ant = this.state.ants.find((a) => a.id === id);
    if (!ant) return 0;
    const def = this.cfg.antDefs[ant.def]!;
    const mods = this.modifiers();
    const room = mods.levelCap - ant.level;
    const n = maxAffordableLevels(def.cost * mods.antCost, ant.level, this.state.food, room);
    return n > 0 ? this.upgradeAnt(id, n) : 0;
  }

  upgradeCost(id: number, count = 1): Decimal | null {
    const ant = this.state.ants.find((a) => a.id === id);
    if (!ant) return null;
    return levelCostBulk(this.cfg.antDefs[ant.def]!.cost, ant.level, count).mul(this.modifiers().antCost);
  }

  nextLevelCost(ant: AntInst): Decimal {
    return levelCost(this.cfg.antDefs[ant.def]!.cost, ant.level).mul(this.modifiers().antCost);
  }

  sellAnt(id: number): boolean {
    const s = this.state;
    const i = s.ants.findIndex((a) => a.id === id);
    if (i < 0) return false;
    const ant = s.ants[i]!;
    for (const e of s.enemies) if (e.blockedBy === ant.id) e.blockedBy = 0;
    s.food = s.food.add(ant.spent.mul(this.modifiers().sellRefund));
    s.ants.splice(i, 1);
    s.stats.antsSold++;
    this.emit({ t: 'antSold', id });
    return true;
  }

  chamberCost(id: ChamberId, count = 1): Decimal {
    const def = CHAMBERS.find((c) => c.id === id)!;
    const lvl = this.state.chambers[id];
    const mult = this.modifiers().chamberCost;
    const raw = count === 1 ? geomCost(def.baseCost, def.growth, lvl) : geomCostBulk(def.baseCost, def.growth, lvl, count);
    return raw.mul(mult);
  }

  buyChamber(id: ChamberId, count = 1): number {
    const def = CHAMBERS.find((c) => c.id === id);
    if (!def) return 0;
    const s = this.state;
    const lvl = s.chambers[id];
    const mult = this.modifiers().chamberCost;
    const cap = def.maxLevel !== undefined ? Math.max(0, def.maxLevel - lvl) : 10000;
    const n = maxAffordableGeom(def.baseCost * mult, def.growth, lvl, s.food, Math.min(count, cap));
    if (n <= 0) return 0;
    const cost = geomCostBulk(def.baseCost * mult, def.growth, lvl, n);
    s.food = s.food.sub(cost);
    s.chambers[id] = lvl + n;
    const mods = this.modifiers();
    if (id === 'nursery') s.larvaeMax = larvaeCap(s, mods);
    if (id === 'throne') {
      const oldMax = s.queenMaxHp;
      s.queenMaxHp = BALANCE.queenBaseHp * mods.queenHp;
      s.queenHp += Math.max(0, s.queenMaxHp - oldMax);
    }
    s.stats.chambersBought += n;
    recordMissionProgress(s, 'chambers', n);
    this.emit({ t: 'chamberUpgraded', id, level: s.chambers[id] });
    return n;
  }

  buyResearch(id: string): boolean {
    if (!buyResearchNode(this.state, id)) return false;
    const mods = this.modifiers();
    const s = this.state;
    const newCap = larvaeCap(s, mods);
    if (newCap > s.larvaeMax) {
      s.larvae += newCap - s.larvaeMax;
      s.larvaeMax = newCap;
    }
    const oldMaxHp = s.queenMaxHp;
    s.queenMaxHp = BALANCE.queenBaseHp * mods.queenHp;
    if (s.queenMaxHp > oldMaxHp) s.queenHp += s.queenMaxHp - oldMaxHp;
    this.emit({ t: 'researchBought', id, level: researchLevel(s, id) });
    return true;
  }

  /** Enxamear (prestigio, GDD 6): concede Feromon e inicia nova colonia mantendo permanentes. */
  swarm(): Decimal {
    const s = this.state;
    if (!canSwarm(s)) return D(0);
    const gained = previewSwarmPheromone(s);
    const gross = grossPheromone(s);
    s.pheromone = s.pheromone.add(gained);
    s.pheromoneClaimed = Decimal.max(s.pheromoneClaimed, gross);
    s.swarms++;

    const mods = this.modifiers();
    s.food = D(mods.startFood);
    s.waveFoodEma = D(0);
    s.chambers = { workers: 0, fungus: 0, nursery: 0, pantry: 0, barracks: 0, throne: 0 };
    s.ants = [];
    s.minions = [];
    s.enemies = [];
    s.gooZones = [];
    s.crumbs = [];
    s.spawnQueue = [];
    s.stompWarn = undefined;
    s.farm = false;
    s.farmTimer = 0;
    s.energy = 0;
    s.frenzyT = 0;
    s.waveActive = false;
    s.waveGap = BALANCE.waveGapSec;
    s.larvaeMax = larvaeCap(s, mods);
    s.larvae = s.larvaeMax;
    s.larvaTimer = 0;
    s.queenMaxHp = BALANCE.queenBaseHp * mods.queenHp;
    s.queenHp = s.queenMaxHp;

    const startW = startWaveAfterSwarm(s);
    s.wave = startW;
    const b = biomeForWave(startW);
    if (b.id !== (this.cfg.biomeId ?? s.biomeId)) {
      this.setWorld(buildWorld(b.id));
    }
    this.emit({ t: 'swarmed', gained, swarms: s.swarms });
    return gained;
  }

  collectCrumb(id: number): Decimal | null {
    const s = this.state;
    const idx = s.crumbs.findIndex((c) => c.id === id);
    if (idx < 0) return null;
    const c = s.crumbs[idx]!;
    s.crumbs.splice(idx, 1);
    const mods = this.modifiers();
    const val = c.value.mul(mods.foodGlobal).mul(mods.crumbValueMult);
    s.food = s.food.add(val);
    s.stats.crumbsCollected++;
    s.stats.totalFoodEarned = s.stats.totalFoodEarned.add(val);
    recordMissionProgress(s, 'crumbs', 1);
    this.emit({ t: 'crumbCollected', id, value: val });
    return val;
  }

  setPriority(id: number, prio: Priority): void {
    const a = this.state.ants.find((x) => x.id === id);
    if (a) a.prio = prio;
  }

  setSpeed(v: number): void {
    this.state.speed = Math.max(0, Math.min(3, v));
  }

  advanceFromFarm(): void {
    this.state.farm = false;
    this.state.farmTimer = 0;
  }

  /** Loop de reinicio instantaneo (<300ms): restaura a Rainha e reinicia a onda imediatamente sem reload. */
  retryWaveInstant(targetWave?: number): void {
    const s = this.state;
    const w = Math.max(1, targetWave ?? this.lastDefeatedWave);
    s.wave = w;
    s.farm = false;
    s.farmTimer = 0;
    s.enemies = [];
    s.minions = [];
    s.spawnQueue = [];
    s.gooZones = [];
    s.stompWarn = undefined;
    s.waveActive = false;
    s.waveGap = 0.25;
    s.queenHp = s.queenMaxHp;
    for (const a of s.ants) a.hp = this.maxAntHp(a);
    const b = biomeForWave(s.wave);
    if (b.id !== (this.cfg.biomeId ?? s.biomeId)) {
      this.setWorld(buildWorld(b.id));
    }
  }

  canCastAcidRain(): boolean {
    return this.state.maxWave >= BALANCE.acidRainUnlockWave && this.state.energy >= BALANCE.abilityEnergyMax;
  }

  canCastFrenzy(): boolean {
    return this.state.maxWave >= BALANCE.frenzyUnlockWave && this.state.energy >= BALANCE.abilityEnergyMax;
  }

  canCastColonyCall(): boolean {
    return this.state.maxWave >= BALANCE.colonyCallUnlockWave && this.state.energy >= BALANCE.abilityEnergyMax;
  }

  /** Chuva de Acido (onda 10+). */
  castAcidRain(tx?: number, ty?: number): boolean {
    if (!this.canCastAcidRain()) return false;
    const s = this.state;
    let x = tx;
    let y = ty;
    if (x === undefined || y === undefined) {
      let front: Enemy | null = null;
      for (const e of s.enemies) if (!front || e.d > front.d) front = e;
      x = front ? front.x : this.cfg.queen.x;
      y = front ? front.y : this.cfg.queen.y;
    }
    const mods = this.modifiers();
    const dmgMult = mods.damageGlobal;
    const attackers = s.ants.filter((a) => this.cfg.antDefs[a.def]!.damage > 0);
    let sum = D(0);
    for (const a of attackers) sum = sum.add(antDamage(this.cfg.antDefs[a.def]!.damage, a.level, dmgMult));
    const avg = attackers.length > 0 ? sum.div(attackers.length) : D(10);
    const dmg = avg.mul(BALANCE.acidRainMult * mods.abilityMult);
    for (const e of s.enemies) {
      if (e.hp.lte(0)) continue;
      if (Math.hypot(e.x - x, e.y - y) <= BALANCE.acidRainRadius) {
        this.damageEnemy(e, dmg, 'acid', true);
        if (s.equippedQueen === 'acid') e.armorShred = Math.max(e.armorShred ?? 0, 0.35);
        if (s.equippedQueen === 'weaver' || s.equippedQueen === 'desert') {
          e.slowF = Math.min(e.slowF, 0.5);
          e.slowT = Math.max(e.slowT, 6);
        }
      }
    }
    if (s.equippedQueen === 'iron') {
      for (const a of s.ants) a.hp = Math.min(this.maxAntHp(a), a.hp + this.maxAntHp(a) * 0.5);
    } else if (s.equippedQueen === 'honey') {
      const bonus = idleFoodPerSec(s, mods).add(s.waveFoodEma).mul(30);
      if (bonus.gt(0)) s.food = s.food.add(bonus);
    } else if (s.equippedQueen === 'empress') {
      s.frenzyT = Math.max(s.frenzyT, 5);
    }
    s.energy = 0;
    s.stats.abilitiesCast++;
    recordMissionProgress(s, 'abilities', 1);
    this.emit({ t: 'ability', kind: 'acidRain', x, y, radius: BALANCE.acidRainRadius });
    return true;
  }

  /** Frenesi: +50% velocidade de ataque por 10s (onda 30+). */
  castFrenzy(): boolean {
    if (!this.canCastFrenzy()) return false;
    const s = this.state;
    s.energy = 0;
    s.frenzyT = BALANCE.frenzyDur;
    s.stats.abilitiesCast++;
    recordMissionProgress(s, 'abilities', 1);
    this.emit({ t: 'ability', kind: 'frenzy', x: this.cfg.queen.x, y: this.cfg.queen.y, radius: 8 });
    return true;
  }

  /** Chamado da Colonia: invoca 20 operarias bloqueadoras nas trilhas (onda 75+). */
  castColonyCall(): boolean {
    if (!this.canCastColonyCall()) return false;
    const s = this.state;
    s.energy = 0;
    const scale = 1 + s.wave * 0.25;
    const lanes = this.unlockedLanes();
    for (let i = 0; i < BALANCE.colonyCallCount; i++) {
      const lane = i % lanes;
      const len = this.pathLength(lane);
      const p = this.posOnPath(lane, len * (0.35 + (i / BALANCE.colonyCallCount) * 0.5));
      s.minions.push({
        id: s.nextId++,
        x: p.x,
        y: p.y,
        hp: 40 * scale,
        maxHp: 40 * scale,
        damage: 5 * scale,
        ttl: BALANCE.colonyCallDur,
        cd: 0,
      });
    }
    s.stats.abilitiesCast++;
    recordMissionProgress(s, 'abilities', 1);
    this.emit({ t: 'ability', kind: 'colonyCall', x: this.cfg.queen.x, y: this.cfg.queen.y, radius: 8 });
    return true;
  }

  /** Dispara onda especial de contra-ataque de um rival conquistado (GDD 5.4). */
  triggerCounterAttack(rivalId: string): boolean {
    const s = this.state;
    if (!s.territories.includes(rivalId)) return false;
    s.counterAttackRivalId = rivalId;
    s.enemies = [];
    s.spawnQueue = [];
    s.waveActive = true;
    s.waveTime = 0;
    for (let i = 0; i < 10; i++) {
      s.spawnQueue.push({ def: this.cfg.escortId, delay: i * 0.6, boss: false });
    }
    s.spawnQueue.push({ def: this.cfg.bossId, delay: 6.5, boss: true });
    this.emit({ t: 'waveStarted', wave: s.wave });
    return true;
  }

  checkAchievements(): void {
    const unlocked = evaluateAchievements(this.state);
    for (const u of unlocked) this.emit({ t: 'achievementUnlocked', id: u.id, gems: u.gems });
  }

  // ---------- loop ----------
  step(): void {
    for (let i = 0; i < this.state.speed; i++) this.tick();
  }

  tick(): void {
    const s = this.state;
    s.tick++;
    s.stats.playTimeSec += this.dt;
    const mods = this.modifiers();
    const idle = idleFoodPerSec(s, mods);
    if (idle.gt(0)) {
      const gain = idle.mul(this.dt);
      s.food = s.food.add(gain);
      s.stats.totalFoodEarned = s.stats.totalFoodEarned.add(gain);
    }
    s.waveFoodEma = s.waveFoodEma.mul(1 - this.dt / 300);

    // producao passiva de evolucoes (ex.: Cortadeira Jardineira) e Pote-de-Mel
    for (const a of s.ants) {
      const evo = resolveEvo(a);
      const baseHoney = a.def === 'honeypot' ? 3 * a.level : 0;
      const totalRate = (evo.foodPerSec ?? 0) + baseHoney;
      if (totalRate > 0) {
        const gain = D(totalRate).mul(mods.foodGlobal).mul(this.dt);
        s.food = s.food.add(gain);
        s.stats.totalFoodEarned = s.stats.totalFoodEarned.add(gain);
      }
    }

    if (s.larvae < s.larvaeMax) {
      s.larvaTimer += this.dt;
      if (s.larvaTimer >= mods.larvaIntervalSec) {
        s.larvaTimer -= mods.larvaIntervalSec;
        s.larvae = Math.min(s.larvaeMax, s.larvae + 1);
      }
    } else {
      s.larvaTimer = 0;
    }

    if (s.frenzyT > 0) s.frenzyT = Math.max(0, s.frenzyT - this.dt);

    this.waveSystem();
    this.envSystem();
    this.blockSystem();
    this.moveSystem();
    this.bossAbilitySystem();
    this.attackSystem(mods);
    this.minionSystem();
    this.statusSystem();
    this.cleanupAndWaveEnd(mods);

    if (!s.waveActive) {
      if (s.queenHp < s.queenMaxHp) {
        s.queenHp = Math.min(s.queenMaxHp, s.queenHp + s.queenMaxHp * mods.queenRegenPerSec * this.dt);
      }
      for (const ant of s.ants) {
        const maxHp = this.maxAntHp(ant);
        if (ant.hp < maxHp) ant.hp = Math.min(maxHp, ant.hp + maxHp * 0.1 * this.dt);
      }
    }
    if (s.farm && s.autoAdvance) {
      s.farmTimer += this.dt;
      if (s.farmTimer >= mods.farmAutoSec) this.advanceFromFarm();
    }
    if (s.tick % 20 === 0) this.checkAchievements();
  }

  private waveSystem(): void {
    const s = this.state;
    if (!s.waveActive) {
      s.waveGap -= this.dt;
      if (s.waveGap <= 0) this.startWave();
      return;
    }
    s.waveTime += this.dt;
    while (s.spawnQueue.length > 0 && s.spawnQueue[0]!.delay <= s.waveTime) {
      const sp = s.spawnQueue.shift()!;
      this.spawn(sp.def, sp.boss);
    }
  }

  private envSystem(): void {
    const s = this.state;
    if (this.cfg.mechanic !== 'stomp' || this.localWave() % 7 !== 0 || !s.waveActive) {
      s.stompWarn = undefined;
      return;
    }
    if (s.stompWarn) {
      s.stompWarn.t -= this.dt;
      if (s.stompWarn.t <= 0) {
        const { x, y } = s.stompWarn;
        s.stompWarn = undefined;
        for (const a of s.ants) {
          if (Math.hypot(a.x - x, a.y - y) <= 2.5) a.stunT = Math.max(a.stunT ?? 0, 2);
        }
        this.emit({ t: 'stompImpact', x, y, radius: 2.5 });
      }
      return;
    }
    s.stompCd -= this.dt;
    if (s.stompCd <= 0) {
      s.stompCd = 12;
      if (s.ants.length > 0) {
        const rng = new Rng(s.rng);
        const target = rng.pick(s.ants);
        s.rng = rng.state;
        s.stompWarn = { x: target.x, y: target.y, t: 3 };
      }
    }
  }

  private startWave(): void {
    const s = this.state;
    s.abyssMutators = mutatorsForWave(s.wave);
    const rng = new Rng(s.rng);
    s.spawnQueue = generateWave(this.cfg, s.wave, enemiesInWave(s.wave), rng);
    if (s.activeEventId && s.wave % 25 === 0 && !s.spawnQueue.some((q) => q.boss)) {
      s.spawnQueue.push({ def: this.cfg.bossId, delay: 8, boss: true });
    }
    s.rng = rng.state;
    s.waveActive = true;
    s.waveTime = 0;
    this.emit({ t: 'waveStarted', wave: s.wave });
  }

  private spawn(defId: string, boss: boolean): void {
    const lane = (this.state.nextId + this.state.tick) % this.unlockedLanes();
    this.spawnAt(defId, lane, 0, boss);
  }

  spawnAt(defId: string, lane: number, d: number, boss = false): Enemy | null {
    const s = this.state;
    const def = this.cfg.enemyDefs[defId];
    if (!def) return null;
    const milestone = boss && defId === this.cfg.milestoneBossId;
    const hpMult = milestone ? BALANCE.bossHpMult * 2 : boss ? BALANCE.bossHpMult : 1;
    const rwMult = milestone ? BALANCE.bossRewardMult * 2 : boss ? BALANCE.bossRewardMult : 1;
    const mut = computeMutatorEffects(s.abyssMutators);
    const hp = enemyHp(def.hp, s.wave).mul(hpMult * mut.enemyHpMult);
    const p = this.posOnPath(lane, d);
    const shield = def.traits?.includes('shield') ? enemyHp(100, s.wave).toNumber() : 0;
    const e: Enemy = {
      id: s.nextId++,
      def: defId,
      lane,
      hp,
      maxHp: hp,
      reward: enemyReward(def.reward, s.wave).mul(rwMult * mut.rewardMult),
      boss,
      d,
      x: p.x,
      y: p.y,
      slowF: 1,
      slowT: 0,
      stunT: 0,
      dotDps: null,
      dotT: 0,
      blockedBy: 0,
      abilityT: boss ? BALANCE.bossAbilityEvery : undefined,
      shield,
      burrowCycle: def.traits?.includes('burrow') ? 4 : undefined,
      burrowT: 0,
    };
    s.enemies.push(e);
    if (boss) this.emit({ t: 'bossSpawned', def: defId });
    return e;
  }

  private blockSystem(): void {
    const s = this.state;
    const counts = new Map<number, number>();
    const antById = new Map<number, AntInst>();
    for (const a of s.ants) {
      if (a.stunT && a.stunT > 0) a.stunT = Math.max(0, a.stunT - this.dt);
      if (a.swallowedT && a.swallowedT > 0) {
        a.swallowedT = Math.max(0, a.swallowedT - this.dt);
        if (a.swallowedT === 0) a.swallowBossId = undefined;
      }
      if (a.poisonT && a.poisonT > 0) {
        a.poisonT = Math.max(0, a.poisonT - this.dt);
        a.hp -= 4 * this.dt;
      }
      antById.set(a.id, a);
    }
    for (const e of s.enemies) {
      if (e.blockedBy === 0) continue;
      const b = antById.get(e.blockedBy);
      if (!b || b.hp <= 0 || (b.swallowedT ?? 0) > 0 || (e.burrowT ?? 0) > 0 || Math.hypot(e.x - b.x, e.y - b.y) > 1.2) {
        e.blockedBy = 0;
      } else {
        counts.set(b.id, (counts.get(b.id) ?? 0) + 1);
      }
    }
    const waveDpsScale = BALANCE.enemyDpsMult * BALANCE.enemyDpsGrowth ** (s.wave - 1);
    for (const e of s.enemies) {
      if (e.hp.lte(0) || (e.burrowT ?? 0) > 0) continue;
      const ed = this.cfg.enemyDefs[e.def]!;
      if (ed.flying || ed.traits?.includes('jump_blocker')) continue;
      if (e.blockedBy === 0) {
        for (const a of s.ants) {
          if (a.hp <= 0 || (a.swallowedT ?? 0) > 0) continue;
          const cap = effectiveBlockCount(a, this.cfg.antDefs[a.def]!);
          if (cap <= 0) continue;
          const used = counts.get(a.id) ?? 0;
          if (used >= cap) continue;
          const reach = this.cfg.antDefs[a.def]!.blocker ? 0.75 : 1.1;
          if (Math.hypot(e.x - a.x, e.y - a.y) <= reach) {
            e.blockedBy = a.id;
            counts.set(a.id, used + 1);
            break;
          }
        }
      }
      if (e.blockedBy !== 0 && e.stunT <= 0) {
        const blocker = antById.get(e.blockedBy);
        if (blocker && blocker.hp > 0) {
          const dps = ed.queenDmg * waveDpsScale * (e.boss ? 3 : 1);
          blocker.hp -= dps * this.dt;
          if (ed.traits?.includes('stuns_blocker') && s.tick % 40 === e.id % 40) {
            blocker.stunT = Math.max(blocker.stunT ?? 0, 0.8);
          }
          if (ed.traits?.includes('poison_ant')) blocker.poisonT = Math.max(blocker.poisonT ?? 0, 2);
        }
      }
    }
    const aliveAnts: AntInst[] = [];
    for (const a of s.ants) {
      if (a.hp > 0) {
        aliveAnts.push(a);
      } else {
        for (const e of s.enemies) if (e.blockedBy === a.id) e.blockedBy = 0;
        this.emit({ t: 'antDied', id: a.id });
      }
    }
    if (aliveAnts.length !== s.ants.length) s.ants = aliveAnts;
  }

  private moveSystem(): void {
    const s = this.state;
    const isNoon = this.cfg.mechanic === 'heat' && this.localWave() % 4 === 0 && !this.modifiers().desertImmune;
    for (const e of s.enemies) {
      if (e.hp.lte(0) || e.stunT > 0 || e.blockedBy !== 0) continue;
      const def = this.cfg.enemyDefs[e.def]!;
      let mult = 1;
      if (!def.flying && s.gooZones.length > 0) {
        for (const gz of s.gooZones) {
          if (Math.hypot(e.x - gz.x, e.y - gz.y) <= 0.9) {
            mult *= 1.2;
            break;
          }
        }
      }
      if (isNoon) mult *= 1.1;
      if (!def.flying && isSwampPuddle(this.cfg.biomeId, e.x, e.y)) mult *= 0.75;
      if (def.traits?.includes('roll') && (e.hitsTaken ?? 0) < 3) mult *= 2;
      if (def.traits?.includes('vacuum') && (e.vacuumPhase ?? 0) > 0) mult *= 1 + 0.3 * (e.vacuumPhase ?? 0);
      const mut = computeMutatorEffects(s.abyssMutators);
      mult *= mut.enemySpeedMult * (def.flying ? mut.flyingSpeedMult : 1);

      e.d += def.speed * (e.slowT > 0 ? e.slowF : 1) * mult * this.dt;
      const len = this.pathLength(e.lane);
      if (e.d >= len) {
        e.d = len;
        const waveScale = 1 + Math.floor((s.wave - 1) / 10) * 0.5;
        this.hitQueen(e, def.queenDmg * (e.boss ? 25 : 4) * waveScale);
        e.hp = D(0);
        e.reward = D(0);
        continue;
      }
      const p = this.posOnPath(e.lane, e.d);
      e.x = p.x;
      e.y = p.y;
      if (def.traits?.includes('goo') && s.tick % 20 === e.id % 20) {
        if (s.gooZones.length >= 24) s.gooZones.shift();
        s.gooZones.push({ x: e.x, y: e.y, t: 4 });
      }
    }
  }

  private bossAbilitySystem(): void {
    const s = this.state;
    for (const e of s.enemies) {
      if (!e.boss || e.hp.lte(0) || e.stunT > 0) continue;
      const ed = this.cfg.enemyDefs[e.def]!;
      e.abilityT = (e.abilityT ?? BALANCE.bossAbilityEvery) - this.dt;
      if (e.abilityT > 0) continue;
      e.abilityT += BALANCE.bossAbilityEvery;
      if (ed.traits?.includes('summons')) {
        this.spawnAt(this.cfg.escortId, e.lane, Math.max(0, e.d - 0.3), false);
        this.spawnAt(this.cfg.escortId, e.lane, Math.max(0, e.d - 0.6), false);
      }
      if (ed.traits?.includes('stomp')) {
        for (const ant of s.ants) {
          if (Math.hypot(ant.x - e.x, ant.y - e.y) <= 2.5) ant.stunT = Math.max(ant.stunT ?? 0, 2);
        }
      }
      if (ed.traits?.includes('sting') && s.ants.length > 0) {
        const target = s.ants[s.tick % s.ants.length]!;
        target.stunT = Math.max(target.stunT ?? 0, 4);
      }
      if (ed.traits?.includes('swallow')) {
        const cand = s.ants.find((a) => (a.swallowedT ?? 0) <= 0 && Math.hypot(a.x - e.x, a.y - e.y) <= 3);
        if (cand) {
          cand.swallowedT = 6;
          cand.swallowBossId = e.id;
        }
      }
    }
  }

  private hitQueen(e: Enemy, amount: number): void {
    const s = this.state;
    if (s.queenHp <= 0) return;
    s.queenHp = Math.max(0, s.queenHp - amount);
    this.emit({ t: 'queenDamaged', amount, hp: s.queenHp });
    void e;
    if (s.queenHp <= 0) this.queenFalls();
  }

  private queenFalls(): void {
    const s = this.state;
    this.lastDefeatedWave = s.wave;
    if (s.counterAttackRivalId) {
      // perder contra-ataque suspende bonus do territorio por 1 hora (72000 ticks a 20Hz)
      s.suspendedTerritories[s.counterAttackRivalId] = s.tick + 72_000;
      s.counterAttackRivalId = '';
    }
    s.wave = Math.max(1, s.wave - BALANCE.defeatRewind);
    const b = biomeForWave(s.wave);
    if (b.id !== (this.cfg.biomeId ?? s.biomeId)) {
      this.cfg = buildWorld(b.id);
      this.recomputePaths();
      s.biomeId = b.id;
      this.emit({ t: 'biomeChanged', biomeId: b.id });
    }
    s.farm = true;
    s.farmTimer = 0;
    s.enemies = [];
    s.minions = [];
    s.spawnQueue = [];
    s.gooZones = [];
    s.stompWarn = undefined;
    s.waveActive = false;
    s.waveGap = BALANCE.waveGapSec;
    s.queenHp = s.queenMaxHp;
    this.emit({ t: 'queenDefeated', fellTo: s.wave });
  }

  private attackSystem(mods: Modifiers): void {
    const s = this.state;
    const isFog = this.cfg.mechanic === 'fog' && this.localWave() % 3 === 0;
    const isHeat = this.cfg.mechanic === 'heat' && this.localWave() % 4 === 0 && !mods.desertImmune;
    const frenzy = s.frenzyT > 0 ? BALANCE.frenzyRateMult : 1;

    // calcula auras de dano de Inspiradoras / Guardias
    const auraBonusFor = (ant: AntInst): number => {
      let b = 0;
      for (const other of s.ants) {
        if ((other.stunT ?? 0) > 0 || (other.swallowedT ?? 0) > 0) continue;
        const oe = resolveEvo(other);
        if (oe.auraDmg && Math.hypot(other.x - ant.x, other.y - ant.y) <= 2.6) b += oe.auraDmg;
      }
      return 1 + b;
    };

    for (const ant of s.ants) {
      const def = this.cfg.antDefs[ant.def]!;
      const evo = resolveEvo(ant);
      if ((ant.stunT ?? 0) > 0 || (ant.swallowedT ?? 0) > 0) continue;

      const mut = computeMutatorEffects(s.abyssMutators);
      let rate = def.rate * mods.attackRate * frenzy * (evo.rateMult ?? 1) * mut.antRateMult;
      if (isSwampPuddle(this.cfg.biomeId, ant.x, ant.y)) rate *= 0.85;
      if (ant.def === 'weaver' && s.enemies.some((e) => this.cfg.enemyDefs[e.def]?.traits?.includes('disrupt_weaver') && Math.hypot(e.x - ant.x, e.y - ant.y) <= 3)) {
        rate *= 0.7;
      }
      ant.cd -= this.dt;

      if (def.heal) {
        this.healTick(ant, isHeat ? 0.8 : 1, evo.queenHealMult ?? 1);
        continue;
      }
      if (def.summon) {
        if (ant.cd <= 0) {
          ant.cd += def.summon.interval;
          const cnt = (evo.miniCount ?? def.summon.count) + mods.extraMinis;
          const mult = (evo.miniMult ?? 1) * (1 + 0.15 * (ant.level - 1)) * 2 ** Math.floor(ant.level / BALANCE.evolveEvery);
          const dmg = def.summon.damage * mult * mods.damageGlobal.toNumber();
          const hp = def.summon.hp * mult;
          for (let i = 0; i < cnt && s.minions.length < 40; i++) {
            s.minions.push({
              id: s.nextId++,
              x: ant.x + ((i % 3) - 1) * 0.25,
              y: ant.y + (Math.floor(i / 3) - 0.5) * 0.25,
              hp,
              maxHp: hp,
              damage: dmg,
              ttl: def.summon.interval + 2,
              cd: 0,
              explode: evo.explode,
            });
          }
        }
        continue;
      }
      if (def.damage <= 0 || ant.cd > 0) continue;

      const range = (def.range + (evo.rangeAdd ?? 0)) * mods.rangeMult * (isFog ? 0.9 : 1);
      const target = this.pickTarget(ant, range);
      if (!target) {
        ant.cd = 0;
        continue;
      }
      ant.cd += 1 / Math.max(0.1, rate);
      const aura = auraBonusFor(ant);
      let dmg = antDamage(def.damage, ant.level, mods.damageGlobal.mul(evo.dmgMult ?? 1).mul(aura).mul(mods.typeDmg[def.dmgType]));
      if (mods.critChance > 0) {
        const rng = new Rng(s.rng);
        const crit = rng.next() < mods.critChance;
        s.rng = rng.state;
        if (crit) dmg = dmg.mul(mods.critMult);
      }
      const aoeR = def.aoe ? def.aoe * (evo.aoeMult ?? 1) : evo.aoeMult ? 1.2 * evo.aoeMult : undefined;
      this.emit({
        t: 'attack',
        ant: ant.id,
        target: target.id,
        damage: dmg,
        fromX: ant.x,
        fromY: ant.y,
        toX: target.x,
        toY: target.y,
        aoe: aoeR,
      });

      const hits: Enemy[] = [];
      if (aoeR) {
        for (const e of s.enemies) {
          if (e.hp.lte(0) || (e.burrowT ?? 0) > 0) continue;
          const ed = this.cfg.enemyDefs[e.def]!;
          if (def.targets === 'ground' && ed.flying) continue;
          if (def.targets === 'air' && !ed.flying) continue;
          if (Math.hypot(e.x - target.x, e.y - target.y) <= aoeR) hits.push(e);
        }
      } else if (evo.cleave) {
        hits.push(target);
        for (const e of s.enemies) {
          if (hits.length >= evo.cleave) break;
          if (e.id === target.id || e.hp.lte(0) || (e.burrowT ?? 0) > 0) continue;
          if (Math.hypot(e.x - target.x, e.y - target.y) <= 1.5) hits.push(e);
        }
      } else {
        hits.push(target);
      }

      for (const e of hits) {
        this.applySingleHit(e, dmg, def, evo);
      }
    }
  }

  private applySingleHit(e: Enemy, baseDmg: Decimal, def: { dmgType: DmgType; slow?: { factor: number; dur: number }; stun?: number }, evo: ReturnType<typeof resolveEvo>): void {
    const ed = this.cfg.enemyDefs[e.def]!;
    if (ed.traits?.includes('dodge')) {
      const rng = new Rng(this.state.rng);
      const dodged = rng.next() < 0.25;
      this.state.rng = rng.state;
      if (dodged) return;
    }
    let dmg = baseDmg;
    if (e.boss) dmg = dmg.mul((evo.bossMult ?? 1) * this.modifiers().bossDmgMult);
    this.damageEnemy(e, dmg, def.dmgType);
    if (evo.armorShred) e.armorShred = Math.max(e.armorShred ?? 0, evo.armorShred);
    const slow = evo.slow ?? def.slow;
    if (slow) {
      e.slowF = Math.min(e.slowF, slow.factor);
      e.slowT = Math.max(e.slowT, slow.dur);
    }
    const stun = evo.stun ?? def.stun;
    if (stun) e.stunT = Math.max(e.stunT, stun);
    if (evo.dotMult) {
      e.dotDps = dmg.mul(0.5 * evo.dotMult);
      e.dotT = 3;
    }
    if (evo.fear) e.d = Math.max(0, e.d - 0.35);
    if (evo.executePct && !e.boss && e.hp.gt(0) && e.hp.lt(e.maxHp.mul(evo.executePct))) {
      e.hp = D(0);
    }
  }

  private minionSystem(): void {
    const s = this.state;
    if (s.minions.length === 0) return;
    const alive: Minion[] = [];
    for (const m of s.minions) {
      m.ttl -= this.dt;
      m.cd = Math.max(0, m.cd - this.dt);
      if (m.ttl <= 0 || m.hp <= 0) continue;
      // busca inimigo terrestre proximo
      let best: Enemy | null = null;
      let bestD = 999;
      for (const e of s.enemies) {
        if (e.hp.lte(0) || (e.burrowT ?? 0) > 0 || this.cfg.enemyDefs[e.def]?.flying) continue;
        const d = Math.hypot(e.x - m.x, e.y - m.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) {
        if (bestD > 0.35) {
          m.x += ((best.x - m.x) / bestD) * 2.2 * this.dt;
          m.y += ((best.y - m.y) / bestD) * 2.2 * this.dt;
        } else if (m.cd <= 0) {
          m.cd = 0.6;
          this.damageEnemy(best, D(m.damage), 'physical');
          if (m.explode) {
            for (const o of s.enemies) {
              if (o.hp.gt(0) && Math.hypot(o.x - m.x, o.y - m.y) <= 1.2) this.damageEnemy(o, D(m.damage * 1.5), 'fire');
            }
            m.hp = 0;
            continue;
          }
        }
      }
      alive.push(m);
    }
    s.minions = alive;
  }

  private healTick(ant: AntInst, heatMult: number, queenMult: number): void {
    const s = this.state;
    const def = this.cfg.antDefs[ant.def]!;
    const h = def.heal!;
    // mosquito bloqueia cura em area
    const blocked = s.enemies.some((e) => this.cfg.enemyDefs[e.def]?.traits?.includes('anti_heal') && Math.hypot(e.x - ant.x, e.y - ant.y) <= 2.5);
    if (blocked) return;
    const scale = (1 + 0.12 * (ant.level - 1)) * 1.5 ** Math.floor(ant.level / BALANCE.evolveEvery) * heatMult;
    let healed = false;
    for (const other of s.ants) {
      if (Math.hypot(other.x - ant.x, other.y - ant.y) > h.radius) continue;
      const maxHp = this.maxAntHp(other);
      if (other.hp < maxHp) {
        other.hp = Math.min(maxHp, other.hp + h.perSec * scale * this.dt);
        healed = true;
      }
    }
    if (s.queenHp < s.queenMaxHp) {
      const qScale = (1 + 0.04 * (ant.level - 1)) * heatMult;
      s.queenHp = Math.min(s.queenMaxHp, s.queenHp + h.queenPerSec * qScale * queenMult * this.dt);
      healed = true;
    }
    if (healed && ant.cd <= 0) {
      ant.cd = 1;
      this.emit({ t: 'heal', ant: ant.id, x: ant.x, y: ant.y, radius: h.radius });
    } else if (ant.cd < 0) {
      ant.cd = 0;
    }
  }

  private pickTarget(ant: AntInst, range: number): Enemy | null {
    const def = this.cfg.antDefs[ant.def]!;
    let best: Enemy | null = null;
    for (const e of this.state.enemies) {
      if (e.hp.lte(0) || (e.burrowT ?? 0) > 0) continue;
      const ed = this.cfg.enemyDefs[e.def]!;
      if (def.targets === 'ground' && ed.flying) continue;
      if (def.targets === 'air' && !ed.flying) continue;
      if (Math.hypot(e.x - ant.x, e.y - ant.y) > range) continue;
      if (!best || this.better(e, best, ant.prio)) best = e;
    }
    return best;
  }

  private better(a: Enemy, b: Enemy, prio: Priority): boolean {
    switch (prio) {
      case 'strongest':
        return a.hp.gt(b.hp);
      case 'weakest':
        return a.hp.lt(b.hp);
      case 'air': {
        const fa = this.cfg.enemyDefs[a.def]!.flying;
        const fb = this.cfg.enemyDefs[b.def]!.flying;
        if (fa !== fb) return fa;
        return a.d > b.d;
      }
      default:
        return a.d > b.d;
    }
  }

  damageEnemy(e: Enemy, raw: Decimal, type: DmgType, ignoreVacuum = false): void {
    const ed = this.cfg.enemyDefs[e.def]!;
    if (type === 'fire' && ed.traits?.includes('fire_immune')) return;
    let m = 1;
    if (type === 'physical') {
      const mut = computeMutatorEffects(this.state.abyssMutators);
      const armor = Math.min(0.95, Math.max(0, (e.shellT && e.shellT > 0 ? 0.9 : ed.armor) + mut.enemyArmorAdd - (e.armorShred ?? 0)));
      m = mitigation(armor);
    } else if (type === 'acid') {
      m = mitigation(ed.acidRes);
    }
    if (!ignoreVacuum && ed.traits?.includes('vacuum')) m *= 0.6; // suga parte dos projeteis

    let dmg = raw.mul(m);
    e.hitsTaken = (e.hitsTaken ?? 0) + 1;
    if (ed.traits?.includes('shell') && (e.shellT ?? 0) <= 0) e.shellT = 2;

    if (e.shield && e.shield > 0) {
      const n = dmg.toNumber();
      if (n <= e.shield) {
        e.shield -= n;
        return;
      }
      dmg = dmg.sub(e.shield);
      e.shield = 0;
    }

    e.hp = e.hp.sub(dmg);
    this.emit({ t: 'enemyHit', id: e.id, damage: dmg, x: e.x, y: e.y });

    if (ed.traits?.includes('swallow')) {
      const swallowed = this.state.ants.find((a) => a.swallowBossId === e.id && (a.swallowedT ?? 0) > 0);
      if (swallowed && dmg.gte(e.maxHp.mul(0.05))) {
        swallowed.swallowedT = 0;
        swallowed.swallowBossId = undefined;
      }
    }
    if (ed.traits?.includes('vacuum')) {
      const ratio = e.hp.div(e.maxHp).toNumber();
      const nextPhase = ratio <= 0.33 ? 2 : ratio <= 0.66 ? 1 : 0;
      if (nextPhase > (e.vacuumPhase ?? 0)) {
        e.vacuumPhase = nextPhase;
        e.slowT = 0;
        e.stunT = 0;
      }
    }
  }

  private statusSystem(): void {
    const s = this.state;
    for (const e of s.enemies) {
      const ed = this.cfg.enemyDefs[e.def]!;
      if (e.slowT > 0) e.slowT = Math.max(0, e.slowT - this.dt);
      if (e.stunT > 0) e.stunT = Math.max(0, e.stunT - this.dt);
      if (e.shellT && e.shellT > 0) e.shellT = Math.max(0, e.shellT - this.dt);
      if (e.burrowCycle !== undefined) {
        if (e.burrowT && e.burrowT > 0) {
          e.burrowT = Math.max(0, e.burrowT - this.dt);
        } else {
          e.burrowCycle -= this.dt;
          if (e.burrowCycle <= 0) {
            e.burrowT = 2;
            e.burrowCycle = 4;
          }
        }
      }
      const mutRegen = computeMutatorEffects(s.abyssMutators).enemyRegenPerSec;
      const regenRate = (ed.traits?.includes('regen') ? 0.03 : 0) + mutRegen;
      if (regenRate > 0 && e.hp.gt(0) && e.hp.lt(e.maxHp)) {
        e.hp = Decimal.min(e.maxHp, e.hp.add(e.maxHp.mul(regenRate * this.dt)));
      }
      if (e.dotDps && e.dotT > 0) {
        e.hp = e.hp.sub(e.dotDps.mul(this.dt));
        e.dotT = Math.max(0, e.dotT - this.dt);
        if (e.dotT === 0) e.dotDps = null;
      }
    }
    if (s.gooZones.length > 0) {
      s.gooZones = s.gooZones.filter((g) => {
        g.t -= this.dt;
        return g.t > 0;
      });
    }
    if (s.crumbs.length > 0) {
      s.crumbs = s.crumbs.filter((c) => {
        c.ttl -= this.dt;
        return c.ttl > 0;
      });
    }
  }

  private cleanupAndWaveEnd(mods: Modifiers): void {
    const s = this.state;
    const alive: Enemy[] = [];
    const rng = new Rng(s.rng);
    const extraSpawns: { def: string; lane: number; d: number; hpRatio: number }[] = [];

    for (const e of s.enemies) {
      if (e.hp.gt(0)) {
        alive.push(e);
        continue;
      }
      const ed = this.cfg.enemyDefs[e.def];
      if (ed?.traits?.includes('revives') && !e.revived && e.reward.gt(0)) {
        e.revived = true;
        e.hp = e.maxHp.mul(0.5);
        alive.push(e);
        continue;
      }
      if (ed?.traits?.includes('splits') && !e.revived && e.reward.gt(0)) {
        extraSpawns.push({ def: e.def, lane: e.lane, d: Math.max(0, e.d - 0.3), hpRatio: 0.4 });
        extraSpawns.push({ def: e.def, lane: e.lane, d: Math.max(0, e.d - 0.6), hpRatio: 0.4 });
      }
      if (e.reward.gt(0)) {
        const reward = e.reward.mul(mods.foodGlobal);
        s.food = s.food.add(reward);
        s.stats.totalFoodEarned = s.stats.totalFoodEarned.add(reward);
        s.waveFoodEma = s.waveFoodEma.add(e.reward.div(300));
        s.kills++;
        s.stats.killsByEnemy[e.def] = (s.stats.killsByEnemy[e.def] ?? 0) + 1;
        recordMissionProgress(s, 'kills', 1);
        if (e.boss) {
          s.stats.bossesKilled++;
          recordMissionProgress(s, 'bosses', 1);
          if (s.activeEventId) grantEventCurrency(s, s.wave % 25 === 0 ? 80 : 25);
        } else if (s.activeEventId) {
          grantEventCurrency(s, 1);
        }
        if (e.boss && !s.bossFirstKills.includes(s.wave)) {
          s.bossFirstKills.push(s.wave);
          const isMilestone = s.wave % 50 === 0;
          s.gems += isMilestone ? 50 : 5;
          const qUnlock = s.wave === 50 ? 'acid' : s.wave === 150 ? 'desert' : s.wave === 300 ? 'empress' : null;
          if (qUnlock && !s.ownedQueens.includes(qUnlock)) {
            s.ownedQueens.push(qUnlock);
            this.emit({ t: 'queenUnlocked', id: qUnlock });
          }
        }
        const eGain = (e.boss ? BALANCE.energyPerBoss : BALANCE.energyPerKill) * mods.energyMult;
        s.energy = Math.min(BALANCE.abilityEnergyMax, s.energy + eGain);
        this.emit({ t: 'enemyKilled', id: e.id, def: e.def, boss: e.boss, reward, x: e.x, y: e.y });
        if (rng.next() < BALANCE.crumbChance + mods.crumbChanceAdd && s.crumbs.length < 16) {
          const c = { id: s.nextId++, x: e.x, y: e.y, value: e.reward.mul(BALANCE.crumbMult), ttl: BALANCE.crumbTtl };
          s.crumbs.push(c);
          this.emit({ t: 'crumbDropped', id: c.id, x: c.x, y: c.y, value: c.value });
        }
      }
    }
    s.rng = rng.state;
    s.enemies = alive;
    for (const sp of extraSpawns) {
      const child = this.spawnAt(sp.def, sp.lane, sp.d, false);
      if (child) {
        child.hp = child.maxHp.mul(sp.hpRatio);
        child.maxHp = child.hp;
        child.reward = child.reward.mul(0.35);
        // evita divisao infinita
        if (!child.def.endsWith('_split')) child.revived = true;
      }
    }
    // garante que metades de centopeia nao dividam de novo
    if (extraSpawns.length > 0) {
      for (let i = s.enemies.length - extraSpawns.length; i < s.enemies.length; i++) {
        const c = s.enemies[i];
        if (c) c.reward = c.reward.mul(0.5);
      }
    }

    if (s.waveActive && s.spawnQueue.length === 0 && s.enemies.length === 0) {
      if (s.counterAttackRivalId) {
        s.gems += 15;
        s.counterAttackRivalId = '';
      }
      if (s.queenHp > 0 && s.queenHp <= 5) s.stats.closeCallWins++;
      recordMissionProgress(s, 'waves', 1);
      this.emit({ t: 'waveCleared', wave: s.wave });
      s.waveActive = false;
      s.waveGap = BALANCE.waveGapSec;
      if (!s.farm) {
        s.wave++;
        s.maxWave = Math.max(s.maxWave, s.wave);
        const end = this.cfg.biomeEndWave ?? 999999;
        if (s.wave > end) {
          const next = biomeForWave(s.wave);
          if (next.id !== (this.cfg.biomeId ?? s.biomeId)) {
            this.setWorld(buildWorld(next.id));
          }
        }
      }
    }
  }
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}
