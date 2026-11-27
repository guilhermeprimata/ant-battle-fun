import { test, expect } from '@playwright/test';

test('F11: compra skin na Loja e equipa no Vestiario sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?reset=1');
  await page.waitForSelector('canvas');

  await page.evaluate(() => {
    const sim = (window as unknown as { __abf: { debug: { sim: { state: { gems: number } } } } }).__abf.debug.sim;
    sim.state.gems = 3000;
  });

  await page.getByRole('button', { name: 'Loja' }).click();
  const shop = page.getByTestId('shop-panel');
  await expect(shop).toBeVisible();
  await page.screenshot({ path: 'tests/e2e/__screenshots__/shop.png' });

  // compra a primeira skin da loja
  await shop.getByRole('button', { name: /💎/ }).nth(1).click();

  // abre Rainhas -> Vestiario e equipa a skin
  await page.getByRole('button', { name: 'Rainhas' }).click();
  const qpanel = page.getByTestId('queens-panel');
  await expect(qpanel).toBeVisible();
  await qpanel.getByRole('button', { name: /Vestiário/ }).click();
  const wardrobe = page.getByTestId('wardrobe-panel');
  await expect(wardrobe).toBeVisible();
  await wardrobe.getByRole('button', { name: 'Equipar' }).first().click();
  await expect(wardrobe).toContainText('Equipada');
  await page.screenshot({ path: 'tests/e2e/__screenshots__/wardrobe.png' });

  expect(errors).toEqual([]);
});
