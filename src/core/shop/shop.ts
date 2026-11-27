import { QUEENS, QUEEN_MAP } from '../../data/queens';
import { SKINS, SKIN_MAP } from '../../data/skins';
import { hashString, Rng } from '../math/rng';
import { applyOfflineProgress } from '../offline/offline';
import type { GameState } from '../types';

export interface ShopOffer {
  id: string;
  kind: 'skin' | 'queen' | 'timeskip_1h' | 'extra_preset';
  targetId: string;
  price: number;
  owned: boolean;
}

export const SHOP_REFRESH_COST = 20;

function syncDay(state: GameState, todayKey: string): number {
  return state.shopDay === todayKey ? state.shopRefreshes : 0;
}

/** Loja rotativa deterministica por data local (GDD 9.2): 4 skins + 1 rainha + conveniencias. */
export function getDailyShop(state: GameState, todayKey: string): ShopOffer[] {
  const refreshes = syncDay(state, todayKey);
  const rng = new Rng(hashString(`shop:${todayKey}:${refreshes}`));
  const offers: ShopOffer[] = [];

  // 4 skins nao-evento ainda nao possuidas
  const skinPool = SKINS.filter((s) => !s.eventId && !state.ownedSkins.includes(s.id));
  const pickedSkins: typeof skinPool = [];
  const poolCopy = [...skinPool];
  while (pickedSkins.length < 4 && poolCopy.length > 0) {
    const idx = Math.floor(rng.next() * poolCopy.length);
    pickedSkins.push(poolCopy.splice(idx, 1)[0]!);
  }
  for (const sk of pickedSkins) {
    offers.push({ id: `offer_${sk.id}`, kind: 'skin', targetId: sk.id, price: sk.price, owned: false });
  }

  // 1 rainha nao-evento compravel ainda nao possuida
  const queenPool = QUEENS.filter((q) => !q.eventId && q.shopPrice && !state.ownedQueens.includes(q.id));
  if (queenPool.length > 0) {
    const q = rng.pick(queenPool);
    offers.push({ id: `offer_queen_${q.id}`, kind: 'queen', targetId: q.id, price: q.shopPrice!, owned: false });
  }

  // conveniencias
  offers.push({ id: 'offer_timeskip_1h', kind: 'timeskip_1h', targetId: 'timeskip_1h', price: 60, owned: false });
  offers.push({ id: 'offer_extra_preset', kind: 'extra_preset', targetId: 'extra_preset', price: 150, owned: state.extraPresetOwned });

  return offers;
}

export function canRefreshShop(state: GameState, todayKey: string): boolean {
  return syncDay(state, todayKey) < 1 && state.gems >= SHOP_REFRESH_COST;
}

export function refreshDailyShop(state: GameState, todayKey: string): boolean {
  if (!canRefreshShop(state, todayKey)) return false;
  state.gems -= SHOP_REFRESH_COST;
  state.shopDay = todayKey;
  state.shopRefreshes = syncDay(state, todayKey) + 1;
  return true;
}

export function buyShopOffer(state: GameState, offer: ShopOffer): boolean {
  if (offer.owned || state.gems < offer.price) return false;
  if (offer.kind === 'skin') {
    if (!SKIN_MAP[offer.targetId] || state.ownedSkins.includes(offer.targetId)) return false;
    state.gems -= offer.price;
    state.ownedSkins.push(offer.targetId);
    return true;
  }
  if (offer.kind === 'queen') {
    if (!QUEEN_MAP[offer.targetId] || state.ownedQueens.includes(offer.targetId)) return false;
    state.gems -= offer.price;
    state.ownedQueens.push(offer.targetId);
    return true;
  }
  if (offer.kind === 'timeskip_1h') {
    state.gems -= offer.price;
    applyOfflineProgress(state, 0, 3600 * 1000);
    return true;
  }
  if (offer.kind === 'extra_preset') {
    if (state.extraPresetOwned) return false;
    state.gems -= offer.price;
    state.extraPresetOwned = true;
    state.hordePresets.push({});
    return true;
  }
  return false;
}

export function equipQueen(state: GameState, queenId: string): boolean {
  if (!state.ownedQueens.includes(queenId) || !QUEEN_MAP[queenId]) return false;
  state.equippedQueen = queenId;
  return true;
}

export function equipSkin(state: GameState, skinId: string): boolean {
  const sk = SKIN_MAP[skinId];
  if (!sk || !state.ownedSkins.includes(skinId)) return false;
  if (sk.kind === 'ant') state.equippedSkins[sk.target] = skinId;
  else if (sk.kind === 'queen') state.equippedSkins.queen = skinId;
  else if (sk.kind === 'theme') state.equippedTheme = skinId;
  else if (sk.kind === 'proj') state.equippedProjFx = skinId;
  return true;
}
