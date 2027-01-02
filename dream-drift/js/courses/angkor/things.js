// courses/angkor/things.js — what only this park has: long-tailed macaques, bicycles of the morning, the boat on the moat, the
// pottery seller's truck, sweepers. Built with the shared Cambodian kit (js/courses/khmer): front = +z, metres.
import { part, figure, outfit, sitting, standing } from '../khmer.js';
import { wheel } from '../khmer/vehicles.js';

const STEEL = { c: '#b8bcc0', metal: 0.7, gloss: 0.6 };

/** a macaque: grey-brown back, pale belly, pinkish face, small crest, a tail as long as the rest. 0 sits, 1 sits with a little one, 2 on all fours, 3 up on two legs */
part('macaque', { variants: 4, blob: [0.5, 0.6], to: [26, 100], cell: 0.03, build: (b, v, q) => {
  const fur = '#8c7a60', pale = '#c9b99c', face = '#c79a84', dark = '#5b4c3b', seg = q ? 6 : 9, M = { c: fur, surf: 'cloth', gloss: 0.08, seg }, L = { ...M, seg: 5 };
  const head = (at, rot, s = 1) => b.at(at, rot, s, () => { b.ball([0.085, 0.082, 0.088], M); b.ball([0.062, 0.056, 0.04], { ...M, at: [0, -0.012, 0.058], c: face }); b.ball([0.036, 0.03, 0.04], { ...M, at: [0, -0.034, 0.088], c: '#d8b09a' }); b.flame(0.05, 0.05, 0.02, 0, { c: dark, at: [0, 0.072, 0] });
    for (const k of [-1, 1]) { b.ball([0.014, 0.026, 0.02], { at: [k * 0.084, 0, 0.005], c: face, seg: 5 }); b.ball(0.0105, { at: [k * 0.024, 0.006, 0.096], c: '#2a1c12', gloss: 0.9, seg: 5 }); } if (!q) b.box(0.085, 0.012, 0.014, { at: [0, 0.027, 0.086], c: dark, bevel: 0.004 }); });
  const seat = (s, turn, hands) => b.at([0, 0, 0], [0, turn, 0], s, () => {
    b.loft([[0.03, 0, 0.085, 0.10], [0.12, 0, 0.105, 0.105], [0.25, 0.02, 0.085, 0.08], [0.34, 0.04, 0.06, 0.055]].map(([y, z, w, h]) => ({ z: y, y: -z, w, h })), { ...M, rot: [-Math.PI / 2, 0, 0], c: (x, y, z) => (z > 0.045 ? pale : fur) });
    head([0, 0.43, 0.065], [0.05, hands ? -0.3 : 0.35, 0]);
    for (const k of [-1, 1]) { b.limb([[k * 0.075, 0.09, 0.02], [k * 0.12, 0.17, 0.13], [k * 0.085, 0.02, 0.17]], [0.045, 0.032, 0.02], L); b.ball([0.022, 0.014, 0.04], { at: [k * 0.085, 0.014, 0.195], c: dark, seg: 5 }); b.limb(hands ? [[k * 0.075, 0.31, 0.04], [k * 0.10, 0.2, 0.13], [k * 0.02, 0.28, 0.17]] : [[k * 0.075, 0.31, 0.04], [k * 0.11, 0.19, 0.09], [k * 0.10, 0.16, 0.16]], [0.03, 0.023, 0.016], L); }
    if (hands) b.ball([0.03, 0.03, 0.03], { at: [0, 0.29, 0.185], c: '#e8c84a', seg: 6 });
    b.limb([[0, 0.05, -0.09], [0.06, 0.02, -0.24], [0.22, 0.018, -0.38], [0.36, 0.018, -0.33]], [0.022, 0.018, 0.014, 0.008], L);
  });
  if (v === 0) seat(1, 0, true); else if (v === 1) { seat(1.05, 0, false); b.at([0.03, 0.02, 0.2], [0, 0.4, 0], 0.55, () => seat(1, 0, false)); }
  else if (v === 2) {
    b.loft([[-0.2, 0.33, 0.065, 0.07], [-0.08, 0.34, 0.085, 0.09], [0.08, 0.335, 0.08, 0.095], [0.2, 0.36, 0.06, 0.065]], { ...M, c: (x, y) => (y < -0.05 ? pale : fur) }); head([0, 0.42, 0.29], [0.1, 0.5, 0]);
    for (const [x, z, f] of [[0.06, 0.17, 0.06], [-0.06, 0.17, -0.05], [0.06, -0.15, -0.08], [-0.06, -0.15, 0.03]]) b.limb([[x, 0.32, z], [x * 1.3, 0.18, z + f * 0.4], [x, 0.02, z + f]], [0.036, 0.024, 0.018], L);
    b.turning({ at: [0, 0.36, -0.2], amp: 0.2, rate: 2.2, axis: 'y' }, () => b.limb([[0, 0.36, -0.18], [0, 0.46, -0.32], [0.04, 0.6, -0.4], [0.06, 0.66, -0.55]], [0.022, 0.018, 0.014, 0.009], L));
  } else {
    b.loft([[0.28, -0.02, 0.07, 0.07], [0.4, 0, 0.09, 0.09], [0.54, 0.03, 0.075, 0.07], [0.62, 0.045, 0.05, 0.05]].map(([y, z, w, h]) => ({ z: y, y: -z, w, h })), { ...M, rot: [-Math.PI / 2, 0, 0], c: (x, y, z) => (z > 0.045 ? pale : fur) }); head([0, 0.71, 0.07], [-0.15, 0, 0]);
    for (const k of [-1, 1]) { b.limb([[k * 0.06, 0.3, 0], [k * 0.09, 0.17, 0.06], [k * 0.07, 0.02, 0]], [0.045, 0.03, 0.02], L); b.limb([[k * 0.08, 0.57, 0.04], [k * 0.13, 0.46, 0.09], [k * 0.05, 0.47, 0.18]], [0.03, 0.023, 0.016], L); }
    b.limb([[0, 0.28, -0.05], [0, 0.1, -0.2], [0.1, 0.03, -0.4], [0.3, 0.02, -0.45]], [0.022, 0.018, 0.014, 0.008], L);
  }
} });

