// track/gate.js — the start / finish gate over the road: a structure in the style of the course, the course's name in solid
// letters on both sides, big screens, starting lamps and flags on lines.
//   startGate(track, { theme, pillar, accent, banner, text, lights, height, glowK }) → group 'gate'
//     theme: race | candy | wood | shell | tech | temple | city | hill | bamboo (default: the course's own)
//     group.userData.setLights(n): 0 dark · 1, 2, 3 that many red lamps · 4 all green (the screens follow: 3, 2, 1, GO!)
//     group.userData.update(dt) moves the flags and screens (it also runs by itself when nobody calls it)
import * as THREE from 'three';
import { preload } from '../engine/assets.js';
import { canvasTexture } from '../engine/util.js';
import { Assembly, bent, block, g, kitMaterial, lathe, model, piece, shade, stuff } from './road/sweep.js';
import { LETTER_FILE, lettersReady, word } from './road/letters.js';
import { patchable } from './road/surface.js';

const THEMES = { candy: 'candy', forest: 'wood', coral: 'shell', galaxy: 'tech', angkor: 'temple', phnompenh: 'city', bokor: 'hill', battambang: 'bamboo' };
const P = piece, PI = Math.PI;
const pole = (a, b, r, s, n = 8) => { // a round bar from a to b
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = d.length(), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return P(g('cyl', r, r, 1, n), s, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [q.x, q.y, q.z], [1, l, 1]);
};
const both = (tpl) => [...tpl, ...tpl.map((q) => q)]; void both;
const ring = (r, t, y, s, n = 20) => P(g('torus', r, t, 7, n), s, [0, y, 0], [PI / 2, 0, 0]);
const rnd = (i, k = 1) => { const s = Math.sin(i * 91.7 + k * 47.3) * 4375.85; return s - Math.floor(s); };

// a lattice tower or beam: four chords, struts and diagonals; along y from 0 to len, w × d across
function lattice(w, d, len, bays, r, s, s2 = s) {
  const x = w / 2, z = d / 2, C = [[-x, -z], [x, -z], [x, z], [-x, z]], out = C.map(([a, b]) => pole([a, 0, b], [a, len, b], r, s, 8)), h = len / bays;
  for (let i = 0; i <= bays; i++) for (let j = 0; j < 4; j++) {
    const a = C[j], b = C[(j + 1) % 4]; out.push(pole([a[0], i * h, a[1]], [b[0], i * h, b[1]], r * 0.55, s2, 6));
    if (i < bays) out.push((i + j) & 1 ? pole([a[0], i * h, a[1]], [b[0], (i + 1) * h, b[1]], r * 0.5, s2, 6) : pole([b[0], i * h, b[1]], [a[0], (i + 1) * h, a[1]], r * 0.5, s2, 6));
  }
  return out;
}

