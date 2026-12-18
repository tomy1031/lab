// sw.js — offline cache for DREAM DRIFT. This file in the repository is a template: tools/bundle.mjs fills in the
// build id and the precache list when publishing, and the page registers it only in such a build.
//
// - install : the app shell (page, ES modules incl. the vendored three.js, images, fonts) is cached atomically; the
//             large optional assets (MediaPipe wasm + hand model for the gesture mode, VR controller models) are
//             cached one by one, and one that fails to download does not fail the install.
// - activate: older dreamdrift-* caches are deleted.
// - fetch   : the page itself is network-first (a new build shows up at once, the cache answers offline);
//             everything else same-origin is cache-first, with a runtime copy of what was fetched.
const BUILD = 'ec8465cf6ddf';
const PRECACHE = ["./","manifest.webmanifest","js/courses/angkor.js","js/courses/battambang.js","js/courses/bokor.js","js/courses/candy.js","js/courses/coral.js","js/courses/forest.js","js/courses/galaxy.js","js/courses/index.js","js/courses/khmer.js","js/courses/phnompenh.js","js/engine/audio.js","js/engine/gesture-math.js","js/engine/hands.js","js/engine/input.js","js/engine/particles.js","js/engine/renderer.js","js/engine/util.js","js/main.js","js/race/ai.js","js/race/camera.js","js/race/characters.js","js/race/items.js","js/race/kart.js","js/race/race.js","js/race/tune.js","js/track/props.js","js/track/rail.js","js/track/sky.js","js/track/track.js","js/track/world.js","js/ui/charpreview.js","js/ui/hud.js","js/ui/nav.js","js/ui/tuner.js","js/vendor/fonts/m-plus-rounded-1c-500.woff2","js/vendor/fonts/m-plus-rounded-1c-800.woff2","js/vendor/fonts/m-plus-rounded-1c-900.woff2","js/vendor/mediapipe/models/hand_landmarker.task","js/vendor/mediapipe/vision_bundle.mjs","js/vendor/mediapipe/wasm/vision_wasm_internal.js","js/vendor/mediapipe/wasm/vision_wasm_internal.wasm","js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.js","js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.wasm","js/vendor/three/build/three.core.js","js/vendor/three/build/three.module.js","js/vendor/three/examples/jsm/environments/RoomEnvironment.js","js/vendor/three/examples/jsm/geometries/RoundedBoxGeometry.js","js/vendor/three/examples/jsm/libs/motion-controllers.module.js","js/vendor/three/examples/jsm/loaders/GLTFLoader.js","js/vendor/three/examples/jsm/postprocessing/EffectComposer.js","js/vendor/three/examples/jsm/postprocessing/MaskPass.js","js/vendor/three/examples/jsm/postprocessing/OutputPass.js","js/vendor/three/examples/jsm/postprocessing/Pass.js","js/vendor/three/examples/jsm/postprocessing/RenderPass.js","js/vendor/three/examples/jsm/postprocessing/ShaderPass.js","js/vendor/three/examples/jsm/postprocessing/UnrealBloomPass.js","js/vendor/three/examples/jsm/shaders/CopyShader.js","js/vendor/three/examples/jsm/shaders/LuminosityHighPassShader.js","js/vendor/three/examples/jsm/shaders/OutputShader.js","js/vendor/three/examples/jsm/utils/BufferGeometryUtils.js","js/vendor/three/examples/jsm/utils/SkeletonUtils.js","js/vendor/three/examples/jsm/webxr/XRControllerModelFactory.js","js/vendor/three/examples/jsm/webxr/XRHandMeshModel.js","js/vendor/three/examples/jsm/webxr/XRHandModelFactory.js","js/vendor/three/examples/jsm/webxr/XRHandPrimitiveModel.js","js/vendor/webxr-input-profiles/profiles/generic-trigger/left.glb","js/vendor/webxr-input-profiles/profiles/generic-trigger/none.glb","js/vendor/webxr-input-profiles/profiles/generic-trigger/profile.json","js/vendor/webxr-input-profiles/profiles/generic-trigger/right.glb","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-plus/left.glb","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-plus/profile.json","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-plus/right.glb","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-plus-v2/left.glb","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-plus-v2/profile.json","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-plus-v2/right.glb","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-pro/left.glb","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-pro/profile.json","js/vendor/webxr-input-profiles/profiles/meta-quest-touch-pro/right.glb","js/vendor/webxr-input-profiles/profiles/oculus-touch-v3/left.glb","js/vendor/webxr-input-profiles/profiles/oculus-touch-v3/profile.json","js/vendor/webxr-input-profiles/profiles/oculus-touch-v3/right.glb","js/vendor/webxr-input-profiles/profiles/profilesList.json","js/vr/cockpit.js","js/vr/panel.js","js/vr/vrinput.js","js/vr/xr.js","img/course-angkor.jpg","img/course-battambang.jpg","img/course-bokor.jpg","img/course-candy.jpg","img/course-coral.jpg","img/course-forest.jpg","img/course-galaxy.jpg","img/course-phnompenh.jpg","img/icon-192.png","img/icon-512.png","img/icon-maskable-512.png","img/icon.svg","img/khmer/relief-band.webp","img/khmer/sandstone.webp"];
const CACHE = `dreamdrift-${BUILD}`;
const DEV = BUILD.startsWith('__'); // placeholders not filled: running from source

const isOptional = (u) => u.startsWith('js/vendor/mediapipe/') || u.startsWith('js/vendor/webxr-input-profiles/');

self.addEventListener('install', (e) => {
  if (DEV) { e.waitUntil(self.skipWaiting()); return; }
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE.filter((u) => !isOptional(u)).map((u) => new Request(u, { cache: 'reload' })));
    for (const u of PRECACHE.filter(isOptional)) {
      try {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (res.ok) await cache.put(u, res);
      } catch (err) { /* fetched (and cached) the first time it is needed */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (DEV) { // a build-less worker must not linger: drop the caches and unregister
      for (const k of await caches.keys()) if (k.startsWith('dreamdrift-')) await caches.delete(k);
      await self.registration.unregister();
      return;
    }
    for (const k of await caches.keys()) if (k.startsWith('dreamdrift-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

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
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./')) || Response.error();
      }
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.status === 200 && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
    return res;
  })());
});
