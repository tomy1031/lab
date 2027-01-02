// sw.js — Offline PWA Service Worker for もふもふクラフトVR (filled by tools/bundle.mjs).
const BUILD = 'bcd6e93437e9';
const PRECACHE = ["./","manifest.webmanifest","css/app.css","js/core/audio.js","js/core/constants.js","js/core/i18n.js","js/core/state.js","js/core/story.js","js/entities/residents.js","js/main.js","js/systems/building.js","js/systems/crafting.js","js/systems/farming.js","js/ui/hud.js","js/ui/icons.js","js/vendor/three.core.js","js/vendor/three.module.min.js","js/world/blocks.js","js/world/bloom.js","js/world/blueprint.js","js/world/bridges.js","js/world/fx.js","js/world/guidance.js","js/world/islands.js","js/world/look.js","js/world/plush.js","js/world/renderer.js","js/world/sky.js","js/world/textures.js","js/world/voxel.js","js/xr/rig.js","js/xr/storyPanel.js","js/xr/wristMenu.js","img/apple-touch-icon.png","img/guide/howto.jpg","img/guide/world.jpg","img/icon-192.png","img/icon-512.png","img/title/banner.png","img/title/bg.jpg","img/title/btn-howto.png","img/title/btn-info.png","img/title/btn-settings.png","img/title/btn-start.png","img/title/en/banner.png","img/title/en/btn-howto.png","img/title/en/btn-info.png","img/title/en/btn-settings.png","img/title/en/btn-start.png","img/title/en/logo.png","img/title/logo.png","audio/CREDITS.txt","audio/nightglow.mp3","audio/pokapoka.mp3","audio/sweetcandy.mp3"];
const CACHE = `mofumofucraft-${BUILD}`;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })));
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('mofumofucraft-') && k !== CACHE) await caches.delete(k);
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
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = req.mode === 'navigate'
      ? (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./'))
      : await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch {
      return (req.mode === 'navigate' && (await cache.match('./'))) || Response.error();
    }
  })());
});
