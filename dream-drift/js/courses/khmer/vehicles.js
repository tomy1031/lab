// js/courses/khmer/vehicles.js — what is parked and driving along Cambodian roads: the motorbike and all it carries, the remork (an ordinary
// motorbike pulling a two-wheeled carriage), the three-wheeler, the cyclo, bicycles. Front = +z, metres, wheels on y 0.
// …Drive versions have riders and turning wheels: use them with khmer.drive(). (The rest is parked.)
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { part, loftGeometry } from './stage.js';
import { figure, outfit, cloth } from './people.js';
import { put as write, word } from './letters.js';

const TYRE = { c: '#1b1b1d', gloss: 0.12 }, CHROME = { c: '#c9ced4', metal: 0.95, gloss: 0.78 }, BLACK = { c: '#1d1c1f', gloss: 0.45 }, IRON = { c: '#3a3c40', metal: 0.6, gloss: 0.4 }, VINYL = { c: '#22222a', gloss: 0.35, surf: 'cloth' };
const rate = (r, v = 5) => v / r; // rad/s of a wheel at v m/s

/** spoked wheel, axle along x */
export function wheel(b, at, r, { spokes = 10, w = 0.032, rim = CHROME, spin = false, q = 0, hub = 0.05, speed = 5, tyre = TYRE, spoke = CHROME, disc = null } = {}) {
  const f = () => b.at(at, [0, 0, 0], 1, () => {
    b.at([0, 0, 0], [0, Math.PI / 2, 0], 1, () => { b.ring(r - w, w, { seg: q ? 4 : 6, rows: q ? 12 : 22, ...tyre }); if (!q) b.ring(r - w * 2.1, w * 0.45, { seg: 4, rows: 20, ...rim }); });
    b.cyl(hub, hub, 0.09, { at: [0.045, 0, 0], rot: [0, 0, Math.PI / 2], seg: q ? 5 : 8, ...(disc || spoke) });
    if (disc) b.cyl(r - w * 1.6, r - w * 1.6, 0.05, { at: [0.025, 0, 0], rot: [0, 0, Math.PI / 2], seg: q ? 8 : 16, ...disc });
    else for (let i = 0; i < (q ? 4 : spokes); i++) { const a = (i / (q ? 4 : spokes)) * Math.PI; b.slab(0.006, (r - w * 1.6) * 2, 0.007, { at: [i % 2 ? 0.012 : -0.012, 0, 0], rot: [a, 0, 0], ...spoke }); }
  });
  if (spin) b.turning({ at, spin: true, rate: rate(r, speed) }, f); else f(); return b;
}
const arc = (r, a0, a1, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.sin(a) * r, Math.cos(a) * r]; }); // z, y round an axle; 0 = up, + = forwards
/** a mudguard: a curved strip over a wheel */
function guard(b, at, r, a0, a1, w, o) { const P = arc(r, a0, a1, 7); for (let i = 0; i + 1 < P.length; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1], l = Math.hypot(z1 - z0, y1 - y0); b.box(w, 0.012, l + 0.012, { at: [at[0], at[1] + (y0 + y1) / 2, at[2] + (z0 + z1) / 2], rot: [Math.atan2(y0 - y1, z1 - z0), 0, 0], bevel: 0.004, ...o }); } return b; }

