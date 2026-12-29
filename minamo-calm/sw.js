// 星の水面で瞑想 — service worker：一度 開けば、あとは ネットが なくても 動く（PWA）。
// このファイルは minamo-core/tools/build_apps.mjs が 書き出す。直すのは minamo-core/tools/sw.template.js。
//
// FILES: { ファイル: 中身の しるし（SHA-1 の はじめ 10 文字） }。中身が ひとつでも 変わると VERSION が 変わり、
// 新しい 版が 全部 そろってから 入れかわる。変わっていない ファイルは、前の 版や ほかの Minamo アプリの 分を つかい回す。

const VERSION = 'b83a3236bf80';
const PREFIX = 'minamo-calm-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const CORE = new URL('../minamo-core/', SCOPE).href;
const INDEX = new URL('index.html', SCOPE).href;
const HASH = {"index.html":"5416100903","manifest.webmanifest":"8cfa6d2b46","manifest.en.webmanifest":"24cd0d535c","img/apple-touch-icon.png":"83ee33fd42","img/icon-192.png":"0ee501c6c9","img/icon-512.png":"d93bfbb472","img/icon-maskable-512.png":"41e6efe6e5","../minamo-core/CREDITS.txt":"215abbb0ac","../minamo-core/audio/music/kalimba.mp3":"4799189aeb","../minamo-core/audio/music/lobby.mp3":"de6cd4208f","../minamo-core/audio/music/night.mp3":"c10cae27c9","../minamo-core/audio/music/stream.mp3":"31a6d54f36","../minamo-core/audio/music/summer-night.mp3":"e5e1d0578f","../minamo-core/audio/music/wind.mp3":"477bbf70a4","../minamo-core/audio/voice/en/in1.mp3":"453adde677","../minamo-core/audio/voice/en/in2.mp3":"90cc151325","../minamo-core/audio/voice/en/k3.mp3":"030575c67f","../minamo-core/audio/voice/en/k4.mp3":"338ecde178","../minamo-core/audio/voice/en/k6.mp3":"8b7ed05d5c","../minamo-core/audio/voice/en/n1.mp3":"7fada6088b","../minamo-core/audio/voice/en/n10.mp3":"91ca31912b","../minamo-core/audio/voice/en/n2.mp3":"2226962930","../minamo-core/audio/voice/en/n3.mp3":"167ab70b22","../minamo-core/audio/voice/en/n4.mp3":"5d6fea2188","../minamo-core/audio/voice/en/n5.mp3":"7963170240","../minamo-core/audio/voice/en/n6.mp3":"de7cee0f06","../minamo-core/audio/voice/en/n7.mp3":"608b7e056e","../minamo-core/audio/voice/en/n8.mp3":"1dfbba76c5","../minamo-core/audio/voice/en/n9.mp3":"a12ec83e61","../minamo-core/audio/voice/en/out1.mp3":"fdd84080fc","../minamo-core/audio/voice/en/out2.mp3":"e2b6117556","../minamo-core/audio/voice/en/pause.mp3":"8568a8a98d","../minamo-core/audio/voice/en/prep.mp3":"69c9a22f8d","../minamo-core/audio/voice/en/setup.mp3":"ea1c106016","../minamo-core/audio/voice/en/t06.mp3":"47961ce448","../minamo-core/audio/voice/en/z00.mp3":"74c09d72bd","../minamo-core/audio/voice/en/z01.mp3":"d3c556fba1","../minamo-core/audio/voice/en/z02.mp3":"0c2e5cf2b5","../minamo-core/audio/voice/en/z03.mp3":"02c7ce984b","../minamo-core/audio/voice/en/z10.mp3":"247cbc5aac","../minamo-core/audio/voice/en/z11.mp3":"e60a38566c","../minamo-core/audio/voice/en/z12.mp3":"3fec6507b0","../minamo-core/audio/voice/en/z13.mp3":"013ab29c22","../minamo-core/audio/voice/en/z14.mp3":"65ae991447","../minamo-core/audio/voice/en/z15.mp3":"9f1d186ce7","../minamo-core/audio/voice/en/z16.mp3":"deb35bd1b9","../minamo-core/audio/voice/en/z17.mp3":"714beea949","../minamo-core/audio/voice/en/z18.mp3":"00e9bdb19b","../minamo-core/audio/voice/en/z19.mp3":"d87cc09ee6","../minamo-core/audio/voice/en/z1a.mp3":"c81bf83c61","../minamo-core/audio/voice/en/z20.mp3":"3c1ef16cce","../minamo-core/audio/voice/en/z21.mp3":"2298bf93a8","../minamo-core/audio/voice/en/z22.mp3":"cd96ffed33","../minamo-core/audio/voice/en/z30.mp3":"3672bc2dd2","../minamo-core/audio/voice/en/z31.mp3":"7a97da573d","../minamo-core/audio/voice/en/z32.mp3":"3adc2e536d","../minamo-core/audio/voice/en/z40.mp3":"3368f2e6d2","../minamo-core/audio/voice/en/z41.mp3":"e4ef74f51b","../minamo-core/audio/voice/en/z42.mp3":"2d15048a0d","../minamo-core/audio/voice/en/z43.mp3":"ba4ef924ee","../minamo-core/audio/voice/en/z44.mp3":"750331effa","../minamo-core/audio/voice/en/z45.mp3":"ddcb7bdceb","../minamo-core/audio/voice/en/z46.mp3":"7f80d8862a","../minamo-core/audio/voice/en/z47.mp3":"f9d594f549","../minamo-core/audio/voice/en/z50.mp3":"3b1d881233","../minamo-core/audio/voice/en/z51.mp3":"22e5e0db4a","../minamo-core/audio/voice/en/z52.mp3":"9007ea5021","../minamo-core/audio/voice/en/z90.mp3":"8f0500d643","../minamo-core/audio/voice/en/z91.mp3":"45820d3c82","../minamo-core/audio/voice/en/z92.mp3":"8a293be4b5","../minamo-core/audio/voice/en/z93.mp3":"c3825fcdb7","../minamo-core/audio/voice/index.json":"80c6b7d329","../minamo-core/audio/voice/ja/in1.mp3":"6ec16fa04e","../minamo-core/audio/voice/ja/in2.mp3":"53188a2c8c","../minamo-core/audio/voice/ja/k3.mp3":"ceb70f28df","../minamo-core/audio/voice/ja/k4.mp3":"1a99a50885","../minamo-core/audio/voice/ja/k6.mp3":"d799d0fa0a","../minamo-core/audio/voice/ja/n1.mp3":"e9dd0d0fb1","../minamo-core/audio/voice/ja/n10.mp3":"443cf01e3b","../minamo-core/audio/voice/ja/n2.mp3":"254e30c229","../minamo-core/audio/voice/ja/n3.mp3":"773714e9a2","../minamo-core/audio/voice/ja/n4.mp3":"2a772d0253","../minamo-core/audio/voice/ja/n5.mp3":"ebb29ae739","../minamo-core/audio/voice/ja/n6.mp3":"470a4732b3","../minamo-core/audio/voice/ja/n7.mp3":"0cbd53130b","../minamo-core/audio/voice/ja/n8.mp3":"130dbdffab","../minamo-core/audio/voice/ja/n9.mp3":"a8325a1f6f","../minamo-core/audio/voice/ja/out1.mp3":"fe41e2f5b5","../minamo-core/audio/voice/ja/out2.mp3":"30e495cadf","../minamo-core/audio/voice/ja/pause.mp3":"c18d0930d8","../minamo-core/audio/voice/ja/prep.mp3":"138e6fe3e1","../minamo-core/audio/voice/ja/setup.mp3":"2604d7da79","../minamo-core/audio/voice/ja/t06.mp3":"1b455634f3","../minamo-core/audio/voice/ja/z00.mp3":"86cbca4469","../minamo-core/audio/voice/ja/z01.mp3":"b1ddae0ef8","../minamo-core/audio/voice/ja/z02.mp3":"7eea646ae5","../minamo-core/audio/voice/ja/z03.mp3":"7dc4743aa2","../minamo-core/audio/voice/ja/z10.mp3":"a8bd25be0d","../minamo-core/audio/voice/ja/z11.mp3":"5dcb85e9e3","../minamo-core/audio/voice/ja/z12.mp3":"49b5b20499","../minamo-core/audio/voice/ja/z13.mp3":"98a98cf17e","../minamo-core/audio/voice/ja/z14.mp3":"a5c074d313","../minamo-core/audio/voice/ja/z15.mp3":"58e3195496","../minamo-core/audio/voice/ja/z16.mp3":"47afcd5f05","../minamo-core/audio/voice/ja/z17.mp3":"97a0a26ae7","../minamo-core/audio/voice/ja/z18.mp3":"dd66a9acd9","../minamo-core/audio/voice/ja/z19.mp3":"06012a3dca","../minamo-core/audio/voice/ja/z1a.mp3":"39acf734de","../minamo-core/audio/voice/ja/z20.mp3":"537728cc22","../minamo-core/audio/voice/ja/z21.mp3":"7bae419cdf","../minamo-core/audio/voice/ja/z22.mp3":"d62145fc29","../minamo-core/audio/voice/ja/z30.mp3":"c7c9d3458c","../minamo-core/audio/voice/ja/z31.mp3":"d34d3d7831","../minamo-core/audio/voice/ja/z32.mp3":"e9a308c915","../minamo-core/audio/voice/ja/z40.mp3":"4e5d38cddf","../minamo-core/audio/voice/ja/z41.mp3":"99d8c6ace2","../minamo-core/audio/voice/ja/z42.mp3":"3fea48903a","../minamo-core/audio/voice/ja/z43.mp3":"8bc01f70d4","../minamo-core/audio/voice/ja/z44.mp3":"9778c82ad4","../minamo-core/audio/voice/ja/z45.mp3":"d2dab04fef","../minamo-core/audio/voice/ja/z46.mp3":"751ce395ad","../minamo-core/audio/voice/ja/z47.mp3":"136e5f403a","../minamo-core/audio/voice/ja/z50.mp3":"30f38d3730","../minamo-core/audio/voice/ja/z51.mp3":"2a0ea733ed","../minamo-core/audio/voice/ja/z52.mp3":"4989e95b6f","../minamo-core/audio/voice/ja/z90.mp3":"9c7f03a8cf","../minamo-core/audio/voice/ja/z91.mp3":"06a4962fbd","../minamo-core/audio/voice/ja/z92.mp3":"ae2b753e0b","../minamo-core/audio/voice/ja/z93.mp3":"008decfc6f","../minamo-core/img/maru-400.woff2":"a9951e446c","../minamo-core/img/maru-500.woff2":"3e0cbaeaaa","../minamo-core/js/audio.js":"78731ebe2e","../minamo-core/js/data/blocks.js":"e5661a9bfe","../minamo-core/js/data/calm.js":"91ec74f97e","../minamo-core/js/data/kit.js":"f799a4cb49","../minamo-core/js/data/lines.js":"3e9a469e4d","../minamo-core/js/data/lines_calm.js":"93c440f5cc","../minamo-core/js/data/lines_pilates.js":"606015f590","../minamo-core/js/data/lines_qigong.js":"a9ac2934ac","../minamo-core/js/data/lines_taichi.js":"23dc2f782c","../minamo-core/js/data/mirror.js":"d7c3289eee","../minamo-core/js/data/pilates.js":"fc313ef212","../minamo-core/js/data/poses.js":"d349a3989b","../minamo-core/js/data/poses_pilates.js":"320fbbdcf9","../minamo-core/js/data/poses_qigong.js":"2411643f16","../minamo-core/js/data/poses_taichi.js":"abe37f3e01","../minamo-core/js/data/programs.js":"ce1cc706fd","../minamo-core/js/data/qigong.js":"4bebed10ca","../minamo-core/js/data/taichi.js":"9f8a0afd73","../minamo-core/js/guide.js":"31a1306eb0","../minamo-core/js/i18n.js":"7176775493","../minamo-core/js/main.js":"4079066f6b","../minamo-core/js/places.js":"8051be2fb9","../minamo-core/js/places/grove.js":"9824d3ab64","../minamo-core/js/places/peak.js":"e5079568c3","../minamo-core/js/places/sea.js":"31d6b5110f","../minamo-core/js/places/stars.js":"74afdbde56","../minamo-core/js/pwa.js":"9c335086dd","../minamo-core/js/rig.js":"1180da1a13","../minamo-core/js/session.js":"1a1c4d5f8d","../minamo-core/js/teacher.js":"adead6e1be","../minamo-core/js/ui.js":"0814943a39","../minamo-core/js/vendor/jsm/loaders/GLTFLoader.js":"9693817117","../minamo-core/js/vendor/jsm/utils/BufferGeometryUtils.js":"c31175bf8a","../minamo-core/js/vendor/jsm/utils/SkeletonUtils.js":"a4c7861cc8","../minamo-core/js/vendor/three-vrm/three-vrm.module.js":"7184ddc45b","../minamo-core/js/vendor/three/three.core.js":"69f5f43481","../minamo-core/js/vendor/three/three.module.min.js":"e0061074b3","../minamo-core/js/world.js":"0120925382","../minamo-core/models/haru.vrm":"90deb00eba"};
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
