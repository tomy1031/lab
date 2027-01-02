// sw.js — Service Worker for KHMER GT (PWA installable + offline play on PC, mobile & Meta Quest 3S)
// In published builds, tools/bundle.mjs injects the content-hash build id and precache asset list below.
// Everything the game needs is served from its own origin (three.js, MediaPipe hand tracking + model, Orbitron font are
// vendored under js/vendor and css/fonts), so after one online visit the game starts and plays with no network.
// - install : the app shell is cached atomically; the large files (MediaPipe wasm, hand model) are cached one by one,
//             so one that fails to download does not fail the install (it is cached when first used instead).
const BUILD = '35b60a3abc31';
const PRECACHE = ["./","css/fonts/orbitron-latin-600-normal.woff2","css/fonts/orbitron-latin-800-normal.woff2","css/fonts/orbitron-latin-900-normal.woff2","css/style.css","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","img/icon.svg","index.html","js/car/ai.js","js/car/model.js","js/car/physics.js","js/data/cars.js","js/data/courses.js","js/engine/audio.js","js/engine/gesture-math.js","js/engine/hands.js","js/engine/haptics.js","js/engine/input.js","js/engine/particles.js","js/engine/renderer.js","js/engine/textures.js","js/main.js","js/race/camera.js","js/race/guide.js","js/race/race.js","js/race/records.js","js/track/builder.js","js/track/scenery.js","js/track/spline.js","js/track/terrain.js","js/ui/hud.js","js/ui/menu.js","js/vendor/mediapipe/hand_landmarker.task","js/vendor/mediapipe/vision_bundle.mjs","js/vendor/mediapipe/wasm/vision_wasm_internal.js","js/vendor/mediapipe/wasm/vision_wasm_internal.wasm","js/vendor/three/addons/utils/BufferGeometryUtils.js","js/vendor/three/three.core.js","js/vendor/three/three.module.js","js/vr/cockpit.js","js/vr/vrinput.js","js/vr/vrpanel.js","js/vr/xr.js","manifest.webmanifest"];
const CACHE = `khmergt-${BUILD}`;
const isLarge = (u) => /\.(wasm|task)$/.test(u);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const list = Array.isArray(PRECACHE) ? PRECACHE : ['./', 'index.html', 'manifest.webmanifest'];
    await cache.addAll(list.filter((u) => !isLarge(u)).map((u) => new Request(u, { cache: 'reload' })));
    for (const u of list.filter(isLarge)) {
      try {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (res.ok) await cache.put(u, res);
      } catch { /* fetched (and cached) on first use instead */ }
    }
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('khmergt-') && k !== CACHE) { // incl. the old khmergt-cdn-v1 runtime cache
        await caches.delete(k);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Same-origin game assets: Cache-first for instant startup & full offline support
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = req.mode === 'navigate'
        ? (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./'))
        : await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        return (req.mode === 'navigate' && (await cache.match('./'))) || Response.error();
      }
    })());
  }
});
