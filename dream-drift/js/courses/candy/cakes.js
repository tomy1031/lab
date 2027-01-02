// courses/candy/cakes.js — cakes as big as hills, right at the road: a birthday cake it is cut through (a biscuit bridge from half to
// half), a swiss roll it bores through, and the vanilla cake the great chocolate fall pours from.
import * as THREE from 'three';
import { AT, CASCADE, smooth } from './plan.js';
import { cake } from './land.js';
import { Form, mesh, put } from './stuff.js';

const PINK = [[3.0, '#f3a6b0', 'sponge', 0], [0.9, '#fff3e2', 'icing', 0.4], [3.0, '#f6c98c', 'sponge', 0], [0.55, '#d8345a', 'choc', 0.2, 0.8], [3.0, '#f3a6b0', 'sponge', 0], [0.9, '#fff3e2', 'icing', 0.4], [12, '#f6c98c', 'sponge', 0]];
const CREAMY = [[3.6, '#fff0cc', 'sponge', 0], [0.9, '#ff9fb2', 'icing', 0.4, 0.5], [3.6, '#ffe2a8', 'sponge', 0], [0.9, '#ffffff', 'icing', 0.45], [3.6, '#fff0cc', 'sponge', 0], [0.9, '#ff9fb2', 'icing', 0.4, 0.5], [18, '#ffd995', 'sponge', 0]]; // pale, so that the chocolate stands out
/** where people stand high above the road: filled here, used by folk.js */
export const LEDGE = [];

/** outline of a cake along the road from f0 to f1, `off` metres outside the wall, `depth` metres deep */
function beside(t, f0, f1, side, off, depth) {
  const a = Math.round(f0 * t.N), b = Math.round(f1 * t.N), n = Math.round(((b - a) * t.step) / 3), near = [], far = [];
  for (let i = 0; i <= n; i++) { const k = a + ((b - a) * i) / n, e = Math.min(i, n - i), q = t.wallD(Math.round(k) % t.N) + off, p = t.pointAt(k, side * (q + ([4.6, 1.7, 0.5][e] || 0))), o = t.pointAt(k, side * (q + depth * (0.82 + 0.2 * Math.sin(i * 0.7 + side)) - ([7, 3, 1][e] || 0))); near.push([p.x, p.z]); far.push([o.x, o.z]); }
  return [...near, ...far.reverse()];
}

