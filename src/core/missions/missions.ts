import { ACHIEVEMENTS } from '../../data/achievements';
import { MISSIONS, MISSION_MAP } from '../../data/missions';
import type { MissionData } from '../../data/schemas';
import { hashString, Rng } from '../math/rng';
import type { GameState } from '../types';

export const LOGIN_REWARDS = [5, 10, 15, 20, 25, 35, 50] as const;
export const DAILY_BONUS_GEMS = 30;

export function ensureDailyMissions(state: GameState, todayKey: string): void {
  if (state.dailyDay === todayKey && state.dailyMissions.length === 3) return;
  const rng = new Rng(hashString(`daily:${todayKey}`));
  const pool = [...MISSIONS];
  const picked = [];
  while (picked.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng.next() * pool.length);
    picked.push(pool.splice(idx, 1)[0]!);
  }
  state.dailyDay = todayKey;
  state.dailyMissions = picked.map((m) => ({ id: m.id, progress: 0, claimed: false }));
  state.dailyRerolls = 0;
  state.dailyBonusClaimed = false;
}

export function canRerollDaily(state: GameState, todayKey: string): boolean {
  ensureDailyMissions(state, todayKey);
  return state.dailyRerolls < 1;
}

export function rerollDailyMission(state: GameState, slotIdx: number, todayKey: string): boolean {
  if (!canRerollDaily(state, todayKey)) return false;
  const slot = state.dailyMissions[slotIdx];
  if (!slot || slot.claimed) return false;
  const used = new Set(state.dailyMissions.map((m) => m.id));
  const pool = MISSIONS.filter((m) => !used.has(m.id));
  if (pool.length === 0) return false;
  const rng = new Rng(hashString(`reroll:${todayKey}:${slotIdx}:${state.dailyRerolls}`));
  const next = rng.pick(pool);
  state.dailyMissions[slotIdx] = { id: next.id, progress: 0, claimed: false };
  state.dailyRerolls++;
  return true;
}

export function recordMissionProgress(state: GameState, kind: MissionData['kind'], delta: number, todayKey?: string): void {
  if (todayKey) ensureDailyMissions(state, todayKey);
  for (const slot of state.dailyMissions) {
    if (slot.claimed) continue;
    const def = MISSION_MAP[slot.id];
    if (def && def.kind === kind) {
      slot.progress = Math.min(def.target, slot.progress + delta);
    }
  }
}

export function claimDailyMission(state: GameState, slotIdx: number, todayKey: string): number {
  ensureDailyMissions(state, todayKey);
  const slot = state.dailyMissions[slotIdx];
  if (!slot || slot.claimed) return 0;
  const def = MISSION_MAP[slot.id];
  if (!def || slot.progress < def.target) return 0;
  slot.claimed = true;
  const bonus = state.equippedQueen === 'santa' ? 5 : 0;
  const total = def.reward + bonus;
  state.gems += total;
  return total;
}

export function canClaimDailyBonus(state: GameState, todayKey: string): boolean {
  ensureDailyMissions(state, todayKey);
  return !state.dailyBonusClaimed && state.dailyMissions.length === 3 && state.dailyMissions.every((m) => m.claimed);
}

export function claimDailyBonus(state: GameState, todayKey: string): number {
  if (!canClaimDailyBonus(state, todayKey)) return 0;
  state.dailyBonusClaimed = true;
  state.gems += DAILY_BONUS_GEMS;
  return DAILY_BONUS_GEMS;
}

export function canClaimDailyLogin(state: GameState, todayKey: string): boolean {
  return state.loginDay !== todayKey;
}

export function claimDailyLogin(state: GameState, todayKey: string): number {
  if (!canClaimDailyLogin(state, todayKey)) return 0;
  state.loginDay = todayKey;
  state.loginStreak = (state.loginStreak % 7) + 1;
  const reward = LOGIN_REWARDS[state.loginStreak - 1] ?? 5;
  state.gems += reward;
  return reward;
}

export function achievementMetricValue(state: GameState, metric: string): number {
  const st = state.stats;
  switch (metric) {
    case 'kills':
      return state.kills;
    case 'maxWave':
      return state.maxWave;
    case 'bossesKilled':
      return st.bossesKilled;
    case 'totalFoodLog10':
      return st.totalFoodEarned.gt(0) ? st.totalFoodEarned.log10() : 0;
    case 'crumbsCollected':
      return st.crumbsCollected;
    case 'upgradesDone':
      return st.upgradesDone;
    case 'antsPlaced':
      return st.antsPlaced;
    case 'workers':
      return state.chambers.workers;
    case 'chambersBought':
      return st.chambersBought;
    case 'swarms':
      return state.swarms;
    case 'researchCount':
      return Object.values(state.research).reduce((a, b) => a + b, 0);
    case 'warWins':
      return st.warWins;
    case 'territories':
      return state.territories.length;
    case 'trophies':
      return state.trophies.length;
    case 'queens':
      return state.ownedQueens.length;
    case 'skins':
      return state.ownedSkins.length;
    case 'closeCallWins':
      return st.closeCallWins;
    case 'antsSold':
      return st.antsSold;
    case 'abilitiesCast':
      return st.abilitiesCast;
    case 'gems':
      return state.gems;
    case 'playTimeSec':
      return st.playTimeSec;
    case 'evolvedAnts':
      return state.ants.filter((a) => !!a.branch1).length;
    default:
      return 0;
  }
}

/** Avalia todas as conquistas; cada uma dispara no maximo 1 vez. */
export function evaluateAchievements(state: GameState): { id: string; gems: number }[] {
  const unlocked: { id: string; gems: number }[] = [];
  const have = new Set(state.unlockedAchievements);
  for (const a of ACHIEVEMENTS) {
    if (have.has(a.id)) continue;
    if (achievementMetricValue(state, a.metric) >= a.target) {
      state.unlockedAchievements.push(a.id);
      have.add(a.id);
      state.gems += a.reward;
      unlocked.push({ id: a.id, gems: a.reward });
    }
  }
  return unlocked;
}
