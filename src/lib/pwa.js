import { useSyncExternalStore } from 'react';

const listeners = new Set();
let started = false;
let deferredPrompt = null;
let waitingWorker = null;
let reloadAfterUpdate = false;
let state = {
  online: navigator.onLine,
  ready: false,
  updateReady: false,
  canInstall: false,
  installed: Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone),
  error: false,
};
function update(next) { state = { ...state, ...next }; listeners.forEach(listener => listener()); }
function subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
export function usePwa() { return useSyncExternalStore(subscribe, () => state); }

export async function installPwa() {
  if (!deferredPrompt) return;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  update({ canInstall: false });
  await prompt.prompt();
  await prompt.userChoice;
}
export function applyPwaUpdate() {
  if (!waitingWorker) return;
  reloadAfterUpdate = true;
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
}
export function initializePwa() {
  if (started) return;
  started = true;
  window.addEventListener('online', () => update({ online: true }));
  window.addEventListener('offline', () => update({ online: false }));
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); deferredPrompt = event; update({ canInstall: true });
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null; update({ canInstall: false, installed: true });
  });
  const displayMode = window.matchMedia?.('(display-mode: standalone)');
  displayMode?.addEventListener?.('change', event => update({ installed: event.matches }));
  // Keep normal development free of cached bundles and stale API responses.
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    update({ ready: true });
    if (reloadAfterUpdate) window.location.reload();
  });
  navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' }).then(registration => {
    function checkWaiting() {
      if (registration.waiting && navigator.serviceWorker.controller) {
        waitingWorker = registration.waiting; update({ updateReady: true });
      }
    }
    checkWaiting();
    function watchInstalling() {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed') checkWaiting();
        if (worker.state === 'redundant' && !registration.active) update({ error: true });
      });
    }
    registration.addEventListener('updatefound', watchInstalling);
    watchInstalling();
    navigator.serviceWorker.ready.then(() => update({ ready: true, error: false }));
    window.addEventListener('online', () => registration.update().catch(() => {}));
  }).catch(() => update({ error: true }));
}
