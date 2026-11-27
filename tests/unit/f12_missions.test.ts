import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import { MISSIONS, MISSION_MAP } from '../../src/data/missions';
import { buildWorld } from '../../src/data/world';
import {
  claimDailyBonus,
  claimDailyLogin,
  claimDailyMission,
  DAILY_BONUS_GEMS,
  ensureDailyMissions,
  evaluateAchievements,
  LOGIN_REWARDS,
  recordMissionProgress,
  rerollDailyMission,
} from '../../src/core/missions/missions';
import { deserializeState, serializeState } from '../../src/core/save/save';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState } from '../../src/core/state/state';

describe('F12 — Missoes diarias, Conquistas e Estatisticas', () => {
  it('possui 25 missoes e 70 conquistas em 6 categorias', () => {
    expect(MISSIONS).toHaveLength(25);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(70);
    const cats = new Set(ACHIEVEMENTS.map((a) => a.category));
    expect(cats.size).toBe(6);
  });

  it('sorteio diario deterministico, virada de dia, reroll gratuito 1x e bonus 3/3 + Rainha Noel', () => {
    const s1 = createInitialState(1);
    const s2 = createInitialState(2);
    ensureDailyMissions(s1, '2026-08-10');
    ensureDailyMissions(s2, '2026-08-10');
    expect(s1.dailyMissions.map((m) => m.id)).toEqual(s2.dailyMissions.map((m) => m.id));
    expect(s1.dailyMissions).toHaveLength(3);

    const old0 = s1.dailyMissions[0]!.id;
    expect(rerollDailyMission(s1, 0, '2026-08-10')).toBe(true);
    expect(s1.dailyMissions[0]!.id).not.toBe(old0);
    expect(rerollDailyMission(s1, 1, '2026-08-10')).toBe(false); // 1x por dia

    // completa as 3 missoes com Rainha Noel equipada (+5 gemas extras por missao)
    s1.ownedQueens.push('santa');
    s1.equippedQueen = 'santa';
    let expectedGems = 0;
    for (let i = 0; i < 3; i++) {
      const def = MISSION_MAP[s1.dailyMissions[i]!.id]!;
      recordMissionProgress(s1, def.kind, def.target, '2026-08-10');
      const g = claimDailyMission(s1, i, '2026-08-10');
      expect(g).toBe(def.reward + 5);
      expectedGems += g;
    }
    expect(claimDailyBonus(s1, '2026-08-10')).toBe(DAILY_BONUS_GEMS);
    expect(claimDailyBonus(s1, '2026-08-10')).toBe(0);
    expect(s1.gems).toBe(expectedGems + DAILY_BONUS_GEMS);

    // virada de dia renova slots e reroll
    ensureDailyMissions(s1, '2026-08-11');
    expect(s1.dailyRerolls).toBe(0);
    expect(s1.dailyBonusClaimed).toBe(false);
    expect(s1.dailyMissions.every((m) => !m.claimed && m.progress === 0)).toBe(true);
  });

  it('login diario 7 dias com ciclo e conquista dispara uma unica vez', () => {
    const s = createInitialState(1);
    for (let d = 1; d <= 7; d++) {
      const g = claimDailyLogin(s, `2026-08-0${d}`);
      expect(g).toBe(LOGIN_REWARDS[d - 1]);
      expect(claimDailyLogin(s, `2026-08-0${d}`)).toBe(0); // mesmo dia bloqueado
    }
    expect(s.loginStreak).toBe(7);
    expect(claimDailyLogin(s, '2026-08-08')).toBe(LOGIN_REWARDS[0]); // volta ao dia 1

    const sim = new Simulation(buildWorld('garden'), createInitialState(1));
    sim.state.food = sim.state.food.add(500);
    sim.placeAnt(4, 4, 'soldier');
    const first = evaluateAchievements(sim.state);
    expect(first.some((u) => u.id === 'ach_place_1')).toBe(true);
    const gemsAfter = sim.state.gems;
    const second = evaluateAchievements(sim.state);
    expect(second.some((u) => u.id === 'ach_place_1')).toBe(false);
    expect(sim.state.gems).toBe(gemsAfter);

    // persiste no save
    const raw = serializeState(sim.state, 1000);
    const { state: loaded } = deserializeState(raw);
    expect(loaded.unlockedAchievements).toContain('ach_place_1');
    expect(loaded.stats.antsPlaced).toBe(1);
  });
});
