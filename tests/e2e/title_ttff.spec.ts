import { expect, test } from '@playwright/test';

test('Tela inicial retro 70s/80s, Hiscores, TTFF 1-clique diegetico e retry <300ms', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?title=1');
  await page.waitForSelector('canvas');

  // 1. Capa retro 70s/80s visivel com botoes artisticos
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.screenshot({ path: 'test-results/title-retro-cover.png' });

  // Abre Recordes (Hiscores) e fecha
  await page.getByRole('button', { name: /Recordes/ }).click();
  await expect(page.getByText('#3 CUPIM REI')).toBeVisible();
  await page.getByRole('button', { name: '✕' }).click();

  // 2. Novo Jogo em 1 clique -> entra direto na acao sem modal bloqueante (onboarding diegetico)
  const tStart = Date.now();
  await page.getByRole('button', { name: /Novo Jogo/ }).click();
  await expect(page.getByTestId('title-screen')).toHaveCount(0);
  await expect(page.getByTestId('tutorial-cutscene')).toHaveCount(0);
  expect(Date.now() - tStart).toBeLessThan(5000);

  // Screenshot do mapa 3D refinado com paralaxe de ceu e nuvens
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/visual-parallax-3d.png' });

  // 3. Dispara derrota da Rainha e valida loop de reinicio instantaneo (<300ms)
  await page.evaluate(() => {
    const dbg = (window as unknown as {
      __abf: {
        debug: {
          sim: {
            state: { wave: number; queenHp: number; waveActive: boolean };
            spawnAt: (id: string, lane: number, d: number, boss?: boolean) => unknown;
            pathLength: (lane: number) => number;
          };
          stepTicks: (n: number) => void;
        };
      };
    }).__abf.debug;
    dbg.sim.state.wave = 5;
    dbg.sim.state.waveActive = true;
    dbg.sim.state.queenHp = 0.5;
    dbg.sim.spawnAt('termite_worker', 0, dbg.sim.pathLength(0) - 0.01, false);
    dbg.stepTicks(3);
  });

  await expect(page.getByTestId('quick-retry-bar')).toBeVisible();
  const retryMs = await page.evaluate(async () => {
    const t0 = performance.now();
    const btn = document.querySelector('[data-testid="quick-retry-bar"] .abf-btn-accent') as HTMLButtonElement | null;
    btn?.click();
    return performance.now() - t0;
  });
  expect(retryMs).toBeLessThan(300);
  await expect(page.getByTestId('quick-retry-bar')).toHaveCount(0);

  const waveAfterRetry = await page.evaluate(
    () => (window as unknown as { __abf: { debug: { sim: { state: { wave: number; farm: boolean } } } } }).__abf.debug.sim.state,
  );
  expect(waveAfterRetry.wave).toBe(5);
  expect(waveAfterRetry.farm).toBe(false);

  expect(errors).toEqual([]);
});
