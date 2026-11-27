import type { WorldConfig } from '../../src/core/types';

/** Mundo minimo para testes do core. */
export function testWorld(): WorldConfig {
  return {
    paths: [
      [
        { x: 0, y: 5 },
        { x: 10, y: 5 },
      ],
      [
        { x: 0, y: 8 },
        { x: 10, y: 8 },
      ],
      [
        { x: 0, y: 2 },
        { x: 10, y: 2 },
      ],
    ],
    buildable: ['4,4', '5,4', '6,4', '4,6', '5,6', '6,6', '3,4'],
    pathTiles: ['3,5', '4,5', '5,5', '6,5'],
    queen: { x: 10, y: 5 },
    antDefs: {
      soldier: { id: 'soldier', cost: 50, larvae: 1, hp: 50, damage: 10, rate: 1, range: 2, dmgType: 'physical', targets: 'ground' },
      spitter: { id: 'spitter', cost: 80, larvae: 1, hp: 30, damage: 8, rate: 1.2, range: 4, dmgType: 'acid', targets: 'both', slow: { factor: 0.5, dur: 1 } },
      cutter: { id: 'cutter', cost: 100, larvae: 2, hp: 200, damage: 4, rate: 0.8, range: 1, dmgType: 'physical', targets: 'ground', blocker: true, blockCount: 3 },
      bomber: { id: 'bomber', cost: 150, larvae: 2, hp: 40, damage: 20, rate: 0.4, range: 3, dmgType: 'fire', targets: 'ground', aoe: 1.5 },
      healer: { id: 'healer', cost: 120, larvae: 1, hp: 40, damage: 0, rate: 1, range: 2.5, dmgType: 'physical', targets: 'both', heal: { perSec: 15, radius: 2.5, queenPerSec: 2 } },
    },
    enemyDefs: {
      worker: { id: 'worker', hp: 30, speed: 1, armor: 0, acidRes: 0, queenDmg: 1, reward: 2, flying: false },
      armored: { id: 'armored', hp: 70, speed: 0.8, armor: 0.3, acidRes: 0, queenDmg: 2, reward: 5, flying: false },
      ladybug: { id: 'ladybug', hp: 40, speed: 1.3, armor: 0, acidRes: 0.2, queenDmg: 1, reward: 4, flying: true },
      slug: { id: 'slug', hp: 200, speed: 0.4, armor: 0, acidRes: -0.3, queenDmg: 3, reward: 10, flying: false, traits: ['goo'] },
      boss: { id: 'boss', hp: 30, speed: 0.6, armor: 0.2, acidRes: 0, queenDmg: 10, reward: 2, flying: false, traits: ['boss', 'summons'] },
      mantis: { id: 'mantis', hp: 30, speed: 0.7, armor: 0.25, acidRes: 0.1, queenDmg: 25, reward: 2.5, flying: false, traits: ['boss', 'stomp'] },
    },
    wavePool: [
      { id: 'worker', weight: 5, fromWave: 1 },
      { id: 'armored', weight: 2, fromWave: 3 },
      { id: 'ladybug', weight: 2, fromWave: 5 },
    ],
    bossId: 'boss',
    milestoneBossId: 'mantis',
    escortId: 'worker',
  };
}
