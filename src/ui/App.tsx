import './styles.css';
import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { ACHIEVEMENTS } from '../data/achievements';
import { BALANCE } from '../data/balance';
import { EVENT_MAP } from '../data/events';
import type { OfflineReport } from '../core/offline/offline';
import { formatDuration, formatNumber } from '../i18n/format';
import { locale, t } from '../i18n';
import { applySwUpdate, swUpdateReady } from '../platform/pwa';
import { rewardProvider } from '../platform/rewards';
import { sceneBus } from '../render/DefenseScene';
import type { Simulation } from '../core/sim/simulation';
import type { Pt } from '../core/types';
import { Icon } from './components/Icon';
import { BottomSheet, Button, Modal, ProgressBar, ResourceCounter } from './components/Primitives';
import { TitleScreen } from './components/TitleScreen';
import { TutorialOverlay } from './components/TutorialOverlay';
import { AntsPanel } from './panels/AntsPanel';
import { ColonyPanel } from './panels/ColonyPanel';
import { DefensePanel } from './panels/DefensePanel';
import { EventModal } from './panels/EventModal';
import { achievementLabel, MissionsPanel } from './panels/MissionsPanel';
import { QueensPanel } from './panels/QueensPanel';
import { ResearchPanel } from './panels/ResearchPanel';
import { SettingsModal } from './panels/SettingsModal';
import { ShopPanel } from './panels/ShopPanel';
import { WarPanel } from './panels/WarPanel';

type TabId = 'defense' | 'colony' | 'ants' | 'war' | 'research' | 'queens' | 'shop' | 'missions';

const selectedTile = signal<Pt | null>(null);
const placementBrush = signal<string | null>(null);
const activeTab = signal<TabId>('defense');
const uiTick = signal(0);

function getSim(): Simulation | undefined {
  return (window as unknown as { __abf?: { debug?: { sim?: Simulation } } }).__abf?.debug?.sim;
}

const LOCKED_TABS: TabId[] = [];

function RadialRing({ pct }: { pct: number }) {
  const r = 10;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r={r} fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="3" />
      <circle
        cx="12"
        cy="12"
        r={r}
        fill="none"
        stroke="#7df56c"
        stroke-width="3"
        stroke-dasharray={String(c)}
        stroke-dashoffset={String(off)}
        transform="rotate(-90 12 12)"
      />
    </svg>
  );
}

function shouldShowTitleOnBoot(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return (
    params.has('title') ||
    (!params.has('reset') && !params.has('demo') && !params.has('stress') && !params.has('event') && !params.has('lang') && !params.has('tutorial'))
  );
}

