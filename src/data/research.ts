import type { ResearchNodeData } from './schemas';

/** Arvore de Pesquisa (GDD 7): 48 nos em 4 ramos (12 por ramo). */
export const RESEARCH_NODES: ResearchNodeData[] = [
  // Militar (12)
  { id: 'mil_dmg', branch: 'military', col: 0, row: 0, baseCost: 2, maxLevel: 10, perLevel: 0.1 },
  { id: 'mil_rate', branch: 'military', col: 1, row: 0, req: 'mil_dmg', baseCost: 3, maxLevel: 10, perLevel: 0.05 },
  { id: 'mil_range', branch: 'military', col: 2, row: 0, req: 'mil_rate', baseCost: 5, maxLevel: 5, perLevel: 0.05 },
  { id: 'mil_cap', branch: 'military', col: 0, row: 1, req: 'mil_dmg', baseCost: 8, maxLevel: 4, perLevel: 25 },
  { id: 'mil_crit_chance', branch: 'military', col: 1, row: 1, req: 'mil_rate', baseCost: 6, maxLevel: 5, perLevel: 0.05 },
  { id: 'mil_crit_dmg', branch: 'military', col: 2, row: 1, req: 'mil_crit_chance', baseCost: 10, maxLevel: 5, perLevel: 0.25 },
  { id: 'mil_phys', branch: 'military', col: 0, row: 2, req: 'mil_cap', baseCost: 8, maxLevel: 5, perLevel: 0.12 },
  { id: 'mil_acid', branch: 'military', col: 1, row: 2, req: 'mil_crit_chance', baseCost: 8, maxLevel: 5, perLevel: 0.12 },
  { id: 'mil_fire', branch: 'military', col: 2, row: 2, req: 'mil_crit_dmg', baseCost: 8, maxLevel: 5, perLevel: 0.12 },
  { id: 'mil_boss', branch: 'military', col: 0, row: 3, req: 'mil_phys', baseCost: 12, maxLevel: 5, perLevel: 0.15 },
  { id: 'mil_ability', branch: 'military', col: 1, row: 3, req: 'mil_acid', baseCost: 12, maxLevel: 5, perLevel: 0.2 },
  { id: 'mil_inf_dmg', branch: 'military', col: 2, row: 3, req: 'mil_boss', baseCost: 25, maxLevel: 0, perLevel: 0.08 },

  // Economia (12)
  { id: 'eco_food', branch: 'economy', col: 0, row: 0, baseCost: 2, maxLevel: 10, perLevel: 0.15 },
  { id: 'eco_workers', branch: 'economy', col: 1, row: 0, req: 'eco_food', baseCost: 3, maxLevel: 10, perLevel: 0.2 },
  { id: 'eco_crumbs', branch: 'economy', col: 2, row: 0, req: 'eco_workers', baseCost: 5, maxLevel: 3, perLevel: 1 },
  { id: 'eco_offline', branch: 'economy', col: 0, row: 1, req: 'eco_food', baseCost: 6, maxLevel: 8, perLevel: 7200 },
  { id: 'eco_ant_cost', branch: 'economy', col: 1, row: 1, req: 'eco_workers', baseCost: 6, maxLevel: 10, perLevel: 0.03 },
  { id: 'eco_start_food', branch: 'economy', col: 2, row: 1, req: 'eco_ant_cost', baseCost: 8, maxLevel: 5, perLevel: 500 },
  { id: 'eco_chamber_cost', branch: 'economy', col: 0, row: 2, req: 'eco_offline', baseCost: 8, maxLevel: 10, perLevel: 0.03 },
  { id: 'eco_crumb_chance', branch: 'economy', col: 1, row: 2, req: 'eco_ant_cost', baseCost: 10, maxLevel: 5, perLevel: 0.02 },
  { id: 'eco_sell', branch: 'economy', col: 2, row: 2, req: 'eco_start_food', baseCost: 10, maxLevel: 4, perLevel: 0.05 },
  { id: 'eco_pheromone', branch: 'economy', col: 0, row: 3, req: 'eco_chamber_cost', baseCost: 15, maxLevel: 5, perLevel: 0.1 },
  { id: 'eco_ema', branch: 'economy', col: 1, row: 3, req: 'eco_crumb_chance', baseCost: 12, maxLevel: 5, perLevel: 0.1 },
  { id: 'eco_inf_food', branch: 'economy', col: 2, row: 3, req: 'eco_pheromone', baseCost: 25, maxLevel: 0, perLevel: 0.1 },

  // Colonia (12)
  { id: 'col_larvae', branch: 'colony', col: 0, row: 0, baseCost: 3, maxLevel: 5, perLevel: 2 },
  { id: 'col_queen_hp', branch: 'colony', col: 1, row: 0, req: 'col_larvae', baseCost: 3, maxLevel: 10, perLevel: 0.15 },
  { id: 'col_speed3', branch: 'colony', col: 2, row: 0, req: 'col_queen_hp', baseCost: 6, maxLevel: 1, perLevel: 1 },
  { id: 'col_memory', branch: 'colony', col: 0, row: 1, req: 'col_larvae', baseCost: 8, maxLevel: 5, perLevel: 0.1 },
  { id: 'col_ant_hp', branch: 'colony', col: 1, row: 1, req: 'col_queen_hp', baseCost: 5, maxLevel: 10, perLevel: 0.1 },
  { id: 'col_auto_evo', branch: 'colony', col: 2, row: 1, req: 'col_speed3', baseCost: 10, maxLevel: 1, perLevel: 1 },
  { id: 'col_night_patrol', branch: 'colony', col: 0, row: 2, req: 'col_memory', baseCost: 12, maxLevel: 5, perLevel: 2 },
  { id: 'col_larva_speed', branch: 'colony', col: 1, row: 2, req: 'col_ant_hp', baseCost: 8, maxLevel: 5, perLevel: 0.1 },
  { id: 'col_energy', branch: 'colony', col: 2, row: 2, req: 'col_auto_evo', baseCost: 10, maxLevel: 5, perLevel: 0.15 },
  { id: 'col_queen_regen', branch: 'colony', col: 0, row: 3, req: 'col_night_patrol', baseCost: 10, maxLevel: 5, perLevel: 0.01 },
  { id: 'col_farm_auto', branch: 'colony', col: 1, row: 3, req: 'col_larva_speed', baseCost: 10, maxLevel: 4, perLevel: 10 },
  { id: 'col_inf_hp', branch: 'colony', col: 2, row: 3, req: 'col_energy', baseCost: 25, maxLevel: 0, perLevel: 0.08 },

  // Guerra (12)
  { id: 'war_slots', branch: 'war', col: 0, row: 0, baseCost: 3, maxLevel: 5, perLevel: 1 },
  { id: 'war_hp', branch: 'war', col: 1, row: 0, req: 'war_slots', baseCost: 4, maxLevel: 10, perLevel: 0.1 },
  { id: 'war_dmg', branch: 'war', col: 2, row: 0, req: 'war_hp', baseCost: 4, maxLevel: 10, perLevel: 0.1 },
  { id: 'war_energy', branch: 'war', col: 0, row: 1, req: 'war_slots', baseCost: 6, maxLevel: 5, perLevel: 0.2 },
  { id: 'war_cost', branch: 'war', col: 1, row: 1, req: 'war_hp', baseCost: 6, maxLevel: 5, perLevel: 0.1 },
  { id: 'war_trophy', branch: 'war', col: 2, row: 1, req: 'war_dmg', baseCost: 15, maxLevel: 1, perLevel: 1 },
  { id: 'war_speed', branch: 'war', col: 0, row: 2, req: 'war_energy', baseCost: 8, maxLevel: 5, perLevel: 0.05 },
  { id: 'war_territory', branch: 'war', col: 1, row: 2, req: 'war_cost', baseCost: 10, maxLevel: 5, perLevel: 0.1 },
  { id: 'war_rematch', branch: 'war', col: 2, row: 2, req: 'war_trophy', baseCost: 12, maxLevel: 3, perLevel: 1 },
  { id: 'war_survive', branch: 'war', col: 0, row: 3, req: 'war_speed', baseCost: 10, maxLevel: 5, perLevel: 0.05 },
  { id: 'war_reinforce', branch: 'war', col: 1, row: 3, req: 'war_territory', baseCost: 12, maxLevel: 3, perLevel: 0.1 },
  { id: 'war_inf_power', branch: 'war', col: 2, row: 3, req: 'war_rematch', baseCost: 25, maxLevel: 0, perLevel: 0.08 },
];

export const RESEARCH_MAP: Record<string, ResearchNodeData> = Object.fromEntries(RESEARCH_NODES.map((n) => [n.id, n]));
