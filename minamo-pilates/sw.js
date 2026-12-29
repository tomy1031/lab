// 潮風のピラティス — service worker：一度 開けば、あとは ネットが なくても 動く（PWA）。
// このファイルは minamo-core/tools/build_apps.mjs が 書き出す。直すのは minamo-core/tools/sw.template.js。
//
// FILES: { ファイル: 中身の しるし（SHA-1 の はじめ 10 文字） }。中身が ひとつでも 変わると VERSION が 変わり、
// 新しい 版が 全部 そろってから 入れかわる。変わっていない ファイルは、前の 版や ほかの Minamo アプリの 分を つかい回す。

const VERSION = '5c9963f85c89';
const PREFIX = 'minamo-pilates-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const CORE = new URL('../minamo-core/', SCOPE).href;
const INDEX = new URL('index.html', SCOPE).href;
const HASH = {"index.html":"29c8f09868","manifest.webmanifest":"75b32d6afb","manifest.en.webmanifest":"c365c54a76","img/apple-touch-icon.png":"87a651a277","img/icon-192.png":"882d98f87d","img/icon-512.png":"4037004464","img/icon-maskable-512.png":"8cf87c032a","../minamo-core/CREDITS.txt":"215abbb0ac","../minamo-core/audio/music/birds.mp3":"1b277306eb","../minamo-core/audio/music/kalimba.mp3":"4799189aeb","../minamo-core/audio/music/lobby.mp3":"de6cd4208f","../minamo-core/audio/music/morning.mp3":"2c5bb70414","../minamo-core/audio/music/summer-night.mp3":"e5e1d0578f","../minamo-core/audio/music/wind.mp3":"477bbf70a4","../minamo-core/audio/voice/en/c04.mp3":"b58b939858","../minamo-core/audio/voice/en/c05.mp3":"91efd6e6e5","../minamo-core/audio/voice/en/c06.mp3":"30e51f9402","../minamo-core/audio/voice/en/c07.mp3":"9cb82a5407","../minamo-core/audio/voice/en/c08.mp3":"b80f704c42","../minamo-core/audio/voice/en/c09.mp3":"d2ff57ed4c","../minamo-core/audio/voice/en/c16.mp3":"e709625122","../minamo-core/audio/voice/en/center.mp3":"dc07e7005e","../minamo-core/audio/voice/en/good.mp3":"3648097c74","../minamo-core/audio/voice/en/in1.mp3":"453adde677","../minamo-core/audio/voice/en/in2.mp3":"90cc151325","../minamo-core/audio/voice/en/k2.mp3":"c848117e93","../minamo-core/audio/voice/en/k3.mp3":"030575c67f","../minamo-core/audio/voice/en/k4.mp3":"338ecde178","../minamo-core/audio/voice/en/k6.mp3":"8b7ed05d5c","../minamo-core/audio/voice/en/last.mp3":"76d23ded4a","../minamo-core/audio/voice/en/out1.mp3":"fdd84080fc","../minamo-core/audio/voice/en/out2.mp3":"e2b6117556","../minamo-core/audio/voice/en/p00.mp3":"1fc05dc2e9","../minamo-core/audio/voice/en/p01.mp3":"296b348d8f","../minamo-core/audio/voice/en/p02.mp3":"4bd8a9cfeb","../minamo-core/audio/voice/en/p03.mp3":"2e0d2e78ae","../minamo-core/audio/voice/en/p04.mp3":"94dd9be1c9","../minamo-core/audio/voice/en/p06.mp3":"0b32c78953","../minamo-core/audio/voice/en/p10.mp3":"6999f065bf","../minamo-core/audio/voice/en/p11.mp3":"ef74c6acd1","../minamo-core/audio/voice/en/p12.mp3":"67b7e9bd58","../minamo-core/audio/voice/en/p20.mp3":"53aa88b526","../minamo-core/audio/voice/en/p21.mp3":"921eb47acd","../minamo-core/audio/voice/en/p22.mp3":"cbea059a69","../minamo-core/audio/voice/en/p30.mp3":"49492e1d06","../minamo-core/audio/voice/en/p31.mp3":"3fedfd3cbf","../minamo-core/audio/voice/en/p32.mp3":"c0c0688f92","../minamo-core/audio/voice/en/p33.mp3":"ec968416cb","../minamo-core/audio/voice/en/p34.mp3":"2f8c254b57","../minamo-core/audio/voice/en/p40.mp3":"b5eac34409","../minamo-core/audio/voice/en/p41.mp3":"3821b1cf7d","../minamo-core/audio/voice/en/p42.mp3":"22a01e8b4a","../minamo-core/audio/voice/en/p50.mp3":"51b196a04f","../minamo-core/audio/voice/en/p51.mp3":"a8c057ba74","../minamo-core/audio/voice/en/p52.mp3":"6bedea7fe8","../minamo-core/audio/voice/en/p60.mp3":"3b8f373a98","../minamo-core/audio/voice/en/p61.mp3":"65dff5358f","../minamo-core/audio/voice/en/p62.mp3":"aafe0330b4","../minamo-core/audio/voice/en/p70.mp3":"db2412f9df","../minamo-core/audio/voice/en/p71.mp3":"92f1a6a297","../minamo-core/audio/voice/en/p72.mp3":"ef2b13f071","../minamo-core/audio/voice/en/p80.mp3":"76e2237723","../minamo-core/audio/voice/en/p81.mp3":"9ed701c9cc","../minamo-core/audio/voice/en/p82.mp3":"9d92e18632","../minamo-core/audio/voice/en/p84.mp3":"e555127756","../minamo-core/audio/voice/en/p85.mp3":"7375ada3ad","../minamo-core/audio/voice/en/p91.mp3":"e9ccdb65e6","../minamo-core/audio/voice/en/p92.mp3":"bc33d4f598","../minamo-core/audio/voice/en/p93.mp3":"687b820267","../minamo-core/audio/voice/en/pa0.mp3":"6bd417440d","../minamo-core/audio/voice/en/pa1.mp3":"870a466826","../minamo-core/audio/voice/en/pa2.mp3":"44d0508206","../minamo-core/audio/voice/en/pause.mp3":"8568a8a98d","../minamo-core/audio/voice/en/pb0.mp3":"17d57b380c","../minamo-core/audio/voice/en/pb1.mp3":"5018410f11","../minamo-core/audio/voice/en/pb2.mp3":"8b39df49f1","../minamo-core/audio/voice/en/pb3.mp3":"f7be48b04a","../minamo-core/audio/voice/en/pc0.mp3":"8edd3a08b0","../minamo-core/audio/voice/en/pc1.mp3":"ca9619201d","../minamo-core/audio/voice/en/pc2.mp3":"6a1611417a","../minamo-core/audio/voice/en/pd0.mp3":"f88a9da5fe","../minamo-core/audio/voice/en/pd1.mp3":"be7efeec60","../minamo-core/audio/voice/en/pe0.mp3":"df281cb7b7","../minamo-core/audio/voice/en/pe1.mp3":"d2e0456559","../minamo-core/audio/voice/en/pf1.mp3":"cde9836b90","../minamo-core/audio/voice/en/pf2.mp3":"c88ba79a53","../minamo-core/audio/voice/en/pf3.mp3":"919a117982","../minamo-core/audio/voice/en/pg1.mp3":"8567ebce07","../minamo-core/audio/voice/en/pg2.mp3":"77437d8c92","../minamo-core/audio/voice/en/pg3.mp3":"9452296391","../minamo-core/audio/voice/en/prep.mp3":"69c9a22f8d","../minamo-core/audio/voice/en/setup.mp3":"ea1c106016","../minamo-core/audio/voice/en/t03.mp3":"28d6700aad","../minamo-core/audio/voice/en/t05.mp3":"fbbb941f77","../minamo-core/audio/voice/en/t06.mp3":"47961ce448","../minamo-core/audio/voice/en/t07.mp3":"263578690c","../minamo-core/audio/voice/index.json":"80c6b7d329","../minamo-core/audio/voice/ja/c04.mp3":"412f42e02e","../minamo-core/audio/voice/ja/c05.mp3":"d3f15f6d23","../minamo-core/audio/voice/ja/c06.mp3":"fb32762c19","../minamo-core/audio/voice/ja/c07.mp3":"bfd4130267","../minamo-core/audio/voice/ja/c08.mp3":"d1c5fe548a","../minamo-core/audio/voice/ja/c09.mp3":"5c63eff05e","../minamo-core/audio/voice/ja/c16.mp3":"d5af51b3af","../minamo-core/audio/voice/ja/center.mp3":"cff15a3062","../minamo-core/audio/voice/ja/good.mp3":"89426c7f25","../minamo-core/audio/voice/ja/in1.mp3":"6ec16fa04e","../minamo-core/audio/voice/ja/in2.mp3":"53188a2c8c","../minamo-core/audio/voice/ja/k2.mp3":"5c181f0545","../minamo-core/audio/voice/ja/k3.mp3":"ceb70f28df","../minamo-core/audio/voice/ja/k4.mp3":"1a99a50885","../minamo-core/audio/voice/ja/k6.mp3":"d799d0fa0a","../minamo-core/audio/voice/ja/last.mp3":"2aa05cb6de","../minamo-core/audio/voice/ja/out1.mp3":"fe41e2f5b5","../minamo-core/audio/voice/ja/out2.mp3":"30e495cadf","../minamo-core/audio/voice/ja/p00.mp3":"d36ee1f4bb","../minamo-core/audio/voice/ja/p01.mp3":"f64d28b71c","../minamo-core/audio/voice/ja/p02.mp3":"aebdf50c76","../minamo-core/audio/voice/ja/p03.mp3":"ac2072dd4a","../minamo-core/audio/voice/ja/p04.mp3":"10978c1507","../minamo-core/audio/voice/ja/p06.mp3":"1ed8e98574","../minamo-core/audio/voice/ja/p10.mp3":"073cc0b24b","../minamo-core/audio/voice/ja/p11.mp3":"8f9078dfd8","../minamo-core/audio/voice/ja/p12.mp3":"eed4e33f0c","../minamo-core/audio/voice/ja/p20.mp3":"afa60f4f41","../minamo-core/audio/voice/ja/p21.mp3":"3f7adc0be5","../minamo-core/audio/voice/ja/p22.mp3":"079c6f52e2","../minamo-core/audio/voice/ja/p30.mp3":"058bf3955a","../minamo-core/audio/voice/ja/p31.mp3":"d1a77f295d","../minamo-core/audio/voice/ja/p32.mp3":"cd736ebf44","../minamo-core/audio/voice/ja/p33.mp3":"066d13f56a","../minamo-core/audio/voice/ja/p34.mp3":"c4a92eb3be","../minamo-core/audio/voice/ja/p40.mp3":"3acbf3434a","../minamo-core/audio/voice/ja/p41.mp3":"f051decb9a","../minamo-core/audio/voice/ja/p42.mp3":"bb9d2022c2","../minamo-core/audio/voice/ja/p50.mp3":"50a0bd0e7f","../minamo-core/audio/voice/ja/p51.mp3":"61fe3cc43c","../minamo-core/audio/voice/ja/p52.mp3":"14a46bf5a3","../minamo-core/audio/voice/ja/p60.mp3":"61baf04269","../minamo-core/audio/voice/ja/p61.mp3":"2abe8aa513","../minamo-core/audio/voice/ja/p62.mp3":"da55bbfe8a","../minamo-core/audio/voice/ja/p70.mp3":"b96e7727be","../minamo-core/audio/voice/ja/p71.mp3":"c54c0b5dd7","../minamo-core/audio/voice/ja/p72.mp3":"852695b696","../minamo-core/audio/voice/ja/p80.mp3":"af74888776","../minamo-core/audio/voice/ja/p81.mp3":"bee0b27491","../minamo-core/audio/voice/ja/p82.mp3":"9e9bed4952","../minamo-core/audio/voice/ja/p84.mp3":"e9fad4efb5","../minamo-core/audio/voice/ja/p85.mp3":"bfbbbea811","../minamo-core/audio/voice/ja/p91.mp3":"ff537306ed","../minamo-core/audio/voice/ja/p92.mp3":"36c7886d8b","../minamo-core/audio/voice/ja/p93.mp3":"6bf880fcd5","../minamo-core/audio/voice/ja/pa0.mp3":"037677089d","../minamo-core/audio/voice/ja/pa1.mp3":"7702212aa3","../minamo-core/audio/voice/ja/pa2.mp3":"67b0a03554","../minamo-core/audio/voice/ja/pause.mp3":"c18d0930d8","../minamo-core/audio/voice/ja/pb0.mp3":"38f60bd7cb","../minamo-core/audio/voice/ja/pb1.mp3":"46600558ff","../minamo-core/audio/voice/ja/pb2.mp3":"0510f1871c","../minamo-core/audio/voice/ja/pb3.mp3":"79436a477e","../minamo-core/audio/voice/ja/pc0.mp3":"27eb6fd879","../minamo-core/audio/voice/ja/pc1.mp3":"9553da7d5f","../minamo-core/audio/voice/ja/pc2.mp3":"b087603296","../minamo-core/audio/voice/ja/pd0.mp3":"92bed002f6","../minamo-core/audio/voice/ja/pd1.mp3":"92f0fcc10a","../minamo-core/audio/voice/ja/pe0.mp3":"396ef3d3e5","../minamo-core/audio/voice/ja/pe1.mp3":"5dfd46a596","../minamo-core/audio/voice/ja/pf1.mp3":"c033b187d8","../minamo-core/audio/voice/ja/pf2.mp3":"4758c235e6","../minamo-core/audio/voice/ja/pf3.mp3":"7857c36804","../minamo-core/audio/voice/ja/pg1.mp3":"038f0ee59e","../minamo-core/audio/voice/ja/pg2.mp3":"429e11b855","../minamo-core/audio/voice/ja/pg3.mp3":"21fc8fc338","../minamo-core/audio/voice/ja/prep.mp3":"138e6fe3e1","../minamo-core/audio/voice/ja/setup.mp3":"2604d7da79","../minamo-core/audio/voice/ja/t03.mp3":"2d0cb514ad","../minamo-core/audio/voice/ja/t05.mp3":"f6bdab6607","../minamo-core/audio/voice/ja/t06.mp3":"1b455634f3","../minamo-core/audio/voice/ja/t07.mp3":"6d378e5cdd","../minamo-core/img/maru-400.woff2":"a9951e446c","../minamo-core/img/maru-500.woff2":"3e0cbaeaaa","../minamo-core/js/audio.js":"78731ebe2e","../minamo-core/js/data/blocks.js":"e5661a9bfe","../minamo-core/js/data/calm.js":"91ec74f97e","../minamo-core/js/data/kit.js":"f799a4cb49","../minamo-core/js/data/lines.js":"3e9a469e4d","../minamo-core/js/data/lines_calm.js":"93c440f5cc","../minamo-core/js/data/lines_pilates.js":"606015f590","../minamo-core/js/data/lines_qigong.js":"a9ac2934ac","../minamo-core/js/data/lines_taichi.js":"23dc2f782c","../minamo-core/js/data/mirror.js":"d7c3289eee","../minamo-core/js/data/pilates.js":"fc313ef212","../minamo-core/js/data/poses.js":"d349a3989b","../minamo-core/js/data/poses_pilates.js":"320fbbdcf9","../minamo-core/js/data/poses_qigong.js":"2411643f16","../minamo-core/js/data/poses_taichi.js":"abe37f3e01","../minamo-core/js/data/programs.js":"ce1cc706fd","../minamo-core/js/data/qigong.js":"4bebed10ca","../minamo-core/js/data/taichi.js":"9f8a0afd73","../minamo-core/js/guide.js":"31a1306eb0","../minamo-core/js/i18n.js":"7176775493","../minamo-core/js/main.js":"4079066f6b","../minamo-core/js/places.js":"8051be2fb9","../minamo-core/js/places/grove.js":"9824d3ab64","../minamo-core/js/places/peak.js":"e5079568c3","../minamo-core/js/places/sea.js":"31d6b5110f","../minamo-core/js/places/stars.js":"74afdbde56","../minamo-core/js/pwa.js":"9c335086dd","../minamo-core/js/rig.js":"1180da1a13","../minamo-core/js/session.js":"1a1c4d5f8d","../minamo-core/js/teacher.js":"adead6e1be","../minamo-core/js/ui.js":"0814943a39","../minamo-core/js/vendor/jsm/loaders/GLTFLoader.js":"9693817117","../minamo-core/js/vendor/jsm/utils/BufferGeometryUtils.js":"c31175bf8a","../minamo-core/js/vendor/jsm/utils/SkeletonUtils.js":"a4c7861cc8","../minamo-core/js/vendor/three-vrm/three-vrm.module.js":"7184ddc45b","../minamo-core/js/vendor/three/three.core.js":"69f5f43481","../minamo-core/js/vendor/three/three.module.min.js":"e0061074b3","../minamo-core/js/world.js":"0120925382","../minamo-core/models/haru.vrm":"90deb00eba"};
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
