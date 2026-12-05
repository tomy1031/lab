// sw.js — Service Worker for KHMER GT (PWA installable + offline play on PC, mobile & Meta Quest 3S)
// In published builds, tools/bundle.mjs injects the content-hash build id and precache asset list below.
// Everything the game needs is served from its own origin (three.js, MediaPipe hand tracking + model, Orbitron font are
// vendored under js/vendor and css/fonts), so after one online visit the game starts and plays with no network.
// - install : the app shell is cached atomically; the large files (MediaPipe wasm, hand model) are cached one by one,
//             so one that fails to download does not fail the install (it is cached when first used instead).
const BUILD = '__BUILD__';
const PRECACHE = __PRECACHE__;
const CACHE = `khmergt-${BUILD}`;
const isLarge = (u) => /\.(wasm|task)$/.test(u);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const list = Array.isArray(PRECACHE) ? PRECACHE : ['./', 'index.html', 'manifest.webmanifest'];
    await cache.addAll(list.filter((u) => !isLarge(u)).map((u) => new Request(u, { cache: 'reload' })));
    for (const u of list.filter(isLarge)) {
      try {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (res.ok) await cache.put(u, res);
      } catch { /* fetched (and cached) on first use instead */ }
    }
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('khmergt-') && k !== CACHE) { // incl. the old khmergt-cdn-v1 runtime cache
        await caches.delete(k);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Same-origin game assets: Cache-first for instant startup & full offline support
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = req.mode === 'navigate'
        ? (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./'))
        : await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        return (req.mode === 'navigate' && (await cache.match('./'))) || Response.error();
      }
    })());
  }
});
