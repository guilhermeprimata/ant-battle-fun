import { expect, test } from '@playwright/test';

test('F17 — completa tutorial do zero ate onda 10 e retoma passo correto apos reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?reset=1&demo=0&tutorial=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __abf?: { debug?: { sim?: unknown } } }).__abf?.debug?.sim));

  // cutscene de 3 quadros
  await expect(page.getByTestId('tutorial-cutscene')).toBeVisible();
  await page.screenshot({ path: 'test-results/f17-cutscene.png' });
  await page.getByRole('button', { name: 'Próximo' }).click();
  await page.getByRole('button', { name: 'Próximo' }).click();
  await page.getByRole('button', { name: 'Defender o Formigueiro!' }).click();

  await expect(page.getByTestId('tutorial-banner')).toHaveAttribute('data-step', 'place_soldier');

  // posiciona Soldada e salva
  await page.evaluate(() => {
    const dbg = (window as unknown as { __abf: { debug: { sim: { placeAnt: (x: number, y: number, id: string) => void }; saveNow: () => void; stepTicks: (n: number) => void } } }).__abf.debug;
    dbg.sim.placeAnt(4, 4, 'soldier');
    dbg.stepTicks(1);
    dbg.saveNow();
  });
  await expect(page.getByTestId('tutorial-banner')).toHaveAttribute('data-step', 'clear_wave_1');

  // recarrega no meio do tutorial e verifica que retoma em clear_wave_1 (sem cutscene!)
  await page.goto('/?demo=0');
  await page.waitForFunction(() => Boolean((window as unknown as { __abf?: { debug?: { sim?: unknown } } }).__abf?.debug?.sim));
  await expect(page.getByTestId('tutorial-banner')).toHaveAttribute('data-step', 'clear_wave_1');

  // conclui demais passos aceleradamente ate chefe da onda 10 + Chuva de Acido
  await page.evaluate(() => {
    type Addable = { add: (n: number) => Addable };
    const dbg = (window as unknown as {
      __abf: {
        debug: {
          sim: {
            state: { food: Addable; maxWave: number; wave: number; energy: number; stats: { crumbsCollected: number } };
            placeAnt: (x: number, y: number, id: string) => { id: number } | null;
            upgradeAnt: (id: number, n: number) => void;
            buyChamber: (id: string, n: number) => void;
            castAcidRain: () => boolean;
          };
          stepTicks: (n: number) => void;
        };
      };
    }).__abf.debug;
    dbg.sim.state.food = dbg.sim.state.food.add(5000);
    dbg.sim.state.maxWave = 10;
    dbg.sim.state.wave = 10;
    dbg.sim.state.stats.crumbsCollected = 1;
    const sp = dbg.sim.placeAnt(6, 4, 'spitter');
    if (sp) dbg.sim.upgradeAnt(sp.id, 1);
    dbg.sim.buyChamber('workers', 1);
    dbg.sim.state.energy = 100;
    dbg.sim.castAcidRain();
    dbg.stepTicks(1);
  });

  await expect(page.getByTestId('tutorial-banner')).toHaveCount(0);
  expect(errors).toEqual([]);
});
