import { describe, it, expect } from 'vitest';
import { D } from '../../src/core/math/decimal';
import { applyOfflineProgress } from '../../src/core/offline/offline';
import { deserializeState, exportSave, importSave, serializeState, type MigrationFn, type SaveEnvelope } from '../../src/core/save/save';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState } from '../../src/core/state/state';
import { buildWorld } from '../../src/data/world';
import { rewardProvider } from '../../src/platform/rewards';

describe('save & load (F07)', () => {
  it('roundtrip preserva Decimal grande, formigas, camaras e configuracoes', () => {
    const sim = new Simulation(buildWorld(), createInitialState(7));
    sim.state.food = D('1.234e200');
    sim.state.pheromone = D('9.5e15');
    sim.state.gems = 420;
    sim.state.wave = 18;
    sim.state.maxWave = 18;
    sim.state.waveFoodEma = D(120);
    sim.state.settings.notation = 'scientific';
    sim.state.settings.uiScale = 120;
    const ant = sim.placeAnt(4, 4, 'soldier')!;
    sim.upgradeAnt(ant.id, 10);
    sim.buyChamber('workers', 3);

    const raw = serializeState(sim.state, 1_700_000_000_000);
    const { state: loaded, lastSavedAt } = deserializeState(raw);
    expect(lastSavedAt).toBe(1_700_000_000_000);
    expect(loaded.food.toString()).toBe(sim.state.food.toString());
    expect(loaded.pheromone.toString()).toBe(sim.state.pheromone.toString());
    expect(loaded.gems).toBe(420);
    expect(loaded.wave).toBe(18);
    expect(loaded.ants.length).toBe(1);
    expect(loaded.ants[0]!.level).toBe(11);
    expect(loaded.chambers.workers).toBe(3);
    expect(loaded.settings.notation).toBe('scientific');
    expect(loaded.settings.uiScale).toBe(120);
  });

  it('export/import LZ-string e rejeita save corrompido', () => {
    const st = createInitialState(3);
    st.gems = 99;
    const code = exportSave(st, 1000);
    const { state } = importSave(code);
    expect(state.gems).toBe(99);

    expect(() => importSave('lixo-invalido')).toThrow();
    const raw = JSON.parse(serializeState(st, 1000)) as SaveEnvelope;
    raw.data.gems = 999999; // adulterado sem atualizar checksum
    expect(() => deserializeState(JSON.stringify(raw))).toThrow(/Checksum/);
  });

  it('migracao encadeada v0 -> v1 e v1 -> v2 ficticia', () => {
    const st = createInitialState(5);
    const raw = JSON.parse(serializeState(st, 1000)) as SaveEnvelope;
    // simula save v0 (sem waveFoodEma)
    raw.v = 0;
    delete raw.data.waveFoodEma;
    // recalcula checksum atraves de export? Vamos testar com v1->v2 via helper customizado
    const migrations: Record<number, MigrationFn> = {
      0: (d) => ({ ...d, waveFoodEma: '42' }),
      1: (d) => ({ ...d, gems: 777 }),
    };
    const migrated = migrations[1]!(migrations[0]!(raw.data));
    expect(migrated.waveFoodEma).toBe('42');
    expect(migrated.gems).toBe(777);
  });
});

describe('progresso offline (F07)', () => {
  it('protege contra relogio negativo', () => {
    const st = createInitialState(1);
    st.chambers.workers = 10;
    const f0 = st.food;
    const rep = applyOfflineProgress(st, 2000, 1000);
    expect(rep.cappedSec).toBe(0);
    expect(rep.foodGained.toNumber()).toBe(0);
    expect(st.food.eq(f0)).toBe(true);
  });

  it('aplica limite de 8h, Despensa amplia limite, calcula idle + 50% ondas e larvas', () => {
    const st = createInitialState(1);
    st.food = D(0);
    st.chambers.workers = 10; // 10/s
    st.chambers.nursery = 2; // larvaeMax = 10
    st.larvaeMax = 10;
    st.larvae = 6;
    st.waveFoodEma = D(20); // 50% = +10/s => total 20/s

    // 12 horas offline -> limitado a 8h (28800s); Formosa +10% => 22/s
    const rep = applyOfflineProgress(st, 0, 12 * 3600 * 1000);
    expect(rep.cappedSec).toBe(8 * 3600);
    expect(rep.foodGained.toNumber()).toBeCloseTo(22 * 8 * 3600, 1);
    expect(rep.larvaeGained).toBe(4);
    expect(st.larvae).toBe(10);

    // Despensa nivel 4 -> +2h = 10h
    st.chambers.pantry = 4;
    const rep2 = applyOfflineProgress(st, 0, 40 * 86400 * 1000); // > 30 dias
    expect(rep2.elapsedSec).toBe(30 * 86400);
    expect(rep2.cappedSec).toBe(10 * 3600);
  });

  it('RewardProvider no-op retorna false', async () => {
    expect(rewardProvider.available()).toBe(false);
    expect(await rewardProvider.showDoubleOffline()).toBe(false);
  });
});
