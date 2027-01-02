// courses/phnompenh/squares.js — the ground around the great buildings: the garden ring of the Independence Monument, the forecourt of
// the National Museum, the court of Wat Ounalom with its strings of flags, the rows of lamps in the park.
import * as khmer from '../khmer.js';
import { THING, kinds, lamps, lite, scatter } from './props.js';
import { pave } from './land.js';
import { AT, CITY } from './plan.js';

const E = Math.PI / 2;
const leaf = (a, b) => (x, y, z) => (Math.sin(x * 9 + z * 7) + Math.sin(x * 5 - z * 11 + y * 13) > 0.2 ? a : b);

/** four curved beds between the stairs: stone rim, lawn, a lime and a dark red hedge, clipped cones */
export function island(K) {
  const [cx, cz] = AT.monument, S = K.ctx.kit.Shape, s = new S(), beds = [], cones = [];
  pave(K, [{ circle: [cx, cz, 24.2] }], { tex: 'slabs', tint: '#b5aa9a', tile: 3.2, y: 0.02, gloss: 0.15 });
  for (let q = 0; q < 4; q++) {
    const m = (q + 0.5) * E, a0 = m - 0.55, a1 = m + 0.55, n = 14, at = (a, r) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r], arc = (r, w, h, c, k = 1, o = {}) => { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / n; if (k < 1 && Math.abs(a - m) > 0.55 * k) continue; s.box(w, h, ((a1 - a0) / n) * r + 0.1, { at: [Math.cos(a) * r, h / 2, Math.sin(a) * r], rot: [0, -a, 0], c, bevel: 0.04, ...o }); } };
    beds.push({ poly: [...Array.from({ length: n + 1 }, (_, i) => at(a0 + ((a1 - a0) * i) / n, 22.4)), ...Array.from({ length: n + 1 }, (_, i) => at(a1 - ((a1 - a0) * i) / n, 16.8))] });
    arc(22.5, 0.26, 0.24, '#cfc9bb', 1, { surf: 'concrete' }); arc(16.7, 0.26, 0.24, '#cfc9bb', 1, { surf: 'concrete' }); for (const a of [a0, a1]) s.box(5.8, 0.24, 0.26, { at: [Math.cos(a) * 19.6, 0.12, Math.sin(a) * 19.6], rot: [0, -a, 0], c: '#cfc9bb', surf: 'concrete', bevel: 0.04 });
    arc(21.4, 0.8, 0.5, leaf('#a4b63c', '#7f9630'), 0.94, { surf: 'thatch', bevel: 0.12 }); arc(17.8, 0.7, 0.42, leaf('#7a3034', '#54242a'), 0.94, { surf: 'thatch', bevel: 0.12 });
    for (const d of [-0.36, 0, 0.36]) { const [x, z] = at(m + d, 19.6); cones.push({ x, z, y: CITY + 0.03, s: d ? 1 : 1.25 }); }
    for (const d of [-0.2, 0.2]) { const [x, z] = at(q * E + d, 16.2); cones.push({ x, z, y: CITY + 0.03, s: 0.85 }); }
  }
  pave(K, beds, { tex: 'grass', tint: '#6f8d38', tile: 3, y: 0.05 }); K.place(s, [{ x: cx, y: CITY + 0.02, z: cz }], { name: 'pp-beds', far: 330 }); scatter(K, THING.topiary(S), cones, { far: 200, name: 'pp-topiary' });
  lamps(K, 'quayLamp', Array.from({ length: 8 }, (_, i) => ({ x: cx + Math.cos((i + 0.5) * 0.7854) * 23.4, z: cz + Math.sin((i + 0.5) * 0.7854) * 23.4, y: CITY, ry: -(i + 0.5) * 0.7854 })), { far: 260 });
  K.crowd([[2.7, 20, 5], [2.85, 20.4, 4], [2.2, 23, 5], [3.35, 21, 4], [1.45, 21, 5], [1.3, 21.4, 1], [4.6, 21, 4], [0.1, 20, 5]].map(([a, r, act]) => ({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, y: CITY + 0.03, ry: Math.atan2(-Math.cos(a), -Math.sin(a)) + (act === 5 ? 0 : Math.PI), act })), { palette: 'khmer', far: 150 }); // family pictures before the tower
  // the walk to the royal memorial and its rows of double lamps
  pave(K, [{ rect: [(cx + AT.memorial[0]) / 2 + 6, 113, 26, 6] }], { tex: 'slabs', tint: '#a2958b', tile: 3.2, y: 0.016 });
  lamps(K, 'quayLamp', [-30, -20, 12, 20].flatMap((x) => [107.5, 124].map((z) => ({ x, z, y: CITY }))).filter((p) => K.offRoad(p.x, p.z) > 1), { far: 260 });
}

