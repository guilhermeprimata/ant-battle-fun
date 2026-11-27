import Phaser from 'phaser';
import { Rng } from '../core/math/rng';
import { ANTS } from '../data/ants';
import { ENEMIES } from '../data/enemies';
import { SKIN_MAP } from '../data/skins';
import type { BiomeData } from '../data/schemas';
import { TILE_H, TILE_THICK, TILE_W } from './iso';

export const FRAMES = 4;
const OUT = 0x1e130c;

type G = Phaser.GameObjects.Graphics;

function shade(c: number, f: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((c & 255) * f)));
  return (r << 16) | (g << 8) | b;
}

function blend(c1: number, c2: number, t: number): number {
  const r = Math.round(((c1 >> 16) & 255) * (1 - t) + ((c2 >> 16) & 255) * t);
  const g = Math.round(((c1 >> 8) & 255) * (1 - t) + ((c2 >> 8) & 255) * t);
  const b = Math.round((c1 & 255) * (1 - t) + (c2 & 255) * t);
  return (r << 16) | (g << 8) | b;
}

/** Elipse 3D com contorno nanquim, sombra inferior (AO), cor base e brilho especular de quitina. */
function ell3d(g: G, x: number, y: number, rx: number, ry: number, color: number): void {
  g.fillStyle(OUT, 1);
  g.fillEllipse(x, y, (rx + 1.7) * 2, (ry + 1.7) * 2);
  // sombra volumetrica (parte inferior-direita)
  g.fillStyle(shade(color, 0.72), 1);
  g.fillEllipse(x, y, rx * 2, ry * 2);
  // corpo principal deslocado para a luz (topo-esquerda)
  g.fillStyle(color, 1);
  g.fillEllipse(x - rx * 0.08, y - ry * 0.1, rx * 1.82, ry * 1.78);
  // brilho especular quente de quitina
  g.fillStyle(blend(color, 0xfff8dc, 0.55), 0.72);
  g.fillEllipse(x - rx * 0.28, y - ry * 0.34, rx * 0.78, ry * 0.52);
  // ponto de reflexo nítido
  g.fillStyle(0xffffff, 0.55);
  g.fillCircle(x - rx * 0.36, y - ry * 0.42, Math.max(0.9, rx * 0.16));
}

function eyes(g: G, x: number, y: number, r = 2.7): void {
  for (const dy of [-2.7, 2.3]) {
    g.fillStyle(OUT, 1);
    g.fillCircle(x, y + dy, r + 0.7);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x, y + dy, r);
    g.fillStyle(0x161210, 1);
    g.fillCircle(x + 0.9, y + dy, r * 0.52);
    // catchlight expressivo
    g.fillStyle(0xffffff, 0.95);
    g.fillCircle(x + 0.3, y + dy - r * 0.3, Math.max(0.7, r * 0.24));
  }
}

function legs(g: G, cx: number, cy: number, span: number, phase: number, n = 3): void {
  for (let i = 0; i < n; i++) {
    const bx = cx - span / 2 + (span / Math.max(1, n - 1)) * i;
    const sw = Math.sin(phase * Math.PI * 2 + i * 2.1) * 3.2;
    const kx1 = bx + sw * 0.4;
    const ky1 = cy - 5.5;
    const kx2 = bx - sw * 0.4;
    const ky2 = cy + 5.5;
    // articulacao em 2 segmentos para realismo
    g.lineStyle(2.2, OUT, 1);
    g.lineBetween(bx, cy - 1, kx1, ky1);
    g.lineBetween(kx1, ky1, bx + sw, cy - 10.5);
    g.lineBetween(bx, cy + 1, kx2, ky2);
    g.lineBetween(kx2, ky2, bx - sw, cy + 10.5);
  }
}

function antennae(g: G, hx: number, hy: number, phase: number): void {
  g.lineStyle(1.7, OUT, 1);
  const w = Math.sin(phase * Math.PI * 2) * 1.6;
  g.lineBetween(hx + 3, hy - 3, hx + 6.5, hy - 6.5 + w * 0.5);
  g.lineBetween(hx + 6.5, hy - 6.5 + w * 0.5, hx + 10, hy - 8.5 + w);
  g.lineBetween(hx + 3, hy + 3, hx + 6.5, hy + 6.5 - w * 0.5);
  g.lineBetween(hx + 6.5, hy + 6.5 - w * 0.5, hx + 10, hy + 8.5 - w);
  g.fillStyle(OUT, 1);
  g.fillCircle(hx + 10, hy - 8.5 + w, 1.2);
  g.fillCircle(hx + 10, hy + 8.5 - w, 1.2);
}

