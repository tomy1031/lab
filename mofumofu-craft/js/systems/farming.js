// js/systems/farming.js — Cozy island farming: plant seeds on farm_soil, water with watering can,
// watch 3 cute growth stages, and harvest sweet carrots, flowers & bonus seeds.
import * as THREE from 'three';
import { voxelKey, parseKey } from '../world/voxel.js';

const GROW_TIME_STAGE = 14; // seconds per stage (3x faster when watered!)

export class FarmingSystem {
  constructor(scene, voxelWorld, state, worldRenderer, audio) {
    this.scene = scene;
    this.world = voxelWorld;
    this.state = state;
    this.renderer = worldRenderer;
    this.audio = audio;

    this.crops = new Map(); // voxelKey of farm_soil -> { stage: 0|1|2, progress: 0..1, watered: bool, kind: 'carrot'|'flower' }
    this.meshes = new Map();
    this._shapes = {}; // one melted mesh per growth stage
    this.group = scene ? new THREE.Group() : null;
    if (scene) scene.add(this.group);

    // Seed two starter half-grown carrots in the village farm so it feels alive right away!
    this.seedInitial();
  }

  seedInitial() {
    this.crops.set(voxelKey(6, 0, 4), { stage: 2, progress: 0, watered: true, kind: 'carrot' });
    this.crops.set(voxelKey(7, 0, 4), { stage: 1, progress: 0.4, watered: false, kind: 'carrot' });
    if (this.scene) this._syncAllMeshes();
  }

  plant(x, y, z) {
    const soil = this.world.get(x, y, z);
    if (!soil || soil.id !== 'farm_soil') return { ok: false, reason: 'not_soil' };
    const k = voxelKey(x, y, z);
    if (this.crops.has(k)) return { ok: false, reason: 'already_planted' };
    if (!this.state.consumeItem('seed', 1)) return { ok: false, reason: 'no_seed' };

    const kind = (x + z) % 3 === 0 ? 'flower' : 'carrot';
    this.crops.set(k, { stage: 0, progress: 0, watered: false, kind });
    if (this.scene) this._syncMesh(k);
    if (this.renderer) this.renderer.spawnBurst(x + 0.5, y + 1.15, z + 0.5, '#9EDB74', 8, 'puff');
    if (this.audio) this.audio.playPlace('cotton');
    return { ok: true, kind };
  }

  water(x, y, z) {
    const k = voxelKey(x, y, z);
    const crop = this.crops.get(k);
    if (!crop) return { ok: false, reason: 'no_crop' };
    crop.watered = true;
    // Give an immediate gentle growth boost so watering feels gratifying!
    crop.progress += 0.45;
    if (crop.progress >= 1 && crop.stage < 2) {
      crop.progress = 0;
      crop.stage += 1;
      if (this.scene) this._syncMesh(k);
    }
    if (this.renderer) this.renderer.spawnBurst(x + 0.5, y + 1.3, z + 0.5, '#7AE8FF', 12, 'puff');
    if (this.audio) this.audio.playWater();
    return { ok: true, stage: crop.stage };
  }

  harvest(x, y, z) {
    const k = voxelKey(x, y, z);
    const crop = this.crops.get(k);
    if (!crop || crop.stage < 2) return { ok: false, reason: 'not_ready' };

    this.crops.delete(k);
    this._removeMesh(k);

    if (crop.kind === 'flower') {
      this.state.addItem('flower', 2);
      this.state.addItem('seed', 2);
    } else {
      this.state.addItem('carrot', 2);
      this.state.addItem('seed', 2);
    }
    this.state.recordHarvest();

    if (this.renderer) {
      this.renderer.spawnBurst(x + 0.5, y + 1.35, z + 0.5, crop.kind === 'flower' ? '#FFB7D5' : '#FF9E57', 14, 'puff');
    }
    if (this.audio) this.audio.playCraft();
    return { ok: true, kind: crop.kind };
  }

  getCropAt(x, y, z) {
    return this.crops.get(voxelKey(x, y, z)) || null;
  }

