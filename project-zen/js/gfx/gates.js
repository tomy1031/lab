// js/gfx/gates.js — 大道無門: walls come across the sky at you, on YOUR time. Each has an opening in the shape of someone: be that shape
// when it gets to you. The last one has none. (無門関, the preface: "the great way has no gate" — so break it.)
import * as THREE from 'three';
import { lit, basic, glow } from './materials.js';
import { COLORS } from '../config.js';

const V = () => new THREE.Vector3(), W = 1.72, H = 3.05, FROM = 11, PAST = 2.6;
// half of someone who stands: [out from the middle, up]
const BODY = [[0.3, -0.02], [0.34, 0.75], [0.4, 1.2], [0.36, 1.44], [0.2, 1.52], [0.19, 1.78], [0.1, 1.9]];
const outline = (kind, k) => {
  const half = BODY.map(([x, y]) => kind === 'low' ? [x * 1.75, y * 0.66] : [x, y]), all = [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
  const a = kind === 'leanL' ? 0.36 : kind === 'leanR' ? -0.36 : 0, dx = kind === 'left' ? -0.5 : kind === 'right' ? 0.5 : 0, c = Math.cos(a), s = Math.sin(a); return all.map(([x, y]) => [(x * c - y * s + dx) * k, Math.max(-0.02, (x * s + y * c)) * k]);
};
const inside = (P, x, y) => { let on = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };

export class Gates {
  constructor(g, w) {
    this.g = g; this.list = []; this.pale = lit(w.light, { roughness: 0.7, env: 0.45, facet: true }); this.rim = basic(COLORS.ai, { side: THREE.DoubleSide }); this.red = glow(COLORS.shu, 1, { side: THREE.DoubleSide });
    this.bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), this.pale, 120); this.bits.count = 0; this.bits.frustumCulled = false; g.add(this.bits); this.fly = []; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler();
  }
  // def: { v: m a second of the world, walls: [[when it reaches you, what shape]] }; eye: how tall you are
  start(t, def = null, eye = 1.6) {
    for (const q of this.list) { this.g.remove(q.o); q.o.traverse((m) => m.geometry?.dispose()); } this.list = []; this.fly = []; this.bits.count = 0; this.t0 = t; this.v = def?.v || 1.3; const k = this.k = eye / 1.6;
    for (const [at, kind] of def?.walls || []) {
      const s = new THREE.Shape([[-W, -0.5], [W, -0.5], [W, H], [-W, H]].map((p) => new THREE.Vector2(...p))), o = new THREE.Group(), P = kind === 'none' ? null : outline(kind, k); if (P) s.holes.push(new THREE.Path(P.map((p) => new THREE.Vector2(...p))));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }).translate(0, 0, -0.08), this.pale); o.add(m);
      if (P) { const n = P.length, a = []; for (let i = 0; i < n; i++) { const [x, y] = P[i], [u, v] = P[(i + 1) % n], L = Math.hypot(u - x, v - y) || 1, nx = (v - y) / L * 0.022, ny = -(u - x) / L * 0.022; a.push(x, y, 0, u, v, 0, u + nx, v + ny, 0, x, y, 0, u + nx, v + ny, 0, x + nx, y + ny, 0); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const r = new THREE.Mesh(e, this.rim); r.position.z = 0.084; o.add(r); }
      else { const r = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.216, 48), this.red); r.position.set(0, 1.28 * k, 0.09); o.add(r); }
      o.visible = false; this.g.add(o); this.list.push({ at, kind, P, o, z: -99, was: -99, broken: false, done: false });
    }
    this.at(t, []);
  }
  at(t, ev) {
    const u = t - this.t0; for (const q of this.list) { q.was = q.z; q.z = (u - q.at) * this.v; if (q.done && q.z < q.when - 0.02) q.done = false; const on = !q.broken && q.z > -FROM && q.z < PAST; if (on && !q.o.visible && ev && q.z < -FROM + 1) ev.push({ type: 'gate', p: V().set(0, 1.5, q.z), kind: q.kind }); q.o.visible = on; if (on) { const k = Math.min(1, (q.z + FROM) / 1.6), e = k * k * (3 - 2 * k); q.o.position.set(0, (1 - e) * -4.5, q.z); } }
    if (this.fly.length) { const d = t - (this.ft ?? t); for (const b of this.fly) { b.v.y -= 4.4 * d; b.p.addScaledVector(b.v, d); b.r += d * b.w; } this.fly = this.fly.filter((b) => b.p.y > -9); this.fly.forEach((b, i) => this.bits.setMatrixAt(i, this.M.compose(b.p, this.Q.setFromEuler(this.E.set(b.r, b.r * 0.7, b.s)), V().setScalar(b.k)))); this.bits.count = this.fly.length; this.bits.instanceMatrix.needsUpdate = true; } this.ft = t;
  }
  // the one that is in the plane of z now (it came over z since the last step); null: none. Asked once a step
  passing(z) { return this.list.find((q) => !q.broken && !q.done && q.was < z && q.z >= z && q.z - q.was < 1) || null; }
  // do you fit? head: where your head is, torso: points below it
  fits(q, head, torso) { if (!q.P) return false; const lean = q.kind.startsWith('lean'), r = 0.075; return [[0, r], [-r, 0], [r, 0], [0, -r]].every(([a, b]) => inside(q.P, head.x + a, head.y + b)) && (lean || torso.every((p) => inside(q.P, p.x, Math.max(0.05, p.y)))); }
  // the wall without an opening, if a fist that goes from a to b meets it
  shut(a, b) { return this.list.find((q) => !q.P && !q.broken && q.z > -FROM + 1 && q.z < 0.6 && (a.z - q.z - 0.08) >= -0.25 && b.z - q.z - 0.08 < 0.09 && Math.abs(b.x) < W && b.y < H) || null; }
  smash(q, at, dir) {
    q.broken = true; q.o.visible = false; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 120; i++) { const p = V().set((r() * 2 - 1) * W, r() * H, q.z), d = V().subVectors(p, at), l = Math.max(0.15, d.length()); this.fly.push({ p, v: d.multiplyScalar(0.9 / l).add(dir.clone().multiplyScalar(0.7 + 2.6 * Math.exp(-l * l))).add(V().set(r() - 0.5, r() * 0.9, r() - 0.5)), k: 0.05 + r() * 0.15, r: r() * 6, w: 2 + r() * 5, s: r() * 6 }); } this.ft = undefined;
  }
  get left() { return this.list.filter((q) => !q.broken && !q.done).length; }
}
