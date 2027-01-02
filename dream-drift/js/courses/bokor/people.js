// courses/bokor/people.js — who is up here on a nice day out: families on mats, young people with phones, their cars, and the
// animals of the park. Built with the shared Cambodian kit (js/courses/khmer), so all of it is drawn in its one call.
import { part, figure, outfit, sitting, standing } from '../khmer/index.js';
import { hipRoof } from '../khmer/farm.js';

const TAU = Math.PI * 2;
// people put on something warm up here: jackets, jeans, black and white shirts
const WARM = [
  { shirt: '#20242c', pants: '#3f5678', sleeves: 'long', hair: '#1a1514' }, { shirt: '#f4f3ee', pants: '#2c3d5c', sleeves: 'short', long: true }, { shirt: '#b8bcc0', pants: '#23262e', sleeves: 'long', hat: 'cap', hatColor: '#23262e' },
  { shirt: '#c4473c', pants: '#2f4668', sleeves: 'long', long: true }, { shirt: '#5a6b4a', pants: '#4a4640', sleeves: 'long' }, { shirt: '#f0c9cf', pants: '#33507a', sleeves: 'long', long: true }, { shirt: '#24507e', pants: '#3a3d44', sleeves: 'long' },
];
const young = (i, o) => ({ skin: ['#c98e62', '#d6a076', '#b57a50'][i % 3], ...WARM[i % WARM.length], ...o });
const granny = (i, o) => ({ skin: '#b57a50', hair: '#8d8a88', bun: true, shirt: ['#f6f3ea', '#dfe8f2', '#f3e2d6'][i % 3], pants: ['#6d2f45', '#2f4a68', '#4a3a6a'][i % 3], wrap: 'skirt', sleeves: 'long', krama: 0, ...o });
const phone = (b, at, rot = [0, 0, 0]) => { b.box(0.075, 0.15, 0.012, { at, rot, c: '#15171c', gloss: 0.7, bevel: 0 }); };