  _buildCropMesh(crop) {
    const g = new THREE.Group();
    const leafMat = new THREE.MeshLambertMaterial({ color: '#87D65B' });

    if (crop.stage === 0) {
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), leafMat);
      s1.scale.set(1.2, 0.65, 0.8); s1.position.set(-0.07, 0.14, 0);
      const s2 = s1.clone(); s2.position.set(0.07, 0.14, 0);
      g.add(s1, s2);
    } else if (crop.stage === 1) {
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 6), leafMat);
        leaf.position.set(Math.cos(ang) * 0.1, 0.2, Math.sin(ang) * 0.1);
        leaf.rotation.z = Math.cos(ang) * 0.35;
        g.add(leaf);
      }
    } else {
      // Stage 2: Mature & ready to harvest!
      if (crop.kind === 'flower') {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.42, 6), leafMat);
        stem.position.y = 0.21;
        const bloom = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 8),
          new THREE.MeshStandardMaterial({ color: '#FFB7D5', emissive: '#FF8AB8', emissiveIntensity: 0.25 }),
        );
        bloom.scale.set(1.15, 0.65, 1.15); bloom.position.y = 0.45;
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#FFE470' }));
        core.position.y = 0.52;
        g.add(stem, bloom, core);
      } else {
        const carrot = new THREE.Mesh(
          new THREE.ConeGeometry(0.18, 0.42, 8),
          new THREE.MeshStandardMaterial({ color: '#FF9A4D', emissive: '#FF7B29', emissiveIntensity: 0.18 }),
        );
        carrot.rotation.x = Math.PI;
        carrot.position.y = 0.16;
        g.add(carrot);
        for (let i = 0; i < 3; i++) {
          const ang = (i / 3) * Math.PI * 2;
          const top = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 6), leafMat);
          top.position.set(Math.cos(ang) * 0.08, 0.48, Math.sin(ang) * 0.08);
          top.rotation.z = Math.cos(ang) * 0.3;
          g.add(top);
        }
      }
    }
    return g;
  }

  _removeMesh(key) {
    const old = this.meshes.get(key);
    if (old && this.group) {
      this.group.remove(old);
      this.meshes.delete(key);
    }
  }

  _syncMesh(key) {
    if (!this.group) return;
    this._removeMesh(key);
    const crop = this.crops.get(key);
    if (!crop) return;
    const { x, y, z } = parseKey(key);
    const kit = this.renderer?.kit, look = `${crop.stage}${crop.stage === 2 ? crop.kind : ''}`;
    if (kit && !this._shapes[look]) this._shapes[look] = kit.weld(kit.collect(this._buildCropMesh(crop)));
    const m = kit ? new THREE.Mesh(this._shapes[look], kit.material) : this._buildCropMesh(crop);
    m.position.set(x + 0.5, y + 1.0, z + 0.5);
    this.group.add(m);
    this.meshes.set(key, m);
  }

  _syncAllMeshes() {
    if (!this.group) return;
    for (const k of Array.from(this.meshes.keys())) this._removeMesh(k);
    for (const k of this.crops.keys()) this._syncMesh(k);
  }

  update(dt) {
    this._t = (this._t || 0) + dt;
    for (const [k, crop] of this.crops.entries()) {
      const { x, y, z } = parseKey(k);
      if (!this.world.has(x, y, z)) {
        this.crops.delete(k);
        this._removeMesh(k);
        continue;
      }
      if (crop.stage < 2) {
        const rate = (crop.watered ? 3.0 : 1.0) / GROW_TIME_STAGE;
        crop.progress += dt * rate;
        if (crop.progress >= 1) {
          crop.progress = 0;
          crop.stage += 1;
          crop.watered = false;
          if (this.scene) this._syncMesh(k);
        }
      } else {
        // Harvest-ready affordance: soft joyful bob + occasional golden sparkle!
        const m = this.meshes.get(k);
        if (m) {
          m.position.y = y + 1.0 + Math.abs(Math.sin(this._t * 3.1 + x + z)) * 0.09;
          m.rotation.y = Math.sin(this._t * 1.9 + x) * 0.14;
        }
        crop._sparkle = (crop._sparkle || Math.random() * 2.2) - dt;
        if (crop._sparkle <= 0) {
          crop._sparkle = 2.4 + Math.random() * 1.2;
          if (this.renderer) {
            this.renderer.spawnBurst(x + 0.5, y + 1.5, z + 0.5, '#FFE878', 2, 'star');
          }
        }
      }
    }
  }

  serialize() {
    const out = [];
    for (const [k, c] of this.crops.entries()) {
      out.push([k, c.stage, c.watered ? 1 : 0, c.kind]);
    }
    return out;
  }

  deserialize(list) {
    this.crops.clear();
    for (const [k, stage, watered, kind] of list) {
      this.crops.set(k, { stage: stage || 0, progress: 0, watered: !!watered, kind: kind || 'carrot' });
    }
    if (this.scene) this._syncAllMeshes();
  }
}
