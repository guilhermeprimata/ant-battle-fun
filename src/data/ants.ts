import type { AntData } from './schemas';

/** Formigas-torre 1-5 (GDD 4.4). Ramos de evolucao entram na F08. */
export const ANTS: AntData[] = [
  { id: 'soldier', cost: 50, larvae: 1, hp: 50, damage: 10, rate: 1.0, range: 1.2, dmgType: 'physical', targets: 'ground', color: 0xb5301f },
  { id: 'spitter', cost: 80, larvae: 1, hp: 30, damage: 8, rate: 1.2, range: 3.5, dmgType: 'acid', targets: 'both', color: 0x38b04a },
  { id: 'cutter', cost: 100, larvae: 2, hp: 200, damage: 4, rate: 0.8, range: 1.0, dmgType: 'physical', targets: 'ground', blocker: true, blockCount: 3, color: 0x8a5a2b },
  { id: 'bomber', cost: 150, larvae: 2, hp: 40, damage: 20, rate: 0.4, range: 3.0, dmgType: 'fire', targets: 'ground', aoe: 1.2, color: 0xe8741c },
  { id: 'healer', cost: 120, larvae: 1, hp: 40, damage: 0, rate: 1, range: 2.5, dmgType: 'physical', targets: 'both', heal: { perSec: 15, radius: 2.5, queenPerSec: 2 }, color: 0xf2a6c8 },
];
