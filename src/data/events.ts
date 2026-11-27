export type EventId = 'lunar' | 'easter' | 'junina' | 'summer' | 'halloween' | 'christmas';

export interface EventMilestone {
  step: number;
  target: number;
  rewardKind: 'gems' | 'queen' | 'foodMult';
  amount: number;
  queenId?: string;
}

export interface EventShopItem {
  id: string;
  cost: number;
  kind: 'queen' | 'gems' | 'timeskip';
  queenId?: string;
  gems?: number;
}

export interface SeasonalEventDef {
  id: EventId;
  currencyIcon: string;
  tintHex: number;
  bannerBg: string;
  bannerBorder: string;
  queenId?: string;
  milestones: EventMilestone[];
  shop: EventShopItem[];
}

/** Tabela oficial do Ano Novo Lunar 2026-2035 (YYYY-MM-DD). */
export const LUNAR_NEW_YEAR_DATES: Record<number, string> = {
  2026: '2026-02-17',
  2027: '2027-02-06',
  2028: '2028-01-26',
  2029: '2029-02-13',
  2030: '2030-02-03',
  2031: '2031-01-23',
  2032: '2032-02-11',
  2033: '2033-01-31',
  2034: '2034-02-19',
  2035: '2035-02-08',
};

function makeMilestones(queenId?: string): EventMilestone[] {
  const targets = [20, 50, 100, 180, 280, 420, 600, 820, 1100, 1500];
  return targets.map((target, i) => {
    const step = i + 1;
    if (step === 10 && queenId) return { step, target, rewardKind: 'queen', amount: 1, queenId };
    return { step, target, rewardKind: 'gems', amount: step * 10 };
  });
}

function makeShop(id: EventId, queenId?: string): EventShopItem[] {
  const items: EventShopItem[] = [
    { id: `${id}_gems_sm`, cost: 100, kind: 'gems', gems: 25 },
    { id: `${id}_gems_lg`, cost: 300, kind: 'gems', gems: 90 },
    { id: `${id}_skip`, cost: 120, kind: 'timeskip' },
  ];
  if (queenId) items.unshift({ id: `${id}_queen`, cost: 500, kind: 'queen', queenId });
  return items;
}

export const SEASONAL_EVENTS: SeasonalEventDef[] = [
  {
    id: 'lunar',
    currencyIcon: '🏮',
    tintHex: 0xff9f80,
    bannerBg: 'rgba(128, 18, 18, 0.94)',
    bannerBorder: '#ffd43b',
    queenId: 'lunar',
    milestones: makeMilestones('lunar'),
    shop: makeShop('lunar', 'lunar'),
  },
  {
    id: 'easter',
    currencyIcon: '🥚',
    tintHex: 0xf3b3ff,
    bannerBg: 'rgba(84, 34, 112, 0.94)',
    bannerBorder: '#f8c3ff',
    milestones: makeMilestones(),
    shop: makeShop('easter'),
  },
  {
    id: 'junina',
    currencyIcon: '🌽',
    tintHex: 0xffd466,
    bannerBg: 'rgba(130, 64, 12, 0.94)',
    bannerBorder: '#ffe066',
    queenId: 'junina',
    milestones: makeMilestones('junina'),
    shop: makeShop('junina', 'junina'),
  },
  {
    id: 'summer',
    currencyIcon: '🐚',
    tintHex: 0x8be9fd,
    bannerBg: 'rgba(14, 90, 118, 0.94)',
    bannerBorder: '#74e8ff',
    milestones: makeMilestones(),
    shop: makeShop('summer'),
  },
  {
    id: 'halloween',
    currencyIcon: '🎃',
    tintHex: 0xff922b,
    bannerBg: 'rgba(54, 20, 74, 0.95)',
    bannerBorder: '#ff922b',
    queenId: 'pumpkin',
    milestones: makeMilestones('pumpkin'),
    shop: makeShop('halloween', 'pumpkin'),
  },
  {
    id: 'christmas',
    currencyIcon: '❄️',
    tintHex: 0xa5d8ff,
    bannerBg: 'rgba(18, 66, 98, 0.95)',
    bannerBorder: '#d0ebff',
    queenId: 'santa',
    milestones: makeMilestones('santa'),
    shop: makeShop('christmas', 'santa'),
  },
];

export const EVENT_MAP: Record<string, SeasonalEventDef> = Object.fromEntries(SEASONAL_EVENTS.map((e) => [e.id, e]));
