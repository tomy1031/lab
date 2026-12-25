// courses/phnompenh/people.js — everybody and everything of the everyday: people on the parapet, families on mats, the balloon
// seller, sellers with their stalls, remorks in their rank, motorbikes in rows, traffic in the background, signs.
import * as khmer from '../khmer.js';
import { at } from './streets.js';
import * as THREE from 'three';
import { AT, CITY, PALACE_ROAD, QUAY_X } from './plan.js';

const E = Math.PI / 2;
const sit = (b, who, i, q, x, o = {}) => khmer.figure(b, { ...khmer.outfit(who, i), hip: [x, 0.52, 0], feet: { l: [x + 0.1, 0.06, 0.42], r: [x - 0.1, 0.06, 0.38] }, hands: { l: [x + 0.12, 0.62, 0.26], r: [x - 0.12, 0.62, 0.26] }, q, ...o });
khmer.part('ppSit', { variants: 5, blob: [1.2, 0.8], to: [18, 46, 130], cell: 0.1, build: (b, v, q) => { // on the low wall: front +z, the wall top 0.47 m up
  if (v === 0) { sit(b, 'man', 0, q, 0.3, { look: [-0.4, 0] }); sit(b, 'woman', 1, q, -0.32, { look: [0.35, 0] }); }
  else if (v === 1) sit(b, 'pupil', 1, q, 0, { shirt: '#f0b71f', hands: { l: [0.07, 0.86, 0.32], r: [-0.07, 0.86, 0.32] }, look: [0, 0.35] });
  else if (v === 2) { sit(b, 'woman', 4, q, 0.25); sit(b, 'pupil', 0, q, -0.28, { s: 0.68, shirt: '#e06a5a', feet: { l: [-0.2, 0.22, 0.32], r: [-0.36, 0.22, 0.32] }, look: [0.5, 0] }); }
  else if (v === 3) { sit(b, 'man', 3, q, 0.34); sit(b, 'man', 1, q, -0.3, { look: [0.6, 0], hands: { l: [-0.1, 0.62, 0.26], r: [-0.62, 1.12, 0.3] } }); }
  else sit(b, 'visitor', 1, q, 0, { hands: { l: [0.1, 1.15, 0.3], r: [-0.1, 1.15, 0.3] } });
} });
khmer.part('ppMat', { variants: 2, blob: [3, 2.6], to: [18, 46, 140], cell: 0.1, build: (b, v, q) => { // a family round their food on a mat
  b.box(2.5, 0.025, 2.0, { at: [0, 0.02, 0], c: v ? '#c23a3a' : '#3f7fb0', surf: 'cloth', bevel: 0 }); for (let i = -2; i <= 2; i++) b.box(0.16, 0.028, 2.0, { at: [i * 0.5, 0.021, 0], c: '#f0e6d0', surf: 'cloth', bevel: 0 });
  const who = v ? [['woman', 2], ['man', 1], ['pupil', 0]] : [['man', 2], ['woman', 0], ['pupil', 1], ['pupil', 0]];
  who.forEach(([w, i], k) => { const a = (k / who.length) * 6.283 + 0.5; b.at([Math.sin(a) * 0.85, 0, Math.cos(a) * 0.7], [0, a + Math.PI, 0], 1, () => khmer.figure(b, { ...khmer.outfit(w, i), hip: [0, 0.16, 0], feet: { l: [-0.16, 0.06, 0.26], r: [0.16, 0.06, 0.3] }, knees: { l: [1, 0.2, 0.5], r: [-1, 0.2, 0.5] }, hands: { l: [0.2, 0.3, 0.24], r: [-0.14, 0.42, 0.34] }, wrap: null, q })); });
  for (const [x, z, c] of [[0, 0, '#e8e4da'], [0.28, 0.1, '#d9532f'], [-0.2, 0.2, '#4f9e4a'], [0.05, -0.28, '#f0c040']]) b.lathe([[0.05, 0], [0.13, 0.05], [0.12, 0.06], [0, 0.04]], { at: [x, 0.035, z], c, gloss: 0.4, seg: 9 }); b.cyl(0.16, 0.18, 0.24, { at: [-0.75, 0.03, -0.1], c: '#c9ced2', metal: 0.6, gloss: 0.6, seg: 10 });
} });
khmer.part('ppBalloons', { blob: [1.2, 1.2], to: [60, 220], cell: 0, build: (b, v, q) => { // the evening balloon seller
  khmer.figure(b, { ...khmer.outfit('man', 1), q, hands: { l: [0.24, 0.72, 0.1], r: [-0.12, 1.05, 0.28] } }); const C = ['#e8443a', '#ffd23f', '#2f9be0', '#4fc27a', '#ff8fbf', '#8a5cd6', '#ff8a3a']; let n = 0;
  for (const [y, r, m] of [[2.5, 0.42, 5], [2.95, 0.62, 7], [3.45, 0.55, 6], [3.85, 0.22, 3]]) for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + y, x = Math.cos(a) * r - 0.12, z = Math.sin(a) * r + 0.28; b.ball([0.2, 0.25, 0.2], { at: [x, y, z], c: C[n++ % C.length], gloss: 0.9, glow: 0.12, seg: q ? 7 : 12, rows: q ? 5 : 9 }); if (!q) b.bar([-0.12, 1.08, 0.28], [x, y - 0.24, z], 0.004, { c: '#e8e4da', seg: 3 }); }
} });
khmer.part('ppCyclo', { variants: 2, blob: [1.1, 2.6], to: [38, 150], cell: 0.05, build: (b, v, q) => { // the pedal taxi: a seat between two front wheels, a hood over it, the driver's saddle high behind
  const c = v ? '#1f6a4a' : '#24408a', st = { c: '#c9ced2', metal: 0.6, gloss: 0.6 }, wheel = (x, z, r) => { b.ring(r, 0.03, { at: [x, r + 0.03, z], rot: [0, E, 0], c: '#26262a', rows: q ? 12 : 22 }); b.ring(r - 0.05, 0.012, { at: [x, r + 0.03, z], rot: [0, E, 0], ...st, rows: q ? 12 : 22 }); if (!q) for (let i = 0; i < 9; i++) { const a = i * 0.698; b.bar([x, r + 0.03, z], [x, r + 0.03 + Math.sin(a) * (r - 0.05), z + Math.cos(a) * (r - 0.05)], 0.006, { ...st, seg: 3 }); } };
  wheel(0.46, 0.55, 0.31); wheel(-0.46, 0.55, 0.31); wheel(0, -0.95, 0.33);
  b.box(0.78, 0.1, 0.6, { at: [0, 0.55, 0.6], c: '#a8322c', bevel: 0.04 }).box(0.8, 0.62, 0.1, { at: [0, 0.86, 0.26], rot: [-0.18, 0, 0], c: '#a8322c', bevel: 0.04 }).box(0.82, 0.22, 0.06, { at: [0, 0.42, 0.94], c, gloss: 0.6, bevel: 0.03 }).box(0.7, 0.05, 0.34, { at: [0, 0.2, 1.12], c, gloss: 0.6, bevel: 0.02 });
  for (const k of [-1, 1]) { b.box(0.05, 0.34, 0.72, { at: [k * 0.42, 0.66, 0.58], c, gloss: 0.6, bevel: 0.02 }); b.tube([[k * 0.42, 0.82, 0.92], [k * 0.44, 0.84, 0.5], [k * 0.42, 1.05, 0.2]], 0.025, { ...st, seg: 5 }); b.tube([[k * 0.38, 0.3, 0.9], [k * 0.36, 0.3, 0.2], [k * 0.06, 0.55, -0.3], [k * 0.06, 0.36, -0.95]], 0.024, { c, gloss: 0.6, seg: 5 }); }
  b.tube([[0, 0.5, -0.3], [0, 0.95, -0.72]], 0.024, { c, gloss: 0.6, seg: 6 }).box(0.2, 0.08, 0.3, { at: [0, 1.0, -0.72], c: '#3a2a20', bevel: 0.03 }).tube([[-0.36, 0.98, -0.02], [0, 0.94, 0.06], [0.36, 0.98, -0.02]], 0.02, { ...st, seg: 5 });
  const n = q ? 4 : 8, P = [], I = []; for (let i = 0; i <= n; i++) { const a = -0.35 + (i / n) * 1.75, y = 0.95 + Math.cos(a) * 0.72, z = 0.42 - 0.5 + Math.sin(a) * 0.82; P.push([-0.45, y, z], [0.45, y, z]); if (i) { const o = i * 2; I.push(o - 2, o, o - 1, o - 1, o, o + 1); } } b.mesh(P, I, { both: true, c: '#f0ede2', surf: 'cloth' });
  if (v) khmer.figure(b, { ...khmer.outfit('driver', 1), hat: 'cap', hip: [0, 0.72, 0.52], lean: -0.25, feet: { l: [0.12, 0.26, 1.12], r: [-0.12, 0.26, 1.12] }, hands: { l: [0.3, 0.86, 0.66], r: [-0.3, 0.86, 0.66] }, q }); // resting in his own seat
} });

