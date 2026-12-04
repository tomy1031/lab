// sw.js — Service Worker for KHMER GT (PWA installable + offline play on PC, mobile & Meta Quest 3S)
// In published builds, tools/bundle.mjs injects the content-hash build id and precache asset list below.
// Also caches CDN runtime assets (Three.js ESM & fonts) after first open so the game launches offline.
const BUILD = '__BUILD__';
const PRECACHE = __PRECACHE__;
const CACHE = `khmergt-${BUILD}`;
const RUNTIME_CACHE = 'khmergt-cdn-v1';
const CACHEABLE_CDN_HOSTS = new Set([
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const list = Array.isArray(PRECACHE) ? PRECACHE : ['./', 'index.html', 'manifest.webmanifest'];
    await cache.addAll(list.map((u) => new Request(u, { cache: 'reload' })));
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('khmergt-') && k !== CACHE && k !== RUNTIME_CACHE) {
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
    return;
  }

  // Known CDN dependencies (Three.js, Google Fonts): Cache-first with background refresh
  if (CACHEABLE_CDN_HOSTS.has(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const hit = await cache.match(req);
      const netFetch = fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      return hit || (await netFetch) || Response.error();
    })());
  }
});
