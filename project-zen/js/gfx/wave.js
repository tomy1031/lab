// js/gfx/wave.js — a wave the height of an office building, all the way round in front of you. It comes on YOUR time: stand still and
// it stands, with its crest over you. Turn time back and it draws back into the sea.
import * as THREE from 'three';
import { lit } from './materials.js';

const V = () => new THREE.Vector3(), D2R = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const fr = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
// from the back foot over the crest to the water in front of you: [toward you, up], for a height of 1. A swell; and the same wave about to break
const SWELL = [[-1.7, 0], [-1.2, 0.26], [-0.8, 0.52], [-0.45, 0.78], [-0.15, 0.95], [0.02, 1], [0.12, 0.98], [0.22, 0.9], [0.33, 0.74], [0.46, 0.52], [0.62, 0.3], [0.82, 0.12], [1.15, 0]];
const BREAK = [[-1.5, 0], [-1.05, 0.3], [-0.68, 0.6], [-0.3, 0.88], [0.1, 1.03], [0.52, 1.02], [0.86, 0.86], [0.95, 0.66], [0.62, 0.72], [0.24, 0.6], [0.1, 0.34], [0.3, 0.1], [0.95, 0]];
const NU = 46, NV = SWELL.length, FROM = -96, TO = 96, LIP = 7;

