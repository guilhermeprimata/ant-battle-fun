import type { QueenData } from './schemas';

/** Rainhas colecionaveis (GDD 8). */
export const QUEENS: QueenData[] = [
  { id: 'formosa', rarity: 'common', color: 0xc0392b, crownColor: 0xffd23f, aura: 'food10' },
  { id: 'acid', rarity: 'rare', color: 0x2ecc71, crownColor: 0xa8ff78, unlockWave: 50, aura: 'acid15' },
  { id: 'iron', rarity: 'rare', color: 0x7f8c8d, crownColor: 0xd0d7de, shopPrice: 900, aura: 'antHp20' },
  { id: 'weaver', rarity: 'rare', color: 0x8e44ad, crownColor: 0xe0b0ff, shopPrice: 900, aura: 'slow10' },
  { id: 'desert', rarity: 'epic', color: 0xd35400, crownColor: 0xffd23f, unlockWave: 150, aura: 'desertImmune' },
  { id: 'army', rarity: 'epic', color: 0x7b1e1e, crownColor: 0xff595e, shopPrice: 1400, aura: 'mini1' },
  { id: 'honey', rarity: 'epic', color: 0xf39c12, crownColor: 0xffe66d, shopPrice: 1400, aura: 'offline25' },
  { id: 'pumpkin', rarity: 'epic', color: 0xe67e22, crownColor: 0x27ae60, eventId: 'halloween', aura: 'nightDmg' },
  { id: 'santa', rarity: 'epic', color: 0xc0392b, crownColor: 0xffffff, eventId: 'christmas', aura: 'questGems' },
  { id: 'lunar', rarity: 'epic', color: 0xd90429, crownColor: 0xffd23f, eventId: 'lunar', aura: 'crit10' },
  { id: 'junina', rarity: 'epic', color: 0xe9c46a, crownColor: 0x2a9d8f, eventId: 'junina', aura: 'killFood20' },
  { id: 'empress', rarity: 'legendary', color: 0x9b001c, crownColor: 0xffd700, unlockWave: 300, shopPrice: 2500, aura: 'war25' },
];

export const QUEEN_MAP: Record<string, QueenData> = Object.fromEntries(QUEENS.map((q) => [q.id, q]));
