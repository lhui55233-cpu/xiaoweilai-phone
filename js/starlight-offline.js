(() => {
  'use strict';
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  // Let the phone and existing apps finish their first paint before filling the offline cache.
  window.addEventListener('load', () => {
    const register = () => navigator.serviceWorker.register('starlight-sw.js').catch(() => {});
    if ('requestIdleCallback' in window) requestIdleCallback(register, { timeout: 2500 });
    else setTimeout(register, 400);
  });
})();
