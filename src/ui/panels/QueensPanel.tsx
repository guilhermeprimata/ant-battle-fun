import { useState } from 'preact/hooks';
import { equipQueen, equipSkin } from '../../core/shop/shop';
import type { Simulation } from '../../core/sim/simulation';
import { QUEENS } from '../../data/queens';
import { SKIN_MAP } from '../../data/skins';
import type { SkinData } from '../../data/schemas';
import { t } from '../../i18n';
import { Button, Panel } from '../components/Primitives';

export function skinDisplayName(sk: SkinData): string {
  if (sk.kind === 'ant') {
    const style = sk.id.split('_').pop()!;
    return `${t(`ant.${sk.target}.name`)} — ${t(`skin.style.${style}`)}`;
  }
  return t(`skin.${sk.id}`);
}

export function QueensPanel({ sim, onMutate }: { sim: Simulation; onMutate: () => void }) {
  const [sub, setSub] = useState<'collection' | 'wardrobe'>('collection');
  const s = sim.state;

  return (
    <div data-testid="queens-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <Panel title={t('tab.queens')}>
        <div style={{ display: 'flex', gap: '6px' }}>
          <Button size="sm" variant={sub === 'collection' ? 'accent' : 'default'} onClick={() => setSub('collection')}>
            👑 {t('queens.sub.collection')} ({s.ownedQueens.length}/{QUEENS.length})
          </Button>
          <Button size="sm" variant={sub === 'wardrobe' ? 'accent' : 'default'} onClick={() => setSub('wardrobe')}>
            🎨 {t('queens.sub.wardrobe')} ({s.ownedSkins.length})
          </Button>
        </div>
      </Panel>

      {sub === 'collection' &&
        QUEENS.map((q) => {
          const owned = s.ownedQueens.includes(q.id);
          const equipped = s.equippedQueen === q.id;
          return (
            <div key={q.id} class="abf-panel" style={{ gap: '4px', opacity: owned ? 1 : 0.65 }}>
              <div class="abf-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: `#${q.color.toString(16).padStart(6, '0')}`,
                      border: `2.5px solid #${q.crownColor.toString(16).padStart(6, '0')}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '12px',
                      flexShrink: 0,
                    }}
                  >
                    👑
                  </span>
                  <div>
                    <strong style={{ fontSize: '0.9em' }}>{t(`queen.${q.id}.name`)}</strong>
                    <div class="abf-muted">{t(`rarity.${q.rarity}`)}</div>
                  </div>
                </div>
                {owned ? (
                  <Button size="sm" variant={equipped ? 'accent' : 'default'} disabled={equipped} onClick={() => { equipQueen(s, q.id); onMutate(); }}>
                    {equipped ? t('queens.equipped') : t('queens.equip')}
                  </Button>
                ) : (
                  <span class="abf-muted">
                    {q.unlockWave ? t('hud.lockedWave', { n: q.unlockWave }) : q.eventId ? t('queens.lockedEvent') : t('queens.lockedShop')}
                  </span>
                )}
              </div>
              <span class="abf-muted">{t(`queen.${q.id}.aura`)}</span>
            </div>
          );
        })}

      {sub === 'wardrobe' && (
        <div data-testid="wardrobe-panel" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {s.ownedSkins.length === 0 ? (
            <Panel>
              <span class="abf-muted">{t('shop.noSkins')}</span>
            </Panel>
          ) : (
            s.ownedSkins.map((sid) => {
              const sk = SKIN_MAP[sid];
              if (!sk) return null;
              const equipped =
                (sk.kind === 'ant' && s.equippedSkins[sk.target] === sid) ||
                (sk.kind === 'queen' && s.equippedSkins.queen === sid) ||
                (sk.kind === 'theme' && s.equippedTheme === sid) ||
                (sk.kind === 'proj' && s.equippedProjFx === sid);
              return (
                <div key={sid} class="abf-panel" style={{ gap: '4px' }}>
                  <div class="abf-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '4px',
                          background: `#${sk.color.toString(16).padStart(6, '0')}`,
                          border: '1.5px solid #fff',
                          display: 'inline-block',
                        }}
                      />
                      <span style={{ fontWeight: 700, fontSize: '0.88em' }}>{skinDisplayName(sk)}</span>
                    </div>
                    <Button size="sm" variant={equipped ? 'accent' : 'default'} disabled={equipped} onClick={() => { equipSkin(s, sid); onMutate(); }}>
                      {equipped ? t('queens.equipped') : t('queens.equip')}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
