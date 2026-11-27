import { BALANCE } from '../../data/balance';
import { D, Decimal } from '../math/decimal';
import { antDamage, antHp, enemiesInWave, enemyHp, enemyReward, levelCost, levelCostBulk, mitigation } from '../math/formulas';
import { Rng } from '../math/rng';
import { createInitialState } from '../state/state';
import type { AntInst, DmgType, Enemy, GameState, Pt, Priority, SimEvent, WorldConfig } from '../types';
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

  placeAnt(x: number, y: number, defId: string): AntInst | null {
    const s = this.state;
    const def = this.cfg.antDefs[defId];
    if (!def) return null;
    if (!this.cfg.buildable.includes(`${x},${y}`)) return null;
    if (s.ants.some((a) => a.x === x && a.y === y)) return null;
    if (this.larvaeUsed() + def.larvae > s.larvaeMax) return null;
    const cost = D(def.cost);
    if (s.food.lt(cost)) return null;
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
    const room = BALANCE.levelCapBase - ant.level;
    let n = Math.min(count, room);
    while (n > 0 && levelCostBulk(def.cost, ant.level, n).gt(s.food)) n--;
    if (n <= 0) return 0;
    const cost = levelCostBulk(def.cost, ant.level, n);
    s.food = s.food.sub(cost);
    ant.spent = ant.spent.add(cost);
    ant.level += n;
    ant.hp = antHp(def.hp, ant.level);
    this.emit({ t: 'antUpgraded', id, level: ant.level });
    return n;
  }

  upgradeCost(id: number, count = 1): Decimal | null {
    const ant = this.state.ants.find((a) => a.id === id);
    if (!ant) return null;
    return levelCostBulk(this.cfg.antDefs[ant.def]!.cost, ant.level, count);
  }

  nextLevelCost(ant: AntInst): Decimal {
    return levelCost(this.cfg.antDefs[ant.def]!.cost, ant.level);
  }

  sellAnt(id: number): boolean {
    const s = this.state;
    const i = s.ants.findIndex((a) => a.id === id);
    if (i < 0) return false;
    const ant = s.ants[i]!;
    s.food = s.food.add(ant.spent.mul(BALANCE.sellRefund));
    s.ants.splice(i, 1);
    this.emit({ t: 'antSold', id });
    return true;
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

  // ---------- loop ----------
  /** Avança conforme a velocidade do jogo (x1/x2/x3). */
  step(): void {
    for (let i = 0; i < this.state.speed; i++) this.tick();
  }

  tick(): void {
    const s = this.state;
    s.tick++;
    this.waveSystem();
    this.moveSystem();
    this.attackSystem();
    this.statusSystem();
    this.cleanupAndWaveEnd();
    if (!s.waveActive && s.queenHp < s.queenMaxHp) {
      s.queenHp = Math.min(s.queenMaxHp, s.queenHp + s.queenMaxHp * BALANCE.queenRegenPerSec * this.dt);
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
    const s = this.state;
    const def = this.cfg.enemyDefs[defId];
    if (!def) return;
    const lane = (s.nextId + s.tick) % this.unlockedLanes();
    const mult = boss ? BALANCE.bossHpMult : 1;
    const hp = enemyHp(def.hp, s.wave).mul(mult);
    const p = this.posOnPath(lane, 0);
    const e: Enemy = {
      id: s.nextId++,
      def: defId,
      lane,
      hp,
      maxHp: hp,
      reward: enemyReward(def.reward, s.wave).mul(boss ? BALANCE.bossRewardMult : 1),
      boss,
      d: 0,
      x: p.x,
      y: p.y,
      slowF: 1,
      slowT: 0,
      stunT: 0,
      dotDps: null,
      dotT: 0,
      blockedBy: 0,
    };
    s.enemies.push(e);
  }

  private moveSystem(): void {
    const s = this.state;
    for (const e of s.enemies) {
      if (e.stunT > 0 || e.blockedBy !== 0) continue;
      const def = this.cfg.enemyDefs[e.def]!;
      e.d += def.speed * (e.slowT > 0 ? e.slowF : 1) * this.dt;
      const len = this.pathLength(e.lane);
      if (e.d >= len) {
        e.d = len;
        this.hitQueen(e, def.queenDmg * (e.boss ? 10 : 1));
        e.hp = D(0); // consome o inimigo
        e.reward = D(0);
        continue;
      }
      const p = this.posOnPath(e.lane, e.d);
      e.x = p.x;
      e.y = p.y;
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
    s.waveActive = false;
    s.waveGap = BALANCE.waveGapSec;
    s.queenHp = s.queenMaxHp;
    this.emit({ t: 'queenDefeated', fellTo: s.wave });
  }

  private attackSystem(): void {
    const s = this.state;
    for (const ant of s.ants) {
      const def = this.cfg.antDefs[ant.def]!;
      ant.cd -= this.dt;
      if (def.damage <= 0 || ant.cd > 0) continue;
      const target = this.pickTarget(ant);
      if (!target) {
        ant.cd = 0;
        continue;
      }
      ant.cd += 1 / def.rate;
      const dmg = antDamage(def.damage, ant.level);
      this.emit({ t: 'attack', ant: ant.id, target: target.id, damage: dmg, fromX: ant.x, fromY: ant.y, toX: target.x, toY: target.y });
      this.damageEnemy(target, dmg, def.dmgType);
      if (def.slow) {
        target.slowF = Math.min(target.slowF, def.slow.factor);
        target.slowT = Math.max(target.slowT, def.slow.dur);
      }
      if (def.stun) target.stunT = Math.max(target.stunT, def.stun);
    }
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
    e.hp = e.hp.sub(raw.mul(m));
  }

  private statusSystem(): void {
    for (const e of this.state.enemies) {
      if (e.slowT > 0) e.slowT = Math.max(0, e.slowT - this.dt);
      if (e.stunT > 0) e.stunT = Math.max(0, e.stunT - this.dt);
      if (e.dotDps && e.dotT > 0) {
        e.hp = e.hp.sub(e.dotDps.mul(this.dt));
        e.dotT = Math.max(0, e.dotT - this.dt);
        if (e.dotT === 0) e.dotDps = null;
      }
    }
  }

  private cleanupAndWaveEnd(): void {
    const s = this.state;
    const alive: Enemy[] = [];
    for (const e of s.enemies) {
      if (e.hp.gt(0)) {
        alive.push(e);
        continue;
      }
      if (e.reward.gt(0)) {
        s.food = s.food.add(e.reward);
        s.kills++;
        this.emit({ t: 'enemyKilled', id: e.id, def: e.def, boss: e.boss, reward: e.reward, x: e.x, y: e.y });
      }
    }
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
