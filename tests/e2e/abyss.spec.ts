import { expect, test } from '@playwright/test';

test('F16 — debug pula para Selva (255) e Abismo Infinito (305) com mutadores e sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?reset=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __abf?: { debug?: { jumpToWave?: unknown } } }).__abf?.debug?.jumpToWave));

  await page.evaluate(() => {
    const dbg = (window as unknown as { __abf: { debug: { jumpToWave: (w: number) => void; stepTicks: (n: number) => void } } }).__abf.debug;
    dbg.jumpToWave(255);
    dbg.stepTicks(10);
  });
  await expect(page.getByText(/Selva · Onda 255/)).toBeVisible();
  await page.screenshot({ path: 'test-results/f16-jungle.png' });

  await page.evaluate(() => {
    const dbg = (window as unknown as { __abf: { debug: { jumpToWave: (w: number) => void; stepTicks: (n: number) => void } } }).__abf.debug;
    dbg.jumpToWave(305);
    dbg.stepTicks(15);
  });
  await expect(page.getByText(/Abismo Infinito · Onda 305/)).toBeVisible();
  await page.screenshot({ path: 'test-results/f16-abyss.png' });

  expect(errors).toEqual([]);
});
