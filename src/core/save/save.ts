import { compressToBase64, decompressFromBase64 } from 'lz-string';
import { BALANCE } from '../../data/balance';
import { ANTS } from '../../data/ants';
import { computeModifiers, larvaeCap } from '../economy/modifiers';
import { D } from '../math/decimal';
import { antHp } from '../math/formulas';
import { hashString } from '../math/rng';
import { createInitialState } from '../state/state';
import type { AntInst, ChamberId, DailyMissionSlot, GameSettings, GameState, Priority } from '../types';

export const SAVE_VERSION = 1;

export interface SerializedAnt {
  id: number;
  def: string;
  x: number;
  y: number;
  level: number;
  prio: Priority;
  spent: string;
  branch1?: 'A' | 'B';
  branch2?: '1' | '2';
}

export interface SerializedState {
  seed: number;
  rng: number;
  tick: number;
  biomeId?: string;
  food: string;
  waveFoodEma: string;
  pheromone: string;
  pheromoneClaimed?: string;
  swarms?: number;
  research?: Record<string, number>;
  lastEvolutions?: Record<string, { b1?: 'A' | 'B'; b2?: '1' | '2' }>;
  territories?: string[];
  territoryStars?: Record<string, number>;
  suspendedTerritories?: Record<string, number>;
  trophies?: string[];
  equippedTrophies?: string[];
  hordeRoster?: Record<string, number>;
  hordePresets?: Record<string, number>[];
  rematchDay?: string;
  rematchCounts?: Record<string, number>;
  bossFirstKills?: number[];
  ownedQueens?: string[];
  equippedQueen?: string;
  ownedSkins?: string[];
  equippedSkins?: Record<string, string>;
  equippedTheme?: string;
  equippedProjFx?: string;
  shopDay?: string;
  shopRefreshes?: number;
  extraPresetOwned?: boolean;
  stats?: {
    playTimeSec: number;
    totalFoodEarned: string;
    killsByEnemy: Record<string, number>;
    bossesKilled: number;
    crumbsCollected: number;
    upgradesDone: number;
    antsPlaced: number;
    antsSold: number;
    chambersBought: number;
    abilitiesCast: number;
    warWins: number;
    closeCallWins: number;
  };
  dailyDay?: string;
  dailyMissions?: DailyMissionSlot[];
  dailyRerolls?: number;
  dailyBonusClaimed?: boolean;
  unlockedAchievements?: string[];
  loginDay?: string;
  loginStreak?: number;
  eventCurrency?: Record<string, number>;
  eventProgress?: Record<string, number>;
  eventLastSeen?: Record<string, string>;
  eventClaimedMilestones?: Record<string, number[]>;
  eventShopBought?: Record<string, string[]>;
  tutorialActive?: boolean;
  tutorialStep?: number;
  tutorialSkipped?: boolean;
  tutorialFlags?: Record<string, boolean>;
  gems: number;
  larvae: number;
  larvaTimer: number;
  chambers: Record<ChamberId, number>;
  wave: number;
  maxWave: number;
  autoAdvance: boolean;
  ants: SerializedAnt[];
  nextId: number;
  speed: number;
  kills: number;
  energy: number;
  settings: GameSettings;
}

export interface SaveEnvelope {
  v: number;
  ts: number;
  sum: string;
  data: Record<string, unknown>;
}

export type MigrationFn = (data: Record<string, unknown>) => Record<string, unknown>;

export const DEFAULT_MIGRATIONS: Record<number, MigrationFn> = {
  // v0 -> v1: garante campos padrao introduzidos no MVP
  0: (d) => ({
    waveFoodEma: '0',
    pheromone: '0',
    gems: 0,
    ...d,
  }),
};

function checksum(data: unknown, v: number, ts: number): string {
  return hashString(`${v}|${ts}|${JSON.stringify(data)}`).toString(16);
}

