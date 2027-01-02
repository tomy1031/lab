// courses/phnompenh/bridges.js — the two bridges to Chroy Changvar, side by side: south a steel box girder of even depth on wide
// wall piers, with its water pipe; north a white concrete girder that swells towards its piers. Nothing above the deck but lamps.
import * as THREE from 'three';
import { mod, smoothstep } from '../../engine/util.js';
import { CITY, WATER } from './plan.js';
import { lamps } from './props.js';

const PIERS = [[84, 0.8], [110, 1], [160, 1], [186, 0.8]]; // x of the piers, and how much the north girder swells there
const nearPier = (x) => Math.max(...PIERS.map(([px, k]) => k * (1 - smoothstep(0, 23, Math.abs(x - px)))));

export function bridges(K, { a, b }) { // a, b: [from, to] samples of the south and the north crossing
  const t = K.ctx.track, S = K.ctx.kit.Shape, v = new THREE.Vector3(), out = [];
  const girder = ([k0, k1], half, depth, c, under, lift) => { // a trapezoid box under the deck, following the road
    const p = [], n = [], col = [], uv = [], srf = [], idx = [], A = new THREE.Color(c), B = new THREE.Color(under), P = new THREE.Vector3(); let len = 0;
    for (let k = k0; k <= k1; k += 2) {
      const kk = mod(k, t.N), O = t.P[kk], R = t.R[kk], d = depth(O.x), x = [[-half - 1.4, -lift], [-half, -lift - d], [half, -lift - d], [half + 1.4, -lift]]; len += 2 * t.step;
      for (const [i, j, nx, ny, C] of [[0, 1, -1, -0.25, A], [1, 2, 0, -1, B], [2, 3, 1, -0.25, A]]) for (const q of [i, j]) {
        P.copy(O).addScaledVector(R, x[q][0]); p.push(P.x, O.y + x[q][1], P.z); n.push(R.x * nx, ny, R.z * nx); const s = q === 0 || q === 3 ? 0.62 : 1; col.push(C.r * s, C.g * s, C.b * s); uv.push(len / 3, (x[q][1] + x[q][0]) / 3); srf.push(7, 20, 0, 255); }
      if (k > k0) { const o = p.length / 3 - 12; for (const q of [0, 2, 4]) idx.push(o + q, o + q + 1, o + q + 6, o + q + 1, o + q + 7, o + q + 6); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSurf', new THREE.Uint8BufferAttribute(srf, 4, true)); g.setIndex(idx);
    const m = new THREE.Mesh(g, K.solid({ side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.name = 'pp-girder'; K.add(m);
  };
  const lift = 1.0, sd = () => 2.4, nd = (x) => 1.3 + 3.9 * nearPier(x) ** 1.35;
  girder(a, 5.2, sd, '#c4baa6', '#8d8576', lift); girder(b, 4.6, nd, '#b4b8ba', '#8b8f92', lift);

  // ---- piers: south wide walls with round ends, north two flat blades
  const s = new S();
  for (const [[k0, k1], north] of [[a, false], [b, true]]) for (const [px] of PIERS) {
    let k = k0; for (let q = k0; q <= k1; q++) if (Math.abs(t.P[mod(q, t.N)].x - px) < Math.abs(t.P[mod(k, t.N)].x - px)) k = q;
    const kk = mod(k, t.N), P = t.P[kk], ry = Math.atan2(t.T[kk].x, t.T[kk].z), top = P.y - lift - (north ? nd(px) : sd()) + 0.1, foot = WATER - 3.5, h = top - foot;
    s.at([P.x, foot, P.z], [0, ry, 0], 1, (z) => {
      if (north) for (const d of [-2.1, 2.1]) z.box(1.1 * 1.6, h, 1.1, { at: [d, h / 2, 0], c: '#a9adb0', surf: 'concrete', bevel: 0.2 });
      else z.box(9.6, h, 1.9, { at: [0, h / 2, 0], c: '#a89c88', surf: 'concrete', bevel: 0.08 }).cyl(0.95, 0.95, h, { at: [4.8, 0, 0], c: '#a89c88', surf: 'concrete', seg: 12 }).cyl(0.95, 0.95, h, { at: [-4.8, 0, 0], c: '#a89c88', surf: 'concrete', seg: 12 }).box(11.4, 0.7, 2.6, { at: [0, h - 0.3, 0], c: '#b9ad98', surf: 'concrete', bevel: 0.1 });
      z.box(north ? 8.6 : 13.6, 1.5, north ? 4.4 : 4.6, { at: [0, 3.4, 0], c: north ? '#9b9f9f' : '#8f8371', surf: 'concrete', bevel: 0.35 }); // the cap at the waterline, dark where it is wet
      z.box(north ? 8.7 : 13.7, 0.7, north ? 4.5 : 4.7, { at: [0, 3.0, 0], c: '#5d564a', surf: 'concrete', bevel: 0.3 });
    });
  }
  // the pale green water pipe along the north side of the old bridge (seen from the way back), on brackets
  { const pts = []; for (let k = a[0] + 6; k <= a[1] - 6; k += 3) { t.pointAt(k, -t.wallD(mod(k, t.N)) - 0.55, v); pts.push([v.x, v.y - 1.0, v.z]); if (((k - a[0]) / 3) % 3 === 0) s.box(0.5, 0.16, 1.1, { at: [v.x, v.y - 1.42, v.z], c: '#7f7565', bevel: 0.03 }); }
    s.tube(pts, 0.34, { c: '#a9c2ae', gloss: 0.25, seg: 9 }); }
  K.merge([s], { name: 'pp-piers' });

  // ---- lamps: one arm over the road, a small upright banner below it
  const lamp = new S();
  lamp.lathe([[0.2, 0], [0.2, 0.5], [0.12, 0.7], [0.08, 5], [0.065, 7.6]], { c: '#c6ccd0', metal: 0.5, gloss: 0.5, seg: 8 }).tube([[0, 7.5, 0], [0, 8.0, 0.25], [0, 8.2, 0.9], [0, 8.25, 2.0]], 0.055, { c: '#c6ccd0', metal: 0.5, gloss: 0.5, seg: 6 })
    .box(0.28, 0.12, 0.8, { at: [0, 8.22, 2.2], c: '#8d9498', gloss: 0.4, bevel: 0.05 }).box(0.2, 0.05, 0.6, { at: [0, 8.14, 2.25], c: '#ffe6b0', glow: 0.95, bevel: 0.01 }).box(0.04, 1.7, 0.75, { at: [0, 5.2, 0.5], c: '#2c6fb8', bevel: 0.01 }).box(0.05, 0.5, 0.6, { at: [0, 5.5, 0.5], c: '#e8ecf0', bevel: 0.01 });
  const spots = [];
  for (const [[k0, k1], side] of [[a, 1], [b, 1], [a, -1], [b, -1]]) for (let k = k0 + (side > 0 ? 4 : 11); k < k1 - 3; k += 14) { const kk = mod(k, t.N); t.pointAt(k, side * (t.wallD(kk) + 0.55), v); const R = t.R[kk]; spots.push({ x: v.x, y: v.y, z: v.z, ry: Math.atan2(-side * R.x, -side * R.z) }); }
  lamps(K, 'bridge', spots, { shape: lamp, near: 50, far: 280 });
  // small flags of the country between the lamps, on both railings, as on holidays
  const poles = []; for (const [[k0, k1], side] of [[a, 1], [b, 1], [a, -1], [b, -1]]) for (let k = k0 + (side > 0 ? 11 : 4); k < k1 - 3; k += 28) { t.pointAt(k, side * (t.wallD(mod(k, t.N)) + 0.55), v); poles.push({ x: v.x, y: v.y, z: v.z }); }
  K.flags(poles, { design: 'cambodia', w: 1.7, h: 1.13, pole: 4.6, poleColor: '#d5dade', wave: 0.16, far: 240 });
  void out; void CITY;
}
