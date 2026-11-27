import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import type { Simulation } from '../core/sim/simulation';
import type { ChamberId } from '../core/types';
import { t } from '../i18n';
import { formatNumber } from '../i18n/format';
import { sceneBus } from './DefenseScene';
import { FRAMES } from './TextureFactory';

interface Pt {
  x: number;
  y: number;
}

interface ChamberSpec {
  id: ChamberId;
  x: number;
  y: number;
  hitW: number;
  hitH: number;
  accent: number;
  labelY: number;
}

/** Coordenadas alinhadas exatamente as 6 cavernas pintadas em colony_bg.webp (1280x720 centrado em 0,0). */
const CHAMBERS_LAYOUT: ChamberSpec[] = [
  { id: 'throne', x: 0, y: -36, hitW: 250, hitH: 135, accent: 0xffd23f, labelY: 22 },
  { id: 'workers', x: -365, y: 44, hitW: 260, hitH: 120, accent: 0xe89b3c, labelY: 98 },
  { id: 'nursery', x: 365, y: 44, hitW: 260, hitH: 120, accent: 0xf7a8c8, labelY: 98 },
  { id: 'fungus', x: -378, y: 226, hitW: 270, hitH: 125, accent: 0x52f29b, labelY: 282 },
  { id: 'barracks', x: 0, y: 278, hitW: 270, hitH: 135, accent: 0xff6b4a, labelY: 334 },
  { id: 'pantry', x: 375, y: 226, hitW: 255, hitH: 125, accent: 0xffc83d, labelY: 282 },
];

/** Rotas organicas multi-pontos seguindo os tuneis escavados no diorama subterraneo. */
const TUNNEL_ROUTES: Pt[][] = [
  // Operarias -> Hub -> Despensa (transporte de comida)
  [{ x: -340, y: 58 }, { x: -205, y: 74 }, { x: -95, y: 98 }, { x: 0, y: 94 }, { x: 118, y: 128 }, { x: 225, y: 190 }, { x: 340, y: 238 }],
  // Fungos -> Hub -> Trono Real
  [{ x: -330, y: 242 }, { x: -215, y: 208 }, { x: -115, y: 142 }, { x: 0, y: 92 }, { x: 0, y: 20 }, { x: 0, y: -22 }],
  // Superficie (entrada do formigueiro) -> Trono -> Bercario
  [{ x: 0, y: -212 }, { x: 0, y: -120 }, { x: 0, y: -20 }, { x: 0, y: 92 }, { x: 120, y: 102 }, { x: 225, y: 74 }, { x: 335, y: 58 }],
  // Operarias -> Hub -> Fungos
  [{ x: -350, y: 60 }, { x: -210, y: 76 }, { x: -100, y: 108 }, { x: -190, y: 184 }, { x: -330, y: 240 }],
  // Despensa -> Hub -> Bercario
  [{ x: 345, y: 238 }, { x: 225, y: 186 }, { x: 122, y: 122 }, { x: 195, y: 80 }, { x: 345, y: 58 }],
  // Trono -> Hub -> Quartel
  [{ x: 0, y: -20 }, { x: 0, y: 92 }, { x: -120, y: 138 }, { x: -175, y: 220 }, { x: -75, y: 292 }, { x: 0, y: 292 }],
];

/** Posicoes das tochas do quartel e cogumelos-lanterna dos tuneis para iluminacao dinamica. */
const LIGHT_SPOTS: { x: number; y: number; r: number; color: number; speed: number; alpha: number }[] = [
  // Raios solares no Trono Real
  { x: 0, y: -70, r: 125, color: 0xffe58f, speed: 900, alpha: 0.18 },
  // Tochas do Quartel
  { x: -106, y: 248, r: 44, color: 0xff8c2b, speed: 140, alpha: 0.34 },
  { x: -78, y: 244, r: 34, color: 0xffb347, speed: 170, alpha: 0.28 },
  { x: 78, y: 244, r: 34, color: 0xffb347, speed: 155, alpha: 0.28 },
  { x: 108, y: 248, r: 44, color: 0xff8c2b, speed: 130, alpha: 0.34 },
  // Bioluminescencia da Fazenda de Fungos
  { x: -378, y: 205, r: 115, color: 0x3ef298, speed: 700, alpha: 0.22 },
  // Brilho dourado da Despensa
  { x: 375, y: 205, r: 105, color: 0xffd166, speed: 800, alpha: 0.18 },
  // Cogumelos-lanterna nos tuneis
  { x: -242, y: 18, r: 28, color: 0xffb74d, speed: 320, alpha: 0.26 },
  { x: 252, y: 18, r: 28, color: 0xffb74d, speed: 350, alpha: 0.26 },
  { x: -120, y: 92, r: 24, color: 0xffb74d, speed: 290, alpha: 0.24 },
  { x: 145, y: 108, r: 24, color: 0xffb74d, speed: 310, alpha: 0.24 },
  { x: 268, y: 188, r: 26, color: 0xffb74d, speed: 340, alpha: 0.24 },
];

