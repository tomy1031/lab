// sw.js — offline cache for Project ZEN (tools/bundle.mjs fills in the build id and the file list)
const BUILD = '8917f7ce95fa';
const CACHE = `project-zen-${BUILD}`;
const PRECACHE = ["./","docs/DESIGN.md","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","js/audio/engine.js","js/audio/sfx.js","js/combat/defense.js","js/combat/fight.js","js/combat/gauges.js","js/combat/strike.js","js/config.js","js/debug.js","js/enemy/ai.js","js/enemy/moves.js","js/enemy/rig.js","js/feel/haptics.js","js/feel/hitstop.js","js/gfx/dojo.js","js/gfx/fx.js","js/gfx/materials.js","js/gfx/textures.js","js/input/desktop.js","js/input/hand-pose.js","js/input/hands.js","js/main.js","js/objects/items.js","js/rng.js","js/stages.js","js/time.js","js/ui/scroll.js","js/ui/wrist.js","js/vendor/three.module.min.js","manifest.webmanifest"];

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
