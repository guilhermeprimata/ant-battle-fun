import { test, expect } from '@playwright/test';

test('mapa isometrico renderiza com demo e sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await page.waitForSelector('canvas');
  await page.waitForTimeout(9000);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/defense.png' });
  const kills = await page.evaluate(() => (window as unknown as { __abf: { debug: { sim: { state: { kills: number; enemies: unknown[] } } } } }).__abf.debug.sim.state);
  expect(kills.kills + kills.enemies.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('stress: 300 inimigos, registra FPS', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?stress=1');
  await page.waitForSelector('canvas');
  await page.waitForTimeout(8000);
  const r = await page.evaluate(() => {
    const d = (window as unknown as { __abf: { debug: { avgFps: number; stressCount: () => number } } }).__abf.debug;
    return { fps: d.avgFps, n: d.stressCount() };
  });
  console.log(`STRESS fps=${r.fps.toFixed(1)} inimigos=${r.n}`);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/stress.png' });
  expect(r.n).toBeGreaterThanOrEqual(300);
  // headless usa GL por software; o alvo real (>=55) e verificado em hardware. Aqui so evitamos travamento.
  expect(r.fps).toBeGreaterThan(10);
});
