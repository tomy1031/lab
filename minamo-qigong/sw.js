// 雲の上の気功 — service worker：一度 開けば、あとは ネットが なくても 動く（PWA）。
// このファイルは minamo-core/tools/build_apps.mjs が 書き出す。直すのは minamo-core/tools/sw.template.js。
//
// FILES: { ファイル: 中身の しるし（SHA-1 の はじめ 10 文字） }。中身が ひとつでも 変わると VERSION が 変わり、
// 新しい 版が 全部 そろってから 入れかわる。変わっていない ファイルは、前の 版や ほかの Minamo アプリの 分を つかい回す。

const VERSION = 'e87776f2512d';
const PREFIX = 'minamo-qigong-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const CORE = new URL('../minamo-core/', SCOPE).href;
const INDEX = new URL('index.html', SCOPE).href;
const HASH = {"index.html":"7d7241a4a6","manifest.webmanifest":"81369e749d","manifest.en.webmanifest":"c02af17b68","img/apple-touch-icon.png":"cc7fb8ca70","img/icon-192.png":"f175968662","img/icon-512.png":"7ddf4cc594","img/icon-maskable-512.png":"af3b450e15","../minamo-core/CREDITS.txt":"215abbb0ac","../minamo-core/audio/music/birds.mp3":"1b277306eb","../minamo-core/audio/music/kalimba.mp3":"4799189aeb","../minamo-core/audio/music/lobby.mp3":"de6cd4208f","../minamo-core/audio/music/morning.mp3":"2c5bb70414","../minamo-core/audio/music/night.mp3":"c10cae27c9","../minamo-core/audio/music/stream.mp3":"31a6d54f36","../minamo-core/audio/music/summer-night.mp3":"e5e1d0578f","../minamo-core/audio/music/wind.mp3":"477bbf70a4","../minamo-core/audio/voice/en/good.mp3":"3648097c74","../minamo-core/audio/voice/en/in1.mp3":"453adde677","../minamo-core/audio/voice/en/in2.mp3":"90cc151325","../minamo-core/audio/voice/en/k1.mp3":"f7d9ba44b3","../minamo-core/audio/voice/en/k2.mp3":"c848117e93","../minamo-core/audio/voice/en/k3.mp3":"030575c67f","../minamo-core/audio/voice/en/k4.mp3":"338ecde178","../minamo-core/audio/voice/en/k6.mp3":"8b7ed05d5c","../minamo-core/audio/voice/en/last.mp3":"76d23ded4a","../minamo-core/audio/voice/en/nopain.mp3":"b6dd25b610","../minamo-core/audio/voice/en/out1.mp3":"fdd84080fc","../minamo-core/audio/voice/en/out2.mp3":"e2b6117556","../minamo-core/audio/voice/en/pause.mp3":"8568a8a98d","../minamo-core/audio/voice/en/prep.mp3":"69c9a22f8d","../minamo-core/audio/voice/en/q00.mp3":"6611dffb6b","../minamo-core/audio/voice/en/q01.mp3":"130b05851b","../minamo-core/audio/voice/en/q02.mp3":"b3a5712c86","../minamo-core/audio/voice/en/q03.mp3":"4229e82bca","../minamo-core/audio/voice/en/q04.mp3":"ae25f84b02","../minamo-core/audio/voice/en/q05.mp3":"aa5eef01ee","../minamo-core/audio/voice/en/q06.mp3":"b92b863da4","../minamo-core/audio/voice/en/q07.mp3":"87b9b4417f","../minamo-core/audio/voice/en/q08.mp3":"615fb4e3c2","../minamo-core/audio/voice/en/q09.mp3":"0b52e7bc5a","../minamo-core/audio/voice/en/q10.mp3":"4bac15f9d0","../minamo-core/audio/voice/en/q11.mp3":"3bc2ac97cd","../minamo-core/audio/voice/en/q12.mp3":"85aeb10aaa","../minamo-core/audio/voice/en/q20.mp3":"ec374678e0","../minamo-core/audio/voice/en/q21.mp3":"201f5ccb10","../minamo-core/audio/voice/en/q22.mp3":"5b066dccc3","../minamo-core/audio/voice/en/q23.mp3":"c70bbc8a4c","../minamo-core/audio/voice/en/q30.mp3":"c14f65b549","../minamo-core/audio/voice/en/q31.mp3":"de84403e23","../minamo-core/audio/voice/en/q32.mp3":"45b3ec92aa","../minamo-core/audio/voice/en/q40.mp3":"e421df234a","../minamo-core/audio/voice/en/q41.mp3":"2069735aa7","../minamo-core/audio/voice/en/q42.mp3":"ac767424ee","../minamo-core/audio/voice/en/q43.mp3":"aca03fb5e8","../minamo-core/audio/voice/en/q50.mp3":"b263bda1e6","../minamo-core/audio/voice/en/q51.mp3":"c5a51b84db","../minamo-core/audio/voice/en/q52.mp3":"8954ec3494","../minamo-core/audio/voice/en/q53.mp3":"bdf464a5ea","../minamo-core/audio/voice/en/q60.mp3":"0b97a958de","../minamo-core/audio/voice/en/q61.mp3":"324d1b5ebe","../minamo-core/audio/voice/en/q62.mp3":"dc5c3e1643","../minamo-core/audio/voice/en/q63.mp3":"fbd5c30966","../minamo-core/audio/voice/en/q70.mp3":"01fe5c3860","../minamo-core/audio/voice/en/q71.mp3":"649639d8eb","../minamo-core/audio/voice/en/q72.mp3":"fa2d2eb9f0","../minamo-core/audio/voice/en/q80.mp3":"5caf849d7a","../minamo-core/audio/voice/en/q81.mp3":"ac039680d1","../minamo-core/audio/voice/en/q82.mp3":"a003151672","../minamo-core/audio/voice/en/q90.mp3":"2295d1bc4d","../minamo-core/audio/voice/en/q91.mp3":"0b5c145706","../minamo-core/audio/voice/en/q92.mp3":"c60b6b7e5a","../minamo-core/audio/voice/en/q93.mp3":"df3ae195c3","../minamo-core/audio/voice/en/q94.mp3":"729714faee","../minamo-core/audio/voice/en/q95.mp3":"80104d1dbf","../minamo-core/audio/voice/en/q96.mp3":"cf8e3581dc","../minamo-core/audio/voice/en/q97.mp3":"af7d18799b","../minamo-core/audio/voice/en/setup.mp3":"ea1c106016","../minamo-core/audio/voice/en/soften.mp3":"b202cafcb0","../minamo-core/audio/voice/en/t06.mp3":"47961ce448","../minamo-core/audio/voice/en/t07.mp3":"263578690c","../minamo-core/audio/voice/index.json":"80c6b7d329","../minamo-core/audio/voice/ja/good.mp3":"89426c7f25","../minamo-core/audio/voice/ja/in1.mp3":"6ec16fa04e","../minamo-core/audio/voice/ja/in2.mp3":"53188a2c8c","../minamo-core/audio/voice/ja/k1.mp3":"22c45dc7e9","../minamo-core/audio/voice/ja/k2.mp3":"5c181f0545","../minamo-core/audio/voice/ja/k3.mp3":"ceb70f28df","../minamo-core/audio/voice/ja/k4.mp3":"1a99a50885","../minamo-core/audio/voice/ja/k6.mp3":"d799d0fa0a","../minamo-core/audio/voice/ja/last.mp3":"2aa05cb6de","../minamo-core/audio/voice/ja/nopain.mp3":"46d4e1badb","../minamo-core/audio/voice/ja/out1.mp3":"fe41e2f5b5","../minamo-core/audio/voice/ja/out2.mp3":"30e495cadf","../minamo-core/audio/voice/ja/pause.mp3":"c18d0930d8","../minamo-core/audio/voice/ja/prep.mp3":"138e6fe3e1","../minamo-core/audio/voice/ja/q00.mp3":"1a22dcfd2b","../minamo-core/audio/voice/ja/q01.mp3":"18e00db84c","../minamo-core/audio/voice/ja/q02.mp3":"7d9662782f","../minamo-core/audio/voice/ja/q03.mp3":"8557bc17a5","../minamo-core/audio/voice/ja/q04.mp3":"d35279fa39","../minamo-core/audio/voice/ja/q05.mp3":"56c880f18c","../minamo-core/audio/voice/ja/q06.mp3":"96ab74957f","../minamo-core/audio/voice/ja/q07.mp3":"19858ea9ee","../minamo-core/audio/voice/ja/q08.mp3":"d156e5df0e","../minamo-core/audio/voice/ja/q09.mp3":"3aa7ff5a8a","../minamo-core/audio/voice/ja/q10.mp3":"f0be7c968e","../minamo-core/audio/voice/ja/q11.mp3":"4440682863","../minamo-core/audio/voice/ja/q12.mp3":"dacd24d827","../minamo-core/audio/voice/ja/q20.mp3":"b10577b3c9","../minamo-core/audio/voice/ja/q21.mp3":"5fd5e9ac56","../minamo-core/audio/voice/ja/q22.mp3":"33d878ba17","../minamo-core/audio/voice/ja/q23.mp3":"cb56694eb6","../minamo-core/audio/voice/ja/q30.mp3":"4f90dd9ed8","../minamo-core/audio/voice/ja/q31.mp3":"1360349031","../minamo-core/audio/voice/ja/q32.mp3":"69838b1b3e","../minamo-core/audio/voice/ja/q40.mp3":"4d364661e9","../minamo-core/audio/voice/ja/q41.mp3":"2d94a056cd","../minamo-core/audio/voice/ja/q42.mp3":"eb603b7b0f","../minamo-core/audio/voice/ja/q43.mp3":"122cdb7c7d","../minamo-core/audio/voice/ja/q50.mp3":"ff010c1bf6","../minamo-core/audio/voice/ja/q51.mp3":"9d7118c88e","../minamo-core/audio/voice/ja/q52.mp3":"2553b77d29","../minamo-core/audio/voice/ja/q53.mp3":"ace7cd1115","../minamo-core/audio/voice/ja/q60.mp3":"a30b11bd80","../minamo-core/audio/voice/ja/q61.mp3":"c5117f192a","../minamo-core/audio/voice/ja/q62.mp3":"1d2c27eb4a","../minamo-core/audio/voice/ja/q63.mp3":"eaa4a346a6","../minamo-core/audio/voice/ja/q70.mp3":"2f89a612dc","../minamo-core/audio/voice/ja/q71.mp3":"5c35464ff2","../minamo-core/audio/voice/ja/q72.mp3":"998c1d6a57","../minamo-core/audio/voice/ja/q80.mp3":"2a5f5213fd","../minamo-core/audio/voice/ja/q81.mp3":"9cd4c61609","../minamo-core/audio/voice/ja/q82.mp3":"b4b617b180","../minamo-core/audio/voice/ja/q90.mp3":"5c4ada97a2","../minamo-core/audio/voice/ja/q91.mp3":"d157f1308d","../minamo-core/audio/voice/ja/q92.mp3":"6f122c98cc","../minamo-core/audio/voice/ja/q93.mp3":"5e8b0db824","../minamo-core/audio/voice/ja/q94.mp3":"77d64fe55e","../minamo-core/audio/voice/ja/q95.mp3":"e7a1b6e953","../minamo-core/audio/voice/ja/q96.mp3":"b2b94927e3","../minamo-core/audio/voice/ja/q97.mp3":"67c022cd5b","../minamo-core/audio/voice/ja/setup.mp3":"2604d7da79","../minamo-core/audio/voice/ja/soften.mp3":"3c1f9d8f1b","../minamo-core/audio/voice/ja/t06.mp3":"1b455634f3","../minamo-core/audio/voice/ja/t07.mp3":"6d378e5cdd","../minamo-core/img/maru-400.woff2":"a9951e446c","../minamo-core/img/maru-500.woff2":"3e0cbaeaaa","../minamo-core/js/audio.js":"78731ebe2e","../minamo-core/js/data/blocks.js":"e5661a9bfe","../minamo-core/js/data/calm.js":"91ec74f97e","../minamo-core/js/data/kit.js":"f799a4cb49","../minamo-core/js/data/lines.js":"3e9a469e4d","../minamo-core/js/data/lines_calm.js":"93c440f5cc","../minamo-core/js/data/lines_pilates.js":"606015f590","../minamo-core/js/data/lines_qigong.js":"a9ac2934ac","../minamo-core/js/data/lines_taichi.js":"23dc2f782c","../minamo-core/js/data/mirror.js":"d7c3289eee","../minamo-core/js/data/pilates.js":"fc313ef212","../minamo-core/js/data/poses.js":"d349a3989b","../minamo-core/js/data/poses_pilates.js":"320fbbdcf9","../minamo-core/js/data/poses_qigong.js":"2411643f16","../minamo-core/js/data/poses_taichi.js":"abe37f3e01","../minamo-core/js/data/programs.js":"ce1cc706fd","../minamo-core/js/data/qigong.js":"4bebed10ca","../minamo-core/js/data/taichi.js":"9f8a0afd73","../minamo-core/js/guide.js":"31a1306eb0","../minamo-core/js/i18n.js":"7176775493","../minamo-core/js/main.js":"4079066f6b","../minamo-core/js/places.js":"8051be2fb9","../minamo-core/js/places/grove.js":"9824d3ab64","../minamo-core/js/places/peak.js":"e5079568c3","../minamo-core/js/places/sea.js":"31d6b5110f","../minamo-core/js/places/stars.js":"74afdbde56","../minamo-core/js/pwa.js":"9c335086dd","../minamo-core/js/rig.js":"1180da1a13","../minamo-core/js/session.js":"1a1c4d5f8d","../minamo-core/js/teacher.js":"adead6e1be","../minamo-core/js/ui.js":"0814943a39","../minamo-core/js/vendor/jsm/loaders/GLTFLoader.js":"9693817117","../minamo-core/js/vendor/jsm/utils/BufferGeometryUtils.js":"c31175bf8a","../minamo-core/js/vendor/jsm/utils/SkeletonUtils.js":"a4c7861cc8","../minamo-core/js/vendor/three-vrm/three-vrm.module.js":"7184ddc45b","../minamo-core/js/vendor/three/three.core.js":"69f5f43481","../minamo-core/js/vendor/three/three.module.min.js":"e0061074b3","../minamo-core/js/world.js":"0120925382","../minamo-core/models/haru.vrm":"90deb00eba"};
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
