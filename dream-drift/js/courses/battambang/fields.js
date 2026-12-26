// courses/battambang/fields.js — the rice right beside the road. The big blocks of map.js lie on the true plan; these
// plots follow the road itself: two rows of plots with a dike between them, gold, late, fresh green, young
// and cut in turn, as the plain looks at the end of November, with water in the ditch, reapers, sheaves and cattle where it is cut.
import * as THREE from 'three';
import * as khmer from '../khmer.js';
import { Shape, shapeDist } from '../../track/kit/index.js';
import { roadFinder } from '../../track/kit/scatter.js';
import { fbm2 } from '../../track/kit/land.js';
import { TOWN, NORRY, LEVEL, railDist } from './map.js';

/** colour and height of the standing crop, colours of its blades */
export const CROP = {
  ripe: { c: '#d8ac3c', h: 1.05 }, late: { c: '#b9ae40', h: 1.0 }, green: { c: '#7cae38', h: 0.92 }, young: { c: '#93bc48', h: 0.1 }, cut: { c: '#c0a166', h: 0.03 },
};
const BLADES = [
  [['ripe', 'late'], { density: 5, height: 1.75, colors: { root: '#8f7a30', tips: ['#dcb047', '#f3d675'] } }],
  [['green'], { density: 5, height: 1.6, colors: { root: '#3f7a28', tips: ['#7cbc38', '#b6dc55'] } }],
  [['young'], { density: 5, height: 0.8, colors: { root: '#5f9a30', tips: ['#9ccd42', '#c9e768'] } }],
  [['cut'], { density: 3.4, height: 0.30, colors: { root: '#9a7d46', tips: ['#cfb26c', '#e4cd8e'] } }],
];
const ROWS = [[1.3, 14.6], [16.2, 28.2]], LEN = 4;   // metres outside the wall; length of a cell along the road
// [side, from, to, crop of the first row, of the second, where the first row begins] in lap fractions
const RUNS = [
  [-1, 0.2835, 0.299, 'green', 'ripe', 2], [-1, 0.2995, 0.322, 'cut', 'ripe'], [-1, 0.3225, 0.346, 'cut', 'green'], [-1, 0.3465, 0.3735, 'cut', 'late'], [-1, 0.374, 0.3995, 'ripe', 'green', 2], [-1, 0.40, 0.4235, 'cut', 'ripe'], [-1, 0.424, 0.4495, 'cut', 'ripe'],
  [-1, 0.45, 0.4785, 'cut', 'green'], [-1, 0.479, 0.5015, 'ripe', 'green', 2], [-1, 0.502, 0.518, 'cut', 'ripe'], [-1, 0.5185, 0.532, 'late', 'ripe', 2], [-1, 0.5485, 0.560, 'green', 'ripe', 2],
  [1, 0.2745, 0.287, 'ripe', 'late'], [1, 0.2875, 0.299, 'green', 'ripe'], [1, 0.2995, 0.3115, 'cut', 'ripe'], [1, 0.337, 0.3535, 'ripe', 'green', 5.2], [1, 0.3765, 0.396, 'ripe', 'late'], [1, 0.3965, 0.4185, 'cut', 'green'], [1, 0.419, 0.4395, 'cut', 'ripe'],
  [1, 0.44, 0.4595, 'cut', 'ripe'], [1, 0.46, 0.4995, 'young', 'cut'], [1, 0.50, 0.5235, 'ripe', 'green'], [1, 0.524, 0.547, 'late', 'ripe'], [1, 0.556, 0.5665, 'ripe', 'green'],
  [-1, 0.6555, 0.6625, 'ripe', 'ripe'], [-1, 0.663, 0.717, 'cut', 'ripe'], [-1, 0.7175, 0.7235, 'green', 'ripe'], [1, 0.6555, 0.6775, 'ripe', 'late'], [1, 0.678, 0.70, 'late', 'ripe', 11], [1, 0.7005, 0.7245, 'ripe', 'green'],
  [1, 0.7525, 0.7625, 'green', 'ripe'], [1, 0.8155, 0.833, 'ripe', 'late', 3], [1, 0.8335, 0.8495, 'green', 'ripe'], [1, 0.857, 0.875, 'ripe', 'ripe'], [1, 0.8755, 0.8905, 'young', 'green'], [1, 0.891, 0.908, 'ripe', 'late'],
  [-1, 0.8365, 0.8505, 'late', 'green'], [-1, 0.8885, 0.902, 'green', 'ripe'],
];
/** the small canals that water them: [side, from, to]; middle and half width in metres outside the wall: far
 *  enough out that the driver sees the water over the guard posts */
