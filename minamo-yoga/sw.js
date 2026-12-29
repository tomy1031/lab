// みなもヨガ — service worker：一度 開けば、あとは ネットが なくても 動く。
//
// VERSION と FILES は `node tools/files.mjs` が 書きかえる（ファイルを 足した・直した ときは もう一度）。
// 新しい VERSION は 全部 そろってから 古い ものと 入れかわる。しくみは ouchi-kenkoku/sw.js と 同じ。

const VERSION = '5cd087d98a1d'; // @version
const PREFIX = 'minamo-yoga-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const INDEX = new URL('index.html', SCOPE).href;
const FILES = ["index.html","manifest.webmanifest","audio/music/birds.mp3","audio/music/kalimba.mp3","audio/music/lobby.mp3","audio/music/morning.mp3","audio/music/night.mp3","audio/music/stream.mp3","audio/music/summer-night.mp3","audio/music/wind.mp3","audio/voice/en/a01.mp3","audio/voice/en/a02.mp3","audio/voice/en/a03.mp3","audio/voice/en/a04.mp3","audio/voice/en/a05.mp3","audio/voice/en/a06.mp3","audio/voice/en/a08.mp3","audio/voice/en/a09.mp3","audio/voice/en/a10.mp3","audio/voice/en/a11.mp3","audio/voice/en/a12.mp3","audio/voice/en/a13.mp3","audio/voice/en/a14.mp3","audio/voice/en/a15.mp3","audio/voice/en/a16.mp3","audio/voice/en/a17.mp3","audio/voice/en/a18.mp3","audio/voice/en/a19.mp3","audio/voice/en/a20.mp3","audio/voice/en/a21.mp3","audio/voice/en/b01.mp3","audio/voice/en/b02.mp3","audio/voice/en/b03.mp3","audio/voice/en/b04.mp3","audio/voice/en/b05.mp3","audio/voice/en/b06.mp3","audio/voice/en/b07.mp3","audio/voice/en/b08.mp3","audio/voice/en/b09.mp3","audio/voice/en/b10.mp3","audio/voice/en/b11.mp3","audio/voice/en/b12.mp3","audio/voice/en/b13.mp3","audio/voice/en/b14.mp3","audio/voice/en/b15.mp3","audio/voice/en/b16.mp3","audio/voice/en/b17.mp3","audio/voice/en/b18.mp3","audio/voice/en/b19.mp3","audio/voice/en/b20.mp3","audio/voice/en/b21.mp3","audio/voice/en/b22.mp3","audio/voice/en/b23.mp3","audio/voice/en/b24.mp3","audio/voice/en/b25.mp3","audio/voice/en/b26.mp3","audio/voice/en/b27.mp3","audio/voice/en/b28.mp3","audio/voice/en/c01.mp3","audio/voice/en/c02.mp3","audio/voice/en/c03.mp3","audio/voice/en/c04.mp3","audio/voice/en/c05.mp3","audio/voice/en/c06.mp3","audio/voice/en/c07.mp3","audio/voice/en/c08.mp3","audio/voice/en/c09.mp3","audio/voice/en/c10.mp3","audio/voice/en/c11.mp3","audio/voice/en/c12.mp3","audio/voice/en/c13.mp3","audio/voice/en/c14.mp3","audio/voice/en/c15.mp3","audio/voice/en/c16.mp3","audio/voice/en/c17.mp3","audio/voice/en/c18.mp3","audio/voice/en/c19.mp3","audio/voice/en/c20.mp3","audio/voice/en/c21.mp3","audio/voice/en/c22.mp3","audio/voice/en/c23.mp3","audio/voice/en/c24.mp3","audio/voice/en/c25.mp3","audio/voice/en/center.mp3","audio/voice/en/d00.mp3","audio/voice/en/d01.mp3","audio/voice/en/d02.mp3","audio/voice/en/d03.mp3","audio/voice/en/d04.mp3","audio/voice/en/d05.mp3","audio/voice/en/d06.mp3","audio/voice/en/e01.mp3","audio/voice/en/e02.mp3","audio/voice/en/e03.mp3","audio/voice/en/f01.mp3","audio/voice/en/g01.mp3","audio/voice/en/good.mp3","audio/voice/en/h01.mp3","audio/voice/en/in1.mp3","audio/voice/en/in2.mp3","audio/voice/en/k1.mp3","audio/voice/en/k2.mp3","audio/voice/en/k3.mp3","audio/voice/en/k4.mp3","audio/voice/en/k5.mp3","audio/voice/en/k6.mp3","audio/voice/en/keep.mp3","audio/voice/en/l01.mp3","audio/voice/en/l02.mp3","audio/voice/en/l03.mp3","audio/voice/en/l04.mp3","audio/voice/en/l05.mp3","audio/voice/en/l06.mp3","audio/voice/en/last.mp3","audio/voice/en/m01.mp3","audio/voice/en/m02.mp3","audio/voice/en/m03.mp3","audio/voice/en/m04.mp3","audio/voice/en/nopain.mp3","audio/voice/en/out1.mp3","audio/voice/en/out2.mp3","audio/voice/en/pause.mp3","audio/voice/en/prep.mp3","audio/voice/en/setup.mp3","audio/voice/en/soften.mp3","audio/voice/en/t01.mp3","audio/voice/en/t02.mp3","audio/voice/en/t03.mp3","audio/voice/en/t04.mp3","audio/voice/en/t05.mp3","audio/voice/en/t06.mp3","audio/voice/en/t07.mp3","audio/voice/en/welcome.mp3","audio/voice/index.json","audio/voice/ja/a01.mp3","audio/voice/ja/a02.mp3","audio/voice/ja/a03.mp3","audio/voice/ja/a04.mp3","audio/voice/ja/a05.mp3","audio/voice/ja/a06.mp3","audio/voice/ja/a08.mp3","audio/voice/ja/a09.mp3","audio/voice/ja/a10.mp3","audio/voice/ja/a11.mp3","audio/voice/ja/a12.mp3","audio/voice/ja/a13.mp3","audio/voice/ja/a14.mp3","audio/voice/ja/a15.mp3","audio/voice/ja/a16.mp3","audio/voice/ja/a17.mp3","audio/voice/ja/a18.mp3","audio/voice/ja/a19.mp3","audio/voice/ja/a20.mp3","audio/voice/ja/a21.mp3","audio/voice/ja/b01.mp3","audio/voice/ja/b02.mp3","audio/voice/ja/b03.mp3","audio/voice/ja/b04.mp3","audio/voice/ja/b05.mp3","audio/voice/ja/b06.mp3","audio/voice/ja/b07.mp3","audio/voice/ja/b08.mp3","audio/voice/ja/b09.mp3","audio/voice/ja/b10.mp3","audio/voice/ja/b11.mp3","audio/voice/ja/b12.mp3","audio/voice/ja/b13.mp3","audio/voice/ja/b14.mp3","audio/voice/ja/b15.mp3","audio/voice/ja/b16.mp3","audio/voice/ja/b17.mp3","audio/voice/ja/b18.mp3","audio/voice/ja/b19.mp3","audio/voice/ja/b20.mp3","audio/voice/ja/b21.mp3","audio/voice/ja/b22.mp3","audio/voice/ja/b23.mp3","audio/voice/ja/b24.mp3","audio/voice/ja/b25.mp3","audio/voice/ja/b26.mp3","audio/voice/ja/b27.mp3","audio/voice/ja/b28.mp3","audio/voice/ja/c01.mp3","audio/voice/ja/c02.mp3","audio/voice/ja/c03.mp3","audio/voice/ja/c04.mp3","audio/voice/ja/c05.mp3","audio/voice/ja/c06.mp3","audio/voice/ja/c07.mp3","audio/voice/ja/c08.mp3","audio/voice/ja/c09.mp3","audio/voice/ja/c10.mp3","audio/voice/ja/c11.mp3","audio/voice/ja/c12.mp3","audio/voice/ja/c13.mp3","audio/voice/ja/c14.mp3","audio/voice/ja/c15.mp3","audio/voice/ja/c16.mp3","audio/voice/ja/c17.mp3","audio/voice/ja/c18.mp3","audio/voice/ja/c19.mp3","audio/voice/ja/c20.mp3","audio/voice/ja/c21.mp3","audio/voice/ja/c22.mp3","audio/voice/ja/c23.mp3","audio/voice/ja/c24.mp3","audio/voice/ja/c25.mp3","audio/voice/ja/center.mp3","audio/voice/ja/d00.mp3","audio/voice/ja/d01.mp3","audio/voice/ja/d02.mp3","audio/voice/ja/d03.mp3","audio/voice/ja/d04.mp3","audio/voice/ja/d05.mp3","audio/voice/ja/d06.mp3","audio/voice/ja/e01.mp3","audio/voice/ja/e02.mp3","audio/voice/ja/e03.mp3","audio/voice/ja/f01.mp3","audio/voice/ja/g01.mp3","audio/voice/ja/good.mp3","audio/voice/ja/h01.mp3","audio/voice/ja/in1.mp3","audio/voice/ja/in2.mp3","audio/voice/ja/k1.mp3","audio/voice/ja/k2.mp3","audio/voice/ja/k3.mp3","audio/voice/ja/k4.mp3","audio/voice/ja/k5.mp3","audio/voice/ja/k6.mp3","audio/voice/ja/keep.mp3","audio/voice/ja/l01.mp3","audio/voice/ja/l02.mp3","audio/voice/ja/l03.mp3","audio/voice/ja/l04.mp3","audio/voice/ja/l05.mp3","audio/voice/ja/l06.mp3","audio/voice/ja/last.mp3","audio/voice/ja/m01.mp3","audio/voice/ja/m02.mp3","audio/voice/ja/m03.mp3","audio/voice/ja/m04.mp3","audio/voice/ja/nopain.mp3","audio/voice/ja/out1.mp3","audio/voice/ja/out2.mp3","audio/voice/ja/pause.mp3","audio/voice/ja/prep.mp3","audio/voice/ja/setup.mp3","audio/voice/ja/soften.mp3","audio/voice/ja/t01.mp3","audio/voice/ja/t02.mp3","audio/voice/ja/t03.mp3","audio/voice/ja/t04.mp3","audio/voice/ja/t05.mp3","audio/voice/ja/t06.mp3","audio/voice/ja/t07.mp3","audio/voice/ja/welcome.mp3","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","img/maru-400.woff2","img/maru-500.woff2","js/audio.js","js/data/blocks.js","js/data/lines.js","js/data/poses.js","js/data/programs.js","js/guide.js","js/i18n.js","js/main.js","js/rig.js","js/session.js","js/teacher.js","js/ui.js","js/vendor/jsm/loaders/GLTFLoader.js","js/vendor/jsm/utils/BufferGeometryUtils.js","js/vendor/jsm/utils/SkeletonUtils.js","js/vendor/three-vrm/three-vrm.module.js","js/vendor/three/three.core.js","js/vendor/three/three.module.min.js","js/world.js","models/haru.vrm"]; // @files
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
    for (const c of list) if (c.url.startsWith(SCOPE)) c.postMessage({ type: 'my-offline', version: VERSION, ...msg });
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
      console.warn('[minamo sw] not cached:', file, e && e.message);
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
  if (!event.data || event.data.type !== 'my-status') return;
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
      console.warn('[minamo sw] background update skipped:', e && e.message);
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
