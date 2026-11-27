import { BALANCE } from '../../data/balance';
import { D } from '../math/decimal';
import type { GameState } from '../types';

export function createInitialState(seed = 1): GameState {
  return {
    seed,
    rng: seed >>> 0,
    tick: 0,
    food: D(BALANCE.startFood),
    waveFoodEma: D(0),
    pheromone: D(0),
    pheromoneClaimed: D(0),
    swarms: 0,
    research: {},
    lastEvolutions: {},
    territories: [],
    territoryStars: {},
    trophies: [],
    equippedTrophies: [],
    hordeRoster: {},
    hordePresets: [{}, {}, {}],
    rematchDay: '',
    rematchCounts: {},
    bossFirstKills: [],
    ownedQueens: ['formosa'],
    equippedQueen: 'formosa',
    ownedSkins: [],
    equippedSkins: {},
    equippedTheme: '',
    equippedProjFx: '',
    shopDay: '',
    shopRefreshes: 0,
    extraPresetOwned: false,
    stats: {
      killsByEnemy: {},
      totalFoodEarned: D(BALANCE.startFood),
      playTimeSec: 0,
      crumbsCollected: 0,
      abilitiesCast: 0,
      warWins: 0,
      chambersBought: 0,
      upgradesDone: 0,
      bossesKilled: 0,
      antsPlaced: 0,
      antsSold: 0,
      closeCallWins: 0,
    },
    dailyDay: '',
    dailyMissions: [],
    dailyRerolls: 0,
    dailyBonusClaimed: false,
    unlockedAchievements: [],
    loginDay: '',
    loginStreak: 0,
    gems: 0,
    larvae: BALANCE.startLarvae,
    larvaeMax: BALANCE.startLarvae,
    larvaTimer: 0,
    chambers: { workers: 0, fungus: 0, nursery: 0, pantry: 0, barracks: 0, throne: 0 },
    queenHp: BALANCE.queenBaseHp,
    queenMaxHp: BALANCE.queenBaseHp,
    wave: 1,
    maxWave: 1,
    waveActive: false,
    waveTime: 0,
    spawnQueue: [],
    waveGap: 1,
    farm: false,
    farmTimer: 0,
    autoAdvance: true,
    enemies: [],
    ants: [],
    minions: [],
    gooZones: [],
    crumbs: [],
    biomeId: 'garden',
    frenzyT: 0,
    stompCd: 12,
    nextId: 1,
    speed: 1,
    kills: 0,
    energy: 0,
    settings: {
      locale: 'pt-BR',
      musicVol: 0.6,
      sfxVol: 0.7,
      notation: 'suffix',
      reduceMotion: false,
      uiScale: 100,
      colorblind: false,
    },
  };
}

/** Hash FNV do estado relevante, para testes de determinismo. */
export function stateHash(s: GameState): string {
  const parts: string[] = [
    String(s.tick),
    String(s.rng),
    s.food.toString(),
    String(s.larvae),
    s.queenHp.toFixed(6),
    String(s.wave),
    String(s.kills),
    ...s.enemies.map((e) => `${e.id}:${e.def}:${e.hp.toString()}:${e.d.toFixed(5)}`),
    ...s.ants.map((a) => `${a.id}:${a.def}:${a.level}:${a.cd.toFixed(5)}`),
  ];
  let h = 0x811c9dc5;
  const str = parts.join('|');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}
