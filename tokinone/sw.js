// トキノネ — service worker：一度 開けば、あとは ネットが なくても 動く。
//
// VERSION と FILES は `node tools/files.mjs` が 書きかえる（ファイルを 足した・直した ときは もう一度）。
// 新しい VERSION は 全部 そろってから 古い ものと 入れかわる。しくみは ouchi-kenkoku/sw.js と 同じ。

const VERSION = 'f85280457d30'; // @version
const PREFIX = 'tokinone-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const INDEX = new URL('index.html', SCOPE).href;
const FILES = ["index.html","manifest.webmanifest","assets/char/baba.bin","assets/char/baba.json","assets/char/baba.webp","assets/char/boy.bin","assets/char/boy.json","assets/char/boy.webp","assets/char/chichi.bin","assets/char/chichi.json","assets/char/chichi.webp","assets/char/elsie.bin","assets/char/elsie.json","assets/char/elsie.webp","assets/char/girl.bin","assets/char/girl.json","assets/char/girl.webp","assets/char/gran.bin","assets/char/gran.json","assets/char/gran.webp","assets/char/hands.json","assets/char/johan.bin","assets/char/johan.json","assets/char/johan.webp","assets/char/johand.bin","assets/char/johand.json","assets/char/johand.webp","assets/char/johanold.bin","assets/char/johanold.json","assets/char/johanold.webp","assets/char/kid.bin","assets/char/kid.json","assets/char/kid.webp","assets/char/king.bin","assets/char/king.json","assets/char/king.webp","assets/char/maid.bin","assets/char/maid.json","assets/char/maid.webp","assets/char/man.bin","assets/char/man.json","assets/char/man.webp","assets/char/man2.bin","assets/char/man2.json","assets/char/man2.webp","assets/char/merchant.bin","assets/char/merchant.json","assets/char/merchant.webp","assets/char/mia.bin","assets/char/mia.json","assets/char/mia.webp","assets/char/nagi.bin","assets/char/nagi.json","assets/char/nagi.webp","assets/char/nagiold.bin","assets/char/nagiold.json","assets/char/nagiold.webp","assets/char/ordo.bin","assets/char/ordo.json","assets/char/ordo.webp","assets/char/post.bin","assets/char/post.json","assets/char/post.webp","assets/char/roi.bin","assets/char/roi.json","assets/char/roi.webp","assets/char/soldier.bin","assets/char/soldier.json","assets/char/soldier.webp","assets/char/soldierb.bin","assets/char/soldierb.json","assets/char/soldierb.webp","assets/char/soldierc.bin","assets/char/soldierc.json","assets/char/soldierc.webp","assets/char/tosan.bin","assets/char/tosan.json","assets/char/tosan.webp","assets/char/woman.bin","assets/char/woman.json","assets/char/woman.webp","assets/char/woman2.bin","assets/char/woman2.json","assets/char/woman2.webp","assets/mon/mon.bin","assets/mon/mon.json","assets/prop/big.bin","assets/prop/big.json","assets/prop/big.webp","assets/prop/gear.bin","assets/prop/gear.json","assets/prop/gear.webp","assets/prop/in.bin","assets/prop/in.json","assets/prop/in.webp","assets/prop/out.bin","assets/prop/out.json","assets/prop/out.webp","assets/prop/rock.bin","assets/prop/rock.json","assets/prop/rock.webp","assets/prop/rock_nor.webp","assets/sky/dawn.webp","assets/sky/dusk.webp","assets/sky/gray.webp","assets/sky/morning.webp","assets/sky/now.webp","assets/sky/sky.json","assets/sky/stars.webp","assets/sky/sunny.webp","assets/sky/war.webp","assets/tex/ash.webp","assets/tex/bark.webp","assets/tex/brick.webp","assets/tex/cobble.webp","assets/tex/cobble_n.webp","assets/tex/dry.webp","assets/tex/floor.webp","assets/tex/grass.webp","assets/tex/leaf.webp","assets/tex/marble.webp","assets/tex/mossrock.webp","assets/tex/path.webp","assets/tex/plank.webp","assets/tex/plank_n.webp","assets/tex/plaster.webp","assets/tex/plaster_n.webp","assets/tex/rock.webp","assets/tex/sand.webp","assets/tex/shingle.webp","assets/tex/shingle_n.webp","assets/tex/slate.webp","assets/tex/slate_n.webp","assets/tex/snow.webp","assets/tex/stone.webp","assets/tex/stone_n.webp","assets/tex/tex.json","assets/tex/thatch.webp","assets/tex/thatch_n.webp","assets/tex/tile.webp","assets/tex/tile_n.webp","assets/tex/timber.webp","assets/tree/birch.bin","assets/tree/birch.json","assets/tree/birch.webp","assets/tree/birch_bark.webp","assets/tree/elm.bin","assets/tree/elm.json","assets/tree/elm.webp","assets/tree/elm_bark.webp","assets/tree/fir.bin","assets/tree/fir.json","assets/tree/fir.webp","assets/tree/fir_bark.webp","assets/tree/oak.bin","assets/tree/oak.json","assets/tree/oak.webp","assets/tree/oak_bark.webp","assets/tree/plants.json","assets/tree/plants.webp","audio/battle.mp3","audio/boss.mp3","audio/camp.mp3","audio/cave.mp3","audio/dawn.mp3","audio/ending.mp3","audio/eve.mp3","audio/farewell.mp3","audio/field.mp3","audio/final.mp3","audio/final2.mp3","audio/gray.mp3","audio/home.mp3","audio/hope.mp3","audio/memory.mp3","audio/mia.mp3","audio/moku.mp3","audio/port.mp3","audio/sea.mp3","audio/sixty.mp3","audio/snow.mp3","audio/still.mp3","audio/theme.mp3","audio/tower.mp3","audio/village.mp3","audio/war.mp3","audio/wood.mp3","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","img/kaisei-700.woff2","img/key-p.webp","img/key.webp","img/logo.svg","img/maru-500.woff2","img/maru-700.woff2","img/ogp.jpg","js/core/gfx.js","js/core/util.js","js/game/audio.js","js/game/director.js","js/game/fx.js","js/game/game.js","js/game/moku.js","js/game/monsters.js","js/game/person.js","js/game/player.js","js/game/toon.js","js/game/ui.js","js/main.js","js/story/bosses.js","js/story/ch0.js","js/story/ch1.js","js/story/ch2.js","js/story/ch3.js","js/story/ch4.js","js/story/diary.js","js/story/end.js","js/story/fin.js","js/story/folk.js","js/story/gim.js","js/story/kami.js","js/story/lib.js","js/story/mail.js","js/story/more.js","js/story/mount.js","js/story/road60.js","js/story/sea.js","js/story/stage.js","js/story/story.js","js/story/wood.js","js/title.js","js/vendor/three/three.core.js","js/vendor/three/three.module.min.js","js/world/collide.js","js/world/critters.js","js/world/dungeon.js","js/world/eras.js","js/world/flora.js","js/world/index.js","js/world/kit.js","js/world/land.js","js/world/map.js","js/world/places.js","js/world/town.js"]; // @files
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
      console.warn('[tokinone sw] not cached:', file, e && e.message);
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
      console.warn('[tokinone sw] background update skipped:', e && e.message);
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
