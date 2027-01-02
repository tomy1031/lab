// sw.js — offline cache for SPIN TABLE (tools/bundle.mjs fills in the build id and the file list)
const BUILD = '297fba6a11bd';
const CACHE = `spin-table-${BUILD}`;
const PRECACHE = ["./","js/ai.js","js/assist.js","js/audio.js","js/avatar.js","js/ballview.js","js/coach.js","js/config.js","js/figure.js","js/game.js","js/hands.js","js/hud.js","js/input.js","js/main.js","js/menu.js","js/paddle.js","js/paddlemesh.js","js/physics.js","js/planner.js","js/planworker.js","js/rig.js","js/rules.js","js/settings.js","js/shot.js","js/sim.js","js/vendor/three.core.js","js/vendor/three.module.min.js","js/vrmenu.js","js/world.js","manifest.webmanifest"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('spin-table-') && k !== CACHE).map((k) => caches.delete(k))))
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
