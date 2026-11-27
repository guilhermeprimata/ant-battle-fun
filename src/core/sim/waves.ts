import { BALANCE } from '../../data/balance';
import { Rng } from '../math/rng';
import type { SpawnEntry, WorldConfig } from '../types';

/** Gera a lista de spawns de uma onda (GDD 4.2). Determinístico dado o rng. */
export function generateWave(cfg: WorldConfig, wave: number, count: number, rng: Rng): SpawnEntry[] {
  const pool = cfg.wavePool.filter((p) => p.fromWave <= wave);
  const total = pool.reduce((a, p) => a + p.weight, 0);
  const list: SpawnEntry[] = [];
  const isBoss = wave % BALANCE.bossEvery === 0;
  // ondas tematicas a cada 5: enxame rapido do ultimo tipo do pool
  const themed = wave % 5 === 0 && !isBoss;
  const fastest = pool.reduce<string | null>(
    (best, p) => (best === null || (cfg.enemyDefs[p.id]?.speed ?? 0) > (cfg.enemyDefs[best]?.speed ?? 0) ? p.id : best),
    null,
  );
  const n = themed ? Math.floor(count * 1.5) : count;
  const gap = themed ? BALANCE.spawnGapSec * 0.5 : BALANCE.spawnGapSec;
  for (let i = 0; i < n; i++) {
    let id: string;
    if (themed && fastest) {
      id = fastest;
    } else {
      let r = rng.next() * total;
      id = pool[0]?.id ?? cfg.escortId;
      for (const p of pool) {
        r -= p.weight;
        if (r <= 0) {
          id = p.id;
          break;
        }
      }
    }
    const swarm = cfg.enemyDefs[id]?.traits?.includes('swarm') ?? false;
    const copies = swarm ? 3 : 1;
    for (let c = 0; c < copies; c++) list.push({ def: id, delay: i * gap + c * 0.15, boss: false });
  }
  if (isBoss) {
    const milestone = wave % 50 === 0 && cfg.milestoneBossId;
    list.push({ def: milestone ? cfg.milestoneBossId! : cfg.bossId, delay: n * gap * 0.5, boss: true });
  }
  return list.sort((a, b) => a.delay - b.delay);
}
