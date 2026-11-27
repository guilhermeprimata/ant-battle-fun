import type { Simulation } from '../../core/sim/simulation';
import { ANTS } from '../../data/ants';
import { t } from '../../i18n';
import { Panel } from '../components/Primitives';

export function AntsPanel({ sim }: { sim: Simulation }) {
  return (
    <div data-testid="ants-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {ANTS.map((a) => {
        const deployed = sim.state.ants.filter((x) => x.def === a.id).length;
        return (
          <Panel key={a.id} title={`${t(`ant.${a.id}.name`)} (${t('hud.deployed', { n: deployed })})`}>
            <span class="abf-quote">“{t(`ant.${a.id}.quote`)}”</span>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '0.84em' }}>
              <span>{t('stat.cost')}: {a.cost}🍃 / {a.larvae}🥚</span>
              {a.damage > 0 && <span>{t('stat.damage')}: {a.damage}</span>}
              <span>{t('stat.hp')}: {a.hp}</span>
              <span>{t('stat.range')}: {a.range}</span>
              {a.blocker && <span>{t('role.blocker', { n: a.blockCount ?? 1 })}</span>}
              {a.aoe && <span>{t('role.aoe', { r: a.aoe })}</span>}
              {a.heal && <span>{t('role.healer', { n: a.heal.perSec })}</span>}
              {a.summon && <span>{t('role.summon', { n: a.summon.count })}</span>}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