/** an upright bicycle with a basket. spin: it is being ridden */
const bicycle = (b, q, c, spin) => {
  const F = { c, gloss: 0.6, metal: 0.2 }, R = 0.33;
  for (const z of [0.54, -0.52]) wheel(b, [0, R, z], R, { spin, q, w: 0.02, spokes: 8, speed: 3.6 });
  for (const [a, e, r] of [[[0, 0.33, -0.52], [0, 0.30, -0.06], 0.013], [[0, 0.30, -0.06], [0, 0.78, -0.2], 0.018], [[0, 0.30, -0.06], [0, 0.7, 0.36], 0.02], [[0, 0.5, -0.12], [0, 0.78, 0.35], 0.014], [[0, 0.33, -0.52], [0, 0.66, -0.17], 0.011], [[0, 0.33, 0.54], [0, 0.95, 0.31], 0.017]]) b.bar(a, e, r, F);
  b.box(0.17, 0.06, 0.26, { at: [0, 0.83, -0.22], c: '#2b2523', bevel: 0.025, gloss: 0.3 }); b.limb([[-0.27, 0.98, 0.16], [-0.16, 1.02, 0.29], [0.16, 1.02, 0.29], [0.27, 0.98, 0.16]], 0.012, { ...STEEL, seg: 5 }); for (const k of [-1, 1]) b.bar([k * 0.27, 0.98, 0.17], [k * 0.28, 0.97, 0.06], 0.017, { c: '#2b2523' });
  for (let i = 0; i < 4; i++) { const y = 0.72 + i * 0.075; b.slab(0.32 - (3 - i) * 0.015, 0.012, 0.012, { at: [0, y, 0.62], ...STEEL }); b.slab(0.32 - (3 - i) * 0.015, 0.012, 0.012, { at: [0, y, 0.41], ...STEEL }); for (const k of [-1, 1]) b.slab(0.012, 0.012, 0.21, { at: [k * (0.16 - (3 - i) * 0.0075), y, 0.515], ...STEEL }); }
  b.slab(0.28, 0.012, 0.2, { at: [0, 0.71, 0.515], c: '#8d9296' }); b.box(0.12, 0.025, 0.34, { at: [0, 0.68, -0.52], ...STEEL, bevel: 0.005 }); b.box(0.06, 0.02, 0.42, { at: [0, 0.665, 0.54], c, bevel: 0.008, gloss: 0.5 }); b.bar([0.02, 0.02, -0.2], [0.12, 0.3, -0.1], 0.01, STEEL);
};
/** riding: 0 schoolgirl, 1 schoolboy (white shirt, dark blue), 2 a visitor, 3 a gardener of the park */
part('bicycleRide', { variants: 4, blob: [0.6, 1.6], to: [36, 130], cell: 0.05, build: (b, v, q) => {
  bicycle(b, q, ['#c06a78', '#2c3b52', '#7fb7a8', '#5d6a3c'][v], true);
  const w = [outfit('pupil', 0), outfit('pupil', 1), outfit('visitor', 1), { ...outfit('man', 2), shirt: '#6d7a4c', pants: '#4a5238', sleeves: 'long' }][v], s = v < 2 ? 0.88 : 1;
  figure(b, { q, ...w, s, hip: [0, 0.97, -0.2], lean: 0.18, hands: { l: [0.27, 1.0, 0.12], r: [-0.27, 1.0, 0.12] }, feet: { l: [0.11, 0.42, 0.06], r: [-0.11, 0.2, -0.04] }, knees: { l: [0.2, 0.4, 1], r: [-0.2, 0.4, 1] } });
} });

