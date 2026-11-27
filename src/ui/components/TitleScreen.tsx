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
 * Splash + Tela Inicial estilo capa de cartucho dos anos 70/80, com ilustracoes
 * vetoriais humanizadas (filtro de traco nanquim organico + reticulas halftone),
 * humor heroico/sarcastico e entrada direta na acao em 1 clique (TTFF < 5s).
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
      {/* Ilustracao estilo capa de cartucho retro 70s/80s com traco manual e imperfeicoes organicas */}
      <svg class="abf-title-art" viewBox="0 0 1200 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          {/* Filtro de imperfeicao de traco desenhado a mao */}
          <filter id="handInk" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="1984" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          {/* Reticula halftone estilo gibi / capa de cartucho anos 70/80 */}
          <pattern id="halftone" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.8" fill="#1c110a" opacity="0.14" />
          </pattern>
          <linearGradient id="retroSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1d2f5c" />
            <stop offset="42%" stop-color="#c94b28" />
            <stop offset="74%" stop-color="#f49d2a" />
            <stop offset="100%" stop-color="#fce38a" />
          </linearGradient>
          <linearGradient id="logoGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff8b0" />
            <stop offset="48%" stop-color="#ffbe26" />
            <stop offset="100%" stop-color="#e34a1c" />
          </linearGradient>
          <radialGradient id="sunGlow" cx="50%" cy="46%" r="48%">
            <stop offset="0%" stop-color="#fff4b8" stop-opacity="0.95" />
            <stop offset="55%" stop-color="#ff9924" stop-opacity="0.35" />
            <stop offset="100%" stop-color="#ff5500" stop-opacity="0" />
          </radialGradient>
        </defs>

        {/* Fundo de ceu dramatico arcade + raios sunburst */}
        <rect width="1200" height="760" fill="url(#retroSky)" />
        <g opacity="0.22" fill="#fff0a6">
          {Array.from({ length: 16 }, (_, i) => {
            const a1 = (i / 16) * Math.PI * 2;
            const a2 = a1 + Math.PI / 24;
            return (
              <polygon
                key={i}
                points={`600,340 ${600 + Math.cos(a1) * 950},${340 + Math.sin(a1) * 950} ${600 + Math.cos(a2) * 950},${340 + Math.sin(a2) * 950}`}
              />
            );
          })}
        </g>
        <circle cx="600" cy="340" r="320" fill="url(#sunGlow)" />
        <rect width="1200" height="760" fill="url(#halftone)" />

        {/* Nuvens dramaticas desenhadas a mao + biplano retro ao fundo */}
        <g filter="url(#handInk)" stroke="#1e120a" stroke-width="4" stroke-linejoin="round">
          <path d="M70 210 Q110 155 170 175 Q210 135 265 170 Q315 168 320 210 Z" fill="#fff1d0" />
          <path d="M870 185 Q925 130 985 155 Q1040 120 1095 160 Q1150 165 1155 205 L855 205 Z" fill="#ffe6ba" />
          {/* Biplano arcade no horizonte */}
          <g transform="translate(960, 120) rotate(-6)">
            <line x1="40" y1="6" x2="115" y2="12" stroke="#fff6d6" stroke-width="3" stroke-dasharray="6 6" />
            <ellipse cx="0" cy="0" rx="22" ry="7" fill="#d93829" />
            <rect x="-8" y="-12" width="16" height="24" rx="3" fill="#ffd23f" />
            <circle cx="-22" cy="0" r="4" fill="#fff" />
          </g>
        </g>

        {/* Colinas distantes + montanha-formigueiro heroica no centro */}
        <g filter="url(#handInk)" stroke="#1c110a" stroke-width="5" stroke-linejoin="round">
          <path d="M-40 530 Q220 390 460 510 T960 490 T1260 520 L1260 790 L-40 790 Z" fill="#3a6b2c" />
          <path d="M-40 600 Q260 500 590 560 T1240 570 L1240 790 L-40 790 Z" fill="#274c1d" />

          {/* Grande Formigueiro Cidadela Central com hachuras de nanquim */}
          <path d="M290 740 L435 425 Q600 370 765 425 L920 740 Z" fill="#8f5b32" />
          <path d="M350 740 L470 465 Q600 420 730 465 L850 740 Z" fill="#a86d3d" />
          {/* Hachuras manuais de sombra */}
          <g stroke="#2a160c" stroke-width="2.6" opacity="0.45">
            <line x1="680" y1="470" x2="770" y2="540" />
            <line x1="700" y1="510" x2="800" y2="590" />
            <line x1="720" y1="560" x2="830" y2="650" />
            <line x1="740" y1="615" x2="855" y2="705" />
          </g>
          {/* Entrada tunel real brilhante */}
          <path d="M525 740 Q530 615 600 610 Q670 615 675 740 Z" fill="#221008" />
          <ellipse cx="600" cy="705" rx="46" ry="22" fill="#ff9f1c" opacity="0.4" stroke="none" />

          {/* RAINHA FORMOSA HEROICA NO TOPO (com capa esvoacante e cetro de migalha dourada!) */}
          <g transform="translate(600, 392)">
            {/* Capa vermelha dramatica ao vento */}
            <path d="M-12 -24 Q-95 -40 -145 12 Q-85 26 -10 16 Z" fill="#c92a2a" />
            {/* Pernas */}
            <path d="M-24 22 L-48 48 M0 26 L-12 56 M24 22 L48 48" stroke-width="6" stroke-linecap="round" />
            {/* Corpo da Rainha */}
            <ellipse cx="-26" cy="14" rx="28" ry="22" fill="#9c2219" />
            <ellipse cx="2" cy="4" rx="20" ry="16" fill="#c93626" />
            <circle cx="24" cy="-16" r="24" fill="#d94432" />
            {/* Olhos determinados */}
            <circle cx="18" cy="-20" r="8" fill="#fff" stroke-width="3" />
            <circle cx="34" cy="-20" r="8" fill="#fff" stroke-width="3" />
            <circle cx="20" cy="-20" r="3.8" fill="#111" stroke="none" />
            <circle cx="36" cy="-20" r="3.8" fill="#111" stroke="none" />
            {/* Sorriso heroico confiante */}
            <path d="M16 -6 Q28 4 38 -8" fill="none" stroke-width="3.5" stroke-linecap="round" />
            {/* Coroa gigante */}
            <polygon points="4,-38 10,-66 22,-46 30,-72 38,-46 48,-64 46,-36" fill="#ffd23f" />
            {/* Cetro de Migalha Dourada erguido */}
            <line x1="40" y1="6" x2="88" y2="-68" stroke="#5c3a1e" stroke-width="6" stroke-linecap="round" />
            <circle cx="94" cy="-78" r="22" fill="#ffd23f" />
            <circle cx="88" cy="-84" r="7" fill="#fff9db" stroke="none" />
          </g>

          {/* FORMIGA BOMBARDEIRA DE OCULOS ESCUROS (esquerda, sarcasmo arcade!) */}
          <g transform="translate(260, 560) rotate(-6)">
            <ellipse cx="-32" cy="18" rx="34" ry="26" fill="#b84a14" />
            <ellipse cx="4" cy="8" rx="22" ry="18" fill="#e8741c" />
            <circle cx="32" cy="-14" r="26" fill="#f58a2c" />
            {/* Oculos escuros retro */}
            <rect x="14" y="-26" width="18" height="13" rx="2" fill="#111" />
            <rect x="35" y="-26" width="18" height="13" rx="2" fill="#111" />
            <line x1="32" y1="-20" x2="35" y2="-20" stroke-width="4" />
            <line x1="18" y1="-23" x2="24" y2="-17" stroke="#74c0fc" stroke-width="2.5" />
            <line x1="39" y1="-23" x2="45" y2="-17" stroke="#74c0fc" stroke-width="2.5" />
            {/* Sorriso travesso */}
            <path d="M20 -4 Q34 8 46 -6" fill="none" stroke-width="3.5" />
            {/* Bomba acesa pronta pro BUM! */}
            <circle cx="72" cy="-34" r="22" fill="#23262e" />
            <path d="M84 -52 Q98 -68 106 -58" fill="none" stroke="#d4a373" stroke-width="4" />
            <polygon points="106,-72 111,-61 122,-62 113,-54 118,-44 106,-50 96,-44 100,-54 91,-62 102,-61" fill="#ffd23f" stroke="#d93829" stroke-width="2.5" />
          </g>

          {/* CUPIM REI EM PANICO FUGINDO (direita, humor cartunesco!) */}
          <g transform="translate(945, 575) rotate(8)">
            <ellipse cx="28" cy="20" rx="36" ry="25" fill="#d9c38c" />
            <ellipse cx="-6" cy="12" rx="22" ry="18" fill="#ebd8a7" />
            <circle cx="-32" cy="-10" r="24" fill="#c9a66b" />
            {/* Olhos esbugalhados de pavor */}
            <circle cx="-40" cy="-16" r="10" fill="#fff" stroke-width="3" />
            <circle cx="-22" cy="-16" r="10" fill="#fff" stroke-width="3" />
            <circle cx="-42" cy="-16" r="3" fill="#111" stroke="none" />
            <circle cx="-24" cy="-16" r="3" fill="#111" stroke="none" />
            {/* Boca gritando */}
            <ellipse cx="-32" cy="4" rx="9" ry="11" fill="#4a1414" />
            {/* Coroa voando da cabeca */}
            <polygon points="-58,-44 -52,-68 -40,-50 -32,-70 -24,-50 -14,-64 -16,-40" fill="#ffd23f" transform="rotate(-22 -36 -54)" />
            {/* Gotinhas de suor cartoon */}
            <ellipse cx="4" cy="-34" rx="4" ry="8" fill="#74c0fc" transform="rotate(20 4 -34)" />
            <ellipse cx="-64" cy="-14" rx="3.5" ry="7" fill="#74c0fc" transform="rotate(-35 -64 -14)" />
          </g>
        </g>

        {/* Moldura desgastada estilo capa de cartucho anos 80 */}
        <rect x="18" y="18" width="1164" height="724" rx="22" fill="none" stroke="#ffd23f" stroke-width="7" filter="url(#handInk)" opacity="0.82" />
        <rect x="28" y="28" width="1144" height="704" rx="16" fill="none" stroke="#1c110a" stroke-width="4" opacity="0.7" />
      </svg>

      {/* Camada interativa frontal: Logo no topo, Rainha livre no centro, Botoes arcade na base! */}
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {scores.map((row, idx) => (
              <div
                key={`${row.name}-${idx}`}
                class="abf-panel"
                style={{
                  padding: '8px 10px',
                  borderColor: row.player ? 'var(--abf-gold)' : undefined,
                  background: row.player ? 'rgba(232, 155, 37, 0.22)' : undefined,
                }}
              >
                <div class="abf-row">
                  <strong>
                    #{idx + 1} {row.name}
                  </strong>
                  <span style={{ color: 'var(--abf-gold)', fontWeight: 800 }}>
                    {t('hud.wave', { n: row.wave })}
                  </span>
                </div>
                <div class="abf-row abf-muted" style={{ fontSize: '0.8em' }}>
                  <span>💀 {row.kills}</span>
                  <span>🚩 {row.territories}</span>
                  <span>{row.date}</span>
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
