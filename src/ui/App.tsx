import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { BALANCE } from '../data/balance';
import { ANTS } from '../data/ants';
import { formatNumber } from '../i18n/format';
import { t } from '../i18n';
import { sceneBus } from '../render/DefenseScene';
import type { Simulation } from '../core/sim/simulation';
import type { Pt, Priority } from '../core/types';

const selectedTile = signal<Pt | null>(null);
const uiTick = signal(0);

function getSim(): Simulation | undefined {
  return (window as unknown as { __abf?: { debug?: { sim?: Simulation } } }).__abf?.debug?.sim;
}

const PRIOS: Priority[] = ['first', 'strongest', 'weakest', 'air'];

export function App() {
  useEffect(() => {
    sceneBus.onTileTap = (pt) => {
      selectedTile.value = pt;
    };
    sceneBus.onTick = () => {
      uiTick.value++;
    };
  }, []);

  void uiTick.value;
  const sim = getSim();
  const s = sim?.state;
  const tile = selectedTile.value;
  const ant = tile && sim ? sim.state.ants.find((a) => a.x === tile.x && a.y === tile.y) : undefined;
  const tileKey = tile ? `${tile.x},${tile.y}` : '';
  const isBuildable = !!(tile && sim && sim.cfg.buildable.includes(tileKey));
  const isPath = !!(tile && sim && sim.cfg.pathTiles.includes(tileKey));

  const barStyle = {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    padding: '8px 14px',
    background: 'rgba(22, 34, 15, 0.86)',
    color: '#fff',
    fontSize: '14px',
    fontWeight: 700,
    borderBottom: '2px solid #4d7a36',
  };

  const btnStyle = (active = false) => ({
    background: active ? '#e89b25' : '#3e6b2c',
    color: '#fff',
    border: '1px solid #84b86a',
    borderRadius: '8px',
    padding: '6px 10px',
    cursor: 'pointer',
    fontWeight: 800,
    fontSize: '13px',
  });

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div style={{ ...barStyle, pointerEvents: 'auto' }}>
        <span style={{ fontSize: '16px', color: '#ffd23f' }}>{t('app.title')}</span>
        {s && sim && (
          <>
            <span>🍃 {formatNumber(s.food)}</span>
            <span>🥚 {sim.larvaeUsed()}/{s.larvaeMax}</span>
            <span>👑 {Math.ceil(s.queenHp)}/{Math.ceil(s.queenMaxHp)}</span>
            <span>{t('hud.wave', { n: s.wave })}</span>
            {s.farm && (
              <button style={btnStyle(true)} onClick={() => { sim.advanceFromFarm(); uiTick.value++; }}>
                {t('hud.advance')}
              </button>
            )}
            <button style={btnStyle(s.speed === 0)} onClick={() => { sim.setSpeed(s.speed === 0 ? 1 : 0); uiTick.value++; }}>
              {s.speed === 0 ? '▶' : t('hud.pause')}
            </button>
            {[1, 2, 3].map((spd) => (
              <button key={spd} style={btnStyle(s.speed === spd)} onClick={() => { sim.setSpeed(spd); uiTick.value++; }}>
                x{spd}
              </button>
            ))}
            <button
              style={{
                ...btnStyle(sim.canCastAcidRain()),
                opacity: sim.canCastAcidRain() ? 1 : 0.6,
              }}
              disabled={!sim.canCastAcidRain()}
              onClick={() => { sim.castAcidRain(); uiTick.value++; }}
            >
              ☔ {t('ability.acidRain')} ({s.maxWave < BALANCE.acidRainUnlockWave ? t('hud.lockedWave', { n: BALANCE.acidRainUnlockWave }) : `${Math.floor(s.energy)}%`})
            </button>
          </>
        )}
      </div>

      {tile && sim && s && (ant || isBuildable || isPath) && (
        <div
          data-testid="tile-panel"
          style={{
            pointerEvents: 'auto',
            alignSelf: 'center',
            marginBottom: '16px',
            background: 'rgba(26, 38, 18, 0.94)',
            border: '2px solid #84b86a',
            borderRadius: '12px',
            padding: '12px 16px',
            color: '#fff',
            minWidth: '280px',
            maxWidth: '92vw',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <strong>
              {ant ? `${t(`ant.${ant.def}.name`)} · ${t('stat.level', { n: ant.level })}` : `${t('action.place')} (${tile.x},${tile.y})`}
            </strong>
            <button style={btnStyle()} onClick={() => (selectedTile.value = null)}>
              ✕
            </button>
          </div>
          {ant ? (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                style={btnStyle()}
                onClick={() => {
                  sim.upgradeAnt(ant.id, 1);
                  uiTick.value++;
                }}
              >
                {t('action.upgrade')} ({formatNumber(sim.nextLevelCost(ant))})
              </button>
              <button
                style={btnStyle()}
                onClick={() => {
                  const next = PRIOS[(PRIOS.indexOf(ant.prio) + 1) % PRIOS.length]!;
                  sim.setPriority(ant.id, next);
                  uiTick.value++;
                }}
              >
                {t(`prio.${ant.prio}`)}
              </button>
              <button
                style={{ ...btnStyle(), background: '#9c3024' }}
                onClick={() => {
                  sim.sellAnt(ant.id);
                  selectedTile.value = null;
                  uiTick.value++;
                }}
              >
                {t('action.sell')}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {ANTS.filter((a) => (isPath ? !!a.blocker : !a.blocker)).map((a) => {
                const ok = sim.canPlaceAt(tile.x, tile.y, a.id);
                return (
                  <button
                    key={a.id}
                    disabled={!ok}
                    style={{ ...btnStyle(ok), opacity: ok ? 1 : 0.45 }}
                    onClick={() => {
                      sim.placeAnt(tile.x, tile.y, a.id);
                      selectedTile.value = null;
                      uiTick.value++;
                    }}
                  >
                    {t(`ant.${a.id}.name`)} ({a.cost}🍃 · {a.larvae}🥚)
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
