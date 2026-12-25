// courses/phnompenh/land.js — the ground: a flat city by a wide brown river, the hill of Wat Phnom, the tongue of land across
// the water, paved walks and squares, lawns, the sloping stone bank with its parapet.
import * as THREE from 'three';
import { texture } from '../../engine/assets.js';
import { shapeDist } from '../../track/kit/scatter.js';
import { AT, BED, CITY, HILL, PALACE_ROAD, PENINSULA, QUAY_X, WATER, WEST, hill } from './plan.js';
import { lite } from './props.js';

const west = { poly: WEST }, east = { poly: PENINSULA };
/** metres to the shore: negative on land */
export const shore = (x, z) => Math.min(shapeDist(west, x, z), shapeDist(east, x, z));
export const LAWNS = { // grass in the middle of the paving: [shape …] in scatter.js terms
  palace: { poly: [[23.4, -86], [30.4, -86], [30.2, 88], [23.4, 88]] }, museum: { poly: [[-14, -84], [16.8, -84], [16.8, -47], [-14, -47]] }, quay: { poly: [[56, -97], [68, -97], [68, 176], [56, 176]] },
  park: { poly: [[-34, 92], [16, 96], [22, 118], [-6, 134], [-46, 134]] }, garden: { circle: [...AT.garden, 26] },
};

export function land(K) {
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const [wx, wz] = AT.watphnom, lawns = Object.values(LAWNS);
  K.terrain({ size: 1100, hills: 0, base: CITY, flat: 400, below: -CITY, apron: 1500, patches: 0.35, macro: 0.012,
    layers: [{ tex: 'dirt', colors: ['#a89c88', '#bcae96'], size: 3.4, contrast: 0.55, relief: 0.5 }, { tex: 'grass', colors: ['#66782f', '#8a9a44'], size: 2.6 }, { tex: 'rock', colors: ['#7d6d5a', '#96846e'], size: 5, contrast: 0.7 }, { tex: 'litter', colors: ['#6f6a4a', '#8a8060'], size: 2.6 }],
    auto: {},
    shape: (x, z, y, i) => {
      const s = shore(x, z), h = hill(x - wx, z - wz), city = Math.min(CITY, i.edge < 6 ? i.roadY - 0.35 : CITY); // under the ramps the street level goes on
      return s > 0 ? city + (BED - city) * smooth(0, 9, s) : city + h; },
    mix: (x, y, z, i) => {
      const r = Math.hypot(x - wx, z - wz), s = shore(x, z), e = x > 190 ? 1 : 0;
      const lawn = lawns.some((l) => shapeDist(l, x, z) < 0) ? 1 : 0;
      return [Math.max(lawn, e * smooth(1, 6, i.edge), r < HILL.r + 6 ? 0.6 : 0, i.edge > 60 && i.n > 0.55 ? 0.7 : 0), s > -1 ? 1 : 0, r < HILL.r ? 0.75 : 0];
    } });
  K.water(null, { level: WATER, flow: 0, size: 1900, kind: { shallow: '#968a76', deep: '#67696b', foam: '#d8d0c0', depth: 18, wave: 0.8, size: 7, speed: 0.9, foamy: 0.25, clear: 0.2, swell: 0, bank: ['#a8bdd0', 0.62, 0.8] } });
}

const mats = new Map();
/** the road kit's paving as a ground material; tint: average colour */
export function paving(tex, tint, gloss = 0.1) {
  const key = tex + tint + gloss; if (mats.has(key)) return mats.get(key);
  const m = new THREE.MeshStandardMaterial({ map: texture(`tex/road/${tex}_c.webp`, { srgb: true, aniso: 8 }), normalMap: texture(`tex/road/${tex}_n.webp`, { srgb: false, aniso: 8 }), roughness: 1 - gloss, vertexColors: true });
  m.color.set(tint).multiplyScalar(2.86); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; mats.set(key, m); return m;
}
/** a flat paved area. shape: { rect } | { poly } | { circle }; tile in metres; ring: a stone edge round it */
export function pave(K, list, { tex = 'pavement', tint = '#a39f96', tile = 2.4, y = 0.012, gloss = 0.1 } = {}) {
  const pos = [], uv = [], col = [], idx = [];
  for (const s of [].concat(list)) {
    const pts = s.poly || (s.circle ? Array.from({ length: 48 }, (_, i) => [s.circle[0] + Math.cos((i / 48) * 6.2832) * s.circle[2], s.circle[1] + Math.sin((i / 48) * 6.2832) * s.circle[2]]) : (([x, z, w, d, r = 0]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = (a * w) / 2, v = (b * d) / 2; return [x + u * Math.cos(r) + v * Math.sin(r), z - u * Math.sin(r) + v * Math.cos(r)]; }))(s.rect));
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))), o = pos.length / 3, P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = -P.getY(i); pos.push(x, (s.y ?? CITY) + y, z); uv.push(x / tile, -z / tile); col.push(1, 1, 1); }
    for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + o);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, paving(tex, tint, gloss)); m.receiveShadow = true; m.name = 'pp-paving'; return K.add(m);
}

