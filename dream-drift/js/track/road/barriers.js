// track/road/barriers.js — what stands along both sides of the road. The face the karts slide along is always at track.wallD();
// everything here is drawn outside of that line, so a barrier can be swapped without touching the driving.
//
// Each type: (kit, o) with o = { tr, k0, k1, side, at(k), gap(k), near, h, c: { main, accent, glow }, rng }
//   near = false: the cheap version for the distance (same outline, same colours)
import { mod } from '../../engine/util.js';
import { stuff, shade, facets, curve, tube, coped, piece, model, block, g, lathe, bent } from './sweep.js';

// set fn(p, n) every `metres` along the stretch, leaving out the gaps (n counts from the start line, so near and far agree)
function every(o, metres, fn, phase = 0) {
  const { tr, k0, k1 } = o, n0 = Math.ceil((k0 * tr.step - phase) / metres), n1 = Math.floor((k1 * tr.step - phase) / metres);
  for (let n = n0; n <= n1; n++) { const p = (n * metres + phase) / tr.step; if (p < k0 || p >= k1 || o.gap?.(Math.floor(p)) || o.gap?.(Math.floor(p) - 1)) continue; fn(p, n); }
}
const sweep = (kit, o, runs, extra = {}) => kit.sweep(runs, o.k0, o.k1, o.side, { at: o.at, skip: o.gap, ...extra });
const put = (kit, o, tpl, p, d = 0, extra = {}) => kit.put(tpl, p, o.side, o.at(mod(Math.round(p), o.tr.N)) + d, extra);
const h01 = (n, k = 1) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

const DARK = stuff('#26282c', { rough: 0.8 });
const RUBBER = stuff('#1c1d20', { rough: 0.82, grain: 'stone', k: 0.4 });

