import { describe, expect, it } from 'vitest';
import { deserializeState, serializeState } from '../../src/core/save/save';
import { createInitialState } from '../../src/core/state/state';
import { activeContextualTip, dismissContextualTip, skipTutorial, syncTutorialProgress } from '../../src/core/tutorial/tutorial';

describe('F17 — Tutorial / FTUE', () => {
  it('avanca passos declarativos, persiste passo no save e ativa dicas contextuais', () => {
    const s = createInitialState(1);
    s.tutorialActive = true;
    expect(syncTutorialProgress(s)?.id).toBe('intro_cutscene');

    s.tutorialFlags.introDone = true;
    expect(syncTutorialProgress(s)?.id).toBe('place_soldier');

    // salva e recarrega no meio do tutorial -> retoma exatamente em place_soldier
    const { state: reloaded } = deserializeState(serializeState(s, 1000));
    expect(reloaded.tutorialActive).toBe(true);
    expect(syncTutorialProgress(reloaded)?.id).toBe('place_soldier');

    reloaded.ants.push({ id: 1, def: 'soldier', x: 4, y: 4, level: 1, cd: 0, hp: 50, prio: 'first', spent: reloaded.food });
    expect(syncTutorialProgress(reloaded)?.id).toBe('clear_wave_1');

    reloaded.maxWave = 11;
    reloaded.ants.push({ id: 2, def: 'spitter', x: 6, y: 4, level: 25, cd: 0, hp: 30, prio: 'first', spent: reloaded.food });
    reloaded.stats.upgradesDone = 1;
    reloaded.chambers.workers = 1;
    expect(syncTutorialProgress(reloaded)).toBeNull();
    expect(reloaded.tutorialActive).toBe(false);

    // dica contextual de evolucao Nv25
    expect(activeContextualTip(reloaded)?.id).toBe('tip_evo');
    dismissContextualTip(reloaded, 'tip_evo');
    expect(activeContextualTip(reloaded)?.id).toBe('tip_war');

    // botao pular
    const s2 = createInitialState(2);
    s2.tutorialActive = true;
    skipTutorial(s2);
    expect(syncTutorialProgress(s2)).toBeNull();
    expect(s2.tutorialSkipped).toBe(true);
  });
});
