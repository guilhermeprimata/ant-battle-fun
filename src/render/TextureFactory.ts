import Phaser from 'phaser';
import { Rng } from '../core/math/rng';
import { ANTS } from '../data/ants';
import { ENEMIES } from '../data/enemies';
import type { BiomeData } from '../data/schemas';
import { TILE_H, TILE_THICK, TILE_W } from './iso';

export const FRAMES = 4;
const OUT = 0x2a1a10;

type G = Phaser.GameObjects.Graphics;

function shade(c: number, f: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((c & 255) * f)));
  return (r << 16) | (g << 8) | b;
}

/** Elipse com contorno escuro de ~2px. */
function ell(g: G, x: number, y: number, rx: number, ry: number, color: number): void {
  g.fillStyle(OUT, 1);
  g.fillEllipse(x, y, (rx + 1.6) * 2, (ry + 1.6) * 2);
  g.fillStyle(color, 1);
  g.fillEllipse(x, y, rx * 2, ry * 2);
}

function eyes(g: G, x: number, y: number, r = 2.6): void {
  for (const dy of [-2.6, 2.2]) {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x, y + dy, r);
    g.fillStyle(0x111111, 1);
    g.fillCircle(x + 0.9, y + dy, r * 0.5);
  }
}

function legs(g: G, cx: number, cy: number, span: number, phase: number, n = 3): void {
  g.lineStyle(2, OUT, 1);
  for (let i = 0; i < n; i++) {
    const bx = cx - span / 2 + (span / Math.max(1, n - 1)) * i;
    const sw = Math.sin(phase * Math.PI * 2 + i * 2.1) * 3;
    g.lineBetween(bx, cy - 1, bx + sw, cy - 10);
    g.lineBetween(bx, cy + 1, bx - sw, cy + 10);
  }
}

function antennae(g: G, hx: number, hy: number, phase: number): void {
  g.lineStyle(1.6, OUT, 1);
  const w = Math.sin(phase * Math.PI * 2) * 1.5;
  g.lineBetween(hx + 3, hy - 3, hx + 9, hy - 8 + w);
  g.lineBetween(hx + 3, hy + 3, hx + 9, hy + 8 - w);
}

/** Formiga de perfil superior, olhando para a direita. */
export function drawAnt(g: G, cx: number, cy: number, color: number, phase: number, scale = 1, accessory?: string): void {
  void scale;
  legs(g, cx, cy, 8, phase);
  ell(g, cx - 9, cy, 8, 6, shade(color, 0.9));
  ell(g, cx, cy, 5.2, 4.2, color);
  ell(g, cx + 9, cy, 5.6, 5, shade(color, 1.1));
  eyes(g, cx + 11, cy);
  antennae(g, cx + 9, cy, phase);
  if (accessory === 'helmet') {
    g.fillStyle(OUT, 1);
    g.fillEllipse(cx + 8, cy - 1, 15, 13);
    g.fillStyle(0x7a8a99, 1);
    g.fillEllipse(cx + 8, cy - 1, 12.5, 10.5);
  } else if (accessory === 'goggles') {
    g.lineStyle(2, 0x222222, 1);
    g.strokeCircle(cx + 11, cy - 2.6, 3.4);
    g.strokeCircle(cx + 11, cy + 2.2, 3.4);
  } else if (accessory === 'leaf') {
    g.fillStyle(0x3fa34d, 1);
    g.fillEllipse(cx - 2, cy - 11, 14, 8);
    g.lineStyle(1, OUT, 1);
    g.strokeEllipse(cx - 2, cy - 11, 14, 8);
  } else if (accessory === 'cross') {
    g.fillStyle(0xffffff, 1);
    g.fillRect(cx - 12, cy - 3, 8, 2.6);
    g.fillRect(cx - 9.3, cy - 5.6, 2.6, 8);
    g.fillStyle(0xe03030, 1);
    g.fillRect(cx - 11, cy - 2.4, 6, 1.4);
    g.fillRect(cx - 8.7, cy - 5, 1.4, 6);
  } else if (accessory === 'fuse') {
    g.fillStyle(0x222222, 1);
    g.fillCircle(cx - 9, cy - 8, 4);
    g.fillStyle(0xffd23f, 1);
    g.fillCircle(cx - 9, cy - 13, 1.8);
  }
}

