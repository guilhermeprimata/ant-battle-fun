import { expect, test } from '@playwright/test';

test('F20 — PWA manifest, icones procedurais, service worker e funcionamento offline', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?reset=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __abf?: { debug?: { sim?: unknown } } }).__abf?.debug?.sim));

  // valida manifest e icones
  const manifestRes = await page.request.get('/manifest.webmanifest');
  expect(manifestRes.ok()).toBe(true);
  const manifest = (await manifestRes.json()) as { name: string; icons: { src: string }[] };
  expect(manifest.name).toBe('Ant Battle & Fun');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  for (const ic of manifest.icons) {
    const r = await page.request.get(ic.src);
    expect(r.ok(), `Icon ${ic.src}`).toBe(true);
  }

  // valida sw.js gerado pelo build
  const swRes = await page.request.get('/sw.js');
  expect(swRes.ok()).toBe(true);
  const swText = await swRes.text();
  expect(swText).toContain('abf-cache-');

  // aguarda SW ativo, precache populado e pagina controlada antes de testar modo offline
  const swInfo = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false, keys: 0, ctrl: false };
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
        setTimeout(resolve, 2500);
      });
    }
    const keys = await caches.keys();
    let cachedCount = 0;
    if (keys.length > 0) {
      const c = await caches.open(keys[0]!);
      cachedCount = (await c.keys()).length;
    }
    return { ok: Boolean(reg.active), keys: cachedCount, ctrl: Boolean(navigator.serviceWorker.controller) };
  });
  expect(swInfo.ok).toBe(true);
  expect(swInfo.keys).toBeGreaterThanOrEqual(5);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas', { timeout: 15_000 });
  await context.setOffline(false);

  expect(errors).toEqual([]);
});
