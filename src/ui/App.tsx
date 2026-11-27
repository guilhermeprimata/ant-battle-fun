import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { BALANCE } from '../data/balance';
import { ANTS } from '../data/ants';
import { CHAMBERS } from '../data/chambers';
import { formatNumber } from '../i18n/format';
import { t } from '../i18n';
import { sceneBus } from '../render/DefenseScene';
import type { Simulation } from '../core/sim/simulation';
import type { Pt, Priority } from '../core/types';
import type { ActiveView } from '../debug';

const selectedTile = signal<Pt | null>(null);
const activeView = signal<ActiveView>('defense');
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
  const view = activeView.value;
  const tile = view === 'defense' ? selectedTile.value : null;
  const ant = tile && sim ? sim.state.ants.find((a) => a.x === tile.x && a.y === tile.y) : undefined;
  const tileKey = tile ? `${tile.x},${tile.y}` : '';
  const isBuildable = !!(tile && sim && sim.cfg.buildable.includes(tileKey));
  const isPath = !!(tile && sim && sim.cfg.pathTiles.includes(tileKey));
  const idleRate = sim ? sim.idleRate() : null;

  const barStyle = {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    padding: '8px 14px',
    background: 'rgba(22, 34, 15, 0.88)',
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

  const switchView = (v: ActiveView) => {
    activeView.value = v;
    sceneBus.setView(v);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div style={{ ...barStyle, pointerEvents: 'auto' }}>
        <span style={{ fontSize: '16px', color: '#ffd23f' }}>{t('app.title')}</span>
        {s && sim && (
          <>
            <span>
              🍃 {formatNumber(s.food)}
              {idleRate && idleRate.gt(0) ? ` (${t('colony.idleRate', { rate: formatNumber(idleRate) })})` : ''}
            </span>
            <span>
              🥚 {sim.larvaeAvailable()}/{s.larvaeMax}
            </span>
            <span>
              👑 {Math.ceil(s.queenHp)}/{Math.ceil(s.queenMaxHp)}
            </span>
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
              style={{ ...btnStyle(sim.canCastAcidRain()), opacity: sim.canCastAcidRain() ? 1 : 0.6 }}
              disabled={!sim.canCastAcidRain()}
              onClick={() => { sim.castAcidRain(); uiTick.value++; }}
            >
              ☔ {t('ability.acidRain')} ({s.maxWave < BALANCE.acidRainUnlockWave ? t('hud.lockedWave', { n: BALANCE.acidRainUnlockWave }) : `${Math.floor(s.energy)}%`})
            </button>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
              <button style={btnStyle(view === 'defense')} onClick={() => switchView('defense')}>
                {t('tab.defense')}
              </button>
              <button style={btnStyle(view === 'colony')} onClick={() => switchView('colony')}>
                {t('tab.colony')}
              </button>
            </div>
          </>
        )}
      </div>

      {view === 'colony' && sim && s && (
        <div
          data-testid="colony-panel"
          style={{
            pointerEvents: 'auto',
            alignSelf: 'center',
            marginBottom: '14px',
            background: 'rgba(34, 21, 13, 0.94)',
            border: '2px solid #c99453',
            borderRadius: '12px',
            padding: '10px 14px',
            color: '#fff',
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            maxWidth: '94vw',
            justifyContent: 'center',
          }}
        >
          {CHAMBERS.map((ch) => {
            const lvl = s.chambers[ch.id];
            const cost = sim.chamberCost(ch.id);
            const capped = ch.maxLevel !== undefined && lvl >= ch.maxLevel;
            const can = !capped && s.food.gte(cost);
            return (
              <button
                key={ch.id}
                disabled={!can}
                style={{ ...btnStyle(can), opacity: can ? 1 : 0.5, textAlign: 'left' }}
                title={t(`chamber.${ch.id}.desc`)}
                onClick={() => {
                  sim.buyChamber(ch.id, 1);
                  uiTick.value++;
                }}
              >
                <div>
                  {t(`chamber.${ch.id}.name`)} ({t('stat.level', { n: lvl })})
                </div>
                <div style={{ fontSize: '11px', opacity: 0.9 }}>
                  {capped ? 'MAX' : `🍃 ${formatNumber(cost)}`} · {t(`chamber.${ch.id}.desc`)}
                </div>
              </button>
            );
          })}
        </div>
      )}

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
              <button style={btnStyle()} onClick={() => { sim.upgradeAnt(ant.id, 1); uiTick.value++; }}>
                +1 ({formatNumber(sim.nextLevelCost(ant))})
              </button>
              <button style={btnStyle()} onClick={() => { sim.upgradeAnt(ant.id, 10); uiTick.value++; }}>
                {t('action.buyN', { n: 10 })} ({formatNumber(sim.upgradeCost(ant.id, 10) ?? 0)})
              </button>
              <button style={btnStyle()} onClick={() => { sim.upgradeAntMax(ant.id); uiTick.value++; }}>
                {t('action.buyMax')}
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
