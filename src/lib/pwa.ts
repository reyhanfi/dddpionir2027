interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const CHANGE = 'ddd:pwa-state';
let installPrompt: InstallPrompt | null = null;
let pendingUpdate: ServiceWorkerRegistration | null = null;
let installed = false;
let applyingUpdate = false;
let registered = false;

export const getPwaState = () => ({ installed, canPrompt: Boolean(installPrompt), hasUpdate: Boolean(pendingUpdate?.waiting) });
const notify = () => window.dispatchEvent(new Event(CHANGE));
export function subscribePwa(callback: () => void) {
  window.addEventListener(CHANGE, callback);
  return () => window.removeEventListener(CHANGE, callback);
}
export async function installPwa(): Promise<'accepted' | 'dismissed' | 'manual'> {
  if (!installPrompt) return 'manual';
  const prompt = installPrompt;
  installPrompt = null;
  notify();
  try {
    await prompt.prompt();
    return (await prompt.userChoice).outcome;
  } catch { return 'manual'; }
}
export function applyPwaUpdate() {
  if (!pendingUpdate?.waiting) return;
  applyingUpdate = true;
  pendingUpdate.waiting.postMessage({ type: 'SKIP_WAITING' });
}
export function registerPwa() {
  if (registered) return;
  registered = true;
  const displayMode = window.matchMedia('(display-mode: standalone)');
  installed = displayMode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installPrompt = event as InstallPrompt; notify();
  });
  window.addEventListener('appinstalled', () => { installed = true; installPrompt = null; notify(); });
  displayMode.addEventListener('change', () => { installed = displayMode.matches; notify(); });
  // Development keeps Vite/HMR and camera testing free from service-worker caches.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applyingUpdate) { applyingUpdate = false; window.location.reload(); }
  });
  const start = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
      const checkUpdate = () => {
        if (registration.waiting && navigator.serviceWorker.controller) { pendingUpdate = registration; notify(); }
      };
      checkUpdate();
      registration.addEventListener('updatefound', () => {
        registration.installing?.addEventListener('statechange', checkUpdate);
      });
      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - lastCheck > 3600000) {
          lastCheck = Date.now(); void registration.update().catch(() => {});
        }
      });
    } catch { /* Installation guidance remains available if offline/blocked. */ }
  };
  if (document.readyState === 'complete') void start();
  else window.addEventListener('load', () => void start(), { once: true });
}
