import Phaser from 'phaser';
import { Rng } from '../core/math/rng';

interface CloudObj {
  gfx: Phaser.GameObjects.Image;
  layer: number;
  baseX: number;
  baseY: number;
  speed: number;
  parallax: number;
}

interface BirdObj {
  sprite: Phaser.GameObjects.Image | null;
  x: number;
  y: number;
  speed: number;
  wingPhase: number;
  scale: number;
  parallax: number;
}

interface PlaneObj {
  sprite: Phaser.GameObjects.Image | null;
  x: number;
  y: number;
  speed: number;
  dir: 1 | -1;
  cooldown: number;
}

interface MoteObj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

interface CloudShadow {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
}

const SKY_PALETTES: Record<string, { top: number; mid: number; hor: number; sun: number; hillFar: number; hillNear: number; mote: number }> = {
  garden: { top: 0x2b7cb3, mid: 0x6ec3e8, hor: 0xdff6cf, sun: 0xfff3a3, hillFar: 0x457d3e, hillNear: 0x2f6029, mote: 0xfff7b8 },
  forest: { top: 0x162f3b, mid: 0x2a5752, hor: 0x659971, sun: 0xd9f99d, hillFar: 0x1c4028, hillNear: 0x122b1a, mote: 0xbef264 },
  desert: { top: 0x994218, mid: 0xe68a39, hor: 0xffe09c, sun: 0xfff9db, hillFar: 0x9c5a27, hillNear: 0x733d17, mote: 0xffe8a3 },
  swamp: { top: 0x1f1938, mid: 0x3b426b, hor: 0x6d9c8e, sun: 0xd0ebff, hillFar: 0x243b3e, hillNear: 0x18282b, mote: 0x99e9f2 },
  city: { top: 0x1d1736, mid: 0x5c2c63, hor: 0xf28b50, sun: 0xffd166, hillFar: 0x2a243b, hillNear: 0x1a1726, mote: 0x74c0fc },
  jungle: { top: 0x134e5e, mid: 0x2c8c7c, hor: 0xa8e6cf, sun: 0xfff3b0, hillFar: 0x1b4d3e, hillNear: 0x0f3327, mote: 0x80ed99 },
  abyss: { top: 0x090312, mid: 0x240b36, hor: 0x591c6e, sun: 0xc77dff, hillFar: 0x1c0829, hillNear: 0x10041a, mote: 0x00f5d4 },
};

/**
 * Fundo atmosferico com ceu em degradê, raios solares, 2 camadas de horizonte,
 * 5 camadas de nuvens ilustradas em paralaxe, passaros, biplano retro, particulas
 * atmosfericas e sombras de nuvens deslizando sobre o terreno isometrico.
 */
export class ParallaxBackdrop {
  private skyGfx: Phaser.GameObjects.Graphics;
  private horizonFar: Phaser.GameObjects.Graphics;
  private horizonNear: Phaser.GameObjects.Graphics;
  private lifeGfx: Phaser.GameObjects.Graphics;
  private shadowGfx: Phaser.GameObjects.Graphics;
  private clouds: CloudObj[] = [];
  private birds: BirdObj[] = [];
  private plane: PlaneObj;
  private motes: MoteObj[] = [];
  private cloudShadows: CloudShadow[] = [];
  private biomeId = 'garden';
  private rng = new Rng(1984);

  constructor(private scene: Phaser.Scene, biomeId: string) {
    this.biomeId = biomeId;
    this.ensureCloudTextures();

    this.skyGfx = scene.add.graphics().setScrollFactor(0).setDepth(-2e6);
    this.horizonFar = scene.add.graphics().setScrollFactor(0).setDepth(-1.95e6);
    this.horizonNear = scene.add.graphics().setScrollFactor(0).setDepth(-1.9e6);
    this.lifeGfx = scene.add.graphics().setScrollFactor(0).setDepth(-1.82e6);
    this.shadowGfx = scene.add.graphics().setDepth(-5e5);

    this.initClouds();
    this.initSkyLife();
    const hasPlane = scene.textures.exists('img:sky:biplane');
    const planeSprite = hasPlane
      ? scene.add.image(-140, 84, 'img:sky:biplane').setScrollFactor(0).setDepth(-1.81e6).setScale(0.56).setVisible(false)
      : null;
    this.plane = { sprite: planeSprite, x: -120, y: 84, speed: 54, dir: 1, cooldown: 3 };
    this.redrawSky();
  }