/** the museum: red gravel and yellow-brown paving, clay pots, clipped cones, a pair of palms; the lawn before it stays open */
export function museumCourt(K) {
  const [x, z] = AT.museum, S = K.ctx.kit.Shape, y = CITY + 0.02;
  pave(K, [{ rect: [x + 18, z, 20, 38] }, { rect: [(x + 28 + 16.2) / 2, z, 16.2 - x - 28, 5] }], { tint: '#b08e63', y: 0.018 });
  K.place(THING.pot(S), [-15, -10.5, -6, 6, 10.5, 15].map((v) => ({ x: x + 14.5, y, z: z + v })), { far: 140, name: 'pp-pot', cast: false });
  K.place(THING.topiary(S), [-17, -8, 8, 17].map((v) => ({ x: x + 25.5, y, z: z + v })), { far: 200, name: 'pp-topiary' });
}

/** Wat Ounalom: small flags from roof to gate, frangipani in the court, monks far behind the wall */
export function ounalomCourt(K) {
  const [x, z] = AT.ounalom, S = K.ctx.kit.Shape, { ctx } = K;
  pave(K, [{ rect: [x + 9, z, 14, 26] }], { tint: '#b9a98c', y: 0.016 });
  khmer.put(ctx, 'flagString', [[-8, 5.6, 0], [0, 6.4, 1], [8, 5.6, 2], [-4, 5.0, 1], [4, 5.0, 0]].map(([d, h, variant], i) => ({ x: x + (i > 2 ? 10.5 : 7), y: h, z: z + d, ry: E, variant })));
  K.place(THING.pot(S), [-9, -5, 5, 9].map((v) => ({ x: x + 11.5, z: z + v, y: CITY + 0.02 })), { far: 140, name: 'pp-pot', cast: false });
  khmer.put(ctx, 'monks', [{ x: x + 5, z: z + 7, ry: 1.2, variant: 2 }]);
}

