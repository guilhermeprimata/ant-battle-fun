import { test, expect } from '@playwright/test';

test('F10: vencer rival 1 na Guerra de Hordas via debug', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?reset=1&demo=0');
  await page.waitForSelector('canvas');

  // desbloqueia rival 1 (onda 15) e da comida para treinar horda
  await page.evaluate(() => {
    const dbg = (window as unknown as {
      __abf: { debug: { jumpToWave: (w: number) => void; sim: { state: { food: { add: (n: number) => unknown } } } } };
    }).__abf.debug;
    dbg.jumpToWave(15);
    const st = dbg.sim.state as unknown as { food: { add: (n: number) => typeof st.food } };
    st.food = st.food.add(50000);
  });

  await page.getByRole('button', { name: 'Guerra' }).click();
  const panel = page.getByTestId('war-panel');
  await expect(panel).toBeVisible();

  // treina horda recomendada
  await panel.getByRole('button', { name: 'Horda' }).click();
  await panel.getByRole('button', { name: /Horda Recomendada/ }).click();

  // volta para Rivais e ataca o rival 1
  await panel.getByRole('button', { name: 'Rivais' }).click();
  await panel.getByRole('button', { name: 'Atacar' }).first().click();

  await expect(page.getByTestId('war-battle-panel')).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/war_battle.png' });

  // acelera fim da batalha via debug
  await page.evaluate(() => {
    (window as unknown as { __abf: { debug: { fastFinishWar: () => void } } }).__abf.debug.fastFinishWar();
  });

  await expect(page.getByRole('dialog')).toContainText('Vitória da Horda!');
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  expect(errors).toEqual([]);
});
