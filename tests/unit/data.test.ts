import { describe, it, expect } from 'vitest';
import { D } from '../../src/core/math/decimal';
import { Simulation } from '../../src/core/sim/simulation';
import { createInitialState } from '../../src/core/state/state';
import { ANTS } from '../../src/data/ants';
import { ENEMIES } from '../../src/data/enemies';
import { BIOMES } from '../../src/data/biomes';
import { buildableTiles, buildWorld, getBiome, pathTiles, validateData } from '../../src/data/world';
import { formatDuration, formatNumber } from '../../src/i18n/format';
import { dictionary, locale, setLocale, t } from '../../src/i18n';

describe('dados', () => {
  it('validam no zod e referencias existem', () => {
    expect(() => validateData()).not.toThrow();
    expect(ANTS.length).toBeGreaterThanOrEqual(8);
    expect(ENEMIES.length).toBeGreaterThanOrEqual(27);
    expect(BIOMES.length).toBeGreaterThanOrEqual(5);
  });
  it('mapa: construiveis nao tocam trilha nem rainha', () => {
    const b = getBiome('garden');
    const path = pathTiles(b.paths);
    const build = buildableTiles(b);
    expect(build.length).toBeGreaterThan(40);
    expect(build.some((k) => path.has(k))).toBe(false);
    expect(build.includes(`${b.queen.x},${b.queen.y}`)).toBe(false);
    expect(() => getBiome('xx')).toThrow();
    expect(BIOMES.length).toBeGreaterThan(0);
  });
  it('mundo real roda: jogo simulado chega longe com formigas', () => {
    const sim = new Simulation(buildWorld(), createInitialState(5));
    sim.state.food = D(3000);
    sim.state.larvae = 30;
    sim.state.larvaeMax = 30;
    const tiles = sim.cfg.buildable.filter((k) => k.startsWith('5,') || k.startsWith('4,')).slice(0, 8);
    tiles.forEach((k, i) => {
      const [x, y] = k.split(',').map(Number) as [number, number];
      sim.placeAnt(x, y, i % 2 ? 'soldier' : 'spitter');
    });
    for (let i = 0; i < 6000; i++) sim.tick();
    expect(sim.state.kills).toBeGreaterThan(10);
  });
  it('nomes i18n existem para formigas, inimigos e bioma', () => {
    const d = dictionary('pt-BR');
    ANTS.forEach((a) => expect(d[`ant.${a.id}.name`]).toBeTruthy());
    ENEMIES.forEach((e) => expect(d[`enemy.${e.id}.name`]).toBeTruthy());
    BIOMES.forEach((b) => expect(d[`biome.${b.id}`]).toBeTruthy());
  });
});

describe('i18n', () => {
  it('t com fallback, params e plural', () => {
    expect(t('hud.wave', { n: 3 })).toBe('Onda 3');
    expect(t('chave.inexistente')).toBe('chave.inexistente');
    expect(t('enemies.count', { count: 1 })).toBe('1 inimigo');
    expect(t('enemies.count', { count: 5 })).toBe('5 inimigos');
    expect(t('hud.wave', {})).toBe('Onda {n}');
    setLocale('en-US');
    expect(locale.value).toBe('en-US');
    expect(t('app.title')).toBe('Ant Battle & Fun'); // fallback pt-BR
    setLocale('pt-BR');
  });
});

describe('formatNumber', () => {
  it('sufixos e cientifica', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(999)).toBe('999');
    expect(formatNumber(12.5)).toBe('12,5');
    expect(formatNumber(1234, 'suffix', 'en-US')).toBe('1.23K');
    expect(formatNumber(4.56e6, 'suffix', 'en-US')).toBe('4.56M');
    expect(formatNumber(D('1e12'), 'suffix', 'en-US')).toBe('1.00T');
    expect(formatNumber(D('1e15'), 'suffix', 'en-US')).toBe('1.00aa');
    expect(formatNumber(D('1e18'), 'suffix', 'en-US')).toBe('1.00ab');
    expect(formatNumber(D('1.5e300'), 'scientific', 'en-US')).toBe('1.50e300');
    expect(formatNumber(D(NaN))).toBe('0');
  });
  it('duracao', () => {
    expect(formatDuration(5)).toBe('5s');
    expect(formatDuration(125)).toBe('2m 05s');
    expect(formatDuration(3723)).toBe('1h 02m 03s');
    expect(formatDuration(-5)).toBe('0s');
  });
});
