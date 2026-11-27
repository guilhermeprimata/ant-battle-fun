import type { AntData } from './schemas';

/** Formigas-torre 1-12 (GDD 4.4). */
export const ANTS: AntData[] = [
  { id: 'soldier', cost: 50, larvae: 1, hp: 50, damage: 10, rate: 1.0, range: 1.2, dmgType: 'physical', targets: 'ground', color: 0xb5301f },
  { id: 'spitter', cost: 80, larvae: 1, hp: 30, damage: 8, rate: 1.2, range: 3.5, dmgType: 'acid', targets: 'both', color: 0x38b04a },
  { id: 'cutter', cost: 100, larvae: 2, hp: 200, damage: 4, rate: 0.8, range: 1.0, dmgType: 'physical', targets: 'ground', blocker: true, blockCount: 3, color: 0x8a5a2b },
  { id: 'bomber', cost: 150, larvae: 2, hp: 40, damage: 20, rate: 0.4, range: 3.0, dmgType: 'fire', targets: 'ground', aoe: 1.2, color: 0xe8741c },
  { id: 'healer', cost: 120, larvae: 1, hp: 40, damage: 0, rate: 1, range: 2.5, dmgType: 'physical', targets: 'both', heal: { perSec: 15, radius: 2.5, queenPerSec: 2 }, color: 0xf2a6c8 },
  { id: 'weaver', cost: 140, larvae: 1, hp: 40, damage: 3, rate: 1.0, range: 3.0, dmgType: 'physical', targets: 'both', slow: { factor: 0.65, dur: 2 }, color: 0x9b5de5 },
  { id: 'bullet', cost: 250, larvae: 2, hp: 60, damage: 60, rate: 0.33, range: 2.5, dmgType: 'physical', targets: 'both', stun: 0.5, color: 0x2b2d42 },
  { id: 'army', cost: 300, larvae: 3, hp: 60, damage: 0, rate: 1, range: 3.0, dmgType: 'physical', targets: 'ground', summon: { count: 3, hp: 30, damage: 5, interval: 6 }, color: 0x7a1c1c },
  { id: 'honeypot', cost: 220, larvae: 2, hp: 90, damage: 4, rate: 0.8, range: 2.5, dmgType: 'acid', targets: 'both', color: 0xf4a261 },
  { id: 'jumper', cost: 280, larvae: 2, hp: 55, damage: 35, rate: 0.9, range: 4.5, dmgType: 'physical', targets: 'both', color: 0x06d6a0 },
  { id: 'fireant', cost: 320, larvae: 2, hp: 70, damage: 28, rate: 1.0, range: 2.8, dmgType: 'fire', targets: 'ground', aoe: 1.0, color: 0xef233c },
  { id: 'bighead', cost: 360, larvae: 3, hp: 420, damage: 18, rate: 0.6, range: 1.1, dmgType: 'physical', targets: 'ground', blocker: true, blockCount: 5, stun: 0.4, color: 0x6f1d1b },
];