/** a paved band beside the road from the wall outwards: far(p) gives the x or the width it reaches */
export function walk(K, { from, to, side = 1, width = null, fromX = null, untilX = null, tint = '#a39f96', tex = 'pavement', tile = 2.4, y = -0.04, gloss = 0.1 }) {
  const t = K.ctx.track, a = Math.round(from * t.N), n = Math.round(((to > from ? to - from : 1 - from + to)) * t.N), pos = [], uv = [], col = [], idx = [], p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const k = (a + i) % t.N, R = t.R[k], P = t.P[k], w0 = Math.max(t.wallD(k) + 0.3, fromX ? (fromX(P.z) - P.x) / (R.x * side) : 0); let w1 = width != null ? w0 + width : w0 + 1; if (untilX != null) w1 = Math.max(w0 + 0.2, (untilX - P.x) / (R.x * side));
    for (const d of [w0, w1]) { p.copy(P).addScaledVector(R, side * d); pos.push(p.x, Math.max(CITY + 0.02, P.y + y), p.z); uv.push(p.x / tile, -p.z / tile); col.push(1, 1, 1); }
    if (i) { const o = i * 2; if (side > 0) idx.push(o - 2, o - 1, o, o - 1, o + 1, o); else idx.push(o - 2, o, o - 1, o - 1, o, o + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, paving(tex, tint, gloss)); m.receiveShadow = true; m.name = 'pp-walk'; return K.add(m);
}

/** the river's edge: terracotta parapet on the walk, sloping stained bank below it */
export function quayEdge(K, z0, z1) {
  const S = K.ctx.kit.Shape, s = new S(), L = 8, spots = [];
  for (let z = z0; z < z1 - 0.1; z += L) spots.push({ x: QUAY_X, y: CITY + 0.02, z });
  {
    const z = 0, c = L / 2;
    s.box(0.5, 0.42, L - 0.02, { at: [0, 0.22, c], c: '#8a4f42', surf: 'concrete', bevel: 0.03 }).box(0.62, 0.1, L, { at: [0, 0.47, c], c: '#9c5e4e', surf: 'concrete', bevel: 0.03 });
    for (let q = 0; q < 5; q++) s.box(0.05, 0.16, 1.1, { at: [-0.26, 0.23, z + 0.8 + q * 1.6], c: '#73402f', bevel: 0.02 });
    s.box(0.72, 0.66, 0.72, { at: [0, 0.33, z], c: '#8a4f42', surf: 'concrete', bevel: 0.05 });
  }
  const plain = new S().box(0.5, 0.42, L, { at: [0, 0.22, L / 2], c: '#8a4f42', surf: 'concrete', bevel: 0 }).box(0.62, 0.1, L, { at: [0, 0.47, L / 2], c: '#9c5e4e', surf: 'concrete', bevel: 0 }).box(0.72, 0.66, 0.72, { at: [0, 0.33, 0], c: '#8a4f42', surf: 'concrete', bevel: 0 });
  return K.place(lite(K) ? plain : [s, plain], spots, { to: lite(K) ? [300] : [60, 420], name: 'pp-parapet', cast: false });
}

/** the green strip of the quay between road and walk: how far the grass reaches (x); it is open at the shrine and at two crossings */
export const quayGrass = (z) => (z < -94 || Math.abs(z + 38) < 11 || Math.abs(z - 63) < 5 || Math.abs(z + 6) < 3 ? 0 : 66.4);
/** a stone edge along x between z0 and z1, wherever the strip is green */
export function quayKerb(K, z0, z1) {
  const s = new K.ctx.kit.Shape(), L = 2; let open = true;
  for (let z = z0; z < z1; z += L) { const x = quayGrass(z + 1); if (x) { s.box(0.24, 0.2, L - 0.02, { at: [x, 0.08, z + 1], c: '#cfc9bb', surf: 'concrete', bevel: 0.03 }); if (open || !quayGrass(z + 1 + L)) s.box(4.6, 0.2, 0.24, { at: [x - 2.4, 0.08, open ? z : z + L], c: '#cfc9bb', surf: 'concrete', bevel: 0.03 }); } open = !x; }
  return lite(K) ? null : K.place(s, [{ x: 0, y: CITY, z: 0 }], { name: 'pp-kerb', far: 400, cast: false });
}

/** the avenue between the palace wall and the lawn: a street of its own with a double yellow line, where the traffic goes by */
export function avenue(K) {
  const { x, w, z0, z1 } = PALACE_ROAD; pave(K, [{ rect: [x, (z0 + z1) / 2, w, z1 - z0] }], { tex: 'asphalt', tint: '#5c5e61', tile: 5, y: 0.014 });
  const s = new K.ctx.kit.Shape(); for (const k of [-1, 1]) { s.box(0.12, 0.02, z1 - z0 - 6, { at: [x + k * 0.13, 0.022, (z0 + z1) / 2], c: '#e5a92a', bevel: 0 }).box(0.26, 0.17, z1 - z0, { at: [x + k * (w / 2 + 0.1), 0.05, (z0 + z1) / 2], c: '#e9e5da', surf: 'concrete', bevel: 0.03 }); }
  return K.place(s, [{ x: 0, y: CITY, z: 0 }], { name: 'pp-avenue-line', far: 400 });
}

/** the river's sides: big stained stone slabs down to the water, dark where the waves reach */
export function banks(K) {
  const lines = [[[75, -520], [75, 190], [84, 226], [120, 250], [190, 262]], [[195, -520], [195, -110], [199, -72], [208, -40], [224, -16], [246, -8], [270, -18], [292, -46], [318, -92]].reverse()], P = [[-0.5, 0.03], [0.3, 0.02], [1.5, -0.24], [3, -1.42], [4.4, -3.0], [6, -4.9]], pos = [], uv = [], col = [], idx = [];
  for (const line of lines) {
    const pts = []; line.forEach(([x, z], i) => { if (!i) return pts.push([x, z]); const [a, b] = line[i - 1], n = Math.ceil(Math.hypot(x - a, z - b) / 6); for (let k = 1; k <= n; k++) pts.push([a + ((x - a) * k) / n, b + ((z - b) * k) / n]); return 0; });
    let len = 0; pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, sg = shore(x + nx * 2, z + nz * 2) > 0 ? 1 : -1; if (i) len += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      let v = 0; P.forEach(([d, h], j) => { if (j) v += Math.hypot(d - P[j - 1][0], h - P[j - 1][1]); pos.push(x + nx * d * sg, CITY + h, z + nz * d * sg); uv.push(len / 3.2, v / 3.2); const q = h < -1.6 ? 0.42 : h < -0.8 ? 0.72 : 1; col.push(q, q * (h < -1.6 ? 1.03 : 1), q); });
      if (i) for (let j = 0; j + 1 < P.length; j++) { const n = P.length, o = pos.length / 3 - n + j; if (sg > 0) idx.push(o - n, o - n + 1, o, o, o - n + 1, o + 1); else idx.push(o - n, o, o - n + 1, o, o + 1, o - n + 1); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const flip = g.attributes.normal; for (let i = 0; i < flip.count; i++) if (flip.getY(i) < 0) { for (let j = 0; j < idx.length; j += 3) [idx[j], idx[j + 1]] = [idx[j + 1], idx[j]]; g.setIndex(idx); g.computeVertexNormals(); break; }
  const m = new THREE.Mesh(g, paving('slabs', '#8d7f6b', 0.12)); m.material.side = THREE.DoubleSide; m.receiveShadow = true; m.name = 'pp-bank'; return K.add(m);
}
