// courses/phnompenh/streets.js — the city beside the road: quay fronts, villas behind white fences, avenue trees, the hill of
// Wat Phnom, market, night market, the garden across the river, signs, parked and moving vehicles, the skyline.
import * as THREE from 'three';
import * as khmer from '../khmer.js';
import { PAINT, put as letters } from '../khmer/letters.js';
import { arch } from './arch.js';
import { THING, kinds, lamps, lite, scatter, until } from './props.js';
import { AT, CITY, CLOCK, HILL } from './plan.js';
import { shore } from './land.js';
import { shapeDist } from '../../track/kit/scatter.js';

const E = Math.PI / 2, D = 'courses/phnompenh/', TAU = Math.PI * 2;
/** a place beside the road: f lap fraction, side -1 left | 1 right, off metres outside the wall; ry looks at the road */
export function at(K, f, side, off, more = {}) {
  const t = K.ctx.track, p = f * t.N, k = ((Math.round(p) % t.N) + t.N) % t.N, a = t.pointAt(p, side * (t.wallD(k) + off)), R = t.R[k]; return { x: a.x, z: a.z, ry: Math.atan2(-side * R.x, -side * R.z), ...more };
}
// ground that is taken: palace, museum, pagoda, hill, market, monument, park
const BUILT = [{ rect: [-14, 22, 66, 150] }, { rect: [-26, -66, 46, 50] }, { rect: [10, -104, 26, 46] }, { circle: [...AT.watphnom, 46] }, { circle: [AT.market[0], AT.market[1], 44] }, { circle: [...AT.monument, 30] }, { rect: [-10, 116, 70, 50] }, { circle: [...AT.yeaypenh, 14] }, { circle: [...AT.garden, 40] }, { rect: [19.7, 2, 12, 184] }, { rect: [10, -66, 44, 36] }]; // … the avenue, and the lawn that shows the museum
const pick = (l, i) => l[((i % l.length) + l.length) % l.length];
function houses(K, name, spots, o = {}) { const g = ['near', 'far'].map((n) => arch(K.ctx.kit, D + name + '.glb', n)); if (g.every(Boolean)) return K.place(g, spots.map((s) => ({ y: CITY, ...s })), { to: [85, 460], name: 'pp-' + name, keep: 60, ...o }); return null; }

