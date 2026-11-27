import { expect, test } from '@playwright/test';

test('F21 — sessao QA completa acelerada (capa -> jogo -> Enxamear -> Pesquisa -> Guerra -> Loja -> Missoes) sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?title=1');
  await page.waitForSelector('canvas');

  // 1. Capa retro -> Novo Jogo (1 clique direto na acao)
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.getByRole('button', { name: /Novo Jogo/ }).click();
  await expect(page.getByTestId('title-screen')).toHaveCount(0);

  // 2. Posiciona formigas, avanca ondas aceleradamente ate Onda 70 e acumula recursos
  await page.evaluate(() => {
    type Addable = { add: (n: number) => Addable };
    const dbg = (window as unknown as {
      __abf: {
        debug: {
          sim: {
            state: { food: Addable; gems: number; maxWave: number; wave: number };
            placeAnt: (x: number, y: number, id: string) => void;
          };
          jumpToWave: (w: number) => void;
          stepTicks: (n: number) => void;
        };
      };
    }).__abf.debug;
    dbg.sim.state.food = dbg.sim.state.food.add(50000);
    dbg.sim.state.gems = 600;
    dbg.sim.placeAnt(4, 4, 'soldier');
    dbg.sim.placeAnt(6, 4, 'spitter');
    dbg.jumpToWave(70);
    dbg.stepTicks(30);
  });

  // 3. Enxamear (Prestigio) + comprar no de Pesquisa
  await page.getByRole('button', { name: 'Pesquisa' }).click();
  const rPanel = page.getByTestId('research-panel');
  await expect(rPanel).toBeVisible();
  await rPanel.getByRole('button', { name: /Ganho ao enxamear/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Enxamear/ }).click();
  await page.getByTestId('research-mil_dmg').click();
  await expect(page.getByTestId('research-mil_dmg')).toContainText('1/10');

  // 4. Guerra de Hordas -> treinar horda recomendada e vencer rival 1
  await page.evaluate(() => {
    type Addable = { add: (n: number) => Addable };
    const dbg = (window as unknown as {
      __abf: { debug: { sim: { state: { food: Addable; maxWave: number } }; stepTicks: (n: number) => void } };
    }).__abf.debug;
    dbg.sim.state.food = dbg.sim.state.food.add(50000);
    dbg.sim.state.maxWave = Math.max(dbg.sim.state.maxWave, 20);
    dbg.stepTicks(2);
  });
  await page.getByRole('navigation').getByRole('button', { name: 'Guerra' }).click();
  const wPanel = page.getByTestId('war-panel');
  await wPanel.getByRole('button', { name: 'Horda' }).click();
  await wPanel.getByRole('button', { name: /Horda Recomendada/ }).click();
  await wPanel.getByRole('button', { name: 'Rivais' }).click();
  await wPanel.getByRole('button', { name: 'Atacar' }).first().click();
  await page.evaluate(() => {
    (window as unknown as { __abf: { debug: { fastFinishWar: () => void } } }).__abf.debug.fastFinishWar();
  });
  await expect(page.getByRole('dialog')).toContainText('Vitória da Horda!');
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();

  // 5. Loja -> comprar item
  await page.getByRole('button', { name: 'Loja' }).click();
  await expect(page.getByTestId('shop-panel').getByText('Loja Rotativa')).toBeVisible();
  const buyBtns = page.getByRole('button', { name: /💎/ });
  if ((await buyBtns.count()) > 0) await buyBtns.first().click();

  // 6. Missoes e Estatisticas
  await page.getByRole('button', { name: 'Missões' }).click();
  await expect(page.getByText(/Login Diário/)).toBeVisible();

  expect(errors).toEqual([]);
});
