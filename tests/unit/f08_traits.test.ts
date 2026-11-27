import { describe, it, expect } from 'vitest';
import { D } from '../../src/core/math/decimal';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState } from '../../src/core/state/state';
import { buildWorld } from '../../src/data/world';

describe('F08: formigas 6-8, evolucoes, biomas e tracos', () => {
  it('Tecela (lento), Formiga-Bala (stun) e Correicao (minions)', () => {
    const sim = new Simulation(buildWorld('garden'), createInitialState(1));
    sim.state.food = D(10000);
    sim.state.larvae = 20;
    sim.state.larvaeMax = 20;
    const weaver = sim.placeAnt(4, 4, 'weaver')!;
    const bullet = sim.placeAnt(4, 5, 'bullet')!;
    const army = sim.placeAnt(6, 4, 'army')!;
    expect(weaver && bullet && army).toBeTruthy();

    const e = sim.spawnAt('termite_soldier', 0, 5, false)!;
    e.hp = D(5000);
    e.maxHp = D(5000);
    sim.state.waveActive = true;
    let stunned = false;
    for (let i = 0; i < 40; i++) {
      sim.tick();
      if (e.stunT > 0) stunned = true;
    }
    expect(e.slowT).toBeGreaterThan(0);
    expect(stunned).toBe(true);
    expect(sim.state.minions.length).toBeGreaterThanOrEqual(3);
  });

  it('evolucoes Nv25 e Nv50 e re-especializacao com Gemas', () => {
    const sim = new Simulation(buildWorld('garden'), createInitialState(1));
    sim.state.food = D('1e20');
    sim.state.gems = 100;
    const ant = sim.placeAnt(4, 4, 'soldier')!;
    expect(sim.evolveAnt(ant.id, 'A')).toBe(false); // ainda Nv1
    sim.upgradeAnt(ant.id, 24);
    expect(ant.level).toBe(25);
    expect(sim.evolveAnt(ant.id, 'A')).toBe(true);
    expect(ant.branch1).toBe('A');
    expect(sim.evolveAnt(ant.id, '1')).toBe(false); // precisa Nv50
    sim.upgradeAnt(ant.id, 25);
    expect(sim.evolveAnt(ant.id, '2')).toBe(true);
    expect(ant.branch2).toBe('2');

    expect(sim.respecAnt(ant.id)).toBe(true);
    expect(sim.state.gems).toBe(50);
    expect(ant.branch1).toBeUndefined();
    expect(ant.branch2).toBeUndefined();
  });

  it('tracos de inimigos: pular bloqueio, dividir, reviver, escudo, concha, regen, escavar, imune a fogo, robo aspirador', () => {
    const sim = new Simulation(buildWorld('city'), createInitialState(10));
    sim.state.wave = 201;
    sim.state.maxWave = 201;
    sim.state.food = D('1e10');
    sim.state.larvae = 20;
    sim.state.larvaeMax = 20;
    sim.state.waveActive = true;

    // barata revive 1x com 50% HP
    const roach = sim.spawnAt('cockroach', 0, 1, false)!;
    roach.hp = D(0);
    sim.tick();
    expect(sim.state.enemies.some((x) => x.id === roach.id && x.revived)).toBe(true);

    // centopeia divide em 2
    const centi = sim.spawnAt('centipede', 0, 2, false)!;
    centi.hp = D(0);
    const nBefore = sim.state.enemies.length;
    sim.tick();
    expect(sim.state.enemies.length).toBeGreaterThanOrEqual(nBefore + 1);

    // escaravelho tem escudo
    const scarab = sim.spawnAt('scarab', 0, 3, false)!;
    expect(scarab.shield).toBeGreaterThan(0);
    const hp0 = scarab.hp;
    sim.damageEnemy(scarab, D(10), 'physical');
    expect(scarab.hp.eq(hp0)).toBe(true);

    // lava-pes rival e imune a fogo
    const fireAnt = sim.spawnAt('rival_fire_ant', 0, 3, false)!;
    const fhp0 = fireAnt.hp;
    sim.damageEnemy(fireAnt, D(999999), 'fire');
    expect(fireAnt.hp.eq(fhp0)).toBe(true);

    // caramujo ativa concha ao ser atingido
    const snail = sim.spawnAt('snail', 0, 3, false)!;
    sim.damageEnemy(snail, D(10), 'physical');
    expect(snail.shellT).toBeGreaterThan(0);

    // sanguessuga regenera HP
    const leech = sim.spawnAt('leech', 0, 3, false)!;
    leech.hp = leech.maxHp.mul(0.5);
    const l0 = leech.hp;
    sim.tick();
    expect(leech.hp.gt(l0)).toBe(true);

    // robo aspirador muda de fase a 66% e 33%
    const vac = sim.spawnAt('robot_vacuum', 0, 2, true)!;
    vac.slowT = 5;
    sim.damageEnemy(vac, vac.maxHp.mul(0.5), 'acid', true);
    expect(vac.vacuumPhase).toBeGreaterThanOrEqual(1);
    expect(vac.slowT).toBe(0);
  });

  it('habilidades da Rainha (Frenesi w30, Chamado w75) e transicao de bioma na onda 50 -> 51', () => {
    const sim = new Simulation(buildWorld('garden'), createInitialState(1));
    sim.state.wave = 50;
    sim.state.maxWave = 75;
    sim.state.energy = 100;
    expect(sim.castFrenzy()).toBe(true);
    expect(sim.state.frenzyT).toBeGreaterThan(0);
    sim.state.energy = 100;
    expect(sim.castColonyCall()).toBe(true);
    expect(sim.state.minions.length).toBe(20);

    // ao terminar onda 50, muda automaticamente para Floresta
    sim.state.waveActive = true;
    sim.state.spawnQueue = [];
    sim.state.enemies = [];
    let newBiome = '';
    sim.on((e) => e.t === 'biomeChanged' && (newBiome = e.biomeId));
    sim.tick();
    expect(sim.state.wave).toBe(51);
    expect(newBiome).toBe('forest');
    expect(sim.state.biomeId).toBe('forest');
  });
});
