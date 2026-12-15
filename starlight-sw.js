/* Bump when the static phone shell changes. Installation keeps the previous cache until all core URLs are ready. */
const PREFIX = 'xwl-static:' + self.registration.scope + ':';
const CACHE = PREFIX + 'starlight-1';
const base = new URL(self.registration.scope);
const index = new URL('index.html', base);
const lazy = [
  'js/94-starlight-stage.js?v=1', 'js/95-starlight-pet-model.js?v=1', 'js/96-starlight-island-model.js?v=1',
  'js/99-starlight-story-data.js?v=1', 'assets/wallpapers/starlight-coast.webp', 'assets/wallpapers/starlight-observatory.webp',
  'assets/wallpapers/fish-static.png', 'assets/pets/jinzi.png', 'assets/pets/wumi.png',
  'assets/pets/jiejieli-pixel.png', 'assets/pets/wumi-pixel.png', 'assets/fonts/cormorant-garamond-400.woff2',
  'assets/fonts/cormorant-garamond-600-italic.woff2', 'assets/fonts/noto-serif-sc-300.woff2', 'assets/fonts/pinyon-script-400.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch(index, { cache: 'reload' });
    if (!response.ok) throw new Error('Phone shell unavailable');
    const source = await response.clone().text();
    const urls = [...source.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="((?:css|js|vendor)\/[^"]+)"/gi)]
      .map(match => new URL(match[1], base));
    await cache.addAll([...urls, ...lazy.map(path => new URL(path, base))].map(url => new Request(url, { cache: 'reload' })));
    await cache.put(index, response);
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const relative = url.pathname.slice(base.pathname.length);
  if (event.request.mode === 'navigate' && (relative === '' || relative === 'index.html')) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      // Keep the document and script versions consistent during a deploy.
      return (await cache.match(index)) || fetch(event.request);
    }));
    return;
  }
  if (!/^(assets|css|js|vendor|wallpapers)\//.test(relative)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const stored = await cache.match(event.request);
    if (stored) return stored;
    const response = await fetch(event.request);
    if (response.ok) {
      try { await cache.put(event.request, response.clone()); } catch {}
    }
    return response;
  }));
});