const PLATES = [['phnompenh', '1CG-9256'], ['siemreap', '1AE-4078'], ['battambang', '1BC-6613'], ['kampot', '1AK-2901']]; // invented numbers
export function plate(b, i, at, rot, s = 1) {
  const [k, n] = PLATES[i % PLATES.length], r = b.paint('plate|' + k + n, 120, 84, (c, w, h) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1f3f9e'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); write(c, word(k)[0], 10, 6, w - 20, 24, { font: 'koulen', color: '#1f3f9e' }); write(c, n, 8, 33, w - 16, 26, { font: 'latin', color: '#1f3f9e' }); write(c, word(k)[1], 16, 66, w - 32, 10, { font: 'latin', color: '#d0502a' }); });
  return b.at(at, rot, s, () => { b.box(0.2, 0.14, 0.008, { c: '#eee', bevel: 0.003 }); if (r) b.picture(0.195, 0.135, { key: 'plate|' + k + n, draw: () => {}, at: [0, 0, 0.0055] }); });
}

/** an underbone motorbike. o: { color, spin, q, basket, carrier, lean (side stand), plate } — wheels at z ±0.61 */
export function bike(b, { color = '#1d1c1f', stripe = '#c4232a', spin = false, q = 0, basket = true, plate: pl = 0, mirrors = true, seat = VINYL.c, back = true, tint = 0 } = {}) {
  const P = { c: color, gloss: 0.72, tint }, R = 0.285; // painted plastic
  wheel(b, [0, R, 0.61], R, { spin, q }); wheel(b, [0, R, -0.61], R, { spin, q });
  // fork, headstock, bars
  for (const k of [-1, 1]) b.tube([[k * 0.075, R, 0.61], [k * 0.07, 0.62, 0.47]], 0.021, { ...(q ? BLACK : CHROME), seg: q ? 4 : 6 });
  guard(b, [0, R, 0.61], R + 0.035, -0.95, 0.75, 0.1, P);
  b.loft([[0.40, 0.88, 0.06, 0.055], [0.47, 0.88, 0.1, 0.085], [0.53, 0.87, 0.09, 0.075], [0.565, 0.865, 0.06, 0.05]], { ...P, seg: q ? 6 : 10 }); // lamp housing
  b.ball([0.062, 0.05, 0.03], { at: [0, 0.862, 0.575], c: '#fff6da', gloss: 0.9, glow: spin ? 0.25 : 0.05, seg: 9 });
  if (!q) for (const k of [-1, 1]) b.ball([0.03, 0.022, 0.022], { at: [k * 0.1, 0.835, 0.53], c: '#f2932a', gloss: 0.8, seg: 7 });
  b.tube([[-0.32, 0.955, 0.24], [-0.2, 0.965, 0.33], [0, 0.94, 0.42], [0.2, 0.965, 0.33], [0.32, 0.955, 0.24]], 0.014, { ...BLACK, seg: 5 }); for (const k of [-1, 1]) b.tube([[k * 0.22, 0.965, 0.315], [k * 0.33, 0.955, 0.235]], 0.02, { ...BLACK, seg: 6 });
  if (mirrors && !q) for (const k of [-1, 1]) { b.bar([k * 0.2, 0.96, 0.33], [k * 0.27, 1.14, 0.3], 0.007, BLACK); b.ball([0.055, 0.038, 0.014], { at: [k * 0.29, 1.165, 0.295], c: '#22242a', gloss: 0.8, seg: 9 }); }
  // leg shield: two curved wings, and the tunnel between them down to the engine
  for (const k of [-1, 1]) b.loft([[0.45, 0.76, 0.035, 0.1], [0.41, 0.62, 0.075, 0.16], [0.35, 0.47, 0.085, 0.13], [0.27, 0.36, 0.05, 0.07]].map(([z, y, w, h]) => ({ z, y, w: w * 0.42, h, x: k * (0.05 + w * 0.95), n: 2.6 })), { ...P, seg: q ? 6 : 8 });
  b.loft([[0.42, 0.79, 0.045, 0.085], [0.3, 0.62, 0.05, 0.08], [0.12, 0.53, 0.06, 0.075], [-0.08, 0.55, 0.085, 0.09]], { ...P, seg: q ? 6 : 8, n: 3 });
  // side covers, tail
  b.loft([[-0.02, 0.6, 0.09, 0.075], [-0.25, 0.6, 0.115, 0.1], [-0.5, 0.67, 0.1, 0.075], [-0.75, 0.735, 0.075, 0.045], [-0.88, 0.76, 0.05, 0.03]].map(([z, y, w, h]) => ({ z, y, w, h, n: 3 })), { ...P, seg: q ? 6 : 12 });
  if (!q) for (const k of [-1, 1]) b.loft([[-0.12, 0.62, 0.006, 0.02], [-0.42, 0.665, 0.008, 0.028], [-0.74, 0.742, 0.006, 0.014]].map(([z, y, w, h], i) => ({ z, y, w, h, x: k * [0.108, 0.112, 0.079][i] })), { c: stripe, gloss: 0.7, seg: 5 });
  b.ball([0.055, 0.03, 0.03], { at: [0, 0.77, -0.9], c: '#d1181c', gloss: 0.85, glow: spin ? 0.2 : 0.06, seg: 8 });
  b.loft([[0.03, 0.725, 0.075, 0.03], [-0.12, 0.735, 0.115, 0.045], [-0.4, 0.755, 0.12, 0.045], [-0.66, 0.785, 0.105, 0.04], [-0.8, 0.79, 0.08, 0.025]].map(([z, y, w, h]) => ({ z, y, w, h, n: 3 })), { c: seat, surf: 'cloth', gloss: 0.3, seg: q ? 6 : 10 });
  if (back) b.tube([[-0.1, 0.755, -0.62], [-0.115, 0.8, -0.84], [0, 0.81, -0.94], [0.115, 0.8, -0.84], [0.1, 0.755, -0.62]], 0.011, { ...CHROME, seg: 5 });
  guard(b, [0, R, -0.61], R + 0.045, -1.75, -0.2, 0.11, BLACK); if (pl >= 0 && !q) plate(b, pl, [0, 0.545, -0.945], [0.35, Math.PI, 0], 0.85);
  // engine, chain case, silencer, pegs, stand
  b.box(0.17, 0.17, 0.32, { at: [0, 0.33, 0.02], c: '#6f7378', metal: 0.75, gloss: 0.45, bevel: 0.04 }); b.cyl(0.07, 0.065, 0.2, { at: [0, 0.37, 0.1], rot: [1.25, 0, 0], seg: 8, c: '#4c4f54', metal: 0.7, gloss: 0.4 }); if (!q) for (let i = 0; i < 4; i++) b.cyl(0.085, 0.085, 0.012, { at: [0, 0.387 + i * 0.013, 0.15 + i * 0.04], rot: [1.25, 0, 0], seg: 8, c: '#7b7f85', metal: 0.7, gloss: 0.4 });
  b.box(0.035, 0.075, 0.56, { at: [0.095, 0.31, -0.33], rot: [0.06, 0, 0], ...BLACK, bevel: 0.015 });
  b.limb([[-0.09, 0.26, 0.2], [-0.115, 0.185, 0.05], [-0.13, 0.2, -0.2]], 0.017, { ...CHROME, seg: 5 }); b.loft([[-0.18, 0.205, 0.03, 0.03], [-0.3, 0.215, 0.042, 0.042], [-0.8, 0.28, 0.042, 0.042], [-0.84, 0.285, 0.025, 0.025]].map(([z, y, w, h]) => ({ z, y, w, h, x: -0.135 })), { ...CHROME, seg: q ? 5 : 9 });
  b.bar([-0.24, 0.27, 0.1], [0.24, 0.27, 0.1], 0.014, BLACK); if (!q) for (const k of [-1, 1]) b.tube([[k * 0.12, 0.33, -0.61], [k * 0.13, 0.62, -0.5]], 0.022, { ...CHROME, seg: 6 }); // shock absorbers
  if (!spin) b.bar([0.06, 0.24, 0.0], [0.2, 0.012, 0.04], 0.011, BLACK);
  if (basket) wire(b, [0, 0.8, 0.72], 0.3, 0.2, 0.22, q); return b;
}
/** wire basket: outline and a few wires */
export function wire(b, at, w, h, d, q = 0, o = { c: '#8f959b', metal: 0.7, gloss: 0.5 }) {
  b.at(at, [0, 0, 0], 1, () => { const R = (y, k) => { const x = (w / 2) * k, z = (d / 2) * k; b.tube([[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z], [-x, y, -z]], 0.007, { ...o, seg: 4 }); }; R(h, 1); R(0, 0.82); if (!q) R(h * 0.5, 0.91); const n = q ? 2 : 5; for (let i = 0; i <= n; i++) { const t = i / n - 0.5; for (const k of [-1, 1]) { b.slab(0.005, h, 0.005, { at: [t * w * 0.91, h / 2, k * d * 0.455], rot: [k * d * 0.09 / h, 0, 0], ...o }); if (i < n || !q) b.slab(0.005, h, 0.005, { at: [k * w * 0.455, h / 2, t * d * 0.91], rot: [0, 0, -k * w * 0.09 / h], ...o }); } } b.slab(w * 0.82, 0.006, d * 0.82, { at: [0, 0.004, 0], ...o }); }); return b;
}
/** the usual way to sit on it. seat: 0 driver, 1 pillion, 2 further back */
export function rider(b, seat, o) {
  const z = [-0.13, -0.42, -0.68][seat], y = [0.80, 0.82, 0.85][seat], S = o.s ?? 1.02;
  if (seat === 0) return figure(b, { hip: [0, y, z], lean: 0.12, hands: { l: [0.3, 0.965, 0.25], r: [-0.3, 0.965, 0.25] }, feet: { l: [0.2, 0.32, 0.09], r: [-0.2, 0.32, 0.09] }, knees: { l: [0.35, 0.5, 1], r: [-0.35, 0.5, 1] }, s: S, ...o });
  return figure(b, { hip: [0, y, z], lean: 0.05, hands: { l: [0.17, y + 0.12, z + 0.3], r: [-0.17, y + 0.12, z + 0.3] }, feet: { l: [0.22, 0.34, z + 0.18], r: [-0.22, 0.34, z + 0.18] }, knees: { l: [0.5, 0.5, 1], r: [-0.5, 0.5, 1] }, s: S, ...o });
}
const BIKES = [['#1d1c1f', '#c4232a'], ['#b3202a', '#e9e7df'], ['#1f3f86', '#c9ced4'], ['#e6e7e6', '#c4232a'], ['#2a2b30', '#2f8fd8'], ['#6c1f2c', '#e0b23c']];

// ---- loads: what a motorbike carries --------------------------------------------------------------------------
const LOADS = {
  cane(b, q) { const n = q ? 6 : 17; for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.135 * Math.sqrt((i + 0.5) / n), y = 0.93 + Math.cos(a) * r * 0.8, z = -0.36 + Math.sin(a) * r, l = 0.62 + ((i * 7) % 5) * 0.035; b.tube([[-l, y - 0.07, z], [0, y, z * 0.98 - 0.005], [l, y - 0.06, z + 0.015]], q ? 0.032 : 0.021, { c: i % 3 ? '#b98a3a' : '#8f7a34', gloss: 0.3, seg: 5 }); if (!q) for (const k of [-1, 1]) b.cyl(0.0205, 0.0205, 0.012, { at: [k * l, y - 0.065, z + (k > 0 ? 0.015 : 0)], rot: [0, 0, Math.PI / 2], c: '#ecdca8', seg: 5 }); } for (const x of [-0.34, 0.34]) b.at([x, 0.915, -0.36], [0, Math.PI / 2, 0], 1, () => b.ring(0.142, 0.01, { c: '#2f7fd0', seg: 4, rows: 12, scale: [1, 0.85, 1] })); },
  mattress(b, q) { const P = [['#e9d9e6', '#c2416a', '#5a8a4a'], ['#cfe0ee', '#3d6fb4', '#e8a03a'], ['#f3e6c4', '#b0482a', '#4a7a5a']]; P.forEach((p, i) => { const K = cloth(b, 'floral', p), y = 0.94 + i * 0.235; b.add(loftGeometry([[-0.62, y, 0.68, 0.1], [-0.45, y, 0.74, 0.115], [-0.18, y, 0.74, 0.115], [-0.02, y, 0.68, 0.1]].map(([z, yy, w, h]) => ({ z: z * 1.25 - 0.1, y: yy, w, h, n: 5 })), q ? 8 : 16), { c: '#ffffff', tex: K, texAt: (x, yy, z) => { const u = (x + 0.8) * 1.6, v = (z + 1.1 + (yy - y) * 2) * 1.3; return [u - Math.floor(u), v - Math.floor(v)]; }, surf: 'cloth' }); }); for (const x of [-0.42, 0.42]) b.tube([[x, 0.82, -0.18], [x, 1.56, -0.18], [x, 1.56, -0.86], [x, 0.82, -0.86]], 0.012, { c: '#e8e2d0', seg: 4 }); },
  coconuts(b, q) { for (const k of [-1, 1]) for (let i = 0; i < (q ? 5 : 12); i++) { const y = 0.36 + Math.floor(i / 4) * 0.17, a = (i % 4) * 1.57 + (i > 3 ? 0.7 : 0); b.ball([0.1, 0.105, 0.1], { at: [k * 0.3 + Math.sin(a) * 0.085, y, -0.46 + Math.cos(a) * 0.12], c: i % 3 ? '#6d9a3c' : '#8fae4a', gloss: 0.35, seg: q ? 6 : 9 }); } for (const k of [-1, 1]) b.box(0.36, 0.02, 0.46, { at: [k * 0.3, 0.25, -0.46], c: '#4a4038', surf: 'wood' }); b.box(0.5, 0.05, 0.3, { at: [0, 0.82, -0.6], c: '#5b4a3a', surf: 'wood' }); for (let i = 0; i < 4; i++) b.ball([0.1, 0.105, 0.1], { at: [(i % 2 - 0.5) * 0.22, 0.93, -0.5 - Math.floor(i / 2) * 0.2], c: '#7fa444', gloss: 0.35, seg: q ? 6 : 9 }); },
  baskets(b, q) { for (const k of [-1, 1]) { b.lathe([[0.17, 0], [0.25, 0.42], [0.262, 0.44], [0.24, 0.44], [0.23, 0.38], [0, 0.37]], { at: [k * 0.36, 0.36, -0.5], c: '#a9814a', surf: 'thatch', seg: q ? 8 : 14 }); for (let i = 0; i < (q ? 3 : 8); i++) b.ball(0.075, { at: [k * 0.36 + Math.sin(i * 2.4) * 0.12, 0.78 + (i % 3) * 0.03, -0.5 + Math.cos(i * 2.4) * 0.12], c: k > 0 ? ['#e23b2e', '#f08a24', '#e8b92c'][i % 3] : ['#5a9a3c', '#7fae48', '#47803a'][i % 3], gloss: 0.4, seg: q ? 5 : 8 }); } b.bar([-0.42, 0.79, -0.5], [0.42, 0.79, -0.5], 0.02, { c: '#7a5a3a' }); },
};

