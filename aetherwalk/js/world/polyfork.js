// js/world/polyfork.js — Polyfork CC BY 4.0 Low-Poly GLB Asset Library (local models/ folder).
// Preloads & clones static buildings/props and rigged animated characters/animals with SkeletonUtils.
// Gracefully falls back to empty groups if a model is still loading or unavailable (e.g. ?stub=world).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';

export const POLYFORK_MANIFEST = {
  // Buildings
  cottage: 'models/cottage.glb',
  thatched_cottage: 'models/thatched_cottage.glb',
  tavern: 'models/tavern.glb',
  smithy: 'models/smithy.glb',
  windmill: 'models/windmill.glb',
  market_stall: 'models/market_stall.glb',
  shrine_hall: 'models/shrine_hall.glb',
  chapel: 'models/chapel.glb',
  watchtower: 'models/watchtower.glb',
  boathouse: 'models/boathouse.glb',
  // Props
  well: 'models/well.glb',
  lamp_post: 'models/lamp_post.glb',
  bench: 'models/bench.glb',
  ox_cart: 'models/ox_cart.glb',
  boat: 'models/boat.glb',
  // Rigged characters (Idle / Walk / Run clips)
  char_traveller: 'models/char_traveller.glb',
  char_smith: 'models/char_smith.glb',
  char_child: 'models/char_child.glb',
  char_villager: 'models/char_villager.glb',
  char_guard: 'models/char_guard.glb',
  char_gardener: 'models/char_gardener.glb',
  char_merchant: 'models/char_merchant.glb',
  char_hunter: 'models/char_hunter.glb',
  char_oracle: 'models/char_oracle.glb',
  char_elder: 'models/char_elder.glb',
  char_knight: 'models/char_knight.glb',
  // Rigged animals (Idle / Walk / Run clips)
  stag: 'models/stag.glb',
  deer: 'models/deer.glb',
  fox: 'models/fox.glb',
  horse: 'models/horse.glb',
};

// Map named NPCs & roles to their Polyfork character archetype
export const NPC_MODEL_MAP = {
  towa: 'char_traveller',
  gando: 'char_smith',
  mio: 'char_child',
  sora: 'char_child',
  hana: 'char_villager',
  kuro: 'char_guard',
  lina: 'char_gardener',
  sera: 'char_oracle',
  ren: 'char_hunter',
  ruka: 'char_merchant',
  zaji: 'char_hunter',
  doran: 'char_elder',
  yukime: 'char_oracle',
  toto: 'char_elder',
  en: 'char_traveller',
  aria: 'char_oracle',
  sentinel: 'char_knight',
  pilgrim: 'char_traveller',
  keeper: 'char_oracle',
};

function resolveModelUrl(relPath) {
  // Always load from the app root's models/ folder (works in dev and built v/<hash>/ PWA)
  try {
    return new URL(relPath, window.location.href).href;
  } catch {
    return relPath;
  }
}

