// sw.js — offline cache for Project ZEN (tools/bundle.mjs fills in the build id and the file list)
const BUILD = '8b0bbc12a86c';
const CACHE = `project-zen-${BUILD}`;
const PRECACHE = ["./","docs/DESIGN.md","fonts/OFL-ZenKakuGothicNew.txt","fonts/OFL-ZenOldMincho.txt","fonts/chars.txt","fonts/gothic-500.woff2","fonts/mincho-700.woff2","fonts/mincho-900.woff2","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","js/audio/engine.js","js/audio/music.js","js/audio/sfx.js","js/config.js","js/enemy/rig.js","js/enemy/shards.js","js/feel/haptics.js","js/feel/hitstop.js","js/game/figure.js","js/game/parts.js","js/game/recorder.js","js/game/scenes.js","js/game/self.js","js/game/title.js","js/gfx/bamboo.js","js/gfx/fx.js","js/gfx/materials.js","js/gfx/models.js","js/gfx/onedraw.js","js/gfx/setpieces.js","js/gfx/shadow.js","js/gfx/shape.js","js/gfx/worlds.js","js/input/desktop.js","js/input/hand-pose.js","js/input/hands.js","js/main.js","js/objects/items.js","js/objects/weapon-mesh.js","js/rng.js","js/time.js","js/vendor/three.module.min.js","manifest.webmanifest","models/CREDITS.md","models/zen.bin","models/zen.json"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('project-zen-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // the page itself: network first (a new build), the cache when offline
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((res) => { const c = res.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); return res; }).catch(() => caches.match(e.request).then((r) => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); }
    return res;
  })));
});