function drawQueenAnt(g: G, cx: number, cy: number, phase: number): void {
  const c = 0xc0392b;
  legs(g, cx, cy, 12, phase, 3);
  ell(g, cx - 14, cy, 12, 9, shade(c, 0.9));
  ell(g, cx, cy, 8, 6.4, c);
  ell(g, cx + 13, cy, 8, 7, shade(c, 1.1));
  eyes(g, cx + 16, cy, 3.4);
  antennae(g, cx + 14, cy, phase);
  // coroa
  g.fillStyle(OUT, 1);
  g.fillTriangle(cx + 5, cy - 6, cx + 8, cy - 18, cx + 11, cy - 6);
  g.fillTriangle(cx + 10, cy - 6, cx + 14, cy - 19, cx + 18, cy - 6);
  g.fillTriangle(cx + 16, cy - 6, cx + 20, cy - 18, cx + 22, cy - 6);
  g.fillStyle(0xffd23f, 1);
  g.fillTriangle(cx + 6.2, cy - 6, cx + 8, cy - 16, cx + 10, cy - 6);
  g.fillTriangle(cx + 11, cy - 6, cx + 14, cy - 17, cx + 17, cy - 6);
  g.fillTriangle(cx + 17, cy - 6, cx + 20, cy - 16, cx + 21, cy - 6);
}

function drawEnemy(g: G, id: string, cx: number, cy: number, color: number, phase: number, scale: number): void {
  const s = scale;
  const bob = Math.sin(phase * Math.PI * 2) * 1.2;
  switch (id) {
    case 'ladybug': {
      // asas batendo
      const wing = 5 + Math.sin(phase * Math.PI * 4) * 3;
      g.fillStyle(0xffffff, 0.55);
      g.fillEllipse(cx - 2, cy - 9 - wing * 0.4, 14 * s, wing * 1.6);
      g.fillEllipse(cx - 2, cy + 9 + wing * 0.4, 14 * s, wing * 1.6);
      ell(g, cx, cy + bob, 11 * s, 9 * s, color);
      g.fillStyle(0x161616, 1);
      for (const [dx, dy] of [[-4, -3], [2, 4], [-2, 4], [3, -4]] as const) g.fillCircle(cx + dx * s, cy + dy * s + bob, 1.9 * s);
      g.lineStyle(1.6, 0x161616, 1);
      g.lineBetween(cx - 10 * s, cy + bob, cx + 8 * s, cy + bob);
      ell(g, cx + 11 * s, cy + bob, 4.6 * s, 4.6 * s, 0x161616);
      eyes(g, cx + 13 * s, cy + bob, 1.8);
      break;
    }
    case 'slug': {
      const stretch = Math.sin(phase * Math.PI * 2) * 2;
      ell(g, cx - 4, cy, (15 + stretch) * s, 7 * s, color);
      ell(g, cx + 12 * s, cy - 2, 6 * s, 5.4 * s, shade(color, 1.1));
      g.lineStyle(1.8, OUT, 1);
      g.lineBetween(cx + 14 * s, cy - 6, cx + 18 * s, cy - 13);
      g.lineBetween(cx + 12 * s, cy - 6, cx + 14 * s, cy - 14);
      eyes(g, cx + 14 * s, cy - 2, 2.2);
      break;
    }
    case 'aphid': {
      legs(g, cx, cy, 6, phase, 3);
      ell(g, cx, cy + bob * 0.5, 6.4 * s, 5.6 * s, color);
      ell(g, cx + 6 * s, cy + bob * 0.5, 3.4 * s, 3.2 * s, shade(color, 1.1));
      eyes(g, cx + 7.5 * s, cy, 1.6);
      break;
    }
    case 'mantis_king': {
      legs(g, cx, cy, 14 * s, phase, 4);
      ell(g, cx - 12 * s, cy, 12 * s, 6 * s, shade(color, 0.85));
      ell(g, cx + 2 * s, cy, 12 * s, 4.6 * s, color);
      ell(g, cx + 14 * s, cy, 5 * s, 5 * s, shade(color, 1.1));
      g.lineStyle(3, OUT, 1);
      g.lineBetween(cx + 6 * s, cy - 3, cx + 20 * s, cy - 12 + bob);
      g.lineBetween(cx + 6 * s, cy + 3, cx + 20 * s, cy + 12 - bob);
      eyes(g, cx + 16 * s, cy, 2.6);
      crown(g, cx + 10 * s, cy - 8 * s);
      break;
    }
    case 'termite_king': {
      legs(g, cx, cy, 14 * s, phase, 3);
      ell(g, cx - 10 * s, cy, 12 * s, 9 * s, shade(color, 0.92));
      ell(g, cx + 3 * s, cy, 8 * s, 6.4 * s, color);
      ell(g, cx + 14 * s, cy, 7 * s, 6.4 * s, shade(color, 0.8));
      eyes(g, cx + 17 * s, cy, 2.8);
      crown(g, cx + 12 * s, cy - 8 * s);
      break;
    }
    default: {
      // cupins
      legs(g, cx, cy, 8 * s, phase, 3);
      ell(g, cx - 8 * s, cy, 8 * s, 6.4 * s, shade(color, 0.92));
      ell(g, cx + 1, cy, 5 * s, 4.4 * s, color);
      ell(g, cx + 9 * s, cy, 5.4 * s, 5 * s, shade(color, id === 'termite_soldier' ? 0.7 : 0.85));
      if (id === 'termite_soldier') {
        g.lineStyle(2.4, OUT, 1);
        g.lineBetween(cx + 13 * s, cy - 2, cx + 19 * s, cy - 4);
        g.lineBetween(cx + 13 * s, cy + 2, cx + 19 * s, cy + 4);
      }
      eyes(g, cx + 11 * s, cy, 2.2);
    }
  }
}

