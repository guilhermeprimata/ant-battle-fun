import type { Pt, WorldConfig } from '../core/types';
import { ACHIEVEMENTS } from './achievements';
import { ANTS } from './ants';
import { BIOMES } from './biomes';
import { CHAMBERS } from './chambers';
import { ENEMIES } from './enemies';
import { MISSIONS } from './missions';
import { QUEENS } from './queens';
import { RESEARCH_NODES } from './research';
import { RIVALS } from './rivals';
import { SKINS } from './skins';
import {
  AchievementDefSchema,
  AntDefSchema,
  BiomeSchema,
  ChamberDefSchema,
  EnemyDefSchema,
  MissionDefSchema,
  QueenSchema,
  ResearchNodeSchema,
  RivalSchema,
  SkinSchema,
  type BiomeData,
} from './schemas';

/** Tiles inteiros ocupados por uma trilha (segmentos alinhados aos eixos). */
export function pathTiles(paths: Pt[][]): Set<string> {
  const set = new Set<string>();
  for (const p of paths) {
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1]!;
      const b = p[i]!;
      const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      for (let s = 0; s <= steps; s++) {
        const x = Math.round(a.x + ((b.x - a.x) * s) / steps);
        const y = Math.round(a.y + ((b.y - a.y) * s) / steps);
        set.add(`${x},${y}`);
      }
    }
  }
  return set;
}

/** Tiles construiveis: vizinhos (8-conectados) da trilha que nao sao trilha nem a rainha. */
export function buildableTiles(biome: BiomeData): string[] {
  const path = pathTiles(biome.paths);
  const out = new Set<string>();
  for (const key of path) {
    const [px, py] = key.split(',').map(Number) as [number, number];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const x = px + dx;
        const y = py + dy;
        const k = `${x},${y}`;
        if (x < 0 || y < 0 || x >= biome.size || y >= biome.size) continue;
        if (path.has(k)) continue;
        if (x === biome.queen.x && y === biome.queen.y) continue;
        out.add(k);
      }
  }
  return [...out].sort();
}

export function getBiome(id: string): BiomeData {
  const b = BIOMES.find((x) => x.id === id);
  if (!b) throw new Error(`bioma desconhecido: ${id}`);
  return b;
}

/** Retorna o bioma correspondente a onda n. */
export function biomeForWave(wave: number): BiomeData {
  for (const b of BIOMES) {
    if (wave >= b.waves[0] && wave <= b.waves[1]) return b;
  }
  return BIOMES[BIOMES.length - 1]!;
}

/** Valida todos os dados (zod). Chamado nos testes e no boot em dev. */
export function validateData(): void {
  ANTS.forEach((a) => AntDefSchema.parse(a));
  ENEMIES.forEach((e) => EnemyDefSchema.parse(e));
  CHAMBERS.forEach((c) => ChamberDefSchema.parse(c));
  const rIds = new Set(RESEARCH_NODES.map((n) => n.id));
  RESEARCH_NODES.forEach((n) => {
    ResearchNodeSchema.parse(n);
    if (n.req && !rIds.has(n.req)) throw new Error(`pesquisa req invalida: ${n.req}`);
  });
  RIVALS.forEach((r) => RivalSchema.parse(r));
  QUEENS.forEach((q) => QueenSchema.parse(q));
  SKINS.forEach((s) => SkinSchema.parse(s));
  MISSIONS.forEach((m) => MissionDefSchema.parse(m));
  ACHIEVEMENTS.forEach((a) => AchievementDefSchema.parse(a));
  const ids = new Set(ENEMIES.map((e) => e.id));
  BIOMES.forEach((b) => {
    BiomeSchema.parse(b);
    for (const p of b.wavePool) if (!ids.has(p.id)) throw new Error(`inimigo ${p.id} nao existe`);
    if (!ids.has(b.bossId) || !ids.has(b.escortId)) throw new Error('boss/escort invalido');
    if (b.milestoneBossId && !ids.has(b.milestoneBossId)) throw new Error('milestoneBoss invalido');
  });
}

export function buildWorld(biomeId = 'garden'): WorldConfig {
  const b = getBiome(biomeId);
  const path = [...pathTiles(b.paths)].filter((k) => k !== `${b.queen.x},${b.queen.y}`).sort();
  return {
    biomeId: b.id,
    biomeStartWave: b.waves[0],
    biomeEndWave: b.waves[1],
    mechanic: b.mechanic ?? 'none',
    paths: b.paths,
    buildable: buildableTiles(b),
    pathTiles: path,
    queen: b.queen,
    antDefs: Object.fromEntries(ANTS.map((a) => [a.id, a])),
    enemyDefs: Object.fromEntries(ENEMIES.map((e) => [e.id, e])),
    wavePool: b.wavePool,
    bossId: b.bossId,
    milestoneBossId: b.milestoneBossId,
    escortId: b.escortId,
  };
}