export const DITCH = { at: 10.2, half: 4.2, level: -0.62, runs: [[-1, 0.426, 0.477], [1, 0.3985, 0.4375]] };

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sideOf = (t, k, x, z) => ((x - t.P[k].x) * t.R[k].x + (z - t.P[k].z) * t.R[k].z < 0 ? -1 : 1);
/** how much of a ditch there is here, 0 … 1 (for the terrain) */
export function ditch(track, x, z, k, edge) {
  if (edge < 1.2 || edge > 16) return 0;
  const f = k / track.N; for (const [s, a, b] of DITCH.runs) if (f > a && f < b && sideOf(track, k, x, z) === s) return smooth(DITCH.half + 0.8, DITCH.half - 1.8, Math.abs(edge - DITCH.at)) * smooth(0, 0.004, Math.min(f - a, b - f));
  return 0;
}
/** the land beside the road is higher than the plain: the first row stands at the driver's feet, not down in a hollow */
export const bankTop = (K, x, z, e) => (e < 19 && K.laneAt(x, z).run ? smooth(18.5, 14.8, e) : 0);
/** which run of plots lies here: K.runAt(x, z) → { crop, row, run } or null */
export function planLanes(K) {
  const t = K.ctx.track, near = roadFinder(t), map = { '-1': [], 1: [] }, out = { run: null, k: 0, edge: 0 };
  const runs = RUNS.map(([side, a, b, c0, c1, d0 = ROWS[0][0]]) => { const crops = [c0, c1], r = { side, d0, k0: Math.ceil(a * t.N), k1: Math.floor(b * t.N), crops }; r.dk = LEN / t.step; r.n = Math.max(1, Math.floor((r.k1 - r.k0) / r.dk)); r.dk = (r.k1 - r.k0) / r.n; for (let k = r.k0; k < r.k1; k++) map[side][k] = r; return r; });
  K.laneAt = (x, z) => { const q = near(x, z); out.k = q.k; out.edge = q.d - t.wallD(q.k); out.run = out.edge > 0 && out.edge < 30 ? map[sideOf(t, q.k, x, z)][q.k] || null : null; return out; };
  return (K.lanes = runs);
}

const sheet = (K) => (K.riceSheet ||= (() => { const m = K.groundMaterial([{ tex: 'grass', colors: ['#e6e6e6', '#ffffff'], size: 1.7, contrast: 0.75, relief: 0.8 }], { macro: 0.03 }); m.side = THREE.DoubleSide; return m; })());
/** standing crop as low blocks: put(x, y, z, normal, colour, shade) → index, then idx */
export function cropMesh(K, name, fill) {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  fill((x, y, z, n, hex, k) => { c.set(hex); pos.push(x, y, z); nor.push(...n); col.push(c.r * k, c.g * k, c.b * k); return pos.length / 3 - 1; }, idx);
  const g = new THREE.BufferGeometry(), F = (a) => new THREE.Float32BufferAttribute(a, 3); g.setAttribute('position', F(pos)); g.setAttribute('normal', F(nor)); g.setAttribute('color', F(col)); g.setAttribute('aMix', F(new Float32Array(pos.length))); g.setIndex(idx);
  const m = new THREE.Mesh(g, sheet(K)); m.name = name; m.receiveShadow = true; return K.add(m);
}

