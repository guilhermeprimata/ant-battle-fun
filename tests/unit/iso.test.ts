import { describe, it, expect } from 'vitest';
import { pickTile, toGrid, toScreen } from '../../src/render/iso';

describe('iso', () => {
  it('toScreen e toGrid sao inversas', () => {
    for (const [x, y] of [[0, 0], [3, 7], [15, 2], [8.5, 4.25]] as const) {
      const s = toScreen(x, y);
      const g = toGrid(s.x, s.y);
      expect(g.x).toBeCloseTo(x, 6);
      expect(g.y).toBeCloseTo(y, 6);
    }
    expect(toScreen(1, 0)).toEqual({ x: 32, y: 16 });
    expect(toScreen(0, 1)).toEqual({ x: -32, y: 16 });
  });
  it('picking: centro do tile e dentro do mapa', () => {
    const s = toScreen(5, 6);
    expect(pickTile(s.x, s.y, 16)).toEqual({ x: 5, y: 6 });
    expect(pickTile(s.x + 10, s.y + 3, 16)).toEqual({ x: 5, y: 6 });
    expect(pickTile(toScreen(-3, 2).x, toScreen(-3, 2).y, 16)).toBeNull();
    expect(pickTile(toScreen(20, 2).x, toScreen(20, 2).y, 16)).toBeNull();
  });
});