export function streets(K) {
  const { ctx } = K, S = ctx.kit.Shape, rng = K.rng;
  // ---- houses. First the ones the road passes, then the same rows again further off, so that the city goes on
  houses(K, 'quay1', [{ x: 44.5, z: -131, ry: 1.12 }, at(K, 0.862, 1, 5), { x: -34, z: 186, ry: Math.PI, c: '#f2ece0' }, { x: 26, z: 176, ry: 2.62 }, { x: -2, z: -157, ry: 0.4 }, { x: -146, z: 22, ry: E }, { x: -152, z: -8, ry: E, c: '#efe6da' }, { x: -14, z: -330, ry: 0 }, { x: -176, z: 96, ry: E }, { x: -170, z: -236, ry: 1.7 }]);
  houses(K, 'quay2', [{ x: 60.0, z: -152.6, ry: 0.72 }, at(K, 0.905, 1, 5), { x: 58, z: 176, ry: -2.5 }, { x: -150, z: 54, ry: E }, { x: -46, z: -346, ry: 0 }, { x: -140, z: -284, ry: 0.7 }, { x: -20, z: -158, ry: Math.PI }, { x: -44, z: -36, ry: -E }]);
  houses(K, 'villa', [at(K, 0.692, 1, 13), at(K, 0.772, 1, 12), at(K, 0.812, 1, 12), at(K, 0.592, 1, 13), at(K, 0.622, 1, 14), at(K, 0.7, -1, 12), at(K, 0.732, -1, 12), at(K, 0.94, 1, 9), { x: 300, z: -92, ry: 2.6 }, { x: 340, z: -176, ry: -E }, { x: 316, z: -252, ry: -2.4 }], { to: [80, 270] });
  // the plain town behind them, in streets that run with the grid of the real one
  const town = [], O = (x, z) => K.offRoad(x, z), tryTown = (x, z, ry, c) => { const w = 15, d = 13, C = Math.cos(ry), N = Math.sin(ry), free = [[-w, 1], [w, 1], [-w, -d], [w, -d], [0, -6]].every(([u, v]) => { const px = x + u * C + v * N, pz = z - u * N + v * C; return O(px, pz) > 9 && shore(px, pz) < -8 && !BUILT.some((b) => shapeDist(b, px, pz) < 1); }); if (free) town.push({ x, z, ry, c }); };
  const tone = ['#ffffff', '#f3e6d6', '#e6ecee', '#f6ead0', '#e9dcd2'];
  for (let i = -3; i < 6; i++) for (let j = -6; j < 7; j++) { const x = -190 - i * 46 + ((j * 7) % 5) * 2, z = j * 34 - 20; tryTown(x, z, E, pick(tone, i * 3 + j)); tryTown(x - 15, z, -E, pick(tone, i + j * 2)); }
  for (let i = -6; i < 5; i++) for (let j = 0; j < 3; j++) { tryTown(i * 34 - 10, -326 - j * 44, 0, pick(tone, i * 2 + j)); tryTown(i * 34 + 6, 196 + j * 44, Math.PI, pick(tone, i + j * 3)); }
  for (const [x, z, ry] of [[-50, -118, E], [-46, -152, 0], [-40, 72, -E], [-56, -16, -E], [-48, 6, -E], [-22, -140, 0], [4, -146, 0], [30, 156, 3.0], [-30, 190, Math.PI], [330, -120, -E], [352, -160, -E], [360, -210, -E], [300, -262, 0], [262, -270, 0]]) tryTown(x, z, ry, pick(tone, Math.round(x + z)));
  const rows = lite(K) ? town.filter((p, i) => i % 3 < 2 && O(p.x, p.z) < 90) : town; // what the light versions leave out stands behind other houses
  ['block', 'block2'].forEach((n, k) => houses(K, n, rows.filter((_, i) => i % 2 === k), { to: [K.q0.name === 'mid' ? 56 : 72, 480], keep: 40, cast: false }));
  const po = at(K, 0.5375, 1, 12); houses(K, 'post', [po]);
  khmer.sign(ctx, { km: 'post', style: 'plate', w: 7.6, h: 1.05, posts: 0, y0: 5.98, x: po.x + 2.0 * Math.sin(po.ry), z: po.z + 2.0 * Math.cos(po.ry), y: CITY, ry: po.ry });
  // rows of shophouses with their boards, life in front, and the black cables from pole to pole
  const rowAt = (f, side, off, n, seed, boards) => { const c = at(K, f, side, off), w = (n * 4.4) / 2; khmer.shophouses(ctx, { x: c.x - Math.cos(c.ry) * w, z: c.z + Math.sin(c.ry) * w, y: CITY, ry: c.ry, n, style: 'mixed', seed, boards }); };
  rowAt(0.6605, 1, 7, 8, 3, ['pharmacy', 'cafe', 'gold', 'barber', 'noodles', 'repair', 'coffee', 'school']); rowAt(0.6625, -1, 9, 6, 8, ['eatery', 'repair', 'guesthouse', 'bread', 'cane', 'pharmacy']); rowAt(0.578, 1, 9, 6, 12, ['cafe', 'gold', 'noodles', 'barber', 'eatery', 'coffee']);
  for (const [a, b, side, off] of [[0.652, 0.7, 1, 2.6], [0.65, 0.678, -1, 2.8], [0.56, 0.6, 1, 3], [0.853, 0.915, 1, 3.2]]) khmer.wires(ctx, { path: khmer.roadside(ctx, { from: a, to: b, side, off }), every: 27, style: 'city' });
  // ---- the skyline
  const far = (name, x, z, ry, s = 1) => { const g = arch(ctx.kit, D + name + '.glb', 'near'); if (!g) return; const m = new THREE.Mesh(g, K.solid({})); m.position.set(x, CITY - 1, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = false; m.receiveShadow = false; m.name = 'pp-' + name; K.add(m); };
  far('towers', -330, -215, E); far('kohpich', 176, 330, Math.PI + 0.35, 0.95); far('peninsula', 490, -430, -E - 0.9, 0.85); far('peninsula', 640, -130, -E, 0.8); far('peninsula', -90, 420, Math.PI, 0.7);
  // ---- the avenue: big old trees with white feet that nearly meet over the road
  const clear = (p) => shapeDist({ circle: [...AT.memorial, 21] }, p.x, p.z) > 0 && shapeDist({ circle: [...AT.monument, 40] }, p.x, p.z) > 0, row = (f0, f1, side, gap, off, skip = () => false) => { const L = ctx.track.N * ctx.track.step, out = []; for (let f = f0; f < f1; f += gap / L) if (!skip(f)) out.push(at(K, f, side, off)); return out; };
  const market = (f) => (f > 0.722 && f < 0.754) || f < 0.6 || (f > 0.65 && f < 0.672), big = [...row(0.678, 0.826, 1, 14.5, 3.0, market), ...row(0.682, 0.768, -1, 14.5, 3.0), ...row(0.566, 0.636, 1, 15, 4), ...row(0.93, 0.956, -1, 15, 5), ...row(0.876, 0.95, 1, 17, 2.4)];
  until(320, K.trees('rain', big.filter(clear), { height: [11, 13.5], palette: { leaf: ['#1f4d28', '#3f7a32', '#9cbc50'], bark: '#75695a' }, variants: kinds(K), seed: 7, tint: 0.1, lean: 0.03 }));
  K.place(THING.foot(S), big.filter(clear).map((p) => ({ ...p, s: 1.75 })), { far: 90, name: 'pp-white' });
  lamps(K, 'avenueLamp', [...row(0.664, 0.83, 1, 34, 0.9), ...row(0.672, 0.83, -1, 34, 0.9), ...row(0.555, 0.64, 1, 34, 1), ...row(0.845, 0.955, 1, 32, 0.9), ...row(0.267, 0.36, 1, 30, 0.9)], { far: 240 });
  // trees of courtyards and side streets fill the gaps, and stand before the bare end walls
  K.trees('broadleaf', [at(K, 0.6475, 1, 6), at(K, 0.6495, 1, 11), at(K, 0.6505, -1, 7), at(K, 0.5665, 1, 9), at(K, 0.852, 1, 6), at(K, 0.0815, -1, 11), at(K, 0.0835, -1, 15)], { height: [6.5, 9], variants: kinds(K), seed: 21, tint: 0.15 });
  until(280, K.trees('broadleaf', K.around({ n: lite(K) ? 55 : 100, min: 16, max: 150, gap: 9, where: (x, z) => (shore(x, z) < -6 && !BUILT.some((b) => shapeDist(b, x, z) < 2) && !town.some((p) => Math.hypot(p.x - x, p.z - z) < 13) ? 1 : 0) }), { height: [6, 11], variants: kinds(K), seed: 14, tint: 0.2 }));
  void rng;
}

/** the wooded hill: old trees all round, a gap for the stair and one for the clock */
export function hillPark(K) {
  const [cx, cz] = AT.watphnom, spots = [], low = [], S = K.ctx.kit.Shape, rng = K.rng;
  const open = (a, r) => { const e = Math.abs(((a + Math.PI) % TAU + TAU) % TAU - Math.PI); return e < (r < 24 ? 0.34 : 0.26) || (a > 1.75 && a < 2.95); }; // a: 0 = east, π/2 = south
  for (const [r, n, j] of [[13, 9, 1.5], [20, 15, 2], [27, 20, 2.4], [35, 22, 1.5]]) for (let i = 0; i < n; i++) { const a = ((i + (r % 2) * 0.5) / n) * TAU + (rng.next() - 0.5) * 0.12, q = r + (rng.next() - 0.5) * j; if (open(a, r)) continue; const x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (K.offRoad(x, z) < 1.5) continue; (r < 16 ? low : spots).push({ x, z }); }
  K.trees('jungle', spots.filter((_, i) => i % 3 === 0), { height: [10, 12.5], variants: kinds(K), seed: 9, palette: { leaf: ['#1c4a2a', '#377033', '#8fae4c'], bark: '#8a8072' } }); K.trees('rain', spots.filter((_, i) => i % 3 !== 0), { height: [7.5, 10], variants: kinds(K), seed: 11, palette: { leaf: ['#1f4d28', '#3f7a32', '#9cbc50'], bark: '#75695a' } });
  K.trees('broadleaf', low, { height: [5, 6.5], variants: kinds(K), seed: 4 });
  K.trees('flowerBush', K.within({ circle: [cx, cz, HILL.r + 3] }, { n: 40, gap: 2.4, margin: 1, where: (x, z) => (open(Math.atan2(z - cz, x - cx), 20) ? 0 : 1) }), { height: [0.9, 1.5], variants: kinds(K) });
  void S;
}

/** the south slope clock: a tilted disc of clipped green with white hands that show the player's own time, the flag row behind it */
export function clock(K) {
  const { Shape: S } = K.ctx.kit, [cx, cz] = AT.watphnom, { a, r, R, y, tilt } = CLOCK, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, G = new THREE.Group(); // facing the road as it comes round the hill
  const s = new S(), leaf = (p, q) => (u, v, w) => (Math.sin(u * 9 + w * 7) + Math.sin(u * 5 - w * 11) > 0.1 ? p : q);
  s.lathe([[0, 0], [R - 0.2, 0], [R - 0.2, -0.4]], { c: leaf('#7fa23c', '#6d9434'), surf: 'thatch', seg: 40 }).lathe([[R - 0.3, -0.3], [R - 0.3, 0.42], [R + 0.35, 0.42], [R + 0.45, -0.9]], { c: leaf('#3f6f2c', '#335f26'), surf: 'thatch', seg: 40 }).lathe([[2.1, 0], [2.1, 0.32], [2.5, 0.32], [2.5, 0]], { c: leaf('#8a3040', '#702636'), surf: 'thatch', seg: 26 }).lathe([[0, 0.3], [0.5, 0.28], [0.55, 0]], { c: '#f6f4ea', seg: 14 });
  for (let i = 0; i < 12; i++) { const h = (i / 12) * TAU, big = i % 3 === 0, L = big ? 1.5 : 0.9, q = R - 0.75 - L / 2; if (big) continue; s.box(0.3, 0.2, L, { at: [Math.sin(h) * q, 0.12, -Math.cos(h) * q], rot: [0, -h, 0], c: '#f8f6ee', bevel: 0.03 }); }
  const seg = (n, ox) => { const W = 0.95, H = 0.85, P = { a: [0, -H, 1], d: [0, H, 1], g: [0, 0, 1], b: [W / 2, -H / 2, 0], c: [W / 2, H / 2, 0], f: [-W / 2, -H / 2, 0], e: [-W / 2, H / 2, 0] }; const D8 = { 1: 'bc', 2: 'abged', 3: 'abgcd', 6: 'afgedc', 9: 'abcdfg' }; for (const k of D8[n]) { const [u, v, flat] = P[k]; s.box(flat ? W + 0.2 : 0.22, 0.22, flat ? 0.22 : H, { at: [ox[0] + u, 0.13, ox[1] + v], c: '#fbfaf4', bevel: 0.03 }); } };
  const q = R - 1.6; seg(1, [-0.75, -q]); seg(2, [0.55, -q]); seg(3, [q, 0]); seg(6, [0, q]); seg(9, [-q, 0]);
  const face = new THREE.Mesh(s.geometry(), K.solid({})); face.receiveShadow = true; G.add(face);
  const hand = (L, w, h) => { const o = new S().box(w, 0.14, L, { at: [0, h, -L / 2 + 0.5], c: '#ffffff', bevel: 0.03 }).cyl(0.02, 0.02, 0.01, { c: '#ffffff' }); const m = new THREE.Mesh(o.geometry(), K.solid({})); G.add(m); return m; };
  const hour = hand(3.1, 0.42, 0.34), min = hand(5.0, 0.3, 0.5), out = Math.atan2(Math.cos(a), Math.sin(a)); // the dial leans back against the slope
  G.position.set(x, CITY + y, z); G.rotation.set(tilt, out, 0, 'YXZ'); K.add(G); G.name = 'pp-clock';
  let last = -1; K.every(() => { const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); if (m === last) return; last = m; hour.rotation.y = -(m / 720) * TAU; min.rotation.y = -(m / 60) * TAU; }); // 12 is up the slope
  const flags = []; for (let i = 0; i < 18; i++) { const b = a + (i - 8.5) * 0.062, w = r - 7.4; flags.push({ x: cx + Math.cos(b) * w, z: cz + Math.sin(b) * w }); }
  K.flags(flags, { design: 'cambodia', w: 1.5, h: 1.0, pole: 4.6, far: 220, wave: 0.14 });
}