/** ways to use a motorbike. variants 0…: one rider · couple · family of four · cane · mattresses · coconuts · baskets · pupils */
export const RIDES = ['solo', 'couple', 'family', 'cane', 'mattress', 'coconuts', 'baskets', 'mother'];
function ride(b, v, q, spin) {
  const [c, st] = BIKES[v % BIKES.length], load = LOADS[RIDES[v]]; bike(b, { color: c, stripe: st, spin, q, plate: v, basket: v % 2 === 0, tint: 0 }); if (load) load(b, q);
  const D = { ...outfit('driver', v), q, sleeves: 'long' };
  switch (RIDES[v]) {
    case 'solo': rider(b, 0, { ...D, shirt: '#e9ebe8', krama: 1 }); break;
    case 'couple': rider(b, 0, D); rider(b, 1, { ...outfit('woman', 0), q }); break;
    case 'family': figure(b, { hip: [0, 0.80, 0.12], hands: { l: [0.14, 0.98, 0.36], r: [-0.14, 0.98, 0.36] }, feet: { l: [0.12, 0.5, 0.26], r: [-0.12, 0.5, 0.26] }, s: 0.62, ...outfit('man', 0), shirt: '#f4c23a', hat: null, print: null, q }); rider(b, 0, { ...D, hip: [0, 0.80, -0.17] }); figure(b, { hip: [0, 0.83, -0.42], hands: { l: [0.13, 1.05, -0.22], r: [-0.13, 1.05, -0.22] }, feet: { l: [0.2, 0.5, -0.28], r: [-0.2, 0.5, -0.28] }, knees: { l: [0.6, 0.4, 1], r: [-0.6, 0.4, 1] }, s: 0.68, ...outfit('pupil', 1), wrap: null, s2: 0, q }); rider(b, 2, { ...outfit('woman', 2), hat: 'helmet', hatColor: '#d85a8a', q }); break;
    case 'cane': rider(b, 0, D); break;
    case 'mother': rider(b, 0, { ...outfit('woman', 3), hat: 'helmet', hatColor: '#3f7fd0', q }); figure(b, { hip: [0, 0.83, -0.42], hands: { l: [0.13, 1.02, -0.22], r: [-0.13, 1.02, -0.22] }, feet: { l: [0.2, 0.5, -0.3], r: [-0.2, 0.5, -0.3] }, knees: { l: [0.6, 0.4, 1], r: [-0.6, 0.4, 1] }, ...outfit('pupil', 0), s: 0.72, hat: 'cap', hatColor: '#c4232a', q }); break;
    default: rider(b, 0, D);
  }
}
part('motorbike', { variants: BIKES.length, blob: [0.7, 2.1], to: [34, 130], build: (b, v, q) => b.at([0, 0, 0], [0, 0, -0.1], 1, () => bike(b, { color: BIKES[v][0], stripe: BIKES[v][1], q, plate: v, basket: v % 2 === 0 })) });
part('moto', { variants: RIDES.length, blob: [0.9, 2.2], to: [40, 170], build: (b, v, q) => ride(b, v, q, false) });
part('motoDrive', { variants: RIDES.length, blob: [0.9, 2.2], to: [40, 170], build: (b, v, q) => ride(b, v, q, true) });

