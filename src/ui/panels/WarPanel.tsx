import { useState } from 'preact/hooks';
import { computeModifiers } from '../../core/economy/modifiers';
import type { Simulation } from '../../core/sim/simulation';
import {
  applyWarResult,
  canRematch,
  equipTrophy,
  hordeCapacity,
  hordeUsed,
  recommendedHorde,
  trainHordeUnit,
  trainUnitCost,
  WarBattle,
  type WarResult,
} from '../../core/war/war';
import { ANTS } from '../../data/ants';
import { BIOMES } from '../../data/biomes';
import { RIVALS, TROPHY_MAP } from '../../data/rivals';
import type { RivalData } from '../../data/schemas';
import { formatNumber, type Notation } from '../../i18n/format';
import { t } from '../../i18n';
import { sceneBus } from '../../render/DefenseScene';
import { Button, Modal, Panel, ProgressBar } from '../components/Primitives';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function WarPanel({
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
  const [sub, setSub] = useState<'rivals' | 'horde' | 'trophies'>('rivals');
  const [biomeFilter, setBiomeFilter] = useState<string>('garden');
  const [battle, setBattle] = useState<WarBattle | null>(null);
  const [lastResult, setLastResult] = useState<WarResult | null>(null);
  const [notice, setNotice] = useState('');

  const s = sim.state;
  const mods = computeModifiers(s);
  const cap = hordeCapacity(s);
  const used = hordeUsed(s.hordeRoster);
  const totalStars = Object.values(s.territoryStars).reduce((a, b) => a + b, 0);
  const territoryPct = Math.round((s.territories.length * 3 + totalStars) * (1 + 0.1 * (s.research.war_territory ?? 0)));

  const startBattle = (rival: RivalData) => {
    if (used <= 0) {
      setNotice(t('war.needHorde'));
      return;
    }
    setNotice('');
    const b = new WarBattle(rival, s.hordeRoster, s, s.seed + s.tick + rival.unlockWave);
    setBattle(b);
    sceneBus.setView('war');
    sceneBus.setWarBattle(b, () => {
      const applied = applyWarResult(s, b.result(), todayKey());
      setLastResult(applied);
      setBattle(null);
      sceneBus.setWarBattle(null);
      sceneBus.setView('defense');
      onMutate();
    });
    onMutate();
  };

  if (battle) {
    const remTime = Math.max(0, Math.ceil(battle.maxTime - battle.elapsed));
    return (
      <div data-testid="war-battle-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <Panel title={t(`rival.${battle.rival.id}`)}>
          <ProgressBar
            value={battle.hallHp}
            max={battle.hallMaxHp}
            color="#ff4d4d"
            label={`${t('war.hallHp')}: ${Math.ceil(battle.hallHp)}/${Math.ceil(battle.hallMaxHp)}`}
          />
          <div class="abf-row" style={{ fontSize: '0.88em' }}>
            <span>{t('war.timer', { s: remTime })}</span>
            <span>⚡ {Math.floor(battle.energy)}%</span>
          </div>
          <Button size="sm" variant="accent" disabled={!battle.hasReserveWaves()} onClick={() => { battle.releaseWave(); onMutate(); }}>
            {t('war.reinforce')}
          </Button>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <Button size="sm" disabled={battle.energy < 50} onClick={() => { battle.castAbility('acidRain'); onMutate(); }}>
              ☔ {t('ability.acidRain')} (50%)
            </Button>
            <Button size="sm" disabled={battle.energy < 50} onClick={() => { battle.castAbility('frenzy'); onMutate(); }}>
              ⚡ {t('ability.frenzy')} (50%)
            </Button>
            <Button size="sm" disabled={battle.energy < 40} onClick={() => { battle.castAbility('retreat'); onMutate(); }}>
              💨 {t('war.retreat')} (40%)
            </Button>
          </div>
        </Panel>
      </div>
    );
  }

  const rivals = RIVALS.filter((r) => r.biomeId === biomeFilter);
  const firstUnlocked = rivals.find((r) => s.maxWave >= r.unlockWave) ?? RIVALS[0]!;
  const today = todayKey();

  return (
    <div data-testid="war-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <Panel title={t('tab.war')}>
        <span style={{ fontSize: '0.88em', color: '#9ef58c' }}>
          {t('war.territories', { n: s.territories.length, pct: territoryPct })}
        </span>
        <div style={{ display: 'flex', gap: '4px' }}>
          {(['rivals', 'horde', 'trophies'] as const).map((k) => (
            <Button key={k} size="sm" variant={sub === k ? 'accent' : 'default'} onClick={() => setSub(k)}>
              {t(`war.sub.${k}`)}
            </Button>
          ))}
        </div>
      </Panel>

      {notice && <span style={{ color: '#ffd23f', fontSize: '0.86em', fontWeight: 700 }}>{notice}</span>}

      {sub === 'rivals' && (
        <>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {BIOMES.map((b) => (
              <Button key={b.id} size="sm" variant={biomeFilter === b.id ? 'accent' : 'default'} onClick={() => setBiomeFilter(b.id)}>
                {t(`biome.${b.id}`)}
              </Button>
            ))}
          </div>
          {rivals.map((r) => {
            const unlocked = s.maxWave >= r.unlockWave;
            const conquered = s.territories.includes(r.id);
            const stars = s.territoryStars[r.id] ?? 0;
            const rematchOk = canRematch(s, r.id, today);
            return (
              <div key={r.id} class="abf-panel" style={{ gap: '4px' }}>
                <div class="abf-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        background: `#${r.portraitColor.toString(16).padStart(6, '0')}`,
                        border: '2px solid #fff',
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <strong style={{ fontSize: '0.9em' }}>{t(`rival.${r.id}`)}</strong>
                      <div class="abf-muted">
                        {'⭐'.repeat(stars)}{'☆'.repeat(3 - stars)} · ⚡{formatNumber(r.power, notation, locale)}
                      </div>
                    </div>
                  </div>
                  {!unlocked ? (
                    <span class="abf-muted">{t('hud.lockedWave', { n: r.unlockWave })}</span>
                  ) : (
                    <Button
                      size="sm"
                      variant={conquered ? 'default' : 'accent'}
                      disabled={conquered && !rematchOk}
                      onClick={() => startBattle(r)}
                    >
                      {conquered ? (rematchOk ? t('war.rematch') : t('war.rematchDone')) : t('war.attack')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </>
      )}

      {sub === 'horde' && (
        <>
          <Panel title={t('war.capacity', { used, cap })}>
            <Button
              size="sm"
              variant="accent"
              onClick={() => {
                const rec = recommendedHorde(firstUnlocked, s);
                for (const [id, want] of Object.entries(rec)) {
                  const have = s.hordeRoster[id] ?? 0;
                  if (want > have) trainHordeUnit(s, id, want - have);
                }
                onMutate();
              }}
            >
              ✨ {t('war.recommended')}
            </Button>
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              {[0, 1, 2].map((pi) => (
                <div key={pi} style={{ display: 'flex', gap: '2px' }}>
                  <Button
                    size="sm"
                    onClick={() => {
                      s.hordePresets[pi] = { ...s.hordeRoster };
                      onMutate();
                    }}
                  >
                    {t('war.presetSave', { n: pi + 1 })}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      const p = s.hordePresets[pi] ?? {};
                      for (const [id, want] of Object.entries(p)) {
                        const have = s.hordeRoster[id] ?? 0;
                        if (want > have) trainHordeUnit(s, id, want - have);
                      }
                      onMutate();
                    }}
                  >
                    {t('war.presetLoad', { n: pi + 1 })}
                  </Button>
                </div>
              ))}
            </div>
          </Panel>
          {ANTS.map((a) => {
            const count = s.hordeRoster[a.id] ?? 0;
            const cost = trainUnitCost(a.id, s);
            const can = used + a.larvae <= cap && s.food.gte(cost);
            return (
              <div key={a.id} class="abf-panel" style={{ gap: '4px' }}>
                <div class="abf-row">
                  <span>
                    <b>{t(`ant.${a.id}.name`)}</b> ×{count} ({a.larvae}🥚)
                  </span>
                  <Button size="sm" variant={can ? 'accent' : 'default'} disabled={!can} onClick={() => { trainHordeUnit(s, a.id, 1); onMutate(); }}>
                    +1 (🍃{formatNumber(cost, notation, locale)})
                  </Button>
                </div>
              </div>
            );
          })}
        </>
      )}

      {sub === 'trophies' && (
        <Panel title={t('war.trophiesSlots', { n: s.equippedTrophies.length, max: mods.trophySlots })}>
          {s.trophies.length === 0 ? (
            <span class="abf-muted">—</span>
          ) : (
            s.trophies.map((tid) => {
              const tr = TROPHY_MAP[tid];
              if (!tr) return null;
              const eq = s.equippedTrophies.includes(tid);
              return (
                <div key={tid} class="abf-row">
                  <span>
                    🏆 {t(`trophy.stat.${tr.stat}`, { pct: Math.round(tr.bonus * 100) })}
                  </span>
                  <Button size="sm" variant={eq ? 'accent' : 'default'} onClick={() => { equipTrophy(s, tid); onMutate(); }}>
                    {eq ? t('war.unequip') : t('war.equip')}
                  </Button>
                </div>
              );
            })
          )}
        </Panel>
      )}

      {lastResult && (
        <Modal title={lastResult.won ? t('war.victory') : t('war.defeat')} onClose={() => setLastResult(null)}>
          <div style={{ fontSize: '1.3em', textAlign: 'center' }}>
            {'⭐'.repeat(lastResult.stars)}{'☆'.repeat(3 - lastResult.stars)}
          </div>
          <span>{t('war.survivors', { n: lastResult.survived, total: lastResult.initialCount })}</span>
          {lastResult.gemsGained > 0 && <span>💎 +{lastResult.gemsGained}</span>}
          {lastResult.foodGained.gt(0) && <span>🍃 +{formatNumber(lastResult.foodGained, notation, locale)}</span>}
          {lastResult.trophyId && <span>🏆 Troféu conquistado!</span>}
          <Button variant="accent" onClick={() => setLastResult(null)}>
            {t('action.close')}
          </Button>
        </Modal>
      )}
    </div>
  );
}
