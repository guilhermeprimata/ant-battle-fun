import Phaser from 'phaser';
import { Rng } from '../core/math/rng';
import { ANTS } from '../data/ants';
import { ENEMIES } from '../data/enemies';
import { SKIN_MAP } from '../data/skins';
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

/** Formiga de perfil superior. evoTier 0=base, 1=Nv25, 2=Nv50. */
export function drawAnt(g: G, cx: number, cy: number, color: number, phase: number, scale = 1, accessory?: string, evoTier = 0): void {
  const s = scale * (evoTier === 2 ? 1.18 : evoTier === 1 ? 1.09 : 1);
  const bodyColor = evoTier === 2 ? shade(color, 1.15) : color;
  if (evoTier >= 1) {
    g.lineStyle(2, evoTier === 2 ? 0xffd23f : 0xc0e8ff, 0.55);
    g.strokeEllipse(cx, cy + 2, 30 * s, 18 * s);
  }
  legs(g, cx, cy, 8 * s, phase);
  ell(g, cx - 9 * s, cy, 8 * s, 6 * s, shade(bodyColor, 0.9));
  ell(g, cx, cy, 5.2 * s, 4.2 * s, bodyColor);
  ell(g, cx + 9 * s, cy, 5.6 * s, 5 * s, shade(bodyColor, 1.1));
  eyes(g, cx + 11 * s, cy, 2.5 * s);
  antennae(g, cx + 9 * s, cy, phase);

  if (accessory === 'helmet') {
    g.fillStyle(OUT, 1);
    g.fillEllipse(cx + 8 * s, cy - 1, 15 * s, 13 * s);
    g.fillStyle(0x7a8a99, 1);
    g.fillEllipse(cx + 8 * s, cy - 1, 12.5 * s, 10.5 * s);
  } else if (accessory === 'goggles') {
    g.lineStyle(2, 0x222222, 1);
    g.strokeCircle(cx + 11 * s, cy - 2.6, 3.4);
    g.strokeCircle(cx + 11 * s, cy + 2.2, 3.4);
  } else if (accessory === 'leaf') {
    g.fillStyle(0x3fa34d, 1);
    g.fillEllipse(cx - 2, cy - 11 * s, 14 * s, 8 * s);
    g.lineStyle(1, OUT, 1);
    g.strokeEllipse(cx - 2, cy - 11 * s, 14 * s, 8 * s);
  } else if (accessory === 'cross') {
    g.fillStyle(0xffffff, 1);
    g.fillRect(cx - 12, cy - 3, 8, 2.6);
    g.fillRect(cx - 9.3, cy - 5.6, 2.6, 8);
    g.fillStyle(0xe03030, 1);
    g.fillRect(cx - 11, cy - 2.4, 6, 1.4);
    g.fillRect(cx - 8.7, cy - 5, 1.4, 6);
  } else if (accessory === 'fuse') {
    g.fillStyle(0x222222, 1);
    g.fillCircle(cx - 9 * s, cy - 8 * s, 4);
    g.fillStyle(0xffd23f, 1);
    g.fillCircle(cx - 9 * s, cy - 13 * s, 1.8);
  } else if (accessory === 'spool') {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(cx - 9 * s, cy - 7 * s, 4.5);
    g.lineStyle(1.4, 0xd8c3ff, 1);
    g.strokeCircle(cx - 9 * s, cy - 7 * s, 4.5);
  } else if (accessory === 'visor') {
    g.fillStyle(0xff4d6d, 1);
    g.fillRect(cx + 8 * s, cy - 4, 5, 8);
  } else if (accessory === 'banner') {
    g.lineStyle(2, OUT, 1);
    g.lineBetween(cx - 2, cy, cx - 2, cy - 15 * s);
    g.fillStyle(0xff4d4d, 1);
    g.fillTriangle(cx - 2, cy - 15 * s, cx + 9, cy - 12 * s, cx - 2, cy - 9 * s);
  } else if (accessory === 'pirate') {
    g.fillStyle(0x1b1b1b, 1);
    g.fillEllipse(cx + 8 * s, cy - 7 * s, 16 * s, 7 * s);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(cx + 8 * s, cy - 7 * s, 2);
  } else if (accessory === 'shades') {
    g.fillStyle(0x111111, 1);
    g.fillRect(cx + 9 * s, cy - 5, 4, 4);
    g.fillRect(cx + 9 * s, cy + 1, 4, 4);
  } else if (accessory === 'scarf') {
    g.fillStyle(0xff595e, 1);
    g.fillRect(cx + 2 * s, cy - 5, 5, 10);
  } else if (accessory === 'ninja') {
    g.fillStyle(0x1f202e, 1);
    g.fillRect(cx + 4 * s, cy - 5, 10, 10);
    g.fillStyle(0xff4d4d, 1);
    g.fillRect(cx + 5 * s, cy - 2, 8, 2);
  } else if (accessory === 'tophat') {
    g.fillStyle(0x1b1b1b, 1);
    g.fillRect(cx + 4 * s, cy - 13 * s, 8 * s, 8 * s);
    g.fillRect(cx + 2 * s, cy - 6 * s, 12 * s, 2.5 * s);
    g.fillStyle(0xffd23f, 1);
    g.fillRect(cx + 4 * s, cy - 8 * s, 8 * s, 2);
  } else if (accessory === 'crown') {
    crown(g, cx + 8 * s, cy - 5 * s);
  } else if (accessory === 'halo') {
    g.lineStyle(2, 0xffe66d, 1);
    g.strokeEllipse(cx + 8 * s, cy - 10 * s, 12 * s, 4 * s);
  } else if (accessory === 'horns') {
    g.fillStyle(0xd90429, 1);
    g.fillTriangle(cx + 6 * s, cy - 4, cx + 4 * s, cy - 12 * s, cx + 9 * s, cy - 5);
    g.fillTriangle(cx + 10 * s, cy - 4, cx + 13 * s, cy - 12 * s, cx + 12 * s, cy - 5);
  }

  if (evoTier === 2) {
    g.fillStyle(0xffd23f, 1);
    g.fillTriangle(cx + 5 * s, cy - 6 * s, cx + 8 * s, cy - 13 * s, cx + 11 * s, cy - 6 * s);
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
  crown(g, cx + 14, cy - 6);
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

function drawEnemy(g: G, id: string, cx: number, cy: number, color: number, phase: number, scale: number): void {
  const s = scale;
  const bob = Math.sin(phase * Math.PI * 2) * 1.2;

  if (id === 'ladybug' || id === 'wasp' || id === 'locust' || id === 'mosquito' || id === 'dragonfly' || id === 'moth') {
    const wing = 5 + Math.sin(phase * Math.PI * 4) * 3;
    g.fillStyle(id === 'moth' ? 0xf5ecd7 : 0xffffff, 0.58);
    g.fillEllipse(cx - 2, cy - 9 - wing * 0.4, 15 * s, wing * 1.7);
    g.fillEllipse(cx - 2, cy + 9 + wing * 0.4, 15 * s, wing * 1.7);
    if (id === 'dragonfly') {
      g.fillEllipse(cx - 8, cy - 7 - wing * 0.3, 12 * s, wing * 1.3);
      g.fillEllipse(cx - 8, cy + 7 + wing * 0.3, 12 * s, wing * 1.3);
    }
    const rx = id === 'dragonfly' || id === 'mosquito' ? 14 * s : 10 * s;
    const ry = id === 'dragonfly' || id === 'mosquito' ? 4.5 * s : 8 * s;
    ell(g, cx, cy + bob, rx, ry, color);
    if (id === 'wasp') {
      g.fillStyle(0x161616, 1);
      g.fillRect(cx - 4, cy - 7 + bob, 3, 14);
      g.fillRect(cx + 2, cy - 7 + bob, 3, 14);
    } else if (id === 'ladybug') {
      g.fillStyle(0x161616, 1);
      for (const [dx, dy] of [[-4, -3], [2, 4], [-2, 4], [3, -4]] as const) g.fillCircle(cx + dx * s, cy + dy * s + bob, 1.9 * s);
    }
    ell(g, cx + rx, cy + bob, 4.4 * s, 4.4 * s, id === 'moth' ? color : 0x161616);
    eyes(g, cx + rx + 2, cy + bob, 1.8);
    return;
  }

  if (id === 'jumping_spider' || id === 'broodmother') {
    legs(g, cx, cy, 14 * s, phase, 4);
    ell(g, cx - 7 * s, cy, 10 * s, 8.5 * s, color);
    ell(g, cx + 6 * s, cy, 6 * s, 5.5 * s, shade(color, 1.15));
    eyes(g, cx + 9 * s, cy, 2.2 * s);
    if (id === 'broodmother') crown(g, cx + 4 * s, cy - 8 * s);
    return;
  }

  if (id === 'centipede' || id === 'leech' || id === 'slug') {
    const segs = id === 'centipede' ? 4 : 2;
    for (let i = 0; i < segs; i++) {
      const sx = cx - i * 8 * s + 8 * s;
      const sy = cy + Math.sin(phase * Math.PI * 2 + i) * 2;
      if (id === 'centipede') legs(g, sx, sy, 4, phase + i * 0.2, 2);
      ell(g, sx, sy, 6 * s, 5 * s, i === 0 ? shade(color, 1.1) : color);
    }
    eyes(g, cx + 10 * s, cy, 2);
    return;
  }

  if (id === 'scorpion' || id === 'emperor_scorpion') {
    legs(g, cx, cy, 12 * s, phase, 4);
    ell(g, cx, cy, 11 * s, 7 * s, color);
    g.lineStyle(3, OUT, 1);
    g.lineBetween(cx - 10 * s, cy, cx - 16 * s, cy - 12 * s);
    g.fillStyle(0xffd23f, 1);
    g.fillCircle(cx - 16 * s, cy - 12 * s, 3);
    g.lineBetween(cx + 10 * s, cy - 4, cx + 18 * s, cy - 9);
    g.lineBetween(cx + 10 * s, cy + 4, cx + 18 * s, cy + 9);
    eyes(g, cx + 9 * s, cy, 2.2);
    if (id === 'emperor_scorpion') crown(g, cx + 5 * s, cy - 8 * s);
    return;
  }

  if (id === 'rhino_beetle' || id === 'scarab' || id === 'snail' || id === 'pillbug') {
    legs(g, cx, cy, 10 * s, phase, 3);
    ell(g, cx, cy, 12 * s, 9 * s, color);
    g.lineStyle(2, OUT, 1);
    g.lineBetween(cx - 10 * s, cy, cx + 10 * s, cy);
    if (id === 'rhino_beetle') {
      g.fillStyle(OUT, 1);
      g.fillTriangle(cx + 10 * s, cy - 3, cx + 21 * s, cy, cx + 10 * s, cy + 3);
    }
    eyes(g, cx + 10 * s, cy, 2);
    return;
  }

  if (id === 'colossal_toad') {
    ell(g, cx, cy + bob, 16 * s, 13 * s, color);
    ell(g, cx + 11 * s, cy - 4 + bob, 7 * s, 6 * s, shade(color, 1.2));
    eyes(g, cx + 12 * s, cy - 6 + bob, 3.2);
    crown(g, cx + 6 * s, cy - 12 * s);
    return;
  }

  if (id === 'robot_vacuum') {
    g.fillStyle(OUT, 1);
    g.fillCircle(cx, cy, 18 * s);
    g.fillStyle(color, 1);
    g.fillCircle(cx, cy, 16 * s);
    g.fillStyle(0x6c757d, 1);
    g.fillCircle(cx, cy, 10 * s);
    g.fillStyle(0xff2a4b, 1);
    g.fillCircle(cx + 9 * s, cy, 3 * s);
    crown(g, cx, cy - 14 * s);
    return;
  }

  if (id === 'mantis_king') {
    legs(g, cx, cy, 14 * s, phase, 4);
    ell(g, cx - 12 * s, cy, 12 * s, 6 * s, shade(color, 0.85));
    ell(g, cx + 2 * s, cy, 12 * s, 4.6 * s, color);
    ell(g, cx + 14 * s, cy, 5 * s, 5 * s, shade(color, 1.1));
    g.lineStyle(3, OUT, 1);
    g.lineBetween(cx + 6 * s, cy - 3, cx + 20 * s, cy - 12 + bob);
    g.lineBetween(cx + 6 * s, cy + 3, cx + 20 * s, cy + 12 - bob);
    eyes(g, cx + 16 * s, cy, 2.6);
    crown(g, cx + 10 * s, cy - 8 * s);
    return;
  }

  // padrao cupim / barata / formiga rival / antlion / termita rei
  legs(g, cx, cy, 8 * s, phase, 3);
  ell(g, cx - 8 * s, cy, 8 * s, 6.4 * s, shade(color, 0.92));
  ell(g, cx + 1, cy, 5 * s, 4.4 * s, color);
  ell(g, cx + 9 * s, cy, 5.4 * s, 5 * s, shade(color, id === 'termite_soldier' ? 0.7 : 0.85));
  if (id === 'termite_soldier' || id === 'cockroach') antennae(g, cx + 11 * s, cy, phase);
  eyes(g, cx + 11 * s, cy, 2.2);
  if (id === 'termite_king') crown(g, cx + 12 * s, cy - 8 * s);
}

function v(a: { x: number; y: number }[]): Phaser.Math.Vector2[] {
  return a as unknown as Phaser.Math.Vector2[];
}

function diamond(ox: number, oy: number, w: number, h: number): Phaser.Math.Vector2[] {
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
  g.fillStyle(shade(side, 0.9), 1);
  g.fillPoints(v([{ x: 0, y: h / 2 }, { x: w / 2, y: h }, { x: w / 2, y: h + t }, { x: 0, y: h / 2 + t }]), true);
  g.fillStyle(side, 1);
  g.fillPoints(v([{ x: w / 2, y: h }, { x: w, y: h / 2 }, { x: w, y: h / 2 + t }, { x: w / 2, y: h + t }]), true);
  g.fillStyle(color, 1);
  g.fillPoints(diamond(0, 0, w, h), true);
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
    g.strokePoints(diamond(6, 3, w - 12, h - 6), true);
  }
  g.lineStyle(1, shade(color, 0.8), 0.35);
  g.strokePoints(diamond(0, 0, w, h), true);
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
  private static entitiesBuilt = false;
  private static builtBiomes = new Set<string>();

  static generate(scene: Phaser.Scene, biome: BiomeData): void {
    const tex = scene.textures;
    const biomePrefix = `${biome.id}:`;
    if (this.builtBiomes.has(biome.id) && tex.exists(`${biomePrefix}mound`) && this.entitiesBuilt) return;

    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const rng = new Rng(0xa17 ^ biome.id.length);
    const done = (key: string, w: number, h: number): void => {
      if (!tex.exists(key)) g.generateTexture(key, w, h);
      g.clear();
    };
    const p = biome.palette;
    if (!tex.exists(`${biomePrefix}mound`)) {
      for (let i = 0; i < TILE_VARIANTS; i++) {
        drawTile(g, i % 2 ? p.tileB : p.tileA, rng, 'grass');
        done(`${biomePrefix}tile:${i}`, TILE_W, TILE_H + TILE_THICK);
      }
      drawTile(g, p.path, rng, 'path');
      done(`${biomePrefix}tile:path`, TILE_W, TILE_H + TILE_THICK);
      drawTile(g, p.build, rng, 'build');
      done(`${biomePrefix}tile:build`, TILE_W, TILE_H + TILE_THICK);
      for (const k of DECO_KINDS) {
        drawDeco(g, k, rng, p.deco);
        done(`${biomePrefix}deco:${k}`, 28, 32);
      }

      // monte do bioma
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(60, 66, 100, 28);
      g.fillStyle(OUT, 1);
      g.fillEllipse(60, 58, 86, 40);
      g.fillStyle(shade(p.build, 1.1), 1);
      g.fillEllipse(60, 57, 82, 36);
      g.fillStyle(shade(p.build, 0.5), 1);
      g.fillEllipse(60, 60, 40, 16);
      done(`${biomePrefix}mound`, 120, 84);
      this.builtBiomes.add(biome.id);
    }

    if (!tex.exists('shadow')) {
      this.entitiesBuilt = true;
      g.fillStyle(0x000000, 0.28);
      g.fillEllipse(16, 8, 30, 12);
      done('shadow', 32, 16);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(5, 5, 4.5);
      done('proj', 10, 10);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(4, 4, 3.5);
      done('particle', 8, 8);
      g.fillStyle(OUT, 1);
      g.fillCircle(12, 12, 9);
      g.fillStyle(0xffc83d, 1);
      g.fillCircle(12, 12, 7);
      g.fillStyle(0xffe999, 1);
      g.fillCircle(10, 10, 2.5);
      done('crumb', 24, 24);
      for (let f = 0; f < FRAMES; f++) {
        drawAnt(g, 28, 24, 0xc27b38, f / FRAMES, 0.9);
        done(`worker_ant:${f}`, 56, 48);
        drawAnt(g, 28, 24, 0x99261b, f / FRAMES, 0.65);
        done(`minion:${f}`, 56, 48);
        drawQueenAnt(g, 44, 36, f / FRAMES);
        done(`queen:${f}`, 88, 64);
      }

      const accMap: Record<string, string> = {
        soldier: 'helmet',
        spitter: 'goggles',
        cutter: 'leaf',
        bomber: 'fuse',
        healer: 'cross',
        weaver: 'spool',
        bullet: 'visor',
        army: 'banner',
      };
      for (const a of ANTS) {
        const acc = accMap[a.id];
        for (let tier = 0; tier <= 2; tier++) {
          const prefix = tier === 0 ? `ant:${a.id}` : `ant:${a.id}:e${tier}`;
          for (let f = 0; f < FRAMES; f++) {
            drawAnt(g, 32, 26, a.color, f / FRAMES, 1, acc, tier);
            done(`${prefix}:${f}`, 64, 52);
          }
        }
      }

      for (const e of ENEMIES) {
        const boss = e.traits?.includes('boss') ?? false;
        const scale = boss ? 1.5 : e.id === 'termite_soldier' || e.id === 'slug' || e.id === 'rhino_beetle' ? 1.15 : 1;
        const w = boss ? 96 : 64;
        const h = boss ? 72 : 52;
        for (let f = 0; f < FRAMES; f++) {
          drawEnemy(g, e.id, w / 2 - 2, h / 2 + 2, e.color, f / FRAMES, scale);
          done(`enemy:${e.id}:${f}`, w, h);
        }
      }
    }

    g.destroy();
  }

  /** Gera e armazena em cache variantes de skin sob demanda. */
  static ensureAntSkin(scene: Phaser.Scene, antId: string, skinId: string, evoTier: number): string {
    const keyBase = `ant:${antId}:sk_${skinId}:e${evoTier}`;
    if (scene.textures.exists(`${keyBase}:0`)) return keyBase;
    const sk = SKIN_MAP[skinId];
    if (!sk) return `ant:${antId}${evoTier > 0 ? `:e${evoTier}` : ''}`;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    for (let f = 0; f < FRAMES; f++) {
      drawAnt(g, 32, 26, sk.color, f / FRAMES, 1, sk.accessory, evoTier);
      g.generateTexture(`${keyBase}:${f}`, 64, 52);
      g.clear();
    }
    g.destroy();
    return keyBase;
  }
}