/** Serializa apenas estado duravel (sem inimigos/projeteis/migalhas transitorios). */
export function serializeState(state: GameState, nowMs: number): string {
  const data: SerializedState = {
    seed: state.seed,
    rng: state.rng,
    tick: state.tick,
    food: state.food.toString(),
    waveFoodEma: state.waveFoodEma.toString(),
    pheromone: state.pheromone.toString(),
    pheromoneClaimed: state.pheromoneClaimed.toString(),
    swarms: state.swarms,
    research: { ...state.research },
    lastEvolutions: { ...state.lastEvolutions },
    territories: [...state.territories],
    territoryStars: { ...state.territoryStars },
    suspendedTerritories: { ...state.suspendedTerritories },
    trophies: [...state.trophies],
    equippedTrophies: [...state.equippedTrophies],
    hordeRoster: { ...state.hordeRoster },
    hordePresets: state.hordePresets.map((p) => ({ ...p })),
    rematchDay: state.rematchDay,
    rematchCounts: { ...state.rematchCounts },
    bossFirstKills: [...state.bossFirstKills],
    ownedQueens: [...state.ownedQueens],
    equippedQueen: state.equippedQueen,
    ownedSkins: [...state.ownedSkins],
    equippedSkins: { ...state.equippedSkins },
    equippedTheme: state.equippedTheme,
    equippedProjFx: state.equippedProjFx,
    shopDay: state.shopDay,
    shopRefreshes: state.shopRefreshes,
    extraPresetOwned: state.extraPresetOwned,
    stats: {
      ...state.stats,
      totalFoodEarned: state.stats.totalFoodEarned.toString(),
      killsByEnemy: { ...state.stats.killsByEnemy },
    },
    dailyDay: state.dailyDay,
    dailyMissions: state.dailyMissions.map((m) => ({ ...m })),
    dailyRerolls: state.dailyRerolls,
    dailyBonusClaimed: state.dailyBonusClaimed,
    unlockedAchievements: [...state.unlockedAchievements],
    loginDay: state.loginDay,
    loginStreak: state.loginStreak,
    eventCurrency: { ...state.eventCurrency },
    eventProgress: { ...state.eventProgress },
    eventLastSeen: { ...state.eventLastSeen },
    eventClaimedMilestones: Object.fromEntries(Object.entries(state.eventClaimedMilestones).map(([k, v]) => [k, [...v]])),
    eventShopBought: Object.fromEntries(Object.entries(state.eventShopBought).map(([k, v]) => [k, [...v]])),
    tutorialActive: state.tutorialActive,
    tutorialStep: state.tutorialStep,
    tutorialSkipped: state.tutorialSkipped,
    tutorialFlags: { ...state.tutorialFlags },
    gems: state.gems,
    larvae: state.larvae,
    larvaTimer: state.larvaTimer,
    chambers: { ...state.chambers },
    wave: state.wave,
    maxWave: state.maxWave,
    autoAdvance: state.autoAdvance,
    ants: state.ants.map((a) => ({
      id: a.id,
      def: a.def,
      x: a.x,
      y: a.y,
      level: a.level,
      prio: a.prio,
      spent: a.spent.toString(),
      branch1: a.branch1,
      branch2: a.branch2,
    })),
    biomeId: state.biomeId,
    nextId: state.nextId,
    speed: state.speed,
    kills: state.kills,
    energy: state.energy,
    settings: { ...state.settings },
  };
  const env: SaveEnvelope = { v: SAVE_VERSION, ts: nowMs, sum: checksum(data, SAVE_VERSION, nowMs), data: data as unknown as Record<string, unknown> };
  return JSON.stringify(env);
}

export function migrateEnvelope(
  env: SaveEnvelope,
  targetVersion = SAVE_VERSION,
  migrations: Record<number, MigrationFn> = DEFAULT_MIGRATIONS,
): Record<string, unknown> {
  let v = env.v;
  let data = { ...env.data };
  while (v < targetVersion) {
    const fn = migrations[v];
    if (!fn) throw new Error(`Migracao ausente para v${v}`);
    data = fn(data);
    v++;
  }
  return data;
}

