import type { Simulation } from '../../core/sim/simulation';
import type { Pt, Priority } from '../../core/types';
import { antDamage, antHp } from '../../core/math/formulas';
import { BALANCE } from '../../data/balance';
import { ANTS } from '../../data/ants';
import { formatNumber, type Notation } from '../../i18n/format';
import { t } from '../../i18n';
import { Button, Panel } from '../components/Primitives';

const PRIOS: Priority[] = ['first', 'strongest', 'weakest', 'air'];

export function DefensePanel({
  sim,
  tile,
  onSelectTile,
  onMutate,
  notation,
  locale,
}: {
  sim: Simulation;
  tile: Pt | null;
  onSelectTile: (t: Pt | null) => void;
  onMutate: () => void;
  notation: Notation;
  locale: string;
}) {
  const s = sim.state;
  const ant = tile ? s.ants.find((a) => a.x === tile.x && a.y === tile.y) : undefined;
  const key = tile ? `${tile.x},${tile.y}` : '';
  const isBuildable = !!(tile && sim.cfg.buildable.includes(key));
  const isPath = !!(tile && sim.cfg.pathTiles.includes(key));
  const mods = sim.modifiers();

  if (ant) {
    const def = sim.cfg.antDefs[ant.def]!;
    const dmg = def.damage > 0 ? antDamage(def.damage, ant.level, mods.damageGlobal) : null;
    const maxHp = antHp(def.hp, ant.level);
    const c1 = sim.nextLevelCost(ant);
    const c10 = sim.upgradeCost(ant.id, 10) ?? c1;
    const refund = ant.spent.mul(BALANCE.sellRefund);
    const capped = ant.level >= BALANCE.levelCapBase;

    return (
      <div data-testid="tile-panel">
        <Panel title={`${t(`ant.${ant.def}.name`)} · ${t('stat.level', { n: ant.level })}`}>
          <div class="abf-row">
            <span class="abf-quote">“{t(`ant.${ant.def}.quote`)}”</span>
            <Button size="sm" onClick={() => onSelectTile(null)}>
              ✕
            </Button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 10px', fontSize: '0.88em' }}>
            {dmg && (
              <span>
                {t('stat.damage')}: <b>{formatNumber(dmg, notation, locale)}</b>
              </span>
            )}
            <span>
              {t('stat.hp')}: <b>{Math.ceil(ant.hp)}/{Math.ceil(maxHp)}</b>
            </span>
            <span>
              {t('stat.range')}: <b>{def.range}</b>
            </span>
            <span>
              {t('stat.rate')}: <b>{(def.rate * mods.attackRate).toFixed(1)}/s</b>
            </span>
            <span style={{ gridColumn: '1 / -1' }}>
              {t('stat.targets')}: <b>{t(`target.${def.targets}`)}</b>
            </span>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <Button size="sm" variant="accent" disabled={capped || s.food.lt(c1)} onClick={() => { sim.upgradeAnt(ant.id, 1); onMutate(); }}>
              +1 ({formatNumber(c1, notation, locale)})
            </Button>
            <Button size="sm" disabled={capped || s.food.lt(c1)} onClick={() => { sim.upgradeAnt(ant.id, 10); onMutate(); }}>
              {t('action.buyN', { n: 10 })} ({formatNumber(c10, notation, locale)})
            </Button>
            <Button size="sm" disabled={capped || s.food.lt(c1)} onClick={() => { sim.upgradeAntMax(ant.id); onMutate(); }}>
              {t('action.buyMax')}
            </Button>
          </div>
          <div class="abf-row">
            <span class="abf-muted">{t('hud.priority')}:</span>
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              {PRIOS.map((p) => (
                <Button key={p} size="sm" variant={ant.prio === p ? 'accent' : 'default'} onClick={() => { sim.setPriority(ant.id, p); onMutate(); }}>
                  {t(`prio.${p}`)}
                </Button>
              ))}
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={() => { sim.sellAnt(ant.id); onSelectTile(null); onMutate(); }}>
            {t('action.sell')} ({t('hud.refund', { n: formatNumber(refund, notation, locale) })})
          </Button>
        </Panel>
      </div>
    );
  }

  if (tile && (isBuildable || isPath)) {
    return (
      <div data-testid="tile-panel">
        <Panel title={`${t('action.place')} (${tile.x},${tile.y})`}>
          <div class="abf-row">
            <span class="abf-muted">{isPath ? t('role.blocker', { n: 3 }) : t('tab.defense')}</span>
            <Button size="sm" onClick={() => onSelectTile(null)}>
              ✕
            </Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {ANTS.filter((a) => (isPath ? !!a.blocker : !a.blocker)).map((a) => {
              const ok = sim.canPlaceAt(tile.x, tile.y, a.id);
              return (
                <Button
                  key={a.id}
                  variant={ok ? 'accent' : 'default'}
                  disabled={!ok}
                  onClick={() => {
                    sim.placeAnt(tile.x, tile.y, a.id);
                    onSelectTile(null);
                    onMutate();
                  }}
                >
                  <span>{t(`ant.${a.id}.name`)}</span>
                  <span style={{ marginLeft: 'auto', fontSize: '0.88em' }}>
                    {a.cost}🍃 · {a.larvae}🥚
                  </span>
                </Button>
              );
            })}
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <Panel title={t('tab.defense')}>
      <span class="abf-muted">{t('hud.tapTile')}</span>
      <span style={{ fontSize: '0.88em' }}>{t('hud.deployed', { n: s.ants.length })}</span>
    </Panel>
  );
}
