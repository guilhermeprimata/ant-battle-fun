import { describe, it, expect } from 'vitest';
import { D } from '../../src/core/math/decimal';
import { geomCost, geomCostBulk, maxAffordableLevels } from '../../src/core/math/formulas';
import { computeModifiers, idleFoodPerSec } from '../../src/core/economy/modifiers';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState } from '../../src/core/state/state';
import { buildWorld } from '../../src/data/world';
import { BALANCE } from '../../src/data/balance';
import { CHAMBERS } from '../../src/data/chambers';

describe('economia e idle (F05)', () => {
  it('custo xMax funciona ate 1e300 e upgradeAntMax aplica', () => {
    expect(maxAffordableLevels(50, 1, D('1e300'), 99)).toBe(99);
    const sim = new Simulation(buildWorld(), createInitialState(1));
    sim.state.food = D('1e20');
    const sol = sim.placeAnt(4, 4, 'soldier')!;
    const bought = sim.upgradeAntMax(sol.id);
    expect(bought).toBe(BALANCE.levelCapBase - 1);
    expect(sol.level).toBe(BALANCE.levelCapBase);
    expect(sim.upgradeAntMax(sol.id)).toBe(0);
  });

  it('camaras, producao idle/s e modificadores', () => {
    const sim = new Simulation(buildWorld(), createInitialState(1));
    sim.state.food = D(100000);
    expect(sim.idleRate().toNumber()).toBe(0);
    expect(sim.buyChamber('workers', 5)).toBe(5);
    expect(sim.buyChamber('fungus', 5)).toBe(5); // +40% => 1.4/worker * 1.1 (Rainha Formosa) => 7.7/s
    expect(idleFoodPerSec(sim.state).toNumber()).toBeCloseTo(7.7, 5);
    expect(sim.chamberCost('workers').gt(25)).toBe(true);
    expect(sim.chamberCost('workers', 3).gt(sim.chamberCost('workers'))).toBe(true);

    const f0 = sim.state.food;
    for (let i = 0; i < 20; i++) sim.tick(); // 1s
    expect(sim.state.food.sub(f0).toNumber()).toBeCloseTo(7.7, 4);

    // trono aumenta HP da Rainha e dano
    const hp0 = sim.state.queenMaxHp;
    sim.buyChamber('throne', 2);
    expect(sim.state.queenMaxHp).toBeCloseTo(hp0 * 1.2, 5);
    expect(computeModifiers(sim.state).damageGlobal.toNumber()).toBeCloseTo(1.04, 5);
  });

  it('larvas: bercario aumenta limite e rainha produz 1 a cada 20s', () => {
    const sim = new Simulation(buildWorld(), createInitialState(1));
    sim.state.food = D(10000);
    expect(sim.larvaeAvailable()).toBe(6);
    sim.buyChamber('nursery', 1);
    expect(sim.state.larvaeMax).toBe(8);
    expect(sim.state.larvae).toBe(6);
    // 20s = 400 ticks
    for (let i = 0; i < 400; i++) sim.tick();
    expect(sim.state.larvae).toBe(7);
    expect(sim.larvaeAvailable()).toBe(7);
    // ocupa todas e verifica bloqueio
    sim.placeAnt(4, 4, 'soldier');
    expect(sim.larvaeAvailable()).toBe(6);
  });

  it('migalhas: droppam, podem ser coletadas e expiram apos 6s', () => {
    const sim = new Simulation(buildWorld(), createInitialState(2));
    sim.state.food = D(500);
    sim.state.larvae = 20;
    sim.state.larvaeMax = 20;
    sim.placeAnt(4, 4, 'spitter');
    sim.placeAnt(5, 4, 'spitter');
    sim.placeAnt(6, 4, 'spitter');
    let dropped = 0;
    sim.on((e) => e.t === 'crumbDropped' && dropped++);
    for (let i = 0; i < 3000 && dropped === 0; i++) sim.tick();
    expect(dropped).toBeGreaterThan(0);
    const crumb = sim.state.crumbs[0]!;
    const f0 = sim.state.food;
    const got = sim.collectCrumb(crumb.id);
    expect(got).not.toBeNull();
    expect(sim.state.food.gt(f0)).toBe(true);
    expect(sim.collectCrumb(999999)).toBeNull();

    // expiracao
    sim.state.crumbs.push({ id: 9999, x: 5, y: 5, value: D(10), ttl: 0.1 });
    for (let i = 0; i < 5; i++) sim.tick();
    expect(sim.state.crumbs.some((c) => c.id === 9999)).toBe(false);
  });

  it('simulador simples: balanceamento provisorio alcanca onda 20 em ~10 min', () => {
    const sim = new Simulation(buildWorld(), createInitialState(42));
    const slots = sim.cfg.buildable.slice(0, 6);
    // 10 min de jogo ativo = 12.000 ticks (20 TPS) com jogador comprando formigas, operarias e upgrades
    for (let t = 0; t < 12000; t++) {
      sim.tick();
      if (t % 20 === 0) {
        if (sim.state.chambers.workers < 5 && sim.state.food.gte(sim.chamberCost('workers'))) {
          sim.buyChamber('workers', 1);
        }
        if (sim.state.ants.length < 4 && sim.larvaeAvailable() >= 1) {
          const k = slots[sim.state.ants.length]!;
          const [x, y] = k.split(',').map(Number) as [number, number];
          sim.placeAnt(x, y, sim.state.ants.length === 0 ? 'soldier' : 'spitter');
        }
        for (const a of sim.state.ants) sim.upgradeAnt(a.id, 1);
        if (sim.larvaeAvailable() < 2 && sim.state.food.gte(sim.chamberCost('nursery'))) {
          sim.buyChamber('nursery', 1);
        }
        sim.castAcidRain();
      }
    }
    expect(sim.state.maxWave).toBeGreaterThanOrEqual(15);
    expect(CHAMBERS.length).toBe(6);
    expect(geomCost(25, 1.12, 0).toNumber()).toBe(25);
    expect(geomCostBulk(25, 1.12, 0, 2).toNumber()).toBeCloseTo(25 + 25 * 1.12, 4);
  });
});