// ---- cars: older saloons, pickups and a van, half on the gravel ------------------------------------------------------
const CARS = [['pickup', '#eceeee'], ['saloon', '#f1f1ee'], ['saloon', '#b4b9bd'], ['van', '#8f979c'], ['pickup', '#2f3a44']];
function car(b, kind, c, q) {
  const seg = q ? 8 : 16, L = { saloon: 2.25, pickup: 2.6, van: 2.2 }[kind], lift = kind === 'pickup' ? 0.14 : 0, W = kind === 'saloon' ? 0.86 : 0.9, glass = '#1d2830', wy = 0.33 + lift * 0.4, R = 0.33 + lift * 0.45, G = { gloss: 0.72, seg };
  const loft = (rows, col, o = {}) => b.loft(rows.map(([z, y, w, h, n = 4.5]) => ({ z, y: y + lift, w, h, n })), { c: col, ...G, round: 0.35, ...o });
  if (kind === 'van') {
    loft([[-L, 1.0, W * 0.96, 0.62, 6], [-L + 0.25, 1.06, W, 0.76, 6], [0.9, 1.06, W, 0.76, 6], [1.55, 0.86, W * 0.98, 0.55, 5], [L, 0.62, W * 0.9, 0.3, 4]], c);
    loft([[-L - 0.02, 1.36, W * 0.8, 0.2], [-L + 0.1, 1.38, W * 0.8, 0.21]], glass, { gloss: 0.9 }); for (const s of [-1, 1]) b.box(0.03, 0.46, 2.55, { at: [s * (W - 0.005), 1.38, -0.62], c: glass, gloss: 0.9 });
    b.mesh([[-0.74, 1.12, 1.62], [0.74, 1.12, 1.62], [0.62, 1.64, 1.02], [-0.62, 1.64, 1.02]], [0, 1, 2, 0, 2, 3], { c: glass, gloss: 0.9 });
  } else {
    const hood = kind === 'saloon' ? 0.74 : 0.82;
    loft([[-L, 0.62, W * 0.9, 0.24], [-L + 0.2, 0.64, W, 0.3], [-0.9, 0.62, W, 0.32], [0.7, 0.62, W, 0.31], [1.3, 0.6, W, hood - 0.6 + 0.12], [L - 0.2, 0.57, W * 0.97, 0.24], [L, 0.52, W * 0.86, 0.16]], c);
    const [z0, z1, z2, z3] = kind === 'saloon' ? [-1.75, -1.0, 0.25, 1.05] : [-0.55, -0.4, 0.62, 1.3], top = kind === 'saloon' ? 1.38 : 1.56, wt = W * 0.76, wb = W * 0.94, y0 = 0.88;
    const P = (s, z, y, w) => [s * w, y + lift, z]; // the glass house, its roof, its pillars
    b.mesh([P(-1, z0, y0, wb), P(1, z0, y0, wb), P(1, z3, y0, wb), P(-1, z3, y0, wb), P(-1, z1, top, wt), P(1, z1, top, wt), P(1, z2, top, wt), P(-1, z2, top, wt)], [0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0], { c: glass, gloss: 0.92 });
    b.box(wt * 2 + 0.05, 0.075, z2 - z1 + 0.16, { at: [0, top + lift + 0.01, (z1 + z2) / 2], c, gloss: 0.72, bevel: q ? 0 : 0.03 });
    for (const s of [-1, 1]) { for (const [a, e] of [[z0, z1], [z3, z2]]) b.bar(P(s, a, y0, wb), P(s, e, top, wt), 0.04, { c, gloss: 0.7 }); const m = kind === 'saloon' ? -0.42 : 0.1; if (kind === 'saloon' || !q) b.bar(P(s, m, y0, wb + 0.008), P(s, m, top, wt + 0.01), 0.036, { c, gloss: 0.7 }); }
    if (kind === 'pickup') { b.box(W * 1.72, 0.05, 1.86, { at: [0, 0.955 + lift, -1.57], c: '#2a2c30', bevel: 0 }); for (const s of [-1, 1]) b.box(0.07, 0.24, 1.98, { at: [s * (W - 0.05), 1.02 + lift, -1.57], c, gloss: 0.7 }); b.box(W * 1.9, 0.24, 0.07, { at: [0, 1.02 + lift, -L + 0.05], c, gloss: 0.7 }); b.box(W * 1.9, 0.24, 0.07, { at: [0, 1.02 + lift, -0.6], c, gloss: 0.7 }); }
  }
  for (const s of [-1, 1]) { // lamps, wheels, mirrors
    b.ball([0.17, 0.09, 0.1], { at: [s * W * 0.68, 0.66 + lift, L - 0.08], c: '#f2f6f8', gloss: 0.95, seg: q ? 6 : 10 }); b.box(0.1, kind === 'van' ? 0.4 : 0.16, 0.06, { at: [s * W * 0.84, 0.78 + lift, -L - 0.01], c: '#a81f1f', gloss: 0.8 });
    if (!q) b.ball([0.09, 0.07, 0.06], { at: [s * (W + 0.1), 1.0 + lift, kind === 'van' ? 1.3 : 0.86], c, gloss: 0.7, seg: 8 });
    for (const z of [L * 0.62, -L * 0.6]) { b.cyl(R, R, 0.22, { at: [s * (W - 0.2) + 0.11, wy, z], rot: [0, 0, Math.PI / 2], c: '#1b1c1f', seg: q ? 9 : 16 }); b.cyl(R * 0.62, R * 0.55, 0.012, { at: [s * (W + (s > 0 ? -0.085 : -0.09)) + (s > 0 ? 0.012 : 0), wy, z], rot: [0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2], c: '#c0c4c8', gloss: 0.7, metal: 0.6, seg: q ? 7 : 12 }); }
  }
  b.box(W * 1.5, 0.1, 0.05, { at: [0, 0.42 + lift, L - 0.02], c: '#24272b' }); b.box(0.44, 0.13, 0.02, { at: [0, 0.5 + lift, L + 0.02], c: '#f2f3f5', bevel: 0 }); b.box(0.44, 0.13, 0.02, { at: [0, 0.6 + lift, -L - 0.03], c: '#f2f3f5', bevel: 0 });
}
part('bkCar', { variants: CARS.length, blob: [2.1, 4.9], to: [46, 210], cell: 0.09, build: (b, v, q) => car(b, ...CARS[v], q) });

