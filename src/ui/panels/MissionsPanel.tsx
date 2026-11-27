import { useState } from 'preact/hooks';
import { ACHIEVEMENTS } from '../../data/achievements';
import { MISSION_MAP } from '../../data/missions';
import type { AchievementData } from '../../data/schemas';
import {
  achievementMetricValue,
  canClaimDailyBonus,
  canClaimDailyLogin,
  canRerollDaily,
  claimDailyBonus,
  claimDailyLogin,
  claimDailyMission,
  DAILY_BONUS_GEMS,
  ensureDailyMissions,
  LOGIN_REWARDS,
  rerollDailyMission,
} from '../../core/missions/missions';
import type { Simulation } from '../../core/sim/simulation';
import type { GameSettings } from '../../core/types';
import { t } from '../../i18n';
import { formatDuration, formatNumber } from '../../i18n/format';
import { Button, ProgressBar } from '../components/Primitives';

interface Props {
  sim: Simulation;
  onMutate: () => void;
  notation: GameSettings['notation'];
  locale: GameSettings['locale'];
}

export function achievementLabel(a: AchievementData): string {
  if (a.category === 'secret') return t(`ach.secret.${a.id}`);
  return t(`ach.metric.${a.metric}`, { n: a.target });
}

type SubTab = 'daily' | 'achievements' | 'stats';
type CatFilter = 'all' | AchievementData['category'];

