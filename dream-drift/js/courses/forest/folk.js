// courses/forest/folk.js — the hozukin with their lantern-fruit hoods, owls, deer with shining antlers. They hop when the karts come.
import { hero, beside, heroGeo } from './hero.js';
import { waking, LAP as LAPS } from './wake.js';
import { swarm } from './air.js';
import { TREE, POND, LAP } from './plan.js';
import { Shape } from '../../track/kit/index.js';

const HOP = 'float ph = aLap.y * 6.283, b = kTime * 5.2 + ph * 3.0, j = max(0.0, sin(b)) * (0.10 + 0.75 * w.x) * step(0.35, aLap.y + w.x); float sq = 1.0 - 0.10 * w.x * max(0.0, -sin(b)); transformed.y = transformed.y * sq + j; transformed.xz /= sqrt(sq); float ti = sin(kTime * 1.6 + ph) * 0.05 * (1.0 + w.x); transformed.x += position.y * ti;';
const OWL = 'float hd = smoothstep(0.72, 0.86, position.y), tn = 0.9 * hd * smoothstep(-0.2, 0.5, sin(kTime * 0.55 + aLap.y * 20.0)) * sin(floor(kTime * 0.35 + aLap.y * 9.0) * 2.1); float cs = cos(tn), sn = sin(tn); transformed.xz = mat2(cs, -sn, sn, cs) * transformed.xz; transformed.y += 0.02 * sin(kTime * 1.4 + aLap.y * 9.0) + 0.12 * hd * exp(-w.y * 2.0) * sin(w.y * 14.0);';
const GLIDE = 'float fl = sin(kTime * 5.0 + aLap.y * 20.0) * (0.35 + 0.65 * step(0.0, sin(kTime * 0.6 + aLap.y * 30.0))); transformed.y += abs(position.x) * abs(position.x) * 0.16 * fl; float an = kTime * (0.10 + 0.05 * aLap.y) + aLap.y * 6.283, rr = 26.0 + aLap.y * 26.0; transformed.x += rr; transformed.y += sin(an * 3.0) * 2.0; float cs = cos(an), sn = sin(an); transformed.xz = mat2(cs, -sn, sn, cs) * transformed.xz;';
const DEER = 'float up = smoothstep(1.75, 2.4, position.y); transformed.x += up * 0.10 * sin(kTime * 0.7 + aLap.y * 20.0); transformed.y += 0.012 * sin(kTime * 1.5 + aLap.y * 9.0) * smoothstep(0.8, 1.4, position.y);';

export function buildFolk(K, wake, { pads = [], bed }) {
  const t = K.ctx.track, R = K.rng, folk = waking(K, wake, 'folk', { rest: 0.75, gain: 0.7, light: 0.05, move: HOP }), out = { lamp: [], wave: [], drum: [] }, names = ['lamp', 'wave', 'lamp', 'wave', 'drum'];
  const add = (f, off, o = {}) => { const s = beside(K, f, off, { s: 1.25 + R.next() * 0.5, turn: (R.next() - 0.5) * 0.5, ...o }); if (o.y === undefined && K.keeps.some((k) => k.circle && (k.circle[0] - s.x) ** 2 + (k.circle[1] - s.z) ** 2 < (k.circle[2] * 0.62) ** 2)) return; out[names[Math.floor(R.next() * 5)]].push(s); };
  // the whole village has come out to watch; more of them near the line
  for (let i = 0; i < 112; i++) { const k = R.next(), f = 0.915 + k * 0.185; add(f, R.sign() * (0.8 + R.next() * 3.4)); }
  // small parties elsewhere round the lap
  for (const [f, side, n] of [[0.135, 1, 4], [0.16, -1, 5], [0.345, -1, 5], [0.385, 1, 5], [0.425, -1, 5], [0.585, 1, 4], [0.618, -1, 5], [0.655, 1, 4], [0.69, -1, 5], [0.722, 1, 4], [0.765, 1, 5], [0.80, -1, 5], [0.835, 1, 5], [0.865, -1, 5]]) for (let i = 0; i < n; i++) add(f + (i - n / 2) * 0.0016, side * (0.9 + R.next() * 2.2));
  pads.forEach((p, i) => { if (i % 3 === 0) { const s = beside(K, p.lap, p.side); out[names[i % 5]].push({ x: p.x, z: p.z, y: POND.level + 0.1, ry: s.ry, lap: p.lap, s: 0.95 }); } }); // (they ride on the lotus leaves)
  if (bed) out.drum.push({ ...bed, x: bed.x + 7.5, z: bed.z + 3, s: 1.1 });
  for (const [n, l] of Object.entries(out)) hero(K, 'folk', n, l, { near: 16, far: 120, mat: folk, attrs: LAPS, thin: 'people', cast: true });

  // owls on their posts, and a few on the wing round the great tree
  const post = new Shape(), posts = [0.018, 0.06, 0.125, 0.17, 0.34, 0.40, 0.44, 0.60, 0.64, 0.74, 0.82, 0.88, 0.95].map((f, i) => ({ ...beside(K, f, (i % 2 ? 1 : -1) * 1.5), s: 1.25 })); post.tube([[0, -0.4, 0], [0.06, 1.2, 0], [-0.04, 2.6, 0.05]], [0.24, 0.17, 0.14], { c: '#8f7a94', surf: 'bark', seg: 8 }).tube([[-0.02, 2.3, 0], [0.3, 2.62, 0], [0.75, 2.7, 0.05]], [0.1, 0.09, 0.05], { c: '#8f7a94', surf: 'bark', seg: 7 }).tube([[-0.75, 2.62, 0], [0, 2.6, 0], [0.75, 2.68, 0]], [0.07, 0.11, 0.07], { c: '#a08aa2', surf: 'bark', seg: 7 });
  K.place(post, posts, { name: 'owl-post', far: 130 }); const owl = waking(K, wake, 'owl', { rest: 0.8, gain: 1.4, move: OWL }); hero(K, 'folk', 'owl', posts.map((p) => ({ ...p, y: K.height(p.x, p.z) + 2.66 * p.s })), { near: 34, far: 140, mat: owl, attrs: LAPS });
  swarm(K, 'owls', heroGeo('folk', 'owlfly_far'), waking(K, wake, 'owlfly', { rest: 0.8, gain: 0, move: GLIDE }), [0.1, 0.35, 0.6, 0.85].map((r, i) => ({ x: TREE.x + (i - 1.5) * 9, y: TREE.y + 26 + i * 7, z: TREE.z + 40 + i * 6, s: 1.5, rnd: r })));

  // deer at the edge of the light
  const deer = waking(K, wake, 'deer', { rest: 0.9, gain: 0.9, move: DEER }), herd = []; for (const [f, off, n] of [[0.362, 9, 3], [0.41, -8, 3], [0.635, 12, 2], [0.71, -10, 3], [0.846, 9, 3], [0.155, 10, 2]]) for (let i = 0; i < n; i++) { const s = beside(K, f + (i - 1) * 0.006, off + Math.sign(off) * R.next() * 5, { turn: (R.next() - 0.5) * 2.4 }); if (K.free(s.x, s.z, 3)) herd.push({ ...s, s: 1.15 + R.next() * 0.35 }); }
  hero(K, 'folk', 'deer', herd.filter((_, i) => i % 3 !== 1), { near: 45, far: 220, mat: deer, attrs: LAPS }); hero(K, 'folk', 'graze', herd.filter((_, i) => i % 3 === 1), { near: 45, far: 220, mat: deer, attrs: LAPS });
  return { folk: out };
}