// ---- people --------------------------------------------------------------------------------------------------------------
/** 0 takes a picture · 1 two and one phone · 2 grandmother, mother and child · 3 looks out over the sea · 4 arms wide in the wind · 5 waves · 6 two friends talking */
part('bkGuest', { variants: 7, blob: [1.1, 0.8], to: [34, 150], cell: 0.05, build: (b, v, q) => {
  if (v === 0) { standing(b, { ...young(0), q, hands: { l: [0.09, 1.38, 0.36], r: [-0.09, 1.38, 0.36] }, elbows: { l: [1, -0.6, 0], r: [-1, -0.6, 0] } }); phone(b, [0, 1.43, 0.38], [0, 0, Math.PI / 2]); }
  else if (v === 1) {
    b.at([-0.21, 0, 0], [0, 0.22, 0], 1, () => { standing(b, { ...young(1), q, hands: { l: [0.24, 0.76, 0.06], r: [-0.3, 1.52, 0.48] }, look: [-0.15, -0.1] }); phone(b, [-0.3, 1.6, 0.5], [-0.15, 0.3, 0]); });
    b.at([0.23, 0, -0.06], [0, -0.2, 0], 1, () => standing(b, { ...young(2), q, hands: { l: [0.26, 1.34, 0.26], r: [-0.25, 0.8, 0.02] }, elbows: { l: [1, -0.6, 0] }, look: [0.1, -0.1] }));
  } else if (v === 2) {
    b.at([-0.42, 0, 0], [0, 0.25, 0], 1, () => standing(b, { ...granny(0), q, s: 0.95 })); b.at([0.4, 0, -0.05], [0, -0.2, 0], 1, () => standing(b, { ...young(5), q, hands: { l: [0.24, 0.76, 0.05], r: [-0.3, 0.7, 0.05] } }));
    b.at([0.0, 0, 0.12], [0, 0, 0], 1, () => standing(b, { ...outfit('pupil', 0), shirt: '#f2b82e', q, s: 0.62, hands: { l: [0.2, 0.72, 0.04], r: [-0.18, 0.72, 0.04] } }));
  } else if (v === 3) standing(b, { ...young(4), q, hands: { l: [0.2, 0.9, 0.0], r: [-0.2, 0.9, 0.0] }, elbows: { l: [1, 0, -0.5], r: [-1, 0, -0.5] } });
  else if (v === 4) standing(b, { ...young(3), q, hands: { l: [0.72, 1.36, 0.02], r: [-0.72, 1.36, 0.02] } });
  else if (v === 5) standing(b, { ...young(6), q, hands: { l: [0.24, 0.76, 0.06], r: [-0.4, 1.46, 0.1] }, elbows: { r: [-1, -0.4, 0] } });
  else { b.at([-0.36, 0, 0], [0, 1.2, 0], 1, () => standing(b, { ...young(1), shirt: '#24507e', q, hands: { l: [0.18, 1.0, 0.26], r: [-0.24, 0.76, 0.04] } })); b.at([0.36, 0, 0.05], [0, -1.3, 0], 1, () => standing(b, { ...young(2), q })); }
} });
/** at the altar: hands together, a stick of incense; calm, only behind the plaza wall */
part('bkPray', { variants: 2, blob: [0.8, 0.7], to: [34, 130], cell: 0.05, build: (b, v, q) => {
  const o = v ? granny(1) : young(1, { long: true, pants: '#2c3040' }); figure(b, { hip: [0, 0.3, 0], lean: 0.1, hands: { l: [0.025, 1.0, 0.24], r: [-0.025, 1.0, 0.24] }, elbows: { l: [1, -0.7, 0], r: [-1, -0.7, 0] }, feet: { l: [0.1, 0.05, -0.42], r: [-0.1, 0.05, -0.42] }, knees: { l: [0.1, -1, 1], r: [-0.1, -1, 1] }, ...o, wrap: 'none', look: [0, -0.15], q });
  for (const k of [-1, 0, 1]) b.bar([k * 0.006, 1.0, 0.25], [k * 0.02, 1.3, 0.3], 0.004, { c: '#b5443a' });
} });

