export type EvoChoice = 'A' | 'B' | 'A1' | 'A2' | 'B1' | 'B2';

export interface EvoMod {
  dmgMult?: number;
  rateMult?: number;
  hpMult?: number;
  rangeAdd?: number;
  aoeMult?: number;
  cleave?: number;
  blockAdd?: number;
  armorShred?: number;
  slow?: { factor: number; dur: number };
  stun?: number;
  dotMult?: number;
  foodPerSec?: number;
  executePct?: number;
  bossMult?: number;
  miniCount?: number;
  miniMult?: number;
  auraDmg?: number;
  queenHealMult?: number;
  fear?: boolean;
  explode?: boolean;
}

export const EVOLUTIONS: Record<string, Record<EvoChoice, EvoMod>> = {
  soldier: {
    A: { cleave: 3, dmgMult: 1.2 },
    A1: { cleave: 3, dmgMult: 1.9 },
    A2: { cleave: 3, rateMult: 1.8, dmgMult: 1.2 },
    B: { blockAdd: 2, hpMult: 1.8 },
    B1: { blockAdd: 4, hpMult: 2.8 },
    B2: { blockAdd: 2, hpMult: 2.4, auraDmg: 0.15 },
  },
  spitter: {
    A: { armorShred: 0.25, dmgMult: 1.2 },
    A1: { armorShred: 0.35, dotMult: 1.2, dmgMult: 1.4 },
    A2: { armorShred: 0.25, cleave: 3, dmgMult: 1.4 },
    B: { slow: { factor: 0.7, dur: 2 }, dmgMult: 1.1 },
    B1: { slow: { factor: 0.6, dur: 2.5 }, stun: 0.6, dmgMult: 1.3 },
    B2: { slow: { factor: 0.6, dur: 2.5 }, aoeMult: 1.5, dmgMult: 1.2 },
  },
  cutter: {
    A: { foodPerSec: 2, hpMult: 1.3 },
    A1: { foodPerSec: 10, hpMult: 1.5 },
    A2: { foodPerSec: 2, dmgMult: 2.2, hpMult: 1.6 },
    B: { hpMult: 2.0, blockAdd: 1 },
    B1: { hpMult: 2.6, blockAdd: 3 },
    B2: { hpMult: 2.4, stun: 0.5, dmgMult: 1.5 },
  },
  bomber: {
    A: { dmgMult: 1.35, aoeMult: 1.2 },
    A1: { dmgMult: 2.1, aoeMult: 1.5 },
    A2: { dmgMult: 1.8, dotMult: 0.8, aoeMult: 1.4 },
    B: { slow: { factor: 0.65, dur: 2 }, dotMult: 0.6 },
    B1: { dotMult: 1.5, dmgMult: 1.5 },
    B2: { slow: { factor: 0.45, dur: 2.5 }, stun: 0.8 },
  },
  healer: {
    A: { hpMult: 1.5, rateMult: 1.25 },
    A1: { hpMult: 2.0, rateMult: 1.75 },
    A2: { hpMult: 1.8, rateMult: 1.5, queenHealMult: 2 },
    B: { auraDmg: 0.2 },
    B1: { auraDmg: 0.35, rateMult: 1.2 },
    B2: { auraDmg: 0.2, queenHealMult: 5 },
  },
  weaver: {
    A: { stun: 0.6, slow: { factor: 0.55, dur: 2.5 } },
    A1: { stun: 0.9, dmgMult: 1.8, slow: { factor: 0.5, dur: 2.5 } },
    A2: { cleave: 3, stun: 0.7, slow: { factor: 0.55, dur: 2.5 } },
    B: { aoeMult: 1.5, slow: { factor: 0.55, dur: 3 } },
    B1: { aoeMult: 1.8, fear: true, slow: { factor: 0.5, dur: 3 } },
    B2: { aoeMult: 1.5, dotMult: 1.2, slow: { factor: 0.55, dur: 3 } },
  },
  bullet: {
    A: { stun: 1.5, dmgMult: 1.15 },
    A1: { stun: 1.5, cleave: 2, dmgMult: 1.5 },
    A2: { stun: 1.5, fear: true, dmgMult: 1.6 },
    B: { dmgMult: 1.5, rateMult: 1.15 },
    B1: { executePct: 0.1, dmgMult: 2.0 },
    B2: { bossMult: 2.0, dmgMult: 1.7 },
  },
  army: {
    A: { miniCount: 5 },
    A1: { miniCount: 8, miniMult: 1.1 },
    A2: { miniCount: 5, explode: true, miniMult: 1.3 },
    B: { miniCount: 3, miniMult: 2.2 },
    B1: { miniCount: 3, miniMult: 3.4 },
    B2: { miniCount: 2, miniMult: 4.5 },
  },
  honeypot: {
    A: { foodPerSec: 8, auraDmg: 0.1 },
    A1: { foodPerSec: 25, auraDmg: 0.15 },
    A2: { foodPerSec: 12, auraDmg: 0.35 },
    B: { slow: { factor: 0.55, dur: 3 }, aoeMult: 1.4 },
    B1: { slow: { factor: 0.4, dur: 3.5 }, aoeMult: 1.8, dmgMult: 1.4 },
    B2: { slow: { factor: 0.5, dur: 3 }, queenHealMult: 3, foodPerSec: 10 },
  },
  jumper: {
    A: { rangeAdd: 1.2, dmgMult: 1.3 },
    A1: { rangeAdd: 2.0, bossMult: 2.2, dmgMult: 1.6 },
    A2: { rangeAdd: 1.5, executePct: 0.15, dmgMult: 1.8 },
    B: { rateMult: 1.5, cleave: 2 },
    B1: { rateMult: 2.0, cleave: 3, dmgMult: 1.4 },
    B2: { rateMult: 1.6, stun: 0.6, dmgMult: 1.5 },
  },
  fireant: {
    A: { dotMult: 1.4, aoeMult: 1.3 },
    A1: { dotMult: 2.4, aoeMult: 1.6, dmgMult: 1.4 },
    A2: { dotMult: 1.8, armorShred: 0.3, dmgMult: 1.6 },
    B: { dmgMult: 1.4, rateMult: 1.25 },
    B1: { dmgMult: 2.1, rateMult: 1.4, aoeMult: 1.4 },
    B2: { dmgMult: 1.7, fear: true, dotMult: 1.5 },
  },
  bighead: {
    A: { hpMult: 2.0, blockAdd: 2 },
    A1: { hpMult: 3.2, blockAdd: 4 },
    A2: { hpMult: 2.6, auraDmg: 0.25, blockAdd: 2 },
    B: { dmgMult: 1.6, stun: 0.8 },
    B1: { dmgMult: 2.4, stun: 1.2, cleave: 3 },
    B2: { dmgMult: 2.0, bossMult: 1.8, hpMult: 2.2 },
  },
};
