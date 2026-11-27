import { z } from 'zod';

export const AntDefSchema = z.object({
  id: z.string().min(1),
  cost: z.number().positive(),
  larvae: z.number().int().positive(),
  hp: z.number().positive(),
  damage: z.number().min(0),
  rate: z.number().positive(),
  range: z.number().positive(),
  dmgType: z.enum(['physical', 'acid', 'fire', 'poison']),
  targets: z.enum(['ground', 'air', 'both']),
  blocker: z.boolean().optional(),
  blockCount: z.number().int().positive().optional(),
  slow: z.object({ factor: z.number().min(0).max(1), dur: z.number().positive() }).optional(),
  stun: z.number().positive().optional(),
  aoe: z.number().positive().optional(),
  heal: z.object({ perSec: z.number(), radius: z.number(), queenPerSec: z.number() }).optional(),
  summon: z.object({ count: z.number().int().positive(), hp: z.number().positive(), damage: z.number().positive(), interval: z.number().positive() }).optional(),
  color: z.number().int(),
});

export const EnemyDefSchema = z.object({
  id: z.string().min(1),
  hp: z.number().positive(),
  speed: z.number().positive(),
  armor: z.number().min(0).max(0.95),
  acidRes: z.number().min(-1).max(0.95),
  queenDmg: z.number().positive(),
  reward: z.number().positive(),
  flying: z.boolean(),
  traits: z.array(z.string()).optional(),
  color: z.number().int(),
});

const Pt = z.object({ x: z.number(), y: z.number() });

export const BiomeSchema = z.object({
  id: z.string(),
  size: z.number().int().positive(),
  waves: z.tuple([z.number().int(), z.number().int()]),
  mechanic: z.enum(['none', 'fog', 'heat', 'puddles', 'stomp', 'rain', 'abyss']).optional(),
  palette: z.object({
    tileA: z.number().int(),
    tileB: z.number().int(),
    path: z.number().int(),
    build: z.number().int(),
    deco: z.number().int(),
    bg: z.number().int(),
  }),
  paths: z.array(z.array(Pt).min(2)).min(1).max(3),
  queen: Pt,
  wavePool: z.array(z.object({ id: z.string(), weight: z.number().positive(), fromWave: z.number().int().positive() })).min(1),
  bossId: z.string(),
  milestoneBossId: z.string().optional(),
  escortId: z.string(),
});

export const ChamberDefSchema = z.object({
  id: z.enum(['workers', 'fungus', 'nursery', 'pantry', 'barracks', 'throne']),
  baseCost: z.number().positive(),
  growth: z.number().gt(1),
  maxLevel: z.number().int().positive().optional(),
});

export const ResearchNodeSchema = z.object({
  id: z.string().min(1),
  branch: z.enum(['military', 'economy', 'colony', 'war']),
  col: z.number().int().min(0),
  row: z.number().int().min(0),
  req: z.string().optional(),
  baseCost: z.number().positive(),
  /** 0 = nivel infinito */
  maxLevel: z.number().int().min(0),
  perLevel: z.number(),
});

export const RivalSchema = z.object({
  id: z.string().min(1),
  biomeId: z.string().min(1),
  index: z.number().int().min(1).max(5),
  unlockWave: z.number().int().positive(),
  power: z.number().positive(),
  hallHp: z.number().positive(),
  portraitColor: z.number().int(),
  defenses: z.array(
    z.object({
      lane: z.number().int().min(0).max(2),
      x: z.number().min(2).max(9.5),
      def: z.string().min(1),
      level: z.number().int().positive(),
    }),
  ),
  trophy: z.object({
    id: z.string().min(1),
    stat: z.enum(['phys', 'acid', 'fire', 'food', 'hp', 'rate']),
    bonus: z.number().positive(),
  }),
});

export const QueenSchema = z.object({
  id: z.string().min(1),
  rarity: z.enum(['common', 'rare', 'epic', 'legendary']),
  color: z.number().int(),
  crownColor: z.number().int(),
  shopPrice: z.number().int().positive().optional(),
  unlockWave: z.number().int().positive().optional(),
  eventId: z.string().optional(),
  aura: z.enum(['food10', 'acid15', 'antHp20', 'slow10', 'desertImmune', 'mini1', 'offline25', 'nightDmg', 'questGems', 'crit10', 'killFood20', 'war25']),
});

export const SkinSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['ant', 'queen', 'theme', 'proj']),
  target: z.string().min(1),
  rarity: z.enum(['common', 'rare', 'epic']),
  price: z.number().int().positive(),
  color: z.number().int(),
  accessory: z.string(),
  eventId: z.string().optional(),
});

export const MissionDefSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['kills', 'bosses', 'waves', 'upgrades', 'crumbs', 'chambers', 'abilities', 'warWins', 'antsPlaced']),
  target: z.number().int().positive(),
  reward: z.number().int().min(10).max(20),
});

export const AchievementDefSchema = z.object({
  id: z.string().min(1),
  category: z.enum(['combat', 'economy', 'colony', 'war', 'collection', 'secret']),
  metric: z.string().min(1),
  target: z.number().positive(),
  reward: z.number().int().min(10).max(100),
});

export type AntData = z.infer<typeof AntDefSchema>;
export type EnemyData = z.infer<typeof EnemyDefSchema>;
export type BiomeData = z.infer<typeof BiomeSchema>;
export type ChamberData = z.infer<typeof ChamberDefSchema>;
export type ResearchNodeData = z.infer<typeof ResearchNodeSchema>;
export type RivalData = z.infer<typeof RivalSchema>;
export type QueenData = z.infer<typeof QueenSchema>;
export type SkinData = z.infer<typeof SkinSchema>;
export type MissionData = z.infer<typeof MissionDefSchema>;
export type AchievementData = z.infer<typeof AchievementDefSchema>;
