import { test, expect } from '@playwright/test';

test('boot sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await page.waitForSelector('canvas');
  await expect(page.getByText('Ant Battle & Fun')).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/boot.png' });
  expect(errors).toEqual([]);
});