// ---- the themes. Each builds its pillars and beam into A (x across, y up, z along the road; the pillars stand at ±W) and says
// where the name board goes: { y (middle), h, w (width), z (half thickness), depth }
const BUILD = {
  race(A, { W, H, c }) {
    const steel = stuff('#d9dee6', { rough: 0.35, metal: 0.8, grain: 'metal', k: 0.6 }), foot = stuff(c.pillar, { rough: 0.6, grain: 'stone', k: 0.4 }), ac = stuff(c.accent, { rough: 0.35 });
    for (const s of [-1, 1]) A.add(model(...lattice(1.5, 1.5, H + 1.6, 7, 0.1, steel), P(block(2.5, 1, 2.5, 0.12), foot, [0, 0.4, 0]), P(block(1.9, 0.3, 1.9, 0.08), ac, [0, H + 1.7, 0])), { pos: [s * W, 0, 0] });
    A.add(lattice(1.3, 1.3, W * 2, 16, 0.09, steel), { pos: [W, H + 0.9, 0], rot: [0, 0, PI / 2] });
  },

  candy(A, { W, H, c }) {
    const white = stuff('#fffafc', { rough: 0.22 }), red = stuff(c.accent, { rough: 0.2 }), ice = stuff('#ffffff', { rough: 0.3 }), wafer = stuff('#e2a45c', { rough: 0.75, grain: 'stone' }), choc = stuff('#6b3b24', { rough: 0.3 });
    // one giant striped cane bent over the whole road
    const pt = (t) => { const a = PI * t, k = 0.62; return [-Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** k * W, Math.sin(a) ** k * (H + 3.6), 0]; };
    const n = 46; for (let i = 0; i < n; i++) A.add([P(bent([pt(i / n), pt((i + 0.5) / n), pt((i + 1) / n)].map((q) => [q[0], q[1], q[2]]), 0.78, 3, 14), i & 1 ? red : white)]);
    const drops = ['#ff5f9e', '#37b6ff', '#ffc928', '#4fd66a', '#a477ff', '#ff8a2a'].map((q) => stuff(q, { rough: 0.28 }));
    for (const s of [-1, 1]) {
      // a cupcake at the foot, lollipops beside it
      A.add(model(P(lathe([[1.35, 0], [1.5, 0.3], [1.75, 1.05], [1.6, 1.12]], 22), wafer), P(lathe([[1.55, 1.0], [1.95, 1.12], [1.98, 1.4], [1.7, 1.6], [1.55, 1.62], [1.6, 1.85], [1.35, 2.1], [1.0, 2.25], [0.7, 2.3]], 22), ice)), { pos: [s * W, 0, 0] });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; A.add([P(g('sph', 0.17, 9, 6), drops[i % 6])], { pos: [s * W + Math.cos(a) * 1.78, 1.6 + 0.08 * Math.sin(i * 3), Math.sin(a) * 1.78] }); }
      for (const [x, y, r, z, k] of [[2.6, 5.4, 1.25, 1.2, 0], [3.4, 3.7, 0.9, -1.1, 1], [2.3, 3.0, 0.7, 2.6, 2]]) {
        const C1 = drops[(k * 2 + (s > 0 ? 1 : 0)) % 6], T = [pole([0, 0, 0], [0, y, 0], 0.09, white), P(g('cyl', r, r, 0.34, 26), ice, [0, y, 0], [PI / 2, 0, 0])];
        for (let i = 0; i < 4; i++) T.push(P(g('torus', r * (0.97 - i * 0.24), r * 0.1, 7, 26), i & 1 ? ice : C1, [0, y, 0], [0, 0, 0], [1, 1, 1.9]));
        T.push(P(g('sph', r * 0.14, 8, 6), C1, [0, y, 0], [0, 0, 0], [1, 1, 1.9]));
        A.add(T, { pos: [s * (W + x - 1), 0, z], rot: [0, s * 0.25, 0] });
      }
    }
    // the board: a chocolate-dipped wafer hanging from the cane, icing running down it
    const bw = W * 1.62, y0 = H - 0.55, bh = 3.3;
    A.add(model(P(block(bw, bh, 0.7, 0.18), wafer), P(block(bw - 0.5, bh - 0.5, 0.84, 0.1), stuff(c.banner, { rough: 0.35 }))), { pos: [0, y0, 0] });
    A.add([P(block(bw + 0.35, 0.55, 1.05, 0.24), ice)], { pos: [0, y0 + bh / 2 + 0.05, 0] });
    for (let i = 0; i < 27; i++) for (const s of [-1, 1]) A.add([P(lathe([[0.001, -0.5], [0.17, -0.4], [0.22, -0.2], [0.2, 0.1]], 8), ice)], { pos: [((i + 0.5) / 27 - 0.5) * bw, y0 + bh / 2, s * 0.44], scale: [1.35, 0.5 + 1.1 * rnd(i, s), 0.7] });
    for (let i = 0; i < 9; i++) A.add([P(g('sph', 0.3, 12, 8), drops[i % 6])], { pos: [((i + 0.5) / 9 - 0.5) * bw * 0.96, y0 + bh / 2 + 0.42, 0], scale: [1, 0.85, 1] });
    for (const x of [-0.34, 0.34]) A.add([pole([bw * x, y0 + bh / 2, 0], [bw * x, H + 3.2, 0], 0.08, choc)]);
    return { y: y0 - 0.12, h: 1.85, w: bw - 1.8, z: 0.44, side: '#ff5fa2', face: '#ffffff' };
  },

  wood(A, { W, H, c }) {
    const bark = stuff('#7b5538', { rough: 0.95, grain: 'wood' }), dk = stuff('#553822', { rough: 0.95, grain: 'wood' }), plank = stuff('#a97a4c', { rough: 0.85, grain: 'wood' }), moss = stuff('#5f8a3c', { rough: 1, grain: 'stone' }), cap = stuff('#d9482f', { rough: 0.35 }), stem = stuff('#f1e3c8', { rough: 0.7 }), dot = stuff('#fff6e2', { rough: 0.5 }), glowS = stuff(c.lights, { glow: 2.6 }), rope = stuff('#c9a66b', { rough: 0.95, grain: 'wood' });
    for (const s of [-1, 1]) {
      // three trunks twisted round each other, leaning in over the road
      for (let j = 0; j < 3; j++) {
        const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = t * 4.2 + (j * PI * 2) / 3; pts.push([s * (W + 0.35 - t * t * 1.6) + Math.cos(a) * (0.62 - t * 0.2), t * (H + 3.2) - 0.4, Math.sin(a) * (0.62 - t * 0.2)]); }
        A.add([P(bent(pts, 0.52 - j * 0.06, 22, 9), j === 1 ? dk : bark)]);
        // roots
        const a0 = (j * PI * 2) / 3 + 0.6; A.add([P(bent([[Math.cos(a0) * 0.5, 0.9, Math.sin(a0) * 0.5], [Math.cos(a0) * 1.1, 0.35, Math.sin(a0) * 1.1], [Math.cos(a0) * 2.1, -0.2, Math.sin(a0) * 2.0]], 0.27, 6, 7), bark)], { pos: [s * W + s * 0.35, 0, 0] });
      }
      // toadstools
      for (const [x, z, k] of [[-1.7, -1.3, 1.1], [-1.2, -2.2, 0.65], [1.6, -1.8, 0.8], [-1.6, 1.5, 0.75], [1.3, 1.9, 1.05]]) {
        const T = [P(lathe([[0.26, 0], [0.19, 0.4], [0.17, 0.9], [0.2, 1.0]], 10), stem), P(lathe([[0.001, 0.86], [0.3, 0.84], [0.78, 0.88], [0.8, 0.98], [0.66, 1.25], [0.36, 1.45], [0.001, 1.52]], 16), cap)];
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, q = i % 2 ? 0.62 : 0.42; T.push(P(g('sph', 0.1, 7, 5), dot, [Math.cos(a) * q, i % 2 ? 1.27 : 1.42, Math.sin(a) * q], [0, 0, 0], [1, 0.5, 1])); }
        A.add(T, { pos: [s * (W + x * 0.8 + 0.4), 0, z], scale: k * 1.25, rot: [0, x, 0.08] });
      }
      for (let i = 0; i < 5; i++) A.add([P(g('sph', 0.5, 8, 6), moss)], { pos: [s * (W + 0.35 - i * 0.16), 1 + i * 2.1, (i & 1 ? 0.5 : -0.5)], scale: [1.1, 0.5, 0.7] });
    }
    // the crossing log, wrapped with rope and lanterns
    A.add([P(bent([[-W - 1.6, H + 1.4, 0], [-W * 0.5, H + 2.0, 0], [0, H + 2.15, 0], [W * 0.5, H + 2.0, 0], [W + 1.6, H + 1.4, 0]], 0.55, 24, 11), bark)]);
    for (const s of [-1, 1]) A.add([P(g('cyl', 0.5, 0.5, 0.06, 14), stuff('#dcb782', { rough: 0.8, grain: 'wood' }))], { pos: [s * (W + 1.62), H + 1.4, 0], rot: [0, 0, PI / 2] });
    for (let i = 0; i < 9; i++) A.add([P(g('sph', 0.62, 9, 6), moss)], { pos: [(i / 8 - 0.5) * W * 1.9, H + 2.45 - Math.abs(i / 8 - 0.5) * 0.9, 0.1 * (i % 3) - 0.1], scale: [1.5, 0.35, 0.85] });
    const bw = W * 1.5, bh = 2.9, y0 = H - 0.65;
    for (let i = 0; i < 3; i++) A.add([P(block(bw + (i - 1) * 0.6, bh / 3 - 0.05, 0.34, 0.06), i === 1 ? shade(plank, 0.86) : plank)], { pos: [(i - 1) * 0.2, y0 + (i - 1) * (bh / 3), 0], rot: [0, 0, (i - 1) * 0.006] });
    for (const x of [-0.42, 0.42]) A.add(model(P(block(0.34, bh + 0.5, 0.5, 0.06), dk), P(g('torus', 0.6, 0.07, 6, 14), rope, [0, bh / 2 + 1.15, 0], [0, PI / 2, 0]), pole([0, bh / 2, 0], [0, bh / 2 + 0.7, 0], 0.08, rope)), { pos: [bw * x, y0, 0] });
    for (const x of [-0.94, -0.82, 0.82, 0.94]) for (const z of [0]) A.add(model(pole([0, 0.6, 0], [0, 1.9, 0], 0.03, rope, 5), P(g('cone', 0.42, 0.3, 8), dk, [0, 0.62, 0]), P(lathe([[0.16, -0.5], [0.34, -0.3], [0.37, 0.05], [0.28, 0.42], [0.1, 0.5]], 12), glowS), P(g('cyl', 0.2, 0.16, 0.1, 8), dk, [0, -0.52, 0])), { pos: [x * W, H + 0.1 + rnd(x * 9) * 0.5, z] });
    return { y: y0, h: 1.7, w: bw - 2.6, z: 0.2, face: c.lights, side: '#5b3417', glow: 0.35 };
  },

  shell(A, { W, H, c }) {
    const st = stuff(c.pillar, { rough: 0.7, grain: 'stone' }), gold = stuff('#e8b54a', { rough: 0.3, metal: 0.8 }), pearl = stuff('#fdf3f6', { rough: 0.12, metal: 0.1 }), shell = stuff('#ffc9b8', { rough: 0.45, grain: 'stone', k: 0.4 }), cor = ['#ff6f7d', '#ff9e4a', '#ff5fb0'].map((q) => stuff(q, { rough: 0.7, grain: 'stone', k: 0.6 }));
    for (const s of [-1, 1]) {
      A.add(model(P(lathe([[1.7, 0], [1.7, 0.4], [1.45, 0.55], [1.5, 0.8], [1.15, 1.05], [0.95, 1.2]], 20), st), P(lathe([[0.95, H - 0.2], [1.25, H + 0.1], [1.2, H + 0.35], [1.6, H + 0.8], [1.65, H + 1.05], [1.2, H + 1.1]], 20), st), P(lathe([[1.0, 0.98], [1.18, 1.08], [1.0, 1.18]], 20), gold), P(lathe([[0.99, H - 0.3], [1.16, H - 0.2], [0.99, H - 0.1]], 20), gold)), { pos: [s * W, 0, 0] });
      // the shaft: eight ribs winding upwards like a sea snail
      for (let j = 0; j < 8; j++) { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10, a = t * 3.4 * s + (j / 8) * PI * 2; p.push([Math.cos(a) * (0.62 - 0.12 * Math.sin(t * PI)), 1.05 + t * (H - 1.25), Math.sin(a) * (0.62 - 0.12 * Math.sin(t * PI))]); } A.add([P(bent(p, 0.33, 20, 6), j & 1 ? st : shell)], { pos: [s * W, 0, 0] }); }
      // a scallop on top holding a pearl
      for (let j = -5; j <= 5; j++) { const a = j * 0.23; A.add([P(g('sph', 0.5, 8, 6), j & 1 ? shell : shade(shell, 0.86), [0, 1.05, 0], [0, 0, 0], [0.42, 2.1, 0.4])], { pos: [s * W, H + 1.05, 0.35], rot: [-0.25, 0, a] }); }
      A.add([P(g('sph', 0.72, 20, 14), pearl)], { pos: [s * W, H + 1.65, -0.25] });
      // corals round the foot
      for (let j = 0; j < 6; j++) { const a = j * 1.05 + 0.4, r = 1.9 + 0.5 * rnd(j, s), S1 = cor[j % 3], B = []; const grow = (x, y, z, dx, dy, dz, l, q, n) => { const e = [x + dx * l, y + dy * l, z + dz * l]; B.push(P(bent([[x, y, z], [x + dx * l * 0.5 + 0.05, y + dy * l * 0.5, z + dz * l * 0.5], e], q, 3, 6), S1), P(g('sph', q * 1.12, 6, 5), S1, e)); if (n) for (const t of [-0.6, 0.55]) { const ca = Math.cos(t), sa = Math.sin(t); grow(...e, dx * ca - dy * sa, dy * ca + Math.abs(dx * sa), dz + t * 0.4, l * 0.72, q * 0.75, n - 1); } }; grow(0, -0.1, 0, 0.1 * Math.cos(j), 0.95, 0.1, 0.75, 0.14, 2); A.add(B, { pos: [s * W + Math.cos(a) * r, 0, Math.sin(a) * r], rot: [0, a, 0], scale: 0.9 + 0.5 * rnd(j) }); }
    }
    const bw = W * 1.72, bh = 2.7, y0 = H - 0.5;
    A.add(model(P(block(bw, bh, 0.5, 0.14), stuff(c.banner, { rough: 0.25 })), ...[-1, 1].flatMap((s) => [P(g('cyl', 0.17, 0.17, bw + 0.3, 10), gold, [0, s * (bh / 2 + 0.02), 0], [0, 0, PI / 2])])), { pos: [0, y0, 0] });
    for (let i = 0; i < 19; i++) for (const s of [-1, 1]) A.add([P(g('sph', 0.17, 9, 7), pearl)], { pos: [(i / 18 - 0.5) * (bw - 0.4), y0 + s * (bh / 2 - 0.2), 0], scale: [1, 1, 1.9] });
    // waves rolling along the top
    for (let i = 0; i < 13; i++) { const q = []; for (let j = 0; j <= 9; j++) { const a = -0.4 + j * 0.52, r = 0.62 - j * 0.055; q.push([Math.cos(a) * r, Math.sin(a) * r, 0]); } A.add([P(bent(q, 0.15, 14, 6), stuff(i & 1 ? c.accent : '#eafffd', { rough: 0.25 }))], { pos: [(i / 12 - 0.5) * (bw - 1.2), y0 + bh / 2 + 0.5, 0], scale: [1, 1, 2] }); }
    return { y: y0, h: 1.65, w: bw - 2.2, z: 0.26, face: '#ffffff', side: '#1aa7a0' };
  },

  tech(A, { W, H, c }) {
    const hull = stuff('#cfd6f5', { rough: 0.25, metal: 0.65, grain: 'metal', k: 0.4 }), dk = stuff(c.pillar, { rough: 0.3, metal: 0.7, grain: 'metal', k: 0.5 }), li = stuff(c.accent, { glow: 3.2 }), gold = stuff(c.lights, { glow: 2.6 });
    for (const s of [-1, 1]) {
      A.add(model(P(block(2.2, 1.0, 3.6, 0.3), dk, [0, 0.3, 0]), P(block(1.1, 7.4, 2.3, 0.3), hull, [0.15 * s, 4.2, 0], [0, 0, s * 0.07]), P(block(1.3, 5.6, 1.3, 0.25), dk, [0.0, 4.6, 0], [0, 0, s * 0.07]), P(block(0.9, 4.6, 1.7, 0.25), hull, [-0.75 * s, H + 1.0, 0], [0, 0, s * 0.42]), P(block(0.12, 6.2, 0.16, 0.03), li, [-0.62 * s, 4.2, -0.75], [0, 0, s * 0.07]), P(block(0.12, 6.2, 0.16, 0.03), li, [-0.62 * s, 4.2, 0.75], [0, 0, s * 0.07]), P(block(0.7, 0.14, 3.8, 0.04), li, [0, 0.82, 0])), { pos: [s * W, 0, 0] });
      for (let i = 0; i < 3; i++) A.add([P(g('torus', 1.75 - i * 0.22, 0.09, 8, 40), i === 1 ? gold : li)], { pos: [s * W, 3.0 + i * 1.7, 0], rot: [PI / 2 + 0.16, 0, 0] });
    }
    // two half rings of light over everything
    const arc = (r, h, z) => { const p = []; for (let i = 0; i <= 20; i++) { const a = PI * (i / 20); p.push([-Math.cos(a) * r, H + 0.6 + Math.sin(a) * h, z]); } return p; };
    for (const z of [-0.95, 0.95]) A.add(model(P(bent(arc(W - 1.1, 4.4, z), 0.2, 44, 8), hull), P(bent(arc(W - 1.4, 4.15, z), 0.09, 44, 6), li)));
    for (let i = 1; i < 10; i++) { const a = PI * (i / 10); A.add([pole([-Math.cos(a) * (W - 1.1), H + 0.6 + Math.sin(a) * 4.4, -0.95], [-Math.cos(a) * (W - 1.1), H + 0.6 + Math.sin(a) * 4.4, 0.95], 0.1, hull, 6)]); }
    const star = (r) => { const o = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 + PI / 2; o.push(P(g('cone', r * 0.4, r, 4), gold, [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0], [0, 0, a - PI / 2], [1, 1, 0.55])); } return [...o, P(g('sph', r * 0.42, 10, 8), gold, [0, 0, 0], [0, 0, 0], [1, 1, 0.6])]; };
    A.add(star(1.25), { pos: [0, H + 5.0, 0] });
    const bw = W * 1.66, bh = 2.7, y0 = H - 0.35;
    A.add(model(P(block(bw, bh, 0.5, 0.2), dk), P(block(bw - 0.5, bh - 0.5, 0.62, 0.05), stuff('#0b0a24', { rough: 0.1 })), ...[-1, 1].map((s) => P(block(bw - 0.3, 0.09, 0.66, 0.02), li, [0, s * (bh / 2 - 0.22), 0]))), { pos: [0, y0, 0] });
    return { y: y0, h: 1.65, w: bw - 2.4, z: 0.32, face: '#eafcff', side: c.accent, glow: 1.5 };
  },

  // stone in the manner of an Angkorian gopura: stepped plinths, moulded piers, lotus towers; light tubes for the night race
  temple(A, { W, H, c }) {
    const st = stuff('#8f8391', { rough: 0.88, grain: 'stone' }), dk = shade(st, 0.72), hi = shade(st, 1.18), a = stuff(c.accent, { glow: 2.6 }), b = stuff(c.lights, { glow: 2.4 });
    const tier = (w, y, h) => [P(block(w, h, w, 0.07), st, [0, y + h / 2, 0]), P(block(w + 0.34, h * 0.2, w + 0.34, 0.05), hi, [0, y + h * 0.9, 0]), P(block(w * 0.62, h * 0.96, w + 0.26, 0.05), dk, [0, y + h / 2, 0]), P(block(w + 0.26, h * 0.96, w * 0.62, 0.05), dk, [0, y + h / 2, 0])];
    const bud = (r, h, n = 5) => { // the tower: tiers that shrink in the curve of a lotus bud, each with a ring of upright petals
      const o = []; for (let i = 0; i < n; i++) { const t = i / n, t2 = (i + 1) / n, w = r * Math.sqrt(1 - (t * 0.93) ** 1.9), y = h * t * 0.86, hh = h * (t2 - t) * 0.86; o.push(P(block(w * 1.5, hh * 0.9, w * 1.5, 0.05), i & 1 ? dk : st, [0, y + hh * 0.45, 0]), P(block(w * 1.72, hh * 0.24, w * 1.72, 0.05), hi, [0, y + hh * 0.88, 0])); for (let j = 0; j < 8; j++) { const q = (j / 8) * PI * 2, k = j & 1 ? 1.06 : 0.86; o.push(P(g('cone', w * 0.21, hh * 1.05, 4), st, [Math.cos(q) * w * k, y + hh * 1.2, Math.sin(q) * w * k], [0, -q, 0], [0.55, 1, 1.15])); } }
      o.push(P(lathe([[r * 0.42, 0], [r * 0.5, h * 0.05], [r * 0.3, h * 0.1], [r * 0.2, h * 0.17], [r * 0.08, h * 0.24], [0.001, h * 0.3]], 12), hi, [0, h * 0.85, 0])); return o;
    };
    for (const s of [-1, 1]) {
      A.add(model(P(block(4.2, 0.6, 4.2, 0.08), dk, [0, 0.1, 0]), P(block(3.7, 0.5, 3.7, 0.08), st, [0, 0.62, 0]), P(block(3.2, 0.4, 3.2, 0.08), hi, [0, 1.05, 0]), ...tier(2.3, 1.2, H - 2.3), P(block(3.1, 0.5, 3.1, 0.1), hi, [0, H - 0.95, 0]), P(block(2.8, 0.6, 2.8, 0.08), st, [0, H - 0.4, 0]), P(block(3.4, 0.3, 3.4, 0.08), hi, [0, H + 0.05, 0])), { pos: [s * W, 0, 0] });
      A.add(bud(1.55, 5.0, 6), { pos: [s * W, H + 0.2, 0] });
      for (const x of [-1, 1]) for (const z of [-1, 1]) A.add(bud(0.42, 1.5, 3), { pos: [s * W + x * 1.35, H + 0.2, z * 1.35] });
      // false doors with colonnettes, and tubes of light along the edges
      for (const z of [-1, 1]) { A.add(model(P(block(1.0, 4.0, 0.12, 0.03), dk, [0, 3.6, 1.3]), P(block(0.7, 3.6, 0.16, 0.03), stuff('#4a4152', { rough: 0.9, grain: 'stone' }), [0, 3.5, 1.32]), ...[-0.62, 0.62].map((x) => P(lathe([[0.13, 1.5], [0.17, 1.6], [0.11, 1.8], [0.12, 3.4], [0.17, 3.5], [0.11, 3.65], [0.12, 5.2], [0.18, 5.4], [0.18, 5.6]], 8), hi, [x, 0, 1.4])), P(block(1.9, 0.5, 0.3, 0.06), hi, [0, 5.85, 1.35])), { pos: [s * W, 0, 0], rot: [0, z < 0 ? PI : 0, 0] });
        for (const x of [-1, 1]) A.add([pole([x * 1.2, 1.3, z * 1.36], [x * 1.2, H - 1.25, z * 1.36], 0.05, z < 0 ? a : b, 6)], { pos: [s * W, 0, 0] }); }
      A.add(model(...[[3.26, 1.28], [3.46, H + 0.23]].flatMap(([w, y]) => [-1, 1].flatMap((q) => [pole([-w / 2, y, (q * w) / 2], [w / 2, y, (q * w) / 2], 0.045, a, 6), pole([(q * w) / 2, y, -w / 2], [(q * w) / 2, y, w / 2], 0.045, a, 6)]))), { pos: [s * W, 0, 0] });
    }
    // lintel, name board, and over the middle a pediment like a rising flame
    const bw = W * 1.78, bh = 2.7, y0 = H - 0.35;
    A.add(model(P(block(bw + 0.4, 0.55, 1.7, 0.08), st, [0, bh / 2 + 0.25, 0]), P(block(bw + 0.4, 0.4, 1.5, 0.08), dk, [0, -bh / 2 - 0.15, 0]), P(block(bw, bh, 1.1, 0.06), stuff(c.banner, { rough: 0.35 })), pole([-bw / 2, bh / 2 - 0.1, -0.6], [bw / 2, bh / 2 - 0.1, -0.6], 0.05, b, 6), pole([-bw / 2, -bh / 2 + 0.12, -0.6], [bw / 2, -bh / 2 + 0.12, -0.6], 0.05, a, 6), pole([-bw / 2, bh / 2 - 0.1, 0.6], [bw / 2, bh / 2 - 0.1, 0.6], 0.05, b, 6), pole([-bw / 2, -bh / 2 + 0.12, 0.6], [bw / 2, -bh / 2 + 0.12, 0.6], 0.05, a, 6)), { pos: [0, y0, 0] });
    for (let i = 0; i < 31; i++) A.add([P(g('cone', 0.3, 0.72, 4), i & 1 ? st : hi)], { pos: [(i / 30 - 0.5) * bw, y0 + bh / 2 + 0.85, 0], scale: [1, 1, 1.4], rot: [0, PI / 4, 0] });
    const fl = []; for (let i = -9; i <= 9; i++) { const t = Math.abs(i) / 9, h = 3.0 * (1 - t ** 1.6) + 0.5; fl.push(P(block(0.46, h, 0.8, 0.06), st, [i * 0.42, h / 2, 0]), P(g('cone', 0.3, 0.9, 4), hi, [i * 0.42, h + 0.35, 0], [0, PI / 4, 0], [0.9, 1, 1.5])); }
    A.add(fl, { pos: [0, y0 + bh / 2 + 0.5, 0] });
    for (const z of [-1, 1]) { const q = []; for (let i = -9; i <= 9; i++) q.push([i * 0.36, 2.55 * (1 - (Math.abs(i) / 9) ** 1.6) + 0.35, z * 0.46]); A.add([P(bent(q, 0.055, 30, 6), z < 0 ? a : b)], { pos: [0, y0 + bh / 2 + 0.5, 0] }); A.add(lotus(stuff(c.lights, { glow: 1.2 }), stuff(c.accent, { glow: 1.6 })), { pos: [0, y0 + bh / 2 + 1.5, z * 0.45], rot: [z < 0 ? -PI / 2 : PI / 2, 0, 0], scale: 0.8 }); }
    return { y: y0, h: 1.6, w: bw - 2.6, z: 0.56, face: '#ffd9f6', side: c.accent, glow: 1.6 };
  },

  // the ceremonial arches over the boulevards of Phnom Penh: cream piers, gilded lotus capitals, tiered tiled roofs with horns
  city(A, { W, H, c }) {
    const cr = stuff(c.pillar, { rough: 0.6, grain: 'stone', k: 0.4 }), gold = stuff('#e9b13c', { rough: 0.28, metal: 0.75, grain: 'metal', k: 0.4 }), tile = stuff('#d9702a', { rough: 0.35, grain: 'stone', k: 0.5 }), rim = stuff('#1f7a4a', { rough: 0.35, grain: 'stone', k: 0.5 }), dk = shade(cr, 0.74), red = stuff('#8f1f24', { rough: 0.5 });
    const roof = (w, d, h, k = 1) => { // a steep curved gable roof, its ridge along x, golden boards on the gables, a horn at each end
      const o = [], n = 7; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, f = (t) => [d * 0.5 * t, h * (1 - t) ** 1.45], [z0, y0] = f(t0), [z1, y1] = f(t1), l = Math.hypot(z1 - z0, y1 - y0); o.push(P(block(w, 0.1, l * 1.12, 0.02), i === n - 1 ? rim : i === n - 2 ? stuff('#e9b13c', { rough: 0.35 }) : tile, [0, (y0 + y1) / 2 + 0.05, (s * (z0 + z1)) / 2], [Math.atan2(y0 - y1, z1 - z0) * s, 0, 0])); }
      for (const e of [-1, 1]) {
        const rake = []; for (let i = 0; i <= 8; i++) { const t = i / 8; rake.push([e * (w / 2 + 0.02), h * (1 - t) ** 1.45 + 0.1, d * 0.5 * t]); }
        for (const s of [-1, 1]) o.push(P(bent(rake.map(([x, y, z]) => [x, y, z * s]), 0.09 * k, 12, 6), gold), P(bent([[e * w / 2, 0.08, s * d * 0.49], [e * (w / 2 + 0.05), 0.12, s * (d * 0.5 + 0.25 * k)], [e * (w / 2 + 0.1), 0.45 * k, s * (d * 0.5 + 0.42 * k)]], 0.07 * k, 6, 5), gold)); // the turned-up naga tails at the eaves
        for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, y = h * (1 - t) ** 1.45; o.push(P(block(0.08, Math.max(0.12, y), d / 12 + 0.02, 0.01), red, [e * (w / 2 - 0.1), y / 2, (d * 0.5 * (i + 0.5)) / 6]), P(block(0.08, Math.max(0.12, y), d / 12 + 0.02, 0.01), red, [e * (w / 2 - 0.1), y / 2, (-d * 0.5 * (i + 0.5)) / 6])); }
        o.push(P(bent([[e * (w / 2 - 0.05), h, 0], [e * (w / 2 + 0.3 * k), h + 0.55 * k, 0], [e * (w / 2 + 0.12 * k), h + 1.15 * k, 0], [e * (w / 2 + 0.42 * k), h + 1.75 * k, 0]], 0.075 * k, 12, 6), gold)); // the horn at the ridge
      }
      return o;
    };
    for (const s of [-1, 1]) {
      A.add(model(P(block(3.4, 0.7, 3.4, 0.1), dk, [0, 0.2, 0]), P(block(2.9, 0.6, 2.9, 0.1), cr, [0, 0.8, 0]), P(lathe([[1.25, 1.1], [1.42, 1.25], [1.2, 1.42]], 24), gold), P(block(1.9, H - 2.6, 1.9, 0.18), cr, [0, H / 2 + 0.1, 0]), ...[0, 1, 2, 3].flatMap((j) => { const q = (j * PI) / 2; return [P(block(1.15, H - 4.0, 0.08, 0.02), shade(cr, 0.9), [Math.sin(q) * 0.95, H / 2 + 0.1, Math.cos(q) * 0.95], [0, q, 0]), P(block(0.1, H - 4.0, 0.12, 0.02), gold, [Math.sin(q) * 0.97 + Math.cos(q) * 0.62, H / 2 + 0.1, Math.cos(q) * 0.97 - Math.sin(q) * 0.62], [0, q, 0]), P(block(0.1, H - 4.0, 0.12, 0.02), gold, [Math.sin(q) * 0.97 - Math.cos(q) * 0.62, H / 2 + 0.1, Math.cos(q) * 0.97 + Math.sin(q) * 0.62], [0, q, 0])]; })), { pos: [s * W, 0, 0] });
      for (let r = 0; r < 2; r++) for (let j = 0; j < 12; j++) { const q = ((j + r * 0.5) / 12) * PI * 2; A.add([P(g('cone', 0.34, 0.9, 5), gold, [0, 0.3, 0], [0, 0, 0], [1, 1, 0.4])], { pos: [s * W + Math.sin(q) * (1.02 + r * 0.2), H - 1.25 + r * 0.35, Math.cos(q) * (1.02 + r * 0.2)], rot: [0.32, q, 0] }); }
      A.add([P(block(2.9, 0.35, 2.9, 0.08), cr)], { pos: [s * W, H + 0.0, 0] });
      A.add(roof(3.4, 3.6, 1.7, 0.8), { pos: [s * W, H + 0.2, 0], rot: [0, PI / 2, 0] }); A.add(roof(2.5, 2.7, 1.8, 0.8), { pos: [s * W, H + 1.35, 0], rot: [0, PI / 2, 0] });
      A.add([P(lathe([[0.5, 0], [0.42, 0.4], [0.28, 0.6], [0.34, 0.75], [0.17, 1.0], [0.2, 1.12], [0.08, 1.5], [0.05, 2.1], [0.001, 2.8]], 12), gold)], { pos: [s * W, H + 2.9, 0] });
    }
    const bw = W * 1.84, bh = 2.6, y0 = H - 0.55;
    A.add(model(P(block(bw, bh, 0.9, 0.08), stuff(c.banner, { rough: 0.4 })), ...[-1, 1].flatMap((s) => [P(block(bw + 0.2, 0.24, 1.15, 0.05), gold, [0, s * (bh / 2), 0]), P(block(bw, 0.07, 1.0, 0.02), gold, [0, s * (bh / 2 - 0.34), 0])]), P(block(bw + 0.3, 0.5, 1.5, 0.08), cr, [0, bh / 2 + 0.36, 0])), { pos: [0, y0, 0] });
    // a long low roof over the beam and a taller one in the middle
    A.add(roof(bw - 2.4, 2.5, 1.0, 0.7), { pos: [0, y0 + bh / 2 + 0.6, 0] }); A.add(roof(9.5, 3.0, 1.7, 0.9), { pos: [0, y0 + bh / 2 + 1.0, 0] });
    for (const z of [-1, 1]) A.add(roof(1.8, 4.2, 2.6, 0.85), { pos: [0, y0 + bh / 2 + 0.75, z * 0.95], rot: [0, PI / 2, 0] });
    A.add([P(lathe([[0.55, 0], [0.46, 0.5], [0.3, 0.75], [0.38, 0.95], [0.19, 1.3], [0.23, 1.45], [0.09, 2.0], [0.05, 2.9], [0.001, 4.0]], 14), gold)], { pos: [0, y0 + bh / 2 + 2.6, 0] });
    for (const z of [-1, 1]) A.add(lotus(gold, stuff('#fff1cf', { rough: 0.3 })), { pos: [0, y0 + bh / 2 + 1.7, z * 1.95], rot: [z < 0 ? -PI / 2 : PI / 2, 0, 0], scale: 0.62 });
    return { y: y0, h: 1.5, w: bw - 2.4, z: 0.47, face: '#ffd166', side: '#9a6a12', glow: 0.18, metal: true };
  },

  // a French hill station: rough stone piers with lichen, iron arch, street lamps
  hill(A, { W, H, c }) {
    const st = ['#a39c8e', '#b3ab9b', '#8f897d', '#a88d6e'].map((q) => stuff(q, { rough: 0.95, grain: 'stone' })), li = stuff('#c8752e', { rough: 1, grain: 'stone' }), cop = stuff(c.pillar, { rough: 0.85, grain: 'stone' }), iron = stuff('#2b4a3c', { rough: 0.45, metal: 0.55, grain: 'metal' }), moss = stuff('#61803f', { rough: 1, grain: 'stone' }), lamp = stuff(c.lights, { glow: 2.4 });
    for (const s of [-1, 1]) {
      const rows = 11, h = H / rows;
      for (let r = 0; r < rows; r++) for (let j = 0; j < 8; j++) { // bonded stones round the pier
        const side = j >> 1, a = (side * PI) / 2, w = r < 2 ? 1.45 : 1.25, L = (r + side) & 1 ? 0.62 : 0.38, l = j & 1 ? 1 - L : L, o = j & 1 ? L + (1 - L) / 2 - 0.5 : L / 2 - 0.5, k = rnd(r * 8 + j, s + 3);
        A.add([P(block(l * 2 * w - 0.06, h - 0.05, 0.4, 0.06), k > 0.93 ? li : st[Math.floor(k * 4)])], { pos: [s * W + Math.sin(a) * (w - 0.1 + k * 0.05) + Math.cos(a) * o * 2 * w, (r + 0.5) * h, Math.cos(a) * (w - 0.1 + k * 0.05) - Math.sin(a) * o * 2 * w], rot: [0, a, 0] });
      }
      A.add(model(P(block(2.2, H, 2.2, 0.05), stuff('#6d685e', { rough: 1, grain: 'stone' }), [0, H / 2, 0]), P(block(3.1, 0.35, 3.1, 0.08), cop, [0, H + 0.1, 0]), P(block(2.5, 0.45, 2.5, 0.08), cop, [0, H + 0.45, 0]), P(lathe([[1.5, 0], [1.1, 0.35], [0.5, 0.75], [0.3, 0.8]], 4), cop, [0, H + 0.65, 0], [0, PI / 4, 0]), P(block(2.3, 0.14, 2.3, 0.05), moss, [0.1, H + 0.75, 0.05])), { pos: [s * W, 0, 0] });
      // a street lamp on top
      A.add(model(P(lathe([[0.28, 0], [0.16, 0.2], [0.1, 0.5], [0.09, 1.5], [0.18, 1.6], [0.08, 1.7]], 10), iron), P(lathe([[0.16, 1.72], [0.36, 1.95], [0.42, 2.5], [0.3, 2.62]], 8), lamp), P(lathe([[0.5, 2.55], [0.42, 2.7], [0.16, 2.9], [0.05, 3.2], [0.001, 3.3]], 8), iron), ...[0, 1, 2, 3].map((j) => pole([Math.cos(j * PI / 2) * 0.36, 1.9, Math.sin(j * PI / 2) * 0.36], [Math.cos(j * PI / 2) * 0.43, 2.55, Math.sin(j * PI / 2) * 0.43], 0.025, iron, 4))), { pos: [s * W, H + 1.4, 0] });
    }
    const arc = (h, y, z, w = W - 1) => { const p = []; for (let i = 0; i <= 16; i++) { const t = (i / 16) * 2 - 1; p.push([t * w, y + h * (1 - t * t), z]); } return p; };
    for (const z of [-0.55, 0.55]) { A.add(model(P(bent(arc(2.6, H - 0.4, z), 0.13, 32, 7), iron), P(bent(arc(1.6, H - 0.5, z), 0.1, 32, 7), iron)));
      for (let i = 1; i < 16; i++) { const t = (i / 16) * 2 - 1, x = t * (W - 1), q = 1 - t * t; A.add([pole([x, H - 0.5 + 1.6 * q, z], [x + (i & 1 ? 0.9 : -0.9), H - 0.4 + 2.6 * (1 - ((x + (i & 1 ? 0.9 : -0.9)) / (W - 1)) ** 2), z], 0.05, iron, 5)]); if (i % 4 === 0) A.add([P(g('torus', 0.36, 0.05, 5, 16), iron)], { pos: [x, H - 0.45 + 2.1 * q, z] }); } }
    for (let i = 0; i <= 8; i++) { const t = (i / 8) * 2 - 1; A.add([pole([t * (W - 1), H - 0.4 + 2.6 * (1 - t * t), -0.55], [t * (W - 1), H - 0.4 + 2.6 * (1 - t * t), 0.55], 0.06, iron, 5)]); }
    const bw = W * 1.24, bh = 2.5, y0 = H - 0.55, wd = stuff('#4a3322', { rough: 0.8, grain: 'wood' });
    A.add(model(P(block(bw + 0.4, bh + 0.4, 0.4, 0.1), stuff('#d9c9a4', { rough: 0.7, grain: 'wood', k: 0.5 })), P(block(bw, bh, 0.5, 0.05), wd), ...[-0.36, 0, 0.36].map((x) => pole([x * bw, bh / 2, 0], [x * bw, bh / 2 + 1.35, 0], 0.05, iron, 6)), ...[-1, 1].map((s) => P(g('sph', 0.45, 8, 6), moss, [s * bw * 0.42, bh / 2 + 0.2, 0], [0, 0, 0], [2.4, 0.3, 0.7]))), { pos: [0, y0, 0] });
    return { y: y0, h: 1.6, w: bw - 1.8, z: 0.24, face: '#fff2cf', side: '#c8752e' };
  },

  // country fair in Battambang: scaffolds of lashed bamboo on yellow plinths, a cloth board with the check of a krama
  bamboo(A, { W, H, c }) {
    const b = stuff('#d2ab5c', { rough: 0.4, grain: 'wood', k: 0.6 }), b2 = stuff('#b1893f', { rough: 0.45, grain: 'wood', k: 0.6 }), gr = stuff('#a9ab58', { rough: 0.4, grain: 'wood', k: 0.6 }), rope = stuff('#7b4a2b', { rough: 0.95 }), ye = stuff(c.pillar, { rough: 0.7, grain: 'stone', k: 0.6 }), wh = stuff('#fbf6ea', { rough: 0.6 }), kr = stuff(c.accent, { rough: 0.75, grain: 'paint' });
    const cane = (p, q, r = 0.12, s = b) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.round(d / 1.1)), o = [pole(p, q, r, s, 9)]; for (let i = 1; i < n; i++) { const t = i / n, e = 0.03 / d; const m = (u) => p.map((v, j) => v + (q[j] - v) * u); o.push(pole(m(t - e), m(t + e), r * 1.16, s === b ? b2 : b, 9)); } return o; };
    const lash = (x, y, z) => P(block(0.4, 0.34, 0.4, 0.1), rope, [x, y, z]);
    for (const s of [-1, 1]) {
      const T = [P(block(3.0, 1.0, 3.0, 0.12), ye, [0, 0.35, 0]), P(block(3.25, 0.2, 3.25, 0.06), wh, [0, 0.9, 0]), P(block(3.2, 0.24, 3.2, 0.06), wh, [0, 0.0, 0])];
      for (const x of [-1, 1]) for (const z of [-1, 1]) T.push(...cane([x * 1.0, 0.9, z * 1.0], [x * 0.82, H + 2.9 + 0.35 * (x * z), z * 0.82], 0.14, x * z > 0 ? b : gr));
      const ys = [2.2, 4.1, 6.0, H - 0.6, H + 1.4];
      ys.forEach((y, i) => { const w = 1.0 - 0.18 * (y / (H + 2.9)) + 0.0; for (const q of [-1, 1]) { T.push(...cane([-w - 0.35, y, q * w], [w + 0.35, y, q * w], 0.09), ...cane([q * w, y + 0.18, -w - 0.35], [q * w, y + 0.18, w + 0.35], 0.09, gr)); for (const r of [-1, 1]) T.push(lash(q * w, y + 0.08, r * w)); } if (i < 4) { const y2 = ys[i + 1]; for (const q of [-1, 1]) T.push(pole([-w, y, q * w], [w * 0.96, y2, q * w], 0.07, b2, 7), pole([q * w, y, w], [q * w, y2, -w * 0.96], 0.07, b2, 7)); } });
      A.add(T, { pos: [s * W, 0, 0] });
      // a sheaf of rice on each plinth
      for (const z of [-2.3, 2.3]) { const o = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.16 + 0.22 * rnd(i), e = 0.5 + 0.45 * rnd(i, 2); o.push(P(bent([[Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 0.6, 0.9, Math.sin(a) * r * 0.6], [Math.cos(a) * e, 1.75 + 0.3 * rnd(i, 4), Math.sin(a) * e], [Math.cos(a) * e * 1.5, 1.6 + 0.2 * rnd(i, 4), Math.sin(a) * e * 1.5]], 0.045, 7, 4), stuff(i % 3 ? '#e3b944' : '#c9a030', { rough: 0.8, grain: 'wood' }))); } o.push(P(g('torus', 0.34, 0.07, 6, 12), kr, [0, 0.85, 0], [PI / 2, 0, 0])); A.add(o, { pos: [s * (W - 0.1), 0, z], scale: 1.25 }); }
    }
    for (const [y, z] of [[H + 1.5, -0.8], [H + 1.5, 0.8], [H + 2.7, 0], [H - 2.3, -0.8], [H - 2.3, 0.8]]) A.add(cane([-W - 1.5, y, z], [W + 1.5, y, z], 0.14, z ? b : gr));
    for (let i = 0; i < 12; i++) for (const z of [-0.8, 0.8]) A.add([pole([(i / 6 - 1) * W, H + 1.5, z], [((i + 0.5) / 6 - 1) * W, H + 2.7, 0], 0.07, b2, 6), pole([((i + 1) / 6 - 1) * W, H + 1.5, z], [((i + 0.5) / 6 - 1) * W, H + 2.7, 0], 0.07, b2, 6)]);
    const bw = W * 1.72, bh = 3.1, y0 = H - 0.4, q = 0.31, nx = Math.round(bw / q);
    A.add([P(block(bw, bh, 0.3, 0.04), kr)], { pos: [0, y0, 0] });
    for (const s of [-1, 1]) { // the check along both edges of the cloth: white threads crossing blue
      for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) if ((i + j) & 1) A.add([P(block(q, q, 0.34, 0.005), wh)], { pos: [(i + 0.5 - nx / 2) * (bw / nx), y0 + s * (bh / 2 - (j + 0.5) * q), 0] });
      A.add([P(block(bw, 0.05, 0.35, 0.005), wh)], { pos: [0, y0 + s * (bh / 2 - 2 * q - 0.09), 0] });
    }
    for (let i = 0; i <= 10; i++) for (const s of [-1, 1]) A.add([pole([(i / 10 - 0.5) * (bw - 0.3), y0 + s * bh / 2, 0], [(i / 10 - 0.5) * (bw - 0.3) + 0.12, y0 + s * (bh / 2 + 0.35), 0.0], 0.03, rope, 4)]);
    return { y: y0, h: 1.65, w: bw - 1.9, z: 0.17, face: '#fff7e0', side: '#173f78' };
  },
};

