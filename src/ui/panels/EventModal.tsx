import { useState } from 'preact/hooks';
import { EVENT_MAP } from '../../data/events';
import { buyEventShopItem, claimEventMilestone } from '../../core/events/events';
import type { Simulation } from '../../core/sim/simulation';
import { t } from '../../i18n';
import { Button, Modal, ProgressBar } from '../components/Primitives';

export function EventModal({ sim, onClose, onMutate }: { sim: Simulation; onClose: () => void; onMutate: () => void }) {
  const [sub, setSub] = useState<'track' | 'shop'>('track');
  const s = sim.state;
  const ev = EVENT_MAP[s.activeEventId];
  if (!ev) return null;
  const bal = s.eventCurrency[ev.id] ?? 0;
  const prog = s.eventProgress[ev.id] ?? 0;
  const claimed = new Set(s.eventClaimedMilestones[ev.id] ?? []);
  const bought = new Set(s.eventShopBought[ev.id] ?? []);

  return (
    <Modal title={`${ev.currencyIcon} ${t(`event.${ev.id}.name`)}`} onClose={onClose}>
      <div class="abf-row">
        <span class="abf-muted">{t('event.bossNote')}</span>
        <strong style={{ color: 'var(--abf-gold)' }}>
          {ev.currencyIcon} {bal}
        </strong>
      </div>
      <div style={{ display: 'flex', gap: '6px' }}>
        <Button size="sm" variant={sub === 'track' ? 'accent' : 'default'} onClick={() => setSub('track')}>
          {t('event.sub.track')}
        </Button>
        <Button size="sm" variant={sub === 'shop' ? 'accent' : 'default'} onClick={() => setSub('shop')}>
          {t('event.sub.shop')}
        </Button>
      </div>

      {sub === 'track' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {ev.milestones.map((m) => {
            const done = claimed.has(m.step);
            const ready = !done && prog >= m.target;
            const rewardLabel =
              m.rewardKind === 'queen' && m.queenId ? `👑 ${t(`queen.${m.queenId}.name`)}` : `+${m.amount}💎`;
            return (
              <div key={m.step} class="abf-panel" style={{ gap: '4px' }}>
                <div class="abf-row">
                  <span>
                    #{m.step} · {rewardLabel}
                  </span>
                  {done ? (
                    <span style={{ color: '#9ef58c', fontSize: '0.82em', fontWeight: 700 }}>{t('missions.claimed')}</span>
                  ) : (
                    <Button
                      size="sm"
                      variant={ready ? 'accent' : 'default'}
                      disabled={!ready}
                      onClick={() => {
                        claimEventMilestone(s, ev.id, m.step);
                        onMutate();
                      }}
                    >
                      {t('offline.collect')}
                    </Button>
                  )}
                </div>
                <ProgressBar value={Math.min(prog, m.target)} max={m.target} color="#ffd24d" label={`${Math.min(prog, m.target)}/${m.target}`} />
              </div>
            );
          })}
        </div>
      )}

      {sub === 'shop' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {ev.shop.map((item) => {
            const owned = item.kind !== 'timeskip' && bought.has(item.id);
            const label =
              item.kind === 'queen' && item.queenId
                ? `👑 ${t(`queen.${item.queenId}.name`)}`
                : item.kind === 'gems'
                  ? `+${item.gems}💎`
                  : t('event.timeskip2h');
            return (
              <div key={item.id} class="abf-panel">
                <div class="abf-row">
                  <strong>{label}</strong>
                  {owned ? (
                    <span style={{ color: '#9ef58c', fontSize: '0.82em' }}>{t('shop.owned')}</span>
                  ) : (
                    <Button
                      size="sm"
                      variant={bal >= item.cost ? 'accent' : 'default'}
                      disabled={bal < item.cost}
                      onClick={() => {
                        buyEventShopItem(s, ev.id, item.id);
                        onMutate();
                      }}
                    >
                      {ev.currencyIcon} {item.cost}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
