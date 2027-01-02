// 竹林の太極拳 — service worker：一度 開けば、あとは ネットが なくても 動く（PWA）。
// このファイルは minamo-core/tools/build_apps.mjs が 書き出す。直すのは minamo-core/tools/sw.template.js。
//
// FILES: { ファイル: 中身の しるし（SHA-1 の はじめ 10 文字） }。中身が ひとつでも 変わると VERSION が 変わり、
// 新しい 版が 全部 そろってから 入れかわる。変わっていない ファイルは、前の 版や ほかの Minamo アプリの 分を つかい回す。

const VERSION = 'e921437bb591';
const PREFIX = 'minamo-taichi-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const CORE = new URL('../minamo-core/', SCOPE).href;
const INDEX = new URL('index.html', SCOPE).href;
const HASH = {"index.html":"3b75c19f99","manifest.webmanifest":"4b22e688f8","manifest.en.webmanifest":"2bc5861512","img/apple-touch-icon.png":"6de9682bc7","img/icon-192.png":"2919dd5507","img/icon-512.png":"40894beaa0","img/icon-maskable-512.png":"4c64a52149","../minamo-core/CREDITS.txt":"215abbb0ac","../minamo-core/audio/music/birds.mp3":"1b277306eb","../minamo-core/audio/music/kalimba.mp3":"4799189aeb","../minamo-core/audio/music/lobby.mp3":"de6cd4208f","../minamo-core/audio/music/night.mp3":"c10cae27c9","../minamo-core/audio/music/stream.mp3":"31a6d54f36","../minamo-core/audio/music/summer-night.mp3":"e5e1d0578f","../minamo-core/audio/music/wind.mp3":"477bbf70a4","../minamo-core/audio/voice/en/good.mp3":"3648097c74","../minamo-core/audio/voice/en/in1.mp3":"453adde677","../minamo-core/audio/voice/en/in2.mp3":"90cc151325","../minamo-core/audio/voice/en/k1.mp3":"f7d9ba44b3","../minamo-core/audio/voice/en/k2.mp3":"c848117e93","../minamo-core/audio/voice/en/k3.mp3":"030575c67f","../minamo-core/audio/voice/en/k4.mp3":"338ecde178","../minamo-core/audio/voice/en/last.mp3":"76d23ded4a","../minamo-core/audio/voice/en/nopain.mp3":"b6dd25b610","../minamo-core/audio/voice/en/out1.mp3":"fdd84080fc","../minamo-core/audio/voice/en/out2.mp3":"e2b6117556","../minamo-core/audio/voice/en/pause.mp3":"8568a8a98d","../minamo-core/audio/voice/en/prep.mp3":"69c9a22f8d","../minamo-core/audio/voice/en/q03.mp3":"4229e82bca","../minamo-core/audio/voice/en/q04.mp3":"ae25f84b02","../minamo-core/audio/voice/en/q05.mp3":"aa5eef01ee","../minamo-core/audio/voice/en/q06.mp3":"b92b863da4","../minamo-core/audio/voice/en/q08.mp3":"615fb4e3c2","../minamo-core/audio/voice/en/q09.mp3":"0b52e7bc5a","../minamo-core/audio/voice/en/q90.mp3":"2295d1bc4d","../minamo-core/audio/voice/en/q91.mp3":"0b5c145706","../minamo-core/audio/voice/en/q92.mp3":"c60b6b7e5a","../minamo-core/audio/voice/en/q93.mp3":"df3ae195c3","../minamo-core/audio/voice/en/q94.mp3":"729714faee","../minamo-core/audio/voice/en/q96.mp3":"cf8e3581dc","../minamo-core/audio/voice/en/q97.mp3":"af7d18799b","../minamo-core/audio/voice/en/setup.mp3":"ea1c106016","../minamo-core/audio/voice/en/soften.mp3":"b202cafcb0","../minamo-core/audio/voice/en/t06.mp3":"47961ce448","../minamo-core/audio/voice/en/t07.mp3":"263578690c","../minamo-core/audio/voice/en/x00.mp3":"591ebdd667","../minamo-core/audio/voice/en/x01.mp3":"c5f389bdc1","../minamo-core/audio/voice/en/x02.mp3":"51ac7357a0","../minamo-core/audio/voice/en/x03.mp3":"75c9be0a02","../minamo-core/audio/voice/en/x04.mp3":"8f6bb1f0d0","../minamo-core/audio/voice/en/x10.mp3":"db3925dee2","../minamo-core/audio/voice/en/x11.mp3":"94bbc0640e","../minamo-core/audio/voice/en/x20.mp3":"b3d718d5df","../minamo-core/audio/voice/en/x21.mp3":"8200e2e278","../minamo-core/audio/voice/en/x22.mp3":"f4855f9ba0","../minamo-core/audio/voice/en/x30.mp3":"7a86103c06","../minamo-core/audio/voice/en/x31.mp3":"df3b65861f","../minamo-core/audio/voice/en/x32.mp3":"d8c2ec38bc","../minamo-core/audio/voice/en/x40.mp3":"bcdfb90a66","../minamo-core/audio/voice/en/x41.mp3":"d872170120","../minamo-core/audio/voice/en/x42.mp3":"f3a909939e","../minamo-core/audio/voice/en/x50.mp3":"088b8d86d1","../minamo-core/audio/voice/en/x51.mp3":"638ef62747","../minamo-core/audio/voice/en/x52.mp3":"93d2713692","../minamo-core/audio/voice/en/x53.mp3":"2d4b3ecd06","../minamo-core/audio/voice/en/x60.mp3":"51f2072532","../minamo-core/audio/voice/en/x61.mp3":"f0408c3269","../minamo-core/audio/voice/en/x62.mp3":"9bf707331a","../minamo-core/audio/voice/en/x63.mp3":"9302381c7e","../minamo-core/audio/voice/en/x70.mp3":"1ddab2361f","../minamo-core/audio/voice/en/x71.mp3":"965853623c","../minamo-core/audio/voice/en/x72.mp3":"9700090fd4","../minamo-core/audio/voice/en/x73.mp3":"6377d050c1","../minamo-core/audio/voice/en/x74.mp3":"6f75132020","../minamo-core/audio/voice/en/x75.mp3":"7ccdee31a2","../minamo-core/audio/voice/en/x90.mp3":"538f4259da","../minamo-core/audio/voice/en/y00.mp3":"18722d53de","../minamo-core/audio/voice/en/y01.mp3":"143544a489","../minamo-core/audio/voice/en/y02.mp3":"fa2d9da5ed","../minamo-core/audio/voice/en/y03.mp3":"086c9eb1d7","../minamo-core/audio/voice/en/y04.mp3":"e18e6261ff","../minamo-core/audio/voice/en/y05.mp3":"55d29839a5","../minamo-core/audio/voice/en/y06.mp3":"ada225e5e4","../minamo-core/audio/voice/en/y07.mp3":"edc577bbdf","../minamo-core/audio/voice/en/y08.mp3":"24745d11d3","../minamo-core/audio/voice/index.json":"bc3851c922","../minamo-core/audio/voice/ja/good.mp3":"89426c7f25","../minamo-core/audio/voice/ja/in1.mp3":"6ec16fa04e","../minamo-core/audio/voice/ja/in2.mp3":"53188a2c8c","../minamo-core/audio/voice/ja/k1.mp3":"22c45dc7e9","../minamo-core/audio/voice/ja/k2.mp3":"5c181f0545","../minamo-core/audio/voice/ja/k3.mp3":"ceb70f28df","../minamo-core/audio/voice/ja/k4.mp3":"1a99a50885","../minamo-core/audio/voice/ja/last.mp3":"2aa05cb6de","../minamo-core/audio/voice/ja/nopain.mp3":"46d4e1badb","../minamo-core/audio/voice/ja/out1.mp3":"fe41e2f5b5","../minamo-core/audio/voice/ja/out2.mp3":"30e495cadf","../minamo-core/audio/voice/ja/pause.mp3":"c18d0930d8","../minamo-core/audio/voice/ja/prep.mp3":"138e6fe3e1","../minamo-core/audio/voice/ja/q03.mp3":"8557bc17a5","../minamo-core/audio/voice/ja/q04.mp3":"d35279fa39","../minamo-core/audio/voice/ja/q05.mp3":"56c880f18c","../minamo-core/audio/voice/ja/q06.mp3":"96ab74957f","../minamo-core/audio/voice/ja/q08.mp3":"d156e5df0e","../minamo-core/audio/voice/ja/q09.mp3":"3aa7ff5a8a","../minamo-core/audio/voice/ja/q90.mp3":"5c4ada97a2","../minamo-core/audio/voice/ja/q91.mp3":"d157f1308d","../minamo-core/audio/voice/ja/q92.mp3":"6f122c98cc","../minamo-core/audio/voice/ja/q93.mp3":"5e8b0db824","../minamo-core/audio/voice/ja/q94.mp3":"77d64fe55e","../minamo-core/audio/voice/ja/q96.mp3":"b2b94927e3","../minamo-core/audio/voice/ja/q97.mp3":"67c022cd5b","../minamo-core/audio/voice/ja/setup.mp3":"2604d7da79","../minamo-core/audio/voice/ja/soften.mp3":"3c1f9d8f1b","../minamo-core/audio/voice/ja/t06.mp3":"1b455634f3","../minamo-core/audio/voice/ja/t07.mp3":"6d378e5cdd","../minamo-core/audio/voice/ja/x00.mp3":"484898ed4f","../minamo-core/audio/voice/ja/x01.mp3":"057550a784","../minamo-core/audio/voice/ja/x02.mp3":"392abc5629","../minamo-core/audio/voice/ja/x03.mp3":"3f296f5d72","../minamo-core/audio/voice/ja/x04.mp3":"ddd7e73fa9","../minamo-core/audio/voice/ja/x10.mp3":"8be9666647","../minamo-core/audio/voice/ja/x11.mp3":"6d9bfef520","../minamo-core/audio/voice/ja/x20.mp3":"3a3415b3e5","../minamo-core/audio/voice/ja/x21.mp3":"12e609b01d","../minamo-core/audio/voice/ja/x22.mp3":"a72bd68f76","../minamo-core/audio/voice/ja/x30.mp3":"430640f3c5","../minamo-core/audio/voice/ja/x31.mp3":"5f31f21252","../minamo-core/audio/voice/ja/x32.mp3":"bbc7289171","../minamo-core/audio/voice/ja/x40.mp3":"93620f7b00","../minamo-core/audio/voice/ja/x41.mp3":"00d8813f24","../minamo-core/audio/voice/ja/x42.mp3":"3b05ed7c46","../minamo-core/audio/voice/ja/x50.mp3":"e33cebe6b1","../minamo-core/audio/voice/ja/x51.mp3":"6da3d1ccfe","../minamo-core/audio/voice/ja/x52.mp3":"e2dbb5227e","../minamo-core/audio/voice/ja/x53.mp3":"c9fa18db7a","../minamo-core/audio/voice/ja/x60.mp3":"17b4642467","../minamo-core/audio/voice/ja/x61.mp3":"412d544663","../minamo-core/audio/voice/ja/x62.mp3":"389b980262","../minamo-core/audio/voice/ja/x63.mp3":"33ec53ea7a","../minamo-core/audio/voice/ja/x70.mp3":"f29b2d6e9b","../minamo-core/audio/voice/ja/x71.mp3":"8669ce85c5","../minamo-core/audio/voice/ja/x72.mp3":"4419f6eefe","../minamo-core/audio/voice/ja/x73.mp3":"f5c39b3bba","../minamo-core/audio/voice/ja/x74.mp3":"2110ca6df0","../minamo-core/audio/voice/ja/x75.mp3":"819557e3f1","../minamo-core/audio/voice/ja/x90.mp3":"2c0e0fbe70","../minamo-core/audio/voice/ja/y00.mp3":"e78fea78ed","../minamo-core/audio/voice/ja/y01.mp3":"6275ba2457","../minamo-core/audio/voice/ja/y02.mp3":"43431f488f","../minamo-core/audio/voice/ja/y03.mp3":"e68bfe4eba","../minamo-core/audio/voice/ja/y04.mp3":"4e97f892f9","../minamo-core/audio/voice/ja/y05.mp3":"923e1b43c9","../minamo-core/audio/voice/ja/y06.mp3":"8ca5dd5a6d","../minamo-core/audio/voice/ja/y07.mp3":"d3688f4d32","../minamo-core/audio/voice/ja/y08.mp3":"4ff5143356","../minamo-core/img/maru-400.woff2":"a9951e446c","../minamo-core/img/maru-500.woff2":"3e0cbaeaaa","../minamo-core/js/audio.js":"78731ebe2e","../minamo-core/js/data/blocks.js":"e5661a9bfe","../minamo-core/js/data/calm.js":"91ec74f97e","../minamo-core/js/data/kit.js":"f799a4cb49","../minamo-core/js/data/lines.js":"3e9a469e4d","../minamo-core/js/data/lines_calm.js":"93c440f5cc","../minamo-core/js/data/lines_pilates.js":"606015f590","../minamo-core/js/data/lines_qigong.js":"a9ac2934ac","../minamo-core/js/data/lines_taichi.js":"23dc2f782c","../minamo-core/js/data/mirror.js":"d7c3289eee","../minamo-core/js/data/pilates.js":"fc313ef212","../minamo-core/js/data/poses.js":"d349a3989b","../minamo-core/js/data/poses_pilates.js":"320fbbdcf9","../minamo-core/js/data/poses_qigong.js":"2411643f16","../minamo-core/js/data/poses_taichi.js":"abe37f3e01","../minamo-core/js/data/programs.js":"ce1cc706fd","../minamo-core/js/data/qigong.js":"4bebed10ca","../minamo-core/js/data/taichi.js":"9f8a0afd73","../minamo-core/js/guide.js":"31a1306eb0","../minamo-core/js/i18n.js":"7176775493","../minamo-core/js/main.js":"4079066f6b","../minamo-core/js/places.js":"8051be2fb9","../minamo-core/js/places/grove.js":"9824d3ab64","../minamo-core/js/places/peak.js":"e5079568c3","../minamo-core/js/places/sea.js":"31d6b5110f","../minamo-core/js/places/stars.js":"74afdbde56","../minamo-core/js/pwa.js":"9c335086dd","../minamo-core/js/rig.js":"1180da1a13","../minamo-core/js/session.js":"1a1c4d5f8d","../minamo-core/js/teacher.js":"adead6e1be","../minamo-core/js/ui.js":"0814943a39","../minamo-core/js/vendor/jsm/loaders/GLTFLoader.js":"9693817117","../minamo-core/js/vendor/jsm/utils/BufferGeometryUtils.js":"c31175bf8a","../minamo-core/js/vendor/jsm/utils/SkeletonUtils.js":"a4c7861cc8","../minamo-core/js/vendor/three-vrm/three-vrm.module.js":"7184ddc45b","../minamo-core/js/vendor/three/three.core.js":"69f5f43481","../minamo-core/js/vendor/three/three.module.min.js":"e0061074b3","../minamo-core/js/world.js":"0120925382","../minamo-core/models/haru.vrm":"90deb00eba"};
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