function crown(g: G, x: number, y: number): void {
  g.fillStyle(OUT, 1);
  g.fillTriangle(x - 8, y, x - 6, y - 10, x - 2, y);
  g.fillTriangle(x - 3, y, x, y - 12, x + 3, y);
  g.fillTriangle(x + 2, y, x + 6, y - 10, x + 8, y);
  g.fillStyle(0xffd23f, 1);
  g.fillTriangle(x - 7, y, x - 6, y - 8, x - 3, y);
  g.fillTriangle(x - 2, y, x, y - 10, x + 2, y);
  g.fillTriangle(x + 3, y, x + 6, y - 8, x + 7, y);
}

function v(a: { x: number; y: number }[]): Phaser.Math.Vector2[] {
  return a as unknown as Phaser.Math.Vector2[];
}

function diamond(g: G, ox: number, oy: number, w: number, h: number): Phaser.Math.Vector2[] {
  void g;
  return v([
    { x: ox + w / 2, y: oy },
    { x: ox + w, y: oy + h / 2 },
    { x: ox + w / 2, y: oy + h },
    { x: ox, y: oy + h / 2 },
  ]);
}

function drawTile(g: G, color: number, rng: Rng, kind: 'grass' | 'path' | 'build'): void {
  const w = TILE_W;
  const h = TILE_H;
  const t = TILE_THICK;
  const side = shade(color, 0.62);
  // laterais
  g.fillStyle(shade(side, 0.9), 1);
  g.fillPoints(v([{ x: 0, y: h / 2 }, { x: w / 2, y: h }, { x: w / 2, y: h + t }, { x: 0, y: h / 2 + t }]), true);
  g.fillStyle(side, 1);
  g.fillPoints(v([{ x: w / 2, y: h }, { x: w, y: h / 2 }, { x: w, y: h / 2 + t }, { x: w / 2, y: h + t }]), true);
  // topo
  g.fillStyle(color, 1);
  g.fillPoints(diamond(g, 0, 0, w, h), true);
  // pontilhado
  const dots = kind === 'path' ? 14 : 9;
  for (let i = 0; i < dots; i++) {
    const px = rng.next() * w;
    const py = rng.next() * h;
    if (Math.abs(px - w / 2) / (w / 2) + Math.abs(py - h / 2) / (h / 2) > 0.85) continue;
    g.fillStyle(shade(color, rng.next() < 0.5 ? 0.86 : 1.12), 1);
    if (kind === 'path') g.fillEllipse(px, py, 3 + rng.next() * 3, 2 + rng.next() * 1.5);
    else g.fillRect(px, py, 1.6, 3 + rng.next() * 3);
  }
  if (kind === 'build') {
    g.lineStyle(1.5, shade(color, 1.35), 0.8);
    g.strokePoints(diamond(g, 6, 3, w - 12, h - 6), true);
  }
  g.lineStyle(1, shade(color, 0.8), 0.35);
  g.strokePoints(diamond(g, 0, 0, w, h), true);
}

