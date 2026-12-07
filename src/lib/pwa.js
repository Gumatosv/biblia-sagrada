import { useSyncExternalStore } from 'react';

const listeners = new Set();
let started = false;
let deferredPrompt = null;
let waitingWorker = null;
let reloadAfterUpdate = false;
let activeRegistration = null;
let checkWaitingWorker = () => {};
let lastCheck = 0;
let state = {
  online: navigator.onLine,
  ready: false,
  updateReady: false,
  canInstall: false,
  installed: Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone),
  error: false,
  checkingUpdate: false,
  updateError: false,
  checkedUpdate: false,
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
export async function checkPwaUpdate() {
  if (!activeRegistration || state.checkingUpdate) return;
  lastCheck = Date.now();
  update({ checkingUpdate: true, updateError: false, checkedUpdate: false });
  try {
    await activeRegistration.update();
    checkWaitingWorker();
    update({ checkingUpdate: Boolean(activeRegistration.installing), checkedUpdate: true });
  } catch { update({ checkingUpdate: false, updateError: true }); }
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
    activeRegistration = registration;
    function checkWaiting() {
      if (registration.waiting && navigator.serviceWorker.controller) {
        waitingWorker = registration.waiting; update({ updateReady: true });
      }
    }
    checkWaitingWorker = checkWaiting;
    checkWaiting();
    function watchInstalling() {
      const worker = registration.installing;
      if (worker) update({ checkingUpdate: true });
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed') { checkWaiting(); update({ checkingUpdate: false, checkedUpdate: true }); }
        if (worker.state === 'redundant') update({ checkingUpdate: false, ...(!registration.active ? { error: true } : {}) });
      });
    }
    registration.addEventListener('updatefound', watchInstalling);
    watchInstalling();
    navigator.serviceWorker.ready.then(() => update({ ready: true, error: false }));
    const resume = () => {
      if (navigator.onLine && window.document.visibilityState !== 'hidden' && Date.now() - lastCheck > 60000) checkPwaUpdate();
    };
    window.addEventListener('online', resume);
    window.addEventListener('focus', resume);
    window.document.addEventListener('visibilitychange', resume);
    checkPwaUpdate();
  }).catch(() => update({ error: true }));
}
