import type { MissionData } from './schemas';

/** Pool de 25 missoes diarias (GDD 11). */
export const MISSIONS: MissionData[] = [
  { id: 'm_kills_50', kind: 'kills', target: 50, reward: 10 },
  { id: 'm_kills_150', kind: 'kills', target: 150, reward: 15 },
  { id: 'm_kills_500', kind: 'kills', target: 500, reward: 20 },
  { id: 'm_boss_1', kind: 'bosses', target: 1, reward: 15 },
  { id: 'm_boss_3', kind: 'bosses', target: 3, reward: 20 },
  { id: 'm_waves_3', kind: 'waves', target: 3, reward: 10 },
  { id: 'm_waves_10', kind: 'waves', target: 10, reward: 15 },
  { id: 'm_waves_25', kind: 'waves', target: 25, reward: 20 },
  { id: 'm_upg_5', kind: 'upgrades', target: 5, reward: 10 },
  { id: 'm_upg_20', kind: 'upgrades', target: 20, reward: 15 },
  { id: 'm_upg_50', kind: 'upgrades', target: 50, reward: 20 },
  { id: 'm_crumb_5', kind: 'crumbs', target: 5, reward: 10 },
  { id: 'm_crumb_15', kind: 'crumbs', target: 15, reward: 15 },
  { id: 'm_crumb_30', kind: 'crumbs', target: 30, reward: 20 },
  { id: 'm_chamb_3', kind: 'chambers', target: 3, reward: 10 },
  { id: 'm_chamb_10', kind: 'chambers', target: 10, reward: 15 },
  { id: 'm_chamb_25', kind: 'chambers', target: 25, reward: 20 },
  { id: 'm_abil_2', kind: 'abilities', target: 2, reward: 10 },
  { id: 'm_abil_5', kind: 'abilities', target: 5, reward: 15 },
  { id: 'm_abil_12', kind: 'abilities', target: 12, reward: 20 },
  { id: 'm_war_1', kind: 'warWins', target: 1, reward: 15 },
  { id: 'm_war_2', kind: 'warWins', target: 2, reward: 20 },
  { id: 'm_place_2', kind: 'antsPlaced', target: 2, reward: 10 },
  { id: 'm_place_5', kind: 'antsPlaced', target: 5, reward: 15 },
  { id: 'm_place_10', kind: 'antsPlaced', target: 10, reward: 20 },
];

export const MISSION_MAP: Record<string, MissionData> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