/** an arrow board of dark red planks on two short posts. 0 points left, 1 right (for who stands in front of it) */
part('bendBoard', { variants: 2, blob: [1.4, 0.4], to: [40, 190], cell: 0.05, build: (b, v, q) => {
  const wood = { c: '#5e2f28', surf: 'wood', gloss: 0.25 }, d = v ? 1 : -1; for (const x of [-0.42, 0.42]) b.box(0.09, 0.62, 0.09, { at: [x, 0.3, -0.05], ...wood, c: '#4a3527', bevel: 0.015 });
  for (const y of [0.66, 0.93]) b.box(1.42, 0.255, 0.05, { at: [0, y, 0], ...wood, bevel: 0.015 });
  for (const x of [-0.36, 0.02]) for (const s of [-1, 1]) b.box(0.42, 0.105, 0.03, { at: [d * (x + 0.17), 0.795 + s * 0.125, 0.035], rot: [0, 0, -d * s * 0.72], c: '#fff0d8', bevel: q ? 0 : 0.01 });
} });

/** a platform for looking out, built round a trunk beside the timber deck: planks, rope rail, a small leaf roof, two visitors. y 0 = its floor */
part('lookout', { variants: 2, to: [46, 200], cell: 0.07, build: (b, v, q) => {
  const wood = { c: '#8a6848', surf: 'wood', gloss: 0.15 }, dark = { ...wood, c: '#5f4631' };
  for (let i = 0; i < (q ? 4 : 9); i++) b.box(3.4, 0.07, q ? 0.8 : 0.36, { at: [0, -0.07, -1.5 + i * (q ? 1 : 0.376)], ...wood, c: ['#8a6848', '#7c5c3f', '#94724f'][i % 3], bevel: q ? 0 : 0.012 });
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) { b.bar([x, -9, z], [x, z < 0 ? 2.6 : 2.25, z], 0.085, dark); b.bar([x, -1.5, z], [x * 0.35, -0.12, z], 0.055, dark); }
  for (const y of [0.55, 0.98]) { for (const x of [-1.6, 1.6]) b.bar([x, y, -1.6], [x, y, 1.6], 0.035, wood); b.bar([-1.6, y, 1.6], [1.6, y, 1.6], 0.035, wood); }
  for (const s of [-1, 1]) b.box(4.4, 0.13, 2.35, { at: [0, 2.83, s * 1.0], rot: [s * 0.42, 0, 0], c: '#a08a58', surf: 'thatch', bevel: 0.05 }); b.bar([-2.2, 3.32, 0], [2.2, 3.32, 0], 0.09, { c: '#83704a', surf: 'thatch' });
  b.at([-0.7, 0, 0.95], [0, 0.25, 0], 1, () => standing(b, { q, ...outfit('visitor', v), hands: v ? { l: [0.42, 1.75, 0.2], r: [-0.2, 1.05, 0.3] } : { l: [0.12, 1.42, 0.34], r: [-0.12, 1.42, 0.34] } })); b.at([0.65, 0, 0.9], [0, -0.3, 0], 0.98, () => standing(b, { q, ...outfit('woman', v + 1), hands: { l: [0.2, 1.05, 0.34], r: [-0.4, 1.7, 0.2] } }));
} });

