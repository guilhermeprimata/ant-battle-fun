import { describe, it, expect } from 'vitest';
import { D, isSane } from '../../src/core/math/decimal';
import { antDamage, enemiesInWave, enemyHp, enemyReward, levelCost, levelCostBulk, maxAffordableLevels, mitigation, antHp } from '../../src/core/math/formulas';
import { Rng, hashString } from '../../src/core/math/rng';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState, stateHash } from '../../src/core/state/state';
import { testWorld } from './_world';
import type { Enemy } from '../../src/core/types';

describe('formulas', () => {
  it.each([1, 100, 1000, 10000])('sem NaN/Infinity na onda %i', (n) => {
    expect(isSane(enemyHp(30, n))).toBe(true);
    expect(isSane(enemyReward(2, n))).toBe(true);
    expect(isSane(levelCost(50, n))).toBe(true);
    expect(isSane(antDamage(10, Math.min(n, 200)))).toBe(true);
    expect(enemiesInWave(n)).toBeLessThanOrEqual(45);
  });
  it('custo em bloco bate com soma iterativa', () => {
    let sum = D(0);
    for (let i = 0; i < 10; i++) sum = sum.add(levelCost(50, 1 + i));
    expect(levelCostBulk(50, 1, 10).toNumber()).toBeCloseTo(sum.toNumber(), 3);
    expect(levelCostBulk(50, 1, 0).toNumber()).toBe(0);
  });
  it('maxAffordable respeita orcamento e cap', () => {
    const budget = D(1000);
    const n = maxAffordableLevels(50, 1, budget, 100);
    expect(levelCostBulk(50, 1, n).lte(budget)).toBe(true);
    expect(levelCostBulk(50, 1, n + 1).gt(budget)).toBe(true);
    expect(maxAffordableLevels(50, 1, D(10), 100)).toBe(0);
    expect(maxAffordableLevels(50, 1, D('1e300'), 5)).toBe(5);
  });
  it('dano dobra a cada 25 niveis; hp e mitigacao', () => {
    expect(antDamage(10, 25).toNumber()).toBe(10 * 25 * 2);
    expect(antHp(50, 1)).toBe(50);
    expect(mitigation(0.3)).toBeCloseTo(0.7);
    expect(mitigation(2)).toBeCloseTo(0.05);
    expect(mitigation(-0.3)).toBeCloseTo(1.3);
  });
});

describe('rng', () => {
  it('e deterministico e retoma de estado', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect([a.next(), a.next()]).toEqual([b.next(), b.next()]);
    const c = new Rng(a.state);
    expect(c.next()).toBe(a.next());
    expect(a.int(3, 3)).toBe(3);
    expect(a.pick(['x'])).toBe('x');
    expect(() => a.pick([])).toThrow();
    expect(hashString('abc')).toBe(hashString('abc'));
  });
});

function run(seed: number, ticks: number): Simulation {
  const sim = new Simulation(testWorld(), createInitialState(seed));
  sim.state.food = D(5000);
  sim.state.larvae = 20;
  sim.state.larvaeMax = 20;
  sim.placeAnt(5, 4, 'soldier');
  sim.placeAnt(5, 6, 'spitter');
  for (let i = 0; i < ticks; i++) sim.tick();
  return sim;
}