export function createPolyforkLibrary() {
  const loader = new GLTFLoader();
  const gltfs = new Map();
  const baseOffsets = new Map(); // cached minY so every asset grounds cleanly at y = 0
  const waiters = new Map();     // key -> [callbacks]
  const loading = new Map();     // key -> Promise
  let allStarted = false;

  function toLightweightMat(mat) {
    if (!mat) return mat;
    if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
      // Painterly BotW-friendly Lambert shading: ~3-4x faster on Quest & software WebGL while honoring sun/hemi lights & fog
      const m = new THREE.MeshLambertMaterial({
        color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
        map: mat.map || null,
        emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
        emissiveIntensity: mat.emissiveIntensity ?? 1,
        vertexColors: !!mat.vertexColors,
        transparent: !!mat.transparent,
        opacity: mat.opacity ?? 1,
        alphaTest: mat.alphaTest ?? 0,
        side: mat.side ?? THREE.FrontSide,
        fog: true,
      });
      return m;
    }
    mat.fog = true;
    return mat;
  }

  function computeMinY(scene) {
    const box = new THREE.Box3().setFromObject(scene);
    return Number.isFinite(box.min.y) ? box.min.y : 0;
  }

  function loadOne(key) {
    if (gltfs.has(key)) return Promise.resolve(gltfs.get(key));
    if (loading.has(key)) return loading.get(key);
    const rel = POLYFORK_MANIFEST[key];
    if (!rel) return Promise.resolve(null);
    const p = loader.loadAsync(resolveModelUrl(rel)).then((gltf) => {
      gltf.scene.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = !o.isSkinnedMesh;
          if (Array.isArray(o.material)) o.material = o.material.map(toLightweightMat);
          else o.material = toLightweightMat(o.material);
        }
      });
      baseOffsets.set(key, computeMinY(gltf.scene));
      gltfs.set(key, gltf);
      const list = waiters.get(key);
      if (list) {
        waiters.delete(key);
        for (const fn of list) { try { fn(gltf); } catch { /* ignore */ } }
      }
      return gltf;
    }).catch((err) => {
      console.warn('[Polyfork] failed to load', key, err && err.message);
      loading.delete(key);
      return null;
    });
    loading.set(key, p);
    return p;
  }

  // Gentle background warmup of core starter assets; towns & distant NPCs lazy-load on approach
  function preloadAll() {
    if (allStarted) return;
    allStarted = true;
    const starter = ['cottage', 'thatched_cottage', 'tavern', 'smithy', 'windmill', 'char_traveller', 'char_oracle'];
    setTimeout(() => { starter.forEach(loadOne); }, 900);
  }

  function whenLoaded(key, cb) {
    if (gltfs.has(key)) { cb(gltfs.get(key)); return; }
    let list = waiters.get(key);
    if (!list) { list = []; waiters.set(key, list); }
    list.push(cb);
    loadOne(key);
  }

  /** Spawn a static building or prop grounded at y = 0 (minus optional sink). */
  function spawnStatic(key, { scale = 1, sink = 0.08, tint = null } = {}) {
    const gltf = gltfs.get(key);
    if (!gltf) return null;
    const root = new THREE.Group();
    root.name = `pf-${key}`;
    const clone = gltf.scene.clone(true);
    const minY = baseOffsets.get(key) || 0;
    clone.position.y = -minY - sink;
    clone.scale.setScalar(scale);
    if (tint != null) {
      const c = new THREE.Color(tint);
      clone.traverse((o) => {
        if (o.isMesh && o.material) {
          o.material = o.material.clone();
          if (o.material.color) o.material.color.lerp(c, 0.22);
        }
      });
    }
    root.add(clone);
    return root;
  }

  /** Spawn an animated rigged character or animal with Idle/Walk/Run AnimationMixer. */
  function spawnAnimated(key, { clip = 'Idle', scale = 1, timeOffset = 0, tint = null } = {}) {
    const gltf = gltfs.get(key);
    if (!gltf) return null;
    let hasSkinned = false;
    gltf.scene.traverse((o) => { if (o.isSkinnedMesh) hasSkinned = true; });
    const model = hasSkinned ? skeletonClone(gltf.scene) : gltf.scene.clone(true);
    model.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        if (tint != null && o.material) {
          o.material = o.material.clone();
          if (o.material.color) o.material.color.lerp(new THREE.Color(tint), 0.25);
        }
      }
    });
    const root = new THREE.Group();
    root.name = `pf-anim-${key}`;
    const minY = baseOffsets.get(key) || 0;
    model.position.y = -minY;
    model.scale.setScalar(scale);
    // Polyfork humanoids/animals face +Z; AETHERWALK folk face -Z (yaw=0 -> North/-Z), so rotate Y by PI
    model.rotation.y = Math.PI;
    root.add(model);

    if (!gltf.animations || !gltf.animations.length) {
      return { root, model, mixer: null, play() {}, update() {} };
    }
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    for (const c of gltf.animations) actions[c.name] = mixer.clipAction(c);
    let current = null;
    let currentName = '';
    function play(name) {
      if (name === currentName && current) return;
      const next = actions[name] || actions.Idle || Object.values(actions)[0];
      if (!next) return;
      if (current && current !== next) current.fadeOut(0.22);
      next.reset().fadeIn(current ? 0.22 : 0.01).play();
      current = next;
      currentName = name;
    }
    play(clip);
    mixer.update(timeOffset || 0.05);
    return {
      root, model, mixer, actions, play,
      update(dt) { if (dt > 0) mixer.update(dt); },
    };
  }

  /** Spawn a luminous translucent spectral ghost for 3D Memory Flashbacks! */
  function spawnGhost(key, { color = 0x5ceeff, opacity = 0.68, clip = 'Idle', scale = 1, timeOffset = 0 } = {}) {
    const inst = spawnAnimated(key, { clip, scale, timeOffset });
    if (!inst) return null;
    const c = new THREE.Color(color);
    const mat = new THREE.MeshLambertMaterial({
      color: c,
      emissive: c.clone().multiplyScalar(0.55),
      transparent: true,
      opacity,
      depthWrite: false,
      fog: false,
    });
    inst.model.traverse((o) => {
      if (o.isMesh) o.material = mat;
    });
    inst.ghostMat = mat;
    return inst;
  }

  return {
    manifest: POLYFORK_MANIFEST,
    npcMap: NPC_MODEL_MAP,
    has: (k) => gltfs.has(k),
    loadedCount: () => gltfs.size,
    loadOne,
    preloadAll,
    whenLoaded,
    spawnStatic,
    spawnAnimated,
    spawnGhost,
  };
}