/** the yellow gas balloon west of the temple, high on its cable. y 0 = the ground */
part('gasBalloon', { variants: 1, to: [260, 1600], cell: 0.4, build: (b, v, q) => {
  const Y = 58, n = q ? 14 : 24, R = 8.2; b.lathe([[0, -8.2], [2.4, -7.85], [4.9, -6.6], [6.9, -4.4], [8.0, -1.8], [R, 0.4], [7.8, 2.9], [6.5, 5.2], [4.3, 7.0], [1.9, 7.95], [0, 8.2]], { at: [0, Y + 10, 0], seg: n, c: '#f2c21c', gloss: 0.35, surf: 'cloth' });
  b.at([0, Y + 9.8, 0], [Math.PI / 2, 0, 0], 1, () => b.ring(R + 0.03, 0.12, { c: '#d9a412', rows: n }));
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); b.bar([c * 5.4, Y + 3.9, s * 5.4], [c * 2.0, Y - 1.6, s * 2.0], 0.05, { c: '#e8e2d0' }); }
  b.at([0, Y - 2.2, 0], [Math.PI / 2, 0, 0], 1, () => { b.ring(2.0, 0.3, { c: '#4a5a66', rows: 12 }); }); b.cyl(1.9, 1.9, 0.14, { at: [0, Y - 2.9, 0], c: '#3f4c56', seg: 12 }); b.bar([0, 0, 0], [0, Y - 2.8, 0], 0.045, { c: '#3a3f44' });
} });

/** the long wooden boat. 0 a cleaner of the moat with a net, 1 a man at the pole with two guests. Water at y 0 */
part('longboat', { variants: 2, to: [60, 260], cell: 0.09, build: (b, v, q) => {
  const wood = { c: '#7a5236', surf: 'wood', gloss: 0.2 }, n = 9, p = [], idx = [], L = 6.4;
  for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, w = 0.62 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6)) + 0.05, y = 0.34 + 0.34 * Math.abs(t) ** 3, z = t * L / 2; p.push([-w, y, z], [-w * 0.72, -0.12, z * 0.93], [w * 0.72, -0.12, z * 0.93], [w, y, z], [w - 0.06, y, z * 0.985], [w * 0.66, 0.06, z * 0.9], [-w * 0.66, 0.06, z * 0.9], [-w + 0.06, y, z * 0.985]); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = i * 8 + j, e = i * 8 + (j + 1) % 8; idx.push(a, a + 8, e, e, a + 8, e + 8); } b.mesh(p, idx, { ...wood, both: true });
  for (const z of [-1.7, 0.1, 1.7]) b.box(1.02, 0.04, 0.24, { at: [0, 0.3, z], ...wood, c: '#94694a' });
  if (v === 0) { sitting(b, 0.3, { q, ...outfit('man', 1), hat: 'straw' }); b.at([0, 0.06, -2.1], [0, 0.5, 0], 1, () => standing(b, { q, ...outfit('driver', 2), hat: 'straw', hands: { l: [0.2, 0.95, 0.35], r: [-0.1, 1.15, 0.3] } })); b.bar([0.75, 1.55, -2.2], [-1.2, -0.3, -0.5], 0.018, { c: '#c9b072' }); b.ring(0.3, 0.015, { at: [-1.35, -0.02, -0.4], rot: [Math.PI / 2, 0, 0], c: '#2f6a5a' }); b.ball([0.4, 0.18, 0.55], { at: [0, 0.22, 1.1], c: '#5d7a3a', surf: 'cloth' }); }
  else { b.at([0, 0.06, -2.4], [0, 0, 0], 1, () => standing(b, { q, ...outfit('driver', 1), hat: 'straw', hands: { l: [0.3, 1.2, 0.2], r: [0.28, 0.85, 0.25] } })); b.bar([0.42, 2.9, -2.1], [0.75, -0.6, -2.5], 0.02, { c: '#c9b072' }); for (const [z, i] of [[0.1, 2], [1.5, 0]]) b.at([0, 0, z], [0, 0, 0], 1, () => sitting(b, 0.3, { q, ...outfit('visitor', i) })); }
} });

