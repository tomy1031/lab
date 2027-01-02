// js/assets.js — Preloads & clones real-scale CC BY 4.0 Low-Poly GLB models from Polyfork (100% local/offline)
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { clone as skeletonClone } from './vendor/utils/SkeletonUtils.js';

export const MODEL_MANIFEST = {
  house: 'models/house.glb',
  lighthouse: 'models/lighthouse.glb',
  clock_tower: 'models/clock_tower.glb',
  windmill: 'models/windmill.glb',
  apple_tree: 'models/apple_tree.glb',
  sapling: 'models/sapling.glb',
  bench: 'models/bench.glb',
  lamp: 'models/lamp.glb',
  bus: 'models/bus.glb',
  boat: 'models/boat.glb',
  chest: 'models/chest.glb',
  apple: 'models/apple.glb',
  harp: 'models/harp.glb',
  mirror: 'models/mirror.glb',
  table: 'models/table.glb',
  cup: 'models/cup.glb',
  fox: 'models/fox.glb',
  owl: 'models/owl.glb',
  child: 'models/child.glb',
  adult: 'models/adult.glb',
  elder: 'models/elder.glb',
};

export class AssetLibrary {
  constructor() {
    this.loader = new GLTFLoader();
    this.gltfs = new Map();
  }

  async loadAll(onProgress) {
    const entries = Object.entries(MODEL_MANIFEST);
    let done = 0;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const gltf = await this.loader.loadAsync(url);
          this.gltfs.set(key, gltf);
        } catch (err) {
          console.warn('Failed to load model:', key, err);
        }
        done++;
        onProgress?.(done / entries.length, key);
      })
    );
  }

  // Clone a static or rigged/skinned model cleanly (applying natural 'Idle' rest pose if rigged)
  spawn(key, applyRestPose = true) {
    const gltf = this.gltfs.get(key);
    if (!gltf) return new THREE.Group();
    let hasSkinned = false;
    gltf.scene.traverse((o) => { if (o.isSkinnedMesh) hasSkinned = true; });
    const root = hasSkinned ? skeletonClone(gltf.scene) : gltf.scene.clone(true);
    root.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
      }
    });
    if (applyRestPose && hasSkinned && gltf.animations?.length) {
      const idle = gltf.animations.find((c) => c.name === 'Idle') || gltf.animations[0];
      const poseMixer = new THREE.AnimationMixer(root);
      poseMixer.clipAction(idle).play();
      poseMixer.update(0.25);
    }
    return root;
  }

  // Spawn an animated character/animal with its own AnimationMixer playing a named clip ('Idle'|'Walk'|'Run'|'Fly')
  spawnAnimated(key, clipName = 'Idle', timeOffset = 0) {
    const gltf = this.gltfs.get(key);
    const root = this.spawn(key, false);
    if (!gltf || !gltf.animations?.length) {
      return { root, mixer: null, play: () => {} };
    }
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of gltf.animations) {
      actions[clip.name] = mixer.clipAction(clip);
    }
    let current = null;
    const play = (name) => {
      const next = actions[name] || Object.values(actions)[0];
      if (!next || next === current) return;
      if (current) current.fadeOut(0.2);
      next.reset().fadeIn(0.2).play();
      current = next;
    };
    play(clipName);
    mixer.update(timeOffset || 0.02);
    return { root, mixer, actions, play };
  }

  // Convert any spawned model into a shimmering translucent quantum/lensing ghost!
  makeGhost(root, color = '#38bdf8', opacity = 0.38) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    root.traverse((o) => {
      if (o.isMesh) o.material = mat;
    });
    root.userData.ghostMat = mat;
    return root;
  }
}
