import { test, expect } from '@playwright/test';

test('F08: navega pelos 5 biomas via debug sem erros e gera screenshots', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?reset=1');
  await page.waitForSelector('canvas');

  const targets: [string, number][] = [
    ['forest', 51],
    ['desert', 101],
    ['swamp', 151],
    ['city', 201],
  ];

  for (const [id, wave] of targets) {
    await page.evaluate((w) => {
      const dbg = (window as unknown as { __abf: { debug: { jumpToWave: (n: number) => void; stepTicks: (n: number) => void } } }).__abf.debug;
      dbg.jumpToWave(w);
      dbg.stepTicks(80);
    }, wave);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `tests/e2e/__screenshots__/biome_${id}.png` });
  }

  expect(errors).toEqual([]);
});
