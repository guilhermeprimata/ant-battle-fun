import type { Simulation } from './core/sim/simulation';
import type { Pt } from './core/types';

/** Ganchos de debug expostos em window.__abf.debug (testes e dev menu). */
export interface AbfDebug {
  sim?: Simulation;
  fps: number;
  avgFps: number;
  stressCount: () => number;
  selectTile?: (t: Pt | null) => void;
  stepTicks?: (n: number) => void;
}
