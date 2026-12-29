// {{ja}} — service worker：一度 開けば、あとは ネットが なくても 動く（PWA）。
// このファイルは minamo-core/tools/build_apps.mjs が 書き出す。直すのは minamo-core/tools/sw.template.js。
//
// FILES: { ファイル: 中身の しるし（SHA-1 の はじめ 10 文字） }。中身が ひとつでも 変わると VERSION が 変わり、
// 新しい 版が 全部 そろってから 入れかわる。変わっていない ファイルは、前の 版や ほかの Minamo アプリの 分を つかい回す。

const VERSION = '{{version}}';
const PREFIX = 'minamo-{{id}}-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const CORE = new URL('../minamo-core/', SCOPE).href;
const INDEX = new URL('index.html', SCOPE).href;
const HASH = {{files}};
const FILES = Object.keys(HASH);
const URLS = FILES.map((f) => new URL(f, SCOPE).href);
const PRECACHED = new Set(URLS);
const PARALLEL = 6;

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
      let res = await reuse(url, HASH[file]);
      if (!res) {
        res = await fetch(url, { cache: 'reload', credentials: 'same-origin' });
        if (!cacheable(res)) throw new Error(`${file}: HTTP ${res.status}`);
        // right after a release a server may still answer with the previous file: try again on the next visit
        if ((await digest(res.clone())) !== HASH[file]) throw new Error(`${file}: not the version of this release yet`);
      }
      await cache.put(url, res);
      done++;
      await broadcast({ state: 'caching', done, total: st.total });
    } catch (e) {
      console.warn('[minamo sw] not cached:', file, e && e.message);
    }
  });
  return status();
}

const digest = async (res) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await res.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 10);
// The same file (same content) from an earlier version or from another Minamo app, so it is not downloaded twice.
async function reuse(url, want) {
  for (const name of await caches.keys()) {
    if (name === CACHE || !name.startsWith('minamo-')) continue;
    const old = await (await caches.open(name)).match(url);
    if (old && (await digest(old.clone())) === want) return old;
  }
  return null;
}
function conditional(old) {
  const headers = {};
  const etag = old.headers.get('etag');
  const modified = old.headers.get('last-modified');
  if (etag) headers['If-None-Match'] = etag;
  if (modified) headers['If-Modified-Since'] = modified;
  return headers;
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
    // the previous version's files stay until the page is opened again: a lesson that is running still needs them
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
  if (!url.href.startsWith(SCOPE) && !url.href.startsWith(CORE)) return;
  if (keyFor(url) === self.location.href) return; // this script itself
  event.respondWith(respond(event, req, url));
});

async function respond(event, req, url) {
  const key = keyFor(url);
  const cache = await caches.open(CACHE);
  const hit = await cache.match(key);

  // Opening the page online: fetch whatever is still missing (a new release arrives as a new sw.js)
  if (req.mode === 'navigate' && key === INDEX && hit) event.waitUntil((self.navigator.onLine === false ? status() : fill()).then(async (st) => { if (!st.missing.length) await sweep(); await report(st); }));

  if (!hit) {
    const old = await earlier(key);
    if (old) return old;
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

// A file of an earlier version, for a page that was opened before this version took over
async function earlier(key) {
  for (const name of await caches.keys()) {
    if (name === CACHE || !name.startsWith(PREFIX)) continue;
    const old = await (await caches.open(name)).match(key);
    if (old) return old;
  }
  return null;
}
async function sweep() {
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
}

async function refreshOne(cache, key, old) {
  const res = await fetch(key, { cache: 'no-store', credentials: 'same-origin', headers: conditional(old) });
  if (cacheable(res)) await cache.put(key, res);
}
