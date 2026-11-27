import { useState } from 'preact/hooks';
import { canSwarm, previewSwarmPheromone } from '../../core/prestige/prestige';
import { canBuyResearch, isResearchUnlocked, researchCost, researchLevel } from '../../core/research/research';
import type { Simulation } from '../../core/sim/simulation';
import { BALANCE } from '../../data/balance';
import { RESEARCH_NODES } from '../../data/research';
import { formatNumber, type Notation } from '../../i18n/format';
import { t } from '../../i18n';
import { Button, Modal, Panel } from '../components/Primitives';

type Branch = 'military' | 'economy' | 'colony' | 'war';
const BRANCHES: Branch[] = ['military', 'economy', 'colony', 'war'];

export function ResearchPanel({
  sim,
  onMutate,
  notation,
  locale,
  onSwarmDone,
}: {
  sim: Simulation;
  onMutate: () => void;
  notation: Notation;
  locale: string;
  onSwarmDone: (gained: string) => void;
}) {
  const [branch, setBranch] = useState<Branch>('military');
  const [confirmSwarm, setConfirmSwarm] = useState(false);

  const s = sim.state;
  const preview = previewSwarmPheromone(s);
  const swarmOk = canSwarm(s);
  const unspentPct = formatNumber(s.pheromone, notation, locale);
  const nodes = RESEARCH_NODES.filter((n) => n.branch === branch);

  const cellW = 112;
  const cellH = 88;
  const posOf = (col: number, row: number) => ({ x: col * cellW + 56, y: row * cellH + 36 });

  return (
    <div data-testid="research-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <Panel title={t('prestige.title')}>
        <span class="abf-muted">{t('prestige.desc')}</span>
        <div class="abf-row" style={{ fontSize: '0.88em' }}>
          <span>💜 <b>{formatNumber(s.pheromone, notation, locale)}</b></span>
          <span style={{ color: '#d8a6ff' }}>{t('prestige.bonus', { pct: unspentPct })}</span>
        </div>
        {s.maxWave < BALANCE.swarmMinWave ? (
          <span class="abf-muted">{t('prestige.locked', { n: BALANCE.swarmMinWave })}</span>
        ) : (
          <Button variant="accent" disabled={!swarmOk} onClick={() => setConfirmSwarm(true)}>
            {t('prestige.preview', { n: formatNumber(preview, notation, locale) })}
          </Button>
        )}
      </Panel>

      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        {BRANCHES.map((b) => (
          <Button key={b} size="sm" variant={branch === b ? 'accent' : 'default'} onClick={() => setBranch(b)}>
            {t(`research.branch.${b}`)}
          </Button>
        ))}
      </div>

      {/* Grafo rolavel do ramo com linhas de pre-requisito */}
      <div
        style={{
          position: 'relative',
          overflowX: 'auto',
          background: 'rgba(14, 24, 10, 0.7)',
          border: '1px solid var(--abf-border-dim)',
          borderRadius: '10px',
          padding: '6px',
        }}
      >
        <div style={{ position: 'relative', width: `${cellW * 3}px`, height: `${cellH * 4}px`, margin: '0 auto' }}>
          <svg
            width={cellW * 3}
            height={cellH * 4}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          >
            {nodes.map((n) => {
              if (!n.req) return null;
              const parent = nodes.find((p) => p.id === n.req);
              if (!parent) return null;
              const a = posOf(parent.col, parent.row);
              const b = posOf(n.col, n.row);
              const unlocked = isResearchUnlocked(s, n.id);
              return (
                <line
                  key={`${parent.id}-${n.id}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={unlocked ? '#c77dff' : '#3d5c2d'}
                  stroke-width="2.5"
                />
              );
            })}
          </svg>

          {nodes.map((n) => {
            const lvl = researchLevel(s, n.id);
            const cost = researchCost(n, lvl);
            const unlocked = isResearchUnlocked(s, n.id);
            const maxed = n.maxLevel > 0 && lvl >= n.maxLevel;
            const buyable = canBuyResearch(s, n.id);
            return (
              <button
                key={n.id}
                type="button"
                data-testid={`research-${n.id}`}
                disabled={!buyable}
                title={t(`research.${n.id}`)}
                onClick={() => {
                  sim.buyResearch(n.id);
                  onMutate();
                }}
                style={{
                  position: 'absolute',
                  left: `${n.col * cellW + 4}px`,
                  top: `${n.row * cellH + 4}px`,
                  width: `${cellW - 8}px`,
                  height: `${cellH - 12}px`,
                  padding: '5px',
                  borderRadius: '8px',
                  border: `1.5px solid ${maxed ? '#ffd23f' : buyable ? '#c77dff' : unlocked ? '#557d44' : '#2c3d24'}`,
                  background: maxed ? 'rgba(92, 74, 22, 0.9)' : buyable ? 'rgba(69, 36, 94, 0.92)' : 'rgba(26, 40, 20, 0.9)',
                  color: '#fff',
                  opacity: unlocked ? 1 : 0.45,
                  cursor: buyable ? 'pointer' : 'default',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  fontSize: '11px',
                  lineHeight: 1.15,
                  fontFamily: 'inherit',
                }}
              >
                <span style={{ fontWeight: 800, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                  {t(`research.${n.id}`)}
                </span>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#e9c8ff' }}>
                  <span>{n.maxLevel > 0 ? `${lvl}/${n.maxLevel}` : `${lvl}/∞`}</span>
                  <span>{maxed ? 'MAX' : `${formatNumber(cost, notation, locale)}💜`}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {confirmSwarm && (
        <Modal title={t('prestige.confirmTitle')} onClose={() => setConfirmSwarm(false)}>
          <span>{t('prestige.resets')}</span>
          <span style={{ color: '#9ef58c' }}>{t('prestige.keeps')}</span>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <Button size="sm" onClick={() => setConfirmSwarm(false)}>
              {t('action.close')}
            </Button>
            <Button
              variant="accent"
              onClick={() => {
                const g = sim.swarm();
                setConfirmSwarm(false);
                if (g.gt(0)) onSwarmDone(formatNumber(g, notation, locale));
                onMutate();
              }}
            >
              {t('prestige.confirmBtn', { n: formatNumber(preview, notation, locale) })}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
