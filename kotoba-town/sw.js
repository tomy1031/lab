// sw.js — offline cache for ことばタウン. This file in the repository is a template: tools/bundle.mjs fills in the
// build id and the precache list when publishing, and the page registers it only in such a build.
//
// - install : the app shell (page, ES modules incl. the vendored three.js and controller models, scene data,
//             icons) is cached atomically; the ~1,550 recorded voice lines (audio/voice/**/*.mp3) are cached one
//             by one, and a line that fails to download does not fail the install (it is cached when first played).
// - activate: older kotoba-town-* caches are deleted.
// - fetch   : the page itself is network-first (a new build shows up at once, the cache answers offline, and
//             at once when the device reports no network);
//             everything else of this origin is cache-first, with a runtime copy of what was fetched.
//             Cross-origin and non-GET requests are never touched — Gemini Live (a WebSocket to Google) goes
//             straight to the network as before.
const BUILD = '__BUILD__';
const PRECACHE = __PRECACHE__;
const CACHE = `kotoba-town-${BUILD}`;
const DEV = BUILD.startsWith('__'); // placeholders not filled: running from source

const isVoice = (u) => u.startsWith('audio/voice/') && u.endsWith('.mp3');

self.addEventListener('install', (e) => {
  if (DEV) { e.waitUntil(self.skipWaiting()); return; }
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE.filter((u) => !isVoice(u)).map((u) => new Request(u, { cache: 'reload' })));
    const voices = PRECACHE.filter(isVoice);
    let next = 0;
    const worker = async () => {
      while (next < voices.length) {
        const u = voices[next++];
        try {
          const res = await fetch(new Request(u, { cache: 'reload' }));
          if (res.ok) await cache.put(u, res);
        } catch (err) { /* fetched (and cached) when the line is first played */ }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (DEV) { // a build-less worker must not linger: drop the caches and unregister
      for (const k of await caches.keys()) if (k.startsWith('kotoba-town-')) await caches.delete(k);
      await self.registration.unregister();
      return;
    }
    for (const k of await caches.keys()) if (k.startsWith('kotoba-town-') && k !== CACHE) await caches.delete(k);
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
      const cached = () => cache.match(req, { ignoreSearch: true }).then((r) => r || cache.match('./'));
      if (self.navigator.onLine === false) { const r = await cached(); if (r) return r; } // surely offline: no doomed request
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (err) {
        return (await cached()) || Response.error();
      }
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.status === 200 && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
    return res;
  })());
});