export function App() {
  const [showTitle, setShowTitle] = useState(shouldShowTitleOnBoot);
  const [defeatInfo, setDefeatInfo] = useState<{ failedWave: number; fellTo: number } | null>(null);
  const [sheetCollapsed, setSheetCollapsed] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showEvent, setShowEvent] = useState(false);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(() => sceneBus.pendingOffline);
  const [biomeBanner, setBiomeBanner] = useState<string | null>(null);
  const [swarmBanner, setSwarmBanner] = useState<string | null>(null);
  const [achToast, setAchToast] = useState<{ id: string; gems: number } | null>(null);
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 900 : false));

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 900);
    window.addEventListener('resize', onResize);
    sceneBus.onTileTap = (pt) => {
      selectedTile.value = pt;
      activeTab.value = 'defense';
      sceneBus.setView('defense');
      setSheetCollapsed(false);
    };
    sceneBus.onBrushChanged = (antId) => {
      placementBrush.value = antId;
      uiTick.value++;
    };
    sceneBus.onTick = () => {
      uiTick.value++;
    };
    sceneBus.onOfflineReport = (r) => {
      setOfflineReport(r);
    };
    sceneBus.onBiomeBanner = (bId) => {
      setBiomeBanner(bId);
      setTimeout(() => setBiomeBanner((cur) => (cur === bId ? null : cur)), 3200);
    };
    sceneBus.onAchievement = (id, gems) => {
      setAchToast({ id, gems });
      setTimeout(() => setAchToast((cur) => (cur?.id === id ? null : cur)), 3500);
    };
    sceneBus.onQueenDefeated = (failedWave, fellTo) => {
      setDefeatInfo({ failedWave, fellTo });
    };
    if (sceneBus.showTitleInitially) setShowTitle(true);
    if (sceneBus.pendingOffline) {
      setOfflineReport(sceneBus.pendingOffline);
      sceneBus.pendingOffline = null;
    }
    const onKey = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const cur = getSim();
      if (!cur) return;
      if (ev.code === 'Space') {
        ev.preventDefault();
        cur.setSpeed(cur.state.speed === 0 ? 1 : 0);
        uiTick.value++;
      } else if (ev.key === '1' || ev.key === '2' || (ev.key === '3' && cur.modifiers().speed3Unlocked)) {
        cur.setSpeed(Number(ev.key));
        uiTick.value++;
      } else if (ev.key === 'q' || ev.key === 'Q') {
        if (cur.castAcidRain()) uiTick.value++;
      } else if (ev.key === 'r' || ev.key === 'R') {
        if (cur.state.farm) {
          cur.retryWaveInstant();
          setDefeatInfo(null);
          uiTick.value++;
        }
      } else if (ev.key === 'Escape') {
        setShowSettings(false);
        setShowEvent(false);
        if (placementBrush.value) {
          placementBrush.value = null;
          sceneBus.setBrush(null);
          uiTick.value++;
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  void uiTick.value;
  const loc = locale.value;
  const sim = getSim();
  const s = sim?.state;
  const tab = activeTab.value;
  const notation = s?.settings.notation ?? 'suffix';
  const reduceMotion = s?.settings.reduceMotion ?? false;
  const uiScale = (s?.settings.uiScale ?? 100) / 100;
  const idleRate = sim ? sim.idleRate() : null;

  const selectTab = (id: TabId) => {
    if (LOCKED_TABS.includes(id)) return;
    activeTab.value = id;
    setSheetCollapsed(false);
    if (id !== 'defense' && placementBrush.value) {
      placementBrush.value = null;
      sceneBus.setBrush(null);
    }
    sceneBus.setView(id === 'colony' ? 'colony' : 'defense');
  };

  const mutate = () => {
    uiTick.value++;
  };

  const body =
    sim && s ? (
      tab === 'colony' ? (
        <ColonyPanel sim={sim} onMutate={mutate} notation={notation} locale={loc} />
      ) : tab === 'ants' ? (
        <AntsPanel sim={sim} />
      ) : tab === 'war' ? (
        <WarPanel sim={sim} onMutate={mutate} notation={notation} locale={loc} />
      ) : tab === 'queens' ? (
        <QueensPanel sim={sim} onMutate={mutate} />
      ) : tab === 'shop' ? (
        <ShopPanel sim={sim} onMutate={mutate} />
      ) : tab === 'missions' ? (
        <MissionsPanel sim={sim} onMutate={mutate} notation={notation} locale={loc} />
      ) : tab === 'research' ? (
        <ResearchPanel
          sim={sim}
          onMutate={mutate}
          notation={notation}
          locale={loc}
          onSwarmDone={(g) => {
            setSwarmBanner(g);
            setTimeout(() => setSwarmBanner(null), 3500);
          }}
        />
      ) : (
        <DefensePanel
          sim={sim}
          tile={selectedTile.value}
          brushAnt={placementBrush.value}
          onSelectBrush={(antId) => {
            placementBrush.value = antId;
            if (antId) selectedTile.value = null;
            sceneBus.setBrush(antId);
            mutate();
          }}
          onSelectTile={(pt) => (selectedTile.value = pt)}
          onMutate={mutate}
          notation={notation}
          locale={loc}
        />
      )
    ) : null;

  if (showTitle) {
    return (
      <div
        class={`abf-root ${reduceMotion ? 'reduce-motion' : ''} ${s?.settings.colorblind ? 'colorblind' : ''}`}
        style={{ '--abf-scale': String(uiScale) } as Record<string, string>}
      >
        <TitleScreen
          hasSave={sceneBus.hasExistingSave}
          onPlay={() => {
            setShowTitle(false);
            mutate();
          }}
          onNewGame={(withTutorial = false) => {
            sceneBus.startNewGame(withTutorial);
            setShowTitle(false);
            mutate();
          }}
          onOpenOptions={() => setShowSettings(true)}
        />
        {showSettings && sim && <SettingsModal sim={sim} onClose={() => setShowSettings(false)} onMutate={mutate} />}
      </div>
    );
  }

  return (
    <div
      class={`abf-root ${reduceMotion ? 'reduce-motion' : ''} ${s?.settings.colorblind ? 'colorblind' : ''}`}
      style={{ '--abf-scale': String(uiScale) } as Record<string, string>}
    >
      {/* HUD superior */}
      <header class="abf-hud">
        <strong style={{ color: 'var(--abf-gold)', fontSize: '1.05em', marginRight: '4px' }}>{t('app.title')}</strong>
        {s && sim && (
          <>
            <div class="abf-res-group">
              <span class="abf-pill" title={t('res.food')}>
                <Icon name="food" />
                <ResourceCounter value={s.food} notation={notation} locale={loc} reduceMotion={reduceMotion} />
                {idleRate && idleRate.gt(0) && (
                  <span style={{ color: '#9ef58c', fontSize: '0.82em' }}>+{formatNumber(idleRate, notation, loc)}/s</span>
                )}
              </span>
              <span class="abf-pill" title={t('res.larvae')}>
                <Icon name="larvae" />
                {sim.larvaeAvailable()}/{s.larvaeMax}
              </span>
              <span class="abf-pill" title={t('res.pheromone')}>
                <Icon name="pheromone" />
                {formatNumber(s.pheromone, notation, loc)}
              </span>
              <span class="abf-pill" title={t('res.gems')}>
                <Icon name="gems" />
                {s.gems}
              </span>
            </div>

            <div class="abf-pill" style={{ gap: '8px' }}>
              <Icon name="queen" />
              <ProgressBar
                value={s.queenHp}
                max={s.queenMaxHp}
                color="#e85b48"
                label={`${Math.ceil(s.queenHp)}/${Math.ceil(s.queenMaxHp)}`}
              />
            </div>

            <span class="abf-pill">
              {t(`biome.${s.biomeId}`)} · {t('hud.wave', { n: s.wave })}
            </span>
            {s.abyssMutators.length > 0 && (
              <span class="abf-pill" style={{ borderColor: '#d08aff', color: '#f3d9ff' }}>
                🌀 {s.abyssMutators.map((m) => t(`mutator.${m}`)).join(' · ')}
              </span>
            )}
            {s.counterAttackRivalId && (
              <span class="abf-pill" style={{ borderColor: '#ff5252', color: '#ffb3b3' }}>
                ⚔️ {t('war.counterAttack')}
              </span>
            )}
            {s.activeEventId && EVENT_MAP[s.activeEventId] && (
              <Button
                size="sm"
                variant="accent"
                onClick={() => setShowEvent(true)}
              >
                {EVENT_MAP[s.activeEventId]!.currencyIcon} {t(`event.${s.activeEventId}.name`)} ({s.eventCurrency[s.activeEventId] ?? 0})
              </Button>
            )}

            <div class="abf-hud-controls">
              {s.farm && (
                <Button size="sm" variant="accent" onClick={() => { sim.advanceFromFarm(); mutate(); }}>
                  {t('hud.advance')}
                </Button>
              )}
              <Button
                size="sm"
                variant={s.speed === 0 ? 'accent' : 'default'}
                onClick={() => { sim.setSpeed(s.speed === 0 ? 1 : 0); mutate(); }}
              >
                <Icon name={s.speed === 0 ? 'play' : 'pause'} size={14} />
                {s.speed === 0 ? t('hud.resume') : t('hud.pause')}
              </Button>
              {[1, 2, 3].map((spd) => {
                const locked = spd === 3 && !sim.modifiers().speed3Unlocked;
                return (
                  <Button
                    key={spd}
                    size="sm"
                    disabled={locked}
                    title={locked ? t('research.col_speed3') : t('hud.speed', { n: spd })}
                    variant={s.speed === spd ? 'accent' : 'default'}
                    onClick={() => { sim.setSpeed(spd); mutate(); }}
                  >
                    x{spd}
                  </Button>
                );
              })}
              <Button
                size="sm"
                className="abf-ability-btn"
                variant={sim.canCastAcidRain() ? 'accent' : 'default'}
                disabled={!sim.canCastAcidRain()}
                onClick={() => { sim.castAcidRain(); mutate(); }}
              >
                <RadialRing pct={s.maxWave < BALANCE.acidRainUnlockWave ? 0 : s.energy} />
                <Icon name="rain" size={15} />
                <span>
                  {t('ability.acidRain')} (
                  {s.maxWave < BALANCE.acidRainUnlockWave ? t('hud.lockedWave', { n: BALANCE.acidRainUnlockWave }) : `${Math.floor(s.energy)}%`})
                </span>
              </Button>
              {s.maxWave >= BALANCE.frenzyUnlockWave && (
                <Button size="sm" variant={sim.canCastFrenzy() ? 'accent' : 'default'} disabled={!sim.canCastFrenzy()} onClick={() => { sim.castFrenzy(); mutate(); }}>
                  ⚡ {t('ability.frenzy')}{s.frenzyT > 0 ? ` (${Math.ceil(s.frenzyT)}s)` : ''}
                </Button>
              )}
              {s.maxWave >= BALANCE.colonyCallUnlockWave && (
                <Button size="sm" variant={sim.canCastColonyCall() ? 'accent' : 'default'} disabled={!sim.canCastColonyCall()} onClick={() => { sim.castColonyCall(); mutate(); }}>
                  🐜 {t('ability.colonyCall')}
                </Button>
              )}
            </div>
          </>
        )}
      </header>

      {/* Area central: barra lateral no desktop / bottom sheet no mobile */}
      <div class="abf-main-area">
        {defeatInfo && sim && (
          <div class="abf-retry-bar" data-testid="quick-retry-bar">
            <strong>💀 {t('retry.title', { n: defeatInfo.failedWave })}</strong>
            <Button
              size="sm"
              variant="accent"
              onClick={() => {
                sim.retryWaveInstant(defeatInfo.failedWave);
                setDefeatInfo(null);
                mutate();
              }}
            >
              ⚡ {t('retry.instant')}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setDefeatInfo(null);
                mutate();
              }}
            >
              🌾 {t('retry.farm', { n: defeatInfo.fellTo })}
            </Button>
          </div>
        )}
        {biomeBanner && (
          <div
            style={{
              position: 'absolute',
              top: '14px',
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(20, 32, 14, 0.94)',
              border: '2px solid var(--abf-gold)',
              borderRadius: '12px',
              padding: '10px 20px',
              fontWeight: 800,
              color: 'var(--abf-gold)',
              boxShadow: 'var(--abf-shadow)',
              zIndex: 30,
            }}
          >
            {t('hud.biomeUnlocked', { name: t(`biome.${biomeBanner}`) })}
          </div>
        )}
        {swarmBanner && (
          <div
            style={{
              position: 'absolute',
              top: '62px',
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(65, 24, 92, 0.95)',
              border: '2px solid #d8a6ff',
              borderRadius: '12px',
              padding: '10px 20px',
              fontWeight: 800,
              color: '#fff',
              boxShadow: 'var(--abf-shadow)',
              zIndex: 31,
            }}
          >
            🦋 {t('prestige.flightBanner', { n: swarmBanner })}
          </div>
        )}
        {achToast && (
          <div
            data-testid="achievement-toast"
            style={{
              position: 'absolute',
              top: '14px',
              left: '14px',
              background: 'rgba(28, 34, 18, 0.96)',
              border: '2px solid var(--abf-gold)',
              borderRadius: '12px',
              padding: '10px 14px',
              color: '#fff',
              boxShadow: 'var(--abf-shadow)',
              zIndex: 35,
              maxWidth: '300px',
            }}
          >
            <div style={{ fontSize: '0.78em', color: 'var(--abf-gold)', fontWeight: 800 }}>🏆 {t('missions.toastTitle')}</div>
            <div style={{ fontWeight: 700, fontSize: '0.9em' }}>
              {(() => {
                const a = ACHIEVEMENTS.find((x) => x.id === achToast.id);
                return a ? achievementLabel(a) : achToast.id;
              })()}
            </div>
            <div style={{ fontSize: '0.8em', color: '#9ef58c' }}>+{achToast.gems}💎</div>
          </div>
        )}
        {!isMobile ? (
          <aside class="abf-sidebar" aria-label={t(`tab.${tab}`)}>
            {body}
          </aside>
        ) : (
          <BottomSheet title={t(`tab.${tab}`)} collapsed={sheetCollapsed} onToggle={() => setSheetCollapsed(!sheetCollapsed)}>
            {body}
          </BottomSheet>
        )}
      </div>

      {/* Abas inferiores */}
      <nav class="abf-tabbar" aria-label="Navegação">
        {(['defense', 'colony', 'ants', 'war', 'research', 'queens', 'shop', 'missions'] as TabId[]).map((id) => (
          <button key={id} type="button" class={`abf-tab ${tab === id ? 'active' : ''}`} onClick={() => selectTab(id)}>
            <Icon
              name={id === 'colony' ? 'colony' : id === 'research' ? 'pheromone' : id === 'queens' ? 'queen' : id === 'shop' ? 'gems' : 'ant'}
              size={15}
            />
            {t(`tab.${id}`)}
          </button>
        ))}
        {LOCKED_TABS.map((id) => (
          <button key={id} type="button" class="abf-tab locked" disabled title={t('hud.locked')}>
            <Icon name="lock" size={14} />
            {t(`tab.${id}`)}
          </button>
        ))}
        <button
          type="button"
          class="abf-tab"
          aria-label={t('tab.settings')}
          onClick={() => setShowSettings(true)}
          style={{ flex: '0 0 auto', minWidth: '48px' }}
        >
          <Icon name="settings" size={16} />
        </button>
      </nav>

      {showSettings && sim && <SettingsModal sim={sim} onClose={() => setShowSettings(false)} onMutate={mutate} />}
      {showEvent && sim && <EventModal sim={sim} onClose={() => setShowEvent(false)} onMutate={mutate} />}
      {sim && <TutorialOverlay sim={sim} onMutate={mutate} />}
      {swUpdateReady.value && (
        <div
          style={{
            position: 'fixed',
            bottom: '64px',
            right: '14px',
            pointerEvents: 'auto',
            background: 'var(--abf-surface)',
            border: '2px solid var(--abf-gold)',
            borderRadius: '10px',
            padding: '8px 12px',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>{t('pwa.updateReady')}</span>
          <Button size="sm" variant="accent" onClick={applySwUpdate}>
            {t('pwa.reload')}
          </Button>
        </div>
      )}
      {offlineReport && sim && (
        <Modal title={t('offline.title')} onClose={() => setOfflineReport(null)}>
          <span>{t('offline.elapsed', { time: formatDuration(offlineReport.cappedSec) })}</span>
          <div class="abf-panel">
            <div class="abf-row">
              <span>{t('offline.food')}</span>
              <b>🍃 +{formatNumber(offlineReport.foodGained, notation, loc)}</b>
            </div>
            {offlineReport.larvaeGained > 0 && (
              <div class="abf-row">
                <span>{t('offline.larvae')}</span>
                <b>🥚 +{offlineReport.larvaeGained}</b>
              </div>
            )}
            {offlineReport.wavesAdvanced > 0 && (
              <div class="abf-row">
                <span>{t('offline.waves')}</span>
                <b>+{offlineReport.wavesAdvanced}</b>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            {rewardProvider.available() && (
              <Button
                variant="accent"
                onClick={async () => {
                  if (await rewardProvider.showDoubleOffline()) {
                    sim.state.food = sim.state.food.add(offlineReport.foodGained);
                    mutate();
                  }
                  setOfflineReport(null);
                }}
              >
                {t('offline.double')}
              </Button>
            )}
            <Button variant="accent" onClick={() => setOfflineReport(null)}>
              {t('offline.collect')}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
