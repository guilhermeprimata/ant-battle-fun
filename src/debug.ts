import type { Simulation } from './core/sim/simulation';

/** Ganchos de debug expostos em window.__abf.debug (testes e dev menu). */
export interface AbfDebug {
  sim?: Simulation;
  fps: number;
  avgFps: number;
  stressCount: () => number;
}
