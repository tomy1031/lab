// world/flora/carpet.js — near-player ground cover: grass tufts, leafy rosettes and wild flowers scattered on a
// deterministic per-cell grid around the player (no shimmer, nothing registered). A cell is worked out once, when it
// comes into range; the plant field (field.js) then asks for the cells in view whenever you have moved or turned.
import * as THREE from 'three';
import { Build, HSL, V } from './geo.js';

const CELL = 2.0, RADIUS = 34;
function h01(ix, iz, k) { const s = Math.sin(ix * 127.1 + iz * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }

function tuftGeo(seed) {
  const b = new Build(seed), r = b.rng;
  for (let i = 0; i < 7; i++) {
    const a = r.float(0, 6.28), d = Math.sqrt(r.next()) * 0.14, h = r.float(0.3, 0.7);
    b.blade(Math.cos(a) * d, -0.02, Math.sin(a) * d, r.float(0, 6.28), h, 0.04, h * r.float(0.15, 0.55), HSL(0.29, 0.6, r.float(0.15, 0.2)), HSL(0.26, 0.65, r.float(0.3, 0.4)));
  }
  return b.geo();
}
function coverGeo(seed) {
  const b = new Build(seed), r = b.rng;
  for (let i = 0; i < 5; i++) b.heartLeaf(0, 0.02 + r.float(0, 0.06), 0, i * 2.4 + r.float(-0.3, 0.3), r.float(0.15, 0.5), r.float(0.22, 0.34), HSL(0.3, 0.6, 0.16), HSL(0.27, 0.6, 0.32), { n: 8, droop: 0.4 });
  return b.geo();
}
function flowerGeo(seed) {
  const b = new Build(seed), r = b.rng;
  for (let k = 0; k < 2; k++) {
    const ox = r.float(-0.08, 0.08), oz = r.float(-0.08, 0.08), h = r.float(0.22, 0.36);
    b.tube([V(ox, 0, oz), V(ox, h, oz)], 0.008, 3, () => HSL(0.28, 0.5, 0.26));
    const pc = new THREE.Color(1, 1, 1), ctr = new THREE.Color('#f5c400');
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * 6.28, a2 = ((p + 1) / 5) * 6.28;
      b.tri(V(ox, h, oz), V(ox + Math.cos(a) * 0.07, h + 0.015, oz + Math.sin(a) * 0.07), V(ox + Math.cos(a2) * 0.07, h + 0.015, oz + Math.sin(a2) * 0.07), ctr, pc, pc);
    }
  }
  return b.geo();
}

const N = 2 * Math.ceil(RADIUS / CELL) + 1, PER = 11; // cells kept per side (they wrap around as you walk), plants per cell

export class GrassCarpet {
  constructor(scene, terrain, material, dens = 1) {
    this.t = terrain; this.dens = dens;
    const mk = (geo, max, reach) => {
      const m = new THREE.InstancedMesh(geo, material(reach), max);
      m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.name = 'carpet';
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
      return m;
    };
    this.meshes = [mk(tuftGeo(11), Math.round(3600 * dens), RADIUS), mk(coverGeo(12), Math.round(2200 * dens), RADIUS * 0.8), mk(flowerGeo(13), Math.round(700 * dens), RADIUS * 0.8)];
    this.cell = new Int32Array(N * N * 2).fill(1e9);
    this.num = new Uint8Array(N * N);
    this.kind = new Uint8Array(N * N * PER);
    this.mat = new Float32Array(N * N * PER * 16);
    this.col = new Float32Array(N * N * PER * 3);
    this.bare = null;          // (x, z) → nothing grows here: under a hut, around a camp fire
    this.d = new THREE.Object3D();
    this.palette = ['#ffffff', '#ffe14a', '#ff8fb0', '#ffa24a', '#c8a2ff'].map((c) => new THREE.Color(c));
  }

  clear(inside) { this.bare = inside; this.cell.fill(1e9); }

