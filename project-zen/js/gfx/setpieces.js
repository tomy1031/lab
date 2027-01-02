// js/gfx/setpieces.js — two things that hang. A tower that comes down out of the folded sky, roof first, with people standing on it
// the wrong way up; and the bell of the last gate, whose sound you can see. Both move on YOUR time.
import * as THREE from 'three';
import { lit } from './materials.js';

const pale = (hex, o = {}) => lit(hex, { roughness: 0.9, env: 0.35, facet: true, ...o });
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
function boxes(mat, list) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  list.forEach(([x, y, z, w, h, d], i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(w, h, d)))); m.frustumCulled = false; return m;
}

export class Hanging {
  constructor(group, w) {
    this.low = 5.5; this.high = 64; this.y = 999; this.t0 = 0; this.time = null; const g = this.g = new THREE.Group(); g.position.z = -7.6; group.add(g); const W = 6.6, D = 4.2, H = 96, floors = 30;
    // its roof is y = 0 and faces down; the storeys go up from there
    g.add(boxes(pale(w.light), [[0, H / 2 + 0.3, 0, W, H, D], [0, 0.15, 0, W + 0.5, 0.3, D + 0.5], [-1.9, -0.28, -1.5, 1.3, 0.56, 0.7], [2.2, -0.2, -1.5, 0.8, 0.4, 0.8]]));
    g.add(boxes(pale(w.dark), [...Array.from({ length: floors }, (_, i) => [0, 2 + i * 3.15, 0, W + 0.06, 1.5, D + 0.06]), [0.6, -0.75, -1.6, 0.07, 1.5, 0.07], [0, 0.32, 0, W + 0.56, 0.07, D + 0.56]]));
    g.add(boxes(pale(w.light), Array.from({ length: 7 }, (_, i) => [(i - 3) * (W / 6.4), H / 2 + 0.3, 0, 0.16, H, D + 0.2])));
    g.visible = false;
  }
  // arrive: seconds until it is here (0: it already is); undefined: it is not coming
  start(t, arrive) { this.t0 = t; this.time = arrive ?? null; this.here = arrive === 0; this.at(t, []); }
  at(t, ev) {
    if (this.time === null) { this.g.visible = false; this.y = 999; return 0; }
    const u = this.time > 0 ? (t - this.t0) / this.time : 1, was = this.y; this.y = this.low + (this.high - this.low) * (1 - ease(u)); this.g.position.y = this.y; this.g.visible = true;
    if (u >= 1 && !this.here) { this.here = true; ev.push({ type: 'dock', p: new THREE.Vector3(0, this.low, -5.6) }); }
    return was < 900 && u < 1 ? Math.sin(Math.PI * Math.min(1, u)) : 0;
  }
}

export class Gong {
  constructor(group, w) {
    this.p = new THREE.Vector3(0, 4.5, -10.4); this.r = 1.12; this.v = 7; this.far = 24; this.from = null; this.R = this.was = 0; this.swing = 0; const top = 6.75;
    group.add(boxes(pale(w.light), [[-2.7, 3.4, this.p.z, 0.42, 6.8, 0.42], [2.7, 3.4, this.p.z, 0.42, 6.8, 0.42], [0, 6.2, this.p.z, 6.4, 0.26, 0.3], [0, top + 0.12, this.p.z, 7.2, 0.34, 0.62], [0, top + 0.36, this.p.z, 7.8, 0.14, 1]]));
    const prof = [[0.01, 1.22], [0.42, 1.18], [0.72, 1.02], [0.82, 0.72], [0.86, 0.3], [0.9, -0.3], [0.95, -0.8], [1.06, -1.12], [1.06, -1.22], [0.9, -1.22], [0.8, -0.8]].map((q) => new THREE.Vector2(...q));
    const mat = lit(0x33446e, { roughness: 0.3, metalness: 0.5, env: 1.3, facet: true }); mat.side = THREE.DoubleSide; this.bell = new THREE.Group(); this.bell.position.set(0, top, this.p.z);
    const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), mat), band = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 5, 18), mat), ear = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 5, 10), mat), boss = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12), mat); m.castShadow = true;
    m.position.y = this.p.y - top; band.position.y = m.position.y - 0.45; band.rotation.x = Math.PI / 2; ear.position.y = m.position.y + 1.36; boss.position.set(0, m.position.y - 0.62, 0.95); boss.rotation.x = Math.PI / 2; this.bell.add(m, band, ear, boss); group.add(this.bell);
    // the sound, seen: a ring that runs over the snow and one that stands in the air
    const ring = (o) => { const q = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 96), new THREE.MeshBasicMaterial({ color: 0x3f5fb0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false })); q.userData.o = o; q.visible = false; group.add(q); return q; };
    this.floor = ring(0.75); this.floor.rotation.x = -Math.PI / 2; this.floor.position.set(0, 0.03, this.p.z); this.air = [0, 0.7, 1.4].map((lag, i) => { const q = ring([0.7, 0.4, 0.22][i]); q.position.copy(this.p); q.userData.lag = lag; return q; });
  }
  get ready() { return this.from === null || this.R >= this.far; }
  start() { this.from = null; this.R = this.was = 0; this.at(0); }
  strike(t, side = 1) { this.from = t; this.t = t; this.side = side; this.R = this.was = 0.01; }
  at(t) {
    this.was = this.R; const u = this.from === null ? 0 : t - this.from; this.R = this.from === null ? 0 : Math.min(this.far, 0.01 + u * this.v); this.bell.rotation.x = this.from === null ? 0 : (this.side || 1) * -0.16 * Math.exp(-u * 0.55) * Math.sin(u * 2.9);
    for (const q of [this.floor, ...this.air]) { const R = this.R - (q.userData.lag || 0), k = this.from === null || R <= 0.05 ? 0 : 1 - R / this.far; q.visible = k > 0.01; if (q.visible) { q.scale.setScalar(R); q.material.opacity = q.userData.o * k; } }
  }
  // did the sound pass over p in this step?
  passed(p) { const d = p.distanceTo(this.p); return this.R > this.was && d > this.was && d <= this.R; }
}
