import { useState } from 'preact/hooks';
import type { Simulation } from '../../core/sim/simulation';
import { BALANCE } from '../../data/balance';
import { CHAMBERS } from '../../data/chambers';
import { formatNumber, type Notation } from '../../i18n/format';
import { t } from '../../i18n';
import { Button, Panel, ProgressBar } from '../components/Primitives';

export function ColonyPanel({
  sim,
  onMutate,
  notation,
  locale,
}: {
  sim: Simulation;
  onMutate: () => void;
  notation: Notation;
  locale: string;
}) {
  const [bulk, setBulk] = useState<1 | 10>(1);
  const s = sim.state;
  const idle = sim.idleRate();
  const remLarva = Math.max(0, Math.ceil(BALANCE.larvaIntervalSec - s.larvaTimer));

  return (
    <div data-testid="colony-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <Panel title={t('tab.colony')}>
        <div class="abf-row">
          <span>
            🍃 <b>{t('colony.idleRate', { rate: formatNumber(idle, notation, locale) })}</b>
          </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {([1, 10] as const).map((b) => (
              <Button key={b} size="sm" variant={bulk === b ? 'accent' : 'default'} onClick={() => setBulk(b)}>
                x{b}
              </Button>
            ))}
          </div>
        </div>
        {s.larvae < s.larvaeMax && (
          <ProgressBar value={s.larvaTimer} max={BALANCE.larvaIntervalSec} color="#ffe8c2" label={t('colony.larvaNext', { s: remLarva })} />
        )}
      </Panel>
      {CHAMBERS.map((ch) => {
        const lvl = s.chambers[ch.id];
        const cost = sim.chamberCost(ch.id, bulk);
        const capped = ch.maxLevel !== undefined && lvl >= ch.maxLevel;
        const can = !capped && s.food.gte(sim.chamberCost(ch.id, 1));
        return (
          <div key={ch.id} class="abf-panel" style={{ gap: '4px' }}>
            <div class="abf-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <img
                  src={`./assets/colony/prop_${ch.id}.webp`}
                  alt=""
                  width={30}
                  height={30}
                  aria-hidden="true"
                  style={{ width: '30px', height: '30px', objectFit: 'contain', flexShrink: 0 }}
                />
                <strong>
                  {t(`chamber.${ch.id}.name`)} · {t('stat.level', { n: lvl })}
                </strong>
              </div>
              <Button size="sm" variant={can ? 'accent' : 'default'} disabled={!can} onClick={() => { sim.buyChamber(ch.id, bulk); onMutate(); }}>
                {capped ? 'MAX' : `🍃 ${formatNumber(cost, notation, locale)}`}
              </Button>
            </div>
            <span class="abf-muted">{t(`chamber.${ch.id}.desc`)}</span>
          </div>
        );
      })}
    </div>
  );
}