/** a sweeper of the park: long sleeves, wide hat, a long broom that goes to and fro; 1 rests on it */
part('sweeper', { variants: 2, blob: [0.7, 0.9], to: [34, 120], cell: 0.05, build: (b, v, q) => {
  const w = { ...outfit('woman', v), shirt: '#5f7a4a', pants: '#3d4a35', sleeves: 'long', hat: 'straw' }, broom = (a, e) => { b.bar(a, e, 0.014, { c: '#c9b072' }); const d = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], l = Math.hypot(...d); for (let i = -2; i <= 2; i++) b.bar(e, [e[0] + (d[0] / l) * 0.42 + i * 0.06, Math.max(0.02, e[1] + (d[1] / l) * 0.42), e[2] + (d[2] / l) * 0.42], 0.012 + q * 0.02, { c: '#a07a4a', seg: 4 }); };
  if (v) { standing(b, { q, ...w, hands: { l: [0.24, 0.95, 0.26], r: [0.2, 1.08, 0.28] } }); broom([0.22, 1.4, 0.26], [0.26, 0.36, 0.36]); }
  else { standing(b, { q, ...w, lean: 0.22, hands: { l: [0.12, 0.78, 0.42], r: [-0.12, 0.98, 0.32] } }); b.turning({ at: [0, 1.1, 0.3], amp: 0.3, rate: 3.2, axis: 'z' }, () => broom([-0.25, 1.25, 0.2], [0.35, 0.32, 0.75])); }
} });

