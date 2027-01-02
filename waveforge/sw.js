// sw.js — offline cache for WAVEFORGE. This file in the repository is a template: tools/bundle.mjs fills in the
// build id and the precache list when publishing, and the page registers it only in such a build.
//
// - install : the app shell (everything outside songs/) is cached atomically; the built-in songs are cached one by
//             one, and a song that fails to download does not fail the install.
// - activate: older waveforge-* caches are deleted.
// - fetch   : the page itself is network-first (a new build shows up at once, the cache answers offline);
//             everything else is cache-first, with a runtime copy of what was fetched. Range requests (audio
//             seeking) are answered from the cached file with a 206 slice.
// Songs the player imports live in IndexedDB; this worker never touches it.
const BUILD = '9a759b270ff3';
const PRECACHE = ["./","manifest.webmanifest","css/app.css","js/analysis/analyze.js","js/analysis/client.js","js/analysis/confidence.js","js/analysis/dsp.js","js/analysis/fft.js","js/analysis/melody.js","js/analysis/onsets.js","js/analysis/sections.js","js/analysis/spectral.js","js/analysis/tempo.js","js/analysis/worker.js","js/audio/calibration.js","js/audio/engine.js","js/audio/key.js","js/audio/muffle.js","js/audio/sfx-dsp.js","js/audio/sfx.js","js/chart/extras.js","js/chart/generate.js","js/chart/repeat.js","js/chart/rules.js","js/chart/select.js","js/chart/timeline.js","js/chart/write.js","js/core/constants.js","js/core/events.js","js/core/rng.js","js/core/settings.js","js/core/types.js","js/core/weapons.js","js/env/abyss.js","js/env/aurora.js","js/env/crystal.js","js/env/forge.js","js/env/index.js","js/env/lantern.js","js/env/nebula.js","js/game/autotiming.js","js/game/bot.js","js/game/collision.js","js/game/feedback.js","js/game/kinematics.js","js/game/lesson.js","js/game/pointer.js","js/game/scoring.js","js/game/session.js","js/game/view/guide.js","js/game/view/hud.js","js/game/view/notes-geom.js","js/game/view/notes-shaders.js","js/game/view/notes.js","js/game/view/track.js","js/game/view/weapons-fx.js","js/game/view/weapons-geom.js","js/game/view/weapons-models.js","js/game/view/weapons-shaders.js","js/game/view/weapons.js","js/gfx/common.js","js/main.js","js/store/analysis-file.js","js/store/db.js","js/store/id3.js","js/store/library.js","js/ui/dom.js","js/ui/menus.js","js/ui/vrui-draw.js","js/ui/vrui.js","js/vendor/three.core.js","js/vendor/three.module.min.js","js/xr/desktop.js","js/xr/rig.js","songs/index.json","songs/wf-abyss.analysis.json","songs/wf-abyss.ogg","songs/wf-aurora.analysis.json","songs/wf-aurora.ogg","songs/wf-crystal.analysis.json","songs/wf-crystal.ogg","songs/wf-ignition.analysis.json","songs/wf-ignition.ogg","songs/wf-lantern.analysis.json","songs/wf-lantern.ogg","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png"];
const CACHE = `waveforge-${BUILD}`;
const DEV = BUILD.startsWith('__'); // placeholders not filled: running from source

const isSong = (u) => u.startsWith('songs/');

self.addEventListener('install', (e) => {
  if (DEV) { e.waitUntil(self.skipWaiting()); return; }
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE.filter((u) => !isSong(u)).map((u) => new Request(u, { cache: 'reload' })));
    for (const u of PRECACHE.filter(isSong)) {
      try {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (res.ok) await cache.put(u, res);
      } catch (err) { /* a song that cannot be fetched now is fetched (and cached) when it is first played */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (DEV) { // a build-less worker must not linger: drop the caches and unregister
      for (const k of await caches.keys()) if (k.startsWith('waveforge-')) await caches.delete(k);
      await self.registration.unregister();
      return;
    }
    for (const k of await caches.keys()) if (k.startsWith('waveforge-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

/** Answer a Range request from a complete cached response: 206 with Content-Range (or the whole file as 200 when unparsable). */
async function sliceResponse(res, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!m || (m[1] === '' && m[2] === '')) return res;
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  let start; let end;
  if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const headers = new Headers(res.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  headers.set('Accept-Ranges', 'bytes');
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers });
}

self.addEventListener('fetch', (e) => {
  if (DEV) return;
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (err) {
        return (await caches.match(req)) || (await caches.match('./')) || Response.error();
      }
    }
    const range = req.headers.get('range');
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return range ? sliceResponse(hit, range) : hit;
    const res = await fetch(req);
    if (res.ok && res.status === 200 && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
    return res;
  })());
});
