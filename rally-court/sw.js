// sw.js — offline cache for RALLY COURT (tools/bundle.mjs fills in the build id and the file list)
const BUILD = '0b71ab18143e';
const CACHE = `rally-court-${BUILD}`;
const PRECACHE = ["./","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","js/ai.js","js/arm.js","js/audio.js","js/avatar.js","js/ballview.js","js/config.js","js/desktop.js","js/fparms.js","js/game.js","js/guide.js","js/hitfx.js","js/hud.js","js/input.js","js/main.js","js/menu.js","js/motion.js","js/physics.js","js/player.js","js/predict.js","js/racket.js","js/rules.js","js/settings.js","js/sim.js","js/solver.js","js/steps.js","js/stroke.js","js/vendor/addons/geometries/RoundedBoxGeometry.js","js/vendor/addons/utils/BufferGeometryUtils.js","js/vendor/three.core.js","js/vendor/three.module.js","js/vrmenu.js","js/world.js","manifest.webmanifest"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('rally-court-') && k !== CACHE).map((k) => caches.delete(k))))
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
