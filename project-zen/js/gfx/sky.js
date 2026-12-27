// js/gfx/sky.js — 百尺竿頭: the top of a hundred-foot pole. A few square metres to stand on, and under them the clouds. Whoever comes for you
// comes from pole to pole. In the last scene the stones under your feet fall away one after another, on YOUR time.
import * as THREE from 'three';
import { lit } from './materials.js';
import { makeRng } from '../rng.js';

const V = () => new THREE.Vector3(), D2R = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// where poles stand: [distance, height, angles]. From the outermost ring one gets to you in three jumps
const RINGS = [[1.22, 0, [-78, -52, -26, 0, 26, 52, 78]], [2.7, 0, [-65, -39, -13, 13, 39, 65]], [4.4, 0.05, [-78, -52, -26, 0, 26, 52, 78]], [6.5, 0.6, [-65, -39, -13, 13, 39, 65]]];
export const POLES = RINGS.map(([d, y, as]) => as.map((a) => ({ a, d, y, x: Math.sin(a * D2R) * d, z: -Math.cos(a * D2R) * d })));
const nearest = (ring, a) => POLES[ring].reduce((b, p) => Math.abs(p.a - a) < Math.abs(b.a - a) ? p : b);
// a figure is put on the pole nearest to where the scene wants him; who comes at you gets the way there
export function perch(q) {
  const ring = q.ring ?? RINGS.reduce((b, [d], i) => Math.abs(d - q.d) < Math.abs(RINGS[b][0] - q.d) ? i : b, 0), p = nearest(ring, q.a || 0), path = []; if (['blade', 'walk', 'dash', 'guard', 'leap'].includes(q.k)) for (let r = ring - 1, a = p.a; r >= 0; r--) { const n = nearest(r, a + (r === ring - 1 ? (q.side || 1) * 0.1 : 0)); path.push([n.x, n.y, n.z]); a = n.a; }
  return { ...q, a: p.a, d: p.d, y: p.y, perch: true, path, enter: 'grow' };
}

const T = 0.56, N = 3;   // a stone, and how many in a row
export class Tiles {
  constructor(g, w) {
    this.g = g; this.at0 = 0; this.plan = []; this.mat = lit(0xffffff, { roughness: 0.55, env: 0.6, facet: true }); this.m = new THREE.InstancedMesh(new THREE.CylinderGeometry(T * 0.692, T * 0.64, 0.13, 4, 1).rotateY(Math.PI / 4).translate(0, -0.065, 0), this.mat, N * N); this.m.frustumCulled = false; g.add(this.m);
    this.pale = new THREE.Color(w.light); this.red = new THREE.Color(0xff4a2e); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = V(); this.S = V(); this.C = new THREE.Color(); for (let i = 0; i < N * N; i++) this.m.setColorAt(i, this.pale);
    // 一歩: where there was nothing, there is a way
    this.way = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.05, 0.46), new THREE.MeshStandardMaterial({ color: 0x9fd6ff, roughness: 0.05, transparent: true, opacity: 0.72, envMapIntensity: 1.5, flatShading: true, depthWrite: false }), 60); this.way.frustumCulled = false; this.way.visible = false; g.add(this.way);
  }
  static spot(i) { return [(i % N - 1) * T, (Math.floor(i / N) - 1) * T]; }
  // which stone is under you; −1: none
  static under(x, z) { const c = Math.round(x / T) + 1, r = Math.round(z / T) + 1; return c < 0 || r < 0 || c >= N || r >= N ? -1 : r * N + c; }
  // every: one of them goes every so many seconds; gone: and is back after that long. You can always get from any of them to any other
  start(t, def = null, rng = makeRng(41)) {
    this.at0 = t; this.plan = []; this.path = null; this.way.visible = false; if (def) { const until = Array(N * N).fill(-1), ok = (list) => { const s = new Set(list), seen = [list[0]]; s.delete(list[0]); for (let k = 0; k < seen.length; k++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = seen[k] % N + dx, r = Math.floor(seen[k] / N) + dz, j = r * N + c; if (c >= 0 && r >= 0 && c < N && r < N && s.has(j)) { s.delete(j); seen.push(j); } } return !s.size; };
      let last = -1; for (let n = 0, at = def.first ?? 2.4; n < 60; n++, at += def.every) { const all = [...Array(N * N).keys()], free = all.filter((i) => until[i] < at && i !== last), pick = free.filter((i) => ok(all.filter((j) => j !== i && until[j] < at))); if (!pick.length) continue; const i = n === 0 ? 4 : pick[Math.floor(rng() * pick.length)]; until[i] = at + def.gone; last = i; this.plan.push({ i, at, back: at + def.gone }); } }
    this.at(t, []);
  }
  // all but the one you stand on
  part(t, keep) { const u = t - this.at0; this.plan = this.plan.filter((q) => q.at < u && q.i !== keep); for (let i = 0; i < N * N; i++) if (i !== keep && !this.plan.some((q) => q.i === i && q.back > u)) this.plan.push({ i, at: u + 0.7 + (i % 5) * 0.12, back: 1e9 }); for (const q of this.plan) q.back = Math.max(q.back, 1e9); }
  open(p, dir, t) { this.path = { p: p.clone(), d: dir.clone(), t }; this.way.visible = true; }
  // 0 there … 1 gone; w: how near it is to going
  state(i, u) { let out = 0, w = 0, fall = 0; for (const q of this.plan) if (q.i === i) { if (u >= q.at && u < q.back) { out = 1; fall = u - q.at; } else if (u >= q.back && u < q.back + 0.4) { out = 1 - (u - q.back) / 0.4; fall = -1; } else if (u < q.at && u > q.at - 1.7) w = 1 - (q.at - u) / 1.7; } return { out, w, fall }; }
  gone(i, t) { return i < 0 || (this.state(i, t - this.at0).out > 0.5 && this.state(i, t - this.at0).fall > 0.18); }
  warn(i, t) { return i < 0 ? 0 : this.state(i, t - this.at0).w; }
  at(t, ev) {
    const u = t - this.at0; for (let i = 0; i < N * N; i++) {
      const s = this.state(i, u), [x, z] = Tiles.spot(i), f = s.fall > 0 ? s.fall : 0, shake = s.w > 0 ? Math.sin(u * 46 + i) * 0.004 * (0.3 + s.w) : 0; if (ev && s.w > 0 && !(this.said ||= {})[i]) { this.said[i] = 1; ev.push({ type: 'crack', p: V().set(x, 0, z) }); } else if (!s.w) (this.said ||= {})[i] = 0; if (ev && f > 0 && f < 0.05 && this.fell !== i) { this.fell = i; ev.push({ type: 'fall', p: V().set(x, 0, z) }); }
      const k = s.out ? (s.fall < 0 ? 1 - s.out : f > 3 ? 0.001 : 1) : 1; this.m.setMatrixAt(i, this.M.compose(this.P.set(x + shake, -3.2 * f * f - 0.05 * s.w, z), this.Q.setFromEuler(this.E.set(f * (0.6 + (i % 3) * 0.3), 0, f * ((i % 4) - 1.5) * 0.5)), this.S.setScalar(Math.max(0.001, k)))); this.m.setColorAt(i, this.C.copy(this.pale).lerp(this.red, Math.min(1, s.w * 1.2)).multiplyScalar(i % 2 ? 1 : 0.9)); }
    this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true;
    if (this.path) { const { p, d, t: t1 } = this.path, q = this.Q.setFromAxisAngle(V().set(0, 1, 0), Math.atan2(d.x, d.z)); for (let i = 0; i < 60; i++) { const k = smooth(((t - t1) * 7 + 1.2 - i) / 2.2); this.way.setMatrixAt(i, this.M.compose(this.P.set(p.x + d.x * i * 0.62, -0.03 - (1 - k) * 0.6, p.z + d.z * i * 0.62), q, this.S.setScalar(Math.max(0.001, k)))); } this.way.instanceMatrix.needsUpdate = true; }
  }
}

