import { useEffect, useState } from 'preact/hooks';
import { playSfx } from '../../audio/sfx';
import { t } from '../../i18n';
import { loadHiscores, type HiscoreEntry } from '../../platform/hiscores';
import { Button, Modal } from './Primitives';

interface Props {
  hasSave: boolean;
  onPlay: () => void;
  onNewGame: (withTutorial?: boolean) => void;
  onOpenOptions: () => void;
}

/**
 * Splash + Tela Inicial estilo capa de cartucho anos 70/80 com ilustracao pintada a mao,
 * moldura desgastada vintage e entrada direta na acao em 1 clique (TTFF < 5s).
 */
export function TitleScreen({ hasSave, onPlay, onNewGame, onOpenOptions }: Props) {
  const [showScores, setShowScores] = useState(false);
  const [scores, setScores] = useState<HiscoreEntry[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showScores) return;
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        playSfx('click');
        onPlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPlay, showScores]);

  return (
    <div class="abf-title-overlay" data-testid="title-screen">
      {/* Ilustracao original pintada a mao estilo capa de cartucho anos 70/80 */}
      <img class="abf-title-art" src="./assets/cover_art.webp" alt="" aria-hidden="true" />
      <div class="abf-title-vignette" aria-hidden="true" />
      <div class="abf-title-frame" aria-hidden="true" />

      {/* Camada interativa frontal: Logo no ceu superior, Rainha livre no centro, Botoes arcade na base */}
      <div class="abf-title-content">
        <div class="abf-title-top">
          <div class="abf-title-badge">{t('title.badge')}</div>

          <h1 class="abf-title-logo" aria-label={t('app.title')}>
            <span class="abf-title-logo-main">{t('app.title')}</span>
          </h1>

          <p class="abf-title-tagline">{t('title.tagline')}</p>
        </div>

        <div class="abf-title-bottom">
          <div class="abf-title-actions">
            <button
              type="button"
              class="abf-btn abf-btn-hero"
              data-testid="title-play-btn"
              onClick={() => {
                playSfx('click');
                onPlay();
              }}
            >
              ▶ {hasSave ? t('title.continue') : t('title.playNow')}
            </button>

            <div class="abf-title-subactions">
              <Button
                variant="default"
                onClick={() => {
                  playSfx('click');
                  onNewGame(false);
                }}
              >
                ⚔ {t('title.newGame')}
              </Button>
              <Button
                variant="default"
                onClick={() => {
                  playSfx('click');
                  setScores(loadHiscores());
                  setShowScores(true);
                }}
              >
                🏆 {t('title.hiscores')}
              </Button>
              <Button
                variant="default"
                onClick={() => {
                  playSfx('click');
                  onOpenOptions();
                }}
              >
                ⚙ {t('title.options')}
              </Button>
              <Button
                variant="default"
                onClick={() => {
                  playSfx('click');
                  onNewGame(true);
                }}
              >
                📖 {t('tut.title')}
              </Button>
            </div>
          </div>

          <span class="abf-title-hint">{t('title.pressStart')}</span>
        </div>
      </div>

      {showScores && (
        <Modal title={`🏆 ${t('title.hiscores')}`} onClose={() => setShowScores(false)}>
          {scores.length === 0 ? (
            <span class="abf-muted">{t('hiscores.empty')}</span>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {scores.map((sc, i) => (
                <div key={`${sc.date}-${i}`} class="abf-panel" style={{ padding: '8px 10px' }}>
                  <div class="abf-row">
                    <strong>
                      #{i + 1} {sc.name}
                    </strong>
                    <span class="abf-muted">{t('hud.wave', { n: sc.wave })}</span>
                  </div>
                  <div class="abf-row" style={{ fontSize: '0.86em' }}>
                    <span>☠ {sc.kills}</span>
                    <span>🗺 {sc.territories}/30</span>
                    <span class="abf-muted">{sc.date}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
