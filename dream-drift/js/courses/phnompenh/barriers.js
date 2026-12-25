// courses/phnompenh/barriers.js — what stands along the streets of the capital, as barrier types of the road kit (track/road/barriers.js
// says how they work): the maroon posts with chains at the palace, clipped hedges, the white fences of the ministries, both bridge railings.
import { BARRIERS } from '../../track/road/barriers.js';
import { stuff, shade, facets, tube, coped, piece, model, block, g, lathe } from '../../track/road/sweep.js';
import { mod } from '../../engine/util.js';
import * as THREE from 'three';

function every(o, metres, fn, phase = 0) {
  const { tr, k0, k1 } = o, n0 = Math.ceil((k0 * tr.step - phase) / metres), n1 = Math.floor((k1 * tr.step - phase) / metres);
  for (let n = n0; n <= n1; n++) { const p = (n * metres + phase) / tr.step; if (p >= k0 && p < k1) fn(p, n); }
}
const sweep = (kit, o, runs, extra = {}) => kit.sweep(runs, o.k0, o.k1, o.side, { at: o.at, every: o.near ? 1 : 3, ...extra });
const put = (kit, o, tpl, p, d = 0, extra = {}) => kit.put(tpl, p, o.side, o.at(mod(Math.round(p), o.tr.N)) + d, extra);
const cubes = new Map(), cube = (w, h, d) => { const k = `${w},${h},${d}`; if (!cubes.has(k)) cubes.set(k, new THREE.BoxGeometry(w, h, d)); return cubes.get(k); }; // 12 triangles; block() has 44 even without a bevel
const bar = (y0, y1, r, x, s, z = 0, tip = 0.1) => piece(lathe(tip ? [[r, 0], [r, y1 - y0], [0.001, y1 - y0 + tip]] : [[r, 0], [r, y1 - y0]], 4), s, [x, y0, z], [0, Math.PI / 4, 0]); // a thin upright: no bevel, nobody sees one on 35 mm
const kerb = (kit, o, c = '#f1eee6', w = 0.34, h = 0.2) => sweep(kit, o, coped(-0.04, w, 0, h, 0.03, stuff(c, { rough: 0.85, grain: 'stone' }), o.near ? 2 : 0));

