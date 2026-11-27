import type { Decimal } from './math/decimal';

export interface Pt {
  x: number;
  y: number;
}

export type DmgType = 'physical' | 'acid' | 'fire' | 'poison';
export type TargetMode = 'ground' | 'air' | 'both';
export type Priority = 'first' | 'strongest' | 'weakest' | 'air';
export type ChamberId = 'workers' | 'fungus' | 'nursery' | 'pantry' | 'barracks' | 'throne';

export interface GameSettings {
  locale: 'pt-BR' | 'en-US' | 'es-ES' | 'zh-CN' | 'ru-RU';
  musicVol: number;
  sfxVol: number;
  notation: 'suffix' | 'scientific';
  reduceMotion: boolean;
  uiScale: number;
  colorblind: boolean;
  quality?: 'low' | 'med' | 'high';
}

export interface AntDef {
  id: string;
  cost: number;
  larvae: number;
  hp: number;
  damage: number;
  /** ataques por segundo */
  rate: number;
  /** alcance em tiles */
  range: number;
  dmgType: DmgType;
  targets: TargetMode;
  /** se verdadeiro a formiga fica na trilha e bloqueia */
  blocker?: boolean;
  blockCount?: number;
  slow?: { factor: number; dur: number };
  stun?: number;
  aoe?: number;
  heal?: { perSec: number; radius: number; queenPerSec: number };
  summon?: { count: number; hp: number; damage: number; interval: number };
}

export interface EnemyDef {
  id: string;
  hp: number;
  /** tiles por segundo */
  speed: number;
  armor: number;
  acidRes: number;
  queenDmg: number;
  reward: number;
  flying: boolean;
  /** tracos especiais (ex.: 'swarm', 'splits', 'revives') tratados por sistemas dedicados */
  traits?: string[];
}

export interface WavePoolEntry {
  id: string;
  weight: number;
  fromWave: number;
}

export interface WorldConfig {
  biomeId?: string;
  biomeStartWave?: number;
  biomeEndWave?: number;
  mechanic?: 'none' | 'fog' | 'heat' | 'puddles' | 'stomp' | 'rain' | 'abyss';
  /** trilhas (waypoints em coordenadas de tile) */
  paths: Pt[][];
  /** tiles construiveis "x,y" */
  buildable: string[];
  /** tiles de trilha onde bloqueadoras podem ser colocadas */
  pathTiles: string[];
  /** tile da rainha */
  queen: Pt;
  antDefs: Record<string, AntDef>;
  enemyDefs: Record<string, EnemyDef>;
  wavePool: WavePoolEntry[];
  bossId: string;
  /** chefe-marco (ondas multiplas de 50) */
  milestoneBossId?: string;
  escortId: string;
}

export interface Enemy {
  id: number;
  def: string;
  lane: number;
  hp: Decimal;
  maxHp: Decimal;
  reward: Decimal;
  boss: boolean;
  /** distancia percorrida na trilha (tiles) */
  d: number;
  x: number;
  y: number;
  slowF: number;
  slowT: number;
  stunT: number;
  dotDps: Decimal | null;
  dotT: number;
  /** id da formiga bloqueando, ou 0 */
  blockedBy: number;
  /** temporizador de habilidade (chefes) */
  abilityT?: number;
  /** escudo absorvivel antes do HP (ex.: escaravelho) */
  shield?: number;
  /** tempo restante escavado / inalvejavel */
  burrowT?: number;
  /** ciclo de escavacao */
  burrowCycle?: number;
  /** armadura de concha ativa (caramujo) */
  shellT?: number;
  /** ja reviveu (barata) */
  revived?: boolean;
  /** acertos sofridos (tatu-bola) */
  hitsTaken?: number;
  /** fase do robo aspirador (0, 1, 2) */
  vacuumPhase?: number;
  /** reducao de armadura acumulada (atiradora corrosiva) */
  armorShred?: number;
}

export interface AntInst {
  id: number;
  def: string;
  x: number;
  y: number;
  level: number;
  cd: number;
  hp: number;
  prio: Priority;
  spent: Decimal;
  /** atordoamento (segundos) */
  stunT?: number;
  /** ramo de evolucao Nv25 e Nv50 */
  branch1?: 'A' | 'B';
  branch2?: '1' | '2';
  /** tempo restante engolida por Sapo-Boi */
  swallowedT?: number;
  swallowBossId?: number;
  /** veneno em formiga */
  poisonT?: number;
}

export interface Minion {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  ttl: number;
  cd: number;
  explode?: boolean;
  armor?: number;
}

export interface SpawnEntry {
  def: string;
  delay: number;
  boss: boolean;
}

export interface GooZone {
  x: number;
  y: number;
  t: number;
}

export interface Crumb {
  id: number;
  x: number;
  y: number;
  value: Decimal;
  ttl: number;
}