interface Walker {
  sprite: Phaser.GameObjects.Image;
  crumb: Phaser.GameObjects.Image;
  route: Pt[];
  t: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
}

interface Spore {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  color: number;
  phase: number;
  homeX: number;
  homeY: number;
  rangeY: number;
}

/**
 * Cena em corte transversal de alta qualidade do formigueiro subterraneo:
 * diorama pintado a mao, 6 cavernas clicaveis com evolucao visual por nivel,
 * iluminacao dinamica (tochas, raios solares, bioluminescencia), esporos
 * flutuantes e operarias/guardas caminhando pelos tuneis curvos.
 */
export class ColonyScene extends Phaser.Scene {
  private sim?: Simulation;
  private bgImg?: Phaser.GameObjects.Image;
  private fallbackGfx!: Phaser.GameObjects.Graphics;
  private lightGfx!: Phaser.GameObjects.Graphics;
  private hoverGfx!: Phaser.GameObjects.Graphics;
  private propObjs: Phaser.GameObjects.GameObject[] = [];
  private guardSprites: { sprite: Phaser.GameObjects.Image; baseX: number; baseY: number; phase: number }[] = [];
  private queen!: Phaser.GameObjects.Image;
  private walkers: Walker[] = [];
  private spores: Spore[] = [];
  private lastSig = '';
  private labels = new Map<ChamberId, Phaser.GameObjects.Text>();
  private hoveredId: ChamberId | null = null;
  private dragMoved = false;

  constructor() {
    super('Colony');
  }

  setSimulation(sim: Simulation): void {
    this.sim = sim;
    this.lastSig = '';
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x1b100a);
    this.fallbackGfx = this.add.graphics().setDepth(-10);

    if (this.textures.exists('img:colony:bg')) {
      this.bgImg = this.add.image(0, 0, 'img:colony:bg').setDepth(0);
    }

    // Iluminacao atmosferica aditiva (tochas, raios solares, bioluminescencia)
    this.lightGfx = this.add.graphics().setDepth(18).setBlendMode(Phaser.BlendModes.ADD);
    this.hoverGfx = this.add.graphics().setDepth(26);

    const hasRealQueen = this.textures.exists('img:queen');
    this.queen = this.add
      .image(0, -48, hasRealQueen ? 'img:queen' : 'queen:0')
      .setScale(hasRealQueen ? 0.68 : 1.05)
      .setDepth(14);

    // Etiquetas legiveis abaixo de cada caverna
    for (const c of CHAMBERS_LAYOUT) {
      const txt = this.add
        .text(c.x, c.labelY, '', {
          fontFamily: 'Nunito, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#fff4cc',
          backgroundColor: 'rgba(24, 13, 7, 0.84)',
          padding: { x: 8, y: 3 },
          stroke: '#140a05',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setDepth(30);
      this.labels.set(c.id, txt);
    }

    this.initSpores();
    this.setupInput();
    this.centerCamera();
    this.scale.on('resize', () => this.centerCamera());
    this.cameras.main.setVisible(false);
    this.input.enabled = false;
  }

  private initSpores(): void {
    // Esporos bioluminescentes na Fazenda de Fungos
    for (let i = 0; i < 16; i++) {
      const hx = -460 + ((i * 37) % 175);
      const hy = 250 - ((i * 19) % 55);
      this.spores.push({
        x: hx,
        y: hy,
        vy: -(8 + (i % 5) * 3.5),
        vx: ((i % 3) - 1) * 4,
        size: 1.8 + (i % 3) * 0.9,
        color: i % 2 === 0 ? 0x69f0ae : 0x64ffda,
        phase: i * 0.9,
        homeX: hx,
        homeY: 255,
        rangeY: 85,
      });
    }
    // Poeira dourada nos raios de sol do Trono Real
    for (let i = 0; i < 12; i++) {
      const hx = -75 + ((i * 29) % 150);
      const hy = -125 + ((i * 23) % 90);
      this.spores.push({
        x: hx,
        y: hy,
        vy: 5 + (i % 4) * 2,
        vx: ((i % 3) - 1) * 2.5,
        size: 1.6 + (i % 2) * 0.9,
        color: 0xfff0a6,
        phase: i * 1.1,
        homeX: hx,
        homeY: -130,
        rangeY: 110,
      });
    }
    // Faiscas quentes das tochas no Quartel
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -92 : 92;
      const hx = side + ((i * 13) % 30) - 15;
      this.spores.push({
        x: hx,
        y: 250,
        vy: -(12 + (i % 4) * 4),
        vx: ((i % 3) - 1) * 5,
        size: 1.5 + (i % 2) * 0.7,
        color: 0xffab40,
        phase: i * 0.7,
        homeX: hx,
        homeY: 256,
        rangeY: 55,
      });
    }
  }