  private ensureCloudTextures(): void {
    const tex = this.scene.textures;
    if (tex.exists('img:sky:cloud') || tex.exists('cloud:0')) return;
    const g = this.scene.make.graphics({ x: 0, y: 0 }, false);
    const r = new Rng(7711);
    for (let v = 0; v < 4; v++) {
      const w = 136;
      const h = 56;
      g.fillStyle(0xcbd5e1, 0.72);
      g.fillEllipse(w * 0.5, h * 0.66, w * 0.74, h * 0.42);
      g.fillStyle(0xffffff, 0.94);
      const puffs = 4 + (v % 3);
      for (let i = 0; i < puffs; i++) {
        const px = w * (0.24 + (i / (puffs - 1)) * 0.52);
        const py = h * (0.48 - Math.sin((i / (puffs - 1)) * Math.PI) * 0.16 + (r.next() - 0.5) * 0.08);
        const rad = 14 + r.next() * 12;
        g.fillCircle(px, py, rad);
      }
      g.fillEllipse(w * 0.5, h * 0.58, w * 0.66, h * 0.36);
      g.generateTexture(`cloud:${v}`, w, h);
      g.clear();
    }
    g.destroy();
  }

  private initClouds(): void {
    const hasRealCloud = this.scene.textures.exists('img:sky:cloud');
    const layers = [
      { parallax: 0.05, speed: 5, scale: 0.45, alpha: 0.42, yMin: 24, yMax: 78, count: 4 },
      { parallax: 0.11, speed: 9, scale: 0.6, alpha: 0.52, yMin: 38, yMax: 112, count: 4 },
      { parallax: 0.19, speed: 15, scale: 0.76, alpha: 0.62, yMin: 56, yMax: 148, count: 4 },
      { parallax: 0.29, speed: 22, scale: 0.92, alpha: 0.7, yMin: 72, yMax: 185, count: 3 },
      { parallax: 0.42, speed: 32, scale: 1.1, alpha: 0.48, yMin: 95, yMax: 220, count: 2 },
    ];
    for (let li = 0; li < layers.length; li++) {
      const cfg = layers[li]!;
      for (let i = 0; i < cfg.count; i++) {
        const bx = this.rng.next() * 1800 - 150;
        const by = cfg.yMin + this.rng.next() * (cfg.yMax - cfg.yMin);
        const key = hasRealCloud ? 'img:sky:cloud' : `cloud:${(li + i) % 4}`;
        const img = this.scene.add
          .image(bx, by, key)
          .setScrollFactor(0)
          .setDepth(-1.92e6 + li * 1000)
          .setScale(cfg.scale * (0.85 + this.rng.next() * 0.35))
          .setFlipX(this.rng.next() < 0.5)
          .setAlpha(cfg.alpha);
        this.clouds.push({
          gfx: img,
          layer: li,
          baseX: bx,
          baseY: by,
          speed: cfg.speed * (0.75 + this.rng.next() * 0.5),
          parallax: cfg.parallax,
        });
      }
    }
    for (let i = 0; i < 4; i++) {
      this.cloudShadows.push({
        x: -350 + i * 240,
        y: 80 + i * 110,
        rx: 120 + this.rng.next() * 80,
        ry: 55 + this.rng.next() * 35,
        speed: 14 + this.rng.next() * 10,
      });
    }
  }

