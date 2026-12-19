const RELOAD_FLAG = 'stemdeck-coi-reload';

// Registers the app service worker (built by sw-plugin.ts) in production only.
// The worker adds COOP/COEP headers, which only take effect on a page it controls. On the
// first visit that means one reload; the session flag stops a loop in browsers that ignore
// COEP "credentialless" (they keep working, single-threaded).
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => {
        if (window.crossOriginIsolated) return;
        const reload = () => {
          if (window.crossOriginIsolated || sessionStorage.getItem(RELOAD_FLAG)) return;
          sessionStorage.setItem(RELOAD_FLAG, '1');
          location.reload();
        };
        if (navigator.serviceWorker.controller) reload();
        else navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
      })
      .catch(() => {});
  });
}