// the poles, the crags behind them and the clouds they stand in
export function heights(g, w, r) {
  const top = new THREE.Color(w.light), low = new THREE.Color(w.sky), geo = (ra, rb, h, n) => { const q = new THREE.CylinderGeometry(ra, rb, h, n, 6).translate(0, -h / 2, 0).toNonIndexed(), p = q.attributes.position, c = new Float32Array(p.count * 3), C = new THREE.Color(), dark = new THREE.Color(w.dark); for (let i = 0; i < p.count; i += 3) { const y = -(p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / h; C.copy(y < 0.001 ? top : dark).lerp(top, y < 0.001 ? 0 : 0.12 + 0.3 * r()).lerp(low, y < 0.001 ? 0 : smooth((y - 0.22) * 1.9) * 0.9); for (let k = 0; k < 3; k++) { c[(i + k) * 3] = C.r; c[(i + k) * 3 + 1] = C.g; c[(i + k) * 3 + 2] = C.b; } } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q; };
  const mat = () => lit(0xffffff, { vertexColors: true, roughness: 0.92, env: 0.35, facet: true }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), P = V(), E = new THREE.Euler(), inst = (q, m, list) => { const im = new THREE.InstancedMesh(q, m, list.length); list.forEach(([x, y, z, sx, sy, sz, ry = 0], i) => im.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(sx, sy, sz)))); im.frustumCulled = false; g.add(im); return im; };
  // those straight ahead stand in the way of the walls (gates.js): they are only there when no walls come
  const pole = geo(0.3, 0.42, 24, 7), all = POLES.flat().map((p, i) => [p.x, p.y - 0.01, p.z, 1, 1, 1, i]); inst(pole, mat(), [[0, -0.14, 0, 2.1, 1, 2.1], ...all.filter((p) => Math.abs(p[0]) > 2.2)]); const mid = inst(pole, mat(), all.filter((p) => Math.abs(p[0]) <= 2.2));
  const far = []; while (far.length < 90) { const a = r() * 6.283, d = 9 + r() * 46, z = -Math.cos(a) * d; if (z < 0 && Math.abs(Math.sin(a) * d) < 3.4) continue; far.push([Math.sin(a) * d, -9 + r() * (d > 20 ? 17 : 9), z, 0.8 + r() * (d > 20 ? 5 : 1.6), 1.6, 0.8 + r() * (d > 20 ? 5 : 1.6), r() * 6]); } inst(geo(0.7, 1.05, 24, 6), mat(), far);
  const crags = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283 + r() * 0.2, d = 80 + r() * 70; return [Math.sin(a) * d, 4 + r() * 34, -Math.cos(a) * d, 9 + r() * 13, 3.4, 9 + r() * 13, r() * 6]; }); inst(geo(0.55, 1.25, 24, 7), mat(), crags);
  const puff = lit(0xffffff, { roughness: 1, env: 0.9, facet: true }), cl = Array.from({ length: 150 }, () => { const a = r() * 6.283, d = 3 + Math.sqrt(r()) * 150; return [Math.sin(a) * d, -17 - r() * 5, -Math.cos(a) * d, 7 + r() * 16, 2 + r() * 3.4, 7 + r() * 16, r() * 6]; }), clouds = inst(new THREE.IcosahedronGeometry(1, 1), puff, cl);
  return { clouds, crags, near: (on) => { mid.visible = on; } };
}