/** Valida checksum, migra e reconstroi o GameState. Lanca erro se invalido. */
export function deserializeState(
  raw: string,
  migrations: Record<number, MigrationFn> = DEFAULT_MIGRATIONS,
): { state: GameState; lastSavedAt: number } {
  const env = JSON.parse(raw) as SaveEnvelope;
  if (!env || typeof env.v !== 'number' || typeof env.ts !== 'number' || typeof env.sum !== 'string' || !env.data) {
    throw new Error('Envelope de save invalido');
  }
  if (env.sum !== checksum(env.data, env.v, env.ts)) {
    throw new Error('Checksum invalido');
  }
  if (env.v > SAVE_VERSION) {
    throw new Error(`Versao de save futura: ${env.v}`);
  }
  const d = migrateEnvelope(env, SAVE_VERSION, migrations) as unknown as Partial<SerializedState>;
  const base = createInitialState(typeof d.seed === 'number' ? d.seed : 1);
  const antDefMap = Object.fromEntries(ANTS.map((a) => [a.id, a]));
  const ants: AntInst[] = Array.isArray(d.ants)
    ? d.ants
        .filter((a) => a && typeof a.def === 'string' && antDefMap[a.def])
        .map((a) => ({
          id: a.id,
          def: a.def,
          x: a.x,
          y: a.y,
          level: Math.max(1, a.level),
          cd: 0,
          hp: antHp(antDefMap[a.def]!.hp, Math.max(1, a.level)),
          prio: a.prio ?? 'first',
          spent: D(a.spent ?? '0'),
          branch1: a.branch1,
          branch2: a.branch2,
        }))
    : [];

  const state: GameState = {
    ...base,
    biomeId: typeof d.biomeId === 'string' ? d.biomeId : base.biomeId,
    rng: typeof d.rng === 'number' ? d.rng : base.rng,
    tick: typeof d.tick === 'number' ? d.tick : 0,
    food: D(d.food ?? base.food),
    waveFoodEma: D(d.waveFoodEma ?? '0'),
    pheromone: D(d.pheromone ?? '0'),
    pheromoneClaimed: D(d.pheromoneClaimed ?? '0'),
    swarms: typeof d.swarms === 'number' ? d.swarms : 0,
    research: d.research ? { ...d.research } : {},
    lastEvolutions: d.lastEvolutions ? { ...d.lastEvolutions } : {},
    territories: Array.isArray(d.territories) ? [...d.territories] : [],
    territoryStars: d.territoryStars ? { ...d.territoryStars } : {},
    suspendedTerritories: d.suspendedTerritories ? { ...d.suspendedTerritories } : {},
    trophies: Array.isArray(d.trophies) ? [...d.trophies] : [],
    equippedTrophies: Array.isArray(d.equippedTrophies) ? [...d.equippedTrophies] : [],
    hordeRoster: d.hordeRoster ? { ...d.hordeRoster } : {},
    hordePresets: Array.isArray(d.hordePresets) && d.hordePresets.length >= 3 ? d.hordePresets.map((p) => ({ ...p })) : [{}, {}, {}],
    rematchDay: typeof d.rematchDay === 'string' ? d.rematchDay : '',
    rematchCounts: d.rematchCounts ? { ...d.rematchCounts } : {},
    bossFirstKills: Array.isArray(d.bossFirstKills) ? [...d.bossFirstKills] : [],
    ownedQueens: Array.isArray(d.ownedQueens) && d.ownedQueens.length > 0 ? [...d.ownedQueens] : ['formosa'],
    equippedQueen: typeof d.equippedQueen === 'string' ? d.equippedQueen : 'formosa',
    ownedSkins: Array.isArray(d.ownedSkins) ? [...d.ownedSkins] : [],
    equippedSkins: d.equippedSkins ? { ...d.equippedSkins } : {},
    equippedTheme: typeof d.equippedTheme === 'string' ? d.equippedTheme : '',
    equippedProjFx: typeof d.equippedProjFx === 'string' ? d.equippedProjFx : '',
    shopDay: typeof d.shopDay === 'string' ? d.shopDay : '',
    shopRefreshes: typeof d.shopRefreshes === 'number' ? d.shopRefreshes : 0,
    extraPresetOwned: !!d.extraPresetOwned,
    stats: d.stats
      ? {
          playTimeSec: d.stats.playTimeSec ?? 0,
          totalFoodEarned: D(d.stats.totalFoodEarned ?? '0'),
          killsByEnemy: { ...(d.stats.killsByEnemy ?? {}) },
          bossesKilled: d.stats.bossesKilled ?? 0,
          crumbsCollected: d.stats.crumbsCollected ?? 0,
          upgradesDone: d.stats.upgradesDone ?? 0,
          antsPlaced: d.stats.antsPlaced ?? 0,
          antsSold: d.stats.antsSold ?? 0,
          chambersBought: d.stats.chambersBought ?? 0,
          abilitiesCast: d.stats.abilitiesCast ?? 0,
          warWins: d.stats.warWins ?? 0,
          closeCallWins: d.stats.closeCallWins ?? 0,
        }
      : base.stats,
    dailyDay: typeof d.dailyDay === 'string' ? d.dailyDay : '',
    dailyMissions: Array.isArray(d.dailyMissions) ? d.dailyMissions.map((m) => ({ ...m })) : [],
    dailyRerolls: typeof d.dailyRerolls === 'number' ? d.dailyRerolls : 0,
    dailyBonusClaimed: !!d.dailyBonusClaimed,
    unlockedAchievements: Array.isArray(d.unlockedAchievements) ? [...d.unlockedAchievements] : [],
    loginDay: typeof d.loginDay === 'string' ? d.loginDay : '',
    loginStreak: typeof d.loginStreak === 'number' ? d.loginStreak : 0,
    activeEventId: '',
    eventCurrency: d.eventCurrency ? { ...d.eventCurrency } : {},
    eventProgress: d.eventProgress ? { ...d.eventProgress } : {},
    eventLastSeen: d.eventLastSeen ? { ...d.eventLastSeen } : {},
    eventClaimedMilestones: d.eventClaimedMilestones
      ? Object.fromEntries(Object.entries(d.eventClaimedMilestones).map(([k, v]) => [k, [...v]]))
      : {},
    eventShopBought: d.eventShopBought ? Object.fromEntries(Object.entries(d.eventShopBought).map(([k, v]) => [k, [...v]])) : {},
    tutorialActive: !!d.tutorialActive,
    tutorialStep: typeof d.tutorialStep === 'number' ? d.tutorialStep : 0,
    tutorialSkipped: !!d.tutorialSkipped,
    tutorialFlags: d.tutorialFlags ? { ...d.tutorialFlags } : {},
    gems: typeof d.gems === 'number' ? d.gems : 0,
    larvae: typeof d.larvae === 'number' ? d.larvae : base.larvae,
    larvaTimer: typeof d.larvaTimer === 'number' ? d.larvaTimer : 0,
    chambers: { ...base.chambers, ...(d.chambers ?? {}) },
    wave: Math.max(1, d.wave ?? 1),
    maxWave: Math.max(1, d.maxWave ?? d.wave ?? 1),
    autoAdvance: d.autoAdvance ?? true,
    ants,
    nextId: Math.max(1, d.nextId ?? ants.length + 1),
    speed: typeof d.speed === 'number' ? Math.max(0, Math.min(3, d.speed)) : 1,
    kills: typeof d.kills === 'number' ? d.kills : 0,
    energy: typeof d.energy === 'number' ? Math.max(0, Math.min(100, d.energy)) : 0,
    settings: { ...base.settings, ...(d.settings ?? {}) },
  };
  const mods = computeModifiers(state);
  state.larvaeMax = larvaeCap(state, mods);
  state.larvae = Math.min(state.larvae, state.larvaeMax);
  state.queenMaxHp = BALANCE.queenBaseHp * mods.queenHp;
  state.queenHp = state.queenMaxHp;
  return { state, lastSavedAt: env.ts };
}

export function exportSave(state: GameState, nowMs: number): string {
  return compressToBase64(serializeState(state, nowMs));
}

export function importSave(code: string): { state: GameState; lastSavedAt: number } {
  const raw = decompressFromBase64(code.trim());
  if (!raw) throw new Error('Falha ao descomprimir save');
  return deserializeState(raw);
}