Object.assign(BARRIERS, {
  // palace front: maroon posts with gold rings and caps, one thin chain, a white kerb
  pp_posts(kit, o) {
    const m = stuff('#6a2a26', { rough: 0.45 }), au = stuff('#d9a441', { rough: 0.35, metal: 0.55, grain: 'metal', k: 0.4 }), ch = stuff('#c9b68a', { rough: 0.5, metal: 0.4, grain: 'metal' });
    kerb(kit, o);
    const P = o.near ? model(piece(lathe([[0.11, 0], [0.085, 0.08], [0.075, 0.74], [0.09, 0.78]], 10), m, [0.16, 0.18, 0]), ...[0.2, 0.62].map((y) => piece(g('cyl', 0.1, 0.1, 0.05, 10), au, [0.16, 0.18 + y, 0])), piece(lathe([[0.1, 0], [0.12, 0.04], [0.08, 0.1], [0.05, 0.17], [0.001, 0.24]], 10), au, [0.16, 0.96, 0]))
      : model(piece(g('cyl', 0.085, 0.1, 0.8, 5), m, [0.16, 0.56, 0]), piece(g('cone', 0.12, 0.24, 5), au, [0.16, 1.08, 0]));
    every(o, 2.5, (p) => put(kit, o, P, p));
    sweep(kit, o, tube(0.16, 0.78, 0.022, o.near ? 5 : 3, ch), { lift: (k) => -0.2 * Math.abs(Math.sin((k * o.tr.step * Math.PI) / 2.5)) });
  },
  // planting strip: a stone edge; the hedge itself is planted by the course
  pp_kerb(kit, o) { kerb(kit, o, o.color || '#c9c4b8', 0.4, 0.34); },
  // ministry fence: concrete posts with lotus caps, bars between, a low wall
  pp_fence(kit, o) {
    const w = stuff(o.color || '#f2ede0', { rough: 0.8, grain: 'stone' }), au = stuff('#b98a45', { rough: 0.5 });
    sweep(kit, o, coped(0, 0.3, 0, 0.42, 0.03, w, o.near ? 1 : 0)); for (const y of [0.56, 1.12]) sweep(kit, o, tube(0.15, y, 0.026, o.near ? 4 : 3, w));
    if (o.near) { const B = model(bar(0.42, 1.15, 0.026, 0.15, w)); every(o, 0.24, (p) => put(kit, o, B, p)); }
    const P = o.near ? model(piece(cube(0.34, 1.3, 0.34), w, [0.15, 0.65, 0]), piece(cube(0.42, 0.07, 0.42), w, [0.15, 1.33, 0]), piece(lathe([[0.1, 0], [0.16, 0.08], [0.13, 0.18], [0.04, 0.29], [0.001, 0.33]], 8), au, [0.15, 1.36, 0])) : model(piece(cube(0.36, 1.36, 0.36), w, [0.15, 0.68, 0]), piece(g('cone', 0.15, 0.3, 5), au, [0.15, 1.5, 0]));
    every(o, 2.4, (p) => put(kit, o, P, p));
  },
  // what every roundabout and roadwork of the city is lined with: hollow plastic blocks, red and white by turns, a rib between two grooves
  pp_plastic(kit, o) {
    const C = [stuff('#d23a2a', { rough: 0.5, k: 0.5 }), stuff('#f1efe8', { rough: 0.5, k: 0.5 })].map((s) => (o.near
      ? model(piece(block(0.46, 0.26, 1.0, 0.05), s, [0.3, 0.14, 0]), piece(cube(0.34, 0.24, 0.98), s, [0.3, 0.36, 0]), piece(block(0.27, 0.36, 0.94, 0.05), s, [0.3, 0.62, 0]), piece(cube(0.17, 0.09, 0.5), s, [0.3, 0.83, 0]), piece(cube(0.29, 0.035, 0.7), shade(s, 0.62), [0.3, 0.6, 0]))
      : model(piece(cube(0.36, 0.84, 1.0), s, [0.3, 0.42, 0]))));
    kerb(kit, o, '#c9c4b8', 0.06, 0.12); every(o, 1.12, (p, n) => put(kit, o, C[mod(n, 2)], p, 0.02 + 0.03 * (mod(n * 7, 5) / 5), { yaw: (mod(n * 13, 7) - 3) * 0.018 }));
  },
  // south bridge: worn grey-white railing on a concrete kerb
  pp_rail(kit, o) {
    const c = stuff('#bdb7aa', { rough: 0.9, grain: 'stone' }), s = stuff(o.color || '#dcdad2', { rough: 0.55, metal: 0.2, grain: 'metal' });
    sweep(kit, o, coped(0, 0.36, 0, 0.26, 0.03, c, o.near ? 1 : 0)); for (const y of [0.5, 1.12]) sweep(kit, o, tube(0.18, y, y > 1 ? 0.055 : 0.03, o.near ? 6 : 3, s));
    const B = model(bar(0.5, 1.12, 0.029, 0.18, s, 0, 0)), P = model(piece(cube(0.14, 0.95, 0.16), s, [0.18, 0.68, 0]));
    if (o.near) every(o, 0.32, (p) => put(kit, o, B, p)); every(o, 2.4, (p) => put(kit, o, P, p));
  },
  // north bridge: white railing with a ring and a diamond in every bay
  pp_ring(kit, o) {
    const c = stuff('#b9bcbd', { rough: 0.9, grain: 'stone' }), s = stuff(o.color || '#f4f4f0', { rough: 0.45, grain: 'metal', k: 0.4 });
    sweep(kit, o, coped(0, 0.36, 0, 0.26, 0.03, c, o.near ? 1 : 0)); for (const y of [0.42, 1.14]) sweep(kit, o, tube(0.18, y, y > 1 ? 0.06 : 0.035, o.near ? 6 : 3, s));
    const P = model(piece(cube(0.13, 0.96, 0.13), s, [0.18, 0.7, 0])); every(o, 2.4, (p) => put(kit, o, P, p));
    if (o.near) {
      const R = model(piece(g('torus', 0.24, 0.026, 4, 12), s, [0.18, 0.78, 0], [0, Math.PI / 2, 0]), bar(0.47, 1.09, 0.022, 0.18, s, -0.3, 0), bar(0.47, 1.09, 0.022, 0.18, s, 0.3, 0));
      const D = model(...[1, -1].flatMap((a) => [1, -1].map((b) => piece(cube(0.03, 0.36, 0.035), s, [0.18, 0.78 + a * 0.125, b * 0.125], [(a * b * Math.PI) / 4, 0, 0]))), bar(0.47, 1.09, 0.022, 0.18, s, -0.3, 0), bar(0.47, 1.09, 0.022, 0.18, s, 0.3, 0));
      every(o, 1.2, (p, n) => put(kit, o, n & 1 ? R : D, p), 0.6);
    }
  },
});
void shade; void facets;
