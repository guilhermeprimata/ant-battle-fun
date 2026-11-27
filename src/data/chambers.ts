import type { ChamberData } from './schemas';

/** As 6 camaras da Colonia (GDD 3.1). */
export const CHAMBERS: ChamberData[] = [
  { id: 'workers', baseCost: 25, growth: 1.12 },
  { id: 'fungus', baseCost: 500, growth: 1.18 },
  { id: 'nursery', baseCost: 200, growth: 1.2 },
  { id: 'pantry', baseCost: 2000, growth: 1.35, maxLevel: 32 },
  { id: 'barracks', baseCost: 1000, growth: 1.25 },
  { id: 'throne', baseCost: 5000, growth: 1.3 },
];
