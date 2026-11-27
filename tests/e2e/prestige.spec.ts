import { test, expect } from '@playwright/test';

test('F09: enxamear via debug e comprar no de pesquisa', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?reset=1&demo=0');
  await page.waitForSelector('canvas');

  // avanca para onda 80 para habilitar Enxamear
  await page.evaluate(() => {
    const dbg = (window as unknown as { __abf: { debug: { jumpToWave: (w: number) => void } } }).__abf.debug;
    dbg.jumpToWave(80);
  });

  await page.getByRole('button', { name: 'Pesquisa' }).click();
  const panel = page.getByTestId('research-panel');
  await expect(panel).toBeVisible();

  await panel.getByRole('button', { name: /Ganho ao enxamear/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /Enxamear/ }).click();

  // compra o primeiro no militar
  const nodeBtn = page.getByTestId('research-mil_dmg');
  await expect(nodeBtn).toBeEnabled();
  await nodeBtn.click();
  await expect(nodeBtn).toContainText('1/10');
  await page.screenshot({ path: 'tests/e2e/__screenshots__/research.png' });
  expect(errors).toEqual([]);
});