  /** the plants of one cell (candidates: 6 grass, 4 cover, 1 flower) */
  grow(i, j, slot) {
    const t = this.t, d = this.d, dens = this.dens;
    this.cell[slot * 2] = i; this.cell[slot * 2 + 1] = j;
    let n = 0;
    for (let k = 0; k < PER; k++) {
      const x = (i + h01(i, j, k * 3 + 1)) * CELL, z = (j + h01(i, j, k * 3 + 2)) * CELL;
      const zone = t.zoneAt(x, z);
      const pg = zone === 'jungle' ? 0.55 : zone === 'grass' ? 1 : zone === 'hill' ? 0.45 : 0;
      if (!pg) continue;
      const y = t.heightAt(x, z);
      if (y < 2.9) continue;
      if (this.bare?.(x, z)) continue;
      const pc = zone === 'jungle' ? 1 : zone === 'grass' ? 0.35 : 0.15, pf = zone === 'grass' ? 1 : 0;
      const r1 = h01(i, j, k * 3 + 3), r2 = h01(j, i, k + 40), dark = zone === 'jungle' ? 0.75 : 1;
      let kind, s, sy = 1, r, g, b;
      if (k < 6) {
        if (r1 > pg * dens) continue;
        kind = 0; s = 0.85 + 0.9 * r2; sy = 1 + r1 * 0.6;
        r = (0.8 + 0.5 * r2) * dark; g = (0.9 + 0.3 * r1) * dark; b = (0.65 + 0.4 * h01(i, j, k + 7)) * dark;
      } else if (k < 10) {
        if (r1 > pc * dens) continue;
        kind = 1; s = 0.9 + 0.9 * r2;
        r = (0.75 + 0.45 * r2) * dark; g = (0.85 + 0.3 * r1) * dark; b = (0.65 + 0.5 * h01(i, j, k + 5)) * dark;
      } else {
        if (r1 > 0.35 * pf * dens) continue;
        const c = this.palette[Math.floor(r2 * this.palette.length) % this.palette.length];
        kind = 2; s = 0.9 + 0.5 * r2; r = c.r; g = c.g; b = c.b;
      }
      d.position.set(x, y, z); d.rotation.set(0, h01(x, z, 9) * 6.28, 0); d.scale.set(s, s * sy, s); d.updateMatrix();
      const q = slot * PER + n++;
      this.kind[q] = kind; d.matrix.toArray(this.mat, q * 16);
      this.col[q * 3] = r; this.col[q * 3 + 1] = g; this.col[q * 3 + 2] = b;
    }
    this.num[slot] = n;
  }

  /** the field's view has changed: the cells in it → the three meshes */
  copy(v) {
    const R = Math.ceil(RADIUS / CELL), ci = Math.floor(v.x / CELL), cj = Math.floor(v.z / CELL), cnt = [0, 0, 0];
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
      const dx = (i + 0.5) * CELL - v.x, dz = (j + 0.5) * CELL - v.z, d = Math.hypot(dx, dz);
      if (d > RADIUS + 1) continue;
      const slot = (((i % N) + N) % N) * N + (((j % N) + N) % N);
      if (this.cell[slot * 2] !== i || this.cell[slot * 2 + 1] !== j) this.grow(i, j, slot);
      if (d > 5 && dx * v.fx + dz * v.fz + 2 < v.cos * d) continue;
      for (let q = slot * PER, e = q + this.num[slot]; q < e; q++) {
        const kind = this.kind[q], m = this.meshes[kind], n = cnt[kind];
        if (n >= m.instanceMatrix.count) continue;
        cnt[kind]++;
        const M = m.instanceMatrix.array, C = m.instanceColor.array, mat = this.mat, col = this.col;
        for (let u = 0, a = n * 16, b = q * 16; u < 16; u++) M[a + u] = mat[b + u];
        C[n * 3] = col[q * 3]; C[n * 3 + 1] = col[q * 3 + 1]; C[n * 3 + 2] = col[q * 3 + 2];
      }
    }
    this.meshes.forEach((m, k) => {
      const n = cnt[k]; m.count = n; m.visible = n > 0;
      if (!n) return;
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true;
      m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true;
    });
  }
}
