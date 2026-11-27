import { BALANCE } from '../../data/balance';
import { CHAMBERS } from '../../data/chambers';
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
import { createInitialState } from '../state/state';
import type { AntInst, ChamberId, DmgType, Enemy, GameState, Pt, Priority, SimEvent, WorldConfig } from '../types';
import { generateWave } from './waves';

type Listener = (e: SimEvent) => void;

export class Simulation {
  readonly dt = BALANCE.tickMs / 1000;
  events: SimEvent[] = [];
  private listeners: Listener[] = [];
  private cum: number[][];

  constructor(
    readonly cfg: WorldConfig,
    public state: GameState = createInitialState(),
  ) {
    this.cum = cfg.paths.map((p) => {
      const c = [0];
      for (let i = 1; i < p.length; i++) c.push(c[i - 1]! + dist(p[i - 1]!, p[i]!));
      return c;
    });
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

  unlockedLanes(): number {
    let n = 0;
    BALANCE.laneUnlockWaves.forEach((w, i) => {
      if (this.state.wave >= w && i < this.cfg.paths.length) n = i + 1;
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
    this.emit({ t: 'antPlaced', id: ant.id });
    return ant;
  }

  upgradeAnt(id: number, count = 1): number {
    const s = this.state;
    const ant = s.ants.find((a) => a.id === id);
    if (!ant) return 0;
    const def = this.cfg.antDefs[ant.def]!;
    const costMult = this.modifiers().antCost;
    const room = BALANCE.levelCapBase - ant.level;
    let n = Math.min(count, room);
    while (n > 0 && levelCostBulk(def.cost, ant.level, n).mul(costMult).gt(s.food)) n--;
    if (n <= 0) return 0;
    const cost = levelCostBulk(def.cost, ant.level, n).mul(costMult);
    s.food = s.food.sub(cost);
    ant.spent = ant.spent.add(cost);
    ant.level += n;
    ant.hp = antHp(def.hp, ant.level);
    this.emit({ t: 'antUpgraded', id, level: ant.level });
    return n;
  }

  upgradeAntMax(id: number): number {
    const ant = this.state.ants.find((a) => a.id === id);
    if (!ant) return 0;
    const def = this.cfg.antDefs[ant.def]!;
    const room = BALANCE.levelCapBase - ant.level;
    const costMult = this.modifiers().antCost;
    const n = maxAffordableLevels(def.cost * costMult, ant.level, this.state.food, room);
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
    s.food = s.food.add(ant.spent.mul(BALANCE.sellRefund));
    s.ants.splice(i, 1);
    this.emit({ t: 'antSold', id });
    return true;
  }

  chamberCost(id: ChamberId, count = 1): Decimal {
    const def = CHAMBERS.find((c) => c.id === id)!;
    const lvl = this.state.chambers[id];
    return count === 1 ? geomCost(def.baseCost, def.growth, lvl) : geomCostBulk(def.baseCost, def.growth, lvl, count);
  }

  buyChamber(id: ChamberId, count = 1): number {
    const def = CHAMBERS.find((c) => c.id === id);
    if (!def) return 0;
    const s = this.state;
    const lvl = s.chambers[id];
    const cap = def.maxLevel !== undefined ? Math.max(0, def.maxLevel - lvl) : 10000;
    const n = maxAffordableGeom(def.baseCost, def.growth, lvl, s.food, Math.min(count, cap));
    if (n <= 0) return 0;
    const cost = geomCostBulk(def.baseCost, def.growth, lvl, n);
    s.food = s.food.sub(cost);
    s.chambers[id] = lvl + n;
    const mods = this.modifiers();
    if (id === 'nursery') s.larvaeMax = larvaeCap(s, mods);
    if (id === 'throne') {
      const oldMax = s.queenMaxHp;
      s.queenMaxHp = BALANCE.queenBaseHp * mods.queenHp;
      s.queenHp += Math.max(0, s.queenMaxHp - oldMax);
    }
    this.emit({ t: 'chamberUpgraded', id, level: s.chambers[id] });
    return n;
  }

  collectCrumb(id: number): Decimal | null {
    const s = this.state;
    const idx = s.crumbs.findIndex((c) => c.id === id);
    if (idx < 0) return null;
    const c = s.crumbs[idx]!;
    s.crumbs.splice(idx, 1);
    const val = c.value.mul(this.modifiers().foodGlobal);
    s.food = s.food.add(val);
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

  canCastAcidRain(): boolean {
    return this.state.maxWave >= BALANCE.acidRainUnlockWave && this.state.energy >= BALANCE.abilityEnergyMax;
  }

  /** Ativa a Chuva de Acido da Rainha (GDD 4.6). */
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
    const dmgMult = this.modifiers().damageGlobal;
    const attackers = s.ants.filter((a) => this.cfg.antDefs[a.def]!.damage > 0);
    let sum = D(0);
    for (const a of attackers) sum = sum.add(antDamage(this.cfg.antDefs[a.def]!.damage, a.level, dmgMult));
    const avg = attackers.length > 0 ? sum.div(attackers.length) : D(10);
    const dmg = avg.mul(BALANCE.acidRainMult);
    for (const e of s.enemies) {
      if (e.hp.lte(0)) continue;
      if (Math.hypot(e.x - x, e.y - y) <= BALANCE.acidRainRadius) {
        this.damageEnemy(e, dmg, 'acid');
      }
    }
    s.energy = 0;
    this.emit({ t: 'ability', kind: 'acidRain', x, y, radius: BALANCE.acidRainRadius });
    return true;
  }

  // ---------- loop ----------
  /** Avanca conforme a velocidade do jogo (x1/x2/x3). */
  step(): void {
    for (let i = 0; i < this.state.speed; i++) this.tick();
  }

  tick(): void {
    const s = this.state;
    s.tick++;
    const mods = this.modifiers();
    const idle = idleFoodPerSec(s, mods);
    if (idle.gt(0)) s.food = s.food.add(idle.mul(this.dt));
    // media movel (5 min = 300s) da comida ganha em ondas
    s.waveFoodEma = s.waveFoodEma.mul(1 - this.dt / 300);
    if (s.larvae < s.larvaeMax) {
      s.larvaTimer += this.dt;
      if (s.larvaTimer >= BALANCE.larvaIntervalSec) {
        s.larvaTimer -= BALANCE.larvaIntervalSec;
        s.larvae = Math.min(s.larvaeMax, s.larvae + 1);
      }
    } else {
      s.larvaTimer = 0;
    }

    this.waveSystem();
    this.blockSystem();
    this.moveSystem();
    this.bossAbilitySystem();
    this.attackSystem(mods);
    this.statusSystem();
    this.cleanupAndWaveEnd(mods);

    if (!s.waveActive) {
      if (s.queenHp < s.queenMaxHp) {
        s.queenHp = Math.min(s.queenMaxHp, s.queenHp + s.queenMaxHp * BALANCE.queenRegenPerSec * this.dt);
      }
      for (const ant of s.ants) {
        const maxHp = antHp(this.cfg.antDefs[ant.def]!.hp, ant.level);
        if (ant.hp < maxHp) ant.hp = Math.min(maxHp, ant.hp + maxHp * 0.1 * this.dt);
      }
    }
    if (s.farm && s.autoAdvance) {
      s.farmTimer += this.dt;
      if (s.farmTimer >= BALANCE.autoAdvanceFarmSec) this.advanceFromFarm();
    }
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

  private startWave(): void {
    const s = this.state;
    const rng = new Rng(s.rng);
    s.spawnQueue = generateWave(this.cfg, s.wave, enemiesInWave(s.wave), rng);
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
    const hp = enemyHp(def.hp, s.wave).mul(hpMult);
    const p = this.posOnPath(lane, d);
    const e: Enemy = {
      id: s.nextId++,
      def: defId,
      lane,
      hp,
      maxHp: hp,
      reward: enemyReward(def.reward, s.wave).mul(rwMult),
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
      antById.set(a.id, a);
    }
    for (const e of s.enemies) {
      if (e.blockedBy === 0) continue;
      const b = antById.get(e.blockedBy);
      if (!b || b.hp <= 0 || Math.hypot(e.x - b.x, e.y - b.y) > 0.9) {
        e.blockedBy = 0;
      } else {
        counts.set(b.id, (counts.get(b.id) ?? 0) + 1);
      }
    }
    const waveDpsScale = BALANCE.enemyDpsMult * BALANCE.enemyDpsGrowth ** (s.wave - 1);
    for (const e of s.enemies) {
      if (e.hp.lte(0)) continue;
      const ed = this.cfg.enemyDefs[e.def]!;
      if (ed.flying) continue;
      if (e.blockedBy === 0) {
        for (const a of s.ants) {
          const ad = this.cfg.antDefs[a.def]!;
          if (!ad.blocker || a.hp <= 0) continue;
          const used = counts.get(a.id) ?? 0;
          if (used >= (ad.blockCount ?? 1)) continue;
          if (Math.hypot(e.x - a.x, e.y - a.y) <= 0.75) {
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
    for (const e of s.enemies) {
      if (e.hp.lte(0) || e.stunT > 0 || e.blockedBy !== 0) continue;
      const def = this.cfg.enemyDefs[e.def]!;
      let gooMult = 1;
      if (!def.flying && s.gooZones.length > 0) {
        for (const gz of s.gooZones) {
          if (Math.hypot(e.x - gz.x, e.y - gz.y) <= 0.9) {
            gooMult = 1.2;
            break;
          }
        }
      }
      e.d += def.speed * (e.slowT > 0 ? e.slowF : 1) * gooMult * this.dt;
      const len = this.pathLength(e.lane);
      if (e.d >= len) {
        e.d = len;
        this.hitQueen(e, def.queenDmg * (e.boss ? 10 : 1));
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
    s.wave = Math.max(1, s.wave - BALANCE.defeatRewind);
    s.farm = true;
    s.farmTimer = 0;
    s.enemies = [];
    s.spawnQueue = [];
    s.gooZones = [];
    s.waveActive = false;
    s.waveGap = BALANCE.waveGapSec;
    s.queenHp = s.queenMaxHp;
    this.emit({ t: 'queenDefeated', fellTo: s.wave });
  }

  private attackSystem(mods: Modifiers): void {
    const s = this.state;
    for (const ant of s.ants) {
      const def = this.cfg.antDefs[ant.def]!;
      if ((ant.stunT ?? 0) > 0) continue;
      ant.cd -= this.dt;
      if (def.heal) {
        this.healTick(ant);
        continue;
      }
      if (def.damage <= 0 || ant.cd > 0) continue;
      const target = this.pickTarget(ant);
      if (!target) {
        ant.cd = 0;
        continue;
      }
      ant.cd += 1 / (def.rate * mods.attackRate);
      const dmg = antDamage(def.damage, ant.level, mods.damageGlobal);
      this.emit({
        t: 'attack',
        ant: ant.id,
        target: target.id,
        damage: dmg,
        fromX: ant.x,
        fromY: ant.y,
        toX: target.x,
        toY: target.y,
        aoe: def.aoe,
      });
      if (def.aoe) {
        const tx = target.x;
        const ty = target.y;
        for (const e of s.enemies) {
          if (e.hp.lte(0)) continue;
          const ed = this.cfg.enemyDefs[e.def]!;
          if (def.targets === 'ground' && ed.flying) continue;
          if (def.targets === 'air' && !ed.flying) continue;
          if (Math.hypot(e.x - tx, e.y - ty) <= def.aoe) {
            this.damageEnemy(e, dmg, def.dmgType);
            this.applyOnHit(e, def);
          }
        }
      } else {
        this.damageEnemy(target, dmg, def.dmgType);
        this.applyOnHit(target, def);
      }
    }
  }

  private healTick(ant: AntInst): void {
    const s = this.state;
    const def = this.cfg.antDefs[ant.def]!;
    const h = def.heal!;
    const scale = (1 + 0.12 * (ant.level - 1)) * 1.5 ** Math.floor(ant.level / BALANCE.evolveEvery);
    let healed = false;
    for (const other of s.ants) {
      if (Math.hypot(other.x - ant.x, other.y - ant.y) > h.radius) continue;
      const maxHp = antHp(this.cfg.antDefs[other.def]!.hp, other.level);
      if (other.hp < maxHp) {
        other.hp = Math.min(maxHp, other.hp + h.perSec * scale * this.dt);
        healed = true;
      }
    }
    if (s.queenHp < s.queenMaxHp) {
      s.queenHp = Math.min(s.queenMaxHp, s.queenHp + h.queenPerSec * scale * this.dt);
      healed = true;
    }
    if (healed && ant.cd <= 0) {
      ant.cd = 1;
      this.emit({ t: 'heal', ant: ant.id, x: ant.x, y: ant.y, radius: h.radius });
    } else if (ant.cd < 0) {
      ant.cd = 0;
    }
  }

  private applyOnHit(target: Enemy, def: { slow?: { factor: number; dur: number }; stun?: number }): void {
    if (def.slow) {
      target.slowF = Math.min(target.slowF, def.slow.factor);
      target.slowT = Math.max(target.slowT, def.slow.dur);
    }
    if (def.stun) target.stunT = Math.max(target.stunT, def.stun);
  }

  private pickTarget(ant: AntInst): Enemy | null {
    const def = this.cfg.antDefs[ant.def]!;
    let best: Enemy | null = null;
    for (const e of this.state.enemies) {
      if (e.hp.lte(0)) continue;
      const ed = this.cfg.enemyDefs[e.def]!;
      if (def.targets === 'ground' && ed.flying) continue;
      if (def.targets === 'air' && !ed.flying) continue;
      if (Math.hypot(e.x - ant.x, e.y - ant.y) > def.range) continue;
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

  damageEnemy(e: Enemy, raw: Decimal, type: DmgType): void {
    const ed = this.cfg.enemyDefs[e.def]!;
    let m = 1;
    if (type === 'physical') m = mitigation(ed.armor);
    else if (type === 'acid') m = mitigation(ed.acidRes);
    const dmg = raw.mul(m);
    e.hp = e.hp.sub(dmg);
    this.emit({ t: 'enemyHit', id: e.id, damage: dmg, x: e.x, y: e.y });
  }

  private statusSystem(): void {
    const s = this.state;
    for (const e of s.enemies) {
      if (e.slowT > 0) e.slowT = Math.max(0, e.slowT - this.dt);
      if (e.stunT > 0) e.stunT = Math.max(0, e.stunT - this.dt);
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
    for (const e of s.enemies) {
      if (e.hp.gt(0)) {
        alive.push(e);
        continue;
      }
      if (e.reward.gt(0)) {
        const reward = e.reward.mul(mods.foodGlobal);
        s.food = s.food.add(reward);
        s.waveFoodEma = s.waveFoodEma.add(e.reward.div(300));
        s.kills++;
        s.energy = Math.min(BALANCE.abilityEnergyMax, s.energy + (e.boss ? BALANCE.energyPerBoss : BALANCE.energyPerKill));
        this.emit({ t: 'enemyKilled', id: e.id, def: e.def, boss: e.boss, reward, x: e.x, y: e.y });
        if (rng.next() < BALANCE.crumbChance && s.crumbs.length < 16) {
          const c = { id: s.nextId++, x: e.x, y: e.y, value: e.reward.mul(BALANCE.crumbMult), ttl: BALANCE.crumbTtl };
          s.crumbs.push(c);
          this.emit({ t: 'crumbDropped', id: c.id, x: c.x, y: c.y, value: c.value });
        }
      }
    }
    s.rng = rng.state;
    s.enemies = alive;
    if (s.waveActive && s.spawnQueue.length === 0 && s.enemies.length === 0) {
      this.emit({ t: 'waveCleared', wave: s.wave });
      s.waveActive = false;
      s.waveGap = BALANCE.waveGapSec;
      if (!s.farm) {
        s.wave++;
        s.maxWave = Math.max(s.maxWave, s.wave);
      }
    }
  }
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}
