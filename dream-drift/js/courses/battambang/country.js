// courses/battambang/country.js — what stands, walks and smokes beside the road, in the order of the lap (docs/cambodia/battambang.md §3.3).
import * as khmer from '../khmer.js';
import { shapeDist } from '../../track/kit/index.js';
import { fbm2 } from '../../track/kit/land.js';
import { hero } from './hero.js';
import { smoke, mist } from './air.js';
import { buildLanes } from './fields.js';
import { SPOTS, TOWN, LEVEL, RAIL, RIVER, NORRY, POND, CANAL } from './map.js';

const HALF = Math.PI / 2;

export function buildCountry(ctx, K) {
  const { track } = ctx, y0 = LEVEL.town;
  /** a place beside the road: lap fraction, side (-1 left, 1 right), metres outside the wall, metres along; it looks at the road, turned by `turn` */
  const by = (f, side, off, { turn = 0, along = 0, ...o } = {}) => { const p = f * track.N + along / track.step, k = ((Math.round(p) % track.N) + track.N) % track.N, a = track.pointAt(p, side * (track.wallD(k) + off)), R = track.R[k]; return { x: a.x, z: a.z, ry: Math.atan2(-side * R.x, -side * R.z) + turn, ...o }; };
  const put = (node, list, o) => { K.keep(...[].concat(list).map((s) => ({ circle: [s.x, s.z, KEEP[node] ?? 2] }))); return hero(K, 'country', node, [].concat(list), { near: 55, far: 420, ...o }); };
  const life = (name, r, list) => { khmer.put(ctx, name, list); K.keep(...list.map((s) => ({ circle: [s.x, s.z, r] }))); }; // the shared parts do not keep their place clear by themselves
  const KEEP = { rong: 9, blue: 7, red: 7, leaf_t: 6, leaf_s: 6, kiln: 15, school: 24, halt: 6, tarp: 8, ricehut: 4.5, sugar: 4.5, ricepaper: 6, mill: 3.5 };
  const crowd = (list, o) => K.crowd(list, { palette: 'khmer', height: 1.68, excited: 0.45, ...o }), fires = []; // smoke of the whole course: one draw call

  const hedge = (P, h, ok = () => true) => { const l = []; for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / 1.9)); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (ok(x, z)) l.push({ x, z, ry: -Math.atan2(bz - az, bx - ax) + (j % 2 ? Math.PI : 0) }); } } K.trees('hedge', l, { height: [h * 0.97, h * 1.03] }); };

  // ---- the garden round Ta Dambong: a clipped hedge, round trees, flowers; open towards the people who bring lotus. The lawn before the residence
  { const { x: sx, z: sz } = SPOTS.statue, ok = (x, z) => K.offRoad(x, z) > 1.2 && shapeDist(RIVER, x, z) > 1.5, ring = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [sx - Math.cos(a) * r, sz + Math.sin(a) * r]; });
    hedge(ring(14.2, 0.55, Math.PI * 2 - 0.55, 40), 0.85, ok); const FLOWERS = { leaf: ['#3f6f34', '#5a8a42', '#7aa850'], bark: '#6b5a48', blossom: '#e0483c' }, spots = (l) => l.filter(([x, z]) => ok(x, z)).map(([x, z]) => ({ x, z }));
    K.trees('broadleaf', spots(ring(17, 0.75, Math.PI * 2 - 0.75, 9)), { height: [3.6, 4.4] }); K.trees('flowerBush', spots(ring(15.4, 0.6, Math.PI * 2 - 0.6, 19)), { height: [0.8, 1.2], palette: FLOWERS });
    K.trees('broadleaf', [by(0.901, -1, 9), by(0.9085, -1, 15), by(0.9165, -1, 8), by(0.9235, -1, 17), by(0.931, -1, 11)], { height: [5, 7.5] }); K.trees('coconut', [by(0.9045, -1, 19), by(0.9125, -1, 21), by(0.9195, -1, 13)], { height: [9, 12] });
    hedge([0.9035, 0.908, 0.9125, 0.917, 0.9215, 0.926, 0.9305].map((f) => { const p = by(f, -1, 1.8); return [p.x, p.z]; }), 0.8); K.trees('flowerBush', K.along({ every: 2.6, off: 3.4, side: -1, from: 0.904, to: 0.93, jitter: 0.8 }), { height: [0.7, 1.1], palette: FLOWERS }); }

  // ---- 0–17 %: the promenade on the right, Street 1 and the market on the left
  { const trees = [], lamps = [], benches = []; for (let f = 0.955, i = 0; f < 1.125; f += 0.0205, i++) { trees.push(by(f, 1, 3.4)); benches.push(by(f, 1, 4.6, { along: 5, turn: Math.PI })); if (i % 2) lamps.push(by(f, 1, 1.2, { along: 10 })); }
    K.trees('broadleaf', trees, { height: [6, 7], palette: { leaf: ['#3f7a34', '#5c9440', '#7fae4c'], bark: '#7d6a55' }, lean: 0.01 }); khmer.put(ctx, 'flagNation', lamps.map((l, i) => by(0.955 + 0.0205 * (2 * i + 1), 1, 1.2, { along: 0.5 }))); K.put('bench', benches, { look: { c: '#7d5b3c' } }); K.put('lamp', lamps, { height: 4.6 });
    khmer.put(ctx, 'remork', [0.035, 0.0415, 0.048].map((f, i) => by(f, 1, 2.2, { turn: HALF, variant: i % 3 }))); khmer.put(ctx, 'motorbike', Array.from({ length: 8 }, (_, i) => ({ x: 27 + i * 7.4, z: -15.75, ry: HALF * (i % 2 ? 1 : -1) + 0.25 * Math.sin(i * 3), y: y0, variant: i % 3 })));
    // dance gymnastics to a loudspeaker, people out for a walk, men with rods on the bank
    crowd(Array.from({ length: 18 }, (_, i) => by(0.066, 1, 1.4 + (i % 3) * 1.5, { along: (Math.floor(i / 3) - 3) * 1.9, turn: HALF, act: i % 2 })), { excited: 1, kids: 0 }); K.put('crate', [by(0.066, 1, 2.6, { along: 8.5, s: 1.3 })], { look: { c: '#2b2e35' } });
    crowd([0.965, 0.978, 0.99, 0.012, 0.024, 0.055, 0.085, 0.098, 0.108].flatMap((f, i) => [by(f, 1, 0.9 + (i % 3) * 0.5, { along: i }), by(f, 1, 1.1 + (i % 3) * 0.5, { along: i + 0.8 })]));
    crowd(Array.from({ length: 16 }, (_, i) => ({ x: 26 + i * 3.7, z: -16.2 + 0.5 * (i % 2), y: y0, ry: 0 }))); crowd(Array.from({ length: 34 }, (_, i) => by(0.098 + (i % 17) * 0.0042, -1, 0.7 + Math.floor(i / 17) * 0.9)), { excited: 0.8 });
    put('offering', [by(0.934, 1, 1.5), by(0.941, 1, 1.5), by(0.948, 1, 1.5)]); crowd([by(0.9345, 1, 2.6, { along: 1 }), by(0.9415, 1, 2.6, { along: 1 }), by(0.9485, 1, 2.6, { along: 1 })], { excited: 0.1, kids: 0 });
    khmer.sign(ctx, [{ km: 'phsarNat', style: 'shop', color: 'blue', x: SPOTS.market.x, z: SPOTS.market.z + 31.72, y: y0 + 2.62, w: 6.4, h: 1.25, posts: 0, y0: 0, ry: 0 }, { km: 'coffee', style: 'shop', color: 'brown', x: 34.8, z: -14.58, y: y0 + 2.75, w: 2.7, h: 0.7, y0: 0, posts: 0, ry: 0 }, { km: 'guesthouse', style: 'shop', color: 'whiteblue', x: 56.2, z: -14.58, y: y0 + 2.75, w: 3.2, h: 0.75, y0: 0, posts: 0, ry: 0 }, { km: 'pharmacy', style: 'shop', color: 'blue', x: 73.3, z: -14.58, y: y0 + 2.75, w: 2.9, h: 0.7, y0: 0, posts: 0, ry: 0 }, { km: 'banhchok', style: 'paint', color: 'yellow', ...by(0.0045, -1, 0.8) }, { km: 'sangker', style: 'plate', color: 'blue', x: -20.5, z: 30.5, ry: Math.PI, w: 1.8, h: 0.8, posts: 1 }]);
    life('stall', 2.6, [by(0.0075, -1, 2.6, { variant: 0 }), by(0.102, 1, 3, { variant: 1 }), by(0.118, 1, 3, { variant: 9 }), by(0.1295, -1, 3, { variant: 7 }), by(0.2065, -1, 2.6, { variant: 3 }), by(0.2525, 1, 2.6, { variant: 1 }), by(0.688, 1, 3, { variant: 4 }), by(0.854, 1, 2.6, { variant: 7 }), by(0.9545, 1, 2.2, { variant: 6 })]); khmer.put(ctx, 'foodCart', [by(0.0165, -1, 2, { variant: 2 }), by(0.985, 1, 2, { variant: 0 }), by(0.1775, -1, 2, { variant: 1 })]);
    khmer.put(ctx, 'stools', [by(0.0095, -1, 2, { variant: 0 }), by(0.0115, -1, 2.4, { variant: 1 }), by(0.9875, 1, 2, { variant: 2 }), by(0.18, -1, 2.2, { variant: 1 })]); khmer.put(ctx, 'chairs', [by(0.0135, -1, 3, { variant: 0 }), by(0.991, 1, 2.4, { variant: 1 })]); khmer.put(ctx, 'umbrella', [by(0.0113, -1, 3, { variant: 1 }), by(0.988, 1, 2.8, { variant: 3 }), by(0.8565, 1, 2.4, { variant: 2 })]);
    for (const [side, from, to] of [[1, 0.132, 0.212], [-1, 0.098, 0.17]]) khmer.wires(ctx, { path: khmer.roadside(ctx, { from, to, side, off: 1.1 }), every: 27, style: 'city' });
    khmer.put(ctx, 'flagNation', [{ x: 14, z: -66, y: y0 }, { x: -9, z: -25, y: y0 }]); khmer.put(ctx, 'spiritHouse', [{ x: 76, z: -66, y: y0, ry: 0 }, by(0.21, -1, 4)]);
    khmer.put(ctx, 'remork', [0, 1].map((i) => ({ x: 9 + i * 4, z: -60 + (i % 2), ry: 0.35, y: y0, variant: i + 1 }))); khmer.put(ctx, 'rickshaw', [...[1, 4, 0].map((v, i) => ({ x: 17.5 + i * 3, z: -59.6 + 0.3 * i, ry: 0.35, y: y0, variant: v })), by(0.0925, -1, 1.6, { turn: HALF, variant: 4 }), by(0.0545, 1, 2.2, { turn: HALF, variant: 1 }), by(0.1755, 1, 1.8, { turn: HALF, variant: 3 })]); khmer.drive(ctx, 'motoDrive', [[2, -26], [46, -26], [50, -32], [50, -56], [46, -60], [2, -60], [-2, -56], [-2, -30]], { n: 4, speed: 5, closed: true });
    K.trees('blossom', [[-3, -24.5], [47, -24.5], [-5, -44], [-46, -24]].map(([x, z]) => ({ x, z })), { height: [3.4, 4.2], palette: { leaf: ['#4c7f3a', '#6a9a48', '#86b058'], bark: '#8d8478', blossom: '#fff6e0' } });
    for (const x of [-38.5, -15.5]) hedge([[x - 7.5, -17], [x + 7.5, -17]], 0.9); K.trees('flowerBush', [[-44, -19], [-36, -20], [-33, -26], [-21, -26], [-18, -20], [-10, -19]].map(([x, z]) => ({ x, z })), { height: [1, 1.5], palette: { leaf: ['#3f6f34', '#5a8a42', '#7aa850'], bark: '#6b5a48', blossom: '#e0483c' } }); // the residence's garden
    khmer.sign(ctx, [{ km: 'hotel', style: 'shop', color: 'redwhite', x: 23.75, z: -23, y: y0 + 4.6, w: 5.2, h: 1.3, y0: 0, posts: 0, ry: -HALF }]); khmer.put(ctx, 'stall', [{ x: 21.6, z: -20.2, ry: -HALF, y: y0, variant: 2 }]); khmer.put(ctx, 'umbrella', [{ x: 20.6, z: -24.2, y: y0, ry: 0, variant: 0 }]); khmer.put(ctx, 'motorbike', [0, 1, 2].map((i) => ({ x: 22, z: -26 - i * 1.1, ry: -HALF + 0.2 * i, y: y0, variant: i })));
    K.trees('broadleaf', [{ x: 19.4, z: -28.5 }], { height: [6, 7], palette: { leaf: ['#3f7a34', '#5c9440', '#7fae4c'], bark: '#7d6a55' }, seed: 5 });
    K.trees('coconut', [[-8, -58], [-48, -46], [72, -78], [-6, -84], [86, -84], [140, -72], [146, -84], [104, -84]].map(([x, z]) => ({ x, z })), { height: [9, 13] });
  }
  // ---- the far bank of the river: a dense green edge with houses, one golden-roofed vihear above it
  { const bank = (x0, x1, z0, z1) => ({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] });
    K.trees('broadleaf', K.within(bank(-18, 380, 104, 150), { n: 80, gap: 6 }), { height: [7, 13] }); K.trees('coconut', K.within(bank(-18, 380, 100, 140), { n: 46, gap: 6 }), { height: [10, 16] }); K.trees('banana', K.within(bank(-18, 380, 98, 108), { n: 24, gap: 5 }), { height: [2.6, 3.6] });
    put('red', [{ x: 28, z: 106, ry: Math.PI }, { x: 176, z: 108, ry: Math.PI }], {}); put('blue', [{ x: 62, z: 107, ry: Math.PI }, { x: 214, z: 107, ry: Math.PI }], {}); put('leaf_s', [{ x: 92, z: 105, ry: Math.PI }, { x: 142, z: 106, ry: Math.PI }], {});
    khmer.put(ctx, 'vihear', [{ x: 118, z: 124, ry: Math.PI, variant: 0 }], { far: 420 }); }

  // ---- 17–27 %: workshops, the rice mill on its rounds; the school with its blue gate; a wat gate seen from outside
  put('mill', by(0.196, -1, 3.2, { turn: 0.5 })); crowd([by(0.196, -1, 3.4, { along: -2.4 }), by(0.196, -1, 2.2, { along: 3.4 })], { excited: 0.3, kids: 0 });
  { // the street goes on round the first bend: a terrace of shophouses follows the outside of the curve
    const bays = [[], [], [], [], []], terrace = row(by, 0.133, 0.209, 1, 7, 4.28), more = row(by, 0.137, 0.171, -1, 6, 4.28);
    const NEW = [[5, 4], [13, 4]], isNew = (i) => NEW.some(([a, n]) => i >= a && i < a + n); // among the old terrace two rows of the last years, higher and in other colours
    for (const [a, n] of NEW) { const p = terrace[a], q = terrace[Math.min(terrace.length - 1, a + n - 1)]; if (!p || !q) continue; const m = terrace[Math.min(terrace.length - 1, a + (n >> 1))], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, ry = Math.atan2(-dz / l, dx / l), flip = Math.sin(ry) * Math.sin(m.ry) + Math.cos(ry) * Math.cos(m.ry) < 0, r = flip ? ry + Math.PI : ry, o = flip ? q : p; khmer.shophouses(ctx, { x: o.x - Math.cos(r) * 2.1, z: o.z + Math.sin(r) * 2.1, y: y0, ry: r, n, style: 'new', seed: 3 + a, dress: true }); }
    const all = [...terrace.filter((_, i) => !isNew(i)), ...more], solid = [...terrace, ...more]; all.forEach((s, i) => bays[[1, 3, 0, 4, 1, 2, 3, 0, 1, 4, 3][i % 11]].push({ ...s, y: y0 })); bays.forEach((l, k) => hero(K, 'town', 'bay' + k, l, { near: 60 })); K.keep(...solid.map((s) => ({ circle: [s.x - Math.sin(s.ry) * 5, s.z - Math.cos(s.ry) * 5, 7] })));
    khmer.put(ctx, 'motorbike', all.filter((_, i) => i % 2).map((s, i) => ({ x: s.x + Math.sin(s.ry) * 4.6, z: s.z + Math.cos(s.ry) * 4.6, ry: s.ry + HALF + 0.3 * Math.sin(i * 5), y: y0, variant: i % 3 })));
    crowd(all.filter((_, i) => i % 2).map((s, i) => ({ x: s.x + Math.sin(s.ry) * (3.4 + (i % 2)) + 0.8, z: s.z + Math.cos(s.ry) * (3.4 + (i % 2)), ry: s.ry, y: y0 }))); K.trees('blossom', terrace.filter((_, i) => i % 6 === 3).map((s) => ({ x: s.x + Math.sin(s.ry) * 5.6, z: s.z + Math.cos(s.ry) * 5.6 })), { height: [3.6, 4.6], palette: { leaf: ['#4c7f3a', '#6a9a48', '#86b058'], bark: '#8d8478', blossom: '#fff6e0' } }); }
  khmer.put(ctx, 'watGate', [by(0.222, 1, 5.5, { variant: 1 })]); khmer.put(ctx, 'vihear', [by(0.2235, 1, 34, { variant: 1 })]); K.keep({ circle: [by(0.2235, 1, 24).x, by(0.2235, 1, 24).z, 20] });
  { const g = by(0.222, 1, 5.5); khmer.put(ctx, 'watWall', row(by, 0.2115, 0.2325, 1, 5.5, 3).filter((s) => Math.hypot(s.x - g.x, s.z - g.z) > 4.6).map((s) => ({ ...s, variant: 1 }))); khmer.put(ctx, 'flagBuddhist', [by(0.219, 1, 7), by(0.225, 1, 7)]); K.trees('broadleaf', [by(0.2135, 1, 14), by(0.231, 1, 16), by(0.214, 1, 40), by(0.233, 1, 42)], { height: [8, 12] }); K.trees('coconut', [by(0.217, 1, 12), by(0.2275, 1, 11), by(0.21, 1, 26), by(0.237, 1, 30), by(0.224, 1, 52)], { height: [10, 14] }); K.trees('blossom', [by(0.2195, 1, 13), by(0.2255, 1, 13)], { height: [3.4, 4.2], palette: { leaf: ['#4c7f3a', '#6a9a48', '#86b058'], bark: '#8d8478', blossom: '#fff6e0' } }); }
  put('school', { x: SPOTS.school.x + 4, z: SPOTS.school.z, ry: -HALF, y: LEVEL.field + 0.2 }); hero(K, 'country', 'schoolgate', [{ x: 229.5, z: SPOTS.school.z, ry: -HALF }], { near: 70 });
  khmer.sign(ctx, [{ km: 'school', style: 'gate', x: 229.2, z: SPOTS.school.z, ry: -HALF, w: 6.6, h: 1.2, y0: 4.65, posts: 0, ground: '#1f56a8' }, { km: 'petrol', style: 'paint', color: 'red', ...by(0.206, -1, 1.6) }, { style: 'warn', pic: 'children', ...by(0.232, 1, 0.8) }]);
  K.crowd(Array.from({ length: 14 }, (_, i) => ({ x: 227 - (i % 2) * 1.1, z: SPOTS.school.z - 5.5 + i * 0.8 + (i > 6 ? 0.8 : 0), ry: -HALF })), { palette: 'pupils', kids: 0.85, height: 1.6, excited: 0.8 }); khmer.put(ctx, 'flagNation', [{ x: 236, z: SPOTS.school.z + 7 }]);
  K.trees('broadleaf', [[238, -74], [240, -106], [268, -70], [272, -108], [234, -62]].map(([x, z]) => ({ x, z })), { height: [7, 10] });
  // ---- 27 %: the first crossing: snack sellers, the keeper with his flag
  crowd([by(0.263, 1, 1.2), by(0.264, 1, 1.3), by(0.2565, 1, 1.0), by(0.279, -1, 1.2, { act: 3 })], { excited: 0.4, kids: 0 }); K.put('parasol', [by(0.2605, 1, 1.8), by(0.7285, 1, 2)], { look: { c: '#d8342e', c2: '#f3e6c4' } }); K.put('basket', [by(0.262, 1, 1.0), by(0.2625, 1, 1.2, { along: 0.8 })], { height: 0.6 });

  // ---- 29–38 %: brick kiln, a village house, the way to Phnom Sampov
  const kiln = by(0.327, 1, 14.5); put('kiln', kiln, { near: 80 }); { const c = Math.cos(kiln.ry), s = Math.sin(kiln.ry), q = (lx, lz) => [kiln.x + lx * c + lz * s, kiln.z - lx * s + lz * c], [a, b] = q(12.6, -3.4); fires.push({ x: a, y: K.height(kiln.x, kiln.z) + 10.2, z: b, size: 2.4, rise: 17, n: 16, c: '#8d8a88', a: 0.55 }); }
  K.trees('broadleaf', [by(0.305, 1, 7, { s: 1 }), by(0.352, 1, 15)], { height: [11, 14], palette: { leaf: ['#4a6b2e', '#63843a', '#86a04c'], bark: '#5a4a3a' } }); // tamarinds
  put('red', by(0.357, 1, 11)); put('haystack', [by(0.366, 1, 7), by(0.349, 1, 6), by(0.572, -1, 6), by(0.602, 1, 4.5), by(0.611, 1, 9), by(0.795, 1, 13), by(0.852, -1, 7), by(0.31, -1, 9), by(0.402, -1, 10), by(0.478, -1, 12)]);
  khmer.sign(ctx, [{ km: 'phnomSampov', style: 'road', arrow: 'up', ...by(0.374, 1, 0.9) }, { km: 'phnomBanan', style: 'road', arrow: 'left', color: 'navy', ...by(0.562, -1, 0.9) }]); life('spiritHouse', 1.6, [by(0.3525, 1, 3), by(0.592, -1, 2.6), by(0.862, -1, 4)]);
  khmer.put(ctx, 'zebu', [by(0.303, 1, 5, { turn: 1.9, variant: 1 }), by(0.308, 1, 8, { turn: 1.2, variant: 3 }), by(0.505, -1, 9, { turn: -1.6, variant: 2 }), by(0.51, -1, 13, { turn: 1, variant: 0 })]); life('oxCart', 3.6, [by(0.343, 1, 3.4, { turn: HALF, variant: 2 }), by(0.552, 1, 5, { turn: -HALF, variant: 1 })]); // the potters' cart sells on its way
  life('hammockCafe', 5, [by(0.3745, 1, 8)]); khmer.put(ctx, 'dog', [by(0.348, 1, 1.0, { variant: 0 }), by(0.583, -1, 1.2, { variant: 2 }), by(0.775, 1, 1.0, { variant: 0 }), by(0.8625, -1, 5, { variant: 1 }), by(0.187, -1, 1.2, { variant: 0 })]); khmer.put(ctx, 'chickens', [by(0.361, 1, 4), by(0.591, -1, 7), by(0.7995, 1, 5), by(0.87, -1, 7)]);

  // ---- 40–57 %: the golden plain and the bamboo train with its halt
  const [ax, az] = NORRY[0], [bx, bz] = NORRY[1], on = (s, w) => { const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; return { x: ax + ux * s - uz * w, z: az + uz * s + ux * w }; };
  put('halt', { ...on(83, -6.6), ry: 0 }, { near: 70 }); khmer.sign(ctx, [{ km: 'norry', style: 'station', en: null, ...on(83, -4.3), ry: 0, w: 2.4, h: 0.9, y0: 2.95, posts: 2 }]);
  K.put('parasol', [on(90, -5.4), on(76, -5.6)], { look: { c: '#c8322e', c2: '#c8322e' } }); crowd([on(79, -4), on(80.2, -4.6), on(85.4, -4.2), on(87, -4.6), on(91, -5.8), on(75.4, -5)].map((p) => ({ ...p, ry: 0 })), { excited: 0.5, kids: 0 });
  K.trees('banana', [on(96, -9), on(98, -10.5), on(71, -9.5), on(69.5, -11)], { height: [2.6, 3.8] }); K.trees('broadleaf', [on(66, -9), on(100, -13), on(78, -14)], { height: [7, 9] });

  life('riceDrying', 4.6, [by(0.5345, -1, 4, { variant: 0 }), by(0.541, -1, 4, { variant: 1 }), by(0.845, 1, 4.2, { variant: 2 })]); life('stiltHouse', 6.5, [by(0.5455, -1, 14, { variant: 0 }), by(0.562, 1, 14, { variant: 1 }), by(0.784, 1, 24, { variant: 2 }), by(0.838, 1, 15, { variant: 0 }), by(0.313, -1, 22, { variant: 0 })]);
  // ---- 57–61 %: a village, rice drying at the very edge of the road
  put('tarp', by(0.5785, -1, 4.4), { near: 70 }); put('blue', by(0.594, -1, 13)); put('leaf_s', [by(0.5705, -1, 16), by(0.594, 1, 12)]); put('leaf_t', by(0.6035, -1, 9.5)); crowd([by(0.584, -1, 5.5), by(0.594, -1, 4), by(0.5945, -1, 4.6), by(0.6, 1, 4)], { excited: 0.6 });
  K.trees('coconut', [by(0.5875, -1, 10), by(0.6, -1, 16), by(0.588, 1, 16), by(0.603, 1, 13), by(0.565, 1, 9)], { height: [9, 14], lean: 0.12 }); K.trees('banana', [by(0.59, -1, 18), by(0.5975, -1, 7.5), by(0.6, 1, 14), by(0.586, 1, 11), by(0.857, -1, 12), by(0.8735, -1, 12)], { height: [2.8, 4] });
  // ---- 61–67 %: the canal: buffaloes with only their heads out
  khmer.put(ctx, 'buffalo', [[-80.5, -182, 0.4], [-78.6, -188, 0.9], [-81.5, -192, -0.4], [-79.4, -124, 2.4]].map(([x, z, ry]) => ({ x, z, y: LEVEL.canal, ry, variant: 2 }))); khmer.put(ctx, 'buffalo', [{ x: -92, z: -184, ry: 1.2, variant: 1 }, { x: -95, z: -178, ry: 0.4, variant: 0 }]); khmer.put(ctx, 'ducks', [{ x: -82, z: -131, y: LEVEL.canal, ry: 0.3 }, { x: -79, z: -199, y: LEVEL.canal, ry: 2 }, { x: POND.circle[0] + 9, z: POND.circle[1] + 9, y: LEVEL.pond, ry: 1 }]);
  // ---- 67–74 %: sugar palms; the pan where the juice boils down
  const pan = by(0.692, 1, 7); put('sugar', pan, { near: 70 }); fires.push({ x: pan.x, y: K.height(pan.x, pan.z) + 1.1, z: pan.z, size: 1.1, rise: 4.5, n: 9, c: '#f2efe8', a: 0.4 }); khmer.sign(ctx, [{ km: 'palmSugar', style: 'paint', color: 'white', ...by(0.683, 1, 1.4) }]); crowd([by(0.691, 1, 5.4), by(0.694, 1, 4)], { excited: 0.2, kids: 0 });
  const palms = [by(0.70, 1, 4.6), by(0.677, 1, 5.2)]; K.trees('sugarPalm', palms, { height: [13, 15], lean: 0 }); put('ladder', palms.map((p) => ({ ...p, y: K.height(p.x, p.z) })));
  // ---- 74 %: the second crossing: white cattle waiting for the train like everybody else
  khmer.put(ctx, 'zebu', [by(0.7275, -1, 1.4, { turn: 0.5, variant: 0 }), by(0.7245, -1, 1.8, { turn: 0.8, variant: 1 }), by(0.36, 1, 5, { turn: 1.8, variant: 0 })]); crowd([by(0.7285, -1, 1.4), by(0.7275, 1, 2.4), by(0.7265, 1, 1.4)], { excited: 0.2, kids: 0 });
  khmer.sign(ctx, [{ style: 'warn', pic: 'bump', ...by(0.70, -1, 0.8) }, { style: 'warn', pic: 'bump', ...by(0.25, -1, 0.8) }]);

  // ---- 76–83 %: rice paper drying in rows, kralan over its bricks; on the other side the pond with its pink lilies
  put('ricepaper', [by(0.763, 1, 2.6), by(0.7755, 1, 2.6), by(0.769, 1, 5.4), by(0.7815, 1, 5.4)], { near: 60 }); const hut = by(0.788, 1, 7); put('ricehut', hut, { near: 60 }); fires.push({ x: hut.x, y: K.height(hut.x, hut.z) + 1.4, z: hut.z, size: 1.2, rise: 5, n: 9, c: '#f6f4ef', a: 0.4 });
  put('leaf_t', by(0.769, 1, 16)); put('blue', by(0.803, 1, 13)); const kr = by(0.8135, 1, 1.9); put('kralan', kr); fires.push({ x: kr.x, y: K.height(kr.x, kr.z) + 1.2, z: kr.z, size: 0.7, rise: 3.6, n: 8, c: '#d8d6d2', a: 0.35 }); khmer.sign(ctx, [{ km: 'kralan', style: 'paint', color: 'yellow', ...by(0.8095, 1, 1.2) }, { km: 'battambang', style: 'road', arrow: 'up', ...by(0.829, 1, 0.9), w: 3.8, h: 1.6 }]);
  crowd([by(0.784, 1, 4.6), by(0.7655, 1, 4), by(0.8145, 1, 2.9), by(0.8125, 1, 3), by(0.7785, 1, 4)], { excited: 0.2, kids: 0 }); K.trees('coconut', [by(0.777, 1, 12), by(0.796, 1, 10), by(0.80, 1, 19), by(0.763, 1, 14), { x: -118, z: -68 }, { x: -70, z: -40 }, { x: -76, z: -30 }, { x: -108, z: -24 }], { height: [9, 14], lean: 0.12 });
  { const [x, z, r] = POND.circle; K.lotus({ circle: [x, z, r - 2] }, { level: LEVEL.pond, n: 75, flowers: ['#E0559F', '#e874b2'], raised: 0, size: 1.15 }); put('leaf_s', [{ x: -76, z: -76, ry: -0.7 }, { x: -68, z: -62, ry: -1.1 }], {}); }
  // ---- 84–93 %: the big Battambang house in its fruit garden
  const home = by(0.866, -1, 15); put('rong', home, { near: 80 }); K.trees('broadleaf', [by(0.850, -1, 15), by(0.8815, -1, 13), by(0.874, -1, 24)], { height: [6, 8.5], palette: { leaf: ['#2f5a2a', '#44743a', '#658f4a'], bark: '#5d4c3c' } }); crowd([by(0.8655, -1, 6), by(0.867, -1, 6.4)], { excited: 0.7 }); K.put('jar', [by(0.8585, -1, 5), by(0.859, -1, 5.6, { along: 1.2 })], { height: 0.9 });
  K.trees('flowerBush', K.along({ every: 3.2, off: 2.2, side: -1, from: 0.852, to: 0.886, jitter: 1 }), { height: [0.8, 1.4], palette: { leaf: ['#3f6f34', '#5a8a42', '#7aa850'], bark: '#6b5a48', blossom: '#e0483c' } });

  // ---- wires along the left side in the country, and to the houses
  { const spots = [[0.172, 0.262], [0.282, 0.556]].map(([a, b]) => { const n = Math.round(((b - a) * track.N * track.step) / 36); return Array.from({ length: n + 1 }, (_, i) => by(a + ((b - a) * i) / n, -1, 1.5, { turn: 0 })); });
    hero(K, 'country', 'pole', spots.flat(), { near: 40, far: 300 }); const top = (p, x, h) => [p.x + Math.cos(p.ry) * x, K.height(p.x, p.z) + h, p.z - Math.sin(p.ry) * x]; const wires = [], thick = [];
    for (const row of spots) for (let i = 1; i < row.length; i++) { for (const x of [-0.85, 0, 0.85]) wires.push([top(row[i - 1], x, 8.2), top(row[i], x, 8.2)]); thick.push([top(row[i - 1], 0, 5.9), top(row[i], 0, 5.9)]); } K.cables(wires, { sag: 0.8, r: 0.014 }); K.cables(thick, { sag: 1.1, r: 0.04, color: '#1c1d1f' }); }

  // ---- sugar palms: groups along the dikes, crowds of them at the red road, single ones to the horizon
  K.keep({ rect: [22, -45, 60, 56] }, { circle: [SPOTS.statue.x, SPOTS.statue.z, 17] }, { path: NORRY, width: 7 }, { path: RAIL, width: 9 });
  K.trees('sugarPalm', K.around({ n: 240, min: 17, max: 420, gap: 7, cluster: { n: 4, r: 11 }, where: (x, z) => (x > -40 && x < 270 && z > -95 && z < 96 ? 0 : 1) }), { height: [12, 19] });
  K.trees('sugarPalm', K.beside({ n: 74, min: 2.5, max: 34, from: 0.648, to: 0.755, gap: 4.5 }), { height: [11, 18] });
  K.trees('broadleaf', K.around({ n: 90, min: 26, max: 400, gap: 9, where: (x, z) => (x > -40 && x < 270 && z > -95 && z < 96 ? 0 : 0.5) }), { height: [6, 11] });
  K.trees('bush', K.beside({ n: 150, min: 1.2, max: 9, from: 0.17, to: 0.92, gap: 1.5, where: (x, z, s) => (Math.sin(s.p * 0.21) > 0.1 ? 1 : 0.15) }), { height: [0.5, 1.3], palette: { leaf: ['#5f7a34', '#86933f', '#a89a4c'], bark: '#7a6648' } });
  // single palms on the dike between the plots and at the edge of the road; the fields themselves
  const lone = [[-1, 0.292], [-1, 0.3105], [-1, 0.3455], [-1, 0.387], [-1, 0.4365], [-1, 0.4635], [-1, 0.49], [-1, 0.5235], [1, 0.281], [1, 0.2935], [1, 0.345], [1, 0.391], [1, 0.4075], [1, 0.4295], [1, 0.511], [1, 0.5375], [1, 0.565], [1, 0.8215], [1, 0.843], [1, 0.8685], [1, 0.881], [1, 0.8995], [-1, 0.8955]].map(([s, f], i) => by(f, s, 15.4, { along: 2 * Math.sin(i * 7) }));
  K.trees('sugarPalm', [...lone, ...[0.3335, 0.3805, 0.4635, 0.4965, 0.5305, 0.5505].map((f) => by(f, 1, 2.6))], { height: [12, 17], lean: 0.02 });
  // hamlets beyond the fields: dark trees, roofs, palms
  for (const [f, s, d] of [[0.318, -1, 52], [0.457, -1, 48], [0.392, 1, 50], [0.527, 1, 46], [0.876, 1, 54]]) { const at = (u, w) => by(f, s, d + w, { along: u }), ok = (l) => l.filter((p) => K.offRoad(p.x, p.z) > 26 && shapeDist({ path: RAIL, width: 0 }, p.x, p.z) > 9 && shapeDist({ path: NORRY, width: 0 }, p.x, p.z) > 8);
    K.trees('broadleaf', ok([[-17, 6], [-11, 11], [-3, 12], [6, 10], [14, 12], [20, 5], [1, -5], [-22, 0]].map(([u, w]) => at(u, w))), { height: [7, 12], seed: 3 }); K.trees('coconut', ok([[-8, 3], [10, 2], [16, -3]].map(([u, w]) => at(u, w))), { height: [10, 14], lean: 0.1 }); K.trees('banana', ok([[-14, -2], [4, -3], [5.5, -2]].map(([u, w]) => at(u, w))), { height: [2.8, 3.8] });
    const h = ok([at(-9, 0), at(8, 3)]); h.forEach((p, i) => put(['red', 'blue', 'leaf_s'][(i + Math.round(f * 100)) % 3], [p])); }
  buildLanes(ctx, K, by);
  // tufts that have crept in over the shoulder: no hard line between road and land
  K.grass({ kind: 'meadow', min: -3.4, max: 0.3, density: 3.4, height: 0.52, wear: 0, outer: 1, seed: 4, colors: { root: '#7f7a3a', tips: ['#b8ad50', '#93a044'] }, level: (x, z) => { const k = K.laneAt(x, z).k; return track.P[k].y - 0.06; }, where: (x, z, e) => { const f = K.laneAt(x, z).k / track.N, red = (f > 0.57 && f < 0.604) || (f > 0.654 && f < 0.83), n = fbm2(x * 0.13, z * 0.13, 2); return f < 0.25 || f > 0.915 || (f > 0.6 && f < 0.655) || Math.min(Math.abs(f - 0.271), Math.abs(f - 0.7405)) < 0.012 ? 0 : (red ? 0.95 : 0.6) * Math.max(0, Math.min(1, (e + 3.6) / 2.2)) * (n > (red ? 0.38 : 0.5) ? 1 : 0.12); } });
  K.grass({ kind: 'meadow', min: -0.9, max: 7.5, density: 5, height: 1.0, wear: 0.5, outer: 0.5, colors: { root: '#7a7434', tips: ['#cdb364', '#a3a548'] }, where: (x, z) => (shapeDist(TOWN, x, z) > 2 && K.keeps.every((s) => shapeDist(s, x, z) > -2) ? 1 : 0) });

  { const P = CANAL.path, l = []; for (let i = 1; i < P.length; i++) { const [ax2, az2] = P[i - 1], [bx2, bz2] = P[i], n = Math.max(1, Math.round(Math.hypot(bx2 - ax2, bz2 - az2) / 9)); for (let j = 0; j < n; j++) l.push([ax2 + ((bx2 - ax2) * j) / n + Math.sin(j * 7 + i) * 3, az2 + ((bz2 - az2) * j) / n]); }
    mist(K, l.filter(([x, z]) => z > -300 && K.offRoad(x, z) > 9), LEVEL.canal); mist(K, Array.from({ length: 9 }, (_, i) => [POND.circle[0] + Math.sin(i * 2.4) * 15 * Math.sqrt(i / 9), POND.circle[1] + Math.cos(i * 2.4) * 15 * Math.sqrt(i / 9)]), LEVEL.pond); }
  smoke(K, fires);
  // ---- in the air: egrets over the fields, swallows at the wires, dragonflies over the pond
  K.flock('egret', [by(0.345, -1, 40, { y: 5 }), by(0.50, -1, 34, { y: 4 }), by(0.86, 1, 50, { y: 6 }), by(0.68, 1, 45, { y: 7 })].map((p) => ({ x: p.x, y: p.y, z: p.z })), { n: 9, radius: 24, height: 4 }); K.flock('swallow', [by(0.24, -1, 8), by(0.44, -1, 6), { x: 60, z: 34 }].map((p) => ({ x: p.x, y: 8, z: p.z })), { n: 8, radius: 20, height: 5 }); K.flock('dragonfly', [{ x: POND.circle[0], y: 0.6, z: POND.circle[1] }], { n: 14, radius: 20, height: 1.2 });
}
/** places side by side along the road, `w` metres apart where they stand (houses of a terrace, bays of a wall) */
const row = (by, from, to, side, off, w) => { const l = [by(from, side, off)]; for (let f = from; f < to; f += 0.00025) { const p = by(f, side, off), q = l[l.length - 1]; if (Math.hypot(p.x - q.x, p.z - q.z) >= w) l.push(p); } return l; };
const nearest = (t, x, z) => { let m = Infinity, k = 0; for (let i = 0; i < t.N; i += 3) { const d = (t.P[i].x - x) ** 2 + (t.P[i].z - z) ** 2; if (d < m) { m = d; k = i; } } const R = t.R[k]; return [k / t.N, Math.sign((x - t.P[k].x) * R.x + (z - t.P[k].z) * R.z)]; };
