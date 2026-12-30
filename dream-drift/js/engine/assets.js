// engine/assets.js — the models (GLB) and pictures (webp) under assets/. They are loaded up front, on the
// loading screen, and handed out synchronously afterwards, so building a kart or a course never has to wait.
//
//   await preload(['racers/luna.glb', 'tex/asphalt_c.webp'], (done, total) => …)
//   model('racers/luna.glb')              → the parsed GLTF ({ scene, animations, … }): treat it as read-only
//   cloneModel('racers/luna.glb')         → a copy of its scene (skinned meshes and bones included) that shares
//                                           geometry, materials and textures with the original
//   texture('tex/asphalt_c.webp', opts)   → a THREE.Texture; opts: { srgb: true, repeat: true, aniso: 8, flipY: true }
//   release('course/')                    → frees everything whose path starts with this prefix
//
// Everything from here is marked userData.shared: disposeTree() leaves it alone when a course is taken down.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const ROOT = new URL('../../assets/', import.meta.url).href;
const store = new Map(); // path → { promise, value, textures: Map }
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // files are packed by tools/pack-glb.mjs
let tries = 0;
const isModel = (p) => /\.(glb|gltf)$/.test(p);

function markShared(gltf) {
  gltf.scene.traverse((o) => {
    if (o.geometry) o.geometry.userData.shared = true;
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      m.userData.shared = true;
      for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) { m[k].userData.shared = true; m[k].anisotropy = Math.max(m[k].anisotropy, 4); }
    }
  });
  return gltf;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    // decoding ahead saves a hitch later, but it is only finished when the page draws, and in a VR session (or a tab in the
    // background) the page does not draw: so it gets a moment, and no more
    im.onload = () => { const ok = () => resolve(im); setTimeout(ok, 250); im.decode?.().then(ok, ok); };
    im.onerror = () => reject(new Error('画像を 読みこめませんでした: ' + url));
    im.src = url;
  });
}

function fetchOne(path) {
  let e = store.get(path);
  if (e) return e.promise;
  e = { value: null, textures: new Map() };
  const url = ROOT + path + (tries ? `?again=${tries}` : ''); // (another address, or three's loader would go on waiting for the first answer)
  e.promise = (isModel(path) ? gltfLoader.loadAsync(url).then(markShared) : loadImage(url)).then((v) => { e.value = v; return v; }, (err) => { if (store.get(path) === e) store.delete(path); throw err; });
  store.set(path, e);
  return e.promise;
}

/** forget what has not arrived, so that the next preload() asks for it again */
export function dropPending() { tries++; for (const [path, e] of store) if (!e.value) store.delete(path); }

/** load every path (already loaded ones cost nothing). onProgress(done, total) */
export async function preload(paths, onProgress = null) {
  const list = [...new Set(paths)].filter(Boolean);
  let done = 0;
  onProgress?.(0, list.length);
  await Promise.all(list.map((p) => fetchOne(p).then(() => { done++; onProgress?.(done, list.length); })));
}

export const has = (path) => !!store.get(path)?.value;

function need(path) {
  const e = store.get(path);
  if (!e || !e.value) throw new Error(`asset not preloaded: ${path}`);
  return e;
}

export const model = (path) => need(path).value;
export const cloneModel = (path) => cloneSkinned(need(path).value.scene);
/** the raw image, for drawing on a canvas */
export const image = (path) => need(path).value;

export function texture(path, { srgb = true, repeat = true, aniso = 8, flipY = true } = {}) {
  const e = need(path), key = `${srgb}|${repeat}|${flipY}`;
  let t = e.textures.get(key);
  if (!t) {
    t = new THREE.Texture(e.value);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.anisotropy = aniso; t.flipY = flipY;
    t.userData.shared = true;
    t.needsUpdate = true;
    e.textures.set(key, t);
  }
  return t;
}

/** free the GPU memory of everything under a path prefix (it is loaded again when it is next needed) */
export function release(prefix) {
  for (const [path, e] of store) {
    if (!path.startsWith(prefix) || !e.value) continue;
    for (const t of e.textures.values()) t.dispose();
    if (e.value.scene) {
      e.value.scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }
      });
    }
    store.delete(path);
  }
}
