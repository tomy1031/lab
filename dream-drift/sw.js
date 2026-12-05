// sw.js — offline cache for DREAM DRIFT. This file in the repository is a template: tools/bundle.mjs fills in the
// build id and the precache list when publishing, and the page registers it only in such a build.
//
// - install : the app shell (page, ES modules incl. the vendored three.js, images, fonts) is cached atomically; the
//             large optional assets (MediaPipe wasm + hand model for the gesture mode, VR controller models) are
//             cached one by one, and one that fails to download does not fail the install.
// - activate: older dreamdrift-* caches are deleted.
// - fetch   : the page itself is network-first (a new build shows up at once, the cache answers offline);
//             everything else same-origin is cache-first, with a runtime copy of what was fetched.
const BUILD = '__BUILD__';
const PRECACHE = __PRECACHE__;
const CACHE = `dreamdrift-${BUILD}`;
const DEV = BUILD.startsWith('__'); // placeholders not filled: running from source

const isOptional = (u) => u.startsWith('js/vendor/mediapipe/') || u.startsWith('js/vendor/webxr-input-profiles/');

self.addEventListener('install', (e) => {
  if (DEV) { e.waitUntil(self.skipWaiting()); return; }
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE.filter((u) => !isOptional(u)).map((u) => new Request(u, { cache: 'reload' })));
    for (const u of PRECACHE.filter(isOptional)) {
      try {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (res.ok) await cache.put(u, res);
      } catch (err) { /* fetched (and cached) the first time it is needed */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (DEV) { // a build-less worker must not linger: drop the caches and unregister
      for (const k of await caches.keys()) if (k.startsWith('dreamdrift-')) await caches.delete(k);
      await self.registration.unregister();
      return;
    }
    for (const k of await caches.keys()) if (k.startsWith('dreamdrift-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (DEV) return;
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (err) {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./')) || Response.error();
      }
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.status === 200 && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
    return res;
  })());
});