// an open lotus seen from above (petals in two rings), used as an ornament
function lotus(petal, heart) {
  const o = []; for (let r = 0; r < 2; r++) for (let j = 0; j < 8; j++) { const a = ((j + r * 0.5) / 8) * PI * 2, q = r ? 0.62 : 1.0; o.push(P(g('sph', 0.5, 7, 5), petal, [Math.cos(a) * q * 0.9, r * 0.14, Math.sin(a) * q * 0.9], [0, -a, 0.35], [1.0, 0.16, 0.48])); }
  return [...o, P(g('sph', 0.36, 10, 7), heart, [0, 0.2, 0], [0, 0, 0], [1, 0.5, 1])];
}

const time = { value: 0 };
let last = 0;

// ---- the screens: LED panels that run a pattern, and count down with the lamps
const DIGITS = ['3', '2', '1', 'GO!'];
let digits = null;
function digitTexture() {
  digits ??= canvasTexture(512, (x, s) => { x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; DIGITS.forEach((d, i) => { x.font = `900 ${d.length > 1 ? 118 : 230}px "M PLUS Rounded 1c", "Arial Black", sans-serif`; x.fillText(d, (i % 2) * 256 + 128, (i >> 1) * 256 + 138); }); }, { repeat: false, srgb: false });
  digits.userData.shared = true;
  return digits;
}
function screenMaterial(a, b, n) {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: time, uN: n, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, tD: { value: digitTexture() } },
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec2 vUv; void main() { vUv = uv;\n#include <begin_vertex>\n#include <project_vertex>\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform float uT, uN; uniform vec3 uA, uB; uniform sampler2D tD; varying vec2 vUv;
      void main() {
        vec2 g = vec2(36.0, 48.0), c = (floor(vUv * g) + 0.5) / g, f = fract(vUv * g) - 0.5; float w = fwidth(vUv.x * g.x), dots = mix(smoothstep(0.52, 0.30, length(f)), 0.62, clamp(w * 1.4, 0.0, 1.0));
        vec2 q = c * vec2(1.0, 1.333); vec3 col;
        if (uN < 0.5) { // chequered flag rippling past, arrows underneath
          float k = step(0.5, fract((q.x + sin(q.y * 5.0 + uT * 3.0) * 0.05) * 2.5)) , l = step(0.5, fract((q.y + sin(q.x * 6.0 + uT * 3.6) * 0.05) * 2.5));
          float ar = step(0.55, fract(q.y * 2.4 - uT * 1.1 - abs(q.x - 0.5) * 1.3));
          col = c.y > 0.46 ? mix(vec3(0.02), vec3(1.0, 0.97, 0.9), abs(k - l)) * 1.3 : mix(uB * 0.12, uA, ar) * 1.7;
        } else { float i = uN - 1.0; vec2 cell = vec2(mod(i, 2.0), floor(i / 2.0)), t = vec2(c.x, (c.y - 0.5) * 1.333 + 0.5); float d = t.y > 0.0 && t.y < 1.0 ? texture2D(tD, vec2((cell.x + t.x) * 0.5, 1.0 - (cell.y + 1.0 - t.y) * 0.5)).r : 0.0;
          vec3 k = uN > 3.5 ? vec3(0.15, 1.0, 0.35) : vec3(1.0, 0.16, 0.08); col = mix(k * 0.10, mix(k, vec3(1.0), 0.25) * 2.2, smoothstep(0.35, 0.6, d)); }
        gl_FragColor = vec4(col * (0.16 + dots * 1.25), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
}
const quad = (list) => { // [x, y, z, w, h, facing ±1] → one mesh of upright panels
  const pos = [], uv = [], nor = [], idx = []; list.forEach(([x, y, z, w, h, f, i = 0], j) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + a * f * w / 2, y + (b * h) / 2, z); uv.push((a + 1) / 2, (b + 1) / 2); nor.push(0, 0, f); } idx.push(j * 4, j * 4 + 1, j * 4 + 2, j * 4, j * 4 + 2, j * 4 + 3); void i; });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setIndex(idx); return G;
};