/** Formiga 3D estilizada com volume, reflexos e acessorios detalhados. */
export function drawAnt(g: G, cx: number, cy: number, color: number, phase: number, scale = 1, accessory?: string, evoTier = 0): void {
  const s = scale * (evoTier === 2 ? 1.18 : evoTier === 1 ? 1.09 : 1);
  const bodyColor = evoTier === 2 ? shade(color, 1.15) : color;
  if (evoTier >= 1) {
    g.fillStyle(evoTier === 2 ? 0xffd23f : 0x8be9fd, 0.14);
    g.fillEllipse(cx, cy + 2, 34 * s, 22 * s);
    g.lineStyle(2, evoTier === 2 ? 0xffd23f : 0xc0e8ff, 0.65);
    g.strokeEllipse(cx, cy + 2, 30 * s, 18 * s);
  }
  legs(g, cx, cy, 8 * s, phase);
  // abdomen com estrias sutis (ou saco de mel dourado na honeypot)
  const abdColor = accessory === 'honey' ? 0xf7b731 : shade(bodyColor, 0.9);
  const abdRx = accessory === 'honey' ? 10 * s : 8.2 * s;
  const abdRy = accessory === 'honey' ? 7.8 * s : 6.2 * s;
  ell3d(g, cx - 9 * s, cy, abdRx, abdRy, abdColor);
  g.lineStyle(1, shade(abdColor, 0.55), 0.45);
  g.lineBetween(cx - 12 * s, cy - 4 * s, cx - 12 * s, cy + 4 * s);
  g.lineBetween(cx - 8 * s, cy - 5 * s, cx - 8 * s, cy + 5 * s);

  // torax
  ell3d(g, cx, cy, 5.4 * s, 4.4 * s, bodyColor);
  // cabeca (maior na bighead)
  const headScale = accessory === 'bighead' ? 1.38 : 1;
  ell3d(g, cx + 9 * s, cy, 5.8 * s * headScale, 5.2 * s * headScale, shade(bodyColor, 1.08));
  // mandibulas
  g.fillStyle(OUT, 1);
  g.fillTriangle(cx + 13 * s, cy - 3.5 * s, cx + 18 * s, cy - 1.5 * s, cx + 13 * s, cy - 0.5 * s);
  g.fillTriangle(cx + 13 * s, cy + 3.5 * s, cx + 18 * s, cy + 1.5 * s, cx + 13 * s, cy + 0.5 * s);

  eyes(g, cx + 11 * s, cy, 2.5 * s);
  antennae(g, cx + 9 * s, cy, phase);

  if (accessory === 'helmet') {
    ell3d(g, cx + 7.5 * s, cy - 1, 7 * s, 6.2 * s, 0x7b8d9e);
    g.fillStyle(0xffd23f, 0.9);
    g.fillCircle(cx + 7.5 * s, cy - 1, 1.5 * s);
  } else if (accessory === 'goggles') {
    g.fillStyle(0x7ef970, 0.75);
    g.fillCircle(cx + 11 * s, cy - 2.6, 3.1);
    g.fillCircle(cx + 11 * s, cy + 2.2, 3.1);
    g.lineStyle(1.8, 0x3b2c1d, 1);
    g.strokeCircle(cx + 11 * s, cy - 2.6, 3.4);
    g.strokeCircle(cx + 11 * s, cy + 2.2, 3.4);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(cx + 10.2 * s, cy - 3.4, 1);
    g.fillCircle(cx + 10.2 * s, cy + 1.4, 1);
  } else if (accessory === 'leaf') {
    ell3d(g, cx - 2, cy - 11 * s, 8 * s, 4.6 * s, 0x3fa34d);
    g.lineStyle(1.2, 0x9ef58c, 0.85);
    g.lineBetween(cx - 8 * s, cy - 11 * s, cx + 5 * s, cy - 11 * s);
  } else if (accessory === 'cross') {
    g.fillStyle(OUT, 1);
    g.fillCircle(cx - 8 * s, cy, 5.5);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(cx - 8 * s, cy, 4.5);
    g.fillStyle(0xe03030, 1);
    g.fillRect(cx - 10.8 * s, cy - 1.1, 5.6, 2.2);
    g.fillRect(cx - 9.1 * s, cy - 2.8, 2.2, 5.6);
  } else if (accessory === 'fuse') {
    ell3d(g, cx - 9 * s, cy - 8 * s, 4.6, 4.6, 0x2c303a);
    g.lineStyle(1.6, 0xd4a373, 1);
    g.lineBetween(cx - 9 * s, cy - 12 * s, cx - 6 * s, cy - 15 * s);
    g.fillStyle(0xff922b, 1);
    g.fillCircle(cx - 6 * s, cy - 15 * s, 2.5);
    g.fillStyle(0xfff3bf, 1);
    g.fillCircle(cx - 6 * s, cy - 15 * s, 1.3);
  } else if (accessory === 'spool') {
    ell3d(g, cx - 9 * s, cy - 7 * s, 4.8, 4.2, 0xf8f9fa);
    g.lineStyle(1.2, 0xc77dff, 0.9);
    g.strokeEllipse(cx - 9 * s, cy - 7 * s, 9, 4);
  } else if (accessory === 'visor') {
    g.fillStyle(OUT, 1);
    g.fillRect(cx + 7.5 * s, cy - 5, 6.5, 10);
    g.fillStyle(0xff2a55, 1);
    g.fillRect(cx + 8.5 * s, cy - 4, 4.5, 8);
    g.fillStyle(0xffb3c1, 0.85);
    g.fillRect(cx + 9 * s, cy - 3.2, 1.5, 6.4);
  } else if (accessory === 'banner') {
    g.lineStyle(2.2, OUT, 1);
    g.lineBetween(cx - 2, cy, cx - 2, cy - 17 * s);
    g.fillStyle(0xe63946, 1);
    g.fillTriangle(cx - 2, cy - 17 * s, cx + 10, cy - 13 * s, cx - 2, cy - 9 * s);
    g.fillStyle(0xffd23f, 1);
    g.fillCircle(cx + 2, cy - 13 * s, 1.5);
  } else if (accessory === 'flame') {
    g.fillStyle(0xff6b00, 0.95);
    g.fillTriangle(cx - 11 * s, cy - 4, cx - 6 * s, cy - 15 * s, cx - 1 * s, cy - 4);
    g.fillStyle(0xffe066, 0.95);
    g.fillTriangle(cx - 9 * s, cy - 4, cx - 6 * s, cy - 11 * s, cx - 3 * s, cy - 4);
  } else if (accessory === 'spring') {
    g.lineStyle(2, 0x06d6a0, 1);
    g.lineBetween(cx - 6 * s, cy - 5, cx - 12 * s, cy - 11 * s);
    g.lineBetween(cx - 6 * s, cy + 5, cx - 12 * s, cy + 11 * s);
  } else if (accessory === 'pirate') {
    g.fillStyle(0x1b1b1b, 1);
    g.fillEllipse(cx + 8 * s, cy - 7 * s, 16 * s, 7 * s);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(cx + 8 * s, cy - 7 * s, 2.2);
  } else if (accessory === 'shades') {
    g.fillStyle(0x111111, 1);
    g.fillRect(cx + 9 * s, cy - 5.5, 4.5, 4.5);
    g.fillRect(cx + 9 * s, cy + 1, 4.5, 4.5);
    g.fillStyle(0x74c0fc, 0.7);
    g.fillRect(cx + 9.5 * s, cy - 5, 1.6, 1.6);
    g.fillRect(cx + 9.5 * s, cy + 1.5, 1.6, 1.6);
  } else if (accessory === 'scarf') {
    g.fillStyle(0xff595e, 1);
    g.fillRect(cx + 2 * s, cy - 5.5, 5.5, 11);
    g.fillStyle(0xffd23f, 0.9);
    g.fillRect(cx + 3 * s, cy - 5.5, 1.6, 11);
  } else if (accessory === 'ninja') {
    g.fillStyle(0x1f202e, 1);
    g.fillRect(cx + 4 * s, cy - 5.5, 10.5, 11);
    g.fillStyle(0xff4d4d, 1);
    g.fillRect(cx + 5 * s, cy - 2, 8.5, 2.2);
  } else if (accessory === 'tophat') {
    g.fillStyle(0x1b1b1b, 1);
    g.fillRect(cx + 4 * s, cy - 13 * s, 8 * s, 8 * s);
    g.fillRect(cx + 2 * s, cy - 6 * s, 12 * s, 2.5 * s);
    g.fillStyle(0xffd23f, 1);
    g.fillRect(cx + 4 * s, cy - 8 * s, 8 * s, 2);
  } else if (accessory === 'crown') {
    crown(g, cx + 8 * s, cy - 5 * s);
  } else if (accessory === 'halo') {
    g.lineStyle(2.2, 0xffe66d, 1);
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
  // halo real suave sob a Rainha
  g.fillStyle(0xffd23f, 0.16);
  g.fillEllipse(cx, cy + 4, 58, 28);
  legs(g, cx, cy, 13, phase, 3);
  ell3d(g, cx - 14, cy, 12.5, 9.5, shade(c, 0.88));
  // faixa dourada real no abdomen
  g.lineStyle(2, 0xffd23f, 0.8);
  g.lineBetween(cx - 17, cy - 7, cx - 17, cy + 7);
  g.lineBetween(cx - 11, cy - 8, cx - 11, cy + 8);
  ell3d(g, cx, cy, 8.2, 6.6, c);
  ell3d(g, cx + 13, cy, 8.2, 7.2, shade(c, 1.1));
  eyes(g, cx + 16, cy, 3.5);
  antennae(g, cx + 14, cy, phase);
  crown(g, cx + 14, cy - 6);
}

function crown(g: G, x: number, y: number): void {
  g.fillStyle(OUT, 1);
  g.fillTriangle(x - 9, y, x - 6.5, y - 11, x - 2, y);
  g.fillTriangle(x - 3.5, y, x, y - 13, x + 3.5, y);
  g.fillTriangle(x + 2, y, x + 6.5, y - 11, x + 9, y);
  g.fillStyle(0xffd23f, 1);
  g.fillTriangle(x - 7.5, y, x - 6, y - 8.5, x - 3, y);
  g.fillTriangle(x - 2.2, y, x, y - 10.5, x + 2.2, y);
  g.fillTriangle(x + 3, y, x + 6, y - 8.5, x + 7.5, y);
  // joias na coroa
  g.fillStyle(0xff2a55, 1);
  g.fillCircle(x, y - 3, 1.5);
  g.fillStyle(0x4cc9f0, 1);
  g.fillCircle(x - 5, y - 2.5, 1.1);
  g.fillCircle(x + 5, y - 2.5, 1.1);
}

function drawEnemy(g: G, id: string, cx: number, cy: number, color: number, phase: number, scale: number): void {
  const s = scale;
  const bob = Math.sin(phase * Math.PI * 2) * 1.3;

  if (id === 'ladybug' || id === 'wasp' || id === 'army_wasp' || id === 'locust' || id === 'mosquito' || id === 'dragonfly' || id === 'moth') {
    const wing = 5.5 + Math.sin(phase * Math.PI * 4) * 3.2;
    g.fillStyle(id === 'moth' ? 0xf5ecd7 : 0xdff6ff, 0.62);
    g.fillEllipse(cx - 2, cy - 9.5 - wing * 0.4, 16 * s, wing * 1.8);
    g.fillEllipse(cx - 2, cy + 9.5 + wing * 0.4, 16 * s, wing * 1.8);
    g.lineStyle(1, 0xffffff, 0.5);
    g.strokeEllipse(cx - 2, cy - 9.5 - wing * 0.4, 16 * s, wing * 1.8);
    g.strokeEllipse(cx - 2, cy + 9.5 + wing * 0.4, 16 * s, wing * 1.8);
    if (id === 'dragonfly') {
      g.fillEllipse(cx - 8, cy - 7 - wing * 0.3, 12 * s, wing * 1.3);
      g.fillEllipse(cx - 8, cy + 7 + wing * 0.3, 12 * s, wing * 1.3);
    }
    const rx = id === 'dragonfly' || id === 'mosquito' ? 14 * s : 10 * s;
    const ry = id === 'dragonfly' || id === 'mosquito' ? 4.5 * s : 8 * s;
    ell3d(g, cx, cy + bob, rx, ry, color);
    if (id === 'wasp' || id === 'army_wasp') {
      g.fillStyle(0x161616, 1);
      g.fillRect(cx - 4, cy - 7 + bob, 3, 14);
      g.fillRect(cx + 2, cy - 7 + bob, 3, 14);
    } else if (id === 'ladybug') {
      g.lineStyle(1.5, OUT, 0.8);
      g.lineBetween(cx - 9 * s, cy + bob, cx + 9 * s, cy + bob);
      g.fillStyle(0x161616, 1);
      for (const [dx, dy] of [[-4, -3], [2, 4], [-2, 4], [3, -4]] as const) g.fillCircle(cx + dx * s, cy + dy * s + bob, 2 * s);
    }
    ell3d(g, cx + rx, cy + bob, 4.4 * s, 4.4 * s, id === 'moth' ? color : 0x202024);
    eyes(g, cx + rx + 2, cy + bob, 1.8);
    return;
  }

  if (id === 'jumping_spider' || id === 'broodmother' || id === 'tarantula') {
    legs(g, cx, cy, 15 * s, phase, 4);
    ell3d(g, cx - 7 * s, cy, 10.5 * s, 8.8 * s, color);
    if (id === 'broodmother') {
      g.fillStyle(0xe63946, 0.9);
      g.fillTriangle(cx - 10 * s, cy - 2, cx - 5 * s, cy, cx - 10 * s, cy + 2);
    }
    ell3d(g, cx + 6 * s, cy, 6.2 * s, 5.8 * s, shade(color, 1.15));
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
      ell3d(g, sx, sy, 6.2 * s, 5.2 * s, i === 0 ? shade(color, 1.1) : color);
    }
    eyes(g, cx + 10 * s, cy, 2);
    return;
  }

  if (id === 'scorpion' || id === 'emperor_scorpion') {
    legs(g, cx, cy, 12 * s, phase, 4);
    ell3d(g, cx, cy, 11 * s, 7.2 * s, color);
    g.lineStyle(3.2, OUT, 1);
    g.lineBetween(cx - 10 * s, cy, cx - 16 * s, cy - 12 * s);
    g.fillStyle(0xffd23f, 1);
    g.fillCircle(cx - 16 * s, cy - 12 * s, 3.2);
    g.lineBetween(cx + 10 * s, cy - 4, cx + 18 * s, cy - 9);
    g.lineBetween(cx + 10 * s, cy + 4, cx + 18 * s, cy + 9);
    eyes(g, cx + 9 * s, cy, 2.2);
    if (id === 'emperor_scorpion') crown(g, cx + 5 * s, cy - 8 * s);
    return;
  }

  if (id === 'rhino_beetle' || id === 'goliath_beetle' || id === 'scarab' || id === 'snail' || id === 'pillbug') {
    legs(g, cx, cy, 10 * s, phase, 3);
    ell3d(g, cx, cy, 12.2 * s, 9.2 * s, color);
    g.lineStyle(2, OUT, 0.85);
    g.lineBetween(cx - 10 * s, cy, cx + 10 * s, cy);
    if (id === 'rhino_beetle' || id === 'goliath_beetle') {
      g.fillStyle(OUT, 1);
      g.fillTriangle(cx + 10 * s, cy - 3.2, cx + 22 * s, cy, cx + 10 * s, cy + 3.2);
    }
    eyes(g, cx + 10 * s, cy, 2);
    return;
  }

  if (id === 'colossal_toad' || id === 'poison_frog') {
    ell3d(g, cx, cy + bob, 15 * s, 12 * s, color);
    ell3d(g, cx + 10 * s, cy - 4 + bob, 7 * s, 6 * s, shade(color, 1.2));
    eyes(g, cx + 11 * s, cy - 6 + bob, 3.1);
    if (id === 'colossal_toad') crown(g, cx + 6 * s, cy - 12 * s);
    return;
  }

  if (id === 'robot_vacuum') {
    g.fillStyle(OUT, 1);
    g.fillCircle(cx, cy, 18.5 * s);
    g.fillStyle(shade(color, 0.75), 1);
    g.fillCircle(cx, cy, 16.5 * s);
    g.fillStyle(color, 1);
    g.fillCircle(cx - 1, cy - 1.5, 15 * s);
    g.fillStyle(0x6c757d, 1);
    g.fillCircle(cx, cy, 10 * s);
    g.fillStyle(0xadb5bd, 0.55);
    g.fillEllipse(cx - 4, cy - 5, 10 * s, 5 * s);
    g.fillStyle(0xff2a4b, 1);
    g.fillCircle(cx + 9 * s, cy, 3.2 * s);
    g.fillStyle(0xffccd5, 0.9);
    g.fillCircle(cx + 8.3 * s, cy - 0.8, 1.1 * s);
    crown(g, cx, cy - 14 * s);
    return;
  }

  if (id === 'mantis_king') {
    legs(g, cx, cy, 14 * s, phase, 4);
    ell3d(g, cx - 12 * s, cy, 12 * s, 6 * s, shade(color, 0.85));
    ell3d(g, cx + 2 * s, cy, 12 * s, 4.6 * s, color);
    ell3d(g, cx + 14 * s, cy, 5 * s, 5 * s, shade(color, 1.1));
    g.lineStyle(3.2, OUT, 1);
    g.lineBetween(cx + 6 * s, cy - 3, cx + 20 * s, cy - 12 + bob);
    g.lineBetween(cx + 6 * s, cy + 3, cx + 20 * s, cy + 12 - bob);
    eyes(g, cx + 16 * s, cy, 2.6);
    crown(g, cx + 10 * s, cy - 8 * s);
    return;
  }

  // padrao cupim / barata / formiga rival / antlion / termita rei / red_empress
  legs(g, cx, cy, 8 * s, phase, 3);
  ell3d(g, cx - 8 * s, cy, 8.2 * s, 6.6 * s, shade(color, 0.92));
  ell3d(g, cx + 1, cy, 5.2 * s, 4.6 * s, color);
  ell3d(g, cx + 9 * s, cy, 5.6 * s, 5.2 * s, shade(color, id === 'termite_soldier' ? 0.72 : 0.88));
  if (id === 'termite_soldier' || id === 'cockroach' || id === 'red_empress') antennae(g, cx + 11 * s, cy, phase);
  eyes(g, cx + 11 * s, cy, 2.3);
  if (id === 'termite_king' || id === 'red_empress') crown(g, cx + 12 * s, cy - 8 * s);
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

/** Tile isometrico 2.5D com iluminacao direcional, camadas de solo, relevo organico e microdegradacao. */
function drawTile(g: G, color: number, rng: Rng, kind: 'grass' | 'path' | 'build'): void {
  const w = TILE_W;
  const h = TILE_H;
  const t = TILE_THICK;
  const leftSoil = shade(color, 0.48);
  const rightSoil = shade(color, 0.58);

  // paredes laterais 3D estratificadas (subsolo + faixa de terra + borda superior)
  g.fillStyle(shade(leftSoil, 0.85), 1);
  g.fillPoints(v([{ x: 0, y: h / 2 }, { x: w / 2, y: h }, { x: w / 2, y: h + t }, { x: 0, y: h / 2 + t }]), true);
  g.fillStyle(rightSoil, 1);
  g.fillPoints(v([{ x: w / 2, y: h }, { x: w, y: h / 2 }, { x: w, y: h / 2 + t }, { x: w / 2, y: h + t }]), true);

  // estrato superior de grama/borda pendendo levemente
  g.fillStyle(shade(color, 0.74), 1);
  g.fillPoints(v([{ x: 0, y: h / 2 }, { x: w / 2, y: h }, { x: w / 2, y: h + 3.5 }, { x: 0, y: h / 2 + 3.5 }]), true);
  g.fillStyle(shade(color, 0.82), 1);
  g.fillPoints(v([{ x: w / 2, y: h }, { x: w, y: h / 2 }, { x: w, y: h / 2 + 3.5 }, { x: w / 2, y: h + 3.5 }]), true);

  // pedrinhas nas laterais de solo
  for (let i = 0; i < 4; i++) {
    const sx = 4 + rng.next() * (w - 8);
    const sy = h * 0.72 + rng.next() * (t - 2);
    g.fillStyle(shade(leftSoil, rng.next() < 0.5 ? 0.7 : 1.25), 0.75);
    g.fillCircle(sx, sy, 1 + rng.next() * 1.1);
  }

  // face superior com degradê de luz solar (topo-esquerda quente -> base-direita sombreada)
  g.fillStyle(color, 1);
  g.fillPoints(diamond(0, 0, w, h), true);

  // iluminacao direcional suave (triangulo superior iluminado + inferior sombreado)
  g.fillStyle(blend(color, 0xfff4c2, 0.14), 0.45);
  g.fillPoints(v([{ x: w / 2, y: 0 }, { x: w, y: h / 2 }, { x: w / 2, y: h / 2 }, { x: 0, y: h / 2 }]), true);
  g.fillStyle(shade(color, 0.84), 0.28);
  g.fillPoints(v([{ x: 0, y: h / 2 }, { x: w / 2, y: h / 2 }, { x: w, y: h / 2 }, { x: w / 2, y: h }]), true);

  // textura organica: relevo irregular, pedregulhos, buracos naturais, tufos de vegetacao
  const dots = kind === 'path' ? 18 : 14;
  for (let i = 0; i < dots; i++) {
    const px = rng.next() * w;
    const py = rng.next() * h;
    if (Math.abs(px - w / 2) / (w / 2) + Math.abs(py - h / 2) / (h / 2) > 0.82) continue;
    const roll = rng.next();
    if (kind === 'path') {
      // trilha desgastada com pedrinhas, ranhuras e pequenas fendas
      g.fillStyle(shade(color, roll < 0.45 ? 0.78 : roll < 0.8 ? 1.14 : 0.62), 0.85);
      g.fillEllipse(px, py, 2.5 + rng.next() * 3.5, 1.5 + rng.next() * 1.6);
    } else if (kind === 'grass') {
      if (roll < 0.14) {
        // pequeno buraco / depressao natural de solo
        g.fillStyle(shade(color, 0.52), 0.6);
        g.fillEllipse(px, py, 4.5, 2.2);
        g.fillStyle(shade(color, 1.12), 0.45);
        g.fillEllipse(px, py + 1.2, 4, 1);
      } else if (roll < 0.55) {
        // tufinho de capim organico (2 laminas inclinadas)
        g.lineStyle(1.3, shade(color, 1.18), 0.85);
        g.lineBetween(px, py, px - 1.5, py - 3.2);
        g.lineBetween(px, py, px + 1.6, py - 2.6);
      } else {
        // mancha organica de musgo/sombra
        g.fillStyle(shade(color, roll < 0.78 ? 0.86 : 1.1), 0.5);
        g.fillEllipse(px, py, 4 + rng.next() * 5, 2 + rng.next() * 2.5);
      }
    } else {
      // base tatica com textura de pedra/madeira
      g.fillStyle(shade(color, roll < 0.5 ? 0.84 : 1.14), 0.65);
      g.fillRect(px, py, 2.2, 1.4);
    }
  }

  if (kind === 'build') {
    // pedestal tatico esculpido com borda dourada e rebites nos cantos
    g.fillStyle(shade(color, 1.12), 0.55);
    g.fillPoints(diamond(7, 3.5, w - 14, h - 7), true);
    g.lineStyle(1.8, 0xffd266, 0.85);
    g.strokePoints(diamond(6, 3, w - 12, h - 6), true);
    g.fillStyle(0xffe89e, 0.9);
    for (const [rx, ry] of [[w / 2, 4.5], [w - 8, h / 2], [w / 2, h - 4.5], [8, h / 2]] as const) {
      g.fillCircle(rx, ry, 1.4);
    }
  }

  // luz de recorte (rim light) na aresta superior + contorno sutil
  g.lineStyle(1.2, blend(color, 0xffffff, 0.35), 0.45);
  g.lineBetween(0, h / 2, w / 2, 0);
  g.lineBetween(w / 2, 0, w, h / 2);
  g.lineStyle(1, shade(color, 0.68), 0.42);
  g.strokePoints(diamond(0, 0, w, h), true);
}

function drawDeco(g: G, kind: string, rng: Rng, base: number): void {
  const cx = 16;
  const by = 32;
  // sombra suave no chao para todos os props
  g.fillStyle(0x000000, 0.22);
  g.fillEllipse(cx + 1, by - 1, 16, 6);

  if (kind === 'flower') {
    g.lineStyle(2, 0x2f7a2a, 1);
    g.lineBetween(cx, by - 1, cx - 1, by - 13);
    g.fillStyle(0x40916c, 1);
    g.fillEllipse(cx - 4, by - 6, 6, 3);
    g.fillEllipse(cx + 3, by - 8, 6, 3);
    const col = rng.pick([0xff6b8b, 0xffd23f, 0xffffff, 0xb07cff, 0xff922b]);
    g.fillStyle(OUT, 0.7);
    g.fillCircle(cx - 1, by - 15, 7);
    g.fillStyle(col, 1);
    for (let i = 0; i < 5; i++) g.fillCircle(cx - 1 + Math.cos((i / 5) * 6.283) * 4.2, by - 15 + Math.sin((i / 5) * 6.283) * 4.2, 3.1);
    g.fillStyle(0xffe066, 1);
    g.fillCircle(cx - 1, by - 15, 2.5);
  } else if (kind === 'rock') {
    ell3d(g, cx, by - 5, 9.5, 6.2, 0x8d959e);
    ell3d(g, cx + 6, by - 3, 4.5, 3.2, 0x767f88);
    // musgo lateral
    g.fillStyle(shade(base, 1.05), 0.7);
    g.fillEllipse(cx - 4, by - 3, 6, 3);
  } else if (kind === 'bush') {
    ell3d(g, cx - 5.5, by - 6, 7.2, 6.2, shade(base, 0.78));
    ell3d(g, cx + 5.5, by - 6, 7.2, 6.2, shade(base, 0.88));
    ell3d(g, cx, by - 11, 8.2, 7.2, shade(base, 1.06));
    // frutinhas coloridas
    g.fillStyle(0xff595e, 1);
    g.fillCircle(cx - 4, by - 9, 1.6);
    g.fillCircle(cx + 3, by - 12, 1.5);
    g.fillCircle(cx + 5, by - 6, 1.4);
  } else if (kind === 'stump') {
    g.fillStyle(OUT, 1);
    g.fillRoundedRect(cx - 7, by - 11, 14, 11, 3);
    g.fillStyle(0x6f4e37, 1);
    g.fillRoundedRect(cx - 5.8, by - 10, 11.6, 9.5, 2.5);
    g.fillStyle(0xd4a373, 1);
    g.fillEllipse(cx, by - 10, 11.6, 5.2);
    g.lineStyle(1, 0x8c5e3c, 0.8);
    g.strokeEllipse(cx, by - 10, 7, 3);
  } else if (kind === 'tuft') {
    for (let i = -2; i <= 2; i++) {
      g.lineStyle(2, shade(base, 0.85 + Math.abs(i) * 0.08), 1);
      g.lineBetween(cx + i * 2.2, by - 1, cx + i * 4.2, by - 10 - (2 - Math.abs(i)) * 2.5);
    }
  } else if (kind === 'hole') {
    // pequeno buraco natural com terra revirada na borda
    g.fillStyle(0x5c4028, 0.85);
    g.fillEllipse(cx, by - 3, 15, 7);
    g.fillStyle(0x1b120b, 0.92);
    g.fillEllipse(cx, by - 3.5, 10, 4.5);
    g.fillStyle(0x8a6440, 0.85);
    g.fillCircle(cx - 6, by - 1, 2);
    g.fillCircle(cx + 6, by - 2, 1.8);
  } else if (kind === 'clover') {
    g.fillStyle(shade(base, 1.15), 0.95);
    for (const [dx, dy] of [[-4, -4], [4, -4], [0, -7], [-2, -2], [3, -2]] as const) {
      g.fillCircle(cx + dx, by + dy, 3);
    }
    g.fillStyle(0xdff9fb, 0.85);
    g.fillCircle(cx + 1, by - 7, 1.2);
  } else {
    // cogumelo duplo com sombra
    g.fillStyle(OUT, 1);
    g.fillRect(cx - 2.8, by - 10, 5.6, 10);
    g.fillStyle(0xf2e8d5, 1);
    g.fillRect(cx - 2, by - 10, 4, 9.5);
    ell3d(g, cx, by - 12, 8.5, 5.4, 0xd94844);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(cx - 3.2, by - 13, 1.4);
    g.fillCircle(cx + 3.2, by - 11.2, 1.2);
    g.fillCircle(cx, by - 14.2, 1.1);
    // cogumelo menor ao lado
    g.fillStyle(0xf2e8d5, 1);
    g.fillRect(cx + 6.5, by - 5.5, 2.4, 5);
    ell3d(g, cx + 7.7, by - 6.5, 4.2, 2.8, 0xe85d4a);
  }
}

export const DECO_KINDS = ['flower', 'rock', 'bush', 'mush', 'stump', 'tuft', 'hole', 'clover'] as const;
export const TILE_VARIANTS = 6;

const ACC_MAP: Record<string, string> = {
  soldier: 'helmet',
  spitter: 'goggles',
  cutter: 'leaf',
  bomber: 'fuse',
  healer: 'cross',
  weaver: 'spool',
  bullet: 'visor',
  army: 'banner',
  honeypot: 'honey',
  jumper: 'spring',
  fireant: 'flame',
  bighead: 'bighead',
};

export class TextureFactory {
  private static coreBuilt = false;
  private static deferredBuilt = false;
  private static builtBiomes = new Set<string>();

  /** Gera sincronamente apenas o bioma ativo + entidades base (TTFF rapido < 50ms). */
  static generate(scene: Phaser.Scene, biome: BiomeData): void {
    const tex = scene.textures;
    const biomePrefix = `${biome.id}:`;
    if (this.builtBiomes.has(biome.id) && tex.exists(`${biomePrefix}mound`) && this.coreBuilt) return;

    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const rng = new Rng(0xa17 ^ biome.id.length);
    const done = (key: string, w: number, h: number): void => {
      if (!tex.exists(key)) g.generateTexture(key, w, h);
      g.clear();
    };
    const p = biome.palette;
    if (!tex.exists(`${biomePrefix}mound`)) {
      for (let i = 0; i < TILE_VARIANTS; i++) {
        const tintShift = i % 3 === 0 ? 1.03 : i % 3 === 1 ? 0.97 : 1;
        drawTile(g, shade(i % 2 ? p.tileB : p.tileA, tintShift), rng, 'grass');
        done(`${biomePrefix}tile:${i}`, TILE_W, TILE_H + TILE_THICK);
      }
      drawTile(g, p.path, rng, 'path');
      done(`${biomePrefix}tile:path`, TILE_W, TILE_H + TILE_THICK);
      drawTile(g, p.build, rng, 'build');
      done(`${biomePrefix}tile:build`, TILE_W, TILE_H + TILE_THICK);
      for (const k of DECO_KINDS) {
        drawDeco(g, k, rng, p.deco);
        done(`${biomePrefix}deco:${k}`, 32, 34);
      }

      // cidadela / formigueiro 3D em terracos com brilho interno e flâmula
      g.fillStyle(0x000000, 0.34);
      g.fillEllipse(60, 68, 108, 30);
      // terraco inferior
      ell3d(g, 60, 58, 45, 21, shade(p.build, 0.95));
      // terraco medio
      ell3d(g, 60, 48, 33, 16, shade(p.build, 1.12));
      // cratera/entrada real com luz quente interna
      g.fillStyle(OUT, 1);
      g.fillEllipse(60, 49, 34, 15);
      g.fillStyle(0x2a1408, 1);
      g.fillEllipse(60, 50, 29, 12);
      g.fillStyle(0xff9f1c, 0.38);
      g.fillEllipse(60, 52, 18, 7);
      // pedrinhas decorativas na base
      for (const [rx, ry] of [[28, 62], [90, 60], [42, 69], [78, 68]] as const) {
        ell3d(g, rx, ry, 5, 3, shade(p.path, 0.85));
      }
      // mastro + bandeira real
      g.lineStyle(2.4, OUT, 1);
      g.lineBetween(82, 46, 82, 18);
      g.fillStyle(0xffd23f, 1);
      g.fillTriangle(82, 18, 102, 24, 82, 30);
      g.lineStyle(1.4, OUT, 1);
      g.strokeTriangle(82, 18, 102, 24, 82, 30);
      done(`${biomePrefix}mound`, 120, 84);
      this.builtBiomes.add(biome.id);
    }

    if (!tex.exists('shadow')) {
      this.coreBuilt = true;
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(16, 8, 30, 12);
      g.fillStyle(0x000000, 0.16);
      g.fillEllipse(16, 8, 32, 14);
      done('shadow', 32, 16);

      // projetil com nucleo brilhante
      g.fillStyle(0xffffff, 0.45);
      g.fillCircle(6, 6, 5.5);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(6, 6, 3.6);
      done('proj', 12, 12);

      g.fillStyle(0xffffff, 1);
      g.fillCircle(4, 4, 3.5);
      done('particle', 8, 8);

      // migalha dourada 3D brilhante
      g.fillStyle(0xffea85, 0.35);
      g.fillCircle(14, 14, 13);
      ell3d(g, 14, 14, 8.5, 7.2, 0xffc83d);
      done('crumb', 28, 28);

      for (let f = 0; f < FRAMES; f++) {
        drawAnt(g, 28, 24, 0xc27b38, f / FRAMES, 0.9);
        done(`worker_ant:${f}`, 56, 48);
        drawAnt(g, 28, 24, 0x99261b, f / FRAMES, 0.65);
        done(`minion:${f}`, 56, 48);
        drawQueenAnt(g, 44, 36, f / FRAMES);
        done(`queen:${f}`, 88, 64);
      }

      // gera formigas tier-0 imediatamente
      for (const a of ANTS) {
        const acc = ACC_MAP[a.id];
        for (let f = 0; f < FRAMES; f++) {
          drawAnt(g, 32, 26, a.color, f / FRAMES, 1, acc, 0);
          done(`ant:${a.id}:${f}`, 64, 52);
        }
      }

      // gera inimigos do bioma ativo imediatamente
      const activeEnemyIds = new Set<string>([
        ...biome.wavePool.map((w) => w.id),
        biome.bossId,
        biome.escortId,
        ...(biome.milestoneBossId ? [biome.milestoneBossId] : []),
      ]);
      for (const e of ENEMIES) {
        if (!activeEnemyIds.has(e.id)) continue;
        this.bakeEnemy(g, done, e);
      }
    } else {
      // ao trocar de bioma, garante inimigos do novo bioma imediatamente
      const activeEnemyIds = new Set<string>([
        ...biome.wavePool.map((w) => w.id),
        biome.bossId,
        biome.escortId,
        ...(biome.milestoneBossId ? [biome.milestoneBossId] : []),
      ]);
      for (const e of ENEMIES) {
        if (activeEnemyIds.has(e.id) && !tex.exists(`enemy:${e.id}:0`)) {
          this.bakeEnemy(g, done, e);
        }
      }
    }

    g.destroy();
  }

  /** Carregamento progressivo assincrono: evolucoes Nv25/50 e inimigos de biomas secundarios. */
  static scheduleDeferred(scene: Phaser.Scene): void {
    if (this.deferredBuilt) return;
    this.deferredBuilt = true;
    const run = () => {
      if (!scene.sys || !scene.sys.isActive()) return;
      const tex = scene.textures;
      const g = scene.make.graphics({ x: 0, y: 0 }, false);
      const done = (key: string, w: number, h: number): void => {
        if (!tex.exists(key)) g.generateTexture(key, w, h);
        g.clear();
      };
      for (const a of ANTS) {
        const acc = ACC_MAP[a.id];
        for (const tier of [1, 2]) {
          for (let f = 0; f < FRAMES; f++) {
            const key = `ant:${a.id}:e${tier}:${f}`;
            if (!tex.exists(key)) {
              drawAnt(g, 32, 26, a.color, f / FRAMES, 1, acc, tier);
              done(key, 64, 52);
            }
          }
        }
      }
      for (const e of ENEMIES) {
        if (!tex.exists(`enemy:${e.id}:0`)) this.bakeEnemy(g, done, e);
      }
      g.destroy();
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as unknown as { requestIdleCallback: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback(run, { timeout: 600 });
    } else {
      setTimeout(run, 120);
    }
  }

  private static bakeEnemy(g: G, done: (k: string, w: number, h: number) => void, e: (typeof ENEMIES)[number]): void {
    const boss = e.traits?.includes('boss') ?? false;
    const scale = boss ? 1.5 : e.id === 'termite_soldier' || e.id === 'slug' || e.id === 'rhino_beetle' || e.id === 'goliath_beetle' ? 1.15 : 1;
    const w = boss ? 96 : 64;
    const h = boss ? 72 : 52;
    for (let f = 0; f < FRAMES; f++) {
      drawEnemy(g, e.id, w / 2 - 2, h / 2 + 2, e.color, f / FRAMES, scale);
      done(`enemy:${e.id}:${f}`, w, h);
    }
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