export const BARRIERS = {
  // galvanised W-beam on posts, amber and white reflectors
  rail(kit, o) {
    const steel = stuff(o.color || '#c3c9cf', { rough: 0.36, metal: 0.85, grain: 'metal', k: 0.8 }), post = stuff('#9aa1a8', { rough: 0.5, metal: 0.7, grain: 'metal' });
    const W = [[0.05, 0.4], [-0.015, 0.44], [-0.02, 0.49], [0.05, 0.54], [0.05, 0.6], [-0.02, 0.65], [-0.015, 0.7], [0.05, 0.74]];
    if (o.near) {
      sweep(kit, o, [...curve(W, steel), ...curve([...W].reverse().map(([x, y]) => [x + 0.015, y]), post)]);
      const P = model(piece(block(0.09, 1.1, 0.14, 0.012), post, [0.21, 0.26, 0]), piece(block(0.13, 0.26, 0.1, 0.012), post, [0.11, 0.57, 0]));
      const refl = [stuff('#ffb43a', { rough: 0.2, glow: 0.55 }), stuff('#ffffff', { rough: 0.2, glow: 0.4 })].map((s) => model(piece(block(0.05, 0.09, 0.07, 0.01), DARK, [0.05, 0.79, 0]), piece(block(0.012, 0.07, 0.05, 0.004), s, [0.022, 0.795, 0])));
      every(o, 2, (p, n) => { put(kit, o, P, p); if (n % 3 === 0) put(kit, o, refl[(n / 3) & 1], p); });
    } else {
      sweep(kit, o, facets([[0.0, 0.4], [-0.01, 0.57], [0.0, 0.74]], steel), { every: 2 });
      const P = model(piece(block(0.09, 1.1, 0.14, 0), post, [0.2, 0.2, 0]));
      every(o, 4, (p) => put(kit, o, P, p));
    }
  },

  // stacks of tyres, every few of them painted, held by a belt
  tyres(kit, o) {
    const A = stuff(o.color || '#f4f1ea', { rough: 0.7, grain: 'paint' }), B = stuff(o.accent || '#d8322f', { rough: 0.7, grain: 'paint' });
    const prof = [[0.17, 0.02], [0.29, 0.0], [0.335, 0.045], [0.34, 0.105], [0.335, 0.165], [0.29, 0.21], [0.17, 0.19]], far = [[0.3, 0], [0.335, 0.32], [0.3, 0.63], [0.15, 0.6]];
    const stack = (s) => (o.near
      ? model(piece(lathe(prof, 11), RUBBER, [0.36, 0, 0]), piece(lathe(prof, 11), s, [0.36, 0.21, 0], [0, 0.3, 0]), piece(lathe(prof, 11), RUBBER, [0.36, 0.42, 0], [0, 0.6, 0]))
      : model(piece(lathe(far, 7), s === A ? shade(A, 0.45) : shade(B, 0.5), [0.36, 0, 0])));
    const T = [stack(A), stack(B)];
    every(o, 0.7, (p, n) => put(kit, o, T[Math.floor(n / 4) & 1], p, 0.01 + 0.03 * h01(n), { yaw: h01(n, 2) * 3 }));
    if (o.near) { // the belt through the middle of the upper row
      const belt = stuff('#33363c', { rough: 0.6 });
      sweep(kit, o, [...facets([[0.012, 0.43], [0.0, 0.45], [0.0, 0.6], [0.012, 0.62]], belt)]);
    }
  },

  // cast concrete blocks in two colours with a gap between them
  jersey(kit, o) {
    const A = stuff(o.color || '#e9e6de', { rough: 0.85, grain: 'stone' }), B = stuff(o.accent || '#d0352f', { rough: 0.75, grain: 'stone', k: 0.8 });
    const pr = o.near ? curve([[0.0, 0], [0.0, 0.08], [0.16, 0.32], [0.2, 0.78], [0.225, 0.83], [0.27, 0.85], [0.33, 0.85], [0.375, 0.83], [0.4, 0.78], [0.44, 0.32], [0.6, 0.08], [0.6, 0]], A)
      : curve([[0.0, 0], [0.16, 0.32], [0.22, 0.84], [0.38, 0.84], [0.44, 0.32], [0.6, 0]], A);
    sweep(kit, o, pr, { stuffAt: (k) => (Math.floor(k / 2) & 1 ? B : A) });
    if (o.near) {
      const J = model(piece(block(0.32, 0.78, 0.05, 0.01), DARK, [0.3, 0.47, 0])), R = model(piece(block(0.04, 0.1, 0.12, 0.01), stuff('#ffb43a', { rough: 0.2, glow: 0.6 }), [0.19, 0.66, 0]));
      for (let k = o.k0 + (o.k0 & 1); k < o.k1; k += 2) if (!o.gap?.(k) && !o.gap?.(k - 1)) { put(kit, o, J, k, -0.002); if (k % 4 === 0) put(kit, o, R, k + 1); }
    }
  },

  // sawn timber: square posts, three boards
  fence(kit, o) {
    const w = stuff(o.color || '#b98d5c', { rough: 0.85, grain: 'wood' }), w2 = shade(w, 0.8);
    for (const y of [0.18, 0.46, 0.74]) sweep(kit, o, o.near ? facets([[0.05, y], [0.0, y + 0.012], [0.0, y + 0.158], [0.05, y + 0.17], [0.05, y]], w) : facets([[0.0, y], [0.0, y + 0.17], [0.05, y + 0.17]], w), { stuffAt: (k) => ((k + Math.round(y * 9)) % 3 ? w : w2), every: o.near ? 1 : 2, caps: o.near });
    const P = model(piece(block(0.15, 1.25, 0.15, o.near ? 0.02 : 0), w2, [0.13, 0.4, 0]), ...(o.near ? [piece(g('cone', 0.12, 0.09, 4), w2, [0.13, 1.06, 0], [0, Math.PI / 4, 0])] : []));
    every(o, 2, (p, n) => put(kit, o, P, p, 0, { scale: [1, 1 + 0.06 * (h01(n) - 0.5), 1] }));
  },

  // whole logs with bark, cut ends and little lanterns
  logs(kit, o) {
    const bark = stuff(o.color || '#7a5638', { rough: 0.95, grain: 'wood' }), cut = stuff('#d9b27c', { rough: 0.8, grain: 'wood', k: 0.7 }), moss = stuff('#55753a', { rough: 1, grain: 'stone' });
    const n = o.near ? 9 : 5;
    sweep(kit, o, tube(0.17, 0.34, 0.13, n, bark), { lift: (k) => 0.03 * Math.sin(k * 1.7) });
    sweep(kit, o, tube(0.17, 0.72, 0.115, n, bark), { lift: (k) => 0.03 * Math.sin(k * 1.3 + 2) });
    if (o.near) sweep(kit, o, curve([[0.08, 0.8], [0.12, 0.845], [0.18, 0.855], [0.24, 0.83]], moss), { lift: (k) => 0.03 * Math.sin(k * 1.3 + 2) - 0.004, stuffAt: (k, s) => (h01(k, 5) < 0.4 ? s : null), caps: false });
    const P = o.near ? model(piece(g('cyl', 0.15, 0.18, 1.25, 9), bark, [0.32, 0.42, 0]), piece(g('cyl', 0.135, 0.15, 0.03, 9), cut, [0.32, 1.06, 0]), piece(g('torus', 0.16, 0.022, 5, 9), stuff('#8d7448', { rough: 0.9 }), [0.25, 0.72, 0], [Math.PI / 2, 0, 0], [1.5, 1, 1.6]))
      : model(piece(g('cyl', 0.14, 0.17, 1.25, 5), bark, [0.32, 0.42, 0]));
    const glow = o.glow || '#ffb84d', L = lantern(o.near, glow);
    every(o, 3, (p, i) => { put(kit, o, P, p, 0, { tilt: 0.05 * (h01(i) - 0.5) }); if (i % 3 === 0) put(kit, o, L, p, 0.32, { lift: 1.07 }); });
  },

  // bamboo lashed with rope
  bamboo(kit, o) {
    const b = stuff(o.color || '#c8a55c', { rough: 0.45, grain: 'wood', k: 0.6 }), b2 = shade(b, 0.78), green = stuff('#a8a552', { rough: 0.45, grain: 'wood', k: 0.6 }), rope = stuff('#6a4b2c', { rough: 0.95 });
    const n = o.near ? 7 : 4, rows = [[0.3, 0.046, b], [0.56, 0.043, green], [0.84, 0.05, b]];
    for (const [y, r, s] of rows) sweep(kit, o, tube(0.05, y, r, n, s), { lift: (k) => 0.02 * Math.sin(k * 2.1 + y * 9), stuffAt: (k, q) => ((k + Math.round(y * 10)) % 5 === 0 ? b2 : q) });
    const node = o.near ? model(piece(g('cyl', 0.056, 0.056, 0.03, 7), b2, [0, 0, 0], [Math.PI / 2, 0, 0])) : null;
    if (o.near) rows.forEach(([y], r) => every(o, 1.3, (p) => put(kit, o, node, p, 0.05, { lift: y + 0.02 * Math.sin(p * 2.1 + y * 9) }), r * 0.4));
    const P = o.near ? model(piece(g('cyl', 0.055, 0.06, 1.35, 7), b, [0.14, 0.42, 0]), ...[0.25, 0.7, 1.06].map((y) => piece(g('cyl', 0.066, 0.066, 0.025, 7), b2, [0.14, y, 0])), ...rows.map(([y]) => piece(block(0.2, 0.075, 0.09, 0.025), rope, [0.1, y, 0])), piece(g('cyl', 0.05, 0.05, 0.012, 7), stuff('#7d6233'), [0.14, 1.096, 0]))
      : model(piece(g('cyl', 0.055, 0.06, 1.35, 4), b, [0.14, 0.42, 0]));
    every(o, 2, (p, i) => put(kit, o, P, p, 0, { tilt: 0.06 * (h01(i) - 0.5), scale: [1, 0.96 + 0.12 * h01(i, 3), 1] }));
  },

  // carved stone: plinth, turned balusters, hand rail, pedestals
  balustrade(kit, o) {
    const st = stuff(o.color || '#dcd3bf', { rough: 0.8, grain: 'stone' }), ac = o.accent ? stuff(o.accent, { rough: 0.5, grain: 'stone', k: 0.5 }) : shade(st, 0.85);
    sweep(kit, o, coped(0, 0.36, 0, 0.16, 0.03, st, o.near ? 2 : 1));
    sweep(kit, o, o.near ? [...coped(-0.02, 0.38, 0.78, 0.94, 0.05, st, 3), ...facets([[0.38, 0.78], [-0.02, 0.78]], shade(st, 0.7))] : facets([[0, 0.78], [0, 0.94], [0.36, 0.94]], st));
    const prof = o.near ? [[0.085, 0.14], [0.085, 0.2], [0.05, 0.24], [0.095, 0.38], [0.085, 0.46], [0.045, 0.6], [0.055, 0.68], [0.085, 0.72], [0.085, 0.79]] : [[0.08, 0.14], [0.085, 0.42], [0.05, 0.62], [0.08, 0.79]];
    const B = model(piece(lathe(prof, o.near ? 7 : 4), st, [0.18, 0, 0]));
    every(o, 0.8, (p) => put(kit, o, B, p));
    const D = o.near ? model(piece(block(0.52, 1.04, 0.52, 0.03), st, [0.2, 0.52, 0]), piece(block(0.62, 0.1, 0.62, 0.03), st, [0.2, 1.07, 0]), piece(block(0.03, 0.5, 0.3, 0.012), ac, [-0.062, 0.52, 0]), piece(g('sph', 0.19, 10, 7), ac, [0.2, 1.27, 0]))
      : model(piece(block(0.55, 1.12, 0.55, 0), st, [0.2, 0.56, 0]), piece(g('sph', 0.19, 5, 3), ac, [0.2, 1.27, 0]));
    every(o, 8, (p) => put(kit, o, D, p));
  },

  // the causeway rail of a Khmer temple: a serpent's long stone body carried by blocks (the heads belong to the course)
  naga(kit, o) {
    const st = stuff(o.color || '#a4988a', { rough: 0.88, grain: 'stone' }), dk = shade(st, 0.78);
    sweep(kit, o, coped(0, 0.62, 0, 0.14, 0.03, dk, o.near ? 2 : 1));
    sweep(kit, o, tube(0.3, 0.74, 0.24, o.near ? 11 : 6, st), { scaleAt: null });
    if (o.near) { // a carved band of scales along the back
      sweep(kit, o, curve([[0.19, 0.945], [0.24, 0.99], [0.3, 1.005], [0.36, 0.99], [0.41, 0.945]], shade(st, 1.12)), { caps: false });
      const ring = model(piece(g('torus', 0.245, 0.028, 5, 12), dk, [0.3, 0.74, 0]));
      every(o, 1.2, (p) => put(kit, o, ring, p), 0.6);
    }
    const B = o.near ? model(piece(block(0.5, 0.4, 0.62, 0.035), st, [0.3, 0.33, 0]), piece(block(0.58, 0.07, 0.7, 0.02), dk, [0.3, 0.5, 0]), piece(block(0.03, 0.2, 0.36, 0.01), dk, [0.042, 0.33, 0])) : model(piece(block(0.5, 0.4, 0.62, 0), st, [0.3, 0.33, 0]));
    every(o, 2.4, (p, i) => put(kit, o, B, p, 0, { yaw: 0.04 * (h01(i) - 0.5) }));
    if (o.glow) sweep(kit, o, facets([[-0.012, 0.1], [-0.012, 0.135], [0.02, 0.135]], stuff(o.glow, { glow: 2.4, rough: 0.4 })), { caps: false });
  },

  // a field wall of rough stones
  drystone(kit, o) {
    const st = stuff(o.color || '#8f8878', { rough: 0.95, grain: 'stone' }), alt = [st, shade(st, 0.8), shade(st, 1.18), stuff('#7c7f6a', { rough: 1, grain: 'stone' })];
    sweep(kit, o, coped(0.06, 0.52, 0, 0.62, 0.06, shade(st, 0.62), 1), { caps: true });
    const R = o.near ? [0, 1, 2].map((i) => rock(i, 1)) : [rock(0, 0)];
    const lay = o.near ? [[0.1, 0.62], [0.32, 0.6], [0.54, 0.64], [0.74, 0.7]] : [[0.22, 1.3], [0.56, 1.3]];
    lay.forEach(([y, sp], r) => every(o, sp, (p, n) => {
      const s = (o.near ? 0.17 : 0.3) * (0.85 + 0.4 * h01(n, r + 3)), m = R[(n + r) % R.length];
      put(kit, o, model(...m.map((q) => ({ ...q, s: [alt[Math.floor(h01(n, r) * 4)]] }))), p, r === 3 ? 0.28 : 0.12, { lift: y, yaw: h01(n, 7) * 6, scale: [r === 3 ? s * 1.6 : s * 1.1, s * 0.75, s * 1.75] });
    }, r * 0.27));
  },

  // a street parapet: plinth, wall with sunk panels, coping, pillars
  parapet(kit, o) {
    const m = stuff(o.color || '#efe5d0', { rough: 0.72, grain: 'stone', k: 0.6 }), ac = stuff(o.accent || '#d8b25a', { rough: 0.55, grain: 'stone', k: 0.4 }), dk = shade(m, 0.72);
    sweep(kit, o, coped(-0.02, 0.44, 0, 0.18, 0.03, dk, 1));
    sweep(kit, o, facets([[0.04, 0.16], [0.04, 0.82]], m)); sweep(kit, o, facets([[0.38, 0.82], [0.38, 0.0]], m), { caps: false });
    sweep(kit, o, o.near ? [...coped(-0.04, 0.46, 0.84, 0.98, 0.05, m, 3), ...facets([[0.46, 0.84], [-0.04, 0.84]], dk)] : facets([[-0.03, 0.82], [-0.03, 0.98], [0.45, 0.98]], m));
    sweep(kit, o, facets([[0.04, 0.72], [0.018, 0.73], [0.018, 0.79], [0.04, 0.8]], ac), { caps: false });
    if (o.near) { // sunk panels between the pillars
      const F = model(piece(block(0.03, 0.05, 1.5, 0.008), dk, [0.035, 0.66, 0]), piece(block(0.03, 0.05, 1.5, 0.008), shade(m, 1.1), [0.035, 0.26, 0]), piece(block(0.03, 0.44, 0.05, 0.008), dk, [0.035, 0.46, -0.76]), piece(block(0.03, 0.44, 0.05, 0.008), shade(m, 1.1), [0.035, 0.46, 0.76]));
      every(o, 2, (p) => put(kit, o, F, p), 1);
    }
    const P = o.near ? model(piece(block(0.6, 1.1, 0.6, 0.03), m, [0.21, 0.55, 0]), piece(block(0.7, 0.1, 0.7, 0.03), dk, [0.21, 1.08, 0]), piece(block(0.62, 0.08, 0.62, 0.02), ac, [0.21, 0.86, 0]), piece(lathe([[0.3, 0], [0.26, 0.1], [0.14, 0.2], [0.07, 0.3], [0.001, 0.36]], 8), m, [0.21, 1.12, 0]))
      : model(piece(block(0.62, 1.14, 0.62, 0), m, [0.21, 0.57, 0]), piece(g('cone', 0.3, 0.34, 5), m, [0.21, 1.29, 0]));
    every(o, 8, (p) => put(kit, o, P, p));
  },

  // whitewashed guard stones of a mountain road, painted red at the head, with a pipe through them
  guardstones(kit, o) {
    const w = stuff(o.color || '#ece9df', { rough: 0.85, grain: 'stone' }), r = stuff(o.accent || '#cc3b30', { rough: 0.7, grain: 'stone', k: 0.6 }), pipe = stuff('#8d949a', { rough: 0.45, metal: 0.7, grain: 'metal' });
    const S = o.near ? model(piece(block(0.3, 0.86, 0.34, 0.035), w, [0.17, 0.36, 0]), piece(block(0.312, 0.2, 0.352, 0.035), r, [0.17, 0.63, 0]), piece(lathe([[0.215, 0], [0.19, 0.06], [0.12, 0.1], [0.001, 0.115]], 4), w, [0.17, 0.785, 0], [0, Math.PI / 4, 0]), piece(block(0.012, 0.09, 0.09, 0.004), stuff('#ffb43a', { rough: 0.2, glow: 0.6 }), [0.01, 0.42, 0]))
      : model(piece(block(0.3, 0.6, 0.34, 0), w, [0.17, 0.22, 0]), piece(block(0.31, 0.24, 0.35, 0), r, [0.17, 0.66, 0]));
    every(o, 1.8, (p, i) => put(kit, o, S, p, 0, { tilt: 0.05 * (h01(i) - 0.5), yaw: 0.08 * (h01(i, 2) - 0.5) }));
    for (const y of [0.28, 0.5]) sweep(kit, o, tube(0.17, y, 0.035, o.near ? 6 : 3, pipe));
    sweep(kit, o, coped(0.02, 0.36, 0, 0.08, 0.02, shade(w, 0.7), 1));
  },

  // sugar canes stuck in a nougat bar with icing on top, a liquorice rope between them
  candy(kit, o) {
    const no = stuff(o.color || '#ff9ccb', { rough: 0.35 }), ice = stuff('#fff8fb', { rough: 0.25 }), red = stuff(o.accent || '#ff3d6e', { rough: 0.22 }), rope = stuff('#7a4bd0', { rough: 0.3 });
    const wafer = stuff('#e9b06a', { rough: 0.7, grain: 'stone', k: 0.6 }), n = o.near;
    sweep(kit, o, [...facets([[0.02, 0], [0.02, 0.14]], wafer), ...facets([[0.02, 0.14], [0.02, 0.2]], ice), ...facets([[0.02, 0.2], [0.02, 0.36]], no), ...facets([[0.48, 0.42], [0.48, 0]], no)]);
    sweep(kit, o, curve(n ? [[-0.015, 0.31], [-0.045, 0.36], [-0.03, 0.43], [0.05, 0.49], [0.25, 0.52], [0.45, 0.49], [0.53, 0.43], [0.54, 0.36], [0.5, 0.31]] : [[-0.03, 0.31], [0.0, 0.47], [0.25, 0.52], [0.5, 0.47], [0.53, 0.31]], ice), { caps: true });
    if (n) every(o, 0.55, (p, i) => put(kit, o, DRIP(ice), p, -0.02, { lift: 0.32, scale: [1, 0.5 + 1.2 * h01(i, 3), 0.7 + 0.6 * h01(i)] }));
    const C = cane(n, ice, red), D = model(piece(lathe([[0.17, 0], [0.165, 0.08], [0.12, 0.17], [0.05, 0.21], [0.001, 0.22]], n ? 10 : 5), stuff('#ffffff', { rough: 0.3 }), [0.25, 0.5, 0]));
    const drops = ['#ff5f9e', '#37b6ff', '#ffc928', '#4fd66a', '#a477ff', '#ff8a2a'].map((c) => stuff(c, { rough: 0.3 }));
    every(o, 4, (p) => put(kit, o, C, p));
    every(o, 4, (p, i) => put(kit, o, model(...D.map((q) => ({ ...q, s: [drops[mod(i, 6)]] }))), p), 2);
    for (const y of [0.98]) sweep(kit, o, tube(0.25, y, 0.045, n ? 7 : 4, rope), { lift: (k) => -0.16 * Math.abs(Math.sin((k * o.tr.step * Math.PI) / 4)), stuffAt: (k, s) => (k & 1 ? s : shade(s, 1.25)) });
  },

  // glass wall in a metal foot with a light line along the top
  glass(kit, o) {
    const met = stuff('#30386e', { rough: 0.3, metal: 0.75, grain: 'metal', k: 0.5 }), gl = stuff(o.glow || '#7ff0ff', { glow: 3, rough: 0.3 }), pane = stuff(o.color || '#5ad8ff', { rough: 0.06, glow: 0.12 }), hi = shade(met, 1.5);
    sweep(kit, o, [...facets([[-0.01, 0], [-0.01, 0.12], [0.07, 0.24], [0.33, 0.24], [0.4, 0.12], [0.4, 0]], [met, hi, met, met, met])]);
    sweep(kit, o, facets([[-0.018, 0.045], [-0.018, 0.085]], gl), { caps: false });
    sweep(o.clear || kit, o, facets([[0.17, 0.24], [0.17, 0.96]], pane), { caps: false });
    sweep(kit, o, o.near ? tube(0.18, 0.99, 0.045, 7, met) : facets([[0.14, 0.95], [0.14, 1.03], [0.22, 1.03]], met));
    sweep(kit, o, facets([[0.13, 0.985], [0.145, 1.022], [0.18, 1.038], [0.215, 1.022]], gl), { caps: false });
    const P = model(piece(block(0.1, 0.84, 0.07, 0.015), met, [0.19, 0.55, 0]), ...(o.near ? [piece(block(0.2, 0.1, 0.16, 0.02), hi, [0.18, 0.28, 0]), piece(block(0.015, 0.4, 0.02, 0.004), gl, [0.132, 0.55, 0])] : []));
    every(o, 4, (p) => put(kit, o, P, p));
  },

  // posts with a sagging rope
  rope(kit, o) {
    const w = stuff(o.color || '#8a6a48', { rough: 0.85, grain: 'wood' }), r = stuff(o.accent || '#d9c096', { rough: 0.95, grain: 'wood' });
    const P = o.near ? model(piece(g('cyl', 0.09, 0.11, 1.35, 9), w, [0.14, 0.4, 0]), piece(g('sph', 0.115, 9, 6), shade(w, 1.2), [0.14, 1.08, 0], [0, 0, 0], [1, 0.7, 1]), ...[0.52, 0.93].map((y) => piece(g('torus', 0.1, 0.03, 5, 10), r, [0.14, y, 0], [Math.PI / 2, 0, 0]))) : model(piece(g('cyl', 0.09, 0.11, 1.4, 5), w, [0.14, 0.42, 0]));
    every(o, 4, (p) => put(kit, o, P, p));
    for (const y of [0.52, 0.93]) sweep(kit, o, tube(0.14, y, 0.035, o.near ? 6 : 3, r), { lift: (k) => -0.17 * Math.abs(Math.sin((k * o.tr.step * Math.PI) / 4)) });
  },

  none() {},
};