// ---- flags on lines: small triangles or squares hanging from a sagging cord, moving in the wind
function bunting(lines, colors, square) {
  const pos = [], col = [], sw = [], idx = [], c = new THREE.Color(), v = new THREE.Vector3(), t = new THREE.Vector3(), push = (x, y, z, q, s) => { pos.push(x, y, z); col.push(q.r, q.g, q.b); sw.push(...s); return pos.length / 3 - 1; };
  lines.forEach(([a, b, sag], li) => {
    const L = a.distanceTo(b), n = Math.max(3, Math.round(L / 0.95)), at = (u) => v.copy(a).lerp(b, u).setY(a.y + (b.y - a.y) * u - Math.sin(u * PI) * sag);
    for (let i = 0; i < n; i++) {
      const p = at(i / n).clone(), q = at((i + 1) / n).clone(), k = c.set('#ece6da'); t.subVectors(q, p);
      const o = push(p.x, p.y + 0.025, p.z, k, [0, 0]); push(q.x, q.y + 0.025, q.z, k, [0, 0]); push(q.x, q.y - 0.025, q.z, k, [0, 0]); push(p.x, p.y - 0.025, p.z, k, [0, 0]); idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      const m = 0.13, x0 = p.clone().addScaledVector(t, m), x1 = p.clone().addScaledVector(t, 1 - m), h = square ? 0.72 : 0.95, ph = i * 0.9 + li * 1.7;
      if (!square) { c.set(colors[(i + li) % colors.length]); const e = push(x0.x, x0.y, x0.z, c, [0, ph]); push(x1.x, x1.y, x1.z, c, [0, ph]); push((x0.x + x1.x) / 2, (x0.y + x1.y) / 2 - h, (x0.z + x1.z) / 2, c, [1, ph]); idx.push(e, e + 1, e + 2); } else { // a little krama: checked cloth
        const K = 4; for (let u = 0; u < K; u++) for (let w = 0; w < K; w++) { const f = (u & 1) + (w & 1); c.set(f === 0 ? colors[(i + li) % colors.length] : f === 2 ? '#ffffff' : colors[(i + li) % colors.length]); if (f === 1) c.lerp(new THREE.Color('#ffffff'), 0.55); const P1 = (U, V) => push(x0.x + (x1.x - x0.x) * U, x0.y + (x1.y - x0.y) * U - h * V, x0.z + (x1.z - x0.z) * U, c, [V, ph]); const e = P1(u / K, w / K); P1((u + 1) / K, w / K); P1((u + 1) / K, (w + 1) / K); P1(u / K, (w + 1) / K); idx.push(e, e + 1, e + 2, e, e + 2, e + 3); } }
    }
  });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setAttribute('aSw', new THREE.Float32BufferAttribute(sw, 2)); G.setIndex(idx); G.computeVertexNormals(); G.computeBoundingSphere(); G.boundingSphere.radius += 1;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  patchable(m, (sh) => { sh.uniforms.uT = time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSw; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float w = sin(uT * 3.1 + aSw.y) * 0.6 + sin(uT * 5.3 + aSw.y * 1.7) * 0.25; transformed.z += aSw.x * (0.28 * w + 0.16); transformed.y += aSw.x * aSw.x * abs(w) * 0.07; }'); }, () => 'bunting');
  const mesh = new THREE.Mesh(G, m); mesh.name = 'bunting'; return mesh;
}

/** start / finish gate at the start line */
export function startGate(track, { theme = THEMES[track.def?.id] || 'race', pillar = '#ffffff', accent = '#ff4fa8', banner = '#2a1b5e', text = 'DREAM DRIFT', lights = '#ffd93b', height = 9, glowK = 2.5 } = {}) {
  const G = new THREE.Group(), W = track.wallD(0) + 1.4, H = height, c = { pillar, accent, banner, lights, glowK }, A = new Assembly();
  const slot = (BUILD[theme] || BUILD.race)(A, { W, H, c }) || null;
  const S = slot || (() => { const bw = W * 1.7, bh = 2.9, y = H - 0.5; A.add(model(P(block(bw, bh, 1.7, 0.1), stuff(banner, { rough: 0.35 })), ...[-1, 1].map((s) => P(block(bw + 0.2, 0.22, 1.9, 0.05), stuff(accent, { rough: 0.3 }), [0, (s * bh) / 2, 0]))), { pos: [0, y, 0] }); return { y, h: 1.7, w: bw - 2, z: 0.86, face: '#ffffff', side: accent }; })();
  const dark = stuff('#1c1f28', { rough: 0.45, metal: 0.4 }), low = S.y - S.h / 2 - (theme === 'candy' ? 0.95 : 0.7);

  // starting lamps: three pairs of hoods under the board, seen from both sides
  const LX = [-2.1, 0, 2.1], ly = low - 0.78;
  A.add(model(P(block(6.7, 1.45, 0.55, 0.16), dark), P(block(6.9, 0.14, 0.62, 0.05), stuff(accent, { rough: 0.35 }), [0, 0.72, 0]), ...[-2.6, 2.6].map((x) => P(block(0.16, 0.9, 0.16, 0.03), dark, [x, 1.0, 0]))), { pos: [0, ly, 0] });
  for (const x of LX) for (const z of [-1, 1]) A.add([P(lathe([[0.56, 0], [0.6, 0.02], [0.6, 0.24], [0.53, 0.24], [0.52, 0.02]], 22), dark)], { pos: [x, ly, z * 0.26], rot: [(z * PI) / 2, 0, 0] });
  const lampG = new THREE.BufferGeometry(); { const pos = [], nor = [], id = [], idx = [], seg = 20; LX.forEach((x, i) => { for (const z of [-1, 1]) for (let r = 0; r < 1; r++) { const o = pos.length / 3; pos.push(x, ly, z * 0.42); nor.push(0, 0, z); id.push(i, 0); for (let j = 0; j <= seg; j++) { const a = (j / seg) * PI * 2; pos.push(x + Math.cos(a) * 0.52, ly + Math.sin(a) * 0.52, z * 0.3); nor.push(Math.cos(a) * 0.7, Math.sin(a) * 0.7, z * 0.7); id.push(i, 1); if (j) idx.push(o, z > 0 ? o + j : o + j + 1, z > 0 ? o + j + 1 : o + j); } } });
    lampG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lampG.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lampG.setAttribute('aLamp', new THREE.Float32BufferAttribute(id, 2)); lampG.setIndex(idx); }
  const n = { value: 0 }, lampM = new THREE.MeshStandardMaterial({ color: '#2b1512', roughness: 0.18 });
  patchable(lampM, (sh) => { sh.uniforms.uN = n; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aLamp; varying vec2 vLamp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = aLamp;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uN; varying vec2 vLamp;').replace('#include <emissivemap_fragment>', '{ float on = uN > 3.5 ? 1.0 : step(vLamp.x + 0.5, uN); vec3 k = uN > 3.5 ? vec3(0.05, 1.0, 0.25) : vec3(1.0, 0.07, 0.03); totalEmissiveRadiance += k * on * mix(5.5, 2.4, vLamp.y) + vec3(0.03, 0.006, 0.004); }'); }, () => 'gatelamp');
  const lamps = new THREE.Mesh(lampG, lampM); lamps.name = 'lamps';

  // two screens on arms beside the board
  const sx = W - 1.9, sw = 1.9, sh = 2.55, sy = low - 1.55;
  for (const s of [-1, 1]) A.add(model(P(block(sw + 0.3, sh + 0.3, 0.42, 0.1), dark), P(block(sw + 0.4, 0.12, 0.5, 0.04), stuff(accent, { rough: 0.35 }), [0, sh / 2 + 0.17, 0]), P(block(0.9, 0.16, 0.16, 0.04), dark, [s * (sw / 2 + 0.3), 0.7, 0]), P(block(0.9, 0.16, 0.16, 0.04), dark, [s * (sw / 2 + 0.3), -0.7, 0])), { pos: [s * sx, sy, 0] });
  const screens = new THREE.Mesh(quad([-1, 1].flatMap((s) => [-1, 1].map((f) => [s * sx, sy, f * 0.222, sw, sh, f]))), screenMaterial(accent, lights, n)); screens.name = 'screens';

  // flags: from the gate to masts along the road, before and behind it, and across between the masts
  G.position.set(0, 0, 0); track.placeOn(G, 0, 0, 0); G.updateMatrixWorld(true);
  const inv = G.matrixWorld.clone().invert(), lines = [], mast = stuff('#f1efe8', { rough: 0.4 }), knob = stuff(accent, { rough: 0.3, metal: 0.2 }), v = new THREE.Vector3(), tops = {};
  for (const z of [-16, 16]) for (const s of [-1, 1]) {
    const p = z / track.step, k = ((Math.round(p) % track.N) + track.N) % track.N; track.pointAt(p, -s * (track.wallD(k) + 0.95), v).applyMatrix4(inv);
    A.add(model(pole([0, -1.2, 0], [0, 7.4, 0], 0.075, mast, 8), P(g('sph', 0.17, 10, 8), knob, [0, 7.5, 0]), P(lathe([[0.26, -0.2], [0.24, 0.12], [0.1, 0.3]], 10), knob)), { pos: [v.x, v.y, v.z] });
    const top = new THREE.Vector3(v.x, v.y + 7.3, v.z); tops[z + '|' + s] = top; lines.push([new THREE.Vector3(s * (W - 0.2), H + 1.6, 0), top, 1.1]);
  }
  lines.push([tops['16|-1'], tops['16|1'], 1.3]); // (none across the grid: it would hang in front of the name)
  const flags = { bamboo: ['#2a62b8', '#d0342c', '#2f8a4e', '#8a3aa0'], candy: ['#ff5f9e', '#37b6ff', '#ffd23c', '#4fd66a', '#a477ff'], temple: ['#ff3df0', '#36e5ff', '#ffd23c', '#7a5cff'], city: ['#1d3b8e', '#d92b2b', '#f1c232', '#ffffff'], shell: ['#2fd6c8', '#ffffff', '#ff8f7a', '#ffd76b'] }[theme] || [accent, '#ffffff', lights, pillar === '#ffffff' ? '#3aa0ff' : pillar];

  const body = A.mesh(); G.add(body, lamps, screens, bunting(lines, flags, theme === 'bamboo'));

  // the name, on both sides; it is added as soon as the letters are loaded
  const name = () => {
    const w = word(text, { face: stuff(S.face, { rough: S.metal ? 0.25 : 0.3, metal: S.metal ? 0.6 : 0, glow: S.glow || 0 }), side: stuff(S.side, { rough: 0.4, metal: S.metal ? 0.6 : 0, glow: S.glow ? S.glow * 0.4 : 0 }) });
    if (!w) return;
    const k = Math.min(S.h, S.w / w.width), L = new Assembly();
    for (const f of [-1, 1]) L.add(w, { pos: [0, S.y - k * 0.5, f * (S.z + 0.12 * k)], rot: [0, f < 0 ? PI : 0, 0], scale: [k, k, k * 1.1] });
    const m = L.mesh(); m.name = 'letters'; G.add(m);
  };
  if (lettersReady()) name(); else preload([LETTER_FILE]).then(() => { if (!G.userData.gone) name(); }, () => {});

  const step = (dt) => { time.value = (time.value + dt) % 3600; };
  G.userData.setLights = (k) => { n.value = Math.max(0, Math.min(4, k | 0)); };
  G.userData.update = (dt) => { last = 1e18; step(dt); };
  screens.onBeforeRender = () => { if (last === 1e18) return; const t = performance.now(); if (last) step(Math.min(0.1, (t - last) / 1000)); last = t; }; // nobody drives it: follow the clock
  G.name = 'gate';
  return G;
}
void kitMaterial;
