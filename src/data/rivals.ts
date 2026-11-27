import type { RivalData } from './schemas';

const BIOME_IDS = ['garden', 'forest', 'desert', 'swamp', 'city', 'jungle'] as const;
const STATS = ['phys', 'acid', 'fire', 'food', 'hp', 'rate'] as const;
const COLORS = [0xd64545, 0x3b8c52, 0xd48b28, 0x7b4bb3, 0x3b6ea5];
const DEF_POOL = ['soldier', 'spitter', 'cutter', 'bomber', 'weaver', 'bullet', 'fireant', 'bighead'];

/** 30 formigueiros rivais (5 por bioma 1-6, GDD 5.1). */
export const RIVALS: RivalData[] = BIOME_IDS.flatMap((biomeId, bIdx) =>
  [1, 2, 3, 4, 5].map((k) => {
    const idx = bIdx * 5 + k;
    const unlockWave = bIdx * 50 + k * 10;
    const scale = 1.24 ** (idx - 1);
    const hallHp = Math.round(280 * scale);
    const defCount = Math.min(7, 2 + Math.floor(idx / 4));
    const defenses = Array.from({ length: defCount }, (_, i) => ({
      lane: i % 3,
      x: 4.5 + ((i * 1.3) % 4.5),
      def: DEF_POOL[(idx + i) % DEF_POOL.length]!,
      level: Math.max(1, Math.floor(idx * 1.4)),
    }));
    const stat = STATS[(idx - 1) % STATS.length]!;
    return {
      id: `rival_${biomeId}_${k}`,
      biomeId,
      index: k,
      unlockWave,
      power: Math.round(100 * scale),
      hallHp,
      portraitColor: COLORS[(bIdx + k) % COLORS.length]!,
      defenses,
      trophy: {
        id: `trophy_${biomeId}_${k}`,
        stat,
        bonus: Number((0.05 + bIdx * 0.02 + (k - 1) * 0.01).toFixed(2)),
      },
    };
  }),
);

export const RIVAL_MAP: Record<string, RivalData> = Object.fromEntries(RIVALS.map((r) => [r.id, r]));
export const TROPHY_MAP = Object.fromEntries(RIVALS.map((r) => [r.trophy.id, r.trophy]));