  private initSkyLife(): void {
    const hasBird = this.scene.textures.exists('img:sky:bird');
    for (let i = 0; i < 6; i++) {
      const scale = 0.42 + this.rng.next() * 0.25;
      const sp = hasBird
        ? this.scene.add.image(0, 0, 'img:sky:bird').setScrollFactor(0).setDepth(-1.815e6).setScale(scale).setFlipX(true).setAlpha(0.88)
        : null;
      this.birds.push({
        sprite: sp,
        x: this.rng.next() * 1500,
        y: 52 + this.rng.next() * 140,
        speed: 28 + this.rng.next() * 24,
        wingPhase: this.rng.next() * 6.28,
        scale,
        parallax: 0.16 + this.rng.next() * 0.14,
      });
    }
    for (let i = 0; i < 24; i++) {
      this.motes.push({
        x: this.rng.next() * 1600,
        y: this.rng.next() * 900,
        vx: 6 + this.rng.next() * 12,
        vy: -4 + this.rng.next() * 8,
        size: 1.4 + this.rng.next() * 2.2,
        alpha: 0.25 + this.rng.next() * 0.5,
        phase: this.rng.next() * 6.28,
      });
    }
  }

  setBiome(biomeId: string): void {
    this.biomeId = biomeId;
    this.redrawSky();
  }

  redrawSky(): void {
    const w = Math.max(1280, this.scene.scale.width);
    const h = Math.max(720, this.scene.scale.height);
    const pal = SKY_PALETTES[this.biomeId] ?? SKY_PALETTES.garden!;

    this.skyGfx.clear();
    const bands = 16;
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      const col = t < 0.5 ? lerpColor(pal.top, pal.mid, t * 2) : lerpColor(pal.mid, pal.hor, (t - 0.5) * 2);
      this.skyGfx.fillStyle(col, 1);
      this.skyGfx.fillRect(0, (i / bands) * h, w, h / bands + 2);
    }

    const sunX = w * 0.78;
    const sunY = h * 0.18;
    this.skyGfx.fillStyle(pal.sun, 0.14);
    this.skyGfx.fillCircle(sunX, sunY, 110);
    this.skyGfx.fillStyle(pal.sun, 0.28);
    this.skyGfx.fillCircle(sunX, sunY, 64);
    this.skyGfx.fillStyle(pal.sun, 0.92);
    this.skyGfx.fillCircle(sunX, sunY, 34);

    this.skyGfx.fillStyle(pal.sun, 0.06);
    for (let r = 0; r < 4; r++) {
      const sx = sunX - 20 + r * 14;
      this.skyGfx.fillTriangle(sx, sunY, sx - 260 - r * 70, h, sx - 160 - r * 60, h);
    }

    this.horizonFar.clear();
    this.horizonFar.fillStyle(pal.hillFar, 0.55);
    const hillY = h * 0.44;
    for (let x = -200; x < w + 400; x += 170) {
      if (this.biomeId === 'city') {
        const bh = 55 + ((Math.abs(x) * 13) % 90);
        this.horizonFar.fillRect(x, hillY - bh + 50, 95, bh + h);
      } else {
        this.horizonFar.fillEllipse(x, hillY + 80, 290, 150 + ((Math.abs(x) * 7) % 60));
      }
    }

    this.horizonNear.clear();
    this.horizonNear.fillStyle(pal.hillNear, 0.42);
    for (let x = -240; x < w + 400; x += 220) {
      this.horizonNear.fillEllipse(x + 60, h * 0.54 + 90, 340, 140);
    }