describe('simulacao', () => {
  it('e deterministica', () => {
    expect(stateHash(run(7, 5000).state)).toBe(stateHash(run(7, 5000).state));
    expect(stateHash(run(7, 5000).state)).not.toBe(stateHash(run(8, 5000).state));
  });

  it('inimigo percorre o caminho e fere a rainha; derrota recua ondas', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    sim.state.wave = 8;
    sim.state.queenHp = 3;
    sim.state.queenMaxHp = 100;
    let defeated = false;
    sim.on((e) => e.t === 'queenDefeated' && (defeated = true));
    for (let i = 0; i < 4000 && !defeated; i++) sim.tick();
    expect(defeated).toBe(true);
    expect(sim.state.wave).toBe(5);
    expect(sim.state.farm).toBe(true);
    expect(sim.state.enemies.length).toBe(0);
    expect(sim.state.queenHp).toBe(100);
  });

  it('formigas matam inimigos, dao comida e avancam ondas', () => {
    const sim = run(3, 4000);
    expect(sim.state.kills).toBeGreaterThan(5);
    expect(sim.state.wave).toBeGreaterThan(1);
    expect(sim.state.maxWave).toBeGreaterThanOrEqual(sim.state.wave);
  });

  it('voadores so sao atingidos por quem mira em ar; prioridades funcionam', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    sim.state.food = D(1000);
    const ant = sim.placeAnt(5, 4, 'soldier')!;
    sim.state.enemies.push(
      mk(sim, 'ladybug', 5, 5, 40),
      mk(sim, 'worker', 5, 5.5, 30),
    );
    sim.tick();
    expect(sim.state.enemies.find((e) => e.def === 'ladybug')!.hp.toNumber()).toBe(40);
    sim.setPriority(ant.id, 'weakest');
    sim.setPriority(ant.id, 'strongest');
    sim.setPriority(ant.id, 'air');
    const sp = sim.placeAnt(6, 4, 'spitter')!;
    sim.setPriority(sp.id, 'air');
    sim.tick();
    expect(sim.state.enemies.find((e) => e.def === 'ladybug')!.hp.toNumber()).toBeLessThan(40);
  });

  it('comandos: colocar, upgrade, vender, limites', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    expect(sim.placeAnt(0, 0, 'soldier')).toBeNull();
    expect(sim.placeAnt(5, 4, 'nada')).toBeNull();
    const a = sim.placeAnt(5, 4, 'soldier')!;
    expect(sim.placeAnt(5, 4, 'soldier')).toBeNull();
    expect(sim.state.food.toNumber()).toBe(60);
    sim.state.food = D(10);
    expect(sim.upgradeAnt(a.id)).toBe(0);
    sim.state.food = D(10000);
    expect(sim.upgradeAnt(a.id, 5)).toBe(5);
    expect(a.level).toBe(6);
    expect(sim.upgradeCost(a.id, 2)!.gt(0)).toBe(true);
    expect(sim.nextLevelCost(a).gt(0)).toBe(true);
    expect(sim.upgradeAnt(999)).toBe(0);
    expect(sim.upgradeCost(999)).toBeNull();
    const before = sim.state.food;
    expect(sim.sellAnt(a.id)).toBe(true);
    expect(sim.state.food.gt(before)).toBe(true);
    expect(sim.sellAnt(a.id)).toBe(false);
    sim.state.larvae = 1;
    sim.state.larvaeMax = 1;
    sim.placeAnt(5, 4, 'soldier');
    expect(sim.placeAnt(6, 4, 'soldier')).toBeNull();
    sim.setSpeed(9);
    expect(sim.state.speed).toBe(3);
    sim.step();
    expect(sim.state.tick).toBe(3);
  });

  it('status: lentidao, atordoamento e DoT, e farm auto-avanca', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    const e = mk(sim, 'worker', 1, 5, 30);
    e.slowF = 0.5;
    e.slowT = 1;
    e.dotDps = D(10);
    e.dotT = 1;
    sim.state.enemies.push(e);
    sim.state.waveActive = true;
    sim.tick();
    expect(e.d).toBeCloseTo(1.025, 5);
    e.stunT = 1;
    const d0 = e.d;
    sim.tick();
    expect(e.d).toBe(d0);
    for (let i = 0; i < 30; i++) sim.tick();
    expect(e.dotDps).toBeNull();
    sim.state.farm = true;
    sim.state.waveActive = false;
    sim.state.farmTimer = 59.99;
    sim.tick();
    expect(sim.state.farm).toBe(false);
  });

  it('boss aparece na onda 10 e ondas tematicas a cada 5', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    sim.state.wave = 10;
    sim.state.waveGap = 0;
    sim.tick();
    expect(sim.state.spawnQueue.some((s) => s.boss)).toBe(true);
    const sim2 = new Simulation(testWorld(), createInitialState(1));
    sim2.state.wave = 5;
    sim2.state.waveGap = 0;
    sim2.tick();
    expect(sim2.state.spawnQueue.length).toBeGreaterThan(12);
  });

  it('trilhas abrem por onda e posicao na trilha', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    expect(sim.unlockedLanes()).toBe(1);
    sim.state.wave = 20;
    expect(sim.unlockedLanes()).toBe(2);
    sim.state.wave = 40;
    expect(sim.unlockedLanes()).toBe(3);
    expect(sim.posOnPath(0, 5)).toEqual({ x: 5, y: 5 });
    expect(sim.posOnPath(0, -1)).toEqual({ x: 0, y: 5 });
    expect(sim.posOnPath(0, 99)).toEqual({ x: 10, y: 5 });
    expect(sim.pathLength(0)).toBe(10);
    expect(sim.pathLength(9)).toBe(0);
    expect(sim.drainEvents()).toEqual([]);
  });

  it('bloqueio na trilha: segura ate 3 terrestres, sofre dano, morre e libera; voador passa', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    sim.state.food = D(1000);
    sim.state.larvae = 10;
    sim.state.larvaeMax = 10;
    // bloqueadora nao vai fora da trilha e normal nao vai na trilha
    expect(sim.placeAnt(5, 4, 'cutter')).toBeNull();
    expect(sim.placeAnt(5, 5, 'soldier')).toBeNull();
    const cutter = sim.placeAnt(5, 5, 'cutter')!;
    expect(cutter).not.toBeNull();
    sim.state.waveActive = true;
    const e1 = mk(sim, 'worker', 4.6, 5, 100);
    const e2 = mk(sim, 'worker', 4.6, 5, 100);
    const e3 = mk(sim, 'worker', 4.6, 5, 100);
    const e4 = mk(sim, 'worker', 4.6, 5, 100);
    const fly = mk(sim, 'ladybug', 4.6, 5, 100);
    sim.state.enemies.push(e1, e2, e3, e4, fly);
    const hp0 = cutter.hp;
    sim.tick();
    expect([e1, e2, e3].every((e) => e.blockedBy === cutter.id)).toBe(true);
    expect(e4.blockedBy).toBe(0);
    expect(fly.blockedBy).toBe(0);
    expect(cutter.hp).toBeLessThan(hp0);
    // mata a bloqueadora
    cutter.hp = 0.01;
    let died = false;
    sim.on((ev) => ev.t === 'antDied' && (died = true));
    sim.tick();
    expect(died).toBe(true);
    expect(e1.blockedBy).toBe(0);
  });

  it('AoE da Bombardeira e cura da Curandeira', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    sim.state.food = D(1000);
    sim.state.larvae = 10;
    sim.state.larvaeMax = 10;
    const bomber = sim.placeAnt(5, 4, 'bomber')!;
    const cutter = sim.placeAnt(5, 5, 'cutter')!;
    const healer = sim.placeAnt(4, 4, 'healer')!;
    expect(bomber).not.toBeNull();
    expect(healer).not.toBeNull();
    cutter.hp = 50;
    sim.state.queenHp = 50;
    sim.state.waveActive = true;
    const g1 = mk(sim, 'worker', 5, 5, 100);
    const g2 = mk(sim, 'worker', 5.5, 5, 100);
    const air = mk(sim, 'ladybug', 5, 5, 100);
    sim.state.enemies.push(g1, g2, air);
    sim.tick();
    expect(g1.hp.toNumber()).toBeLessThan(100);
    expect(g2.hp.toNumber()).toBeLessThan(100);
    expect(air.hp.toNumber()).toBe(100);
    expect(cutter.hp).toBeGreaterThan(50);
    expect(sim.state.queenHp).toBeGreaterThan(50);
  });

  it('lesma deixa gosma que acelera aliados; chefes invocam e atordoam', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    sim.state.food = D(1000);
    sim.state.larvae = 10;
    sim.state.larvaeMax = 10;
    const sol = sim.placeAnt(5, 4, 'soldier')!;
    sim.state.waveActive = true;
    sim.state.gooZones.push({ x: 2, y: 5, t: 3 });
    const w = mk(sim, 'worker', 2, 5, 100);
    sim.state.enemies.push(w);
    sim.tick();
    expect(w.d).toBeCloseTo(2 + 1 * 1.2 * sim.dt, 5);
    const boss = sim.spawnAt('boss', 0, 2, true)!;
    boss.abilityT = 0.01;
    const before = sim.state.enemies.length;
    sim.tick();
    expect(sim.state.enemies.length).toBeGreaterThanOrEqual(before + 2);
    const mantis = sim.spawnAt('mantis', 0, 5, true)!;
    mantis.abilityT = 0.01;
    sim.tick();
    expect(sol.stunT).toBeGreaterThan(0);
  });

  it('Chuva de Acido desbloqueia na onda 10 e causa dano em area', () => {
    const sim = new Simulation(testWorld(), createInitialState(1));
    sim.state.food = D(1000);
    sim.placeAnt(5, 4, 'soldier');
    sim.state.energy = 100;
    expect(sim.castAcidRain()).toBe(false);
    sim.state.maxWave = 10;
    const e1 = mk(sim, 'worker', 5, 5, 1000);
    const e2 = mk(sim, 'worker', 6, 5, 1000);
    sim.state.enemies.push(e1, e2);
    expect(sim.castAcidRain(5, 5)).toBe(true);
    expect(sim.state.energy).toBe(0);
    expect(e1.hp.toNumber()).toBeLessThan(1000);
    expect(e2.hp.toNumber()).toBeLessThan(1000);
  });
});

function mk(sim: Simulation, def: string, x: number, y: number, hp: number): Enemy {
  return {
    id: sim.state.nextId++,
    def,
    lane: 0,
    hp: D(hp),
    maxHp: D(hp),
    reward: D(1),
    boss: false,
    d: x,
    x,
    y,
    slowF: 1,
    slowT: 0,
    stunT: 0,
    dotDps: null,
    dotT: 0,
    blockedBy: 0,
  };
}

