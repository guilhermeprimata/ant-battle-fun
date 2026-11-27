import { signal } from '@preact/signals';

export const swUpdateReady = signal(false);

let waitingWorker: ServiceWorker | null = null;

export function registerPwa(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;
  // evita registrar SW na raiz quando hospedado sob subcaminho de portal (/games/...)
  if (window.location.pathname.startsWith('/games/')) return;
  const regNow = () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting) {
          waitingWorker = reg.waiting;
          swUpdateReady.value = true;
        }
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              waitingWorker = nw;
              swUpdateReady.value = true;
            }
          });
        });
      })
      .catch(() => {});
  };
  if (document.readyState === 'complete') regNow();
  else window.addEventListener('load', regNow, { once: true });
}

export function applySwUpdate(): void {
  if (waitingWorker) {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }
  window.location.reload();
}
