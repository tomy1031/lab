// てのひら王国 — service worker: the whole game works offline after one online visit (airplane mode).
//
// HOW UPDATES REACH PLAYERS
//  * Every file in FILES is precached on install, one by one, into the cache `tenohira-kingdom-<VERSION>`.
//  * Requests are answered from the cache at once (stale-while-revalidate). Each time the page is opened
//    online, the worker re-checks every precached file in the background with a conditional request
//    (ETag / Last-Modified, so unchanged files cost a 304) and swaps the changed files in TOGETHER, only if
//    every check succeeded. The new files are used from the next visit. A half-finished check changes
//    nothing, so the cache never holds a mix of two releases because of a dropped connection.
//  * BUMP `VERSION` ON EVERY RELEASE. A new VERSION downloads a complete fresh set into a new cache and
//    deletes the old cache only once that set is complete: the cleanest switch.
//  * IF YOU FORGET TO BUMP IT: nothing breaks. Players still get the new files, one visit late (the visit
//    after their next online visit), through the background check above. The remaining risk is a deploy
//    that lands in the middle of one player's background check, which can pair an old file with a new one
//    until their following online visit. Bumping VERSION avoids that.
//  * WHEN YOU ADD, RENAME OR REMOVE A RUNTIME FILE (a model, a module, an icon): update FILES below. A file
//    that is not in FILES is not guaranteed to be available offline, and a file in FILES that does not
//    exist keeps the status at 'error' (never 'ready') and blocks the background update of the others.
//
// The page talks to this worker through js/offline.js (message 'tk-status' in, 'tk-offline' out).

const VERSION = '2026-12-28.1';

const PREFIX = 'tenohira-kingdom-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const INDEX = new URL('index.html', SCOPE).href;

// Everything the game loads at run time, relative to the project folder. The folder URL itself (`./`,
// with or without a query string) is answered with index.html, so it needs no entry of its own.
const FILES = [
  'index.html',
  'manifest.webmanifest',
  'img/icon-192.png',
  'img/icon-512.png',
  'img/icon-maskable-512.png',
  'img/apple-touch-icon.png',
  'js/main.js',
  'js/fate.js',
  'js/land.js',
  'js/actors.js',
  'js/audio.js',
  'js/offline.js',
  'js/vendor/three/build/three.module.js',
  'js/vendor/three/build/three.core.js',
  'js/vendor/three/examples/jsm/loaders/GLTFLoader.js',
  'js/vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
  'js/vendor/three/examples/jsm/utils/SkeletonUtils.js',
  'models/CREDITS.md',
  'models/chapel.glb',
  'models/char_boy.glb',
  'models/char_guard.glb',
  'models/char_herbalist.glb',
  'models/char_knight.glb',
  'models/char_merchant.glb',
  'models/char_smith.glb',
  'models/char_townswoman.glb',
  'models/cottage.glb',
  'models/fox.glb',
  'models/market_stall.glb',
  'models/pine.glb',
  'models/rock_a.glb',
  'models/sheep.glb',
  'models/smithy.glb',
  'models/tavern.glb',
  'models/thatched_cottage.glb',
  'models/watchtower.glb',
  'models/well.glb',
  'models/windmill.glb',
];
const URLS = FILES.map((f) => new URL(f, SCOPE).href);
const PRECACHED = new Set(URLS);
const PARALLEL = 4;

// Only complete, same-origin, 200 responses are stored: no errors, no partial (206), no opaque ones.
const cacheable = (res) => !!res && res.status === 200 && res.type === 'basic' && !res.redirected;

// Cache key of a request: no query string, no fragment; the folder URL is index.html.
function keyFor(url) {
  const u = new URL(url);
  u.search = '';
  u.hash = '';
  return u.href === SCOPE ? INDEX : u.href;
}

// What is really in the cache, compared with FILES.
async function status() {
  const cache = await caches.open(CACHE);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const missing = FILES.filter((f, i) => !have.has(URLS[i]));
  return { done: FILES.length - missing.length, total: FILES.length, missing };
}

let silent = false; // an update installing behind a working version does not report its progress
async function broadcast(msg) {
  if (silent) return;
  try {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) if (c.url.startsWith(SCOPE)) c.postMessage({ type: 'tk-offline', version: VERSION, ...msg });
  } catch (_) { /* nobody to tell */ }
}
const report = (st) => broadcast({ state: st.missing.length ? 'error' : 'ready', done: st.done, total: st.total, missing: st.missing });

