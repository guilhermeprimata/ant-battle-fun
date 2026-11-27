import { expect, test } from '@playwright/test';

test('F12 — toast de conquista, aba Missoes, login diario e estatisticas', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?reset=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __abf?: { debug?: { sim?: unknown } } }).__abf?.debug?.sim));

  // avanca 20 ticks para disparar conquista de posicionamento do demo
  await page.evaluate(() => {
    const dbg = (window as unknown as { __abf: { debug: { stepTicks: (n: number) => void } } }).__abf.debug;
    dbg.stepTicks(20);
  });
  await expect(page.getByTestId('achievement-toast')).toBeVisible();

  await page.getByRole('button', { name: 'Missões' }).click();
  await expect(page.getByText(/Login Diário/)).toBeVisible();

  // resgata login diario
  await page.getByRole('button', { name: /Resgatar \+5💎/ }).click();
  await expect(page.getByText('Login de hoje resgatado!')).toBeVisible();

  // navega para Conquistas e Estatisticas
  await page.getByRole('button', { name: 'Conquistas' }).click();
  await expect(page.getByText(/\/7\d/)).toBeVisible();
  await page.screenshot({ path: 'test-results/f12-missions.png' });

  await page.getByRole('button', { name: 'Estatísticas' }).click();
  await expect(page.getByText('Tempo de jogo')).toBeVisible();

  expect(errors).toEqual([]);
});
