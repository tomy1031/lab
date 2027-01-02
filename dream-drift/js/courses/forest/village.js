// courses/forest/village.js — the root village along the start straight, the great tree, the root that arches over the road
import { Shape, shapeDist } from '../../track/kit/index.js';
import * as THREE from 'three';
import { hero, beside, lanterns, clear } from './hero.js';
import { TREE, LAP, POND, sight, within } from './plan.js';
import { greatCrown, giantCrowns } from './crown.js';

const HOMES = [ // lap fraction, metres outside the wall (- left, + right), size, turn
  [0.986, -12, 1.0, 0.25], [0.075, 13, 1.05, -0.2], [0.938, 14, 0.95, 0]], COTS = [[0.022, 11.5, 1.0, -0.15], [0.052, -12.5, 1.05, 0.2], [0.905, 12, 1, 0], [0.965, 13, 0.92, 0.1], [0.92, -13, 0.95, 0]], INNS = [[0.0, 10, 0.95, -0.2], [0.10, -13, 1.05, 0.3], [0.885, -11, 1, 0]];

export function buildVillage(K) {
  const at = (list, reach) => list.map(([f, off, s, turn]) => clear(K, beside(K, f, off, { s, turn }), reach)), homes = at(HOMES, 14.2), cots = at(COTS, 12.4), inns = at(INNS, 8.6);
  hero(K, 'tree', 'tree', [{ x: TREE.x, y: TREE.y - 1, z: TREE.z, ry: 0 }], { near: 118 }); greatCrown(K);
  const d = K.q0.name === 'high' ? 1 : 0.68;                                       // (on the grid everything is in view at once, eight karts too)
  hero(K, 'giants', 'home', homes, { near: 56 * d }); hero(K, 'giants', 'cot', cots, { near: 52 * d }); hero(K, 'giants', 'stump', inns, { near: 40 * d }); giantCrowns(K, [...homes, ...cots]);
  for (const s of [...homes, ...cots]) K.keep({ circle: [s.x, s.z, 9.5 * s.s] }); for (const s of inns) K.keep({ circle: [s.x, s.z, 7 * s.s] });
  // the arch: its long end runs up to the great tree
  const t = K.ctx.track, k = Math.round(LAP.arch * t.N), R = t.R[k], P = t.pointAt(k, 2); hero(K, 'giants', 'arch', [{ x: P.x, y: P.y - 0.6, z: P.z, ry: Math.atan2(-R.z, R.x) }], { near: 80 });
  // bare giants between the houses and all round the lap
  const dry = (x, z) => (shapeDist(POND, x, z) > 6 && Math.hypot(x - TREE.x, z - TREE.z) > 54 && !sight(x, z) ? 1 : 0), giants = [...K.beside({ n: 20, min: 12, max: 22, gap: 24, where: dry }), ...K.beside({ n: { high: 24, mid: 20, low: 12, vr: 9 }[K.q0.name], min: 26, max: 70, gap: 24, where: dry })].map((s) => { const q = 0.85 + K.rng.next() * 0.45; clear(K, s, 15.2 * q); let y = K.height(s.x, s.z); for (let i = 0; i < 6; i++) y = Math.min(y, K.height(s.x + Math.cos(i * 1.05) * 6 * q, s.z + Math.sin(i * 1.05) * 6 * q) + 0.7); return { ...s, s: q, y }; }); // (on a slope a tree stands on its lowest root)
  hero(K, 'giants', 'giant', giants, { near: 38 }); giantCrowns(K, giants); for (const s of giants) K.keep({ circle: [s.x, s.z, 5.5 * s.s] });
  bridges(K, homes, cots);
  // roots that creep up to the fence
  const roots = K.along({ every: 46, off: 5.4, jitter: 14, face: 'along' }).filter((s) => shapeDist(POND, s.x, s.z) > 4 && !within(s.p / t.N, LAP.log)).map((s) => ({ ...s, ry: s.ry + Math.PI / 2 + (K.rng.next() - 0.5) * 0.3, s: 0.9 + K.rng.next() * 0.5 }));
  hero(K, 'giants', 'root', roots, { near: 40, far: 170 });
  // lanterns along both sides of the street, from house to house
  const pole = (f, off, y) => { const p = beside(K, f, off); return [p.x, K.height(p.x, p.z) + y, p.z]; };
  lanterns(K, [[0.93, 0.952, 7], [0.952, 0.975, 7], [0.99, 0.012, 7], [0.026, 0.046, -7], [0.06, 0.082, 7], [0.915, 0.94, -7], [0.94, 0.966, -7], [0.008, 0.026, -7], [0.082, 0.10, 7]].map(([a, b, o]) => [pole(a, o, 8.4), pole(b, o * 1.1, 7.8)]), { size: 1.25 });
  // gates of bent branches with a string of lanterns, where the forest would be too dark
  const gate = new Shape(), G = [0.342, 0.374, 0.406, 0.436, 0.862, 0.893]; gate.tube([[0, -0.8, 0], [0.12, 2.4, 0], [-0.1, 5.2, 0.1], [0.75, 7.6, 0.25], [2.1, 8.5, 0.3]], [0.42, 0.32, 0.26, 0.19, 0.08], { c: '#a08aa2', surf: 'bark', seg: 9 }).tube([[-0.05, 5.0, 0.1], [-0.9, 6.6, 0], [-1.0, 8.0, -0.2]], [0.19, 0.13, 0.05], { c: '#a08aa2', surf: 'bark', seg: 7 }).lathe([[0.95, -0.3], [0.8, 0.25], [0.35, 0.5]], { c: '#5aa062', surf: 'smooth', seg: 10 });
  const posts = G.flatMap((f) => [-1, 1].map((q) => { const p = beside(K, f, q * 0.9); return { ...p, ry: Math.atan2(-Math.cos(p.ry), Math.sin(p.ry)) }; })); K.place(gate, posts, { name: 'gate', far: 190 });
  lanterns(K, G.map((_, i) => [0, 1].map((q) => { const p = posts[i * 2 + q]; return [p.x + Math.cos(p.ry) * 1.9, K.height(p.x, p.z) + 8.3, p.z - Math.sin(p.ry) * 1.9]; })), { gap: 2.5, sag: 1.3, size: 1.4, name: 'gate-lamp' });
  return { homes, cots, inns, giants };
}

