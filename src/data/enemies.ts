import type { EnemyData } from './schemas';

/** Inimigos do Jardim (GDD 4.5). Chefes usam hp base de um comum; o multiplicador vem do balance. */
export const ENEMIES: EnemyData[] = [
  { id: 'termite_worker', hp: 30, speed: 1.0, armor: 0, acidRes: 0, queenDmg: 1, reward: 2, flying: false, color: 0xe6d3a3 },
  { id: 'termite_soldier', hp: 70, speed: 0.8, armor: 0.3, acidRes: 0, queenDmg: 2, reward: 5, flying: false, color: 0xc9a66b },
  { id: 'ladybug', hp: 40, speed: 1.3, armor: 0, acidRes: 0.2, queenDmg: 1, reward: 4, flying: true, color: 0xd92b2b },
  { id: 'slug', hp: 200, speed: 0.4, armor: 0, acidRes: -0.3, queenDmg: 3, reward: 10, flying: false, traits: ['goo'], color: 0x9b8f4a },
  { id: 'aphid', hp: 15, speed: 1.4, armor: 0, acidRes: 0, queenDmg: 1, reward: 1, flying: false, traits: ['swarm'], color: 0x7ed957 },
  { id: 'termite_king', hp: 30, speed: 0.6, armor: 0.2, acidRes: 0, queenDmg: 1, reward: 2, flying: false, traits: ['boss', 'summons'], color: 0xf0e0a0 },
  { id: 'mantis_king', hp: 30, speed: 0.7, armor: 0.25, acidRes: 0.1, queenDmg: 2.5, reward: 2.5, flying: false, traits: ['boss', 'stomp'], color: 0x4fa83a },
];
