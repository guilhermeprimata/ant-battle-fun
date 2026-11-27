import { describe, expect, it } from 'vitest';
import { ANTS } from '../../src/data/ants';
import { BIOMES } from '../../src/data/biomes';
import { RIVALS } from '../../src/data/rivals';
import { SKINS } from '../../src/data/skins';
import { buildWorld } from '../../src/data/world';
import { computeModifiers } from '../../src/core/economy/modifiers';
import { D } from '../../src/core/math/decimal';
import { computeMutatorEffects, mutatorsForWave } from '../../src/core/sim/mutators';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState } from '../../src/core/state/state';

describe('F16 — Conteudo maximo (formigas 9-12, Selva, Abismo, mutadores, contra-ataque)', () => {
  it('inclui 12 formigas, 7 biomas (Selva + Abismo), 30 rivais e >= 70 skins', () => {
    expect(ANTS).toHaveLength(12);
    expect(BIOMES).toHaveLength(7);
    expect(RIVALS).toHaveLength(30);
    expect(SKINS.length).toBeGreaterThanOrEqual(70);
  });

  it('Pote-de-Mel gera comida passiva e mutadores do Abismo sao deterministicos e aplicados', () => {
    const sim = new Simulation(buildWorld('abyss'), createInitialState(1));
    sim.state.food = D(10000);
    sim.state.larvae = 20;
    sim.state.larvaeMax = 20;
    const hpAnt = sim.placeAnt(4, 4, 'honeypot')!;
    expect(hpAnt).not.toBeNull();
    const before = sim.state.food;
    sim.tick();
    expect(sim.state.food.gt(before)).toBe(true);

    const m1 = mutatorsForWave(305);
    const m2 = mutatorsForWave(305);
    expect(m1).toEqual(m2);
    expect(m1.length).toBe(1);
    expect(mutatorsForWave(360).length).toBe(2);
    const fx = computeMutatorEffects(['haste', 'gold_rush']);
    expect(fx.enemySpeedMult).toBeCloseTo(1.25, 4);
    expect(fx.rewardMult).toBeCloseTo(2, 4);
  });

  it('contra-ataque de rival concede +15 gemas na vitoria e suspende territorio 1h na derrota', () => {
    const sim = new Simulation(buildWorld('jungle'), createInitialState(2));
    sim.state.territories = ['rival_jungle_1'];
    sim.state.territoryStars.rival_jungle_1 = 3;
    const baseWorkerProd = computeModifiers(sim.state).workerProd.toNumber();
    expect(baseWorkerProd).toBeGreaterThan(1.05);

    expect(sim.triggerCounterAttack('rival_jungle_1')).toBe(true);
    expect(sim.state.counterAttackRivalId).toBe('rival_jungle_1');

    // vence contra-ataque limpando fila e inimigos
    sim.state.spawnQueue = [];
    sim.state.enemies = [];
    const g0 = sim.state.gems;
    sim.tick();
    expect(sim.state.gems).toBe(g0 + 15);
    expect(sim.state.counterAttackRivalId).toBe('');

    // perde contra-ataque -> territorio suspenso
    expect(sim.triggerCounterAttack('rival_jungle_1')).toBe(true);
    sim.state.queenHp = 0.1;
    const killer = sim.spawnAt('red_empress', 0, sim.pathLength(0) - 0.01, true)!;
    void killer;
    sim.tick();
    expect(sim.state.suspendedTerritories.rival_jungle_1).toBeGreaterThan(sim.state.tick);
    expect(computeModifiers(sim.state).workerProd.toNumber()).toBeLessThan(baseWorkerProd);
  });
});
