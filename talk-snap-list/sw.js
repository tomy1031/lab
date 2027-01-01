// Mimi List — service worker: once opened, the app starts and shows the list without the internet.
// VERSION and FILES are written by `node tools/files.mjs` (run it after every change).
// A new version is downloaded as a whole next to the old one and is used from the next start.

const VERSION = 'bba2438a0c34'; // @version
const PREFIX = 'mimi-list-';
const CACHE = PREFIX + VERSION;
const FILES = ["index.html","manifest.webmanifest","css/app.css","fonts/fredoka.woff2","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","js/art.js","js/audio.js","js/backup.js","js/brain.js","js/camera.js","js/demo.js","js/i18n.js","js/image.js","js/live.js","js/main.js","js/models.js","js/pcm-worklet.js","js/session.js","js/store.js","js/ui.js","js/words.js","js/xlsx.js","js/zip.js"]; // @files
const SCOPE = new URL('./', self.location.href).href;
const INDEX = new URL('index.html', SCOPE).href;
const good = (res) => res && res.status === 200 && res.type === 'basic';

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  // 'reload': never take a file of the previous version from the browser's own cache
  await Promise.all(FILES.map(async (f) => { const url = new URL(f, SCOPE).href, res = await fetch(new Request(url, { cache: 'reload' })); if (!good(res)) throw new Error(f); await cache.put(url, res); }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(SCOPE)) return; // Google is never touched here
  u.search = ''; u.hash = '';
  const key = e.request.mode === 'navigate' || u.href === SCOPE ? INDEX : u.href;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (hit) return hit;
    const res = await fetch(e.request);
    if (good(res) && /\.woff2$/.test(u.pathname)) await cache.put(u.href, res.clone()); // the Japanese letters, once they are needed
    return res;
  })());
});
