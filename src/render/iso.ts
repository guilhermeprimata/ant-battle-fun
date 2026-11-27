export const TILE_W = 64;
export const TILE_H = 32;
/** Espessura visual (lateral) do tile em pixels. */
export const TILE_THICK = 6;

export interface Pos {
  x: number;
  y: number;
}

/** Coordenada de grade (pode ser fracionaria) -> pixel no mundo. O centro do tile (i,j) esta em toScreen(i,j). */
export function toScreen(x: number, y: number): Pos {
  return { x: (x - y) * (TILE_W / 2), y: (x + y) * (TILE_H / 2) };
}

/** Pixel no mundo -> coordenada de grade fracionaria. */
export function toGrid(sx: number, sy: number): Pos {
  const a = sx / (TILE_W / 2);
  const b = sy / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Tile inteiro sob um pixel do mundo (picking), ou null fora do mapa. */
export function pickTile(sx: number, sy: number, size: number): Pos | null {
  const g = toGrid(sx, sy);
  const x = Math.round(g.x);
  const y = Math.round(g.y);
  if (x < 0 || y < 0 || x >= size || y >= size) return null;
  return { x, y };
}

/** Profundidade para ordenacao por y da tela. */
export function depthOf(screenY: number, layer = 0): number {
  return screenY + layer;
}
