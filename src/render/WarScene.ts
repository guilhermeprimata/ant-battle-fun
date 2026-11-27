import Phaser from 'phaser';
import type { WarBattle } from '../core/war/war';
import { FRAMES } from './TextureFactory';

/** Cena da batalha de Guerra de Hordas: 3 faixas isometricas horizontais contra o Salao Real rival. */
export class WarScene extends Phaser.Scene {
  private battle: WarBattle | null = null;
  private gfx!: Phaser.GameObjects.Graphics;
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private hallSprite!: Phaser.GameObjects.Image;
  private hallBar!: Phaser.GameObjects.Graphics;
  private acc = 0;
  onFinish?: () => void;

  constructor() {
    super('War');
  }

  setBattle(b: WarBattle | null, onFinish?: () => void): void {
    this.battle = b;
    this.onFinish = onFinish;
    for (const sp of this.sprites.values()) sp.destroy();
    this.sprites.clear();
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x2a1f16);
    this.gfx = this.add.graphics();
    this.hallSprite = this.add.image(280, 0, 'queen:0').setDepth(20).setFlipX(true);
    this.hallBar = this.add.graphics().setDepth(30);
    this.drawField();
    this.centerCamera();
    this.scale.on('resize', () => this.centerCamera());
    this.cameras.main.setVisible(false);
  }

  private centerCamera(): void {
    const cam = this.cameras.main;
    const desktopOffset = cam.width >= 900 ? 110 : 0;
    cam.centerOn(20 + desktopOffset, 0);
    cam.setZoom(Phaser.Math.Clamp(Math.min((cam.width - desktopOffset * 2) / 680, cam.height / 420), 0.55, 1.35));
  }

  private drawField(): void {
    const g = this.gfx;
    g.clear();
    // 3 faixas paralelas levemente inclinadas (estilo isometrico horizontal)
    for (let lane = 0; lane < 3; lane++) {
      const cy = (lane - 1) * 90;
      g.fillStyle(lane % 2 === 0 ? 0x6b4f35 : 0x5c422c, 1);
      g.fillRoundedRect(-290, cy - 32, 580, 64, 12);
      g.lineStyle(2, 0x99744d, 0.7);
      g.strokeRoundedRect(-290, cy - 32, 580, 64, 12);
    }
    // salao real rival a direita
    g.fillStyle(0x3b1a14, 1);
    g.fillEllipse(280, 0, 110, 220);
    g.lineStyle(3, 0xff595e, 0.9);
    g.strokeEllipse(280, 0, 110, 220);
  }

  private toPos(lane: number, x: number): { sx: number; sy: number } {
    return { sx: -260 + (x / 10) * 510, sy: (lane - 1) * 90 };
  }

  update(time: number, delta: number): void {
    if (!this.cameras.main.visible || !this.battle) return;
    const b = this.battle;
    if (!b.finished) {
      this.acc = Math.min(this.acc + delta, 200);
      while (this.acc >= b.dt * 1000 && !b.finished) {
        this.acc -= b.dt * 1000;
        b.tick();
      }
      if (b.finished) this.onFinish?.();
    }

    const f = Math.floor(time / 120) % FRAMES;
    this.hallSprite.setTexture(`queen:${f}`);
    this.hallBar.clear();
    const ratio = Math.max(0, b.hallHp / b.hallMaxHp);
    this.hallBar.fillStyle(0x111111, 0.9);
    this.hallBar.fillRect(236, -54, 88, 10);
    this.hallBar.fillStyle(0xff4d4d, 1);
    this.hallBar.fillRect(238, -52, 84 * ratio, 6);

    const alive = new Set<number>();
    for (const u of b.units) {
      alive.add(u.id);
      let sp = this.sprites.get(u.id);
      const tex = `ant:${u.def}:${f}`;
      if (!sp) {
        sp = this.add.image(0, 0, tex).setDepth(10 + u.lane);
        this.sprites.set(u.id, sp);
      }
      const p = this.toPos(u.lane, u.x);
      sp.setTexture(tex).setPosition(p.sx, p.sy).setFlipX(u.retreatT > 0).setScale(0.95);
    }
    for (const d of b.defenders) {
      alive.add(d.id);
      let sp = this.sprites.get(d.id);
      const tex = `ant:${d.def}:${f}`;
      if (!sp) {
        sp = this.add.image(0, 0, tex).setDepth(10 + d.lane).setTint(0xff9aa2);
        this.sprites.set(d.id, sp);
      }
      const p = this.toPos(d.lane, d.x);
      sp.setTexture(tex).setPosition(p.sx, p.sy).setFlipX(true).setScale(1.0);
    }
    for (const [id, sp] of this.sprites) {
      if (!alive.has(id)) {
        sp.destroy();
        this.sprites.delete(id);
      }
    }
  }
}
