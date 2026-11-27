import Phaser from 'phaser';
import type { Simulation } from '../core/sim/simulation';
import type { ChamberId } from '../core/types';
import { FRAMES } from './TextureFactory';

interface ChamberPos {
  id: ChamberId;
  x: number;
  y: number;
  color: number;
}

const LAYOUT: ChamberPos[] = [
  { id: 'throne', x: 0, y: -60, color: 0xe8b931 },
  { id: 'workers', x: -190, y: -20, color: 0xc27b38 },
  { id: 'fungus', x: -140, y: 110, color: 0x4ca64c },
  { id: 'nursery', x: 190, y: -20, color: 0xf2a6c8 },
  { id: 'pantry', x: 140, y: 110, color: 0xd98a2b },
  { id: 'barracks', x: 0, y: 145, color: 0xb5301f },
];

interface Walker {
  sprite: Phaser.GameObjects.Image;
  crumb: Phaser.GameObjects.Image;
  t: number;
  dir: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

/** Cena em corte isometrico do formigueiro mostrando as 6 camaras e operarias andando. */
export class ColonyScene extends Phaser.Scene {
  private sim?: Simulation;
  private gfx!: Phaser.GameObjects.Graphics;
  private queen!: Phaser.GameObjects.Image;
  private walkers: Walker[] = [];
  private lastSig = '';
  private labels = new Map<ChamberId, Phaser.GameObjects.Text>();

  constructor() {
    super('Colony');
  }

  setSimulation(sim: Simulation): void {
    this.sim = sim;
    this.lastSig = '';
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x2b1b12);
    this.gfx = this.add.graphics();
    this.queen = this.add.image(0, -68, 'queen:0').setDepth(20);
    for (const c of LAYOUT) {
      const txt = this.add
        .text(c.x, c.y + 42, '', {
          fontFamily: 'Nunito, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffe8b3',
          stroke: '#1a0e07',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(30);
      this.labels.set(c.id, txt);
    }
    this.centerCamera();
    this.scale.on('resize', () => this.centerCamera());
    this.cameras.main.setVisible(false);
  }

  private centerCamera(): void {
    const cam = this.cameras.main;
    cam.centerOn(0, 40);
    const zoom = Phaser.Math.Clamp(Math.min(cam.width / 720, cam.height / 520), 0.55, 1.45);
    cam.setZoom(zoom);
  }

  private redrawChambers(): void {
    const sim = this.sim;
    if (!sim) return;
    const ch = sim.state.chambers;
    const sig = Object.values(ch).join(',') + '|' + Math.floor(sim.state.larvae);
    if (sig === this.lastSig) return;
    this.lastSig = sig;

    const g = this.gfx;
    g.clear();

    // corte da terra e superficie
    g.fillStyle(0x4b7f36, 1);
    g.fillRect(-500, -240, 1000, 90);
    g.fillStyle(0x3b2416, 1);
    g.fillRect(-500, -150, 1000, 480);

    // tuneis ligando o trono as camaras
    g.lineStyle(22, 0x1e110a, 1);
    for (const c of LAYOUT) {
      if (c.id === 'throne') continue;
      g.lineBetween(0, -55, c.x, c.y);
    }
    g.lineBetween(-190, -20, -140, 110);
    g.lineBetween(-140, 110, 140, 110);

    // desenha cada camara proporcional ao nivel
    for (const c of LAYOUT) {
      const lvl = ch[c.id];
      const grow = Math.min(26, lvl * 1.8);
      const rx = 56 + grow;
      const ry = 32 + grow * 0.5;
      g.fillStyle(0x160c07, 1);
      g.fillEllipse(c.x, c.y, rx * 2 + 8, ry * 2 + 8);
      g.fillStyle(0x523421, 1);
      g.fillEllipse(c.x, c.y, rx * 2, ry * 2);
      g.lineStyle(2.5, c.color, lvl > 0 ? 0.95 : 0.35);
      g.strokeEllipse(c.x, c.y, rx * 2, ry * 2);

      // props por camara conforme nivel
      if (c.id === 'fungus' && lvl > 0) {
        const count = Math.min(6, 1 + Math.floor(lvl / 2));
        for (let i = 0; i < count; i++) {
          const ox = c.x - 24 + i * 10;
          g.fillStyle(0x7be07b, 1);
          g.fillCircle(ox, c.y - 2 + (i % 2) * 5, 5);
        }
      } else if (c.id === 'nursery') {
        const eggs = Math.min(8, Math.floor(sim.state.larvae));
        for (let i = 0; i < eggs; i++) {
          g.fillStyle(0xfff1d6, 1);
          g.fillEllipse(c.x - 22 + (i % 4) * 14, c.y - 4 + Math.floor(i / 4) * 10, 8, 5);
        }
      } else if (c.id === 'pantry' && lvl > 0) {
        const stacks = Math.min(5, lvl);
        for (let i = 0; i < stacks; i++) {
          g.fillStyle(0xffc83d, 1);
          g.fillRect(c.x - 24 + i * 11, c.y - 4, 8, 8);
        }
      }
      this.labels.get(c.id)?.setText(`Nv.${lvl}`);
    }

    // ajusta numero de operarias andando
    const targetWalkers = Math.min(24, ch.workers);
    while (this.walkers.length < targetWalkers) {
      const idx = this.walkers.length;
      const from = idx % 2 === 0 ? LAYOUT[1]! : LAYOUT[2]!;
      const to = idx % 2 === 0 ? LAYOUT[4]! : LAYOUT[0]!;
      const sprite = this.add.image(from.x, from.y, 'worker_ant:0').setDepth(15).setScale(0.75);
      const crumb = this.add.image(from.x, from.y - 6, 'crumb').setDepth(16).setScale(0.45);
      this.walkers.push({ sprite, crumb, t: (idx * 0.23) % 1, dir: 1, from, to });
    }
    while (this.walkers.length > targetWalkers) {
      const w = this.walkers.pop()!;
      w.sprite.destroy();
      w.crumb.destroy();
    }
  }

  update(time: number, delta: number): void {
    if (!this.cameras.main.visible || !this.sim) return;
    this.redrawChambers();
    this.queen.setTexture(`queen:${Math.floor(time / 260) % FRAMES}`);
    const frame = Math.floor(time / 120) % FRAMES;
    const dt = delta / 1000;
    for (const w of this.walkers) {
      w.t += w.dir * dt * 0.35;
      if (w.t >= 1) {
        w.t = 1;
        w.dir = -1;
      } else if (w.t <= 0) {
        w.t = 0;
        w.dir = 1;
      }
      const x = w.from.x + (w.to.x - w.from.x) * w.t;
      const y = w.from.y + (w.to.y - w.from.y) * w.t;
      w.sprite.setPosition(x, y).setTexture(`worker_ant:${frame}`).setFlipX(w.dir < 0 ? w.to.x > w.from.x : w.to.x < w.from.x);
      w.crumb.setVisible(w.dir > 0).setPosition(x + (w.dir > 0 ? 8 : -8), y - 6);
    }
  }
}