/** a family round their lunch on a striped mat, shoes left at the edge: 0 six people, 1 four */
part('bkMat', { variants: 2, blob: [3.3, 2.7], to: [36, 140], cell: 0.055, build: (b, v, q) => {
  const C = ['#bd4733', '#ee9f57', '#3a2a30', '#f0d9b0', '#bd4733', '#2f6a5a'], n = q ? 6 : 15, w = 3.0; for (let i = 0; i < n; i++) b.box(w / n, 0.02, 2.2, { at: [((i + 0.5) / n - 0.5) * w, 0.03, 0], c: C[(i * 7) % 6], bevel: 0, surf: 'cloth' });
  const ring = v ? 4 : 6, who = [(i) => granny(i), (i) => young(i), (i) => ({ ...outfit('man', i), q }), (i) => young(i + 2), (i) => ({ ...outfit('pupil', i), shirt: '#4aa0d8', s: 0.66 }), (i) => ({ ...outfit('woman', i), hat: null })];
  for (let i = 0; i < ring; i++) { const a = (i + 0.5) / ring * TAU, S = i === 4 ? 0.66 : 1, r = 1.02; b.at([Math.sin(a) * r * 1.15, 0.04, Math.cos(a) * r * 0.82], [0, a + Math.PI, 0], 1, () => figure(b, { hip: [0, 0.12 * S, 0], lean: 0.12, hands: { l: [0.17 * S, (i % 2 ? 0.34 : 0.2) * S, 0.34 * S], r: [-0.16 * S, 0.26 * S, 0.36 * S] }, feet: { l: [-0.13 * S, 0.05, 0.3 * S], r: [0.13 * S, 0.05, 0.34 * S] }, knees: { l: [1, 0.35, 0.7], r: [-1, 0.35, 0.7] }, ...who[(i + v * 2) % 6](i + v), q })); }
  b.lathe([[0.02, 0], [0.17, 0.02], [0.2, 0.12], [0.19, 0.2], [0.21, 0.21]], { at: [0, 0.04, 0], c: '#b9bdc1', metal: 0.6, gloss: 0.6, seg: q ? 8 : 16 }); b.ball([0.17, 0.06, 0.17], { at: [0, 0.22, 0], c: '#fbfaf4', seg: q ? 7 : 12 });
  for (let i = 0; i < (q ? 4 : 9); i++) { const a = i * 2.4, r = 0.32 + (i % 3) * 0.12; b.lathe([[0, 0.012], [0.07, 0.012], [0.1, 0.04]], { at: [Math.sin(a) * r * 1.2, 0.04, Math.cos(a) * r * 0.8], c: '#ffffff', seg: q ? 6 : 10 }); b.ball([0.065, 0.03, 0.065], { at: [Math.sin(a) * r * 1.2, 0.075, Math.cos(a) * r * 0.8], c: ['#7fae48', '#c8702a', '#e8c23a', '#b5382a'][i % 4], seg: 6 }); }
  if (!q) { for (let i = 0; i < 8; i++) b.box(0.08, 0.04, 0.2, { at: [-1.3 + i * 0.16 + (i > 3 ? 1.3 : 0), 0.03, 1.28 + (i % 2) * 0.03], rot: [0, (i % 3) * 0.2, 0], c: ['#2a2c34', '#d8558a', '#2f78b5', '#6b4a30'][i >> 1], bevel: 0 }); for (const [x, z, c] of [[0.62, 0.1, '#e8e8ee'], [-0.5, -0.24, '#7fc8e8']]) b.lathe([[0.04, 0], [0.042, 0.17], [0.016, 0.22], [0.018, 0.25]], { at: [x, 0.04, z], c, gloss: 0.9, seg: 8 }); }
} });
/** an open shelter with a palm-leaf roof and a raised floor, people resting in it: 0 family, 1 empty with a hammock */
part('bkShelter', { variants: 2, blob: [5.2, 4.2], to: [48, 220], cell: 0.09, build: (b, v, q) => {
  const wood = '#7a5c42'; for (const x of [-1.9, 1.9]) for (const z of [-1.35, 1.35]) b.cyl(0.075, 0.065, 2.7, { at: [x, 0, z], c: wood, surf: 'wood', seg: 7 });
  b.box(4.0, 0.08, 2.9, { at: [0, 0.52, 0], c: '#94714f', surf: 'wood', bevel: 0 }); if (!q) for (let i = 0; i < 9; i++) b.box(0.02, 0.012, 2.9, { at: [-1.8 + i * 0.45, 0.565, 0], c: '#5a4230', bevel: 0 }); for (const z of [-1.4, 1.4]) b.box(3.9, 0.12, 0.08, { at: [0, 0.44, z], c: wood, bevel: 0 });
  hipRoof(b, { x: 2.75, z: 2.1, r: 1.1, y: 2.45, rise: 1.35, c: '#a98e62', surf: 'thatch', orn: '#6d5638', q });
  if (v) { b.tube([[-1.85, 1.75, 0.3], [-1.0, 1.12, 0.3], [0, 0.95, 0.3], [1.0, 1.12, 0.3], [1.85, 1.75, 0.3]], [0.02, 0.16, 0.24, 0.16, 0.02], { c: '#c8433a', surf: 'cloth', seg: q ? 6 : 10 }); return; }
  b.box(2.6, 0.016, 1.9, { at: [0, 0.575, 0], c: '#bd4733', surf: 'cloth', bevel: 0 });
  const P = [[-1.1, 0.9, 0], [1.1, 0.9, 0], [0.1, -0.7, 0]]; P.forEach(([x, z], i) => b.at([x, 0.1, z], [0, (i - 1) * 0.35, 0], 1, () => sitting(b, 0.42, { ...(i === 1 ? granny(2) : young(i + 3)), q }))); b.ball(0.14, { at: [0.4, 0.68, 0.2], c: '#5f9a3c', seg: 8 }); b.ball(0.13, { at: [0.12, 0.68, 0.36], c: '#6fa845', seg: 8 });
} });