export function buildCakes(ctx, K) {
  LEDGE.length = 0; const t = ctx.track, rng = K.rng, [c0, c1] = AT.canyon, mid = t.P[Math.round(((c0 + c1) / 2) * t.N)].y, top = mid + 9.6;
  const candles = [], berries = [], swirls = [], trees = [];
  for (const side of [-1, 1]) {
    cake(K, beside(t, c0, c1, side, 2.3, side < 0 ? 30 : 24), top, { layers: PINK });
    const a = c0 * t.N + 6, b = c1 * t.N - 6, n = Math.round(((b - a) * t.step) / 4.4);
    for (let i = 0; i <= n; i++) { const k = a + ((b - a) * i) / n, w = t.wallD(Math.round(k)) + 2.3, p = t.pointAt(k, side * (w + 3.4)), q = { x: p.x, z: p.z, y: top + 0.1, ry: rng.next() * 6 }; if (Math.abs(i - n / 2) < 1) continue; if (i % 4 === (side > 0 ? 1 : 3)) candles.push({ ...q, s: 0.95 + rng.next() * 0.2, c: ['#ffffff', '#ffe08a', '#b8e8d2', '#d8c8f8'][(i >> 2) % 4] }); else if (i % 2 === 0) berries.push({ ...q, y: top + 0.2, s: 2.5 + rng.next() * 0.5 }); else swirls.push({ ...q, s: 2.0 }); }
    for (let i = 0; i < 12; i++) { const k = a + rng.next() * (b - a), p = t.pointAt(k, side * (t.wallD(Math.round(k)) + 9 + rng.next() * 11)); trees.push({ x: p.x, z: p.z, y: top, s: 1.2 + rng.next() * 0.9, ry: rng.next() * 6, c: '#fff6ea' }); }
    for (let i = 0; i < 16; i++) { const k = a + ((b - a) * (i + rng.next() * 0.6)) / 16, p = t.pointAt(k, side * (t.wallD(Math.round(k)) + 3.9)), R = t.R[Math.round(k)]; LEDGE.push({ x: p.x, z: p.z, y: top + 0.35, ry: Math.atan2(-side * R.x, -side * R.z) }); }
  }
  // the footbridge, and those who wave from it
  const km = Math.round(((c0 + c1) / 2) * t.N), o = t.P[km], R = t.R[km], ry = Math.atan2(-R.z, R.x), half = t.wallD(km) + 4.2; put(K, 'roadside', 'footbridge', [{ x: o.x, z: o.z, y: top + 0.2, ry, s: [half / 17, 1, 1] }], { near: 80 });
  for (let i = 0; i < 9; i++) { const d = (i / 8 - 0.5) * 24 + rng.next(), p = t.pointAt(km, d); LEDGE.push({ x: p.x, z: p.z, y: top + 0.36 + 2.0 * (1 - (d / half) ** 2), ry: ry + (i % 2 ? Math.PI : 0) }); }

  // the pale cake behind the pool, its arms round the fall
  const { x, z, ry: r, top: h } = CASCADE, u = (a, b) => [x + Math.cos(r) * a + Math.sin(r) * b, z - Math.sin(r) * a + Math.cos(r) * b];
  const P = [[-1, -17], [2, -18.5], [6, -22], [7, -28], [2, -33], [-9, -36], [-22, -35], [-34, -28], [-41, -13], [-42, 4], [-37, 19], [-26, 28], [-12, 33], [-1, 34], [5, 30], [5, 24], [2, 19], [-1, 17]].map(([a, b]) => u(a, b));
  K.keep({ poly: [[108, 70], [150, 62], [172, 57], [160, 72], [147, 84], [139, 100], [118, 106]] });                                              // nothing in front of the fall
  const round = P.flatMap((p, i) => { const q = P[(i + 1) % P.length], s = P[(i + P.length - 1) % P.length], e = P[(i + 2) % P.length]; return [p, [(-s[0] + 9 * p[0] + 9 * q[0] - e[0]) / 16, (-s[1] + 9 * p[1] + 9 * q[1] - e[1]) / 16]]; });
  cake(K, round, h - 0.3, { layers: CREAMY, scale: 0.95 });
  for (const [a, b, s] of [[4, -24, 3.6], [-6, -29, 2.8], [2, 23, 3.4], [-8, 27, 2.6], [-24, -24, 3.2], [-28, 18, 3]]) { const [bx, bz] = u(a, b); berries.push({ x: bx, z: bz, y: h - 0.2, s, ry: a }); }
  for (const [a, b] of [[7, -21], [-1, -30.5], [-1, -17], [6, 25], [0, 18.5], [-9, 30], [-14, -30], [-30, -26]]) { const [bx, bz] = u(a - 1.5, b); swirls.push({ x: bx, z: bz, y: h - 0.2, s: 2.3, ry: b }); }
  for (let i = 0; i <= 12; i++) { const q = (i / 12) * 2 - 1, [bx, bz] = u(3.8 + 6 * (1 - q * q) + 2.6, q * CASCADE.w * 0.47); swirls.push({ x: bx, z: bz, y: CASCADE.foot - 0.1, s: 1.7 + rng.next() * 0.6, ry: i * 2, c: i % 3 ? '#fff0dc' : '#f6c79a' }); }  // froth
  for (let i = 0; i < 9; i++) { const [bx, bz] = u(-14 - rng.next() * 20, (rng.next() - 0.5) * 44); trees.push({ x: bx, z: bz, y: h - 0.4, s: 1.3 + rng.next(), ry: i, c: ['#ffd2da', '#fff0dc', '#ffb3c4'][i % 3] }); }

  buildRoll(ctx, K, berries, swirls);
  put(K, 'roadside', 'candle', candles, { near: 60 }); put(K, 'nature', 'berry', berries, { near: 80 }); put(K, 'nature', 'dollops', swirls, { near: 60 });
  for (const v of [0, 2]) put(K, 'nature', 'floss' + v, trees.filter((_, i) => (i % 2 ? 2 : 0) === v), { near: 70 });
}