/** call it last: the plots keep out of everything that stands there already */
export function buildLanes(ctx, K, by) {
  const t = ctx.track, norry = { path: NORRY, width: 0 };
  const clear = (x, z, d) => { const e = K.offRoad(x, z); return Math.abs(e - d) < 0.8 && shapeDist(TOWN, x, z) > 2.5 && railDist(x, z) > 7 && shapeDist(norry, x, z) > 5 && ditch(t, x, z, K.laneAt(x, z).k, e) < 0.05 && K.keeps.every((s) => shapeDist(s, x, z) > 0.6); };
  cropMesh(K, 'lane-rice', (put, idx) => {
    for (const r of K.lanes) r.grid = r.crops.map((crop, row) => {
      const C = CROP[crop], d0 = row ? ROWS[1][0] : r.d0, d1 = ROWS[row][1], m = row ? 3 : 4, n = r.n, P = [], ok = [], jit = (i) => (fbm2(i * 0.7 + row * 9, r.k0 * 0.31, 1) - 0.5) * 1.6;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = r.k0 + Math.max(0.6 / t.step, Math.min(r.k1 - r.k0 - 0.6 / t.step, i * r.dk)), d = d0 + ((d1 - d0) * j) / m + (j === 0 || j === m ? jit(i + j * 5) * 0.5 : 0), a = t.pointAt(p, r.side * (t.wallD(Math.floor(p) % t.N) + d)); P.push({ x: a.x, z: a.z, ok: clear(a.x, a.z, d), y: 0, i: -1 }); }
      const at = (i, j) => P[j * (n + 1) + i], good = (i, j) => i >= 0 && j >= 0 && i < n && j < m && ok[j * n + i];
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) ok.push(at(i, j).ok && at(i + 1, j).ok && at(i, j + 1).ok && at(i + 1, j + 1).ok);
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        const q = at(i, j), inner = good(i, j) && good(i - 1, j) && good(i, j - 1) && good(i - 1, j - 1); if (!(good(i, j) || good(i - 1, j) || good(i, j - 1) || good(i - 1, j - 1))) continue;
        q.g = K.height(q.x, q.z); const w = fbm2(q.x * 0.35, q.z * 0.35, 2) - 0.5; q.y = q.g + 0.06 + C.h * (inner ? 1 + 0.35 * w : 0.6 + 0.5 * w); q.i = put(q.x, q.y, q.z, [w * 0.35, 1, -w * 0.35], C.c, 1 + 0.3 * w);
      }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        if (!good(i, j)) continue; const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; idx.push(q[0].i, q[2].i, q[1].i, q[0].i, q[3].i, q[2].i);
        if (C.h > 0.2) [[0, 1, i, j - 1], [1, 2, i + 1, j], [2, 3, i, j + 1], [3, 0, i - 1, j]].forEach(([a, b, u, v]) => { if (good(u, v)) return; const A = q[a], B = q[b], cx = (q[0].x + q[2].x) / 2, cz = (q[0].z + q[2].z) / 2, nx = (A.x + B.x) / 2 - cx, nz = (A.z + B.z) / 2 - cz, l = Math.hypot(nx, nz), N = [nx / l, 0.45, nz / l], o = [put(A.x, A.g - 0.1, A.z, N, C.c, 0.42), put(B.x, B.g - 0.1, B.z, N, C.c, 0.42), put(B.x, B.y, B.z, N, C.c, 0.92), put(A.x, A.y, A.z, N, C.c, 0.92)]; idx.push(o[0], o[2], o[1], o[0], o[3], o[2]); });
      }
      return { ok, n, m, d0, d1, crop };
    });
  });
  const cropAt = (x, z) => { const q = K.laneAt(x, z), r = q.run; if (!r) return null; for (const g of r.grid) if (q.edge > g.d0 + 0.15 && q.edge < g.d1 - 0.1) { const i = Math.floor((q.k - r.k0) / r.dk), j = Math.floor(((q.edge - g.d0) / (g.d1 - g.d0)) * g.m); return g.ok[j * g.n + i] ? g.crop : null; } return null; };
  for (const [names, o] of BLADES) K.grass({ kind: 'rice', min: ROWS[0][0], max: ROWS[1][1] + 0.5, outer: 0.8, ...o, where: (x, z) => (names.includes(cropAt(x, z)) ? 1 : 0) });

  // ---- water in the ditches, lilies on it, reeds along it
  const lilies = [];
  for (const [side, a, b] of DITCH.runs) {
    const n = Math.round((b - a) * t.length / 5) || 10, path = Array.from({ length: n + 1 }, (_, i) => { const p = by(a + ((b - a) * i) / n, side, DITCH.at); return [p.x, p.z]; });
    K.water({ path, width: DITCH.half * 2 + 3 }, { level: DITCH.level, kind: 'pond', flow: 0.25 });
lilies.push(...K.within({ path: path.slice(1, -1), width: 4.4 }, { n: 48, edge: 0.5, gap: 2, y: DITCH.level, margin: -50 }));
  }
  K.lotus(null, { level: DITCH.level, spots: lilies, flowers: ['#E0559F', '#ee8abb'], raised: 0, size: 1 });
  K.grass({ kind: 'reed', min: 5, max: 15.5, density: 1.6, height: 0.6, colors: { root: '#4f6d2c', tips: ['#86a83e', '#b9c465'] }, where: (x, z, e) => { const w = ditch(t, x, z, K.laneAt(x, z).k, e); return w > 0.02 && w < 0.42 ? 0.75 : 0; } });
  khmer.put(ctx, 'buffalo', [by(0.4335, -1, DITCH.at, { y: DITCH.level, turn: 0.6, variant: 2 }), by(0.4365, -1, DITCH.at - 0.8, { y: DITCH.level, turn: -0.5, variant: 2 }), by(0.4295, 1, DITCH.at, { y: DITCH.level, turn: 1.2, variant: 2 }), by(0.4685, -1, 4.2, { turn: 1.4, variant: 1 })]);
  khmer.put(ctx, 'ducks', [by(0.44, -1, DITCH.at, { y: DITCH.level, turn: 1 }), by(0.4175, 1, DITCH.at, { y: DITCH.level, turn: 1.4 })]);

  // ---- where it is cut: people bent over the stalks at the edge of the standing rice, sheaves behind them, cattle on the stubble
  const s = new Shape(); s.lathe([[0.02, 0], [0.30, 0.02], [0.24, 0.22], [0.11, 0.46], [0.20, 0.66], [0.34, 0.86], [0.12, 0.92], [0, 0.9]], { c: '#d8b455', surf: 'thatch', seg: 9 }).lathe([[0.12, 0.43], [0.135, 0.46], [0.12, 0.50]], { c: '#9a7a38', seg: 9 });
  const sheaves = []; for (const [side, a, b, d] of [[-1, 0.401, 0.422, 8.6], [-1, 0.503, 0.517, 6.2], [1, 0.4415, 0.4585, 6.5], [1, 0.3005, 0.311, 11], [-1, 0.686, 0.70, 13]]) for (let f = a, i = 0; f < b; f += 0.0021, i++) for (const q of [0, 1]) if ((i * 7 + q * 3) % 5) { const p = by(f, side, d + q * 3.4 + Math.sin(i * 5.3 + q) * 0.7, { turn: i * 1.7, s: 0.9 + 0.25 * Math.abs(Math.sin(i * 3 + q)) }); if (K.keeps.every((k) => shapeDist(k, p.x, p.z) > 0.5)) sheaves.push(p); }
  K.place(s, sheaves, { name: 'sheaves', to: [120] });
  khmer.put(ctx, 'bbReaper', [[-1, 0.4045, 13.2], [-1, 0.408, 13.6], [-1, 0.411, 13.0], [-1, 0.4155, 13.7], [-1, 0.419, 13.2], [1, 0.4425, 13.1], [1, 0.446, 13.6], [1, 0.4515, 13.2], [1, 0.456, 13.5], [-1, 0.506, 13.4], [-1, 0.5125, 13.1], [1, 0.3015, 13.5], [1, 0.3065, 13.2]].map(([side, f, d], i) => by(f, side, d, { turn: Math.PI + 0.35 * Math.sin(i * 2.1), variant: i % 4 })));
  khmer.put(ctx, 'zebu', [by(0.4205, -1, 7, { turn: 1.3, variant: 0 }), by(0.5155, -1, 6.5, { turn: -1.2, variant: 3 }), by(0.448, 1, 6.8, { turn: 1.7, variant: 1 }), by(0.4565, 1, 8.4, { turn: -1.0, variant: 0 }), by(0.317, -1, 7, { turn: 1.8, variant: 3 }), by(0.70, -1, 7, { turn: -1.5, variant: 0 })]);
}

