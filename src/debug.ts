import type { Simulation } from './core/sim/simulation';
import type { Pt } from './core/types';

export type ActiveView = 'defense' | 'colony' | 'war';

/** Ganchos de debug expostos em window.__abf.debug (testes e dev menu). */
export interface AbfDebug {
  sim?: Simulation;
  fps: number;
  avgFps: number;
  stressCount: () => number;
  selectTile?: (t: Pt | null) => void;
  stepTicks?: (n: number) => void;
  setView?: (v: ActiveView) => void;
  saveNow?: () => void;
  jumpToWave?: (w: number) => void;
  fastFinishWar?: () => void;
}
