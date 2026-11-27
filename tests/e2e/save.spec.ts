import { test, expect } from '@playwright/test';

test('save persiste apos reload da pagina', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?demo=0');
  await page.waitForSelector('canvas');

  // posiciona uma formiga, compra operaria e força save
  await page.evaluate(() => {
    const dbg = (window as unknown as {
      __abf: {
        debug: {
          saveNow: () => void;
          sim: {
            placeAnt: (x: number, y: number, id: string) => unknown;
            buyChamber: (id: string, n: number) => number;
            state: { food: { add: (n: number) => unknown }; wave: number };
          };
        };
      };
    }).__abf.debug;
    const st = dbg.sim.state as unknown as { food: { add: (n: number) => typeof st.food }; wave: number };
    st.food = st.food.add(1000);
    st.wave = 7;
    dbg.sim.placeAnt(4, 4, 'soldier');
    dbg.sim.buyChamber('workers', 2);
    dbg.saveNow();
  });

  await page.reload();
  await page.waitForSelector('canvas');
  await page.waitForTimeout(400);

  const after = await page.evaluate(() => {
    const sim = (window as unknown as {
      __abf: { debug: { sim: { state: { wave: number; ants: { def: string }[]; chambers: { workers: number } } } } };
    }).__abf.debug.sim;
    return { wave: sim.state.wave, ants: sim.state.ants.length, workers: sim.state.chambers.workers };
  });

  expect(errors).toEqual([]);
  expect(after.wave).toBeGreaterThanOrEqual(7);
  expect(after.ants).toBe(1);
  expect(after.workers).toBe(2);
});
