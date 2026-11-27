import { expect, test } from '@playwright/test';

test('F19 — atalhos de teclado, modo daltonico, qualidade e creditos sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?reset=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __abf?: { debug?: { sim?: unknown } } }).__abf?.debug?.sim));

  // atalhos: Space pausa, 2 acelera x2, Q lanca Chuva de Acido
  await page.keyboard.press('Space');
  const spd0 = await page.evaluate(() => (window as unknown as { __abf: { debug: { sim: { state: { speed: number } } } } }).__abf.debug.sim.state.speed);
  expect(spd0).toBe(0);

  await page.keyboard.press('2');
  const spd2 = await page.evaluate(() => (window as unknown as { __abf: { debug: { sim: { state: { speed: number } } } } }).__abf.debug.sim.state.speed);
  expect(spd2).toBe(2);

  await page.evaluate(() => {
    const st = (window as unknown as { __abf: { debug: { sim: { state: { maxWave: number; energy: number } } } } }).__abf.debug.sim.state;
    st.maxWave = 10;
    st.energy = 100;
  });
  await page.keyboard.press('q');
  const enAfter = await page.evaluate(() => (window as unknown as { __abf: { debug: { sim: { state: { energy: number } } } } }).__abf.debug.sim.state.energy);
  expect(enAfter).toBe(0);

  // Configuracoes: modo daltonico + creditos
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByLabel('Modo daltônico').check();
  await expect(page.locator('.abf-root.colorblind')).toBeVisible();
  await page.getByRole('button', { name: 'Créditos' }).click();
  await expect(page.getByTestId('credits-box')).toBeVisible();
  await page.screenshot({ path: 'test-results/f19-colorblind-credits.png' });

  expect(errors).toEqual([]);
});