    const cloudTint = this.biomeId === 'desert' ? 0xffe8c2 : this.biomeId === 'city' ? 0xffb3c6 : this.biomeId === 'abyss' ? 0x9d4edd : 0xffffff;
    for (const c of this.clouds) c.gfx.setTint(cloudTint);
  }

  update(time: number, dtMs: number, reduceMotion: boolean, quality: 'low' | 'med' | 'high'): void {
    const dt = Math.min(0.1, dtMs / 1000);
    const cam = this.scene.cameras.main;
    const w = Math.max(1280, this.scene.scale.width);
    const h = Math.max(720, this.scene.scale.height);
    const scrollX = cam.scrollX;
    const scrollY = cam.scrollY;

    this.horizonFar.setPosition(-scrollX * 0.08, -scrollY * 0.04);
    this.horizonNear.setPosition(-scrollX * 0.16, -scrollY * 0.08);

    const speedScale = reduceMotion ? 0 : 1;
    for (const c of this.clouds) {
      c.baseX += c.speed * dt * speedScale;
      if (c.baseX > w + 220) c.baseX = -220;
      const px = ((c.baseX - scrollX * c.parallax) % (w + 440) + (w + 440)) % (w + 440) - 220;
      const py = c.baseY - scrollY * c.parallax * 0.35;
      c.gfx.setPosition(px, py);
    }

    this.lifeGfx.clear();
    const pal = SKY_PALETTES[this.biomeId] ?? SKY_PALETTES.garden!;
    const showLife = !reduceMotion && quality !== 'low';

    for (const b of this.birds) {
      if (!showLife) {
        b.sprite?.setVisible(false);
        continue;
      }
      b.x += b.speed * dt;
      if (b.x > w + 80) {
        b.x = -80;
        b.y = 42 + ((b.y * 1.37) % 140);
      }
      const bx = b.x - scrollX * b.parallax;
      const by = b.y - scrollY * b.parallax * 0.3 + Math.sin(time / 220 + b.wingPhase) * 4.5;
      if (b.sprite) {
        const flapY = 0.78 + Math.abs(Math.sin(time / 120 + b.wingPhase)) * 0.32;
        b.sprite.setVisible(true).setPosition(bx, by).setScale(b.scale, b.scale * flapY);
      } else {
        this.lifeGfx.lineStyle(2, 0x1c1917, 0.72);
        const flap = Math.sin(time / 110 + b.wingPhase) * 5 * b.scale;
        const span = 12 * b.scale;
        this.lifeGfx.lineBetween(bx - span, by - flap, bx, by);
        this.lifeGfx.lineBetween(bx, by, bx + span, by - flap);
      }
    }

    if (showLife) {
      if (this.plane.cooldown > 0) {
        this.plane.cooldown -= dt;
        this.plane.sprite?.setVisible(false);
      } else {
        this.plane.x += this.plane.speed * this.plane.dir * dt;
        const px = this.plane.x - scrollX * 0.12;
        const py = this.plane.y - scrollY * 0.05 + Math.sin(time / 350) * 3;
        this.lifeGfx.fillStyle(0xffffff, 0.45);
        for (let t = 1; t <= 8; t++) {
          this.lifeGfx.fillCircle(px - this.plane.dir * (18 + t * 11), py + Math.sin(t) * 1.4, 2.6 - t * 0.22);
        }
        if (this.plane.sprite) {
          this.plane.sprite.setVisible(true).setPosition(px, py).setFlipX(this.plane.dir === -1);
        } else {
          this.lifeGfx.fillStyle(0xd93829, 0.92);
          this.lifeGfx.fillEllipse(px, py, 20, 6);
          this.lifeGfx.fillStyle(0xffd23f, 0.95);
          this.lifeGfx.fillRect(px - 3, py - 8, 6, 16);
        }

        if ((this.plane.dir === 1 && this.plane.x > w + 260) || (this.plane.dir === -1 && this.plane.x < -260)) {
          this.plane.dir = this.plane.dir === 1 ? -1 : 1;
          this.plane.x = this.plane.dir === 1 ? -140 : w + 140;
          this.plane.y = 58 + ((time * 0.03) % 90);
          this.plane.cooldown = 10;
        }
      }

      const moteCap = quality === 'high' ? this.motes.length : 10;
      for (let i = 0; i < moteCap; i++) {
        const m = this.motes[i]!;
        m.x = (m.x + m.vx * dt + w) % w;
        m.y = (m.y + m.vy * dt + h) % h;
        const pulse = 0.5 + 0.5 * Math.sin(time / 420 + m.phase);
        this.lifeGfx.fillStyle(pal.mote, m.alpha * pulse);
        this.lifeGfx.fillCircle(m.x, m.y, m.size);
      }
    } else {
      this.plane.sprite?.setVisible(false);
    }

    this.shadowGfx.clear();
    if (showLife) {
      this.shadowGfx.fillStyle(0x09160a, 0.09);
      for (const cs of this.cloudShadows) {
        cs.x += cs.speed * dt;
        if (cs.x > 650) cs.x = -650;
        this.shadowGfx.fillEllipse(cs.x, cs.y, cs.rx * 2, cs.ry * 2);
      }
    }
  }
}

function lerpColor(a: number, b: number, t: number): number {
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return (r << 16) | (g << 8) | bl;
}
