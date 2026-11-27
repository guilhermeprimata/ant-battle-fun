import Phaser from 'phaser';
import { audioMixer } from '../audio/mixer';
import { musicPlayer } from '../audio/music';
import { playSfx, preloadSfxAssets } from '../audio/sfx';
import { D } from '../core/math/decimal';
import { syncSeasonalEvent } from '../core/events/events';
import { ensureDailyMissions } from '../core/missions/missions';
import { applyOfflineProgress, type OfflineReport } from '../core/offline/offline';
import { Simulation } from '../core/sim/simulation';
import { createInitialState } from '../core/state/state';
import type { Enemy, Pt } from '../core/types';
import { EVENT_MAP } from '../data/events';
import { buildWorld, getBiome, pathTiles } from '../data/world';
import { Rng } from '../core/math/rng';
import { detectBrowserLocale, LOCALES, setLocale, type Locale } from '../i18n';
import { recordHiscore } from '../platform/hiscores';
import { clearStorage, loadFromStorage, saveToStorage } from '../platform/storage';
import { BIOME_TILE_TINTS, PROP_SPRITES, queueRealAssets } from './AssetManifest';
import { ParallaxBackdrop } from './ParallaxBackdrop';
import { DECO_KINDS, TILE_VARIANTS, TextureFactory } from './TextureFactory';
import { WorldView } from './WorldView';
import { TILE_H, TILE_THICK, depthOf, pickTile, toGrid, toScreen } from './iso';
import type { AbfDebug, ActiveView } from '../debug';
import type { WarBattle } from '../core/war/war';
import type { ColonyScene } from './ColonyScene';
import type { WarScene } from './WarScene';

type AbfWin = { __abf: { debug: AbfDebug } };

export const sceneBus = {
  onTileTap: (_t: Pt) => {},
  onTick: () => {},
  setView: (_v: ActiveView) => {},
  setWarBattle: (_b: WarBattle | null, _onFinish?: () => void) => {},
  onOfflineReport: (_r: OfflineReport) => {},
  onBiomeBanner: (_biomeId: string) => {},
  onAchievement: (_id: string, _gems: number) => {},
  onQueenDefeated: (_failedWave: number, _fellTo: number) => {},
  startNewGame: (_withTutorial?: boolean) => {},
  setBrush: (_antId: string | null) => {},
  onBrushChanged: (_antId: string | null) => {},
  hasExistingSave: false,
  showTitleInitially: false,
  pendingOffline: null as OfflineReport | null,
};

export class DefenseScene extends Phaser.Scene {
  sim!: Simulation;
  private view!: WorldView;
  private backdrop!: ParallaxBackdrop;
  private mapObjs: Phaser.GameObjects.GameObject[] = [];
  private acc = 0;
  private saveAcc = 0;
  private hover!: Phaser.GameObjects.Graphics;
  private padsGfx!: Phaser.GameObjects.Graphics;
  private guideGfx!: Phaser.GameObjects.Graphics;
  private guideGhost!: Phaser.GameObjects.Image;
  private brushGhost!: Phaser.GameObjects.Image;
  private brushAntId: string | null = null;
  private hoveredTile: Pt | null = null;
  private stress = false;
  private lastTap = 0;
  private dragMoved = false;
  private pinchDist = 0;
  private fpsSamples: number[] = [];
  private secondaryBooted = false;
  private colonyScene: ColonyScene | null = null;
  private warScene: WarScene | null = null;

  constructor() {
    super('Defense');
  }

  preload(): void {
    queueRealAssets(this);
  }