// a reaper: back bent low, sickle hand at the foot of the stalks, a krama round the head; 3 stands up and holds a sheaf
khmer.part('bbReaper', { variants: 4, blob: [0.8, 0.9], to: [36, 150], cell: 0.05, build: (b, v, q) => {
  const w = { ...khmer.outfit(v % 2 ? 'woman' : 'man', v + 1), hat: 'krama', kramaHat: v % 3, q };
  if (v === 3) { khmer.figure(b, { ...w, hip: [0, 0.86, 0], hands: { l: [0.16, 1.02, 0.30], r: [-0.14, 1.12, 0.30] }, feet: { l: [0.12, 0, 0.05], r: [-0.12, 0, -0.05] } }); b.lathe([[0.02, -0.5], [0.16, -0.46], [0.07, 0], [0.15, 0.34], [0.22, 0.5], [0, 0.48]], { at: [0.02, 1.1, 0.34], rot: [0.2, 0, 1.2], c: '#d8b455', surf: 'thatch', seg: q ? 6 : 9 }); } else khmer.figure(b, { ...w, hip: [0, 0.80, -0.18], lean: 1.25, hands: { l: [0.15, 0.34, 0.52], r: [-0.13, 0.22, 0.44] }, feet: { l: [0.16, 0, 0.12], r: [-0.16, 0, -0.16] } });
} });
