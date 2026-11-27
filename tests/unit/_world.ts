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
    queen: { x: 10, y: 5 },
    antDefs: {
      soldier: { id: 'soldier', cost: 50, larvae: 1, hp: 50, damage: 10, rate: 1, range: 2, dmgType: 'physical', targets: 'ground' },
      spitter: { id: 'spitter', cost: 80, larvae: 1, hp: 30, damage: 8, rate: 1.2, range: 4, dmgType: 'acid', targets: 'both', slow: { factor: 0.5, dur: 1 } },
    },
    enemyDefs: {
      worker: { id: 'worker', hp: 30, speed: 1, armor: 0, acidRes: 0, queenDmg: 1, reward: 2, flying: false },
      armored: { id: 'armored', hp: 70, speed: 0.8, armor: 0.3, acidRes: 0, queenDmg: 2, reward: 5, flying: false },
      ladybug: { id: 'ladybug', hp: 40, speed: 1.3, armor: 0, acidRes: 0.2, queenDmg: 1, reward: 4, flying: true },
      boss: { id: 'boss', hp: 30, speed: 0.6, armor: 0.2, acidRes: 0, queenDmg: 10, reward: 2, flying: false },
    },
    wavePool: [
      { id: 'worker', weight: 5, fromWave: 1 },
      { id: 'armored', weight: 2, fromWave: 3 },
      { id: 'ladybug', weight: 2, fromWave: 5 },
    ],
    bossId: 'boss',
    escortId: 'worker',
  };
}