export class Wave {
  constructor(g, w) {
    const N = (NU - 1) * (NV - 1) * 6, geo = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 3); this.grid = new Float32Array(NU * NV * 3); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3).fill(0.577), 3));
    // dark at the foot, clear green-blue where the light comes through the thin upper part
    // bands of colour that run along it, as in the old prints: deep at the foot, green where the light comes through under the crest, white where it breaks
    const col = new Float32Array(N * 3), C = (h) => new THREE.Color(h), deep = C(w.dark), mid = C(0x1f7fa6), thin = C(0x5cc7c4), foam = C(0xf4fbfb), t = C(0); let o = 0; this.idx = []; for (let u = 0; u < NU - 1; u++) for (let v = 0; v < NV - 1; v++) for (const [du, dv] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { this.idx.push((u + du) * NV + v + dv); }
    const FACE = [1, 0.9, 0.7, 0.45, 0.2, 0, 0, 0.12, 0.3, 0.52, 0.74, 0.92];   // how deep the water is there: 0 the crest … 1 the foot
    for (let i = 0; i < N; i += 3) { const cell = Math.floor(i / 6), v = cell % (NV - 1), u = Math.floor(cell / (NV - 1)), k = fr(i * 0.37 + 3), lane = fr(u * 2.13 + 0.7), d = clamp(FACE[v] + (k - 0.5) * 0.08 + (lane - 0.5) * 0.3 * (v > 6 ? 1 : 0.4), 0, 1); if (v === 5 || v === 6 || (v === 4 && k > 0.45)) t.copy(foam).lerp(thin, k * 0.25); else { if (d < 0.4) t.copy(thin).lerp(mid, d / 0.4); else t.copy(mid).lerp(deep, (d - 0.4) / 0.6); if (v > 6 && fr(u * 5.31 + 0.2) > 0.74) t.lerp(foam, [0.6, 0.34, 0.16, 0.06, 0][v - 7]); } for (let j = 0; j < 3; j++) { col[o++] = t.r; col[o++] = t.g; col[o++] = t.b; } }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.mesh = new THREE.Mesh(geo, lit(0xffffff, { vertexColors: true, roughness: 0.62, env: 0.3, facet: true, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; g.add(this.mesh);
    // the claws of foam that hang from the crest, and the drops before them
    this.n = 190; this.foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), lit(0xffffff, { roughness: 0.8, env: 0.5, facet: true }), this.n); this.foam.frustumCulled = false; g.add(this.foam);
    this.high = 17; this.far = 58; this.near = 5.2; this.time = null; this.t0 = 0; this.k = 0; this.was = -1; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = V(); this.P = V(); this.E = new THREE.Euler(); this.shape(0, 0);
  }
  // time: how many seconds of the world until it is over you (undefined: it stays out there)
  start(t, time) { this.t0 = t; this.time = time ?? null; this.rung = 0; this.at(t, []); }
  at(t, ev) {
    const u = Math.max(0, t - this.t0), k = this.time ? clamp(u / this.time, 0, 1.02) : 0.1 + 0.02 * Math.sin(t * 0.5); if (ev && this.time) { const n = Math.floor(k * 6); if (n > this.rung) ev.push({ type: 'surf', k: 0.4 + k * 0.6, p: V().set(0, 6, -this.R) }); this.rung = n; }
    this.k = k; if (Math.abs(k - this.was) > 1e-5 || !this.time) this.shape(k, t); this.was = k;
  }
  get over() { return !!this.time && this.k >= 1; }
  get left() { return this.time ? this.time * (1 - this.k) : 99; }
  shape(k, t) {
    // it comes evenly, and rises; it only begins to lean over in the last third
    const R = this.R = this.far + (this.near - this.far) * Math.pow(k, 0.82), curl = smooth((k - 0.35) / 0.55), H0 = this.high * (0.52 + 0.48 * smooth(k * 1.5)), G = this.grid;
    for (let u = 0; u < NU; u++) {
      const a = (FROM + (TO - FROM) * u / (NU - 1)), ar = a * D2R, dip = Math.exp(-((a - 21) ** 2) / 210), H = H0 * (1 - 0.52 * dip * (1 - 0.6 * smooth(k * 1.2)) - 0.42 * smooth((Math.abs(a) - 48) / 46) + 0.1 * Math.sin(a * 0.12 + 1) + 0.05 * Math.sin(u * 2.3)), c = clamp(curl * (1.05 - 0.4 * dip) + 0.1 * Math.sin(u * 1.7), 0, 1);
      for (let v = 0; v < NV; v++) { const x = SWELL[v][0] + (BREAK[v][0] - SWELL[v][0]) * c, y = SWELL[v][1] + (BREAK[v][1] - SWELL[v][1]) * c, j = fr(u * 13 + v * 7), r = Math.max(2.5, R + (0.95 - x) * H * 0.62 + (j - 0.5) * 0.07 * H), o = (u * NV + v) * 3; /* the face is drawn out sideways, up into the crest */ const br = ar + (v > 6 ? (v - 6) * 0.052 * (0.35 + 0.65 * c) * Math.tanh((a - 21) / 14) + 0.02 * (j - 0.5) : 0); G[o] = Math.sin(br) * r; G[o + 1] = Math.max(-0.4, y * H + (v && v < NV - 1 ? (fr(u * 5 + v * 31) - 0.5) * 0.06 * H + 0.012 * H * Math.sin(t * 1.3 + u) : -0.4)); G[o + 2] = -Math.cos(br) * r; }
    }
    const P = this.pos; for (let i = 0; i < this.idx.length; i++) { const s = this.idx[i] * 3; P[i * 3] = G[s]; P[i * 3 + 1] = G[s + 1]; P[i * 3 + 2] = G[s + 2]; } this.mesh.geometry.attributes.position.needsUpdate = true;
    for (let i = 0; i < this.n; i++) {
      const f = fr(i * 1.7) * (NU - 1.01), u = Math.floor(f), w = f - u, v = fr(i * 3.1) < 0.7 ? LIP : LIP - 1, o = (u * NV + v) * 3, o2 = ((u + 1) * NV + v) * 3, row = fr(i * 5.3), H = H0, hang = row * row * 0.16 * H * (0.25 + curl), r = Math.hypot(G[o], G[o + 2]), out = -row * 0.1 * H * curl / r;
      this.P.set(G[o] + (G[o2] - G[o]) * w, G[o + 1] + (G[o2 + 1] - G[o + 1]) * w - hang + 0.02 * H, G[o + 2] + (G[o2 + 2] - G[o + 2]) * w); this.P.x += this.P.x * out; this.P.z += this.P.z * out; const s = H * (0.052 - 0.038 * row) * (0.6 + 0.8 * fr(i * 9.7)) * (0.55 + 0.45 * curl);
      this.foam.setMatrixAt(i, this.M.compose(this.P, this.Q.setFromEuler(this.E.set(i, i * 2.1 + t * 0.3, i * 0.7)), this.S.set(s, s * (1 + row), s)));
    } this.foam.instanceMatrix.needsUpdate = true;
  }
}

// whoever walks on the water leaves rings; so does what falls into it. One draw
export class Ripples {
  constructor(g, max = 48) { this.max = max; this.list = []; this.m = new THREE.InstancedMesh(new THREE.RingGeometry(0.9, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), max); this.m.frustumCulled = false; this.m.position.y = 0.012; this.m.renderOrder = 1; g.add(this.m); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = V(); }
  add(p, r = 0.7) { this.list.push({ p: p.clone().setY(0), t: 0, r }); if (this.list.length > this.max) this.list.shift(); }
  update(gdt) { for (const q of this.list) q.t += gdt; this.list = this.list.filter((q) => q.t < 1.6 && q.t > -0.05); this.list.forEach((q, i) => { const k = q.t / 1.6; this.m.setMatrixAt(i, this.M.compose(q.p, this.Q, this.S.setScalar(0.08 + q.r * Math.sqrt(Math.max(0, k)) * (1 - 0.0 * k)))); }); this.m.count = this.list.length; this.m.instanceMatrix.needsUpdate = true; }
  clear() { this.list = []; this.m.count = 0; }
}
