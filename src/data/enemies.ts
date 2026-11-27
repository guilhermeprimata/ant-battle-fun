import type { EnemyData } from './schemas';

/** Inimigos dos Biomas 1-5 (GDD 4.5). */
export const ENEMIES: EnemyData[] = [
  // Bioma 1: Jardim
  { id: 'termite_worker', hp: 30, speed: 1.0, armor: 0, acidRes: 0, queenDmg: 1, reward: 2, flying: false, color: 0xe6d3a3 },
  { id: 'termite_soldier', hp: 70, speed: 0.8, armor: 0.3, acidRes: 0, queenDmg: 2, reward: 5, flying: false, color: 0xc9a66b },
  { id: 'ladybug', hp: 40, speed: 1.3, armor: 0, acidRes: 0.2, queenDmg: 1, reward: 4, flying: true, color: 0xd92b2b },
  { id: 'slug', hp: 200, speed: 0.4, armor: 0, acidRes: -0.3, queenDmg: 3, reward: 10, flying: false, traits: ['goo'], color: 0x9b8f4a },
  { id: 'aphid', hp: 15, speed: 1.4, armor: 0, acidRes: 0, queenDmg: 1, reward: 1, flying: false, traits: ['swarm'], color: 0x7ed957 },
  { id: 'termite_king', hp: 30, speed: 0.6, armor: 0.2, acidRes: 0, queenDmg: 1, reward: 2, flying: false, traits: ['boss', 'summons'], color: 0xf0e0a0 },
  { id: 'mantis_king', hp: 30, speed: 0.7, armor: 0.25, acidRes: 0.1, queenDmg: 2.5, reward: 2.5, flying: false, traits: ['boss', 'stomp'], color: 0x4fa83a },

  // Bioma 2: Floresta
  { id: 'jumping_spider', hp: 60, speed: 1.6, armor: 0.1, acidRes: 0, queenDmg: 2, reward: 6, flying: false, traits: ['jump_blocker'], color: 0x3b2f4a },
  { id: 'centipede', hp: 150, speed: 0.9, armor: 0.15, acidRes: 0, queenDmg: 3, reward: 9, flying: false, traits: ['splits'], color: 0xb85228 },
  { id: 'wasp', hp: 55, speed: 1.8, armor: 0, acidRes: 0, queenDmg: 2, reward: 6, flying: true, color: 0xf2c922 },
  { id: 'rhino_beetle', hp: 400, speed: 0.5, armor: 0.6, acidRes: 0, queenDmg: 4, reward: 18, flying: false, color: 0x2c3e50 },
  { id: 'broodmother', hp: 35, speed: 0.6, armor: 0.2, acidRes: 0.2, queenDmg: 3, reward: 3, flying: false, traits: ['boss', 'summons', 'stomp'], color: 0x1a1423 },

  // Bioma 3: Deserto
  { id: 'scorpion', hp: 180, speed: 0.9, armor: 0.3, acidRes: 0, queenDmg: 3, reward: 12, flying: false, traits: ['stuns_blocker'], color: 0xc26d2d },
  { id: 'antlion', hp: 120, speed: 0.8, armor: 0.1, acidRes: 0, queenDmg: 3, reward: 10, flying: false, traits: ['burrow'], color: 0xd4a373 },
  { id: 'scarab', hp: 250, speed: 0.7, armor: 0.2, acidRes: 0.4, queenDmg: 3, reward: 14, flying: false, traits: ['shield'], color: 0x2a9d8f },
  { id: 'locust', hp: 35, speed: 2.0, armor: 0, acidRes: 0, queenDmg: 1, reward: 3, flying: true, traits: ['swarm'], color: 0xa3b18a },
  { id: 'emperor_scorpion', hp: 40, speed: 0.6, armor: 0.4, acidRes: 0.2, queenDmg: 3.5, reward: 3.5, flying: false, traits: ['boss', 'sting'], color: 0x8c2f1b },

  // Bioma 4: Pantano
  { id: 'mosquito', hp: 25, speed: 2.2, armor: 0, acidRes: 0, queenDmg: 1, reward: 2, flying: true, traits: ['anti_heal'], color: 0x5c5552 },
  { id: 'leech', hp: 160, speed: 0.8, armor: 0, acidRes: 0, queenDmg: 2, reward: 10, flying: false, traits: ['regen'], color: 0x4a1942 },
  { id: 'dragonfly', hp: 90, speed: 2.0, armor: 0.1, acidRes: 0.1, queenDmg: 2, reward: 8, flying: true, traits: ['dodge'], color: 0x00b4d8 },
  { id: 'snail', hp: 300, speed: 0.4, armor: 0.7, acidRes: 0, queenDmg: 4, reward: 16, flying: false, traits: ['shell'], color: 0x8d6e63 },
  { id: 'colossal_toad', hp: 45, speed: 0.5, armor: 0.3, acidRes: 0.3, queenDmg: 4, reward: 4, flying: false, traits: ['boss', 'swallow'], color: 0x3b7a57 },

  // Bioma 5: Cidade
  { id: 'cockroach', hp: 140, speed: 1.5, armor: 0.2, acidRes: 0.2, queenDmg: 3, reward: 10, flying: false, traits: ['revives'], color: 0x6d3b1a },
  { id: 'rival_fire_ant', hp: 110, speed: 1.2, armor: 0.1, acidRes: 0, queenDmg: 3, reward: 9, flying: false, traits: ['fire_immune', 'poison_ant'], color: 0xe63946 },
  { id: 'moth', hp: 70, speed: 1.7, armor: 0, acidRes: 0, queenDmg: 2, reward: 6, flying: true, traits: ['disrupt_weaver'], color: 0xe5d4b3 },
  { id: 'pillbug', hp: 350, speed: 1.0, armor: 0.5, acidRes: 0.5, queenDmg: 4, reward: 18, flying: false, traits: ['roll'], color: 0x5c677d },
  { id: 'robot_vacuum', hp: 60, speed: 0.5, armor: 0.5, acidRes: 0.3, queenDmg: 5, reward: 6, flying: false, traits: ['boss', 'vacuum'], color: 0x343a40 },

  // Bioma 6: Selva (251-300) e Abismo Infinito (301+)
  { id: 'tarantula', hp: 280, speed: 1.3, armor: 0.25, acidRes: 0.1, queenDmg: 4, reward: 16, flying: false, traits: ['jump_blocker', 'poison_ant'], color: 0x3d2219 },
  { id: 'army_wasp', hp: 110, speed: 2.2, armor: 0.1, acidRes: 0.1, queenDmg: 2, reward: 10, flying: true, traits: ['swarm', 'dodge'], color: 0xffba08 },
  { id: 'poison_frog', hp: 320, speed: 0.85, armor: 0.3, acidRes: 0.4, queenDmg: 4, reward: 18, flying: false, traits: ['anti_heal', 'shell'], color: 0x2ec4b6 },
  { id: 'goliath_beetle', hp: 620, speed: 0.5, armor: 0.75, acidRes: 0.2, queenDmg: 5, reward: 26, flying: false, traits: ['shield'], color: 0x264653 },
  { id: 'red_empress', hp: 85, speed: 0.6, armor: 0.45, acidRes: 0.35, queenDmg: 6, reward: 10, flying: false, traits: ['boss', 'summons', 'stomp'], color: 0xc1121f },
];