// ---- animals ------------------------------------------------------------------------------------------------------------------
/** the northern pig-tailed macaque: sturdy, a flat dark cap, a pink face, a short thin tail. 0 sits and eats, 1 stands, 2 mother with her young */
const FUR = '#86745a', FUR2 = '#c2ad8c', CAPC = '#4a3828', FACE = '#cf9c84';
function macaque(b, sit, q, s = 1, eat = false) {
  const n = q ? 6 : 11; b.at([0, 0, 0], [0, 0, 0], s, () => {
    const head = sit ? [0, 0.62, 0.1] : [0, 0.6, 0.38], fur = (x, y, z, nx, ny) => (ny < -0.25 ? FUR2 : FUR);
    if (sit) { b.loft([[0, 0, 0.15, 0.13], [0.16, 0.0, 0.155, 0.135], [0.34, 0.03, 0.125, 0.11], [0.47, 0.05, 0.08, 0.07]].map(([y, z, w, h]) => ({ z: y, y: -z, w, h })), { rot: [-Math.PI / 2, 0, 0], at: [0, 0.03, 0], c: FUR, seg: n }); b.ball([0.1, 0.16, 0.05], { at: [0, 0.24, 0.115], c: FUR2, seg: n });
      for (const k of [-1, 1]) { b.limb([[k * 0.1, 0.09, 0.02], [k * 0.19, 0.27, 0.2], [k * 0.11, 0.03, 0.27]], [0.075, 0.055, 0.03], { c: FUR, seg: 6 }); b.limb(eat || k > 0 ? [[k * 0.13, 0.42, 0.06], [k * 0.19, 0.3, 0.18], [k * 0.03, 0.44, 0.25]] : [[k * 0.13, 0.42, 0.06], [k * 0.2, 0.26, 0.14], [k * 0.15, 0.2, 0.26]], [0.05, 0.036, 0.025], { c: FUR, seg: 6 }); }
      if (eat) b.ball([0.045, 0.035, 0.035], { at: [0.0, 0.47, 0.27], c: '#e8c23a', seg: 6 }); b.limb([[0, 0.06, -0.12], [0.03, 0.03, -0.24], [0.09, 0.03, -0.3]], [0.018, 0.012, 0.006], { c: FUR, seg: 5 });
    } else { b.loft([[-0.28, 0.42, 0.11, 0.12], [-0.12, 0.45, 0.115, 0.13], [0.1, 0.45, 0.12, 0.14], [0.27, 0.48, 0.1, 0.12]].map(([z, y, w, h]) => ({ z, y, w, h })), { c: fur, seg: n }); for (const k of [-1, 1]) { b.limb([[k * 0.08, 0.42, -0.2], [k * 0.1, 0.24, -0.16], [k * 0.09, 0.02, -0.22]], [0.075, 0.045, 0.03], { c: FUR, seg: 6 }); b.limb([[k * 0.08, 0.42, 0.2], [k * 0.095, 0.22, 0.2], [k * 0.08, 0.02, 0.22]], [0.055, 0.04, 0.028], { c: FUR, seg: 6 }); } b.limb([[0, 0.5, -0.28], [0, 0.62, -0.36], [0, 0.6, -0.44]], [0.018, 0.012, 0.006], { c: FUR, seg: 5 }); }
    b.ball([0.115, 0.115, 0.12], { at: head, c: FUR, seg: n }); b.ball([0.1, 0.03, 0.1], { at: [head[0], head[1] + 0.095, head[2] - 0.005], c: CAPC, seg: n }); b.ball([0.072, 0.075, 0.05], { at: [0, head[1] - 0.005, head[2] + 0.09], c: FACE, seg: n }); b.ball([0.045, 0.036, 0.05], { at: [0, head[1] - 0.042, head[2] + 0.13], c: '#bd8a72', seg: 7 });
    for (const k of [-1, 1]) { b.ball([0.022, 0.032, 0.02], { at: [k * 0.115, head[1] + 0.01, head[2]], c: FACE, seg: 6 }); if (!q) b.ball(0.012, { at: [k * 0.032, head[1] + 0.022, head[2] + 0.134], c: '#1c1410', seg: 5 }); }
  });
}
part('bkMonkey', { variants: 3, blob: [0.6, 0.7], to: [28, 110], cell: 0.035, build: (b, v, q) => { if (v === 1) macaque(b, false, q); else macaque(b, true, q, 1, v === 0); if (v === 2) b.at([0.3, 0, 0.14], [0, -0.8, 0], 0.55, () => macaque(b, true, q, 1, true)); } });