function drawDeco(g: G, kind: string, rng: Rng, base: number): void {
  const cx = 14;
  const by = 30;
  if (kind === 'flower') {
    g.lineStyle(2, 0x2f7a2a, 1);
    g.lineBetween(cx, by, cx, by - 12);
    const col = rng.pick([0xff6b8b, 0xffd23f, 0xffffff, 0xb07cff]);
    g.fillStyle(col, 1);
    for (let i = 0; i < 5; i++) g.fillCircle(cx + Math.cos((i / 5) * 6.283) * 4, by - 14 + Math.sin((i / 5) * 6.283) * 4, 3);
    g.fillStyle(0xffe066, 1);
    g.fillCircle(cx, by - 14, 2.4);
  } else if (kind === 'rock') {
    ell(g, cx, by - 4, 9, 6, 0x9aa0a6);
    g.fillStyle(0xc4c9ce, 1);
    g.fillEllipse(cx - 2, by - 6, 7, 3.5);
  } else if (kind === 'bush') {
    ell(g, cx - 5, by - 6, 7, 6, shade(base, 0.8));
    ell(g, cx + 5, by - 6, 7, 6, shade(base, 0.9));
    ell(g, cx, by - 10, 8, 7, shade(base, 1.05));
  } else {
    g.fillStyle(OUT, 1);
    g.fillRect(cx - 2.8, by - 9, 5.6, 9);
    g.fillStyle(0xf2e8d5, 1);
    g.fillRect(cx - 2, by - 9, 4, 9);
    ell(g, cx, by - 11, 8, 5, 0xd9534f);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(cx - 3, by - 12, 1.3);
    g.fillCircle(cx + 3, by - 10.5, 1.1);
  }
}

export const DECO_KINDS = ['flower', 'rock', 'bush', 'mush'] as const;
export const TILE_VARIANTS = 4;

export class TextureFactory {
  static generate(scene: Phaser.Scene, biome: BiomeData): void {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const rng = new Rng(0xa17 ^ biome.id.length);
    const tex = scene.textures;
    const done = (key: string, w: number, h: number): void => {
      if (tex.exists(key)) tex.remove(key);
      g.generateTexture(key, w, h);
      g.clear();
    };
    const p = biome.palette;
    // tiles
    for (let i = 0; i < TILE_VARIANTS; i++) {
      drawTile(g, i % 2 ? p.tileB : p.tileA, rng, 'grass');
      done(`tile:${i}`, TILE_W, TILE_H + TILE_THICK);
    }
    drawTile(g, p.path, rng, 'path');
    done('tile:path', TILE_W, TILE_H + TILE_THICK);
    drawTile(g, p.build, rng, 'build');
    done('tile:build', TILE_W, TILE_H + TILE_THICK);
    // deco
    for (const k of DECO_KINDS) {
      drawDeco(g, k, rng, p.deco);
      done(`deco:${k}`, 28, 32);
    }
    // sombra, projetil, particula
    g.fillStyle(0x000000, 0.28);
    g.fillEllipse(16, 8, 30, 12);
    done('shadow', 32, 16);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(5, 5, 4.5);
    done('proj', 10, 10);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 3.5);
    done('particle', 8, 8);
    // migalha clicavel
    g.fillStyle(OUT, 1);
    g.fillCircle(12, 12, 9);
    g.fillStyle(0xffc83d, 1);
    g.fillCircle(12, 12, 7);
    g.fillStyle(0xffe999, 1);
    g.fillCircle(10, 10, 2.5);
    done('crumb', 24, 24);
    // operaria (colonia)
    for (let f = 0; f < FRAMES; f++) {
      drawAnt(g, 28, 24, 0xc27b38, f / FRAMES, 0.9);
      done(`worker_ant:${f}`, 56, 48);
    }
    // formigas
    for (const a of ANTS) {
      const acc = ({ soldier: 'helmet', spitter: 'goggles', cutter: 'leaf', bomber: 'fuse', healer: 'cross' } as Record<string, string>)[a.id];
      for (let f = 0; f < FRAMES; f++) {
        drawAnt(g, 28, 24, a.color, f / FRAMES, 1, acc);
        done(`ant:${a.id}:${f}`, 56, 48);
      }
    }
    // inimigos
    for (const e of ENEMIES) {
      const boss = e.traits?.includes('boss') ?? false;
      const scale = boss ? 1.5 : e.id === 'termite_soldier' || e.id === 'slug' ? 1.15 : 1;
      const w = boss ? 96 : 60;
      const h = boss ? 72 : 52;
      for (let f = 0; f < FRAMES; f++) {
        drawEnemy(g, e.id, w / 2 - 2, h / 2 + 2, e.color, f / FRAMES, scale);
        done(`enemy:${e.id}:${f}`, w, h);
      }
    }
    // rainha + monte
    g.fillStyle(0x000000, 0.3);
    g.fillEllipse(60, 66, 100, 28);
    g.fillStyle(OUT, 1);
    g.fillEllipse(60, 58, 86, 40);
    g.fillStyle(shade(p.build, 1.1), 1);
    g.fillEllipse(60, 57, 82, 36);
    g.fillStyle(shade(p.build, 0.5), 1);
    g.fillEllipse(60, 60, 40, 16);
    done('mound', 120, 84);
    for (let f = 0; f < FRAMES; f++) {
      drawQueenAnt(g, 44, 36, f / FRAMES);
      done(`queen:${f}`, 88, 64);
    }
    g.destroy();
  }
}
