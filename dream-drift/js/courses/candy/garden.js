// courses/candy/garden.js — the pudding mountain, the cotton-candy orchard, hills that wobble, cakes that lie about like rocks, lawns of
// pistachio sugar with icing flowers, whipped cream along the edges.
import { AT, FALL, ISLAND, RIVER, SPOTS, inland, rim } from './plan.js';
import { riverDist } from './land.js';
import { put } from './stuff.js';

const FLOSS = ['#ffb3c4', '#ffd2da', '#dcc8f6', '#fff0dc', '#ffc0b0', '#ff9db6'], DROPS = ['#e0405e', '#5fbf7a', '#f2a62c', '#7a68cc', '#58b7c9'];
export function buildGarden(ctx, K) {
  const { pudding: P } = SPOTS, rng = K.rng, t = ctx.track, [o0, o1] = AT.orchard, dry = (m) => (x, z) => (rim(x, z) < -m && riverDist(x, z) > 2 ? 1 : 0), size = (list, a, b, extra = () => 0) => list.map((s) => ({ ...s, s: a + rng.next() * (b - a), ...extra(s) }));
  put(K, 'nature', 'pudding', [{ x: P.x, z: P.z, y: K.height(P.x, P.z) - 1 }], { near: 150 }); K.keep({ circle: [P.x, P.z, P.r + 6] });

  // big things first: hills of jelly, rolls, slices and ring cakes in the middle ground
  const kinds = { jelly0: [], jelly1: [], jelly2: [], jelly3: [], roll: [], slice: [], baum: [] }, ks = Object.keys(kinds);
  const lay = (list, a, b) => list.forEach((s) => { const k = rng.pick(ks), j = k.startsWith('jelly'); kinds[k].push({ ...s, y: s.y - 0.2, s: (j ? 5.2 : 1) * (a + rng.next() * (b - a)) }); K.keep({ circle: [s.x, s.z, (j ? 4.6 : 3.8) * b] }); });
  const hills = (list) => list.forEach((s) => { const k = 1.15 + rng.next() * 0.55; kinds['jelly' + Math.floor(rng.next() * 4)].push({ ...s, y: s.y - 0.2, s: 5.2 * k }); K.keep({ circle: [s.x, s.z, 4.6 * k] }); });
  close(K, t, rng);
  lay(K.beside({ n: 13, min: 26, max: 58, gap: 24, from: o0, to: o1, where: dry(16) }), 2.2, 3.4); lay(K.beside({ n: 9, min: 26, max: 62, gap: 26, from: 0.76, to: 0.93, where: dry(14) }), 1.8, 3);
  hills(K.beside({ n: 16, min: 10.5, max: 17, gap: 19, from: AT.honey[0], to: AT.roll[0], where: dry(9) })); hills(K.beside({ n: 7, min: 10.5, max: 17, gap: 24, from: 0.7, to: 0.79, where: dry(9) }));
  lay(K.beside({ n: 22, min: 6, max: 15, gap: 17, from: o0, to: o1 + 0.01, face: 'road', where: dry(9) }), 1.0, 1.5); lay(K.beside({ n: 12, min: 6, max: 16, gap: 18, from: 0.76, to: 0.9, face: 'road', where: dry(9) }), 0.85, 1.25);
  kinds.slice.push({ x: 254, z: -188, y: K.height(254, -188) - 0.6, ry: 0.55, s: 4.6 }); K.keep({ circle: [254, -188, 17] });                 // a slice as big as a hill at the end of the orchard
  for (const k of ks) put(K, 'nature', k, kinds[k], { near: 70, wobble: k.startsWith('jelly') ? 20 : 0 });

  const trees = [...K.along({ from: AT.glaze[0] + 0.008, to: AT.glaze[1] - 0.006, every: 10.5, off: 2.5, jitter: 2, margin: 1.6 }).map((p) => ({ ...p, big: 1 })), ...K.beside({ n: 170, min: 4.5, max: 52, gap: 6, power: 1.4, from: o0, to: o1, where: dry(7) }), ...K.beside({ n: 90, min: 5, max: 60, gap: 7.5, from: 0.76, to: 0.97, where: dry(8) }), ...K.beside({ n: 26, min: 34, max: 60, gap: 9, from: 0.0, to: 0.13, where: dry(9) })];
  for (const v of [0, 1, 2]) put(K, 'nature', 'floss' + v, size(trees.filter((_, i) => i % 3 === v), 0.85, 1.4, (s) => ({ c: rng.pick(FLOSS), ...(s.big ? { s: 1.45 + rng.next() * 0.4 } : {}) })), { near: 60 });

  // small things by the road, in groups with room between them
  const grove = { cluster: { n: 5, r: 2.6 }, gap: 1.1 }, side = (n, min, max, o = {}) => [...K.beside({ n, min, max, from: 0.195, to: o1 + 0.01, where: dry(5), ...o }), ...K.beside({ n: Math.round(n * 0.55), min, max, from: 0.70, to: 0.93, where: dry(5), ...o })];
  put(K, 'nature', 'gumdrop', size(side(130, 1, 14, grove), 0.7, 1.9, () => ({ c: rng.pick(DROPS) })), { near: 30, far: 150, wobble: 9 });
  put(K, 'nature', 'berry', size(side(44, 1.2, 12, { cluster: { n: 3, r: 1.8 }, gap: 1.4 }), 1.2, 2.4), { near: 40, far: 170 });
  for (const v of [0, 1, 2, 3]) put(K, 'nature', 'mac' + v, size(side(16, 1.4, 11, { gap: 3 }), 1.6, 3.4), { near: 30, far: 150 });
  put(K, 'nature', 'dollops', size([...side(60, 0.7, 16, { gap: 3 }), ...K.beside({ n: 60, min: 16, max: 90, gap: 4, where: (x, z) => (rim(x, z) > -14 && rim(x, z) < -8.5 ? 1 : 0) }), ...banks(K)], 0.9, 1.9), { near: 28, far: 160 });
  put(K, 'nature', 'dollops', K.line(ISLAND.poly, { every: 3.4, closed: true }).map((p, i) => { const x = p.x - Math.cos(p.ry) * 3.1, z = p.z + Math.sin(p.ry) * 3.1, s = rim(x, z) < rim(p.x, p.z) ? 1 : -1, X = p.x - s * Math.cos(p.ry) * 3.1, Z = p.z + s * Math.sin(p.ry) * 3.1; return { x: X, z: Z, y: K.height(p.x - s * Math.cos(p.ry) * 8.5, p.z + s * Math.sin(p.ry) * 8.5) + 0.35, ry: i * 1.7, s: 1.5 + (i % 3) * 0.25, c: i % 2 ? '#ffc4d0' : '#fff8f0' }; }).filter((p) => K.offRoad(p.x, p.z) > 1.5), { near: 30, far: 230 }); // a piped border, as on every good cake
  put(K, 'nature', 'heart', K.along({ from: o0, to: 0.93, every: 62, off: 1.6 }).filter((p) => rim(p.x, p.z) < -4).map((p) => ({ ...p, s: 1.15 })), { near: 40, far: 190 });

  K.grass({ kind: 'lawn', min: 0.35, max: 20, density: 4.2, height: 1.25, wear: 1.2, colors: { root: '#8fbf88', tips: ['#b9e0a2', '#e2f3bc'] }, where: (x, z) => (rim(x, z) < -8 && riverDist(x, z) > 3 && Math.abs(x) + (z < -80 || z > 214 ? 60 : 0) > 40 ? 1 : 0), far: 48, flowers: [{ kind: 'daisy', colors: ['#ff8fa8', '#fff2dc', '#ffd76a', '#c9b2f0'], density: 0.7, patch: 0.45, height: 1.1 }] });
  piers(ctx, K);
}
/** the first five metres beside the road: hedges of piped cream with gaps, something to look at every fifteen metres, lights over the avenue */
const ROW = { glaze: ['lolly', 'parfait', 'cookies', 'cone', 'lolly', 'cookies'], honey: ['chocbar', 'cone', 'cookies', 'lolly', 'parfait', 'chocbar'], bridge: ['cookies', 'chocbar', 'lolly'], back: ['lolly', 'cone', 'parfait'] };
const HEDGE = { glaze: ['#ffffff', '#ffc4d0'], honey: ['#fff0b8', '#d6f0c4'], back: ['#c8ecd4', '#ffffff'], bridge: ['#fff0dc', '#ffd2b0'] };
function close(K, t, rng) {
  const pick = {}, hedge = [], range = { glaze: AT.glaze, honey: [AT.honey[0], AT.sky[0] - 0.008], bridge: [AT.sky[1] + 0.01, AT.back[0]], back: [AT.back[0], AT.back[1]] }; let n = 0;
  for (const [place, [f0, f1]] of Object.entries(range)) {
    const back = place === 'back';
    for (const p of K.along({ from: f0 + 0.006, to: f1 - 0.004, every: back ? 26 : 15, off: back ? 3.0 : 4.0, jitter: 3, margin: 2.6, face: 'road' })) { if (rim(p.x, p.z) > -7 || riverDist(p.x, p.z) < 4) continue; const kind = ROW[place][n++ % ROW[place].length], s = kind === 'chocbar' ? 1.05 : kind === 'parfait' ? 0.95 : 1.1; (pick[kind] ??= []).push({ ...p, y: p.y - 0.1, s: s * (0.9 + rng.next() * 0.25), ry: p.ry + (rng.next() - 0.5) * 0.9 + (kind === 'lolly' ? 0.6 * p.side : 0), c: kind === 'lolly' ? rng.pick(['#ffffff', '#ffe9a8', '#c8f0dc', '#dccdf8']) : '#ffffff' }); K.keep({ circle: [p.x, p.z, kind === 'lolly' ? 1.2 : 2.6] }); }
    for (const [i, p] of K.along({ from: f0 + 0.004, to: f1 - 0.004, every: 4.35, off: 1.15, face: 'road', margin: 0.8 }).entries()) if (((i >> 1) + p.side * 2 + 40) % 7 < 4 && rim(p.x, p.z) < -6 && riverDist(p.x, p.z) > 3) { hedge.push({ ...p, c: HEDGE[place][((i >> 1) / 7 | 0) % 2], s: [1, 0.85 + rng.next() * 0.3, 1] }); K.keep({ circle: [p.x, p.z, 1.5] }); }
  }
  for (const [kind, list] of Object.entries(pick)) put(K, 'roadside', kind, list, { near: 48, far: 300 }); put(K, 'roadside', 'hedge', hedge, { near: 32, far: 170 });
  const spans = [], [a, b] = AT.glaze; for (let f = a + 0.014; f < b - 0.01; f += 21 / (t.N * t.step)) { const k = Math.round(f * t.N), w = t.wallD(k) + 2.2, p = t.pointAt(k, -w), q = t.pointAt(k + 2, w); spans.push([{ x: p.x, y: t.P[k].y + 8.2, z: p.z }, { x: q.x, y: t.P[k].y + 8.2, z: q.z }]); }
  K.strings(spans, { kind: 'lights', gap: 1.25, sag: 1.3, size: 2.0, glow: 2.6, colors: ['#ffe2a0', '#ffb0c0', '#fff4d8', '#b8ecd4'], line: '#a06a4a' });
}
/** cream piped along both banks of the river, and round the lip of the fall */
function banks(K) {
  const out = []; for (const s of [-1, 1]) for (const p of K.line(RIVER.path, { every: 2.3 })) { const x = p.x + Math.cos(p.ry) * s * (RIVER.width / 2 + 1.4), z = p.z - Math.sin(p.ry) * s * (RIVER.width / 2 + 1.4); if (rim(x, z) < -4 && K.offRoad(x, z) > 0.8 && x < FALL.x) out.push({ x, z, y: K.height(x, z), ry: x * 3 }); } return out;
}
/** the sticks the skyway stands on */
function piers(ctx, K) {
  const t = ctx.track, out = []; for (let k = Math.round(0.512 * t.N); k < 0.69 * t.N; k += Math.round(26 / t.step)) { const p = t.P[k]; if (rim(p.x, p.z) > 2) out.push({ x: p.x, z: p.z, y: p.y - 1.5, ry: Math.atan2(t.T[k].x, t.T[k].z), s: [2.4, 1, 1.6] }); }
  put(K, 'nature', 'pier', out, { near: 90 });
}
