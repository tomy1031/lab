// js/game/view/weapons-fx.js — world-space effects of the weapons (browser): motion trails, glow cards for beams /
// flashes / glints, and sparks. Fixed pools and ring buffers: nothing is allocated per frame.
import * as THREE from 'three';
import { glowTexture } from '../../gfx/common.js';
import { makeTrailMaterial, makeGlowMaterial } from './weapons-shaders.js';

const RAW = 24;   // raw samples kept per trail (newest first)

/**
 * A ribbon between two histories (blade base / tip, or the two sides of a hammer head / fist). The raw samples
 * (one per frame) are resampled uniformly in time with Catmull-Rom splines, so the ribbon is smooth at any frame
 * rate and its length follows the speed.
 */
export class Trail {
  /** @param {number} segs ribbon segments  @param {number} color hex */
  constructor(segs, color) {
    this.N = segs;
    const nv = (segs + 1) * 2;
    this._pos = new Float32Array(nv * 3);
    this._int = new Float32Array(nv);
    const t = new Float32Array(nv * 2), idx = [];
    for (let i = 0; i <= segs; i++) {
      t[i * 4] = i / segs; t[i * 4 + 1] = 0; t[i * 4 + 2] = i / segs; t[i * 4 + 3] = 1;
      if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    this._posAttr = new THREE.BufferAttribute(this._pos, 3).setUsage(THREE.DynamicDrawUsage);
    this._intAttr = new THREE.BufferAttribute(this._int, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this._posAttr);
    g.setAttribute('aT', new THREE.BufferAttribute(t, 2));
    g.setAttribute('aI', this._intAttr);
    g.setIndex(idx);
    this.material = makeTrailMaterial(color);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 35;
    this.mesh.visible = false;
    this._t = new Float64Array(RAW);
    this._a = new Float32Array(RAW * 3);
    this._b = new Float32Array(RAW * 3);
    this._s = new Float32Array(RAW);
    this._head = 0; this._count = 0;
  }

  /** Forget the history (teleport, loadout change, pause). */
  reset() { this._count = 0; this.mesh.visible = false; }

  /** 'blade' (bright towards the tip edge) or 'streak' (bright in the middle). */
  setMode(mode) { this.material.uniforms.uMode.value = mode === 'streak' ? 1 : 0; }

  /** Add the current sample: two world points and an intensity 0..1. */
  push(time, a, b, intensity) {
    if (this._count > 0 && time - this._t[this._head] < 1e-4) { /* same frame: overwrite */ }
    else { this._head = (this._head + 1) % RAW; this._count = Math.min(RAW, this._count + 1); }
    const h = this._head, o = h * 3;
    this._t[h] = time;
    this._a[o] = a.x; this._a[o + 1] = a.y; this._a[o + 2] = a.z;
    this._b[o] = b.x; this._b[o + 1] = b.y; this._b[o + 2] = b.z;
    this._s[h] = intensity;
  }

  _k(i) { return (this._head - Math.min(i, this._count - 1) + RAW * 2) % RAW; }

  /** Write the ribbon for the time span `life` (s) behind `time`. */
  build(time, life) {
    const n = this._count;
    if (n < 2) { this.mesh.visible = false; return; }
    let peak = 0;
    const P = this._pos, I = this._int, N = this.N;
    let j = 0;   // raw index (0 = newest) with t[j] >= T >= t[j + 1]
    for (let i = 0; i <= N; i++) {
      const age = life * i / N, T = time - age;
      while (j < n - 2 && this._t[this._k(j + 1)] > T) j++;
      const k1 = this._k(j), k2 = this._k(j + 1);
      const t1 = this._t[k1], t2 = this._t[k2];
      let f = t1 - t2 > 1e-6 ? (t1 - T) / (t1 - t2) : 0;
      let fade = 1 - age / life;
      if (T < t2 && j >= n - 2) { f = 1; fade = 0; }          // older than the history
      f = Math.max(0, Math.min(1, f));
      const k0 = this._k(Math.max(0, j - 1)), k3 = this._k(j + 2);
      const f2 = f * f, f3 = f2 * f;
      const c0 = -0.5 * f3 + f2 - 0.5 * f, c1 = 1.5 * f3 - 2.5 * f2 + 1, c2 = -1.5 * f3 + 2 * f2 + 0.5 * f, c3 = 0.5 * f3 - 0.5 * f2;
      for (let c = 0; c < 3; c++) {
        P[i * 6 + c] = c0 * this._a[k0 * 3 + c] + c1 * this._a[k1 * 3 + c] + c2 * this._a[k2 * 3 + c] + c3 * this._a[k3 * 3 + c];
        P[i * 6 + 3 + c] = c0 * this._b[k0 * 3 + c] + c1 * this._b[k1 * 3 + c] + c2 * this._b[k2 * 3 + c] + c3 * this._b[k3 * 3 + c];
      }
      const s = this._s[k1] + (this._s[k2] - this._s[k1]) * f;
      const v = s * Math.pow(Math.max(0, fade), 2.0);
      I[i * 2] = v; I[i * 2 + 1] = v;
      if (v > peak) peak = v;
    }
    this._posAttr.needsUpdate = true;
    this._intAttr.needsUpdate = true;
    this.mesh.visible = peak > 0.004;
  }

  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}

/**
 * A pool of glow cards in world space (the glow shader of the models): beams, flashes, glints. colour A = left,
 * colour B = right (per card `side`).
 */
export class FxCards {
  constructor(slots, colL, colR) {
    this.n = slots;
    const nv = slots * 8;
    this._pos = new Float32Array(nv * 3);
    this._axis = new Float32Array(nv * 3);
    this._glow = new Float32Array(nv * 4);
    this._glow2 = new Float32Array(nv * 2);
    const corner = new Float32Array(nv * 2), idx = [];
    for (let s = 0; s < slots; s++) {
      let v = s * 8;
      for (const cy of [-2, -1, 1, 2]) for (const cx of [-1, 1]) { corner[v * 2] = cx; corner[v * 2 + 1] = cy; v++; }
      const i0 = s * 8;
      for (let r = 0; r < 3; r++) { const a = i0 + r * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    const dyn = (arr, k) => new THREE.BufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this._pa = dyn(this._pos, 3));
    g.setAttribute('aAxis', this._aa = dyn(this._axis, 3));
    g.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
    g.setAttribute('aGlow', this._ga = dyn(this._glow, 4));
    g.setAttribute('aGlow2', this._g2 = dyn(this._glow2, 2));
    g.setIndex(idx);
    this.material = makeGlowMaterial(colL, colR);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 36;
    this._slot = [];
    for (let s = 0; s < slots; s++) this._slot.push({ on: false, age: 0, dur: 1, size: 0, size1: 0, int: 0, side: 0, white: 0, p: [0, 0, 0], ax: [0, 0, 0] });
    this._next = 0;
    this._dirty = true;
  }

  _take() {
    for (let k = 0; k < this.n; k++) { const s = this._slot[(this._next + k) % this.n]; if (!s.on) { this._next = (this._next + k + 1) % this.n; return s; } }
    const s = this._slot[this._next]; this._next = (this._next + 1) % this.n; return s;
  }

  /** A glow from p0 to p1 (half-width size → size1 over its life), fading out over dur seconds. */
  beam(p0, p1, size, intensity, side, white, dur, size1 = size) {
    const s = this._take();
    s.on = true; s.age = 0; s.dur = dur; s.size = size; s.size1 = size1; s.int = intensity; s.side = side; s.white = white;
    s.p[0] = (p0.x + p1.x) / 2; s.p[1] = (p0.y + p1.y) / 2; s.p[2] = (p0.z + p1.z) / 2;
    s.ax[0] = (p1.x - p0.x) / 2; s.ax[1] = (p1.y - p0.y) / 2; s.ax[2] = (p1.z - p0.z) / 2;
    this._dirty = true;
  }

  /** A round flash at p. */
  sprite(p, size, intensity, side, white, dur, size1 = size) {
    const s = this._take();
    s.on = true; s.age = 0; s.dur = dur; s.size = size; s.size1 = size1; s.int = intensity; s.side = side; s.white = white;
    s.p[0] = p.x; s.p[1] = p.y; s.p[2] = p.z; s.ax[0] = 0; s.ax[1] = 0; s.ax[2] = 0;
    this._dirty = true;
  }

  update(dt, time) {
    this.material.uniforms.uTime.value = time;
    if (!this._dirty) return;
    let any = false;
    for (let k = 0; k < this.n; k++) {
      const s = this._slot[k];
      if (s.on) { s.age += dt; if (s.age >= s.dur) s.on = false; }
      const f = s.on ? s.age / s.dur : 1;
      const int = s.on ? s.int * (1 - f) * (1 - f) : 0;
      const size = s.on ? s.size + (s.size1 - s.size) * f : 0;
      if (s.on) any = true;
      for (let v = k * 8; v < k * 8 + 8; v++) {
        this._pos[v * 3] = s.p[0]; this._pos[v * 3 + 1] = s.p[1]; this._pos[v * 3 + 2] = s.p[2];
        this._axis[v * 3] = s.ax[0]; this._axis[v * 3 + 1] = s.ax[1]; this._axis[v * 3 + 2] = s.ax[2];
        this._glow[v * 4] = size; this._glow[v * 4 + 1] = int; this._glow[v * 4 + 2] = s.side; this._glow[v * 4 + 3] = 0;
        this._glow2[v * 2] = 0; this._glow2[v * 2 + 1] = s.white;
      }
    }
    this._pa.needsUpdate = this._aa.needsUpdate = this._ga.needsUpdate = this._g2.needsUpdate = true;
    this._dirty = any;
    this.mesh.visible = any;
  }

  clear() { for (const s of this._slot) s.on = false; this._dirty = true; }
  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}

/** Small additive sparks (THREE.Points with the shared glow texture). */
export class Sparks {
  constructor(count) {
    this.n = count;
    this._pos = new Float32Array(count * 3);
    this._col = new Float32Array(count * 3);
    this._vel = new Float32Array(count * 3);
    this._base = new Float32Array(count * 3);
    this._age = new Float32Array(count).fill(1);
    this._life = new Float32Array(count).fill(1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this._pa = new THREE.BufferAttribute(this._pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', this._ca = new THREE.BufferAttribute(this._col, 3).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.PointsMaterial({
      size: 0.028, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 36;
    this.points.visible = false;
    this._next = 0;
    this._live = 0;
    this._seed = 1;
  }

  _rnd() { this._seed = (this._seed * 16807) % 2147483647; return this._seed / 2147483647; }

  /** Throw `count` sparks from p along velocity v (world, m/s) in colour c (THREE.Color, linear); `power` scales their speed. */
  burst(p, v, c, count, power = 1) {
    for (let i = 0; i < count; i++) {
      const k = this._next; this._next = (this._next + 1) % this.n;
      const o = k * 3;
      this._pos[o] = p.x; this._pos[o + 1] = p.y; this._pos[o + 2] = p.z;
      const sp = 1.2 + this._rnd() * 2.2;
      const rx = this._rnd() * 2 - 1, ry = this._rnd() * 2 - 1, rz = this._rnd() * 2 - 1;
      const f = 0.35 * power;   // a stronger swing carries the sparks further along its velocity
      this._vel[o] = v.x * f + rx * sp; this._vel[o + 1] = v.y * f + ry * sp + 0.6; this._vel[o + 2] = v.z * f + rz * sp;
      const w = this._rnd() * 0.5;
      this._base[o] = c.r + (1 - c.r) * w; this._base[o + 1] = c.g + (1 - c.g) * w; this._base[o + 2] = c.b + (1 - c.b) * w;
      this._age[k] = 0; this._life[k] = 0.22 + this._rnd() * 0.2;
    }
    this._live = 1;
    this.points.visible = true;
  }

  update(dt) {
    if (!this._live) return;
    let any = 0;
    const drag = Math.exp(-dt * 3.5);
    for (let k = 0; k < this.n; k++) {
      const o = k * 3;
      if (this._age[k] >= this._life[k]) { this._col[o] = this._col[o + 1] = this._col[o + 2] = 0; continue; }
      this._age[k] += dt;
      any = 1;
      this._vel[o + 1] -= 5 * dt;
      for (let c = 0; c < 3; c++) { this._vel[o + c] *= drag; this._pos[o + c] += this._vel[o + c] * dt; }
      const f = Math.max(0, 1 - this._age[k] / this._life[k]);
      const a = f * f * 1.6;
      this._col[o] = this._base[o] * a; this._col[o + 1] = this._base[o + 1] * a; this._col[o + 2] = this._base[o + 2] * a;
    }
    this._pa.needsUpdate = this._ca.needsUpdate = true;
    this._live = any;
    if (!any) this.points.visible = false;
  }

  clear() { this._age.fill(1); this._live = 1; }
  dispose() { this.points.geometry.dispose(); this.material.dispose(); }
}
