// courses/angkor/planting.js — the forest of Angkor: tall pale dipterocarps bare up to a small high crown, a dense lower storey,
// sugar palms by the water, huge rain trees on the lawns, short mown grass
import * as THREE from 'three';
import { makeRng } from '../../engine/util.js';
import { SPECIES } from '../../track/kit/index.js';
import { Leafy } from '../../track/kit/trees.js';
import { forest } from './land.js';
import * as P from './plan.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, UP = V(0, 1, 0), sat = (v) => Math.max(0, Math.min(1, v));

/** clothe a crown of puffs { c, r } with leaf cards: light on the sunny outside, dark inside and underneath */
function crown(L, rng, puffs, lod, { per = 30, size = 0.9, tile = 'fine' } = {}) {
  const n = [per, Math.round(per * 0.42), 5][lod], S = [0.54, 0.84, 1.25][lod] * size, lo = Math.min(...puffs.map((p) => p.c.y - p.r.y)), hi = Math.max(...puffs.map((p) => p.c.y + p.r.y)), mid = puffs.reduce((s, p) => s.add(p.c), V()).divideScalar(puffs.length); mid.y = lo;
  for (const p of puffs) {
    const m = (p.r.x + p.r.y + p.r.z) / 3, off = rng.next() * TAU, h = (p.c.y - lo) / (hi - lo);
    L.blob(p.c, p.r.clone().multiplyScalar(0.72), lod ? 0 : 1, { col: L.shade(0.08 + 0.16 * h, 0.6).clone(), tile, shadeY: 0.55 });
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.7, a = off + i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * q, y, Math.sin(a) * q), at = d.clone().multiply(p.r).multiplyScalar(0.8 + rng.next() * 0.16).add(p.c);
      if (puffs.some((o) => o !== p && at.clone().sub(o.c).divide(o.r).lengthSq() < 0.5)) continue;
      const nor = d.clone().add(V(rng.next() - 0.5, rng.next() - 0.2, rng.next() - 0.5)).normalize(), r = V().crossVectors(Math.abs(nor.y) > 0.95 ? V(1) : UP, nor).normalize(), u = V().crossVectors(nor, r), w = rng.next() * TAU, z = S * m * (0.85 + rng.next() * 0.35), c = Math.cos(w) * z, s = Math.sin(w) * z;
      const k = sat((at.y - lo) / (hi - lo)), out = d.y * 0.5 + 0.5;
      L.card(at, r.clone().multiplyScalar(c).addScaledVector(u, s), u.clone().multiplyScalar(c).addScaledVector(r, -s), tile, (t) => t.clone().sub(p.c).divide(p.r).normalize().multiplyScalar(0.85).addScaledVector(t.clone().sub(mid).normalize(), 0.5).addScaledVector(UP, 0.2).normalize(), L.shade(0.62 * (0.4 * k + 0.6 * out) + 0.16 + (rng.next() - 0.5) * 0.2, 0.62 + 0.38 * sat(0.45 * out + 0.55 * k + 0.1)).clone());
    }
  }
}
/** Dipterocarpus alatus: straight as a mast, grey-white bark, no branch below two thirds, a small dense crown */
function mast(seed, lod, pal) {
  const H = 30, rng = makeRng(seed * 13 + 5), L = new Leafy(pal, H), lean = V((rng.next() - 0.5) * 2.4, 0, (rng.next() - 0.5) * 2.4), at = (y) => V(lean.x * (y / 30) ** 2, y, lean.z * (y / 30) ** 2), fat = 0.62 + rng.next() * 0.16;
  const ys = lod === 2 ? [-0.4, 3, 24] : lod ? [-0.4, 0.8, 3, 12, 25] : [-0.5, 0.25, 0.9, 2.2, 6, 11, 16, 21, 26], R = (y) => fat * (1 - 0.62 * sat(y / 28)) * (1 + 1.1 * Math.exp(-Math.max(0, y) / 0.7));
  L.tube(ys.map(at), ys.map(R), [10, 6, 4][lod], { shade: (p) => (0.5 + 0.5 * sat((p.y + 0.3) / 1.6)) * (1 - 0.35 * sat((p.y - 17) / 7)) * (0.92 + 0.16 * Math.sin(p.y * 1.7 + seed)), v: 1 });
  const puffs = [{ c: at(27.6), r: V(2.5, 1.7, 2.5) }], n = 7 + Math.floor(rng.next() * 3), a0 = rng.next() * TAU, one = rng.next() * TAU; // several clouds of leaves on rising limbs, more of them on one side
  for (let i = 0; i < n; i++) { const a = a0 + i * 2.4 + rng.next() * 0.7, y = 19.2 + (i / n) * 7.4 + rng.next() * 1.4, d = (2.4 + rng.next() * 3.0) * (1 - 0.55 * (i / n)) * (1 + 0.3 * Math.cos(a - one)), r = 1.5 + rng.next() * 1.1; puffs.push({ c: at(y).add(V(Math.cos(a) * d, 0, Math.sin(a) * d)), r: V(r * 1.25, r * 0.66, r * 1.25) }); }
  if (lod < 2) for (const p of puffs.slice(1)) { const f = at(p.c.y - 2.2), e = p.c.clone().lerp(f, 0.15), m = f.clone().lerp(e, 0.6); m.y -= 0.35; L.tube([f, m, e], [0.22, 0.13, 0.05], lod ? 3 : 5, { shade: () => 0.75 }); }
  crown(L, makeRng(seed + 9), lod === 2 ? puffs.filter((_, i) => i < 7 && i !== 2 && i !== 5) : puffs, lod, { per: 38, tile: 'fine' });
  return L;
}
/** the lower storey: several thin stems leaning apart under one loose, uneven crown that comes down low */
function thicket(seed, lod, pal) {
  const H = 9, rng = makeRng(seed * 29 + 3), L = new Leafy(pal, H), puffs = [], n = lod === 2 ? 4 : 8;
  for (let i = 0; i < n; i++) { const a = i * 2.4 + rng.next(), d = 0.6 + rng.next() * 2.4, y = 2.6 + (i / n) * 5 + rng.next() * 0.8, r = (lod === 2 ? 2.0 : 1.25) + rng.next() * 0.75; puffs.push({ c: V(Math.cos(a) * d, y, Math.sin(a) * d), r: V(r * 1.15, r * 0.82, r * 1.15) }); }
  if (lod < 2) for (let i = 0; i < 4; i++) { const p = puffs[(i * 2) % n], f = V((rng.next() - 0.5) * 0.9, -0.3, (rng.next() - 0.5) * 0.9); L.tube([f, f.clone().lerp(p.c, 0.5).add(V(0, 0.4, 0)), p.c], [0.17, 0.12, 0.05], lod ? 3 : 5, { shade: (q) => 0.45 + 0.4 * sat(q.y / 3) }); }
  crown(L, makeRng(seed + 5), puffs, lod, { per: 34, size: 0.95, tile: 'broad' });
  return L;
}
/** the crown of the silk-cotton tree on the roof of Ta Prohm; its trunk, limbs and roots are a model (tools/blender/courses/angkor/taprohm.py, LIMBS) */
function silk(seed, lod, pal) {
  const H = 30, rng = makeRng(seed + 40), L = new Leafy(pal, H), puffs = [{ c: V(0.4, 29.2, 0), r: V(2.8, 1.7, 2.8) }];
  for (const [y, a, l] of [[17.5, 0.45, 8.5], [19, 2.7, 8.5], [20.5, 4.5, 8], [22, 1.5, 7], [23.5, 5.7, 6.5], [25, 3.4, 6]]) for (const [f, up, r] of [[1.02, 4.9, 2.5], [0.74, 4.6, 2.0], [0.98, 3.9, 1.8]]) puffs.push({ c: V(Math.cos(a + (r < 2 ? 0.3 : 0)) * l * f, y + up, Math.sin(a + (r < 2 ? 0.3 : 0)) * l * f), r: V(r * 1.2, r * 0.62, r * 1.2) });
  crown(L, rng, lod === 2 ? puffs.filter((_, i) => i % 3 !== 2) : puffs, lod, { per: 34, tile: 'fine' }); return L;
}
SPECIES.angkorSilk = { f: silk, H: 30, r: 11, pal: 'jungle', near: 80, mid: 200 };
/** an old rain or fig tree that spreads wide over the road: a short fluted trunk, limbs like spokes, a broad uneven roof of leaves */
function giant(seed, lod, pal) {
  const H = 24, rng = makeRng(seed * 17 + 11), L = new Leafy(pal, H), n = 7, a0 = rng.next() * TAU, puffs = [], seg = [9, 6, 4][lod], hub = V((rng.next() - 0.5) * 0.8, 6.2, (rng.next() - 0.5) * 0.8);
  L.tube([V(0, -0.5, 0), V(0, 0.4, 0), V(0, 2.2, 0), V(hub.x * 0.6, 4.4, hub.z * 0.6), hub], [2.0, 1.45, 0.98, 0.95, 1.15], seg, { shade: (p, t, w) => (0.55 + 0.3 * sat(p.y / 4)) * (0.88 + 0.12 * Math.sin(w * 5 + seed)), v: 1 });
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + (rng.next() - 0.5) * 0.5, R = 8.2 + rng.next() * 3.6, y = 14.5 + rng.next() * 4, c = Math.cos(a), s = Math.sin(a), e = V(c * R, y, s * R), m = V(c * R * 0.42, 6.2 + (y - 6.2) * 0.62, s * R * 0.42); m.x += (rng.next() - 0.5) * 1.6; m.z += (rng.next() - 0.5) * 1.6;
    if (lod < 2 || i % 2) L.tube([hub, m, e], lod === 2 ? [0.6, 0.35, 0.1] : [0.62, 0.40, 0.13], lod ? 4 : 6, { shade: (p) => 0.62 - 0.2 * sat((p.y - 10) / 8) });
    if (!lod) { const b = a + (i % 2 ? 0.5 : -0.5); L.tube([m, V(Math.cos(b) * R * 0.75, y + 1.4, Math.sin(b) * R * 0.75)], [0.28, 0.08], 4, { shade: () => 0.5 }); }
    puffs.push({ c: e.clone().add(V(0, 0.9, 0)), r: V(3.3, 1.75, 3.3).multiplyScalar(0.9 + rng.next() * 0.25) }); if (lod < 2) puffs.push({ c: V(c * R * 0.78 + s * 2.4, y + 1.6, s * R * 0.78 - c * 2.4), r: V(2.7, 1.5, 2.7) });
  }
  for (let i = 0; i < 4; i++) { const a = a0 + 0.4 + i * 1.57, d = i ? 3.8 : 0; puffs.push({ c: V(Math.cos(a) * d, 19.6 + rng.next() * 1.4 + (i ? 0 : 1.2), Math.sin(a) * d), r: V(3.6, 1.9, 3.6) }); }
  crown(L, makeRng(seed + 3), puffs, lod, { per: 64, size: 0.62 + 0.18 * lod, tile: 'fine' }); return L;
}
SPECIES.angkorGiant = { f: giant, H: 24, r: 13, pal: 'jungle', near: 62, mid: 160 };
SPECIES.angkorMast = { f: mast, H: 30, r: 8, pal: 'jungle', near: 60, mid: 170 };
SPECIES.angkorThicket = { f: thicket, H: 9, r: 4.5, pal: 'jungle', near: 42, mid: 120 };

