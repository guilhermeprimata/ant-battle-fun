import { BALANCE } from '../../data/balance';
import { RESEARCH_MAP } from '../../data/research';
import type { ResearchNodeData } from '../../data/schemas';
import { D, type Decimal } from '../math/decimal';
import type { GameState } from '../types';

export function researchLevel(state: GameState, id: string): number {
  return state.research[id] ?? 0;
}

export function researchCost(node: ResearchNodeData, level: number): Decimal {
  return D(Math.floor(node.baseCost * BALANCE.researchGrowth ** level));
}

export function isResearchUnlocked(state: GameState, id: string): boolean {
  const node = RESEARCH_MAP[id];
  if (!node) return false;
  if (!node.req) return true;
  return researchLevel(state, node.req) > 0;
}

export function canBuyResearch(state: GameState, id: string): boolean {
  const node = RESEARCH_MAP[id];
  if (!node) return false;
  if (!isResearchUnlocked(state, id)) return false;
  const lvl = researchLevel(state, id);
  if (node.maxLevel > 0 && lvl >= node.maxLevel) return false;
  return state.pheromone.gte(researchCost(node, lvl));
}

export function buyResearchNode(state: GameState, id: string): boolean {
  if (!canBuyResearch(state, id)) return false;
  const node = RESEARCH_MAP[id]!;
  const lvl = researchLevel(state, id);
  const cost = researchCost(node, lvl);
  state.pheromone = state.pheromone.sub(cost);
  state.research[id] = lvl + 1;
  return true;
}
