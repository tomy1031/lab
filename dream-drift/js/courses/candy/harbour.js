// courses/candy/harbour.js — where the clouds are deep enough for ships: macaron balloons at their moorings, croissant boats, jetties,
// a crane, small islands of cake, and the lighthouse that wears soft ice.
import * as THREE from 'three';
import { SEA, SPOTS, rim } from './plan.js';
import { buildEdge, lawn } from './land.js';
import { geo, put, sweet } from './stuff.js';

const TINTS = ['#ffb9c4', '#bfeccd', '#ffe7ac', '#d8c6f6', '#bce4f6', '#ffcfa6'];
/** a small island: its outline, a lawn on top, the cake edge round it → height of its lawn */
export function islet(K, x, z, r, y, seed = 1, color = '#f3dfb8') {
  const P = Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2, q = r * (1 + 0.13 * Math.sin(a * 2 + seed) + 0.09 * Math.sin(a * 5 + seed * 3)); return [x + Math.cos(a) * q, z + Math.sin(a) * q]; });
  buildEdge(K, P, { top: () => y, scale: Math.min(1, r / 18), taper: 0.3, step: r > 18 || x > 300 ? 5 : 2.6 }); lawn(K, P, y - 0.1 * r / 18, color); return y;
}

export function buildHarbour(ctx, K) {
  DOCK.length = 0;
  const rng = K.rng, t = ctx.track, L = SPOTS.light;
  // the lighthouse on its rock of cake
  const ly = islet(K, L.x, L.z, L.r + 2, 2.2, 2); K.keep({ circle: [L.x, L.z, L.r] }); put(K, 'harbour', 'lighthouse', [{ x: L.x, z: L.z, y: ly - 0.1, ry: -2.6, s: 1.3 }], { near: 170 });

  // jetties from the skyway, close enough to read the faces: a balloon or a ship at the end of each. side 1 is the bay, -1 the open clouds
  const jet = [], crates = [], cranes = [], moor = [], boats = [], stalls = [], lamps = [], at = (f, side, off) => t.pointAt(Math.round(f * t.N), side * off);
  const frame = (f, side) => { const k = Math.round(f * t.N), w = t.wallD(k) + 0.5, y = t.P[k].y - 0.25, a = at(f, side, w), b = at(f, side, w + 20), ry = Math.atan2(b.x - a.x, b.z - a.z), s = Math.sin(ry), c = Math.cos(ry); return { y, ry, p: (d, q = 0) => ({ x: a.x + s * d + c * q, z: a.z + c * d - s * q }) }; };
  for (const [f, side, what] of [[0.516, 1, 'b'], [0.527, -1, 'b'], [0.551, 1, 's'], [0.566, -1, 'b'], [0.587, 1, 'b'], [0.599, -1, 's'], [0.624, 1, 'b'], [0.652, -1, 'b'], [0.656, 1, 's'], [0.681, 1, 'b'], [0.684, -1, 'b']]) {
    const { y, ry, p } = frame(f, side), n = 1; jet.push({ ...p(5.1), y, ry }); const e = p(10.5);
    for (const q of [[8.4, 1.0], [6.4, -1.0]]) if (rng.next() < 0.8) crates.push({ ...p(...q), y, ry: rng.next() * 3, s: 0.8 + rng.next() * 0.3 });
    for (let i = 0; i < 5 * n; i++) DOCK.push({ ...p(1.6 + i * 1.6 + rng.next(), (i % 2 ? -1 : 1) * (0.5 + rng.next() * 0.9)), y, ry: ry + Math.PI });
    if (what === 's') boats.push({ ...p(14.5), y: y - 1.6, ry: ry + Math.PI / 2 * side, s: 1.55 }); else moor.push({ x: e.x + Math.sin(ry) * 5.5, z: e.z + Math.cos(ry) * 5.5, y: y + 0.6, ry, low: 1 });
  }
  for (const [f, side] of [[0.539, -1], [0.573, 1], [0.609, 1], [0.64, 1], [0.669, -1]]) { // quays along the road: a stall, a crane, freight, people
    const { y, ry, p } = frame(f, side); for (const q of [-5, 5]) for (const d of [2.2, 6.3]) jet.push({ ...p(d, q), y, ry: ry + Math.PI / 2 });
    stalls.push({ ...p(5.6, 4), y, ry: ry + Math.PI, s: 1.25 }); cranes.push({ ...p(6.2, -5.5), y, ry: ry - Math.PI / 2 + 0.4 }); lamps.push({ ...p(1.1, 9), y, ry: ry + Math.PI }, { ...p(1.1, -9), y, ry: ry + Math.PI });
    for (const q of [[6, 0, 1.1], [4.6, -1.4, 0.9], [7, -1.8, 0.8], [6.4, 8, 1]]) crates.push({ ...p(q[0], q[1]), y, ry: rng.next() * 3, s: q[2] });
    for (let i = 0; i < 9; i++) DOCK.push({ ...p(1.0 + rng.next() * 2.2, -8 + i * 2 + rng.next()), y, ry: ry + Math.PI });
  }
  put(K, 'harbour', 'jetty', jet, { near: K.q0.fine ? 46 : 26 }); put(K, 'harbour', 'crate', crates, { near: 30, far: 150 }); put(K, 'harbour', 'crane', cranes, { near: 70 }); put(K, 'town', 'stall', stalls, { near: 40, far: 260 }); put(K, 'town', 'lamp', lamps, { near: 45, far: 220 });
  for (let i = 0; i < 8; i++) { const b = { ...at(0.5 + rng.next() * 0.2, rng.sign(), 46 + rng.next() * 60), y: rng.next() * 7 - 6, ry: rng.next() * 6.3 }; if (rim(b.x, b.z) > 7 && Math.hypot(b.x - L.x, b.z - L.z) > 28) boats.push(b); } // sailing on heaps of cloud

  // the ones in the air: moored low, or sailing in a wide ring round the island
  const fly = [...moor]; const F = K.q0.fine ? 15 : 9; for (let i = 0; i < F; i++) { const a = (i / F) * 6.283 + rng.next() * 0.3, r = 190 + rng.next() * 170; fly.push({ x: 90 + Math.cos(a) * r, z: 20 + Math.sin(a) * r, y: 14 + rng.next() * 62, ry: rng.next() * 6 }); }
  movers(K, 'balloon', fly, K.q0.fine ? 66 : 42, (o, i, T, m) => { const low = o.low ? 0.45 : 1; m.y = o.y + Math.sin(T * 0.45 + i * 1.7) * 1.1 * low; m.x = o.x + (o.low ? 0 : Math.sin(T * 0.035 + i) * 26); m.z = o.z + (o.low ? 0 : Math.cos(T * 0.03 + i * 2) * 26); m.ry = o.ry + T * 0.03 * low; m.rz = Math.sin(T * 0.6 + i) * 0.035; });
  BOATS.length = 0; BOATS.push(...boats);
  movers(K, 'croissant', boats, 80, (o, i, T, m) => { m.x = o.x; m.z = o.z; m.y = (o.y ?? SEA + 0.9) + Math.sin(T * 0.8 + i) * 0.35; m.ry = o.ry + Math.sin(T * 0.2 + i) * 0.12; m.rz = Math.sin(T * 0.9 + i * 2) * 0.05; }, 1.25);
  for (const [x, z, r, y] of [[420, -60, 24, 6], [360, 210, 30, 2], [250, 330, 22, 10], [-230, 40, 34, 4], [-200, -190, 26, 12], [90, -390, 36, 8], [430, 60, 16, 22], [190, -20, 9, -6], [320, -330, 28, 3]].slice(0, K.q0.fine ? 9 : 5)) { islet(K, x, z, r, y, x * 0.1, '#bfe0b0'); }
}
/** where people stand on the jetties: filled by buildHarbour */
export const DOCK = [], BOATS = [];                                                               // and where ships float: clouds.js puts a heap under each

