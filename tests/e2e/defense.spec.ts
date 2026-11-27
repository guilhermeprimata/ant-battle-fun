import { test, expect } from '@playwright/test';

test('mapa isometrico renderiza com demo e sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await page.waitForSelector('canvas');
  await page.waitForTimeout(9000);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/defense.png' });
  expect(errors).toEqual([]);
  const kills = await page.evaluate(() => (window as unknown as { __abf: { debug: { sim: { state: { kills: number; enemies: unknown[] } } } } }).__abf.debug.sim.state);
  expect(kills.kills + kills.enemies.length).toBeGreaterThan(0);
});

test('combate F04: joga 60s em modo acelerado e abre seletor de tile', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?demo=0');
  await page.waitForSelector('canvas');

  // abre o seletor em tile construivel e posiciona uma formiga pela UI
  await page.evaluate(() => {
    const dbg = (window as unknown as { __abf: { debug: { selectTile: (t: { x: number; y: number }) => void } } }).__abf.debug;
    dbg.selectTile({ x: 4, y: 4 });
  });
  const panel = page.getByTestId('tile-panel');
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: /Soldada/ }).click();
  // concede comida e evolui a Soldada via UI
  await page.evaluate(() => {
    const dbg = (window as unknown as {
      __abf: { debug: { selectTile: (t: { x: number; y: number }) => void; sim: { state: { food: { add: (n: number) => unknown } } } } };
    }).__abf.debug;
    const st = dbg.sim.state as unknown as { food: { add: (n: number) => typeof st.food } };
    st.food = st.food.add(500);
    dbg.selectTile({ x: 4, y: 4 });
  });
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: /\+1/ }).click();
  await expect(panel).toContainText('Nível 2');

  // simula 60s de jogo acelerado (1200 ticks) colocando reforcos e tentando chuva de acido
  const stats = await page.evaluate(() => {
    const dbg = (window as unknown as {
      __abf: {
        debug: {
          stepTicks: (n: number) => void;
          sim: {
            placeAnt: (x: number, y: number, id: string) => unknown;
            upgradeAnt: (id: number, n: number) => number;
            castAcidRain: () => boolean;
            state: { wave: number; maxWave: number; kills: number; ants: { id: number }[]; energy: number };
          };
        };
      };
    }).__abf.debug;
    const sim = dbg.sim;
    for (let s = 0; s < 60; s++) {
      if (s === 0) {
        const st = sim.state as unknown as { food: { add: (n: number) => typeof st.food }; larvae: number; larvaeMax: number };
        st.food = st.food.add(5000);
        st.larvae = 20;
        st.larvaeMax = 20;
      }
      dbg.stepTicks(20);
      if (s === 2) sim.placeAnt(5, 4, 'spitter');
      if (s === 5) sim.placeAnt(5, 6, 'cutter');
      if (s === 10) sim.placeAnt(6, 4, 'bomber');
      if (s === 15) sim.placeAnt(4, 6, 'healer');
      if (s % 5 === 0 && sim.state.ants[0]) sim.upgradeAnt(sim.state.ants[0].id, 1);
      sim.castAcidRain();
    }
    return { wave: sim.state.wave, maxWave: sim.state.maxWave, kills: sim.state.kills, ants: sim.state.ants.length };
  });

  await page.waitForTimeout(300);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/combat_f04.png' });
  expect(errors).toEqual([]);
  expect(stats.ants).toBeGreaterThanOrEqual(4);
  expect(stats.kills).toBeGreaterThan(10);
  expect(stats.maxWave).toBeGreaterThanOrEqual(3);

  // troca para a aba Colonia e compra uma operaria
  await page.getByRole('button', { name: 'Colônia' }).click();
  const col = page.getByTestId('colony-panel');
  await expect(col).toBeVisible();
  await col.getByRole('button').filter({ hasText: '25' }).first().click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/colony.png' });

  // abre configuracoes e volta para defesa
  await page.getByRole('button', { name: 'Configurações' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: '✕' }).click();

  // viewport mobile (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Defesa' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/mobile.png' });
  expect(errors).toEqual([]);
});

test('stress: 300 inimigos, registra FPS', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?stress=1');
  await page.waitForSelector('canvas');
  await page.waitForTimeout(8000);
  const r = await page.evaluate(() => {
    const d = (window as unknown as { __abf: { debug: { avgFps: number; stressCount: () => number } } }).__abf.debug;
    return { fps: d.avgFps, n: d.stressCount() };
  });
  console.log(`STRESS fps=${r.fps.toFixed(1)} inimigos=${r.n}`);
  await page.screenshot({ path: 'tests/e2e/__screenshots__/stress.png' });
  expect(r.n).toBeGreaterThanOrEqual(300);
  // headless usa GL por software; o alvo real (>=55) e verificado em hardware. Aqui so evitamos travamento.
  expect(r.fps).toBeGreaterThan(10);
});