// the beam of the arch: the name of the city in Khmer in the middle, painted flowers and the Latin name on both sides
PAINT.ppArch = (c, w, h, o) => {
  c.fillStyle = '#1d5a3b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e3ab36'; c.lineWidth = h * 0.035; c.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9); letters(c, o.km, w * 0.31, h * 0.1, w * 0.38, h * 0.8, { font: 'moul', color: '#ffd76a', edge: '#7a3a12' });
  const flower = (x, y, r, p, q) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; c.fillStyle = p; c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.46, r * 0.24, a, 0, 7); c.fill(); } c.fillStyle = q; c.beginPath(); c.arc(x, y, r * 0.26, 0, 7); c.fill(); };
  c.font = `900 ${h * 0.34}px "M PLUS Rounded 1c", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [i, t] of [[-1, 'PHNOM'], [1, 'PENH']]) { const x = w / 2 + i * w * 0.335; c.fillStyle = '#ffffff'; c.fillText(t, x, h * 0.53); flower(x - w * 0.125, h * 0.5, h * 0.26, '#ff9ab8', '#ffd34a'); flower(x + w * 0.125, h * 0.5, h * 0.26, '#ffe06a', '#e0483c'); }
};
PAINT.ppLetters = (c, w, h, o) => letters(c, o.km, w * 0.03, h * 0.05, w * 0.94, h * 0.9, { font: 'koulen', color: o.color, edge: '#0f5f96' });
/** the blue sheet-metal letters of the Central Market, with three bars on each side */
export function marketFront(K) {
  const [x, z] = AT.market, sheet = (o, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ roughness: 0.5, ...o })), G = new THREE.Group();
  const name = sheet({ map: khmer.boardTexture({ style: 'ppLetters', km: 'centralMarket', w: 11.4, h: 2.9, ppm: 100, color: '#38a6e0' }), alphaTest: 0.4, emissive: '#123448' }, 11.4, 2.9); name.position.set(0, 8.7, 19.1); G.add(name);
  const s = new K.ctx.kit.Shape(); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) s.box(1.7 - i * 0.3, 0.24, 0.1, { at: [k * (6.8 - i * 0.12), 9.5 - i * 0.62, 19.05], c: '#2f8fc4', gloss: 0.4 });
  G.add(new THREE.Mesh(s.geometry(), K.solid({}))); G.position.set(x, CITY, z); G.rotation.y = E; G.name = 'pp-market-name'; K.add(G);
  // the rows of stalls before the door: striped awnings with an open lane to the entrance, parasols and carts at the front
  const S = K.ctx.kit.Shape, awning = (c) => { const q = new S(); for (let i = 0; i < 9; i++) q.box(0.62, 0.05, 3.6, { at: [i * 0.62 - 2.48, 2.75, 0.2], rot: [0.26, 0, 0], c: i % 2 ? '#f1ead8' : c, surf: 'cloth', bevel: 0 }); for (const u of [-2.6, 2.6]) for (const [v, h] of [[1.8, 2.3], [-1.4, 3.1]]) q.cyl(0.04, 0.04, h, { at: [u, 0, v], c: '#8d9499', seg: 5 });
    q.box(5.2, 0.75, 1.1, { at: [0, 0.38, 0.9], c: '#6f8a94', surf: 'cloth' }); for (let i = 0; i < 26; i++) q.ball([0.17, 0.13, 0.15], { at: [((i * 0.618) % 1) * 4.8 - 2.4, 0.84, 0.55 + ((i * 0.37) % 1) * 0.7], c: pick(['#e0483c', '#f0b83a', '#6fa84a', '#f0824a', '#b0407a', '#f3ead0'], i), seg: 6, rows: 4 }); for (let i = 0; i < 6; i++) q.box(0.5, 0.75, 0.05, { at: [i * 0.8 - 2, 2.05, -0.6], c: pick(['#d2447c', '#2f7fb8', '#f0d04a', '#4f9e6a', '#e8e4da', '#c8302a'], i), surf: 'cloth', bevel: 0 }); return q; };
  const spots = []; for (const k of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) spots.push({ x: x + 25 + j * 6.2, z: z + k * (5.4 + i * 5.8), ry: E, y: CITY, c: i + j });
  ['#e0a52a', '#2f8a6a', '#2f6fb0'].forEach((c, n) => scatter(K, awning(c), spots.filter((p) => p.c % 3 === n).map(({ c: _, ...p }) => p), { near: 60, far: 135, name: 'pp-awning' }));
  khmer.put(K.ctx, 'folk', [[33.5, 2, 1.2, 1], [30, -2, -1.4, 3], [36, 5.5, 2.6, 5], [35, -7, 0.4, 0], [34.5, 13, 2, 2], [35, -14, 1.2, 6], [28.4, 8.4, -0.4, 7], [28.4, -9, 0.6, 8]].map(([u, v, ry, variant]) => ({ x: x + u, z: z + v, y: CITY, ry, variant })));
}

/** across the river: the roundabout garden with lawn, clipped rings and sugar palms, then low houses under coconut palms */
export function garden(K) {
  const [x, z, r] = [...AT.garden, 26], S = K.ctx.kit.Shape, ring = (n, q, o = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + o) / n) * TAU; return { x: x + Math.cos(a) * q, z: z + Math.sin(a) * q }; });
  K.trees('sugarPalm', [...ring(5, 7.5), ...ring(9, 18, 0.5), { x, z }], { height: [11, 16], variants: kinds(K), seed: 2 }); K.trees('flowerBush', [...ring(16, 23), ...ring(9, 12.5)], { height: [0.8, 1.2], palette: { blossom: '#e0407c' }, variants: kinds(K) });
  scatter(K, THING.hedgeRing(S), [...ring(5, 7.5), ...ring(9, 18, 0.5)].map((p) => ({ ...p, s: 1.25 })), { far: 110, name: 'pp-hedgeRing' });
  const land = (px, pz) => (px > 206 ? 1 : 0); K.trees('coconut', K.beside({ from: 0.25, to: 0.375, side: 1, min: 7, max: 60, n: 34, gap: 7, where: land }), { height: [9, 13], variants: kinds(K), seed: 6 });
  K.trees('banana', K.beside({ from: 0.255, to: 0.37, side: 1, min: 5, max: 26, n: 16, gap: 5, where: land }), { height: [2.8, 4], variants: kinds(K) }); K.trees('broadleaf', K.beside({ from: 0.255, to: 0.37, side: 1, min: 12, max: 90, n: 30, gap: 9, where: land }), { height: [6, 10], variants: kinds(K), seed: 8 });
}

/** the night market at the foot of the new bridge: red and blue tents, strings of bulbs, its board */
export function nightMarket(K) {
  const { ctx } = K, S = ctx.kit.Shape, spots = [0.4855, 0.4895, 0.4935, 0.4975, 0.5015].map((f, i) => at(K, f, -1, 6.2, { y: CITY, i })), tent = (c) => new S().lathe([[2.5, 2.35], [2.52, 2.6], [1.3, 3.15], [0.12, 4.0], [0.05, 4.15]], { rot: [0, Math.PI / 4, 0], c: (x, y, z) => (y < 2.5 ? '#f4efe2' : c), surf: 'cloth', seg: 4, sharp: true });
  for (const [k, c] of [[0, '#c8302a'], [1, '#2f62b0']]) { const s = tent(c); for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) s.cyl(0.035, 0.035, 2.4, { at: [x, 0, z], c: '#d5dade', seg: 5 }); s.box(1.1, 0.06, 0.06, { at: [0, 2.3, 0.4], c: '#fff4d8', glow: 1 }); K.place(s, spots.filter((p) => p.i % 2 === k), { far: 260, name: 'pp-tent' }); }
  khmer.put(ctx, 'stall', spots.map((p) => ({ ...p, variant: pick([9, 0, 2, 0, 1], p.i) }))); const wires = [], P = [0.4835, 0.487, 0.4905, 0.494, 0.4975, 0.501, 0.504].map((f) => [at(K, f, -1, 2.4), at(K, f, -1, 11)]); P.forEach(([a, b], i) => { if (!i) return; const [c, d] = P[i - 1]; wires.push([[c.x, CITY + 4.4, c.z], [a.x, CITY + 4.4, a.z]], [[d.x, CITY + 5, d.z], [a.x, CITY + 4.4, a.z]], [[c.x, CITY + 4.4, c.z], [b.x, CITY + 5, b.z]]); });
  K.strings(wires, { kind: 'lights', gap: 1.1, sag: 0.5, size: 1.25, colors: ['#ffcf7a', '#ffe2a8', '#ffcf7a', '#ff9a5a'], line: '#33302c' }); const s = new S(); for (const [a, b] of P) for (const p of [a, b]) s.cyl(0.05, 0.05, 5, { at: [p.x, CITY, p.z], c: '#8d9499', seg: 5 }); K.merge([s], { name: 'pp-poles' });
  khmer.sign(ctx, { km: 'nightMarket', style: 'shop', color: 'red', w: 4.6, h: 1.4, ppm: 110, posts: 2, y0: 3.1, ...at(K, 0.5035, -1, 2.2), y: CITY });
}
