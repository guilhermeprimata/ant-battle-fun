import { describe, it, expect } from 'vitest';
import { computeModifiers } from '../../src/core/economy/modifiers';
import { D } from '../../src/core/math/decimal';
import { buyShopOffer, canRefreshShop, equipQueen, equipSkin, getDailyShop, refreshDailyShop } from '../../src/core/shop/shop';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState } from '../../src/core/state/state';
import { QUEENS } from '../../src/data/queens';
import { SKINS } from '../../src/data/skins';
import { buildWorld } from '../../src/data/world';

describe('F11: Rainhas, Gemas, Loja rotativa e Skins', () => {
  it('rotacao deterministica por data fixa, sem duplicatas e refresh 1x/dia', () => {
    expect(QUEENS.length).toBe(12);
    expect(SKINS.length).toBeGreaterThanOrEqual(58);
    const st = createInitialState(1);
    const a = getDailyShop(st, '2026-11-26');
    const b = getDailyShop(st, '2026-11-26');
    expect(a.map((x) => x.targetId)).toEqual(b.map((x) => x.targetId));
    const skins = a.filter((x) => x.kind === 'skin');
    expect(skins.length).toBe(4);
    expect(new Set(skins.map((x) => x.targetId)).size).toBe(4);

    // outra data -> rotacao diferente
    const c = getDailyShop(st, '2026-11-27');
    expect(c.map((x) => x.targetId)).not.toEqual(a.map((x) => x.targetId));

    // refresh manual 1x/dia por 20 gemas
    st.gems = 100;
    expect(canRefreshShop(st, '2026-11-26')).toBe(true);
    expect(refreshDailyShop(st, '2026-11-26')).toBe(true);
    expect(st.gems).toBe(80);
    expect(canRefreshShop(st, '2026-11-26')).toBe(false);
    expect(getDailyShop(st, '2026-11-26').map((x) => x.targetId)).not.toEqual(a.map((x) => x.targetId));
  });

  it('compra skin, rainha, salto temporal e equipa corretamente', () => {
    const st = createInitialState(1);
    st.gems = 3000;
    st.chambers.workers = 10;
    const offers = getDailyShop(st, '2026-11-26');
    const skinOffer = offers.find((o) => o.kind === 'skin')!;
    const queenOffer = offers.find((o) => o.kind === 'queen')!;
    const skipOffer = offers.find((o) => o.kind === 'timeskip_1h')!;

    expect(buyShopOffer(st, skinOffer)).toBe(true);
    expect(st.ownedSkins).toContain(skinOffer.targetId);
    expect(equipSkin(st, skinOffer.targetId)).toBe(true);
    // item ja possuido nao reaparece na loja
    expect(getDailyShop(st, '2026-11-26').some((o) => o.targetId === skinOffer.targetId)).toBe(false);

    expect(buyShopOffer(st, queenOffer)).toBe(true);
    expect(st.ownedQueens).toContain(queenOffer.targetId);
    expect(equipQueen(st, queenOffer.targetId)).toBe(true);
    expect(st.equippedQueen).toBe(queenOffer.targetId);

    const f0 = st.food;
    expect(buyShopOffer(st, skipOffer)).toBe(true);
    expect(st.food.gt(f0.add(30000))).toBe(true);
  });

  it('aura da Rainha aplicada em modifiers e primeiro abate de chefe concede Gemas uma unica vez', () => {
    const sim = new Simulation(buildWorld('garden'), createInitialState(1));
    expect(computeModifiers(sim.state).foodGlobal.toNumber()).toBeCloseTo(1.1, 4); // Formosa +10%
    sim.state.ownedQueens.push('acid');
    equipQueen(sim.state, 'acid');
    expect(computeModifiers(sim.state).typeDmg.acid).toBeCloseTo(1.15, 4);

    // abate chefe da onda 50 -> +50 gemas e desbloqueia Rainha Acida
    sim.state.ownedQueens = ['formosa'];
    sim.state.wave = 50;
    sim.state.waveActive = true;
    const boss = sim.spawnAt('mantis_king', 0, 1, true)!;
    boss.hp = D(0);
    sim.tick();
    expect(sim.state.gems).toBe(50);
    expect(sim.state.ownedQueens).toContain('acid');
    // segundo abate na mesma onda 50 nao da gemas novamente
    sim.state.wave = 50;
    sim.state.waveActive = true;
    const boss2 = sim.spawnAt('mantis_king', 0, 1, true)!;
    boss2.hp = D(0);
    sim.tick();
    expect(sim.state.gems).toBe(50);
  });
});
