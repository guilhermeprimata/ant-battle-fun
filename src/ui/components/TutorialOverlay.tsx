import { useState } from 'preact/hooks';
import {
  activeContextualTip,
  dismissContextualTip,
  skipTutorial,
  syncTutorialProgress,
  TUTORIAL_STEPS,
} from '../../core/tutorial/tutorial';
import type { Simulation } from '../../core/sim/simulation';
import { t } from '../../i18n';
import { saveToStorage } from '../../platform/storage';
import { Button } from './Primitives';

export function TutorialOverlay({ sim, onMutate }: { sim: Simulation; onMutate: () => void }) {
  const [frame, setFrame] = useState(0);
  const s = sim.state;
  const step = syncTutorialProgress(s);

  if (step && step.id === 'intro_cutscene') {
    const colors = ['#3b7a2c', '#7a2c2c', '#c98a18'];
    return (
      <div class="abf-modal-backdrop" data-testid="tutorial-cutscene">
        <div class="abf-modal" style={{ textAlign: 'center' }}>
          <svg width="240" height="110" viewBox="0 0 240 110" style={{ margin: '0 auto', borderRadius: '10px', background: colors[frame] }}>
            <circle cx="120" cy="58" r="28" fill="rgba(255,255,255,0.18)" />
            <text x="120" y="68" text-anchor="middle" font-size="38">
              {frame === 0 ? '🌿🐜' : frame === 1 ? '🪲💥' : '👑⚔️'}
            </text>
          </svg>
          <strong>{t(`tut.cutscene.${frame}.title`)}</strong>
          <p style={{ margin: 0, color: 'var(--abf-muted)' }}>{t(`tut.cutscene.${frame}.body`)}</p>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
            <Button
              size="sm"
              onClick={() => {
                skipTutorial(s);
                saveToStorage(s, Date.now());
                onMutate();
              }}
            >
              {t('tut.skip')}
            </Button>
            <Button
              variant="accent"
              onClick={() => {
                if (frame < 2) {
                  setFrame(frame + 1);
                } else {
                  s.tutorialFlags.introDone = true;
                  syncTutorialProgress(s);
                  saveToStorage(s, Date.now());
                  onMutate();
                }
              }}
            >
              {frame < 2 ? t('tut.next') : t('tut.start')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (step) {
    return (
      <div
        data-testid="tutorial-banner"
        data-step={step.id}
        style={{
          position: 'absolute',
          bottom: '12px',
          left: '12px',
          pointerEvents: 'auto',
          background: 'rgba(20, 34, 14, 0.96)',
          border: '2px solid var(--abf-gold)',
          borderRadius: '12px',
          padding: '10px 14px',
          maxWidth: '340px',
          boxShadow: 'var(--abf-shadow)',
          zIndex: 40,
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <div class="abf-row">
          <strong style={{ color: 'var(--abf-gold)', fontSize: '0.88em' }}>
            👑 {t('tut.title')} ({s.tutorialStep}/{TUTORIAL_STEPS.length - 1})
          </strong>
          <Button
            size="sm"
            onClick={() => {
              skipTutorial(s);
              saveToStorage(s, Date.now());
              onMutate();
            }}
          >
            {t('tut.skip')}
          </Button>
        </div>
        <span style={{ fontSize: '0.88em' }}>{t(`tut.step.${step.id}`)}</span>
      </div>
    );
  }

  const tip = activeContextualTip(s);
  if (tip) {
    return (
      <div
        data-testid="tutorial-tip"
        style={{
          position: 'absolute',
          bottom: '12px',
          left: '12px',
          pointerEvents: 'auto',
          background: 'rgba(24, 38, 17, 0.95)',
          border: '1px solid var(--abf-accent)',
          borderRadius: '10px',
          padding: '8px 12px',
          maxWidth: '320px',
          zIndex: 34,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span style={{ fontSize: '0.84em' }}>💡 {t(`tut.${tip.id}`)}</span>
        <Button
          size="sm"
          onClick={() => {
            dismissContextualTip(s, tip.id);
            saveToStorage(s, Date.now());
            onMutate();
          }}
        >
          OK
        </Button>
      </div>
    );
  }

  return null;
}