/** great hornbill, wings beating slowly: for khmer.drive high over the forest */
part('bkHornbill', { to: [70, 420], cell: 0.05, build: (b, v, q) => {
  const K = '#17181c', W = '#f3efdf', Y = '#e8b430'; b.loft([[-0.55, 0, 0.07, 0.06], [-0.2, 0, 0.13, 0.13], [0.15, 0.01, 0.12, 0.12], [0.3, 0.03, 0.08, 0.08]], { c: K, seg: 9 }); b.loft([[0.28, 0.03, 0.08, 0.08], [0.5, 0.07, 0.055, 0.06], [0.62, 0.08, 0.075, 0.08], [0.72, 0.08, 0.05, 0.06]], { c: W, seg: 8 });
  b.loft([[0.7, 0.07, 0.04, 0.05], [0.88, 0.04, 0.03, 0.04], [1.02, -0.03, 0.01, 0.015]], { c: Y, seg: 7 }); b.loft([[0.6, 0.17, 0.035, 0.03], [0.76, 0.17, 0.035, 0.03], [0.84, 0.13, 0.015, 0.015]], { c: Y, seg: 7 }); b.box(0.13, 0.05, 0.03, { at: [0, 0.1, 0.7], c: '#17181c', bevel: 0 });
  b.mesh([[-0.06, 0, -0.5], [0.06, 0, -0.5], [0.2, 0, -1.02], [-0.2, 0, -1.02], [-0.17, 0, -0.86], [0.17, 0, -0.86], [-0.14, 0, -0.76], [0.14, 0, -0.76]], [0, 6, 1, 1, 6, 7, 4, 3, 5, 5, 3, 2], { c: W, both: true }); b.mesh([[-0.14, 0, -0.76], [0.14, 0, -0.76], [0.17, 0, -0.86], [-0.17, 0, -0.86]], [0, 3, 1, 1, 3, 2], { c: K, both: true });
  for (const s of [-1, 1]) b.turning({ at: [s * 0.08, 0.05, 0], amp: 0.55, rate: 6.5, phase: s > 0 ? 0 : 2, axis: 'z' }, () => {
    const p = [[0.06, 0.05, 0.2], [0.5, 0.08, 0.26], [0.95, 0.06, 0.16], [1.22, 0.02, -0.04], [0.98, 0.02, -0.2], [0.5, 0.03, -0.26], [0.08, 0.03, -0.24]].map(([x, y, z]) => [x * s, y, z]), F = s > 0 ? [0, 1, 6, 1, 5, 6, 1, 2, 5, 2, 4, 5, 2, 3, 4] : [0, 6, 1, 1, 6, 5, 1, 5, 2, 2, 5, 4, 2, 4, 3];
    b.mesh(p, F, { c: K, both: true }); b.mesh([[0.45, 0.058, -0.02], [0.96, 0.052, -0.05], [0.98, 0.03, -0.21], [0.5, 0.04, -0.27]].map(([x, y, z]) => [x * s, y + 0.012, z]), s > 0 ? [0, 1, 3, 1, 2, 3] : [0, 3, 1, 1, 3, 2], { c: W, both: true });
  });
} });