function lantern(near, glow) {
  const frame = stuff('#3a2a1c', { rough: 0.7 }), lamp = stuff(glow, { glow: 2.6, rough: 0.4 });
  return near ? model(piece(g('cyl', 0.1, 0.12, 0.03, 6), frame, [0, 0.02, 0]), piece(lathe([[0.05, 0.03], [0.1, 0.09], [0.11, 0.17], [0.085, 0.25], [0.04, 0.28]], 8), lamp), piece(g('cone', 0.16, 0.1, 6), frame, [0, 0.33, 0]), piece(g('torus', 0.04, 0.01, 4, 8), frame, [0, 0.41, 0]))
    : model(piece(g('cone', 0.13, 0.3, 4), lamp, [0, 0.16, 0]));
}
const rocks = new Map();
function rock(i, detail) {
  const key = i + '|' + detail;
  if (!rocks.has(key)) {
    const q = piece(detail ? g('sph', 1, 6, 4) : g('sph', 1, 4, 3), stuff('#888888', { grain: 'stone' }));
    for (let j = 0; j < q.pos.length; j += 3) { const a = q.pos, k = 0.82 + 0.3 * Math.sin(a[j] * 2.7 + i * 2 + a[j + 1] * 3.1) * Math.cos(a[j + 2] * 2.9 + i); a[j] *= k; a[j + 1] *= k; a[j + 2] *= k; }
    rocks.set(key, [q]);
  }
  return rocks.get(key);
}
const DRIP = (s) => [piece(lathe([[0.001, -0.17], [0.055, -0.14], [0.075, -0.07], [0.07, 0.02], [0.02, 0.06]], 6), s)];
function cane(near, white, red) { // striped by building it from short bent bits in turn
  const pts = []; for (let i = 0; i <= 6; i++) pts.push([0.25, 0.4 + i * 0.13, 0]);
  for (let i = 1; i <= 7; i++) { const a = (i / 7) * Math.PI * 1.08; pts.push([0.25, 1.18 + Math.sin(a) * 0.2, 0.2 - Math.cos(a) * 0.2]); }
  const out = [], n = pts.length - 1;
  if (!near) return model(piece(bent(pts, 0.065, 8, 4), stuff('#ff8fa9', { rough: 0.25 })));
  for (let i = 0; i < n; i++) out.push(piece(bent([pts[i], pts[i].map((v, j) => (v + pts[i + 1][j]) / 2), pts[i + 1]], 0.07, 1, 7), i % 2 ? red : white));
  return model(...out);
}