const DAY = { tall: { leaf: ['#1d4526', '#3f7334', '#98ae52'], bark: '#c9bba6' }, low: { leaf: ['#17391f', '#35682e', '#86a043'], bark: '#7d6a55' } };

// by night the leaves keep only a little colour of their own: blue and violet in the shade, a breath of light on the tips
const NIGHT = { tall: { leaf: ['#120f3c', '#2a3a86', '#5a86d8'], bark: '#6f6a9c', glow: 0.10 }, low: { leaf: ['#0d1836', '#1d4a72', '#2f9aa8'], bark: '#4a4474', glow: 0.12 }, wide: { leaf: ['#22103f', '#5a2a8c', '#c25ac8'], bark: '#5a4c80', glow: 0.22 }, silk: { leaf: ['#0c2a3c', '#1a7a78', '#5cf0c0'], bark: '#8a80b0', glow: 0.35 } };

export function planting(K, { track }) {
  const n = K.neon && NIGHT, TALL = n ? n.tall : DAY.tall, LOW = n ? n.low : DAY.low, wide = (p) => (n ? n.wide : p), palm = n ? { palette: { ...n.tall, dead: '#3a3560' } } : {}, fern = n ? { palette: n.low } : {};
  K.keep({ rect: [0, 0, P.MOAT.out * 2 + 8, P.MOAT.out * 2 + 8] }, P.SEH, P.SRAH_SRANG, P.CITY_MOAT, P.BAYON_POOL, P.RIVER, { rect: [P.BAYON.x, P.BAYON.z, 66, 76] }, { rect: [P.TA_KEO.x, P.TA_KEO.z, 52, 48] }, { poly: [[50, -120], [96, -118], [82, -140], [56, -146]] },
    { rect: [-84, -256, 104, 26] }, { rect: [-172, -278, 70, 60] }, { rect: [-65, -205, 70, 14] }, { rect: [10, -241, 26, 20] }, { rect: [5, -181, 26, 20] }, { rect: [-266, -70, 28, 28] }, { rect: [133, -40, 14, 92] }, { rect: [128, 28, 20, 20] }, { rect: [138, -62, 24, 30] });
  for (const [f, a, b] of [[P.SOUTH_GATE, -34, 14], [P.VICTORY_GATE, -34, 16]]) { const p = track.pointAt(f * track.N + a / track.step, 0), q = track.pointAt(f * track.N + b / track.step, 0); K.keep({ path: [[p.x, p.z], [q.x, q.z]], width: 32 }); } // nothing stands in front of the city gates
  { const p = track.pointAt(P.KRAVAN.f * track.N, track.wallD(Math.round(P.KRAVAN.f * track.N)) + P.KRAVAN.off - 3); K.keep({ circle: [p.x, p.z, 15.5] }); }
  const woods = (x, z) => (forest(x, z) > 0.6 ? 1 : 0), lawn = (x, z) => (forest(x, z) < 0.3 ? 1 : 0), island = (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < 64 ? 1 : 0);
  // by the road: masts with open floor between them, thicket behind
  K.trees('angkorMast', K.beside({ n: 270, min: 2.2, max: 34, gap: 4.6, where: woods }), { height: [27, 40], variants: 4, palette: TALL, tint: 0.2, lean: 0.03 });
  K.trees('angkorThicket', K.beside({ n: 330, min: 9, max: 44, gap: 4.6, where: woods }), { height: [5, 11], variants: 3, palette: LOW, tint: 0.25 });
  K.trees('angkorThicket', K.around({ n: 620, min: 42, max: 300, gap: 8, where: woods }), { height: [11, 19], variants: 3, palette: LOW, near: 0.5, tint: 0.25, cast: false });
  K.trees('angkorMast', K.around({ n: 260, min: 36, max: 220, gap: 11, where: woods }), { height: [25, 36], variants: 3, palette: TALL, near: 0.6, tint: 0.2, cast: false });
  K.trees('bush', K.beside({ n: 240, min: 1.5, max: 22, gap: 2.4, where: woods }), { height: [0.7, 1.9], variants: 2, palette: LOW, cast: false });
  K.trees('fern', K.beside({ n: 260, min: 0.8, max: 12, gap: 1.6, where: woods }), { variants: 2, cast: false, ...fern });
  // the road to the South Gate runs under a roof of leaves: wide old crowns that meet over the asphalt
  const arch = []; for (const [from, to, n] of [[0.752, 0.828, 15]]) for (let i = 0; i < n; i++) { const f = from + ((to - from) * (i + 0.5)) / n, k = Math.round(f * track.N) % track.N, s = i % 2 ? 1 : -1, p = track.pointAt(f * track.N, s * (track.wallD(k) + 3 + ((i * 5) % 3) * 1.2)); arch.push({ x: p.x, z: p.z, h: 21 + ((i * 7) % 5) * 1.5 }); }
  K.trees('angkorGiant', arch, { variants: 2, seed: 4, palette: wide({ leaf: ['#1c4526', '#3d7232', '#96b050'], bark: '#7d6f60' }) });
  K.trees('angkorSilk', [{ x: 132.6, z: -62, y: -0.2, ry: -Math.PI / 2 }], { height: [30, 30], variants: 1, lean: 0, palette: n ? n.silk : { leaf: ['#285a2c', '#548c3a', '#b0c465'] } });
  // Phnom Bakheng: a wooded hill
  const hill = []; for (let i = 0; i < 95; i++) { const a = i * 2.39996, r = Math.sqrt((i + 1.5) / 96) * P.BAKHENG.r * 0.92; if (r > 9) hill.push({ x: P.BAKHENG.x + Math.cos(a) * r, z: P.BAKHENG.z + Math.sin(a) * r }); }
  K.trees('angkorThicket', hill.filter((p) => p.x > -400), { height: [10, 16], variants: 2, palette: LOW, near: 0.5, tint: 0.25, cast: false });
  // inside the outer wall of the temple: forest all round, the lawn in front with a few palms
  const isl = []; for (let i = 0; i < 260 && isl.length < 120; i++) { const a = i * 2.39996, x = Math.sin(i * 12.9898) * 63, z = Math.sin(i * 78.233 + 1) * 63; void a; if (Math.max(Math.abs(x - 14), Math.abs(z)) > 50 && x > -48) isl.push({ x, z }); }
  K.trees('angkorThicket', isl, { height: [6, 10], variants: 3, palette: n ? LOW : { ...LOW, leaf: ['#17351f', '#2f5a2c', '#667f3f'] }, tint: 0.25, cast: false });
  K.trees('sugarPalm', [[-34, -30], [-40, 26], [-30, -47], [-36, 48], [-47, -39], [-46, 37], [-110, -20], [-106, -36], [-150, -17], [-139, -20.5], [-167, -18], [-198, -72], [-162, -68], [-181, -66], [-128, 16], [127, 40], [128.5, 18], [-34, -193], [-133, -209]].map(([x, z]) => ({ x, z })), { height: [14, 21], ...palm });
  K.trees('angkorGiant', [[-26, -248], [-132, -262], [-108, -190], [-26, -205], [-126, 27], [-150, 24], [-176, 26], [-196, 30], [-88, 128], [150, 66]].map(([x, z]) => ({ x, z })), { height: [15, 19], variants: 2, palette: wide({ leaf: ['#23502a', '#4c8236', '#a9c05a'], bark: '#75685a' }) });
  K.grass({ kind: 'lawn', min: 0.3, max: 15, height: 1.2, colors: n ? { root: '#1a2a4c', tips: ['#2c5a84', '#4a48a0'] } : { root: '#38562a', tips: ['#5f8d3a', '#94a650'] }, where: (x, z) => 1 - forest(x, z) * 0.85 });
  void track; void lawn; void island;
}
