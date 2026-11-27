import { describe, it, expect } from 'vitest';
import { computeModifiers } from '../../src/core/economy/modifiers';
import { D } from '../../src/core/math/decimal';
import { createInitialState } from '../../src/core/state/state';
import {
  applyWarResult,
  canRematch,
  equipTrophy,
  hordeCapacity,
  recommendedHorde,
  trainHordeUnit,
  WarBattle,
} from '../../src/core/war/war';
import { RIVALS } from '../../src/data/rivals';

describe('F10: Guerra de Hordas', () => {
  it('tem 25 rivais e batalha deterministica (mesmo seed -> mesmo hash/resultado)', () => {
    expect(RIVALS.length).toBeGreaterThanOrEqual(25);
    const rival = RIVALS[0]!;
    const st = createInitialState(1);
    st.food = D(10000);
    st.maxWave = 20;
    const rec = recommendedHorde(rival, st);
    for (const [id, n] of Object.entries(rec)) trainHordeUnit(st, id, n);
    expect(hordeCapacity(st)).toBe(6);

    const b1 = new WarBattle(rival, st.hordeRoster, st, 123);
    const b2 = new WarBattle(rival, st.hordeRoster, st, 123);
    for (let i = 0; i < 2000 && !b1.finished; i++) b1.tick();
    for (let i = 0; i < 2000 && !b2.finished; i++) b2.tick();
    expect(b1.hash()).toBe(b2.hash());
    expect(b1.won).toBe(true);
    expect(b1.result().stars).toBeGreaterThanOrEqual(2);
  });

  it('habilidades da Rainha na guerra, territorios, trofeus, gemas e revanche diaria', () => {
    const rival = RIVALS[0]!;
    const st = createInitialState(1);
    st.food = D(50000);
    st.maxWave = 25;
    trainHordeUnit(st, 'soldier', 4);
    trainHordeUnit(st, 'spitter', 2);

    const b = new WarBattle(rival, st.hordeRoster, st, 7);
    b.energy = 100;
    expect(b.castAbility('frenzy')).toBe(true);
    expect(b.castAbility('acidRain')).toBe(true);
    b.energy = 100;
    expect(b.castAbility('retreat')).toBe(true);
    for (let i = 0; i < 2000 && !b.finished; i++) b.tick();

    const res = applyWarResult(st, b.result(), '2026-11-26');
    expect(res.won).toBe(true);
    expect(st.territories).toContain(rival.id);
    expect(res.gemsGained).toBeGreaterThanOrEqual(25);
    expect(st.trophies).toContain(rival.trophy.id);

    // equipar trofeu aplica bonus no pipeline de modificadores
    const baseMods = computeModifiers(st);
    expect(equipTrophy(st, rival.trophy.id)).toBe(true);
    const afterMods = computeModifiers(st);
    expect(
      afterMods.typeDmg.physical > baseMods.typeDmg.physical ||
        afterMods.typeDmg.acid > baseMods.typeDmg.acid ||
        afterMods.foodGlobal.gt(baseMods.foodGlobal) ||
        afterMods.queenHp > baseMods.queenHp ||
        afterMods.attackRate > baseMods.attackRate,
    ).toBe(true);

    // revanche diaria: 1x/dia por padrao
    expect(canRematch(st, rival.id, '2026-11-26')).toBe(true);
    const rematch = applyWarResult(st, { ...b.result(), won: true }, '2026-11-26');
    expect(rematch.foodGained.gt(0)).toBe(true);
    expect(canRematch(st, rival.id, '2026-11-26')).toBe(false);
    expect(canRematch(st, rival.id, '2026-11-27')).toBe(true);
  });
});
