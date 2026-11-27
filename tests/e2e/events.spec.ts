import { expect, test } from '@playwright/test';

const EVENTS = [
  { id: 'lunar', label: 'Ano Novo Lunar' },
  { id: 'easter', label: 'Páscoa do Jardim' },
  { id: 'junina', label: 'Festa Junina' },
  { id: 'summer', label: 'Festival de Verão' },
  { id: 'halloween', label: 'Halloween Assombrado' },
  { id: 'christmas', label: 'Natal Congelado' },
];

test('F15 — todos os 6 eventos sazonais via ?event= sem erros e com screenshots', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  for (const ev of EVENTS) {
    await page.goto(`/?reset=1&event=${ev.id}`);
    await page.waitForFunction(() => Boolean((window as unknown as { __abf?: { debug?: { sim?: unknown } } }).__abf?.debug?.sim));
    const btn = page.getByRole('button', { name: new RegExp(ev.label) });
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(page.getByText('Trilha (10 Marcos)')).toBeVisible();
    await page.screenshot({ path: `test-results/f15-event-${ev.id}.png` });
  }
  expect(errors).toEqual([]);
});