/** rope bridges from balcony to balcony, over the road */
function bridges(K, homes, cots) {
  const out = (h, y, r) => [h.x + Math.sin(h.ry) * r * h.s, K.height(h.x, h.z) + y * h.s, h.z + Math.cos(h.ry) * r * h.s], s = new Shape();
  for (const [a, b] of [[out(homes[0], 12.7, 6.6), out(cots[0], 9.1, 5.6)], [out(cots[1], 9.1, 5.8), out(homes[1], 12.7, 6.7)]]) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(L / 0.62), ry = Math.atan2(b[0] - a[0], b[2] - a[2]), sx = Math.cos(ry), sz = -Math.sin(ry), P = (t, side = 0, up = 0) => { const sag = Math.sin(t * Math.PI) * 1.7; return [a[0] + (b[0] - a[0]) * t + sx * side, a[1] + (b[1] - a[1]) * t - sag + up, a[2] + (b[2] - a[2]) * t + sz * side]; };
    for (let i = 0; i <= n; i++) s.add(new THREE.BoxGeometry(1.7, 0.09, 0.42), { at: P(i / n), rot: [0, ry, Math.sin(i * 7.3) * 0.05], c: i % 3 ? '#b98a6e' : '#96706a', surf: 'wood' });
    for (const q of [-0.86, 0.86]) { for (const h of [0.0, 1.05]) s.tube(Array.from({ length: 13 }, (_, i) => P(i / 12, q, h)), h ? 0.055 : 0.045, { c: '#f0d8a0', surf: 'cloth', seg: 5 }); for (let i = 1; i < 12; i++) s.tube([P(i / 12, q, 0), P(i / 12, q, 1.05)], 0.03, { c: '#e0c48c', seg: 4 }); }
    for (let i = 1; i < 8; i++) { const p = P(i / 8, i % 2 ? 0.86 : -0.86, -0.15); s.tube([p, [p[0], p[1] - 0.6, p[2]]], 0.02, { c: '#6a5064', seg: 4 }).lathe([[0.04, 0], [0.24, 0.1], [0.36, 0.34], [0.34, 0.5], [0.2, 0.7], [0, 0.74]], { at: [p[0], p[1] - 1.3, p[2]], c: ['#ffb648', '#ffb648', '#ff9ac8'][i % 3], glow: 0.72, seg: 10 }); }
  }
  K.merge(s, { name: 'bridges', cast: K.q0.fine });
}