async function pool(items, job) {
  const queue = items.slice();
  const worker = async () => { while (queue.length) await job(queue.shift()); };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, worker));
}

// Download the files of FILES that are not in the cache yet. Each file is stored as soon as it arrives, so
// an interrupted download continues where it stopped. Resolves with the status afterwards; never rejects.
let filling = null;
function fill() {
  if (!filling) filling = doFill().finally(() => { filling = null; });
  return filling;
}
async function doFill() {
  let st = await status();
  if (!st.missing.length) return st;
  const cache = await caches.open(CACHE);
  let done = st.done;
  await broadcast({ state: 'caching', done, total: st.total });
  await pool(st.missing, async (file) => {
    try {
      const url = new URL(file, SCOPE).href;
      const res = await fetch(url, { cache: 'reload', credentials: 'same-origin' });
      if (!cacheable(res)) throw new Error(`${file}: HTTP ${res.status}`);
      await cache.put(url, res);
      done++;
      await broadcast({ state: 'caching', done, total: st.total });
    } catch (e) {
      console.warn('[tenohira sw] not cached:', file, e && e.message);
    }
  });
  return status();
}

// Background update of a complete cache: ask the server about every file, and replace the changed ones
// together, only when every answer was good. Resolves with the number of replaced files.
let revalidating = null;
function revalidate() {
  if (!revalidating) revalidating = doRevalidate().finally(() => { revalidating = null; });
  return revalidating;
}
function conditional(old) {
  const headers = {};
  const etag = old.headers.get('etag');
  const modified = old.headers.get('last-modified');
  if (etag) headers['If-None-Match'] = etag;
  if (modified) headers['If-Modified-Since'] = modified;
  return headers;
}
async function doRevalidate() {
  const cache = await caches.open(CACHE);
  const fresh = [];
  await pool(URLS, async (url) => {
    const old = await cache.match(url);
    if (!old) throw new Error('cache incomplete');
    const res = await fetch(url, { cache: 'no-store', credentials: 'same-origin', headers: conditional(old) });
    if (res.status === 304) return;
    if (!cacheable(res)) throw new Error(`${url}: HTTP ${res.status}`);
    // read the body now: the download must be complete before anything is replaced
    fresh.push([url, new Response(await res.blob(), { status: 200, statusText: res.statusText, headers: res.headers })]);
  });
  for (const [url, res] of fresh) await cache.put(url, res);
  return fresh.length;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const previous = !!self.registration.active;
    silent = previous;
    const st = await fill();
    // First install: a partly filled cache is better than none (the missing files are fetched again later
    // and the status says 'error', not 'ready'). Update: never replace a working version with an
    // incomplete one; the install fails and is tried again on the next visit, keeping what it downloaded.
    if (st.missing.length && previous) throw new Error(`precache incomplete (${st.missing.join(', ')}); keeping the previous version`);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
    silent = false;
    await report(await status());
  })());
});

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'tk-status') return;
  // fetches whatever is missing first (reporting progress), then tells the truth about the cache
  event.waitUntil(fill().then(report));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(SCOPE)) return;
  if (keyFor(url) === self.location.href) return; // this script itself
  event.respondWith(respond(event, req, url));
});

async function respond(event, req, url) {
  const key = keyFor(url);
  const cache = await caches.open(CACHE);
  const hit = await cache.match(key);

  // Opening the page online: complete the cache if needed, then look for a new release in the background.
  if (req.mode === 'navigate' && key === INDEX && self.navigator.onLine !== false) {
    event.waitUntil(fill().then((st) => (st.missing.length ? 0 : revalidate())).catch((e) => {
      console.warn('[tenohira sw] background update skipped:', e && e.message);
    }));
  }

  if (hit) {
    // a file outside FILES that was cached on the way: refresh it on its own
    if (!PRECACHED.has(key)) event.waitUntil(refreshOne(cache, key, hit).catch(() => {}));
    return hit;
  }
  try {
    const res = await fetch(req);
    if (cacheable(res)) event.waitUntil(cache.put(key, res.clone()).catch(() => {}));
    return res;
  } catch (_) {
    return Response.error();
  }
}

async function refreshOne(cache, key, old) {
  const res = await fetch(key, { cache: 'no-store', credentials: 'same-origin', headers: conditional(old) });
  if (cacheable(res)) await cache.put(key, res);
}