/** a swiss roll with the road through its middle: hole and skin are ellipses that follow the track */
function buildRoll(ctx, K, berries, swirls) {
  const t = ctx.track, [f0, f1] = AT.roll, k0 = Math.round(f0 * t.N), n = Math.round((f1 - f0) * t.N), IN = [14.4, 11.4], OUT = [20.2, 16.8], CY = 2.2, A = 0.42, form = new Form(), mixE = (q) => [IN[0] + (OUT[0] - IN[0]) * q, IN[1] + (OUT[1] - IN[1]) * q];
  const p = new THREE.Vector3(), R = new THREE.Vector3(), at = (i, a, [rx, ry], push = 0) => { const k = k0 + Math.floor(i), q = i - Math.floor(i), T = t.T[k], c = Math.cos(a) * rx; p.lerpVectors(t.P[k], t.P[k + 1], q); R.lerpVectors(t.R[k], t.R[k + 1], q); return [p.x + R.x * c + T.x * push, p.y + CY + Math.sin(a) * ry, p.z + R.z * c + T.z * push]; };
  const grid = (fn, nu, nv, flip) => { const p = [], uv = [], idx = [], g = new THREE.BufferGeometry(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; flip ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const ang = (u) => -A + u * (Math.PI + 2 * A), c = new THREE.Color(), tone = (hex, k) => c.set(hex).multiplyScalar(k), len = n * t.step, base = t.P[k0 + (n >> 1)];
  // which end is which: a point's place along the road, 0 … 1
  const T0 = t.T[k0 + (n >> 1)], along = (x, z) => ((x - base.x) * T0.x + (z - base.z) * T0.z) / len + 0.5;
  form.add(grid((u, v) => at(v * n, ang(u), OUT), 40, n >> 1, false), { c: '#c98544', surf: 'sponge' });
  form.add(grid((u, v) => at(v * n, ang(u), IN), 36, n, true), { surf: 'sponge', c: (x, y, z) => tone('#f0bd74', 1 - 0.38 * smooth(0, 0.35, along(x, z)) * smooth(1, 0.65, along(x, z))) });      // darker towards the middle
  form.add(grid((u, v) => { const a = 0.5 + u * (Math.PI - 1.0), w = Math.sin(u * 47) * 0.4 + Math.sin(u * 23 + 1) * 0.5, e = v < 0.5 ? -0.8 : 0.8; return at(v * n, a, [OUT[0] + 0.4 - (v === 0 || v === 1 ? 0.5 : 0), OUT[1] + 0.4 - (v === 0 || v === 1 ? 0.5 : 0)], v === 0 || v === 1 ? e * (1.0 + Math.abs(w)) : 0); }, 60, 10, true), { c: '#5a2e1b', surf: 'choc', gloss: 0.8 });
  for (const [i, s] of [[0, -1], [n, 1]]) {
    form.add(grid((u, v) => at(i, ang(u), mixE(v)), 40, 4, s < 0), { c: '#f3c680', surf: 'sponge' });
    for (let j = 0; j < 3; j++) { const pts = []; for (let q = 0; q <= 34; q++) { const a = ang(q / 34), f = (j + 0.12 + (s > 0 ? a : Math.PI - a) / 6.283) / 2.75; if (f > 0.05 && f < 0.93) pts.push(at(i, a, mixE(f), s * 0.12)); } if (pts.length > 3) form.tube(pts, 0.5, { c: '#fff4e4', surf: 'icing', jelly: 0.2, gloss: 0.2, seg: 6 }); }
    form.tube(Array.from({ length: 33 }, (_, q) => at(i, ang(q / 32), [IN[0] + 0.15, IN[1] + 0.15], s * 0.2)), 0.42, { c: '#d8345a', surf: 'choc', gloss: 0.8, jelly: 0.4, seg: 6 });                                   // jam round the hole
  }
  const ribs = 5; for (let i = 1; i < ribs; i++) form.tube(Array.from({ length: 25 }, (_, q) => at((i * n) / ribs, ang(q / 24), [IN[0] - 0.1, IN[1] - 0.1])), 0.34, { c: '#fff0dc', surf: 'piping', jelly: 0.2, seg: 6 });
  const m = mesh(K, form); m.name = 'candy-roll'; K.add(m);
  const spans = []; for (let i = 0; i < ribs; i++) for (const a of [0.75, Math.PI - 0.75, 1.25, Math.PI - 1.25]) { const E = [IN[0] - 0.5, IN[1] - 0.5], p = at((i * n) / ribs, a, E), q = at(((i + 1) * n) / ribs, a, E); spans.push([{ x: p[0], y: p[1], z: p[2] }, { x: q[0], y: q[1], z: q[2] }]); }
  K.strings(spans, { kind: 'lights', gap: 0.9, sag: 0.35, size: 2.1, glow: 3, colors: ['#ffd98a', '#ffb8c4', '#fff0c8', '#ffcf7a'], line: '#7c4a2e' });
  for (let i = 0; i < 4; i++) { const p = at(((i + 0.5) * n) / 4, Math.PI / 2, OUT); berries.push({ x: p[0], y: p[1] + 0.6, z: p[2], s: 3.4, ry: i }); for (const a of [1.15, Math.PI - 1.15]) { const q = at(((i + 0.5) * n) / 4, a, OUT); swirls.push({ x: q[0], y: q[1] + 0.25, z: q[2], s: 2.6, ry: i }); } }
  K.keep({ path: Array.from({ length: 6 }, (_, i) => { const p = t.P[k0 + Math.round((i * n) / 5)]; return [p.x, p.z]; }), width: 46 });
}
