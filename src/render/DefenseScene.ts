import Phaser from 'phaser';
import { audioMixer } from '../audio/mixer';
import { musicPlayer } from '../audio/music';
import { playSfx } from '../audio/sfx';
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
  private guideGfx!: Phaser.GameObjects.Graphics;
  private guideGhost!: Phaser.GameObjects.Image;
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

  create(): void {
    const params = new URLSearchParams(window.location.search);
    this.stress = params.has('stress');

    const loaded = !this.stress && !params.has('reset') ? loadFromStorage() : null;
    sceneBus.hasExistingSave = Boolean(loaded);
    // Tela inicial retro 70s/80s aparece no acesso limpo (/) ou via ?title=1; testes com ?reset=1/?stress=1/?event=/?lang= entram direto
    sceneBus.showTitleInitially =
      params.has('title') ||
      (!params.has('reset') && !params.has('demo') && !params.has('stress') && !params.has('event') && !params.has('lang') && !params.has('tutorial'));

    const initialBiomeId = loaded ? loaded.state.biomeId : 'garden';
    const biome = getBiome(initialBiomeId);
    const world = buildWorld(initialBiomeId);

    // Carregamento progressivo: gera apenas bioma ativo + entidades base sincronamente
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
      // Onboarding diegetico sem modais bloqueantes por padrao; cutscene completa via ?tutorial=1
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
      if (audioMixer.init()) musicPlayer.start();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true, capture: true });
    window.addEventListener('keydown', unlockAudio, { once: true, capture: true });

    this.drawMap(biome.id);
    this.wireSimEvents();
    this.view = new WorldView(this, this.sim);
    this.hover = this.add.graphics().setDepth(1e6);
    this.guideGfx = this.add.graphics().setDepth(1e6 + 5);
    this.guideGhost = this.add.image(0, 0, 'ant:soldier:0').setDepth(1e6 + 6).setAlpha(0.6).setVisible(false);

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
      this.colonyScene?.cameras?.main?.setVisible(v === 'colony');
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
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const k = `${x},${y}`;
        const key = path.has(k)
          ? `${pfx}tile:path`
          : build.has(k)
            ? `${pfx}tile:build`
            : `${pfx}tile:${(x * 7 + y * 13 + (x ^ y)) % TILE_VARIANTS}`;
        const p = toScreen(x, y);
        // sutil variacao de elevacao organica em tiles de vegetacao
        const elev = !path.has(k) && !build.has(k) ? ((x * 5 + y * 11) % 3) - 1 : 0;
        const img = this.add
          .image(p.x, p.y + elev, key)
          .setOrigin(0.5, TILE_H / 2 / (TILE_H + TILE_THICK))
          .setDepth(-1e6 + p.y);
        if (ev) img.setTint(ev.tintHex);
        this.mapObjs.push(img);

        const nearQueen = Math.abs(x - biome.queen.x) + Math.abs(y - biome.queen.y) < 3;
        if (!path.has(k) && !build.has(k) && !nearQueen && rng.next() < 0.24) {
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

    this.input.on('pointerdown', () => {
      this.dragMoved = false;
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
      if (p.isDown) {
        const dx = p.x - p.prevPosition.x;
        const dy = p.y - p.prevPosition.y;
        if (Math.abs(p.x - p.downX) + Math.abs(p.y - p.downY) > 6) this.dragMoved = true;
        if (this.dragMoved) {
          cam.scrollX -= dx / cam.zoom;
          cam.scrollY -= dy / cam.zoom;
        }
      }
      const w = cam.getWorldPoint(p.x, p.y);
      this.drawHover(pickTile(w.x, w.y + TILE_H / 2 - 6, size));
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.pinchDist = 0;
      if (this.dragMoved) return;
      const now = this.time.now;
      if (now - this.lastTap < 300) {
        const q = toScreen(this.sim.cfg.queen.x, this.sim.cfg.queen.y);
        cam.pan(q.x, q.y, 300, 'Sine.easeInOut');
      }
      this.lastTap = now;
      const w = cam.getWorldPoint(p.x, p.y);
      this.spawnTapRipple(w.x, w.y);

      // checa clique em migalha antes de abrir tile
      const g = toGrid(w.x, w.y + TILE_H / 2 - 6);
      for (const c of this.sim.state.crumbs) {
        if (Math.hypot(c.x - g.x, c.y - g.y) <= 0.85) {
          this.sim.collectCrumb(c.id);
          sceneBus.onTick();
          return;
        }
      }
      const t = pickTile(w.x, w.y + TILE_H / 2 - 6, size);
      if (t) {
        // TTFF Onboarding Diegetico: 1o toque em tile construivel com 0 formigas posiciona Soldada em 1 clique!
        const key = `${t.x},${t.y}`;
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
      }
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
    if (!t) return;
    const p = toScreen(t.x, t.y);
    const k = `${t.x},${t.y}`;
    const ok = this.sim.cfg.buildable.includes(k) || this.sim.cfg.pathTiles.includes(k);
    this.hover.lineStyle(2.5, ok ? 0xffe066 : 0xff6a6a, 0.92);
    this.hover.strokePoints(
      [
        new Phaser.Math.Vector2(p.x, p.y - 16),
        new Phaser.Math.Vector2(p.x + 32, p.y),
        new Phaser.Math.Vector2(p.x, p.y + 16),
        new Phaser.Math.Vector2(p.x - 32, p.y),
      ],
      true,
    );
  }

  /** Onboarding diegetico visual nos primeiros 3s: destaca o melhor tile tatico com anel pulsante + fantasma da Soldada. */
  private updateDiegeticGuide(time: number): void {
    this.guideGfx.clear();
    const showFirstDeploy = this.sim.state.ants.length === 0 && !this.sim.state.tutorialActive && !this.stress;
    if (!showFirstDeploy) {
      this.guideGhost.setVisible(false);
      return;
    }
    // escolhe o primeiro tile construivel proximo a trilha 0 (ex: 4,4)
    const targetKey = this.sim.cfg.buildable.includes('4,4') ? '4,4' : this.sim.cfg.buildable[0];
    if (!targetKey) {
      this.guideGhost.setVisible(false);
      return;
    }
    const [tx, ty] = targetKey.split(',').map(Number) as [number, number];
    const p = toScreen(tx, ty);
    const pulse = 0.5 + 0.5 * Math.sin(time / 180);
    const bob = Math.sin(time / 160) * 6;

    // anel alvo pulsante dourado no tile
    this.guideGfx.lineStyle(3, 0xffd23f, 0.55 + pulse * 0.45);
    this.guideGfx.strokeEllipse(p.x, p.y, 58 + pulse * 14, 30 + pulse * 7);
    this.guideGfx.fillStyle(0xffd23f, 0.16 + pulse * 0.12);
    this.guideGfx.fillEllipse(p.x, p.y, 48, 24);

    // seta diegetica flutuante apontando para o tile (sem texto!)
    const ay = p.y - 34 + bob;
    this.guideGfx.fillStyle(0x1e130c, 0.95);
    this.guideGfx.fillTriangle(p.x - 10, ay - 12, p.x + 10, ay - 12, p.x, ay + 2);
    this.guideGfx.fillStyle(0xffd23f, 1);
    this.guideGfx.fillTriangle(p.x - 7, ay - 10, p.x + 7, ay - 10, p.x, ay - 1);

    // fantasma da Soldada pronto para 1-clique
    this.guideGhost.setVisible(true).setPosition(p.x, p.y - 8).setAlpha(0.45 + pulse * 0.35);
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
