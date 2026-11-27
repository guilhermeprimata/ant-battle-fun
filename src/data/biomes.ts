import type { BiomeData } from './schemas';

/** Biomas. F08 adiciona Floresta, Deserto, Pantano e Cidade. */
export const BIOMES: BiomeData[] = [
  {
    id: 'garden',
    size: 16,
    waves: [1, 50],
    palette: { tileA: 0x6fb04a, tileB: 0x62a342, path: 0xc9a46a, build: 0x8a6a3f, deco: 0x4f8f35, bg: 0x2f5d22 },
    queen: { x: 8, y: 8 },
    paths: [
      [
        { x: 0, y: 3 },
        { x: 5, y: 3 },
        { x: 5, y: 8 },
        { x: 8, y: 8 },
      ],
      [
        { x: 15, y: 3 },
        { x: 11, y: 3 },
        { x: 11, y: 8 },
        { x: 8, y: 8 },
      ],
      [
        { x: 4, y: 15 },
        { x: 4, y: 11 },
        { x: 8, y: 11 },
        { x: 8, y: 8 },
      ],
    ],
    wavePool: [
      { id: 'termite_worker', weight: 10, fromWave: 1 },
      { id: 'aphid', weight: 4, fromWave: 2 },
      { id: 'termite_soldier', weight: 4, fromWave: 4 },
      { id: 'ladybug', weight: 3, fromWave: 5 },
      { id: 'slug', weight: 2, fromWave: 8 },
    ],
    bossId: 'termite_king',
    milestoneBossId: 'mantis_king',
    escortId: 'termite_worker',
  },
];
