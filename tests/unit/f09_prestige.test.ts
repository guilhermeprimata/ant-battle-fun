import { describe, it, expect } from 'vitest';
import { computeModifiers } from '../../src/core/economy/modifiers';
import { D } from '../../src/core/math/decimal';
import { applyOfflineProgress } from '../../src/core/offline/offline';
import { canSwarm, previewSwarmPheromone, startWaveAfterSwarm } from '../../src/core/prestige/prestige';
import { canBuyResearch, researchLevel } from '../../src/core/research/research';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState } from '../../src/core/state/state';
import { RESEARCH_NODES } from '../../src/data/research';
import { buildWorld } from '../../src/data/world';

describe('F09: Enxamear e Arvore de Pesquisa', () => {
  it('tem 48 nos em 4 ramos, formula incremental de Feromon e reset/persistencia no Enxamear', () => {
    expect(RESEARCH_NODES.length).toBe(48);
    const sim = new Simulation(buildWorld('garden'), createInitialState(1));
    sim.state.gems = 150;
    sim.state.territories = ['r1', 'r2'];
    sim.state.food = D(10000);
    sim.buyChamber('workers', 3);
    sim.placeAnt(4, 4, 'soldier');
    expect(canSwarm(sim.state)).toBe(false);

    sim.jumpToWave(80);
    expect(canSwarm(sim.state)).toBe(true);
    const prev = previewSwarmPheromone(sim.state);
    expect(prev.gt(10)).toBe(true);

    const gained = sim.swarm();
    expect(gained.eq(prev)).toBe(true);
    expect(sim.state.pheromone.eq(prev)).toBe(true);
    expect(sim.state.swarms).toBe(1);
    // resetou transitorios e colonia
    expect(sim.state.wave).toBe(1);
    expect(sim.state.ants.length).toBe(0);
    expect(sim.state.chambers.workers).toBe(0);
    // manteve permanentes
    expect(sim.state.gems).toBe(150);
    expect(sim.state.territories).toEqual(['r1', 'r2']);
    expect(sim.state.maxWave).toBe(80);
    // ganho incremental: na mesma ondaMax nao ganha de novo
    expect(previewSwarmPheromone(sim.state).toNumber()).toBe(0);
    expect(canSwarm(sim.state)).toBe(false);
    // subindo ondaMax volta a ganhar o delta
    sim.state.maxWave = 100;
    expect(previewSwarmPheromone(sim.state).gt(0)).toBe(true);
  });

  it('bonus passivo de Feromon nao gasto e pre-requisitos da arvore', () => {
    const sim = new Simulation(buildWorld('garden'), createInitialState(1));
    sim.state.pheromone = D(100);
    const mods = computeModifiers(sim.state);
    expect(mods.damageGlobal.toNumber()).toBeCloseTo(2.0, 5); // +100%
    expect(mods.foodGlobal.toNumber()).toBeCloseTo(2.2, 5); // +100% * 1.1 (Rainha Formosa)

    // mil_rate requer mil_dmg
    expect(canBuyResearch(sim.state, 'mil_rate')).toBe(false);
    expect(sim.buyResearch('mil_dmg')).toBe(true);
    expect(researchLevel(sim.state, 'mil_dmg')).toBe(1);
    expect(canBuyResearch(sim.state, 'mil_rate')).toBe(true);
    expect(sim.buyResearch('mil_rate')).toBe(true);
  });

  it('nos especiais: Teto de Nivel, Memoria, Velocidade x3, Auto-Evoluir, Patrulha Noturna, Despensa +2h', () => {
    const sim = new Simulation(buildWorld('garden'), createInitialState(1));
    sim.state.pheromone = D(10000);
    sim.state.maxWave = 100;

    // Teto de nivel
    sim.buyResearch('mil_dmg');
    sim.buyResearch('mil_cap');
    expect(computeModifiers(sim.state).levelCap).toBe(125);

    // Memoria da Colonia, Velocidade x3, Auto-Evoluir, Patrulha Noturna
    sim.buyResearch('col_larvae');
    sim.buyResearch('col_queen_hp');
    sim.buyResearch('col_speed3');
    sim.buyResearch('col_memory');
    sim.buyResearch('col_auto_evo');
    sim.buyResearch('col_night_patrol');
    expect(computeModifiers(sim.state).speed3Unlocked).toBe(true);
    expect(computeModifiers(sim.state).autoEvo).toBe(true);
    expect(startWaveAfterSwarm(sim.state)).toBe(10); // 10% de 100

    // Auto-Evoluir aplica ultimo ramo
    sim.state.food = D('1e20');
    const a1 = sim.placeAnt(4, 4, 'soldier')!;
    sim.upgradeAnt(a1.id, 49);
    sim.evolveAnt(a1.id, 'A');
    sim.evolveAnt(a1.id, '2');
    const a2 = sim.placeAnt(6, 4, 'soldier')!;
    sim.upgradeAnt(a2.id, 50);
    expect(a2.branch1).toBe('A');
    expect(a2.branch2).toBe('2');

    // Patrulha Noturna avanca ondas offline + eco_offline amplia teto
    sim.buyResearch('eco_food');
    sim.buyResearch('eco_offline');
    expect(computeModifiers(sim.state).offlineCapSec).toBe(10 * 3600);
    sim.state.wave = 5;
    const rep = applyOfflineProgress(sim.state, 0, 3600 * 1000);
    expect(rep.wavesAdvanced).toBe(2);
    expect(sim.state.wave).toBe(7);
  });
});