export function MissionsPanel({ sim, onMutate, notation, locale }: Props) {
  const [sub, setSub] = useState<SubTab>('daily');
  const [cat, setCat] = useState<CatFilter>('all');
  const s = sim.state;
  const day = new Date().toISOString().slice(0, 10);
  ensureDailyMissions(s, day);

  const nextLoginReward = LOGIN_REWARDS[s.loginStreak % 7] ?? 5;
  const loginReady = canClaimDailyLogin(s, day);
  const rerollAvail = canRerollDaily(s, day);
  const bonusReady = canClaimDailyBonus(s, day);
  const unlockedSet = new Set(s.unlockedAchievements);

  const filteredAch = cat === 'all' ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.category === cat);
  const enemyKills = Object.entries(s.stats.killsByEnemy).sort((a, b) => b[1] - a[1]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', gap: '4px' }}>
        {(['daily', 'achievements', 'stats'] as SubTab[]).map((id) => (
          <Button key={id} size="sm" variant={sub === id ? 'accent' : 'default'} onClick={() => setSub(id)}>
            {t(`missions.sub.${id}`)}
          </Button>
        ))}
      </div>

      {sub === 'daily' && (
        <>
          {/* Login Diario 7 dias */}
          <div class="abf-panel" style={{ gap: '6px' }}>
            <div class="abf-row">
              <strong>{t('missions.loginTitle', { day: Math.min(7, s.loginStreak + (loginReady ? 1 : 0)) })}</strong>
              {loginReady ? (
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() => {
                    claimDailyLogin(s, day);
                    onMutate();
                  }}
                >
                  {t('missions.loginClaim', { gems: nextLoginReward })}
                </Button>
              ) : (
                <span style={{ fontSize: '0.8em', color: '#9ef58c' }}>{t('missions.loginDone')}</span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
              {LOGIN_REWARDS.map((g, i) => {
                const done = i < s.loginStreak;
                return (
                  <div
                    key={i}
                    style={{
                      textAlign: 'center',
                      padding: '4px 2px',
                      borderRadius: '6px',
                      fontSize: '0.75em',
                      background: done ? 'rgba(116,184,67,0.35)' : 'rgba(255,255,255,0.06)',
                      border: done ? '1px solid #9ef58c' : '1px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    <div>D{i + 1}</div>
                    <b>{g}💎</b>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Missoes Diarias */}
          {s.dailyMissions.map((slot, idx) => {
            const def = MISSION_MAP[slot.id];
            if (!def) return null;
            const ready = !slot.claimed && slot.progress >= def.target;
            const bonus = s.equippedQueen === 'santa' ? 5 : 0;
            return (
              <div key={`${slot.id}-${idx}`} class="abf-panel" style={{ gap: '6px' }}>
                <div class="abf-row">
                  <strong style={{ fontSize: '0.9em' }}>{t(`mission.kind.${def.kind}`, { n: def.target })}</strong>
                  <span style={{ fontSize: '0.82em', color: 'var(--abf-gold)' }}>+{def.reward + bonus}💎</span>
                </div>
                <ProgressBar value={slot.progress} max={def.target} color="#7df56c" label={`${slot.progress}/${def.target}`} />
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                  {!slot.claimed && rerollAvail && (
                    <Button
                      size="sm"
                      onClick={() => {
                        rerollDailyMission(s, idx, day);
                        onMutate();
                      }}
                    >
                      {t('missions.reroll')}
                    </Button>
                  )}
                  {slot.claimed ? (
                    <span style={{ fontSize: '0.8em', color: '#9ef58c', fontWeight: 700 }}>{t('missions.claimed')}</span>
                  ) : (
                    <Button
                      size="sm"
                      variant={ready ? 'accent' : 'default'}
                      disabled={!ready}
                      onClick={() => {
                        claimDailyMission(s, idx, day);
                        onMutate();
                      }}
                    >
                      {t('missions.claim', { gems: def.reward + bonus })}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}

          <Button
            variant={bonusReady ? 'accent' : 'default'}
            disabled={!bonusReady}
            onClick={() => {
              claimDailyBonus(s, day);
              onMutate();
            }}
          >
            {s.dailyBonusClaimed ? `✓ ${t('missions.claimed')}` : t('missions.dailyBonus', { gems: DAILY_BONUS_GEMS })}
          </Button>
        </>
      )}

      {sub === 'achievements' && (
        <>
          <div style={{ fontSize: '0.85em', color: 'var(--abf-gold)', fontWeight: 700 }}>
            {s.unlockedAchievements.length}/{ACHIEVEMENTS.length}
          </div>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {(['all', 'combat', 'economy', 'colony', 'war', 'collection', 'secret'] as CatFilter[]).map((c) => (
              <Button key={c} size="sm" variant={cat === c ? 'accent' : 'default'} onClick={() => setCat(c)}>
                {t(`ach.cat.${c}`)}
              </Button>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {filteredAch.map((a) => {
              const done = unlockedSet.has(a.id);
              const val = Math.min(a.target, Math.floor(achievementMetricValue(s, a.metric)));
              return (
                <div
                  key={a.id}
                  class="abf-panel"
                  style={{
                    gap: '4px',
                    borderColor: done ? 'var(--abf-gold)' : undefined,
                    opacity: done ? 1 : 0.88,
                  }}
                >
                  <div class="abf-row">
                    <span style={{ fontSize: '0.86em', fontWeight: 700 }}>
                      {done ? '🏆 ' : ''}
                      {achievementLabel(a)}
                    </span>
                    <span style={{ fontSize: '0.8em', color: 'var(--abf-gold)' }}>+{a.reward}💎</span>
                  </div>
                  <ProgressBar value={done ? a.target : val} max={a.target} color={done ? '#ffd24d' : '#65c4ff'} label={`${done ? a.target : val}/${a.target}`} />
                </div>
              );
            })}
          </div>
        </>
      )}

      {sub === 'stats' && (
        <div class="abf-panel" style={{ gap: '6px', fontSize: '0.88em' }}>
          <div class="abf-row">
            <span>{t('stats.playTime')}</span>
            <b>{formatDuration(s.stats.playTimeSec)}</b>
          </div>
          <div class="abf-row">
            <span>{t('stats.totalFood')}</span>
            <b>{formatNumber(s.stats.totalFoodEarned, notation, locale)}</b>
          </div>
          <div class="abf-row">
            <span>{t('stats.maxWave')}</span>
            <b>{s.maxWave}</b>
          </div>
          <div class="abf-row">
            <span>{t('stats.totalKills')}</span>
            <b>{s.kills}</b>
          </div>
          <div class="abf-row">
            <span>{t('stats.bosses')}</span>
            <b>{s.stats.bossesKilled}</b>
          </div>
          <div class="abf-row">
            <span>{t('stats.swarms')}</span>
            <b>{s.swarms}</b>
          </div>
          <div class="abf-row">
            <span>{t('stats.warWins')}</span>
            <b>{s.stats.warWins}</b>
          </div>
          <div class="abf-row">
            <span>{t('stats.crumbs')}</span>
            <b>{s.stats.crumbsCollected}</b>
          </div>
          {enemyKills.length > 0 && (
            <>
              <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.12)', margin: '4px 0' }} />
              <strong style={{ fontSize: '0.9em' }}>{t('stats.byEnemy')}</strong>
              {enemyKills.slice(0, 12).map(([id, cnt]) => (
                <div key={id} class="abf-row" style={{ fontSize: '0.9em' }}>
                  <span>{t(`enemy.${id}.name`)}</span>
                  <b>{cnt}</b>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
