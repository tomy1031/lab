// sw.js — keeps ほしわたり — STAR WANDERER playable with no network once it has been opened (PWA).
// This file in the repository is a template: tools/bundle.mjs fills in BUILD (a content hash) and PRECACHE
// (every file of that build) when publishing, and the page registers it only in such a build.
//
// - Install: every file of the game is downloaded into a cache named after the build (three.js included,
//   every sound is generated, so nothing else is ever needed).
// - Fetch: answer from that cache first — instant start, also in a headset with no Wi-Fi.
// - Update: a new build installs in the background; the page offers 「更新する」 and then tells
//   this worker to take over (SKIP_WAITING). Old caches are deleted when the new one activates.
const BUILD = '6412c666ce3d';
const PRECACHE = ["./","img/apple-touch-icon.png","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","index.html","js/audio.js","js/env.js","js/flight.js","js/flightfx.js","js/fx.js","js/hand.js","js/input.js","js/main.js","js/mirror.js","js/models.js","js/planet.js","js/save.js","js/stars/clock.js","js/stars/home.js","js/stars/index.js","js/stars/lake.js","js/stars/smoke.js","js/stars/wind.js","js/ui.js","js/vendor/README.md","js/vendor/three/LICENSE","js/vendor/three/build/three.core.js","js/vendor/three/build/three.module.js","js/vendor/three/examples/jsm/loaders/GLTFLoader.js","js/vendor/three/examples/jsm/utils/BufferGeometryUtils.js","js/vendor/three/examples/jsm/utils/SkeletonUtils.js","manifest.webmanifest","models/CREDITS.md","models/airship.glb","models/andon.glb","models/asteroid_l.glb","models/asteroid_m.glb","models/asteroid_s.glb","models/barrel.glb","models/bell_tower.glb","models/bench.glb","models/boiler_hall.glb","models/boulder.glb","models/brass_lamp.glb","models/cafe_table.glb","models/cat.glb","models/cattail.glb","models/chair.glb","models/char_baker.glb","models/char_boatkeeper.glb","models/char_clockmaker.glb","models/char_flower_girl.glb","models/char_gentleman.glb","models/char_kid_a.glb","models/char_kid_b.glb","models/char_kid_c.glb","models/char_kite_kid_a.glb","models/char_kite_kid_b.glb","models/char_lampkeeper.glb","models/char_windkeeper.glb","models/chimney_stack.glb","models/clock_tower.glb","models/cloud.glb","models/cottage.glb","models/crate.glb","models/crystal_cluster.glb","models/daisy.glb","models/dandelion.glb","models/deer.glb","models/dock.glb","models/dog.glb","models/dome_dwelling.glb","models/duck.glb","models/flag_pole.glb","models/flower_planter.glb","models/fountain.glb","models/gantry_loft.glb","models/gas_lamp.glb","models/grass_tuft.glb","models/hand_cart.glb","models/hay_bale.glb","models/hut.glb","models/index.json","models/kite.glb","models/ladder.glb","models/lantern_post.glb","models/laurel_tree.glb","models/lighthouse.glb","models/lily_pads.glb","models/lotus.glb","models/mine_cart.glb","models/oil_drum.glb","models/olive_tree.glb","models/paper_lantern.glb","models/parasol.glb","models/pavilion.glb","models/picket_fence.glb","models/pine.glb","models/pipe_run.glb","models/plate_cottage.glb","models/rail_fence.glb","models/reeds.glb","models/rock_a.glb","models/rock_b.glb","models/salvage_crate.glb","models/sheep.glb","models/shopfront.glb","models/silo.glb","models/skiff.glb","models/spiral_stair.glb","models/steam_stack.glb","models/stepping_stone.glb","models/stone_bridge.glb","models/stone_house.glb","models/stone_lantern.glb","models/stone_wall.glb","models/thatched_cottage.glb","models/tire.glb","models/townhouse_a.glb","models/townhouse_b.glb","models/townhouse_c.glb","models/townhouse_d.glb","models/tyre_stack.glb","models/water_tower.glb","models/watering_can.glb","models/weathervane.glb","models/well.glb","models/wildflower.glb","models/willow.glb","models/windmill.glb"];
const CACHE = `starwanderer-${BUILD}`;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })));
    if (!self.registration.active) await self.skipWaiting(); // first install: nothing to replace
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('starwanderer-') && k !== CACHE) await caches.delete(k);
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
    } catch (err) {
      return (req.mode === 'navigate' && (await cache.match('./'))) || Response.error();
    }
  })());
});
