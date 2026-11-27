import { expect, test } from '@playwright/test';

const LOCALES = [
  { code: 'pt-BR', shopTab: 'Loja', shopTitle: 'Loja Rotativa' },
  { code: 'en-US', shopTab: 'Shop', shopTitle: 'Rotating Shop' },
  { code: 'es-ES', shopTab: 'Tienda', shopTitle: 'Tienda Rotativa' },
  { code: 'zh-CN', shopTab: '商店', shopTitle: '每日轮换商店' },
  { code: 'ru-RU', shopTab: 'Магазин', shopTitle: 'Ежедневный магазин' },
];

test('F14 — tela principal e loja em todos os 5 idiomas sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  for (const loc of LOCALES) {
    await page.goto(`/?reset=1&lang=${loc.code}`);
    await page.waitForFunction(() => Boolean((window as unknown as { __abf?: { debug?: { sim?: unknown } } }).__abf?.debug?.sim));
    await page.screenshot({ path: `test-results/f14-${loc.code}-main.png` });

    await page.getByRole('button', { name: loc.shopTab }).click();
    await expect(page.getByText(loc.shopTitle)).toBeVisible();
    await page.screenshot({ path: `test-results/f14-${loc.code}-shop.png` });
  }
  expect(errors).toEqual([]);
});
