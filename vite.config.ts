/// <reference types="vitest/config" />
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';

/** Gera dist/sw.js com precache completo de todos os arquivos gerados no build (PWA 100% offline). */
function offlinePwaPlugin(): Plugin {
  return {
    name: 'abf-offline-sw',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve('dist');
      if (!fs.existsSync(dist)) return;
      const urls = new Set<string>(['/', '/index.html', '/manifest.webmanifest']);
      const walk = (dir: string, rel = '') => {
        for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, f.name);
          const r = rel ? `${rel}/${f.name}` : f.name;
          if (f.isDirectory()) walk(p, r);
          else if (r !== 'sw.js' && r !== '_headers' && !r.startsWith('assets/audio/music/')) urls.add(`/${r}`);
        }
      };
      walk(dist);
      const cacheName = `abf-cache-${Date.now().toString(36)}`;
      const sw = `const CACHE = ${JSON.stringify(cacheName)};
const ASSETS = ${JSON.stringify([...urls])};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  const key = url.pathname === '/' ? '/index.html' : url.pathname;
  e.respondWith(
    caches.match(key).then((hit) => {
      if (hit) return hit;
      return fetch(e.request)
        .then((res) => {
          if (res && res.ok && url.pathname.startsWith('/assets/')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/index.html'));
    }),
  );
});
`;
      fs.writeFileSync(path.join(dist, 'sw.js'), sw, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [preact(), offlinePwaPlugin()],
  build: {
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: { provider: 'v8', include: ['src/core/**'] },
  },
});