  create(): void {
    const params = new URLSearchParams(window.location.search);
    this.stress = params.has('stress');

    const loaded = !this.stress && !params.has('reset') ? loadFromStorage() : null;
    sceneBus.hasExistingSave = Boolean(loaded);
    sceneBus.showTitleInitially =
      params.has('title') ||
      (!params.has('reset') && !params.has('demo') && !params.has('stress') && !params.has('event') && !params.has('lang') && !params.has('tutorial'));

    const initialBiomeId = loaded ? loaded.state.biomeId : 'garden';
    const biome = getBiome(initialBiomeId);
    const world = buildWorld(initialBiomeId);

    // Mantem texturas procedurais leves como fallback + efeitos (shadow, proj, particle)
    TextureFactory.generate(this, biome);
    this.cameras.main.setBackgroundColor(biome.palette.bg);
    this.backdrop = new ParallaxBackdrop(this, biome.id);

    if (loaded) {
      const report = applyOfflineProgress(loaded.state, loaded.lastSavedAt, Date.now());
      this.sim = new Simulation(world, loaded.state);
      setLocale(loaded.state.settings.locale);
      if (report.cappedSec >= 60) {
        sceneBus.pendingOffline = report;
        sceneBus.onOfflineReport(report);
      }
    } else {
      const init = createInitialState(1);
      const qLang = params.get('lang') as Locale | null;
      const chosen = qLang && LOCALES.includes(qLang) ? qLang : detectBrowserLocale();
      init.settings.locale = chosen;
      setLocale(chosen);
      if (params.has('tutorial')) {
        init.tutorialActive = true;
      }
      this.sim = new Simulation(world, init);
      if (params.get('demo') !== '0' && !this.stress) this.setupDemo();
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    ensureDailyMissions(this.sim.state, todayIso);
    syncSeasonalEvent(this.sim.state, todayIso, params.get('event'));
    audioMixer.setMusicVol(this.sim.state.settings.musicVol);
    audioMixer.setSfxVol(this.sim.state.settings.sfxVol);
    musicPlayer.setContext(this.sim.state.biomeId, false);

    const unlockAudio = (): void => {
      if (audioMixer.init()) {
        preloadSfxAssets();
        musicPlayer.start();
      }
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true, capture: true });
    window.addEventListener('keydown', unlockAudio, { once: true, capture: true });

    this.drawMap(biome.id);
    this.wireSimEvents();
    this.view = new WorldView(this, this.sim);
    this.padsGfx = this.add.graphics().setDepth(-5e5 + 10);
    this.hover = this.add.graphics().setDepth(1e6);
    this.guideGfx = this.add.graphics().setDepth(1e6 + 5);
    const soldierKey = this.textures.exists('img:ant:soldier') ? 'img:ant:soldier' : 'ant:soldier:0';
    this.guideGhost = this.add
      .image(0, 0, soldierKey)
      .setDepth(1e6 + 6)
      .setScale(this.textures.exists('img:ant:soldier') ? 0.56 : 1)
      .setAlpha(0.65)
      .setVisible(false);
    this.brushGhost = this.add
      .image(0, 0, soldierKey)
      .setDepth(1e6 + 7)
      .setScale(this.textures.exists('img:ant:soldier') ? 0.58 : 1)
      .setAlpha(0.78)
      .setVisible(false);

    sceneBus.setBrush = (antId) => {
      this.brushAntId = antId;
      if (antId) {
        const k = this.textures.exists(`img:ant:${antId}`) ? `img:ant:${antId}` : `ant:${antId}:0`;
        this.brushGhost.setTexture(k).setScale(this.textures.exists(`img:ant:${antId}`) ? 0.58 : 1);
      } else {
        this.brushGhost.setVisible(false);
      }
      this.drawHover(this.hoveredTile);
    };

    this.setupCamera(biome.size);
    this.setupInput(biome.size);
    this.events.on('tileTapped', (t: Pt) => sceneBus.onTileTap(t));

    // Carregamento progressivo assincrono de cenas secundarias (Colony, War) e texturas extras
    let activeWar: WarBattle | null = null;
    let activeWarFinish: (() => void) | undefined;
    const ensureSecondaryScenes = (): void => {
      if (this.secondaryBooted) return;
      this.secondaryBooted = true;
      this.scene.launch('Colony');
      this.colonyScene = this.scene.get('Colony') as ColonyScene;
      this.colonyScene.setSimulation(this.sim);
      this.scene.launch('War');
      this.warScene = this.scene.get('War') as WarScene;
      if (activeWar) this.warScene.setBattle(activeWar, activeWarFinish);
    };
    setTimeout(() => {
      if (this.sys?.isActive()) {
        ensureSecondaryScenes();
        TextureFactory.scheduleDeferred(this);
      }
    }, 60);

    sceneBus.setWarBattle = (b, onFinish) => {
      ensureSecondaryScenes();
      activeWar = b;
      activeWarFinish = onFinish;
      this.warScene?.setBattle(b, onFinish);
    };

    const setView = (v: ActiveView): void => {
      if (v !== 'defense') ensureSecondaryScenes();
      this.cameras.main.setVisible(v === 'defense');
      this.input.enabled = v === 'defense';
      if (this.colonyScene) {
        this.colonyScene.cameras?.main?.setVisible(v === 'colony');
        if (this.colonyScene.input) this.colonyScene.input.enabled = v === 'colony';
      }
      this.warScene?.cameras?.main?.setVisible(v === 'war');
      if (v === 'colony') this.scene.bringToTop('Colony');
      if (v === 'war') this.scene.bringToTop('War');
    };
    sceneBus.setView = setView;

    sceneBus.startNewGame = (withTutorial = false) => {
      clearStorage();
      const fresh = createInitialState(1);
      fresh.settings = { ...this.sim.state.settings };
      fresh.tutorialActive = withTutorial;
      fresh.waveGap = 1.6;
      ensureDailyMissions(fresh, new Date().toISOString().slice(0, 10));
      syncSeasonalEvent(fresh, new Date().toISOString().slice(0, 10), params.get('event'));
      this.sim.state = fresh;
      this.sim.setWorld(buildWorld('garden'));
      sceneBus.hasExistingSave = false;
      this.brushAntId = null;
      sceneBus.onBrushChanged(null);
      setView('defense');
      playSfx('click');
      sceneBus.onTick();
    };

    const saveNow = (): void => {
      if (!this.stress) {
        saveToStorage(this.sim.state, Date.now());
        recordHiscore(this.sim.state.maxWave, this.sim.state.kills, this.sim.state.territories.length);
      }
    };
    const onVis = (): void => {
      const hidden = document.visibilityState === 'hidden';
      audioMixer.setHiddenMuted(hidden);
      if (hidden) saveNow();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', saveNow);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', saveNow);
    });

    (window as unknown as AbfWin).__abf.debug = {
      sim: this.sim,
      fps: 0,
      avgFps: 0,
      stressCount: () => this.sim.state.enemies.length,
      selectTile: (t) => {
        if (t) sceneBus.onTileTap(t);
      },
      stepTicks: (n) => {
        for (let i = 0; i < n; i++) this.sim.tick();
        sceneBus.onTick();
      },
      setView,
      saveNow,
      jumpToWave: (w) => {
        this.sim.jumpToWave(w);
        sceneBus.onTick();
      },
      fastFinishWar: () => {
        if (!activeWar) return;
        for (let i = 0; i < 2000 && !activeWar.finished; i++) activeWar.tick();
        if (activeWar.finished) activeWarFinish?.();
        sceneBus.onTick();
      },
    };
    sceneBus.onTick();
  }

  private wireSimEvents(): void {
    this.sim.on((e) => {
      if (e.t === 'biomeChanged') {
        const nb = getBiome(e.biomeId);
        TextureFactory.generate(this, nb);
        this.cameras.main.setBackgroundColor(nb.palette.bg);
        this.backdrop.setBiome(nb.id);
        this.drawMap(nb.id);
        musicPlayer.setContext(nb.id, false);
        sceneBus.onBiomeBanner(nb.id);
        sceneBus.onTick();
      } else if (e.t === 'achievementUnlocked') {
        playSfx('achievement');
        sceneBus.onAchievement(e.id, e.gems);
        sceneBus.onTick();
      } else if (e.t === 'queenDefeated') {
        playSfx('queenHit');
        recordHiscore(this.sim.state.maxWave, this.sim.state.kills, this.sim.state.territories.length);
        sceneBus.onQueenDefeated(this.sim.lastDefeatedWave, e.fellTo);
        sceneBus.onTick();
      } else if (e.t === 'antPlaced') playSfx('place');
      else if (e.t === 'antUpgraded') playSfx('upgrade');
      else if (e.t === 'antSold') playSfx('sell');
      else if (e.t === 'attack') playSfx(e.aoe ? 'aoe' : 'attack');
      else if (e.t === 'enemyKilled') playSfx('kill');
      else if (e.t === 'crumbCollected') playSfx('crumb');
      else if (e.t === 'ability') playSfx('ability');
      else if (e.t === 'bossSpawned') {
        playSfx('boss');
        musicPlayer.setContext(this.sim.state.biomeId, true);
      } else if (e.t === 'waveCleared') {
        playSfx('waveClear');
        musicPlayer.setContext(this.sim.state.biomeId, false);
        recordHiscore(this.sim.state.maxWave, this.sim.state.kills, this.sim.state.territories.length);
      } else if (e.t === 'queenDamaged') playSfx('queenHit');
      else if (e.t === 'swarmed') playSfx('swarm');
    });
  }

  private setupDemo(): void {
    const s = this.sim.state;
    s.food = D(5000);
    s.larvae = 20;
    s.larvaeMax = 20;
    const picks: [string, string][] = [
      ['4,4', 'soldier'],
      ['6,4', 'spitter'],
      ['5,6', 'cutter'],
      ['6,9', 'bomber'],
      ['4,6', 'healer'],
      ['9,9', 'spitter'],
      ['10,6', 'soldier'],
    ];
    for (const [k, id] of picks) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      this.sim.placeAnt(x, y, id);
    }
    s.waveGap = 0.5;
  }

  private drawMap(biomeId: string): void {
    for (const o of this.mapObjs) o.destroy();
    this.mapObjs = [];
    const biome = getBiome(biomeId);
    const size = biome.size;
    const path = pathTiles(biome.paths);
    const build = new Set(this.sim.cfg.buildable);
    const rng = new Rng(77 + biome.id.length * 13);
    const pfx = `${biome.id}:`;
    const ev = EVENT_MAP[this.sim.state.activeEventId];
    const hasKenneyTiles = this.textures.exists('img:tile:grass') && this.textures.exists('img:tile:path') && this.textures.exists('img:tile:build');
    const tints = BIOME_TILE_TINTS[biome.id] ?? BIOME_TILE_TINTS.garden!;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const k = `${x},${y}`;
        const isPath = path.has(k);
        const isBuild = build.has(k);
        const p = toScreen(x, y);
        const elev = !isPath && !isBuild ? ((x * 5 + y * 11) % 3) - 1 : 0;

        let img: Phaser.GameObjects.Image;
        if (hasKenneyTiles) {
          const useAlt = (x + y) % 2 === 1;
          const tileKey = isPath ? 'img:tile:path' : isBuild ? 'img:tile:build' : useAlt ? 'img:tile:grass_alt' : 'img:tile:grass';
          // Kenney 64x48: diamante superior tem 32px -> centro em y=16 -> originY = 16/48 = 1/3
          img = this.add
            .image(p.x, p.y + elev, tileKey)
            .setOrigin(0.5, 16 / 48)
            .setDepth(-1e6 + p.y);
          const baseTint = isPath ? tints.path : isBuild ? tints.build : useAlt ? tints.grassAlt : tints.grass;
          if (ev) img.setTint(ev.tintHex);
          else if (baseTint !== 0xffffff) img.setTint(baseTint);
        } else {
          const key = isPath ? `${pfx}tile:path` : isBuild ? `${pfx}tile:build` : `${pfx}tile:${(x * 7 + y * 13 + (x ^ y)) % TILE_VARIANTS}`;
          img = this.add
            .image(p.x, p.y + elev, key)
            .setOrigin(0.5, TILE_H / 2 / (TILE_H + TILE_THICK))
            .setDepth(-1e6 + p.y);
          if (ev) img.setTint(ev.tintHex);
        }
        this.mapObjs.push(img);

        const nearQueen = Math.abs(x - biome.queen.x) + Math.abs(y - biome.queen.y) < 3;
        if (!isPath && !isBuild && !nearQueen && rng.next() < 0.22) {
          const propName = rng.pick(PROP_SPRITES);
          const realPropKey = `img:prop:${propName}`;
          if (this.textures.exists(realPropKey)) {
            const deco = this.add
              .image(p.x + (rng.next() - 0.5) * 14, p.y + elev + 3, realPropKey)
              .setOrigin(0.5, 0.88)
              .setScale(0.46 + rng.next() * 0.16)
              .setFlipX(rng.next() < 0.5)
              .setDepth(depthOf(p.y, 2));
            if (biome.id === 'abyss') deco.setTint(0xc77dff);
            else if (biome.id === 'desert') deco.setTint(0xf2cc8f);
            this.mapObjs.push(deco);
          } else {
            const decoKind = rng.pick(DECO_KINDS);
            const deco = this.add
              .image(p.x + (rng.next() - 0.5) * 18, p.y + elev + 2, `${pfx}deco:${decoKind}`)
              .setOrigin(0.5, 0.92)
              .setScale(0.85 + rng.next() * 0.35)
              .setFlipX(rng.next() < 0.5)
              .setDepth(depthOf(p.y, 2));
            this.mapObjs.push(deco);
          }
        }
      }
    }
  }

  private setupCamera(size: number): void {
    const cam = this.cameras.main;
    const c = toScreen((size - 1) / 2, (size - 1) / 2);
    cam.centerOn(c.x, c.y + 10);
    const fit = (w: number, h: number): number => Phaser.Math.Clamp(Math.min(w / 1100, h / 640), 0.6, 2);
    cam.setZoom(fit(cam.width, cam.height));
    this.scale.on('resize', () => {
      cam.setZoom(fit(this.scale.width, this.scale.height));
      this.backdrop.redrawSky();
    });
  }

  private setupInput(size: number): void {
    const cam = this.cameras.main;
    this.input.addPointer(1);
    this.input.mouse?.disableContextMenu();

    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      cam.setZoom(Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.9 : 1.1), 0.6, 2));
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.dragMoved = false;
      if (p.rightButtonDown() && this.brushAntId) {
        this.brushAntId = null;
        this.brushGhost.setVisible(false);
        sceneBus.onBrushChanged(null);
      }
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (p1.isDown && p2.isDown) {
        const d = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
        if (this.pinchDist > 0) cam.setZoom(Phaser.Math.Clamp(cam.zoom * (d / this.pinchDist), 0.6, 2));
        this.pinchDist = d;
        this.dragMoved = true;
        return;
      }
      this.pinchDist = 0;
      if (p.isDown && !p.rightButtonDown()) {
        const dx = p.x - p.prevPosition.x;
        const dy = p.y - p.prevPosition.y;
        if (Math.abs(p.x - p.downX) + Math.abs(p.y - p.downY) > 7) this.dragMoved = true;
        if (this.dragMoved) {
          cam.scrollX -= dx / cam.zoom;
          cam.scrollY -= dy / cam.zoom;
        }
      }
      const w = cam.getWorldPoint(p.x, p.y);
      this.hoveredTile = pickTile(w.x, w.y, size);
      this.drawHover(this.hoveredTile);
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.pinchDist = 0;
      if (p.rightButtonReleased()) return;
      if (this.dragMoved) return;
      const now = this.time.now;
      if (now - this.lastTap < 280 && !this.brushAntId) {
        const q = toScreen(this.sim.cfg.queen.x, this.sim.cfg.queen.y);
        cam.pan(q.x, q.y, 300, 'Sine.easeInOut');
      }
      this.lastTap = now;
      const w = cam.getWorldPoint(p.x, p.y);
      this.spawnTapRipple(w.x, w.y);

      // checa clique em migalha antes de abrir tile
      const g = toGrid(w.x, w.y);
      for (const c of this.sim.state.crumbs) {
        if (Math.hypot(c.x - g.x, c.y - g.y) <= 0.85) {
          this.sim.collectCrumb(c.id);
          sceneBus.onTick();
          return;
        }
      }

      const t = pickTile(w.x, w.y, size);
      if (!t) return;
      const key = `${t.x},${t.y}`;

      // Modo Pincel: se o jogador escolheu uma formiga no painel, 1 clique no tile valido posiciona!
      if (this.brushAntId) {
        if (this.sim.canPlaceAt(t.x, t.y, this.brushAntId)) {
          this.sim.placeAnt(t.x, t.y, this.brushAntId);
          this.sim.state.waveGap = Math.min(this.sim.state.waveGap, 0.35);
          // Se nao puder comprar outra igual, desarma o pincel automaticamente
          const def = this.sim.cfg.antDefs[this.brushAntId];
          if (!def || this.sim.state.food.lt(def.cost) || this.sim.larvaeAvailable() < def.larvae) {
            this.brushAntId = null;
            this.brushGhost.setVisible(false);
            sceneBus.onBrushChanged(null);
          }
          sceneBus.onTick();
          return;
        } else {
          // Se clicou numa formiga existente, seleciona ela e sai do pincel
          const existing = this.sim.state.ants.find((a) => a.x === t.x && a.y === t.y);
          if (existing) {
            this.brushAntId = null;
            this.brushGhost.setVisible(false);
            sceneBus.onBrushChanged(null);
            this.events.emit('tileTapped', t);
            return;
          }
          playSfx('click');
          this.spawnWorldHint(w.x, w.y - 16, 'Posicione nos espacos destacados!');
          return;
        }
      }

      // TTFF Onboarding Diegetico: 1o toque em tile construivel com 0 formigas posiciona Soldada em 1 clique!
      if (
        this.sim.state.ants.length === 0 &&
        !this.sim.state.tutorialActive &&
        this.sim.cfg.buildable.includes(key) &&
        this.sim.canPlaceAt(t.x, t.y, 'soldier')
      ) {
        this.sim.placeAnt(t.x, t.y, 'soldier');
        this.sim.state.waveGap = Math.min(this.sim.state.waveGap, 0.35);
        sceneBus.onTick();
      }
      this.events.emit('tileTapped', t);
    });
  }

  private spawnWorldHint(wx: number, wy: number, msg: string): void {
    const txt = this.add
      .text(wx, wy, msg, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff6b3',
        backgroundColor: '#1e130c',
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(1e7 + 25);
    this.tweens.add({
      targets: txt,
      y: wy - 24,
      alpha: 0,
      duration: 950,
      onComplete: () => txt.destroy(),
    });
  }

  private spawnTapRipple(wx: number, wy: number): void {
    if (this.sim.state.settings.reduceMotion) return;
    const ring = this.add.circle(wx, wy, 6).setStrokeStyle(2.5, 0xffe066, 0.9).setDepth(1e7);
    this.tweens.add({
      targets: ring,
      scale: 3.2,
      alpha: 0,
      duration: 240,
      onComplete: () => ring.destroy(),
    });
  }

  private drawHover(t: { x: number; y: number } | null): void {
    this.hover.clear();
    if (!t) {
      this.brushGhost.setVisible(false);
      return;
    }
    const p = toScreen(t.x, t.y);
    const k = `${t.x},${t.y}`;
    const ok = this.brushAntId
      ? this.sim.canPlaceAt(t.x, t.y, this.brushAntId)
      : this.sim.cfg.buildable.includes(k) || this.sim.cfg.pathTiles.includes(k);

    this.hover.lineStyle(2.8, ok ? 0xffe066 : 0xff6a6a, 0.95);
    if (ok) {
      this.hover.fillStyle(this.brushAntId ? 0x7df56c : 0xffe066, 0.22);
      this.hover.fillPoints(
        [
          new Phaser.Math.Vector2(p.x, p.y - 16),
          new Phaser.Math.Vector2(p.x + 32, p.y),
          new Phaser.Math.Vector2(p.x, p.y + 16),
          new Phaser.Math.Vector2(p.x - 32, p.y),
        ],
        true,
      );
    }
    this.hover.strokePoints(
      [
        new Phaser.Math.Vector2(p.x, p.y - 16),
        new Phaser.Math.Vector2(p.x + 32, p.y),
        new Phaser.Math.Vector2(p.x, p.y + 16),
        new Phaser.Math.Vector2(p.x - 32, p.y),
      ],
      true,
    );

    if (this.brushAntId) {
      const def = this.sim.cfg.antDefs[this.brushAntId];
      if (def) {
        const rPx = def.range * 32;
        this.hover.lineStyle(2, ok ? 0x7df56c : 0xff6a6a, 0.55);
        this.hover.strokeEllipse(p.x, p.y, rPx * 2, rPx);
      }
      this.brushGhost.setVisible(true).setPosition(p.x, p.y - 12).setAlpha(ok ? 0.85 : 0.35);
      if (ok) this.brushGhost.clearTint();
      else this.brushGhost.setTint(0xff6666);
    } else {
      this.brushGhost.setVisible(false);
    }
  }

  /** Destaca suavemente os espacos disponiveis para construir quando o modo pincel esta ativo. */
  private updateBuildPads(time: number): void {
    this.padsGfx.clear();
    const pulse = 0.5 + 0.5 * Math.sin(time / 220);
    if (this.brushAntId) {
      const def = this.sim.cfg.antDefs[this.brushAntId];
      const list = def?.blocker ? this.sim.cfg.pathTiles : this.sim.cfg.buildable;
      const occupied = new Set(this.sim.state.ants.map((a) => `${a.x},${a.y}`));
      this.padsGfx.lineStyle(2, 0x7df56c, 0.5 + pulse * 0.4);
      this.padsGfx.fillStyle(0x7df56c, 0.14 + pulse * 0.12);
      for (const k of list) {
        if (occupied.has(k)) continue;
        const [x, y] = k.split(',').map(Number) as [number, number];
        const p = toScreen(x, y);
        const pts = [
          new Phaser.Math.Vector2(p.x, p.y - 13),
          new Phaser.Math.Vector2(p.x + 26, p.y),
          new Phaser.Math.Vector2(p.x, p.y + 13),
          new Phaser.Math.Vector2(p.x - 26, p.y),
        ];
        this.padsGfx.fillPoints(pts, true);
        this.padsGfx.strokePoints(pts, true);
      }
    } else {
      // Marcacao sutil nos espacos livres de construcao para clareza tatica imediata
      const occupied = new Set(this.sim.state.ants.map((a) => `${a.x},${a.y}`));
      this.padsGfx.lineStyle(1.4, 0xfff3b0, 0.28);
      for (const k of this.sim.cfg.buildable) {
        if (occupied.has(k)) continue;
        const [x, y] = k.split(',').map(Number) as [number, number];
        const p = toScreen(x, y);
        this.padsGfx.strokeEllipse(p.x, p.y, 28, 14);
      }
    }
  }

  /** Onboarding diegetico visual nos primeiros 3s: destaca o melhor tile tatico com anel pulsante + fantasma da Soldada. */
  private updateDiegeticGuide(time: number): void {
    this.guideGfx.clear();
    const showFirstDeploy = this.sim.state.ants.length === 0 && !this.sim.state.tutorialActive && !this.stress && !this.brushAntId;
    if (!showFirstDeploy) {
      this.guideGhost.setVisible(false);
      return;
    }
    const targetKey = this.sim.cfg.buildable.includes('4,4') ? '4,4' : this.sim.cfg.buildable[0];
    if (!targetKey) {
      this.guideGhost.setVisible(false);
      return;
    }
    const [tx, ty] = targetKey.split(',').map(Number) as [number, number];
    const p = toScreen(tx, ty);
    const pulse = 0.5 + 0.5 * Math.sin(time / 180);
    const bob = Math.sin(time / 160) * 6;

    this.guideGfx.lineStyle(3, 0xffd23f, 0.55 + pulse * 0.45);
    this.guideGfx.strokeEllipse(p.x, p.y, 58 + pulse * 14, 30 + pulse * 7);
    this.guideGfx.fillStyle(0xffd23f, 0.16 + pulse * 0.12);
    this.guideGfx.fillEllipse(p.x, p.y, 48, 24);

    const ay = p.y - 38 + bob;
    this.guideGfx.fillStyle(0x1e130c, 0.95);
    this.guideGfx.fillTriangle(p.x - 10, ay - 12, p.x + 10, ay - 12, p.x, ay + 2);
    this.guideGfx.fillStyle(0xffd23f, 1);
    this.guideGfx.fillTriangle(p.x - 7, ay - 10, p.x + 7, ay - 10, p.x, ay - 1);

    this.guideGhost.setVisible(true).setPosition(p.x, p.y - 12).setAlpha(0.5 + pulse * 0.35);
  }

  private topUpStress(): void {
    const sim = this.sim;
    const s = sim.state;
    s.queenHp = 1e9;
    s.queenMaxHp = 1e9;
    s.waveActive = true;
    s.spawnQueue = [];
    const ids = Object.keys(sim.cfg.enemyDefs).filter((k) => !sim.cfg.enemyDefs[k]!.traits?.includes('boss'));
    while (s.enemies.length < 300) {
      const def = ids[s.nextId % ids.length]!;
      const lane = s.nextId % sim.cfg.paths.length;
      const d = Math.random() * 3;
      const p = sim.posOnPath(lane, d);
      const e: Enemy = {
        id: s.nextId++,
        def,
        lane,
        hp: D(1e12),
        maxHp: D(1e12),
        reward: D(0),
        boss: false,
        d,
        x: p.x,
        y: p.y,
        slowF: 1,
        slowT: 0,
        stunT: 0,
        dotDps: null,
        dotT: 0,
        blockedBy: 0,
      };
      s.enemies.push(e);
    }
  }

  update(time: number, delta: number): void {
    this.acc = Math.min(this.acc + delta, 250);
    let ticked = false;
    while (this.acc >= this.sim.dt * 1000) {
      this.acc -= this.sim.dt * 1000;
      if (this.stress) this.topUpStress();
      this.sim.step();
      ticked = true;
    }
    if (ticked) sceneBus.onTick();
    this.saveAcc += delta;
    if (!this.stress && this.saveAcc >= 10_000) {
      this.saveAcc = 0;
      saveToStorage(this.sim.state, Date.now());
    }
    this.backdrop.update(time, delta, this.sim.state.settings.reduceMotion, this.sim.state.settings.quality ?? 'high');
    this.updateBuildPads(time);
    this.updateDiegeticGuide(time);
    this.view.update(time, delta);
    const fps = this.game.loop.actualFps;
    const abf = (window as unknown as AbfWin).__abf.debug;
    abf.fps = fps;
    if (time > 2000) {
      this.fpsSamples.push(fps);
      if (this.fpsSamples.length > 300) this.fpsSamples.shift();
      abf.avgFps = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    }
  }
}