// ---- the remork -----------------------------------------------------------------------------------------------
// tub, seats, canopy, piping, mudguard, motorbike
const REMORK = [['#1d1b1d', '#d1512f', '#83817c', '#1f9f86', '#2a8f6a', 0], ['#6b1f24', '#c9a24a', '#8b8a7c', '#e0b23c', '#1d1b1d', 0], ['#2f6b4b', '#a3242b', '#b9a583', '#c4232a', '#e0b23c', 2], ['#1f5fa8', '#d1512f', '#6f7478', '#ffffff', '#1d1b1d', 1], ['#8a2a22', '#8f1f27', '#6d7350', '#e0b23c', '#1f6b4b', 4]];
/** the carriage alone: hitch at z +0.5, y 0.86. kind: cargo = flat planks without a roof */
export function carriage(b, v = 0, q = 0, { spin = false, people = 0, hammock = false } = {}) {
  const [tub, seat, roof, pipe, mud] = REMORK[v % REMORK.length], P = { c: tub, gloss: 0.7 }, GOLD = { c: '#e0b23c', gloss: 0.5, metal: 0.3 }, CUSH = { c: seat, surf: 'cloth', gloss: 0.28 }, W = 0.98, ax = -1.04, R = 0.29;
  for (const k of [-1, 1]) wheel(b, [k * 0.6, R, ax], R, { q, spin, spokes: 9, w: 0.036, rim: v % 2 ? CHROME : { c: '#e6ddc4', gloss: 0.5 }, spoke: v % 2 ? CHROME : { c: '#e6ddc4', gloss: 0.5 }, hub: 0.06 }); b.bar([-0.6, R, ax], [0.6, R, ax], 0.022, IRON);
  // both sides of the tub: back rest, dip for the bench, open step, front bench, then up to the shelf over the pillion
  const side = [[-1.62, 0.36], [-0.86, 0.36], [-0.80, 0.30], [-0.34, 0.30], [-0.12, 0.40], [0.12, 0.60], [0.5, 0.78], [0.5, 0.86], [0.02, 0.86], [-0.12, 0.80], [-0.40, 0.76], [-0.44, 0.50], [-0.80, 0.50], [-0.86, 0.72], [-1.45, 0.76], [-1.56, 1.04], [-1.70, 1.02], [-1.64, 0.70]];
  for (const k of [-1, 1]) { b.plate(side, 0.045, { at: [k * W / 2 + 0.0225, 0, 0], rot: [0, -Math.PI / 2, 0], ...P, bevel: 0.012 }); if (!q) { const l = [[-1.6, 0.42], [-0.9, 0.42], [-0.84, 0.36], [-0.36, 0.36], [-0.14, 0.45], [0.1, 0.65], [0.46, 0.81]]; b.tube(l.map(([z, y]) => [k * (W / 2 + 0.026), y, z]), 0.008, { ...GOLD, seg: 4 }); b.at([k * (W / 2 + 0.03), 0.66, -0.24], [0, (k * Math.PI) / 2, 0], 1, () => { b.cyl(0.075, 0.075, 0.012, { rot: [Math.PI / 2, 0, 0], c: '#f3efe2', seg: 14 }); b.picture(0.085, 0.085, { key: 'no' + v, ppm: 380, draw: (c, w, h) => { c.fillStyle = '#f3efe2'; c.fillRect(0, 0, w, h); write(c, String([25, 8, 114, 57, 36][v % 5]), 2, 4, w - 4, h - 8, { font: 'latin', color: '#1d1b1d' }); }, at: [0, 0, 0.0135] }); }); for (let i = 0; i < 9; i++) b.ball(0.012, { at: [k * (W / 2 + 0.028), 0.475, -1.52 + i * 0.075], c: '#f2f0e8', gloss: 0.7, seg: 5, rows: 3 }); } }
  b.box(W, 0.04, 0.78, { at: [0, 0.38, -1.24], ...P }); b.box(W, 0.04, 0.5, { at: [0, 0.32, -0.58], c: '#4a4a4c', surf: 'sheet' }); b.at([0, 0.45, -0.1], [-0.72, 0, 0], 1, () => b.box(W, 0.04, 0.62, { ...P })); b.box(W, 0.04, 0.62, { at: [0, 0.84, 0.2], ...P }); b.box(W, 0.4, 0.04, { at: [0, 0.55, -0.86], ...P }); b.at([0, 0.72, -1.67], [-0.12, 0, 0], 1, () => b.box(W, 0.7, 0.045, { ...P }));
  b.box(0.5, 0.05, 0.3, { at: [0, 0.8, 0.52], ...IRON }); b.cyl(0.045, 0.045, 0.16, { at: [0, 0.72, 0.56], seg: 8, ...IRON }); // the pivot on its post behind the rider
  // seats: bench with a high leaning back, small bench opposite
  b.loft([[-1.62, 0.77, 0.45, 0.07], [-0.92, 0.79, 0.455, 0.085], [-0.86, 0.77, 0.44, 0.06]].map(([z, y, w, h]) => ({ z, y, w, h, n: 5 })), { ...CUSH, seg: q ? 8 : 14 }); b.at([0, 0.84, -1.52], [-0.26, 0, 0], 1, () => { b.box(0.92, 0.56, 0.12, { at: [0, 0.27, 0], ...CUSH, bevel: 0.05 }); if (!q) for (const x of [-0.23, 0, 0.23]) b.box(0.012, 0.5, 0.01, { at: [x, 0.27, 0.062], c: '#5a1f16' }); b.ball([0.42, 0.13, 0.055], { at: [0, 0.55, 0], ...CUSH, seg: 12 }); });
  b.box(0.9, 0.1, 0.3, { at: [0, 0.81, -0.22], ...CUSH, bevel: 0.04 }); b.box(0.92, 0.36, 0.05, { at: [0, 0.6, -0.4], ...P });
  // arm rests on turned spindles, mudguards, foot board
  for (const k of [-1, 1]) { const x = k * (W / 2 + 0.03); b.box(0.075, 0.035, 0.56, { at: [x, 0.99, -1.16], c: '#4e2a1c', surf: 'wood', gloss: 0.4, bevel: 0.012 }); b.box(0.075, 0.035, 0.34, { at: [x, 0.98, -0.2], c: '#4e2a1c', surf: 'wood', gloss: 0.4, bevel: 0.012 }); const sp = (z) => (q ? b.slab(0.02, 0.22, 0.02, { at: [x, 0.87, z], c: '#5d3422' }) : b.lathe([[0.012, 0], [0.02, 0.03], [0.011, 0.06], [0.021, 0.115], [0.011, 0.17], [0.02, 0.2], [0.012, 0.23]], { at: [x, 0.75, z], c: '#5d3422', gloss: 0.4, seg: 6 })); for (let i = 0; i < (q ? 3 : 7); i++) sp(-1.4 + i * (q ? 0.24 : 0.08)); for (let i = 0; i < (q ? 2 : 4); i++) sp(-0.33 + i * (q ? 0.24 : 0.085));
    guard(b, [k * 0.6, R, ax], R + 0.06, -1.35, 1.3, 0.15, { c: mud, gloss: 0.7 }); b.box(0.2, 0.025, 0.3, { at: [k * 0.6, 0.27, -0.55], c: '#38383a', surf: 'sheet', metal: 0.5 }); }
  // canopy: shallow dome on four slim posts, drooping hem with bright piping
  const y0 = 1.62, z0 = -1.85, z1 = 0.6, w2 = 0.64, N = q ? 4 : 8; for (const k of [-1, 1]) for (const z of [-1.62, 0.28]) b.bar([k * 0.5, z < 0 ? 0.6 : 0.8, z], [k * 0.52, y0 + 0.05, z], 0.0135, { ...BLACK, seg: 5 });
  const top = (dy, c, g, inset = 0) => { const rows = [[z0 + inset, 0], [z0 + 0.16, 0.07], [-1.1, 0.13], [-0.2, 0.13], [z1 - 0.16, 0.075], [z1 - inset, 0]]; const pos = [], idx = []; rows.forEach(([z, rise]) => { for (let i = 0; i <= N; i++) { const t = (i / N) * 2 - 1; pos.push(t * (w2 - inset), y0 + dy + rise * (1 - t * t * 0.9) + (rise ? 0.045 : 0.006) * (1 - t ** 6), z); } }); for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, d = a + N + 1; if (dy >= 0) idx.push(a, d, a + 1, a + 1, d, d + 1); else idx.push(a, a + 1, d, a + 1, d + 1, d); } b.add(meshOf(pos, idx), { c, surf: 'cloth', gloss: g, sway: 0.004 }); };
  top(0.012, roof, 0.3); top(-0.012, '#c8c4b8', 0.05, 0.01);
  for (const k of [-1, 1]) { b.box(0.014, 0.11, z1 - z0, { at: [k * w2, y0 - 0.03, (z0 + z1) / 2], c: roof, surf: 'cloth', bevel: 0.003 }); b.box(0.018, 0.022, z1 - z0 + 0.01, { at: [k * w2, y0 - 0.09, (z0 + z1) / 2], c: pipe, bevel: 0.006, gloss: 0.3 }); } for (const z of [z0, z1]) { b.box(w2 * 2, 0.11, 0.014, { at: [0, y0 - 0.03, z], c: roof, surf: 'cloth', bevel: 0.003 }); b.box(w2 * 2 + 0.01, 0.022, 0.018, { at: [0, y0 - 0.09, z], c: pipe, bevel: 0.006, gloss: 0.3 }); }
  // curtains tied to the posts, cool box, helmet on the shelf
  if (!q) { for (const k of [-1, 1]) for (const z of [-1.6, 0.26]) b.loft([[0, 0, 0.03, 0.035], [0.22, 0, 0.05, 0.05], [0.36, 0, 0.022, 0.022], [0.62, 0, 0.055, 0.045]].map(([d, , w, h]) => ({ z: -d, y: 0, w, h })), { at: [k * 0.5, y0 - 0.04, z], rot: [-Math.PI / 2, 0, 0], scale: [1, 1, 1], c: v % 2 ? '#7a1f2a' : seat, surf: 'cloth', seg: 7, sway: 0.01 }); }
  b.box(0.42, 0.26, 0.28, { at: [0.12, 1.0, 0.2], c: '#d1262a', gloss: 0.5, bevel: 0.03 }); b.box(0.44, 0.06, 0.3, { at: [0.12, 1.14, 0.2], c: '#f4f3ee', gloss: 0.5, bevel: 0.02 });
  const sit = (x, z, look, o) => figure(b, { hip: [x, 0.93, z], lean: -0.16, hands: { l: [x + 0.16, 0.95, z + 0.26], r: [x - 0.16, 0.95, z + 0.26] }, feet: { l: [x + 0.09, 0.4, z + 0.52], r: [x - 0.09, 0.4, z + 0.52] }, look: [look, 0], q, ...o });
  if (people > 0) sit(0.22, -1.28, 0.5, outfit('visitor', v)); if (people > 1) sit(-0.23, -1.28, -0.4, outfit('visitor', v + 1));
  if (hammock) { // the driver asleep in a hammock strung through his own carriage
    b.loft([[0.24, 1.28, 0.02, 0.02], [0.0, 1.12, 0.13, 0.035], [-0.5, 0.98, 0.26, 0.05], [-1.0, 1.0, 0.24, 0.045], [-1.4, 1.2, 0.1, 0.03], [-1.6, 1.34, 0.02, 0.02]], { c: '#2f8a5a', surf: 'cloth', seg: q ? 7 : 12 }); const D = outfit('driver', v);
    b.at([0, 1.13, -0.62], [-1.36, 0, 0], 1, () => { figure(b, { hip: [0, -0.0, 0], lean: 0, ...D, hat: 'cap', hatColor: '#3868b0', sleep: true, hands: { l: [0.1, 0.2, 0.16], r: [-0.1, 0.2, 0.16] }, feet: { l: [0.09, -0.62, 0.06], r: [-0.08, -0.6, 0.12] }, q }); }); }
  return b;
}
const meshOf = (pos, idx) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const remork = (b, v, q, o) => { carriage(b, v, q, o); b.at([0, 0, 0.95], [0, 0, 0], 1, () => { const [c, st] = BIKES[REMORK[v % 5][5]]; bike(b, { color: c, stripe: st, q, spin: o.spin, plate: v, back: false }); if (o.driver) rider(b, 0, { ...outfit('driver', v), sleeves: 'long', q }); }); return b; };
part('remork', { variants: 5, blob: [1.6, 4.1], to: [42, 190], build: (b, v, q) => remork(b, v, q, {}) });
part('remorkHammock', { variants: 5, blob: [1.6, 4.1], to: [42, 190], build: (b, v, q) => remork(b, v, q, { hammock: true }) });
part('remorkDrive', { variants: 5, blob: [1.6, 4.1], to: [42, 190], build: (b, v, q) => remork(b, v, q, { spin: true, driver: true, people: v % 3 }) });