// ---- little plants of the wet hollows, bins -------------------------------------------------------------------------------------
/** 0 pitcher plants (green, speckled red), 1 ground orchids */
part('bkBog', { variants: 2, to: [22, 60], cell: 0.03, build: (b, v, q) => {
  for (let i = 0; i < (q ? 6 : 14); i++) { const a = i * 2.4, r = 0.08 + 0.055 * i ** 0.8, x = Math.sin(a) * r * 1.5, z = Math.cos(a) * r; for (let k = 0; k < 3; k++) { const t = a + k * 2.1; b.mesh([[x, 0, z], [x + Math.sin(t) * 0.09 + 0.02, 0.09, z + Math.cos(t) * 0.09], [x + Math.sin(t) * 0.2, 0.1, z + Math.cos(t) * 0.2], [x + Math.sin(t) * 0.09 - 0.02, 0.09, z + Math.cos(t) * 0.09 - 0.03]], [0, 1, 2, 0, 2, 3], { c: k % 2 ? '#6f8a3a' : '#8a9a48', both: true }); }
    if (v) { b.bar([x, 0, z], [x, 0.3, z], 0.006, { c: '#5a7a34' }); for (let k = 0; k < 4; k++) b.ball([0.026, 0.02, 0.026], { at: [x + (k % 2 - 0.5) * 0.03, 0.2 + k * 0.035, z], c: k % 2 ? '#d86ab0' : '#b0489a', seg: 5 }); }
    else if (i % 2 === 0) b.lathe([[0.004, 0.02], [0.03, 0.05], [0.036, 0.1], [0.026, 0.17], [0.034, 0.19], [0.02, 0.185]], { at: [x, 0, z + 0.05], rot: [0.12, 0, 0.1], c: (X, y) => (y > 0.16 ? '#a8352c' : Math.sin(X * 300 + y * 90) > 0.4 ? '#a4523a' : '#8fa04a'), gloss: 0.5, seg: 7 }); }
} });
part('bkBin', { to: [28, 90], cell: 0, blob: [0.8, 0.8], build: (b) => { b.square([[0.24, 0.08], [0.3, 0.92]], { c: '#2f7d4c', gloss: 0.5 }); b.box(0.66, 0.08, 0.68, { at: [0, 0.96, 0.02], c: '#276a40', gloss: 0.5 }); for (const x of [-0.22, 0.22]) b.cyl(0.09, 0.09, 0.05, { at: [x + 0.025, 0.09, -0.26], rot: [0, 0, Math.PI / 2], c: '#1b1c1f', seg: 9 }); } });
