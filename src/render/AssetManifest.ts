import type Phaser from 'phaser';
import { ANTS } from '../data/ants';

/** Mapa de sprites ilustrados (WebP transparentes) para os 16 inimigos base e variantes de bioma. */
export const ENEMY_BASE_SPRITES = [
  'termite_worker',
  'termite_soldier',
  'ladybug',
  'slug',
  'aphid',
  'termite_king',
  'mantis_king',
  'jumping_spider',
  'wasp',
  'rhino_beetle',
  'scorpion',
  'scarab',
  'mosquito',
  'colossal_toad',
  'robot_vacuum',
  'red_empress',
] as const;

/** Mapeamento de todos os 32 inimigos para sprite ilustrado + tint opcional para variantes de bioma. */
export const ENEMY_SPRITE_MAP: Record<string, { key: string; tint?: number; scale?: number }> = {
  termite_worker: { key: 'img:enemy:termite_worker' },
  termite_soldier: { key: 'img:enemy:termite_soldier' },
  ladybug: { key: 'img:enemy:ladybug' },
  slug: { key: 'img:enemy:slug' },
  aphid: { key: 'img:enemy:aphid' },
  termite_king: { key: 'img:enemy:termite_king', scale: 1.05 },
  mantis_king: { key: 'img:enemy:mantis_king', scale: 1.08 },
  jumping_spider: { key: 'img:enemy:jumping_spider' },
  centipede: { key: 'img:enemy:termite_soldier', tint: 0xd96b43 },
  wasp: { key: 'img:enemy:wasp' },
  rhino_beetle: { key: 'img:enemy:rhino_beetle' },
  broodmother: { key: 'img:enemy:jumping_spider', tint: 0xb68cff, scale: 1.45 },
  scorpion: { key: 'img:enemy:scorpion' },
  antlion: { key: 'img:enemy:termite_soldier', tint: 0xecd19a },
  scarab: { key: 'img:enemy:scarab' },
  locust: { key: 'img:enemy:wasp', tint: 0xa9e34b },
  emperor_scorpion: { key: 'img:enemy:scorpion', tint: 0xff6b57, scale: 1.45 },
  mosquito: { key: 'img:enemy:mosquito' },
  leech: { key: 'img:enemy:slug', tint: 0x9b5de5 },
  dragonfly: { key: 'img:enemy:wasp', tint: 0x66e3ff },
  snail: { key: 'img:enemy:slug', tint: 0xd4a373 },
  colossal_toad: { key: 'img:enemy:colossal_toad', scale: 1.08 },
  cockroach: { key: 'img:enemy:termite_soldier', tint: 0xa6633c },
  rival_fire_ant: { key: 'img:ant:fireant', tint: 0xff758f },
  moth: { key: 'img:enemy:ladybug', tint: 0xfff0cc },
  pillbug: { key: 'img:enemy:rhino_beetle', tint: 0xaab4c8 },
  robot_vacuum: { key: 'img:enemy:robot_vacuum', scale: 1.08 },
  tarantula: { key: 'img:enemy:jumping_spider', tint: 0xc27b52, scale: 1.15 },
  army_wasp: { key: 'img:enemy:wasp', tint: 0xffd23f },
  poison_frog: { key: 'img:enemy:colossal_toad', tint: 0x52f2e0, scale: 0.72 },
  goliath_beetle: { key: 'img:enemy:rhino_beetle', tint: 0x56cfe1, scale: 1.15 },
  red_empress: { key: 'img:enemy:red_empress', scale: 1.1 },
};

/** Tints suaves sobre os tiles isometricos CC0 do Kenney por bioma. */
export const BIOME_TILE_TINTS: Record<string, { grass: number; grassAlt: number; path: number; build: number }> = {
  garden: { grass: 0xffffff, grassAlt: 0xf4ffe8, path: 0xf5e2c4, build: 0xfff8dc },
  forest: { grass: 0x7ec482, grassAlt: 0x6ab372, path: 0xb8966e, build: 0xd5dfb5 },
  desert: { grass: 0xf4cf87, grassAlt: 0xe8be72, path: 0xd9a05b, build: 0xfff1c9 },
  swamp: { grass: 0x8ea885, grassAlt: 0x7b967a, path: 0x857f6a, build: 0xc2d4b0 },
  city: { grass: 0xaeb6bf, grassAlt: 0x99a3ad, path: 0x7d8590, build: 0xdce3eb },
  jungle: { grass: 0x76e08b, grassAlt: 0x5cc976, path: 0xc7995e, build: 0xdcf7b2 },
  abyss: { grass: 0x9a78cf, grassAlt: 0x8260b8, path: 0x6b5699, build: 0xcfb8ff },
};

export const PROP_SPRITES = ['bush', 'mushroom', 'flower', 'rock', 'stump'] as const;

/** Registra o preload de todos os assets reais (Kenney CC0 + sprites WebP) no Phaser. */
export function queueRealAssets(scene: Phaser.Scene): void {
  const load = scene.load;
  // Tiles isometricos Kenney.nl (CC0)
  load.image('img:tile:grass', './assets/tiles/kenney_grass.webp');
  load.image('img:tile:grass_alt', './assets/tiles/kenney_grass_alt.webp');
  load.image('img:tile:path', './assets/tiles/kenney_dirt.webp');
  load.image('img:tile:build', './assets/tiles/kenney_build.webp');

  // Formigas, Rainha, Operaria, Minion e Formigueiro
  for (const a of ANTS) {
    load.image(`img:ant:${a.id}`, `./assets/sprites/ant_${a.id}.webp`);
  }
  load.image('img:queen', './assets/sprites/queen.webp');
  load.image('img:worker_ant', './assets/sprites/worker_ant.webp');
  load.image('img:minion', './assets/sprites/minion.webp');
  load.image('img:mound', './assets/sprites/mound.webp');
  load.image('img:crumb', './assets/icons/crumb.webp');

  // Inimigos e Chefes
  for (const id of ENEMY_BASE_SPRITES) {
    load.image(`img:enemy:${id}`, `./assets/sprites/enemy_${id}.webp`);
  }

  // Props de natureza e paralaxe do ceu
  for (const p of PROP_SPRITES) {
    load.image(`img:prop:${p}`, `./assets/props/${p}.webp`);
  }
  load.image('img:sky:cloud', './assets/props/cloud.webp');
  load.image('img:sky:biplane', './assets/props/biplane.webp');
  load.image('img:sky:bird', './assets/props/bird.webp');

  // Ninho subterraneo (ColonyScene): diorama em corte + 8 props de camaras
  load.image('img:colony:bg', './assets/colony/colony_bg.webp');
  load.image('img:colony:throne', './assets/colony/prop_throne.webp');
  load.image('img:colony:workers', './assets/colony/prop_workers.webp');
  load.image('img:colony:fungus', './assets/colony/prop_fungus.webp');
  load.image('img:colony:nursery', './assets/colony/prop_nursery.webp');
  load.image('img:colony:pantry', './assets/colony/prop_pantry.webp');
  load.image('img:colony:barracks', './assets/colony/prop_barracks.webp');
  load.image('img:colony:lantern', './assets/colony/prop_lantern.webp');
  load.image('img:colony:crystal', './assets/colony/prop_crystal.webp');
}