export interface DailyMissionSlot {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface GameStats {
  killsByEnemy: Record<string, number>;
  totalFoodEarned: Decimal;
  playTimeSec: number;
  crumbsCollected: number;
  abilitiesCast: number;
  warWins: number;
  chambersBought: number;
  upgradesDone: number;
  bossesKilled: number;
  antsPlaced: number;
  antsSold: number;
  closeCallWins: number;
}

export interface GameState {
  seed: number;
  rng: number;
  tick: number;
  food: Decimal;
  waveFoodEma: Decimal;
  pheromone: Decimal;
  pheromoneClaimed: Decimal;
  swarms: number;
  research: Record<string, number>;
  lastEvolutions: Record<string, { b1?: 'A' | 'B'; b2?: '1' | '2' }>;
  territories: string[];
  territoryStars: Record<string, number>;
  trophies: string[];
  equippedTrophies: string[];
  hordeRoster: Record<string, number>;
  hordePresets: Record<string, number>[];
  rematchDay: string;
  rematchCounts: Record<string, number>;
  bossFirstKills: number[];
  ownedQueens: string[];
  equippedQueen: string;
  ownedSkins: string[];
  equippedSkins: Record<string, string>;
  equippedTheme: string;
  equippedProjFx: string;
  shopDay: string;
  shopRefreshes: number;
  extraPresetOwned: boolean;
  stats: GameStats;
  dailyDay: string;
  dailyMissions: DailyMissionSlot[];
  dailyRerolls: number;
  dailyBonusClaimed: boolean;
  unlockedAchievements: string[];
  loginDay: string;
  loginStreak: number;
  activeEventId: string;
  eventCurrency: Record<string, number>;
  eventProgress: Record<string, number>;
  eventLastSeen: Record<string, string>;
  eventClaimedMilestones: Record<string, number[]>;
  eventShopBought: Record<string, string[]>;
  tutorialActive: boolean;
  tutorialStep: number;
  tutorialSkipped: boolean;
  tutorialFlags: Record<string, boolean>;
  gems: number;
  larvae: number;
  larvaeMax: number;
  larvaTimer: number;
  chambers: Record<ChamberId, number>;
  queenHp: number;
  queenMaxHp: number;
  wave: number;
  maxWave: number;
  waveActive: boolean;
  /** segundos desde o inicio da onda atual */
  waveTime: number;
  spawnQueue: SpawnEntry[];
  waveGap: number;
  farm: boolean;
  farmTimer: number;
  autoAdvance: boolean;
  enemies: Enemy[];
  ants: AntInst[];
  minions: Minion[];
  gooZones: GooZone[];
  crumbs: Crumb[];
  biomeId: string;
  abyssMutators: string[];
  counterAttackRivalId: string;
  suspendedTerritories: Record<string, number>;
  frenzyT: number;
  stompWarn?: { x: number; y: number; t: number };
  stompCd: number;
  nextId: number;
  speed: number;
  kills: number;
  /** energia da Rainha (0-100) */
  energy: number;
  settings: GameSettings;
}

export type SimEvent =
  | { t: 'waveStarted'; wave: number }
  | { t: 'waveCleared'; wave: number }
  | { t: 'enemyKilled'; id: number; def: string; boss: boolean; reward: Decimal; x: number; y: number }
  | { t: 'enemyHit'; id: number; damage: Decimal; x: number; y: number }
  | { t: 'attack'; ant: number; target: number; damage: Decimal; fromX: number; fromY: number; toX: number; toY: number; aoe?: number }
  | { t: 'heal'; ant: number; x: number; y: number; radius: number }
  | { t: 'queenDamaged'; amount: number; hp: number }
  | { t: 'queenDefeated'; fellTo: number }
  | { t: 'antPlaced'; id: number }
  | { t: 'antUpgraded'; id: number; level: number }
  | { t: 'antSold'; id: number }
  | { t: 'antDied'; id: number }
  | { t: 'bossSpawned'; def: string }
  | { t: 'ability'; kind: 'acidRain' | 'frenzy' | 'colonyCall'; x: number; y: number; radius: number }
  | { t: 'biomeChanged'; biomeId: string }
  | { t: 'stompImpact'; x: number; y: number; radius: number }
  | { t: 'crumbDropped'; id: number; x: number; y: number; value: Decimal }
  | { t: 'crumbCollected'; id: number; value: Decimal }
  | { t: 'chamberUpgraded'; id: ChamberId; level: number }
  | { t: 'swarmed'; gained: Decimal; swarms: number }
  | { t: 'researchBought'; id: string; level: number }
  | { t: 'warWon'; rivalId: string; stars: number; firstWin: boolean; gems: number }
  | { t: 'queenUnlocked'; id: string }
  | { t: 'skinBought'; id: string }
  | { t: 'achievementUnlocked'; id: string; gems: number };