/** the square before the post office: stone slabs, a round bed under trees with white feet, tables of the corner café, a rank of remorks */
export function postSquare(K, A) { // A(lap fraction, side, metres from the road wall, more) → a place that looks at the road
  const S = K.ctx.kit.Shape, { ctx } = K, y = CITY + 0.03, c = A(0.5165, 1, 13.5), near = (r, a, more = {}) => ({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, y, ...more }), at = (i, n, r, more) => near(r, (i / n) * 2 * Math.PI, more);
  const edge = [], N = 22; for (let i = 0; i <= N; i++) edge.push(A(0.503 + (0.0445 * i) / N, 1, 0.4)); for (let i = N; i >= 0; i--) edge.push(A(0.503 + (0.0445 * i) / N, 1, 27));
  pave(K, [{ poly: edge.map((p) => [p.x, p.z]) }], { tex: 'slabs', tint: '#b3a690', tile: 3.2, y: 0.012, gloss: 0.12 });
  pave(K, [{ circle: [c.x, c.z, 6.4] }], { tex: 'grass', tint: '#6f8d38', tile: 3, y: 0.05 });
  const s = new S(); for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * Math.PI; s.box(0.34, 0.42, 1.46, { at: [Math.cos(a) * 6.5, 0.2, Math.sin(a) * 6.5], rot: [0, -a, 0], c: '#d3cbb9', surf: 'concrete', bevel: 0.05 }).box(0.7, 0.4, 1.4, { at: [Math.cos(a) * 5.6, 0.28, Math.sin(a) * 5.6], rot: [0, -a, 0], c: leaf('#a4b63c', '#7f9630'), surf: 'thatch', bevel: 0.12 }); }
  K.place(s, [{ x: c.x, y, z: c.z }], { name: 'pp-round', far: 220 });
  const trees = [near(0, 0), ...[0.507, 0.5115, 0.5275].map((f) => ({ ...A(f, 1, 5.5), y })), { ...A(0.508, 1, 17), y }];
  K.trees('broadleaf', trees, { height: [6.5, 8], palette: { leaf: ['#1c4a26', '#35702c', '#8fb046'], bark: '#8a7c6a' }, variants: kinds(K), seed: 31, tint: 0.1 }); K.place(THING.foot(S), trees.map((p) => ({ ...p, s: 1.3 })), { far: 90, name: 'pp-white' });
  lamps(K, 'quayLamp', [0.5095, 0.5215].map((f) => ({ ...A(f, 1, 4.2), y })), { far: 220 });
  K.trees('broadleaf', [0.5255, 0.5305, 0.5355, 0.5405, 0.5455].map((f, i) => ({ ...A(f, 1, 29 + (i % 2) * 3), y: CITY })), { height: [7, 9.5], variants: kinds(K), seed: 33, tint: 0.12 }); // between the post office and the river
  scatter(K, THING.bench(S), [0, 1, 2, 3, 4, 5].map((i) => at(i + 0.5, 6, 8.2, { ry: E - ((i + 0.5) / 6) * 2 * Math.PI })), { far: 110, name: 'pp-bench' });
  const T = [A(0.5055, 1, 8), A(0.5085, 1, 10.5), A(0.5055, 1, 13)]; khmer.put(ctx, 'umbrella', T.map((p, i) => ({ ...p, y, variant: [3, 0, 5][i] }))); khmer.put(ctx, 'ppEat', T.map((p, i) => ({ ...p, y, ry: i * 1.7, variant: i }))); khmer.put(ctx, 'foodCart', [{ ...A(0.5065, 1, 4), y, variant: 1 }]);
  khmer.put(ctx, 'remork', [0, 1, 2].map((i) => ({ ...A(0.5195 + i * 0.0021, 1, 3.6), y, variant: i }))); khmer.put(ctx, 'ppBalloons', [{ ...A(0.513, 1, 4.6), y }]);
  khmer.put(ctx, 'folk', [[8.8, 0.6, 1], [9.6, 2.2, 4], [8.6, 3.4, 6], [9.4, 5.2, 0]].map(([r, a, variant]) => near(r, a, { ry: -a - E, variant })));
}

/** the courts behind the palace wall, seen from the air at the start of the race: pale slabs, lawns with a low edge, clipped trees */
export function palaceCourt(K) {
  const S = K.ctx.kit.Shape, y = CITY + 0.03, lawns = [[4, 38, 9, 16], [4, 2.5, 9, 9], [4, 68, 9, 20], [-40, 0, 9, 22], [-40, 36, 9, 18], [-22, 36.5, 22, 5], [-20, -4, 20, 9]], s = new S(), t = [];
  pave(K, [{ rect: [-18, 27, 58, 106] }], { tex: 'slabs', tint: '#cfc4ac', tile: 3.2, y: 0.012, gloss: 0.12 }); pave(K, lawns.map((r) => ({ rect: r })), { tex: 'grass', tint: '#6f8d38', tile: 3, y: 0.05 });
  for (const [x, z, w, d] of lawns) { for (const q of [-1, 1]) s.box(w + 0.3, 0.16, 0.3, { at: [x, 0.08, z + (q * d) / 2], c: '#ded6c4', surf: 'concrete', bevel: 0 }).box(0.3, 0.16, d, { at: [x + (q * w) / 2, 0.08, z], c: '#ded6c4', surf: 'concrete', bevel: 0 }); for (const u of [-1, 1]) for (const v of [-1, 1]) t.push({ x: x + u * (w / 2 - 1.4), z: z + v * (d / 2 - 1.4), y, s: 0.95 }); }
  if (!lite(K)) K.place(s, [{ x: 0, y: CITY, z: 0 }], { name: 'pp-court', far: 260, cast: false });
  scatter(K, THING.topiary(S), t, { near: 60, far: 160, name: 'pp-topiary', small: true });
  // the open ground between the museum lawn and the first bend is paved too
  const cells = []; for (let x = -10; x < 40; x += 4) for (let z = -122; z < -84; z += 4) if ([[-2, -2], [2, -2], [-2, 2], [2, 2]].every(([u, v]) => K.offRoad(x + u, z + v) > 0.3) && !(x < 26 && z < -88)) cells.push({ rect: [x, z, 4, 4] });
  pave(K, cells, { tex: 'slabs', tint: '#b7aa94', tile: 3.2, y: 0.011, gloss: 0.12 });
}
