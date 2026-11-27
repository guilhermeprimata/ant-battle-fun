import type { GameState } from '../types';

export interface TutorialStepDef {
  id: string;
  spotlight?: string;
  locksInput?: boolean;
  isDone: (state: GameState) => boolean;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'intro_cutscene',
    locksInput: true,
    isDone: (s) => !!s.tutorialFlags.introDone,
  },
  {
    id: 'place_soldier',
    spotlight: 'defense',
    isDone: (s) => s.ants.some((a) => a.def === 'soldier'),
  },
  {
    id: 'clear_wave_1',
    isDone: (s) => s.maxWave >= 2,
  },
  {
    id: 'collect_crumb',
    isDone: (s) => s.stats.crumbsCollected >= 1 || s.maxWave >= 4,
  },
  {
    id: 'place_and_upgrade',
    spotlight: 'defense',
    isDone: (s) => s.ants.some((a) => a.def === 'spitter') && s.stats.upgradesDone >= 1,
  },
  {
    id: 'buy_worker',
    spotlight: 'colony',
    isDone: (s) => s.chambers.workers >= 1,
  },
  {
    id: 'boss_wave_10',
    spotlight: 'ability',
    isDone: (s) => s.stats.abilitiesCast >= 1 || s.maxWave >= 11,
  },
];

export interface ContextualTipDef {
  id: string;
  trigger: (state: GameState) => boolean;
}

export const CONTEXTUAL_TIPS: ContextualTipDef[] = [
  { id: 'tip_evo', trigger: (s) => s.ants.some((a) => a.level >= 25 && !a.branch1) },
  { id: 'tip_war', trigger: (s) => s.maxWave >= 10 && s.territories.length === 0 },
  { id: 'tip_swarm', trigger: (s) => s.maxWave >= 60 && s.swarms === 0 },
  { id: 'tip_shop', trigger: (s) => s.gems >= 120 && s.ownedSkins.length === 0 },
];

/** Avanca o ponteiro de passo do tutorial enquanto os passos estiverem satisfeitos. */
export function syncTutorialProgress(state: GameState): TutorialStepDef | null {
  if (!state.tutorialActive || state.tutorialSkipped) return null;
  while (state.tutorialStep < TUTORIAL_STEPS.length) {
    const step = TUTORIAL_STEPS[state.tutorialStep]!;
    if (step.isDone(state)) {
      state.tutorialStep++;
    } else {
      return step;
    }
  }
  state.tutorialActive = false;
  state.tutorialFlags.completed = true;
  return null;
}

export function skipTutorial(state: GameState): void {
  state.tutorialSkipped = true;
  state.tutorialActive = false;
  state.tutorialStep = TUTORIAL_STEPS.length;
  state.tutorialFlags.introDone = true;
}

export function activeContextualTip(state: GameState): ContextualTipDef | null {
  if (state.tutorialActive && !state.tutorialSkipped) return null;
  for (const tip of CONTEXTUAL_TIPS) {
    if (!state.tutorialFlags[tip.id] && tip.trigger(state)) return tip;
  }
  return null;
}

export function dismissContextualTip(state: GameState, id: string): void {
  state.tutorialFlags[id] = true;
}