  private centerCamera(): void {
    const cam = this.cameras.main;
    const isDesktop = typeof window !== 'undefined' ? window.innerWidth >= 900 : true;
    // Deixa a area util a esquerda da barra lateral (330px) bem enquadrada no desktop
    const usableW = isDesktop ? Math.max(480, cam.width - 330) : cam.width;
    const usableH = Math.max(360, cam.height - 110);
    const zoom = Phaser.Math.Clamp(Math.min(usableW / 1260, usableH / 710), 0.48, 1.35);
    cam.setZoom(zoom);
    const shiftX = isDesktop ? 165 / zoom : 0;
    cam.centerOn(shiftX, 12);
  }

  private pickChamber(wx: number, wy: number): ChamberSpec | null {
    for (const c of CHAMBERS_LAYOUT) {
      if (Math.abs(wx - c.x) <= c.hitW / 2 && Math.abs(wy - c.y) <= c.hitH / 2) {
        return c;
      }
    }
    return null;
  }

  private setupInput(): void {
    const cam = this.cameras.main;
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (!this.cameras.main.visible) return;
      cam.setZoom(Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.92 : 1.09), 0.48, 1.8));
    });

    this.input.on('pointerdown', () => {
      this.dragMoved = false;
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.cameras.main.visible) return;
      if (p.isDown) {
        const dx = p.x - p.prevPosition.x;
        const dy = p.y - p.prevPosition.y;
        if (Math.abs(p.x - p.downX) + Math.abs(p.y - p.downY) > 6) this.dragMoved = true;
        if (this.dragMoved) {
          cam.scrollX = Phaser.Math.Clamp(cam.scrollX - dx / cam.zoom, -420, 420);
          cam.scrollY = Phaser.Math.Clamp(cam.scrollY - dy / cam.zoom, -240, 240);
        }
      }
      const w = cam.getWorldPoint(p.x, p.y);
      const hit = this.pickChamber(w.x, w.y);
      this.hoveredId = hit ? hit.id : null;
      this.input.setDefaultCursor(hit ? 'pointer' : 'default');
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.cameras.main.visible || this.dragMoved || !this.sim) return;
      const w = cam.getWorldPoint(p.x, p.y);
      const hit = this.pickChamber(w.x, w.y);
      if (!hit) return;
      const before = this.sim.state.chambers[hit.id];
      const ok = this.sim.buyChamber(hit.id, 1);
      if (ok) {
        playSfx('upgrade');
        this.spawnUpgradeBurst(hit.x, hit.y - 10, hit.accent, `Nv.${before + 1}!`);
        this.lastSig = '';
        this.redrawChambers();
        sceneBus.onTick();
      } else {
        playSfx('click');
        const cost = this.sim.chamberCost(hit.id, 1);
        this.spawnUpgradeBurst(hit.x, hit.y - 10, 0xff8a80, `🍃 ${formatNumber(cost, this.sim.state.settings.notation)}`);
      }
    });
  }

  private spawnUpgradeBurst(x: number, y: number, color: number, text: string): void {
    const txt = this.add
      .text(x, y - 10, text, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fff6b3',
        stroke: '#1b1008',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(40);
    this.tweens.add({
      targets: txt,
      y: y - 54,
      alpha: 0,
      duration: 750,
      onComplete: () => txt.destroy(),
    });
    if (this.textures.exists('particle')) {
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const p = this.add.image(x, y, 'particle').setTint(color).setScale(1.4).setDepth(38);
        this.tweens.add({
          targets: p,
          x: x + Math.cos(ang) * 44,
          y: y + Math.sin(ang) * 28,
          alpha: 0,
          scale: 0.2,
          duration: 420,
          onComplete: () => p.destroy(),
        });
      }
    }
  }

  private clearProps(): void {
    for (const o of this.propObjs) o.destroy();
    this.propObjs = [];
    for (const g of this.guardSprites) g.sprite.destroy();
    this.guardSprites = [];
  }

  private addProp(key: string, x: number, y: number, scale: number, depth = 8, flipX = false): Phaser.GameObjects.Image | null {
    if (!this.textures.exists(key)) return null;
    const img = this.add.image(x, y, key).setScale(scale).setDepth(depth).setFlipX(flipX);
    this.propObjs.push(img);
    return img;
  }

  private redrawChambers(): void {
    const sim = this.sim;
    if (!sim) return;
    const ch = sim.state.chambers;
    const sig = `${Object.values(ch).join(',')}|${Math.floor(sim.state.larvae)}|${sim.state.settings.locale}`;
    if (sig === this.lastSig) return;
    this.lastSig = sig;

    if (!this.bgImg && this.textures.exists('img:colony:bg')) {
      this.bgImg = this.add.image(0, 0, 'img:colony:bg').setDepth(0);
    }

    // Fallback estilizado caso o diorama ainda nao esteja disponivel
    this.fallbackGfx.clear();
    if (!this.bgImg) {
      this.fallbackGfx.fillStyle(0x4b7f36, 1);
      this.fallbackGfx.fillRect(-640, -360, 1280, 140);
      this.fallbackGfx.fillStyle(0x3b2416, 1);
      this.fallbackGfx.fillRect(-640, -220, 1280, 580);
      this.fallbackGfx.lineStyle(24, 0x1e110a, 1);
      for (const route of TUNNEL_ROUTES) {
        for (let i = 0; i < route.length - 1; i++) {
          this.fallbackGfx.lineBetween(route[i]!.x, route[i]!.y, route[i + 1]!.x, route[i + 1]!.y);
        }
      }
    }

    this.clearProps();

    // 1. Trono Real: Trono Dourado + Rainha em destaque + lanternas e cristais por nivel
    this.addProp('img:colony:throne', 0, -52, 0.72, 7);
    if (ch.throne >= 2) {
      this.addProp('img:colony:lantern', -82, -52, 0.56, 7);
      this.addProp('img:colony:lantern', 82, -52, 0.56, 7, true);
    }
    if (ch.throne >= 5) {
      this.addProp('img:colony:crystal', -112, -22, 0.45, 9);
      this.addProp('img:colony:crystal', 112, -22, 0.45, 9, true);
    }

    // 2. Camara das Operarias: Carrinhos de mineracao e ferramentas
    const wCount = Math.min(3, Math.max(1, Math.ceil(ch.workers / 4)));
    const wSpots: [number, number, number, boolean][] = [
      [-370, 44, 0.68, false],
      [-435, 50, 0.54, true],
      [-298, 52, 0.52, false],
    ];
    for (let i = 0; i < wCount; i++) {
      const [px, py, sc, fl] = wSpots[i]!;
      this.addProp('img:colony:workers', px, py, sc, 8 + i, fl);
    }
    if (ch.workers >= 5) this.addProp('img:colony:lantern', -315, 16, 0.46, 7);

    // 3. Bercario: Berco de folhas cheio de ovos/larvas conforme nivel e larvas disponiveis
    const nCount = Math.min(3, Math.max(1, Math.ceil((ch.nursery + Math.floor(sim.state.larvae / 3)) / 3)));
    const nSpots: [number, number, number, boolean][] = [
      [365, 48, 0.68, false],
      [295, 54, 0.52, true],
      [435, 52, 0.54, false],
    ];
    for (let i = 0; i < nCount; i++) {
      const [px, py, sc, fl] = nSpots[i]!;
      this.addProp('img:colony:nursery', px, py, sc, 8 + i, fl);
    }

    // 4. Fazenda de Fungos: Cogumelos bioluminescentes crescendo com o nivel
    const fCount = ch.fungus > 0 ? Math.min(4, 1 + Math.floor(ch.fungus / 2)) : 1;
    const fSpots: [number, number, number, boolean][] = [
      [-382, 224, ch.fungus > 0 ? 0.72 : 0.45, false],
      [-446, 232, 0.56, true],
      [-312, 232, 0.54, false],
      [-352, 240, 0.46, true],
    ];
    for (let i = 0; i < fCount; i++) {
      const [px, py, sc, fl] = fSpots[i]!;
      const sp = this.addProp('img:colony:fungus', px, py, sc, 8 + i, fl);
      if (sp && ch.fungus === 0) sp.setAlpha(0.45);
    }

    // 5. Despensa: Pilhas de pao, mel, frutas e cubos de acucar
    const pCount = ch.pantry > 0 ? Math.min(4, 1 + Math.floor(ch.pantry / 2)) : 1;
    const pSpots: [number, number, number, boolean][] = [
      [375, 226, ch.pantry > 0 ? 0.72 : 0.42, false],
      [308, 234, 0.55, true],
      [438, 234, 0.55, false],
      [345, 240, 0.48, false],
    ];
    for (let i = 0; i < pCount; i++) {
      const [px, py, sc, fl] = pSpots[i]!;
      const sp = this.addProp('img:colony:pantry', px, py, sc, 8 + i, fl);
      if (sp && ch.pantry === 0) sp.setAlpha(0.42);
    }

    // 6. Quartel Subterraneo: Arsenal de armas + formigas guardas em patrulha
    const bRack = this.addProp('img:colony:barracks', 0, 262, ch.barracks > 0 ? 0.74 : 0.48, 8);
    if (bRack && ch.barracks === 0) bRack.setAlpha(0.42);
    if (ch.barracks >= 3) {
      this.addProp('img:colony:barracks', -72, 274, 0.52, 8, true);
      this.addProp('img:colony:barracks', 72, 274, 0.52, 8, false);
    }
    if (ch.barracks >= 1) {
      const guardKeys = ['img:ant:soldier', 'img:ant:cutter', 'img:ant:bomber'];
      const gCount = Math.min(3, 1 + Math.floor(ch.barracks / 3));
      for (let i = 0; i < gCount; i++) {
        const key = this.textures.exists(guardKeys[i]!) ? guardKeys[i]! : 'ant:soldier:0';
        const gx = i === 0 ? -42 : i === 1 ? 46 : 4;
        const gy = 294;
        const sp = this.add
          .image(gx, gy, key)
          .setScale(this.textures.exists(guardKeys[i]!) ? 0.48 : 0.85)
          .setDepth(13)
          .setFlipX(i === 1);
        this.guardSprites.push({ sprite: sp, baseX: gx, baseY: gy, phase: i * 1.9 });
      }
    }

    // Atualiza etiquetas localizadas de cada caverna
    for (const c of CHAMBERS_LAYOUT) {
      const lvl = ch[c.id];
      const cost = sim.chamberCost(c.id, 1);
      const canBuy = sim.state.food.gte(cost);
      const lbl = this.labels.get(c.id);
      if (lbl) {
        lbl.setText(`${t(`chamber.${c.id}.name`)} · Nv.${lvl}`);
        lbl.setColor(canBuy ? '#ffe57f' : '#d7cbb8');
      }
    }

    // Ajusta numero de operarias reais trafegando pelos tuneis curvos
    const hasRealWorker = this.textures.exists('img:worker_ant');
    const hasRealCrumb = this.textures.exists('img:crumb');
    const targetWalkers = Math.min(26, Math.max(2, ch.workers));
    while (this.walkers.length < targetWalkers) {
      const idx = this.walkers.length;
      const route = TUNNEL_ROUTES[idx % TUNNEL_ROUTES.length]!;
      const start = route[0]!;
      const sprite = this.add
        .image(start.x, start.y, hasRealWorker ? 'img:worker_ant' : 'worker_ant:0')
        .setDepth(15)
        .setScale(hasRealWorker ? 0.42 : 0.72);
      const crumb = this.add
        .image(start.x, start.y - 8, hasRealCrumb ? 'img:crumb' : 'crumb')
        .setDepth(16)
        .setScale(hasRealCrumb ? 0.4 : 0.45);
      this.walkers.push({
        sprite,
        crumb,
        route,
        t: (idx * 0.19) % 1,
        dir: idx % 2 === 0 ? 1 : -1,
        speed: 0.14 + (idx % 5) * 0.028,
        phase: idx * 1.3,
      });
    }
    while (this.walkers.length > targetWalkers) {
      const w = this.walkers.pop()!;
      w.sprite.destroy();
      w.crumb.destroy();
    }
  }

  private sampleRoute(route: Pt[], t: number): { x: number; y: number; dx: number; dy: number } {
    const segs = route.length - 1;
    const scaled = Phaser.Math.Clamp(t, 0, 1) * segs;
    const idx = Math.min(segs - 1, Math.floor(scaled));
    const local = scaled - idx;
    const a = route[idx]!;
    const b = route[idx + 1]!;
    return {
      x: a.x + (b.x - a.x) * local,
      y: a.y + (b.y - a.y) * local,
      dx: b.x - a.x,
      dy: b.y - a.y,
    };
  }

  update(time: number, delta: number): void {
    if (!this.cameras.main.visible || !this.sim) return;
    this.redrawChambers();

    const rm = this.sim.state.settings.reduceMotion;
    const dt = Math.min(0.1, delta / 1000);

    // Rainha viva no Trono Real
    const hasRealQueen = this.textures.exists('img:queen');
    if (hasRealQueen) {
      const bob = rm ? 0 : Math.sin(time / 340) * 2.2;
      this.queen.setTexture('img:queen').setPosition(0, -48 + bob).setScale(0.68);
    } else {
      this.queen.setTexture(`queen:${Math.floor(time / 260) % FRAMES}`);
    }

    // Guardas do Quartel
    for (const g of this.guardSprites) {
      const patrol = rm ? 0 : Math.sin(time / 950 + g.phase) * 14;
      const bob = rm ? 0 : Math.abs(Math.sin(time / 140 + g.phase)) * 1.8;
      g.sprite.setPosition(g.baseX + patrol, g.baseY - bob);
      g.sprite.setFlipX(Math.cos(time / 950 + g.phase) < 0);
    }

    // Operarias caminhando pelos tuneis curvos
    const hasRealWorker = this.textures.exists('img:worker_ant');
    const frame = Math.floor(time / 120) % FRAMES;
    for (const w of this.walkers) {
      w.t += w.dir * dt * w.speed;
      if (w.t >= 1) {
        w.t = 1;
        w.dir = -1;
      } else if (w.t <= 0) {
        w.t = 0;
        w.dir = 1;
      }
      const pos = this.sampleRoute(w.route, w.t);
      const vx = pos.dx * w.dir;
      const bob = rm ? 0 : Math.abs(Math.sin(time / 95 + w.phase)) * 2.2;
      const tilt = rm ? 0 : Math.sin(time / 95 + w.phase) * 0.08;
      w.sprite
        .setPosition(pos.x, pos.y - bob)
        .setRotation(tilt)
        .setFlipX(vx < 0);
      if (!hasRealWorker) w.sprite.setTexture(`worker_ant:${frame}`);
      w.crumb.setVisible(w.dir > 0).setPosition(pos.x + (vx < 0 ? -9 : 9), pos.y - 10 - bob);
    }

    // Iluminacao dinamica (tochas, raios de sol, bioluminescencia e esporos flutuantes)
    this.lightGfx.clear();
    if (!rm) {
      for (const l of LIGHT_SPOTS) {
        const pulse = 0.82 + 0.18 * Math.sin(time / l.speed + l.x * 0.05);
        this.lightGfx.fillStyle(l.color, l.alpha * pulse);
        this.lightGfx.fillCircle(l.x, l.y, l.r * pulse);
        this.lightGfx.fillStyle(l.color, l.alpha * 0.45 * pulse);
        this.lightGfx.fillCircle(l.x, l.y, l.r * 1.45 * pulse);
      }
      for (const sp of this.spores) {
        sp.x += sp.vx * dt + Math.sin(time / 480 + sp.phase) * 4 * dt;
        sp.y += sp.vy * dt;
        if (Math.abs(sp.y - sp.homeY) > sp.rangeY) {
          sp.y = sp.homeY;
          sp.x = sp.homeX;
        }
        const a = 0.45 + 0.45 * Math.sin(time / 320 + sp.phase);
        this.lightGfx.fillStyle(sp.color, a);
        this.lightGfx.fillCircle(sp.x, sp.y, sp.size);
      }
    }

    // Destaque suave da caverna sob o mouse (clicavel para upgrade direto!)
    this.hoverGfx.clear();
    if (this.hoveredId) {
      const c = CHAMBERS_LAYOUT.find((x) => x.id === this.hoveredId);
      if (c) {
        const pulse = 0.55 + 0.45 * Math.sin(time / 160);
        const canBuy = this.sim.state.food.gte(this.sim.chamberCost(c.id, 1));
        this.hoverGfx.lineStyle(3, canBuy ? 0xffd23f : c.accent, 0.55 + pulse * 0.4);
        this.hoverGfx.strokeRoundedRect(c.x - c.hitW / 2, c.y - c.hitH / 2, c.hitW, c.hitH, 24);
      }
    }
  }
}
