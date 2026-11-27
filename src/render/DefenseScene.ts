import Phaser from 'phaser';
import { audioMixer } from '../audio/mixer';
import { musicPlayer } from '../audio/music';
import { playSfx } from '../audio/sfx';
import { D } from '../core/math/decimal';
import { syncSeasonalEvent } from '../core/events/events';
import { ensureDailyMissions } from '../core/missions/missions';
import { applyOfflineProgress, type OfflineReport } from '../core/offline/offline';
import { EVENT_MAP } from '../data/events';
import { Simulation } from '../core/sim/simulation';
import { createInitialState } from '../core/state/state';
import type { Enemy, Pt } from '../core/types';
import { buildWorld, getBiome, pathTiles } from '../data/world';
import { Rng } from '../core/math/rng';
import { detectBrowserLocale, LOCALES, setLocale, type Locale } from '../i18n';
import { loadFromStorage, saveToStorage } from '../platform/storage';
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
  pendingOffline: null as OfflineReport | null,
};

export class DefenseScene extends Phaser.Scene {
  sim!: Simulation;
  private view!: WorldView;
  private mapObjs: Phaser.GameObjects.GameObject[] = [];
  private acc = 0;
  private saveAcc = 0;
  private hover!: Phaser.GameObjects.Graphics;
  private stress = false;
  private lastTap = 0;
  private dragMoved = false;
  private pinchDist = 0;
  private fpsSamples: number[] = [];

  constructor() {
    super('Defense');
  }

  create(): void {
    const params = new URLSearchParams(window.location.search);
    this.stress = params.has('stress');

    const loaded = !this.stress && !params.has('reset') ? loadFromStorage() : null;
    const initialBiomeId = loaded ? loaded.state.biomeId : 'garden';
    const biome = getBiome(initialBiomeId);
    const world = buildWorld(initialBiomeId);
    TextureFactory.generate(this, biome);
    this.cameras.main.setBackgroundColor(biome.palette.bg);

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
      if (params.has('tutorial') || (!params.has('reset') && !params.has('demo') && !this.stress)) {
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
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    this.drawMap(biome.id);
    this.sim.on((e) => {
      if (e.t === 'biomeChanged') {
        const nb = getBiome(e.biomeId);
        TextureFactory.generate(this, nb);
        this.cameras.main.setBackgroundColor(nb.palette.bg);
        this.drawMap(nb.id);
        musicPlayer.setContext(nb.id, false);
        sceneBus.onBiomeBanner(nb.id);
        sceneBus.onTick();
      } else if (e.t === 'achievementUnlocked') {
        playSfx('achievement');
        sceneBus.onAchievement(e.id, e.gems);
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
      } else if (e.t === 'queenDamaged') playSfx('queenHit');
      else if (e.t === 'swarmed') playSfx('swarm');
    });
    this.view = new WorldView(this, this.sim);
    this.hover = this.add.graphics().setDepth(1e6);

    this.setupCamera(biome.size);
    this.setupInput(biome.size);

    this.events.on('tileTapped', (t: Pt) => sceneBus.onTileTap(t));

    this.scene.launch('Colony');
    const colony = this.scene.get('Colony') as ColonyScene;
    colony.setSimulation(this.sim);

    this.scene.launch('War');
    const war = this.scene.get('War') as WarScene;
    let activeWar: WarBattle | null = null;
    let activeWarFinish: (() => void) | undefined;
    sceneBus.setWarBattle = (b, onFinish) => {
      activeWar = b;
      activeWarFinish = onFinish;
      war.setBattle(b, onFinish);
    };

    const setView = (v: ActiveView): void => {
      this.cameras.main.setVisible(v === 'defense');
      this.input.enabled = v === 'defense';
      colony.cameras.main.setVisible(v === 'colony');
      war.cameras.main.setVisible(v === 'war');
      if (v === 'colony') this.scene.bringToTop('Colony');
      if (v === 'war') this.scene.bringToTop('War');
    };
    sceneBus.setView = setView;

    const saveNow = (): void => {
      if (!this.stress) saveToStorage(this.sim.state, Date.now());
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
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const k = `${x},${y}`;
        const key = path.has(k) ? `${pfx}tile:path` : build.has(k) ? `${pfx}tile:build` : `${pfx}tile:${(x * 7 + y * 13 + (x ^ y)) % TILE_VARIANTS}`;
        const p = toScreen(x, y);
        const img = this.add.image(p.x, p.y, key).setOrigin(0.5, TILE_H / 2 / (TILE_H + TILE_THICK)).setDepth(-1e6 + p.y);
        const ev = EVENT_MAP[this.sim.state.activeEventId];
        if (ev) img.setTint(ev.tintHex);
        this.mapObjs.push(img);
        const nearQueen = Math.abs(x - biome.queen.x) + Math.abs(y - biome.queen.y) < 3;
        if (!path.has(k) && !build.has(k) && !nearQueen && rng.next() < 0.14) {
          const deco = this.add.image(p.x + (rng.next() - 0.5) * 16, p.y + 2, `${pfx}deco:${rng.pick(DECO_KINDS)}`).setOrigin(0.5, 0.95).setDepth(depthOf(p.y, 2));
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
    this.scale.on('resize', () => cam.setZoom(fit(this.scale.width, this.scale.height)));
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
      // checa clique em migalha antes de abrir tile
      const g = toGrid(w.x, w.y + TILE_H / 2 - 6);
      for (const c of this.sim.state.crumbs) {
        if (Math.hypot(c.x - g.x, c.y - g.y) <= 0.7) {
          this.sim.collectCrumb(c.id);
          sceneBus.onTick();
          return;
        }
      }
      const t = pickTile(w.x, w.y + TILE_H / 2 - 6, size);
      if (t) this.events.emit('tileTapped', t);
    });
  }

  private drawHover(t: { x: number; y: number } | null): void {
    this.hover.clear();
    if (!t) return;
    const p = toScreen(t.x, t.y);
    const k = `${t.x},${t.y}`;
    const ok = this.sim.cfg.buildable.includes(k) || this.sim.cfg.pathTiles.includes(k);
    this.hover.lineStyle(2.5, ok ? 0xffffff : 0xff6a6a, 0.9);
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