/** the travelling pottery seller's old pickup, buried in clay pots, woven trays and brooms, a red plastic chair on the back (length 5 m) */
part('potTruck', { variants: 1, blob: [2.2, 5.2], to: [44, 190], cell: 0.09, build: (b, v, q) => {
  const body = { c: '#7f97a6', gloss: 0.45, metal: 0.15 }, clay = '#a8603a', seg = q ? 7 : 11, R = 0.33;
  for (const x of [-0.72, 0.72]) for (const z of [1.45, -1.35]) wheel(b, [x, R, z], R, { q, w: 0.075, disc: { c: '#c9cdd0', metal: 0.5, gloss: 0.5 } });
  b.box(1.62, 0.5, 1.15, { at: [0, 0.8, 1.75], ...body, bevel: 0.12 }); b.box(1.62, 0.62, 1.35, { at: [0, 0.78, 0.62], ...body, bevel: 0.08 }); b.square([[0.8, 1.05], [0.68, 1.62], [0.62, 1.68]], { ...body, at: [0, 0, 0.62], deep: 0.84 }); b.box(1.26, 0.4, 0.02, { at: [0, 1.32, 1.19], rot: [-0.32, 0, 0], c: '#2c3a42', gloss: 0.9, bevel: 0.01 });
  for (const k of [-1, 1]) { b.box(0.02, 0.36, 0.78, { at: [k * 0.735, 1.32, 0.62], rot: [0, 0, k * 0.2], c: '#2c3a42', gloss: 0.9, bevel: 0.01 }); b.ball([0.11, 0.09, 0.03], { at: [k * 0.58, 0.86, 2.33], c: '#f0e8d0', gloss: 0.9, seg: 8 }); }
  b.box(1.3, 0.16, 0.04, { at: [0, 0.82, 2.33], c: '#3a3f42', bevel: 0.01 }); b.box(1.68, 0.12, 0.1, { at: [0, 0.55, 2.36], c: '#d8dadb', metal: 0.5, gloss: 0.5 }); b.box(1.6, 0.08, 2.5, { at: [0, 0.68, -1.35], c: '#6a7d88' }); for (const k of [-1, 1]) b.box(0.05, 0.4, 2.5, { at: [k * 0.8, 0.88, -1.35], ...body }); b.box(1.6, 0.4, 0.05, { at: [0, 0.88, -2.6], ...body });
  const pot = (x, y, z, s, c = clay) => b.lathe([[0.02, 0], [0.12, 0.01], [0.24, 0.14], [0.26, 0.24], [0.2, 0.36], [0.13, 0.41], [0.17, 0.46], [0.13, 0.45]], { at: [x, y, z], scale: s, seg, c, gloss: 0.12 }), tray = (x, y, z, r, rx, rz) => b.at([x, y, z], [rx, 0, rz], 1, () => { b.cyl(r, r, 0.03, { seg: seg + 3, c: '#d9bd84', surf: 'thatch' }); b.at([0, 0.015, 0], [Math.PI / 2, 0, 0], 1, () => b.ring(r, 0.022, { c: '#b18f55', rows: seg + 5 })); });
  let k = 0; for (let l = 0; l < 4; l++) for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - (l > 2); j++) { k++; pot((i - 1) * 0.52 + (l % 2) * 0.08, 0.74 + l * 0.42, -0.42 - j * 0.6 + (l % 2) * 0.12, 1 + ((k * 7) % 5) * 0.035, ['#a8603a', '#b56f45', '#8f4f32', '#c07a4e'][k % 4]); }
  b.box(1.7, 0.1, 2.3, { at: [0, 2.46, -1.35], c: '#3f8a86', surf: 'cloth', bevel: 0.05 }); for (const s of [-1, 1]) b.box(0.05, 0.42, 2.2, { at: [s * 0.86, 2.26, -1.35], rot: [0, 0, s * 0.16], c: '#3f8a86', surf: 'cloth' });
  for (const [x, y, z, r, rx, rz] of [[0.95, 1.5, -0.7, 0.36, 0, -1.4], [0.98, 1.7, -1.5, 0.42, 0, -1.45], [0.95, 1.35, -2.1, 0.33, 0, -1.4], [-0.95, 1.55, -0.9, 0.4, 0, 1.4], [-0.97, 1.4, -1.8, 0.36, 0, 1.42], [0.1, 2.62, -1, 0.5, 0.1, 0.05], [-0.1, 2.7, -1.5, 0.4, 0, 0.1]]) tray(x, y, z, r, rx, rz);
  for (let i = 0; i < 6; i++) b.bar([-0.6 + i * 0.13, 2.5, -2.0], [-0.72 + i * 0.16, 3.25 + (i % 3) * 0.12, -2.5], 0.03, { c: '#b8934f' });
  b.at([0.35, 1.05, -2.95], [0.1, Math.PI, 0], 0.9, () => { b.box(0.42, 0.04, 0.4, { at: [0, 0.4, 0], c: '#c8281e', gloss: 0.5 }); b.box(0.42, 0.42, 0.035, { at: [0, 0.64, -0.2], rot: [-0.15, 0, 0], c: '#c8281e', gloss: 0.5 }); for (const x of [-0.18, 0.18]) for (const z of [-0.17, 0.17]) b.bar([x, 0.4, z], [x * 1.15, 0, z * 1.15], 0.02, { c: '#c8281e' }); });
} });