khmer.part('ppEat', { variants: 3, blob: [1.9, 1.9], to: [18, 46, 140], cell: 0.1, build: (b, v, q) => { // friends on low plastic stools round a small table: the evening of the whole city
  const c = ['#c8302a', '#2f62b0', '#2f8a5a'][v]; b.box(0.62, 0.04, 0.62, { at: [0, 0.5, 0], c, gloss: 0.5, bevel: 0.015 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.bar([x * 0.24, 0.5, z * 0.24], [x * 0.28, 0, z * 0.28], 0.022, { c, gloss: 0.5, seg: 4 });
  for (const [x, z, h, r, k] of [[0.1, 0.08, 0.07, 0.11, '#f0ede2'], [-0.14, 0.1, 0.05, 0.12, '#f0ede2'], [0.02, -0.17, 0.05, 0.13, '#8fae4c'], [0.2, -0.14, 0.2, 0.035, '#e8b04a'], [-0.2, -0.1, 0.2, 0.035, '#e8b04a']]) b.cyl(r, r * 0.75, h, { at: [x, 0.52, z], c: k, gloss: 0.6, seg: 8 });
  const who = [[['man', 0], ['woman', 1], ['man', 2]], [['woman', 2], ['pupil', 1], ['woman', 0], ['man', 3]], [['man', 1], ['man', 3], ['woman', 4]]][v];
  who.forEach(([w, i], k) => { const a = (k / who.length) * 6.283 + 0.4 + v; b.at([Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72], [0, a + Math.PI, 0], 1, () => { b.cyl(0.13, 0.17, 0.3, { at: [0, 0, 0], c: ['#c8302a', '#2f62b0', '#e8c23c'][(k + v) % 3], gloss: 0.4, seg: 8 }); khmer.figure(b, { ...khmer.outfit(w, i), hip: [0, 0.38, 0], lean: 0.12, feet: { l: [0.17, 0.05, 0.28], r: [-0.17, 0.05, 0.24] }, hands: { l: [0.12, 0.62, 0.36], r: [-0.1, k ? 0.62 : 0.78, k ? 0.36 : 0.26] }, wrap: null, look: [k % 2 ? 0.3 : -0.2, 0], q }); }); });
} });
const SEY = 5, seyAt = (i, r = 1.9) => [Math.sin((i / SEY) * 6.283) * r, Math.cos((i / SEY) * 6.283) * r];
khmer.part('ppSey', { blob: [4.4, 4.4], to: [20, 46, 150], cell: 0.1, build: (b, v, q) => { // a ring of friends who keep a feather shuttle in the air with their feet
  for (let i = 0; i < SEY; i++) { const [x, z] = seyAt(i), kick = i % 2 === 0; b.at([x, 0, z], [0, Math.atan2(-x, -z), 0], 1, () => khmer.figure(b, { ...khmer.outfit(['man', 'pupil', 'man', 'woman', 'man'][i], i), shirt: ['#d2443c', '#f0b71f', '#2f7fb8', '#e8e4da', '#4f9e6a'][i], print: null, wrap: null, pants: '#2c3648', q, feet: kick ? { l: [0.1, 0.05, -0.05], r: [-0.12, 0.42, 0.34] } : { l: [0.13, 0.05, 0.05], r: [-0.13, 0.05, -0.08] }, hands: { l: [0.42, kick ? 0.95 : 0.78, 0.12], r: [-0.42, kick ? 0.92 : 0.78, 0.1] }, lean: kick ? -0.08 : 0.08 })); }
} });

const CARS = [['#f2f2ee', 1], ['#c9ced2', 0], ['#23262b', 1], ['#f2f2ee', 0], ['#7d2430', 0], ['#8a8f78', 1]];
khmer.part('ppCar', { variants: CARS.length, blob: [2.2, 4.8], to: [46, 190], cell: 0.07, build: (b, v, q) => { // a parked family car: even variants of the list are the high, boxy ones that fill the city
  const [c, tall] = CARS[v], h = tall ? 0.16 : 0, P = { c, gloss: 0.85, seg: q ? 10 : 18 }, G = { c: '#1d2932', gloss: 0.95, seg: q ? 10 : 18 }, zb = tall ? -2.1 : -1.75;
  b.loft([[-2.3, 0.62 + h, 0.74, 0.24 + h, 4], [-2.1, 0.66 + h, 0.88, 0.33 + h, 5], [-0.6, 0.66 + h, 0.91, 0.35 + h, 5], [0.9, 0.64 + h, 0.91, 0.33 + h, 5], [1.7, 0.58 + h, 0.88, 0.28 + h, 4], [2.2, 0.52 + h, 0.74, 0.2 + h, 3.4]], { ...P, round: 0.25 });
  b.loft([[zb, 1.12 + 2 * h, 0.7, 0.14, 4], [zb + 0.45, 1.24 + 2 * h, 0.74, 0.27, 4.5], [0.1, 1.25 + 2 * h, 0.75, 0.28, 4.5], [0.95, 1.02 + 2 * h, 0.72, 0.06, 4]], { ...G, round: 0.1 });
  b.box(1.36, 0.07, zb + 1.95 < 0.4 ? 1.75 : 2.0, { at: [0, 1.51 + 2 * h, (zb + 0.5) / 2 - 0.05], c, gloss: 0.85, bevel: 0.03 }); for (const k of [-1, 1]) { b.bar([k * 0.72, 1.5 + 2 * h, 0.1], [k * 0.78, 1.0 + 2 * h, 0.92], 0.035, { c, gloss: 0.8 }); b.bar([k * 0.73, 1.5 + 2 * h, -0.75], [k * 0.79, 1.0 + 2 * h, -0.75], 0.04, { c, gloss: 0.8 }); b.bar([k * 0.7, 1.48 + 2 * h, zb + 0.4], [k * 0.76, 1.0 + 2 * h, zb], 0.05, { c, gloss: 0.8 }); b.box(0.16, 0.12, 0.1, { at: [k * 0.98, 1.05 + 2 * h, 0.72], c, gloss: 0.8, bevel: 0.03 }); }
  for (const k of [-1, 1]) for (const z of [-1.4, 1.4]) { b.cyl(0.34 + h * 0.3, 0.34 + h * 0.3, 0.24, { at: [k * 0.68, 0.34 + h * 0.3, z], rot: [0, 0, -k * E], c: '#1c1c1f', seg: q ? 9 : 16 }); b.cyl(0.2, 0.17, 0.03, { at: [k * 0.92, 0.34 + h * 0.3, z], rot: [0, 0, -k * E], c: '#c4c9cd', metal: 0.7, gloss: 0.6, seg: 8 }); }
  for (const k of [-1, 1]) { b.box(0.34, 0.13, 0.12, { at: [k * 0.58, 0.68 + h, 2.13], rot: [0, k * 0.3, 0], c: '#f4f6f2', gloss: 0.9 }); b.box(0.26, 0.18, 0.08, { at: [k * 0.68, 0.8 + h, -2.25], c: '#c8281e', gloss: 0.8, glow: 0.25 }); } b.box(0.7, 0.16, 0.1, { at: [0, 0.6 + h, 2.24], c: '#26282c', gloss: 0.5 }).box(0.42, 0.13, 0.04, { at: [0, 0.62 + h, -2.34], c: '#eef0f2' }).box(0.42, 0.13, 0.04, { at: [0, 0.4 + h, 2.32], c: '#eef0f2' });
} });

/** the ring of shuttle kickers and their shuttle: a red weight with white feathers that flies from foot to foot */
function sey(K, [x, y, z]) {
  khmer.put(K.ctx, 'ppSey', [{ x, y, z }]); const S = K.ctx.kit.Shape, m = new THREE.Mesh(new S().ball([0.05, 0.035, 0.05], { c: '#d2342c', seg: 7 }).lathe([[0.02, 0.02], [0.05, 0.12], [0.11, 0.24], [0.1, 0.25], [0.02, 0.06]], { c: '#fbfaf2', seg: 7 }).geometry(), K.solid({})); m.name = 'pp-sey'; m.castShadow = false; K.add(m);
  K.every((dt, t, cam) => { m.visible = (cam.position.x - x) ** 2 + (cam.position.z - z) ** 2 < 6400; if (!m.visible) return; const u = t / 0.95, i = Math.floor(u), k = u - i, a = seyAt((i * 2) % SEY, 1.5), b = seyAt(((i + 1) * 2) % SEY, 1.5); m.position.set(x + a[0] + (b[0] - a[0]) * k, y + 0.45 + 8.4 * k * (1 - k), z + a[1] + (b[1] - a[1]) * k); m.rotation.set(0, t * 7, k < 0.5 ? 0.25 : -0.25); });
}

export function everyday(K) {
  const { ctx } = K, y = CITY + 0.03, rng = K.rng, some = K.q0.name === 'high' ? 99 : 2, P = (name, spots, o) => khmer.put(ctx, name, /^(pp(Sit|Eat|Mat)|folk|stall|moto)$/.test(name) ? spots.filter((_, i) => spots.length < 3 || i % some !== some - 1) : spots, o), A = (f, side, off, o) => at(K, f, side, off, o), near = (z) => Math.abs(z - AT.shrine[1]) < 9;
  // ---- the promenade
  const wall = []; for (let z = -74, i = 0; z < 120; z += 5.2 + rng.next() * 3.4, i++) if (!near(z)) wall.push({ x: QUAY_X - 0.05, y: CITY - 0.03, z, ry: rng.next() < 0.6 ? -E : E, variant: i % 5 }); P('ppSit', wall);
  P('ppMat', [{ x: 26.6, z: -62, ry: 0.4 }, { x: 27.6, z: -72, ry: 1.9 }, { x: 8, z: -76, ry: 2.6 }, { x: 25.8, z: -52, ry: 0.2 }, { x: 26.4, z: 34, ry: 1 }, { x: 69.4, y, z: 46, ry: 0.5 }, { x: 70.2, y, z: 27.5, ry: 2 }, { x: 69.6, y, z: -52, ry: 1.2 }, { x: 70.4, y, z: -88, ry: 0.4 }]);
  P('ppEat', [[69.0, 58, 0], [70.6, 60.6, 1], [68.9, 36.6, 2], [70.5, 34.2, 0], [69.2, -57.8, 1], [70.7, -65.6, 2], [69.0, -75.4, 0], [70.4, -82.6, 1]].map(([x, z, variant]) => ({ x, y, z, variant, ry: z })));
  P('ppEat', [0.4865, 0.4915, 0.4965, 0.5].map((f, i) => ({ ...A(f, -1, 9.4), variant: i % 3 }))); P('ppEat', [A(0.1125, -1, 2.0, { variant: 1 }), A(0.6035, 1, 5.6, { variant: 2 }), A(0.7665, 1, 4.4, { variant: 0 }), A(0.95, 1, 4.4, { variant: 1 })]);
  sey(K, [70.2, y, -3.5]); sey(K, [69.8, y, -70.5]);
  P('ppBalloons', [{ x: 28.5, z: -57, ry: 1.2 }, { x: 66.4, y, z: 24, ry: -1.4 }]);
  P('stall', [{ x: 68.6, y, z: -62, ry: -E, variant: 6 }, { x: 67.4, y, z: -26.6, ry: -E, variant: 6 }, { x: 68.6, y, z: -79, ry: -E, variant: 1 }, { x: 68.6, y, z: 40, ry: -E, variant: 9 }]);
  P('monks', [{ x: 70, y, z: 12, ry: 2.9, variant: 1 }, { x: -6, z: -224, ry: 1.2, variant: 0 }]); P('folk', [{ x: 66.6, y, z: 8, ry: -1.3, variant: 3 }, { x: 66.8, y, z: -9, ry: -1.7, variant: 7 }, { x: 66.2, y, z: 52, ry: -1.2, variant: 2 }, { x: 66.4, y, z: 53, ry: -1.4, variant: 0 }]);
  for (const [z0, n] of [[10, 20], [-101, 12], [94, 12]]) { const run = [{ x: 69.4, y, z: z0 - 2.4, ry: 0, act: 0 }]; for (let i = 0; i < n; i++) run.push({ x: 67.4 + (i % 4) * 1.35, y, z: z0 + (i >> 2) * 1.7, ry: Math.PI, act: 0 }); K.crowd(run, { palette: 'summer', far: 150 }); } // the evening exercise groups, their leader before them
  khmer.drive(ctx, 'walker', [[72.6, 118], [72.5, 60], [72.7, 10], [71.9, -38], [72.6, -92]], { n: 8, speed: 1.1, closed: false, lift: 0.04 }); khmer.drive(ctx, 'walker', [[67.2, -92], [67.3, -52], [72.2, -46], [72.2, -30], [67.2, -22], [67.1, 40], [67.2, 118]], { n: 6, speed: 1.2, closed: false, lift: 0.04, offset: 9 });
  P('bicycle', [{ x: 67.4, y, z: 22, ry: 0.3, variant: 0 }, { x: 67.4, y, z: 23, ry: 0.2, variant: 1 }, { x: 67.5, y, z: -56, ry: 0.4, variant: 2 }, { x: 67.4, y, z: 61, ry: 0.1, variant: 3 }]); P('foodCart', [{ x: 68.0, y, z: 55.4, ry: -E, variant: 1 }, { x: 68.0, y, z: -54.4, ry: -E, variant: 2 }]);
  // ---- vehicles that wait
  const rank = (f0, n, side, off, gap, turn, o = {}) => { const L = ctx.track.N * ctx.track.step; return Array.from({ length: n }, (_, i) => { const p = A(f0 + (i * gap) / L, side, off); return { ...p, ry: p.ry + turn + (rng.next() - 0.5) * 0.08, ...o }; }); };
  P('remork', [...rank(0.1045, 4, -1, 2.6, 4.6, side(-1), {}), ...rank(0.729, 3, 1, 2.4, 4.8, side(1), {})].map((p, i) => ({ ...p, variant: [0, 1, 2][i % 3] })));
  P('remorkHammock', [{ ...A(0.0885, -1, 3), variant: 0 }]);
  P('motorbike', [...rank(0.118, 9, -1, 1.9, 1.05, 0.5), ...rank(0.9, 8, 1, 1.9, 1.05, 0.5), ...rank(0.745, 8, 1, 1.9, 1.05, -0.5), ...rank(0.857, 7, 1, 2.0, 1.05, 0.5)].map((p, i) => ({ ...p, variant: i % 3 })));
  P('ppCyclo', [{ ...A(0.7265, 1, 2.6), variant: 1 }, { ...A(0.7245, 1, 2.6), variant: 0 }, { x: 25.2, z: 14, ry: 3.1, variant: 1 }]);
  P('moto', [{ ...A(0.127, -1, 1.8), variant: 1 }, { ...A(0.86, 1, 1.4), variant: 0 }]);
  // cars at the kerb of the side streets
  const cars = (f0, n, side, off, gap, turn) => rank(f0, n, side, off, gap, turn); P('ppCar', [...cars(0.647, 4, -1, 4.6, 5.6, side(-1)), ...cars(0.675, 3, 1, 5, 5.8, side(1)), ...cars(0.735, 5, 1, 4.6, 5.8, side(1)), ...cars(0.78, 3, -1, 5, 6, side(-1)), ...cars(0.853, 3, 1, 4.2, 5.8, side(1)), ...cars(0.926, 4, 1, 4, 5.8, side(1)), ...cars(0.53, 2, 1, 5, 6, side(1)), ...cars(0.565, 3, 1, 4, 5.8, side(1)), ...cars(0.27, 2, 1, 8, 6, side(1))].map((p, i) => ({ ...p, variant: (i * 5 + (i >> 2)) % 6 })));
  // people who stop to watch the race: on the lawn by the start, at the roundabouts, at the ramp, along the boulevard
  const watch = (f0, f1, side, off, n, rows = 1) => { const l = []; for (let i = 0; i < n; i++) { if (rng.next() < 0.18) continue; const p = A(f0 + ((f1 - f0) * (i + rng.next() * 0.7)) / n, side, off + (i % rows) * 0.9 + rng.next() * 0.3); l.push({ ...p, act: [0, 1, 1, 2, 2, 3, 4, 5][Math.floor(rng.next() * 8)] }); } return l; };
  K.crowd([...watch(0.972, 0.996, -1, 0.9, 20, 2), ...watch(0.004, 0.02, -1, 0.9, 12), ...watch(0.976, 0.998, 1, 1.2, 10), ...watch(0.082, 0.1, -1, 0.9, 12), ...watch(0.505, 0.522, 1, 1.0, 14), ...watch(0.532, 0.546, 1, 1.0, 12, 2), ...watch(0.29, 0.325, 1, 1.2, 20), ...watch(0.67, 0.7, 1, 1.0, 14), ...watch(0.735, 0.75, 1, 1.0, 14, 2), ...watch(0.755, 0.8, -1, 1.0, 16), ...watch(0.86, 0.872, 1, 1.0, 9), ...watch(0.9, 0.914, 1, 1.0, 9), ...watch(0.925, 0.955, 1, 1.0, 18), ...watch(0.92, 0.945, -1, 1.0, 12)], { palette: 'khmer', far: 150 });
  for (const [f0, f1, sd, off] of [[0.668, 0.812, 1, 2.0], [0.812, 0.675, -1, 2.2], [0.57, 0.64, 1, 1.8], [0.86, 0.95, 1, 1.8]]) { const lo = Math.min(f0, f1), hi = Math.max(f0, f1), path = khmer.roadside(ctx, { from: lo, to: hi, side: sd, off }); khmer.drive(ctx, 'walker', f0 < f1 ? path : path.reverse(), { n: Math.round((hi - lo) * 60), speed: 1.05, closed: false }); }
  P('foodCart', [A(0.683, 1, 2.2, { variant: 2 }), A(0.71, -1, 2.4, { variant: 1 }), A(0.79, 1, 2.4, { variant: 0 }), A(0.935, 1, 2.2, { variant: 1 }), A(0.976, -1, 3.4, { variant: 2 }), A(0.62, 1, 2.4, { variant: 0 })]);
  P('stall', [A(0.6, 1, 3, { variant: 9 }), A(0.66, 1, 3, { variant: 1 }), A(0.765, 1, 3, { variant: 2 }), A(0.948, 1, 3, { variant: 1 }), A(0.05, -1, 3.4, { variant: 6 })]); P('umbrella', [A(0.6235, 1, 2.6, { variant: 3 }), A(0.7915, 1, 2.6, { variant: 4 }), A(0.9375, 1, 2.4, { variant: 0 })]);
  P('stools', [A(0.6245, 1, 3.6, { variant: 0 }), A(0.686, 1, 3.2, { variant: 1 }), A(0.7935, 1, 3.4, { variant: 2 }), A(0.602, 1, 4.6, { variant: 0 })]); P('goods', [A(0.8655, 1, 3.4, { variant: 0 }), A(0.9025, 1, 3.4, { variant: 1 })]); P('dog', [{ x: 26, z: 6, ry: 1, variant: 0 }, { ...A(0.725, 1, 3.4), variant: 2 }, { x: 68, y, z: 90, ry: 2, variant: 1 }]);
  P('kite', [[24, 20, -70, 0], [58, 25, 150, 1], [40, 19, 138, 2], [4, 27, 128, 3], [20, 23, -58, 2]].map(([x, h, z, variant]) => ({ x, y: h, z, variant, ry: 0.5 })));
  // ---- traffic. Everybody in one ring goes at the same pace, so nobody ever drives through anybody else
  const convoy = (path, speed, list) => { let L = 0; path.forEach((p, i) => { const q = path[(i + 1) % path.length]; L += Math.hypot(p[0] - q[0], p[1] - q[1]); }); list.forEach(([name, variant], i) => khmer.drive(ctx, name, path, { n: 1, speed, variant, offset: ((i + rng.next() * 0.45) / list.length) * L, lift: 0.02 })); };
  { const { x, z0, z1 } = PALACE_ROAD, ring = []; for (let z = z1 - 4; z > z0 + 4; z -= 9) ring.push([x + 1.8, z]); ring.push([x, z0 + 2.4]); for (let z = z0 + 5; z < z1 - 4; z += 9) ring.push([x - 1.8, z]); ring.push([x, z1 - 2]); // past the palace, right-hand traffic
    convoy(ring, 5.4, [['motoDrive', 0], ['rickshawDrive', 1], ['motoDrive', 2], ['cycloDrive', 0], ['motoDrive', 1], ['remorkDrive', 0], ['motoDrive', 7], ['rickshawDrive', 2], ['motoDrive', 0], ['motoDrive', 3], ['rickshawDrive', 0], ['pupilsDrive', 3], ['remorkDrive', 1], ['motoDrive', 1]]); }
  const loop = (f0, f1, side, o0, o1) => { const a = khmer.roadside(ctx, { from: f0, to: f1, side, off: o0 }), b = khmer.roadside(ctx, { from: f0, to: f1, side, off: o1 }).reverse(), l = [...a, ...b]; return side > 0 ? l : l.reverse(); };
  convoy(loop(0.694, 0.772, -1, 4.8, 8.0), 6.4, [['motoDrive', 0], ['rickshawDrive', 1], ['motoDrive', 2], ['motoDrive', 1], ['remorkDrive', 1], ['motoDrive', 7], ['rickshawDrive', 2]]);
  convoy(loop(0.585, 0.638, 1, 5.2, 8.2), 6, [['motoDrive', 1], ['rickshawDrive', 0], ['motoDrive', 0], ['motoDrive', 3]]);
  khmer.drive(ctx, 'motoDrive', khmer.roadside(ctx, { from: 0.26, to: 0.366, side: 1, off: 6 }), { n: 3, speed: 6, closed: false, variant: 1 }); khmer.drive(ctx, 'rickshawDrive', khmer.roadside(ctx, { from: 0.26, to: 0.366, side: 1, off: 6 }), { n: 2, speed: 6, closed: false, offset: 24, variant: 4 });
  // ---- selling
  P('stall', [A(0.111, -1, 3.2, { variant: 9 }), A(0.114, -1, 3.2, { variant: 0 }), A(0.27, 1, 3.6, { variant: 2 }), A(0.284, 1, 3.6, { variant: 1 }), A(0.33, 1, 3.6, { variant: 7 }), A(0.345, 1, 3.6, { variant: 2 }), A(0.742, 1, 2.8, { variant: 2 }), A(0.7485, 1, 2.8, { variant: 6 }), A(0.517, -1, 5.5, { variant: 6 }), A(0.545, -1, 3.2, { variant: 6 })]);
  P('umbrella', [A(0.2775, 1, 3.4, { variant: 0 }), A(0.3375, 1, 3.6, { variant: 1 }), A(0.7515, 1, 2.6, { variant: 2 })]); P('chairs', [A(0.121, -1, 2.6, { variant: 0 }), A(0.291, 1, 4.5, { variant: 1 }), A(0.867, 1, 2.6, { variant: 0 })]);
  P('foodCart', [A(0.894, 1, 2.4, { variant: 1 }), A(0.306, 1, 3.4, { variant: 0 })]);
  // ---- shops of the rows: boards over the awnings, spirit houses, house flags
  const shop = (f, off, km, color, w = 3.4) => khmer.sign(ctx, { km, style: 'shop', color, w, h: 0.95, ...A(f, -1, off), y: CITY, y0: 3.62 }); void shop;
}
const side = (s) => s * -E; // parked along the road, facing the way of the traffic

/** the boards on the fronts of the house rows: x along the front, in the row's own frame */
export function shopBoards(K, row, list) { const c = Math.cos(row.ry), s = Math.sin(row.ry); for (const [x, km, color, w = 3.3] of list) khmer.sign(K.ctx, { km, color, style: 'shop', w, h: 0.95, posts: 0, y0: 3.62, x: row.x + x * c + 0.2 * s, z: row.z - x * s + 0.2 * c, y: CITY, ry: row.ry }); }

export function signs(K) {
  const { ctx } = K, A = (f, sd, off, o) => at(K, f, sd, off, o), g = (o) => khmer.sign(ctx, o), face = (f, sd, off, o) => { const p = A(f, sd, off), t = ctx.track, T = t.T[Math.round(f * t.N) % t.N]; return { ...p, ry: Math.atan2(-T.x, -T.z) + sd * 0.12, ...o }; }; // turned to the driver
  shopBoards(K, { x: 44.5, z: -131, ry: 1.12 }, [[-8.4, 'coffee', 'twotone'], [-4.2, 'pharmacy', 'whiteblue'], [0, 'restaurant', 'red'], [4.3, 'gold', 'yellow'], [8.6, 'barber', 'blue']]);
  shopBoards(K, { x: 60, z: -152.6, ry: 0.72 }, [[-12.2, 'noodles', 'yellow'], [-8, 'guesthouse', 'blue'], [-3.6, 'ice', 'whiteblue'], [6, 'cafe', 'green', 5]]);
  for (const f of [0.862, 0.905]) shopBoards(K, A(f, 1, 5), f < 0.9 ? [[-8.4, 'gold', 'yellow'], [-4.2, 'barber', 'blue'], [0, 'chicken', 'red'], [4.3, 'coffee', 'twotone'], [8.6, 'ice', 'whiteblue']] : [[-12.2, 'restaurant', 'red'], [-8, 'pharmacy', 'whiteblue'], [-3.6, 'noodles', 'yellow'], [6, 'cafe', 'green', 5]]); // the same painters work all over town (and each different board costs memory)
  khmer.gantry(ctx, { p: 0.1235, boards: [{ km: 'friendship', arrow: 'up', color: 'blue', w: 6.6 }] });
  g(face(0.952, -1, 1.4, { km: 'palace', style: 'brown' })); g(face(0.066, -1, 1.2, { km: 'museum', style: 'brown' })); g(face(0.03, 1, 1.0, { km: 'sisowath', style: 'plate' })); g(face(0.504, 1, 1.6, { km: 'watphnom', style: 'brown' })); g(face(0.648, 1, 1.2, { km: 'daunpenhAve', style: 'plate' }));
  g(face(0.668, 1, 2.2, { style: 'fork', color: 'green', ppm: 120, rows: [{ km: 'norodom', dir: 'up' }, { km: 'bank', dir: 'up' }, { km: 'independence', dir: 'up' }] })); g(face(0.364, 1, 2, { km: 'capital', style: 'road', color: 'blue', arrow: 'up' })); g(face(0.262, 1, 2, { km: 'chroy', style: 'road', color: 'blue' }));
  g(face(0.84, 1, 1.2, { km: 'sihanouk', style: 'plate' })); g(face(0.975, -1, 1.4, { km: 'helmet', style: 'helmet', w: 4.2, h: 2.5, ppm: 110 })); g(face(0.815, -1, 1.2, { km: 'slow', style: 'disc' }));
  khmer.put(ctx, 'spiritHouse', [A(0.1165, -1, 4.6, { variant: 0 }), A(0.29, 1, 9, { variant: 4 }), A(0.87, 1, 4.2, { variant: 2 }), A(0.697, 1, 6, { variant: 1 })]);
}