const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
/** copies that all move all the time: move(spot, i, time, out) sets out.x y z ry rz. Two draws: near and far */
export function movers(K, node, spots, near, move, size = 1, file = 'harbour') {
  const mat = sweet(K), sets = [geo(file, node), geo(file, node + '_far')].map((g, i) => { const m = new THREE.InstancedMesh(g, mat, spots.length); m.castShadow = !i; m.receiveShadow = true; m.frustumCulled = false; m.name = node; m.setColorAt(0, new THREE.Color(1, 1, 1)); return K.add(m) || m; }), C = spots.map((o, i) => new THREE.Color(o.c || (node === 'balloon' ? TINTS[i % TINTS.length] : '#ffffff'))), out = {};
  K.every((dt, t, cam) => {
    const n = [0, 0]; spots.forEach((o, i) => { out.ry = out.rz = 0; move(o, i, t, out); const k = Math.hypot(out.x - cam.position.x, out.y - cam.position.y, out.z - cam.position.z) < near * K.q.dist ? 0 : 1; M.compose(p.set(out.x, out.y, out.z), q.setFromEuler(e.set(0, out.ry, out.rz, 'YXZ')), s.setScalar((o.s || 1) * size)); sets[k].setMatrixAt(n[k], M); sets[k].setColorAt(n[k]++, C[i]); });
    sets.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
  });
  return sets;
}
