import { ANTS } from './ants';
import type { SkinData } from './schemas';

const STYLES: { suffix: string; accessory: string; rarity: 'common' | 'rare' | 'epic'; price: number; color: number }[] = [
  { suffix: 'pirate', accessory: 'pirate', rarity: 'common', price: 120, color: 0x2c3e50 },
  { suffix: 'shades', accessory: 'shades', rarity: 'common', price: 120, color: 0x3a86ff },
  { suffix: 'scarf', accessory: 'scarf', rarity: 'common', price: 120, color: 0xe76f51 },
  { suffix: 'ninja', accessory: 'ninja', rarity: 'rare', price: 250, color: 0x1d1e2c },
  { suffix: 'tophat', accessory: 'tophat', rarity: 'rare', price: 250, color: 0x6c4675 },
  { suffix: 'royal', accessory: 'crown', rarity: 'epic', price: 450, color: 0xd4a017 },
];

/** 48 skins de formigas (6 por tipo 1-8) + 4 skins de Rainha + 4 temas + 2 efeitos de projetil (GDD 9.3). */
export const SKINS: SkinData[] = [
  ...ANTS.flatMap((a) =>
    STYLES.map((st) => ({
      id: `skin_${a.id}_${st.suffix}`,
      kind: 'ant' as const,
      target: a.id,
      rarity: st.rarity,
      price: st.price,
      color: st.color,
      accessory: st.accessory,
    })),
  ),
  // 4 skins de Rainha
  { id: 'skin_queen_gold', kind: 'queen', target: 'queen', rarity: 'epic', price: 450, color: 0xf4c430, accessory: 'crown' },
  { id: 'skin_queen_cyber', kind: 'queen', target: 'queen', rarity: 'epic', price: 450, color: 0x00b4d8, accessory: 'visor' },
  { id: 'skin_queen_shadow', kind: 'queen', target: 'queen', rarity: 'rare', price: 250, color: 0x2b2d42, accessory: 'horns' },
  { id: 'skin_queen_angel', kind: 'queen', target: 'queen', rarity: 'epic', price: 450, color: 0xf8edeb, accessory: 'halo' },
  // 4 temas de formigueiro
  { id: 'theme_castle', kind: 'theme', target: 'mound', rarity: 'rare', price: 250, color: 0x8d99ae, accessory: 'castle' },
  { id: 'theme_spaceship', kind: 'theme', target: 'mound', rarity: 'epic', price: 450, color: 0x4cc9f0, accessory: 'spaceship' },
  { id: 'theme_bakery', kind: 'theme', target: 'mound', rarity: 'rare', price: 250, color: 0xffafcc, accessory: 'bakery' },
  { id: 'theme_pirate', kind: 'theme', target: 'mound', rarity: 'rare', price: 250, color: 0x6f4e37, accessory: 'pirate' },
  { id: 'theme_jungle', kind: 'theme', target: 'mound', rarity: 'epic', price: 450, color: 0x2d6a4f, accessory: 'jungle' },
  { id: 'theme_crystal', kind: 'theme', target: 'mound', rarity: 'epic', price: 450, color: 0x9d4edd, accessory: 'crystal' },
  // 2 efeitos de projetil
  { id: 'proj_rainbow', kind: 'proj', target: 'proj', rarity: 'rare', price: 250, color: 0xff6b6b, accessory: 'rainbow' },
  { id: 'proj_confetti', kind: 'proj', target: 'proj', rarity: 'common', price: 120, color: 0xffd23f, accessory: 'confetti' },
];

export const SKIN_MAP: Record<string, SkinData> = Object.fromEntries(SKINS.map((s) => [s.id, s]));
