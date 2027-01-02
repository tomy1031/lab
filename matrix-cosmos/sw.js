// sw.js — offline cache for THE MATRIX: COSMOS
const BUILD = 'd6d11dbad7eb';
const CACHE = `matrix-cosmos-${BUILD}`;
const PRECACHE = ["./","js/assets.js","js/audio.js","js/hud3d.js","js/kit.js","js/main.js","js/matrixEnv.js","js/physics.js","js/realms/awakening.js","js/realms/dimensions.js","js/realms/gravity.js","js/realms/headless.js","js/realms/lightspeed.js","js/realms/noos.js","js/realms/noosOverview.js","js/realms/quantum.js","js/realms/strings.js","js/vendor/loaders/GLTFLoader.js","js/vendor/three.LICENSE","js/vendor/three.module.min.js","js/vendor/utils/BufferGeometryUtils.js","js/vendor/utils/SkeletonUtils.js","js/xrInput.js","manifest.webmanifest","models/CREDITS.md","models/adult.glb","models/apple.glb","models/apple_tree.glb","models/bench.glb","models/boat.glb","models/bus.glb","models/chest.glb","models/child.glb","models/clock_tower.glb","models/cup.glb","models/elder.glb","models/fox.glb","models/harp.glb","models/house.glb","models/lamp.glb","models/lighthouse.glb","models/mirror.glb","models/owl.glb","models/sapling.glb","models/table.glb","models/windmill.glb"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('matrix-cosmos-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) {
        const clone = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, clone));
      }
      return res;
    }))
  );
});
