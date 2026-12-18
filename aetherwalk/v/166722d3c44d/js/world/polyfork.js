// js/world/polyfork.js — Polyfork CC BY 4.0 Low-Poly GLB Asset Library (local models/ folder).
// Preloads & clones static buildings/props and rigged animated characters/animals with SkeletonUtils.
// Gracefully falls back to empty groups if a model is still loading or unavailable (e.g. ?stub=world).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { CHORAL_VARIANTS, applyChoralStyle } from './choralStyles.js';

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
  // Rigged characters (Idle / Walk / Run clips) — visually verified gender & role match!
  char_smith: 'models/char_smith.glb',
  char_guard: 'models/char_guard.glb',
  char_merchant: 'models/char_merchant.glb',
  char_hunter: 'models/char_hunter.glb',
  char_oracle: 'models/char_oracle.glb',
  char_elder: 'models/char_elder.glb',
  char_knight: 'models/char_knight.glb',
  char_townswoman: 'models/char_townswoman.glb',
  char_herbalist: 'models/char_herbalist.glb',
  char_girl: 'models/char_girl.glb',
  char_boy: 'models/char_boy.glb',
  char_dryad: 'models/char_dryad.glb',
  char_mage: 'models/char_mage.glb',
  char_scout: 'models/char_scout.glb',
  char_climber: 'models/char_climber.glb',
  char_fisherman: 'models/char_fisherman.glb',
  // Rigged animals (Idle / Walk / Run clips)
  stag: 'models/stag.glb',
  deer: 'models/deer.glb',
  fox: 'models/fox.glb',
  horse: 'models/horse.glb',
};

// Map every named NPC & memory actor to their visually verified Polyfork character archetype
export const NPC_MODEL_MAP = {
  // ミドリノ町 (Greenfield Town)
  gando: 'char_smith',       // 男性・老鍛冶屋（髭・鍛冶エプロン）
  leon: 'char_knight',       // 男性・冒険者ギルド長（騎士鎧）
  marco: 'char_merchant',    // 男性・道具＆武器屋（商人マント・革袋）
  towa: 'char_towa',         // 女性・ミナの妹（Choral Star Girl：栗色髪・蒼色チュニック・スカーフ・サイドリボン）
  hana: 'char_townswoman',   // 女性・宿屋の女将（青いエプロンドレス・頭巾）
  lina: 'char_herbalist',    // 女性・薬草と果実売り（籠を持つ女性）
  kuro: 'char_guard',        // 男性・町の衛兵隊長（兜・剣）
  mio: 'char_girl',          // 女の子・双子の妹（Choral Star Girl・子どもサイズ）
  sora: 'char_boy',          // 男の子・双子の兄（短髪・赤いシャツ）
  // Canopy Hamlet (Forest)
  sera: 'char_dryad',        // 女性・森の守り手（緑の葉衣・杖）
  ren: 'char_hunter',        // 男性・森の弓使い（緑マント・弓）
  // Madder Outpost (Canyon)
  ruka: 'char_merchant',     // 男性・隊商長（赤いマント・革袋）
  doran: 'char_elder',       // 男性・語り部の老人（白髪）
  zaji: 'char_climber',      // 男性・崖登りの名人（バックパック・登山帽）
  // Frost Watch & Pier Hamlet
  yukime: 'char_scout',      // 女性・雪山の観測者（防寒フード）
  toto: 'char_fisherman',    // 男性・港の老釣り人（釣り竿・白ひげ）
  // Heroine & Memory Flashbacks / defaults
  mina: 'char_mina',         // 女性・ヒロイン ミナ（Choral Star Girl：金髪・生成り＆薔薇色ドレス・ケープ・花冠）
  aria: 'char_mina',         // 記憶のミナ（同上・Choral Star Girl ヒロイン衣装）
  sentinel: 'char_knight',
  pilgrim: 'char_mage',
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

  function resolveVariant(key) {
    const v = CHORAL_VARIANTS[key];
    return v ? { baseKey: v.base, variant: v } : { baseKey: key, variant: null };
  }

  function loadOne(key) {
    const { baseKey } = resolveVariant(key);
    if (gltfs.has(baseKey)) return Promise.resolve(gltfs.get(baseKey));
    if (loading.has(baseKey)) return loading.get(baseKey);
    const rel = POLYFORK_MANIFEST[baseKey];
    if (!rel) return Promise.resolve(null);
    const p = loader.loadAsync(resolveModelUrl(rel)).then((gltf) => {
      gltf.scene.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = !o.isSkinnedMesh;
          if (Array.isArray(o.material)) o.material = o.material.map(toLightweightMat);
          else o.material = toLightweightMat(o.material);
        }
      });
      baseOffsets.set(baseKey, computeMinY(gltf.scene));
      gltfs.set(baseKey, gltf);
      const list = waiters.get(baseKey);
      if (list) {
        waiters.delete(baseKey);
        for (const fn of list) { try { fn(gltf); } catch { /* ignore */ } }
      }
      return gltf;
    }).catch((err) => {
      console.warn('[Polyfork] failed to load', baseKey, err && err.message);
      loading.delete(baseKey);
      return null;
    });
    loading.set(baseKey, p);
    return p;
  }

  // Gentle background warmup of core starter assets; towns & distant NPCs lazy-load on approach
  function preloadAll() {
    if (allStarted) return;
    allStarted = true;
    const starter = ['cottage', 'thatched_cottage', 'tavern', 'smithy', 'windmill', 'char_girl', 'char_smith', 'char_townswoman', 'horse'];
    setTimeout(() => { starter.forEach(loadOne); }, 900);
  }

  function whenLoaded(key, cb) {
    const { baseKey } = resolveVariant(key);
    if (gltfs.has(baseKey)) { cb(gltfs.get(baseKey)); return; }
    let list = waiters.get(baseKey);
    if (!list) { list = []; waiters.set(baseKey, list); }
    list.push(cb);
    loadOne(baseKey);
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
    const { baseKey, variant } = resolveVariant(key);
    const gltf = gltfs.get(baseKey);
    if (!gltf) return null;
    let hasSkinned = false;
    gltf.scene.traverse((o) => { if (o.isSkinnedMesh) hasSkinned = true; });
    const model = hasSkinned ? skeletonClone(gltf.scene) : gltf.scene.clone(true);
    if (variant) {
      applyChoralStyle(model, variant.style);
    }
    model.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        if (tint != null && o.material) {
          o.material = o.material.clone();
          if (o.material.color) o.material.color.lerp(new THREE.Color(tint), 0.25);
        }
      }
    });
    const finalScale = scale * (variant?.baseScale || 1);
    const root = new THREE.Group();
    root.name = `pf-anim-${key}`;
    const minY = baseOffsets.get(baseKey) || 0;
    model.position.y = -minY * finalScale;
    model.scale.setScalar(finalScale);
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
    has: (k) => gltfs.has(resolveVariant(k).baseKey),
    loadedCount: () => gltfs.size,
    loadOne,
    preloadAll,
    whenLoaded,
    spawnStatic,
    spawnAnimated,
    spawnGhost,
  };
}
