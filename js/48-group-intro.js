(() => {
  'use strict';
  const KEY = 'phone_boot_anim_v1';
  const intro = document.getElementById('xwIntro');
  const skipButton = intro.querySelector('button');
  const shell = document.getElementById('sys-shell');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let session;

  function load() {
    try { return { enabled: JSON.parse(localStorage.getItem(KEY))?.enabled !== false }; }
    catch { return { enabled: true }; }
  }

  function save(patch) {
    const value = { ...load(), ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(value)); } catch {}
    return value;
  }

  function finish(reason) {
    if (!session) return;
    const { timer, options, previousFocus, inertLayers } = session;
    session = null;
    clearTimeout(timer);
    intro.hidden = true;
    inertLayers.forEach(layer => { layer.inert = false; });
    shell.classList.remove('xwl-intro-playing');
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    options.onEvent?.('exit', { reason });
    options.onDone?.(reason);
    document.dispatchEvent(new CustomEvent('xwintro:exit', { detail: { reason } }));
  }

  function play(options = {}) {
    finish('skip');
    if (preference.matches || document.documentElement.classList.contains('sys-reduce-motion') ||
        localStorageSafe('phone_motion_reduce_v1') === '1') {
      options.onDone?.('reduced');
      return;
    }
    const inertLayers = [...shell.children].filter(layer => layer !== intro && !layer.inert);
    const previousFocus = document.activeElement;
    intro.hidden = false;
    inertLayers.forEach(layer => { layer.inert = true; });
    shell.classList.add('xwl-intro-playing');
    session = { options, previousFocus, inertLayers, timer: setTimeout(() => finish('done'), 1850) };
    skipButton.focus({ preventScroll: true });
  }

  function localStorageSafe(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  const skip = () => finish('skip');
  const boot = () => { if (load().enabled) play(); };
  const enterLockscreen = () => document.getElementById('sys-lockscreen-layer').classList.add('sys-active');
  intro.addEventListener('click', skip);
  intro.addEventListener('keydown', event => { if (event.key === 'Escape') skip(); });
  preference.addEventListener?.('change', event => { if (event.matches) finish('reduced'); });
  window.XWIntro = { play, skip };
  window.GroupIntro = { KEY, load, save, play, skip, boot, enterLockscreen };
  boot();
})();
