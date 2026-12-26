// courses/bokor/dressing.js — everything that grows, stands and lives beside the road, zone by zone (docs/cambodia/bokor.md, 3.3 and 4)
import { open, modelParts, shapeDist } from '../../track/kit/index.js';
import { Shape } from '../../track/kit/shape.js';
import { fbm2 } from '../../track/kit/land.js';
import * as khmer from '../khmer.js';
import './people.js';
import { sm } from './place.js';

const HEATH = { leaf: ['#3d420f', '#6b7026', '#a59c4c'], bark: '#6b5a48' }, PINK = { leaf: ['#3f4a1c', '#6d7a34', '#a3a552'], bark: '#6b5a48', blossom: '#d873a8' };
const CONIFER = { leaf: ['#1c3320', '#37563a', '#7f8f58'], bark: '#b3a896' }, FOREST = { leaf: ['#13280f', '#2f4a22', '#6f8240'], bark: '#b9b0a0' }, FERN = { leaf: ['#1f4a1e', '#4a7a30', '#9ab850'], bark: '#4a3828' };
const BOUGAIN = { leaf: ['#2f5a24', '#4f7f34', '#8aa94a'], bark: '#6a5a48', blossom: '#b8429a' };

export function dressing(ctx, P, G, M) {
  const K = open(ctx), t = ctx.track, q = K.q0?.name || ctx.quality, few = q === 'low' || q === 'vr' ? 0.5 : q === 'mid' ? 0.75 : 1, n = (v) => Math.round(v * few), at = P.at;
  const steep = (x, z) => Math.hypot(K.height(x + 1.5, z) - K.height(x - 1.5, z), K.height(x, z + 1.5) - K.height(x, z - 1.5)) / 3;
  const heath = (x, z) => 1 - G.wood(x, z), road = (s) => t.P[s.p].y, local = (p, x, z, o = {}) => { const c = Math.cos(p.ry), s = Math.sin(p.ry); return { x: p.x + x * c + z * s, z: p.z - x * s + z * c, ry: p.ry + (o.turn || 0), ...o }; };
  // what must stay open: the ground of the landmarks and the places where people gather
  const villas = [{ ...at(0.073, 25), turn: 0.25 }, { ...at(0.169, -21), turn: -0.2 }, { ...at(0.352, 27), turn: 0.3 }, { ...at(0.958, 30), turn: -0.35 }];
  const clear = [...villas.map((v) => [v, 7]), [P.palace, 27, 3], [P.church, 13], [at(0.108, -21), 8], [at(0.116, -21), 9], [at(0.124, -20), 7], [P.tower, 8], [P.wat, 25], [local(P.yeay, 0, 10), 23.5], [P.gate, 9], [P.black, 24], [P.fall, 19], [P.view, 11], [P.hotel, 42]]; for (const [p, r] of clear) K.keep({ circle: [p.x, p.z, r] });
  const parking = local(P.palace, 6, 58); K.keep({ circle: [parking.x, parking.z, 13] }); const stalls = [0.6, 0.61, 0.62, 0.63, 0.64, 0.65, 0.66].map((f) => at(f, -20.5)); for (const s of stalls) K.keep({ circle: [s.x, s.z, 6] });
  const picnic = [at(0.592, 25), at(0.607, 27), at(0.623, 24)]; for (const s of picnic) K.keep({ circle: [s.x, s.z, 6] });

  // nothing tall between the road and the falls, or between the climb and Lok Yeay Mao: the first sight of her is from 78 % on
  const xz = (p) => [p.x, p.z], sight = { poly: [xz(at(0.775, -3)), xz(at(0.84, -4)), xz(at(0.915, -2)), xz(local(P.yeay, -30, 0)), xz(local(P.yeay, 30, 0))] }, falls = { poly: [xz(at(0.635, 6)), xz(at(0.7, 6)), xz(local(P.fall, 19, 2)), xz(local(P.fall, -19, 2))] }, open_ = (x, z) => (shapeDist(sight, x, z) < 3 || shapeDist(falls, x, z) < 1.5 ? 0 : 1);

  plants(); rocks(); palace(); heathRoad(); viewpoint(); jump(); temple(); foot(); statue(); animals(); signs();

  function plants() {
    // dry grass of the table with flowers in it, long green grass under the trees, silver heads at the forest edge
    K.grass({ kind: 'meadow', min: -1.5, max: 30, density: 5.4, height: 0.95, wear: 3.4, colors: { root: '#4a4a22', tips: ['#7f8440', '#d2c67c'] }, where: heath, flowers: [{ kind: 'daisy', colors: ['#d873a8', '#f0d9e6'], density: 0.5, patch: 0.3 }] });
    K.grass({ kind: 'meadow', min: -1.4, max: 34, density: 4.2, height: 1.15, wear: 2.6, colors: { root: '#2f4a1c', tips: ['#5d7d2e', '#a3b85a'] }, where: G.wood, seed: 5 });
    // low rounded shrubs, some in flower
    const low = (o) => K.beside({ min: 2.2, max: 30, gap: 1.1, power: 1.4, where: (x, z) => heath(x, z) * sm(0.36, 0.62, fbm2(x * 0.05 + 3, z * 0.05, 3)) * 1.3, ...o });
    K.trees('bush', low({ n: n(330), cluster: { n: 5, r: 4 } }), { height: [0.7, 1.9], palette: HEATH, tint: 0.3, variants: 2 }); K.trees('flowerBush', low({ n: n(80), max: 14 }), { height: [0.8, 1.6], palette: PINK, variants: 1 });
    K.trees('bush', K.beside({ n: n(130), min: 2, max: 40, gap: 1.4, power: 1.3, cluster: { n: 4, r: 4 }, from: 0.67, to: 0.93, where: (x, z) => G.wood(x, z) * 0.9 + 0.1 }), { height: [0.7, 1.7], palette: { leaf: ['#23451c', '#4d7430', '#9ab450'], bark: '#6b5a48' }, variants: 1, seed: 4 });
    // the green bank under Lok Yeay Mao: low flowering shrubs, nothing that could hide her
    K.trees('bush', K.beside({ n: n(100), side: 1, from: 0.79, to: 0.925, min: 2, max: 34, gap: 1.5, cluster: { n: 4, r: 3.5 } }), { height: [0.6, 1.2], palette: { leaf: ['#2a4a1a', '#5a7c2c', '#a6b654'], bark: '#6b5a48' }, tint: 0.3, variants: 1, seed: 14 }); K.trees('flowerBush', K.beside({ n: n(42), side: 1, from: 0.79, to: 0.925, min: 2, max: 30, gap: 2, cluster: { n: 3, r: 3 } }), { height: [0.7, 1.2], palette: BOUGAIN, variants: 1, seed: 15 });
    // the dwarf conifers of the table: thin pale trunks, flat windswept tops, never higher than a house
    const dwarf = (o) => K.beside({ gap: 2.6, min: 5, max: 70, power: 0.8, cluster: { n: 5, r: 9 }, where: (x, z) => heath(x, z) * open_(x, z) * (K.height(x, z) > 9 ? 1 : 0), ...o });
    K.trees('jungle', dwarf({ n: n(120), side: 1, from: 0.84, to: 0.48 }).concat(dwarf({ n: n(80), side: -1, from: 0.05, to: 0.275, min: 2.5, max: 13, gap: 3.2 })), { height: [3.6, 6.6], palette: CONIFER, variants: 2, near: 0.42, lean: 0.12, tint: 0.2 });
    // golden plumes in clumps on the heath, and white orchids and pitcher plants in the wet hollows
    K.grass({ kind: 'reed', min: -0.6, max: 16, density: 1.1, height: 0.82, wear: 1, seed: 9, colors: { root: '#66602c', tips: ['#c9b26a', '#f1e2b0'] }, where: (x, z) => heath(x, z) * sm(0.56, 0.68, fbm2(x * 0.11 + 60, z * 0.11, 2)) });
    // the table goes on: scrub and small trees all over the middle of it, so that no hill lies bare
    const middle = K.around({ n: n(330), min: 26, max: 150, gap: 5, cluster: { n: 4, r: 9 }, where: (x, z) => (G.side(x, z).s > 0 ? open_(x, z) * (steep(x, z) > 1 ? 0.2 : 1) : 0) }); K.trees('bush', middle.filter((_, i) => i % 3), { height: [1.8, 3.4], palette: { leaf: ['#2c3f16', '#566c28', '#97a04c'], bark: '#6b5a48' }, tint: 0.3, variants: 1, seed: 12 }); K.trees('jungle', middle.filter((_, i) => i % 3 === 0), { height: [4, 7.5], palette: CONIFER, variants: 2, near: 0.42, lean: 0.12, tint: 0.2, seed: 3 });
    // trees on the slope below the edge: only their tops show, the view stays free
    const below = (s, h) => K.height(s.x, s.z) + h < road(s) - 1.5; K.trees('jungle', K.beside({ n: n(150), side: -1, from: 0.04, to: 0.46, min: 9, max: 62, gap: 5 }).filter((s) => below(s, 15)).map((s) => ({ ...s, h: 9 + (s.x * 7.3 % 5 + 5) % 5 })), { palette: FOREST, variants: 2, near: 0.5 });
    // the rainforest of the climb: tall straight pale trunks behind, small trees and ferns in front
    const inWood = (o) => K.beside({ from: 0.545, to: 0.86, where: (x, z) => G.wood(x, z) * open_(x, z), ...o });
    K.trees('jungle', inWood({ n: n(170), min: 5, max: 75, gap: 5.5, power: 0.75 }), { height: [15, 25], palette: FOREST, variants: 3, near: 0.8 });
    K.trees('broadleaf', inWood({ n: n(110), min: 3.5, max: 30, gap: 3.2 }), { height: [4, 8], palette: { leaf: ['#1c3a18', '#3f6128', '#86a04a'], bark: '#7a6a58' }, variants: 2 });
    K.trees('fern', inWood({ n: n(170), min: 1.2, max: 12, power: 1.6 }), { height: [0.7, 1.3], palette: FERN, variants: 2 }); K.trees('taro', inWood({ n: n(46), min: 1.2, max: 7 }), { height: [0.9, 1.6], palette: FERN, variants: 1 });
    // the old trees that close over the road, until it comes out into the light before her
    K.trees('broadleaf', K.along({ every: 12, off: 3.6, side: 1, from: 0.7, to: 0.748, jitter: 5 }).concat(K.along({ every: 13, off: 3.4, side: -1, from: 0.7, to: 0.768, jitter: 6 })), { height: [12, 16], palette: { leaf: ['#1c3d14', '#456b26', '#9dba52'], bark: '#a3978a' }, variants: 2, lean: 0.07 });
    // tree ferns: a crown of fronds on a dark trunk
    const tf = inWood({ n: n(44), min: 2.5, max: 13, gap: 4 }).map((s, i) => ({ ...s, h: 2.2 + (i * 0.618 % 1) * 1.7 })), trunk = new Shape(); trunk.lathe([[0.16, -0.3], [0.11, 0.5], [0.13, 0.94], [0.05, 1]], { c: '#3f3024', surf: 'bark', seg: 7 });
    K.place(trunk, tf.map((s) => ({ x: s.x, y: s.y, z: s.z, s: [1, s.h, 1] })), { far: 120, name: 'treefern' }); K.trees('fern', tf.map((s) => ({ x: s.x, z: s.z, y: s.y + s.h - 0.15, h: 2.0 })), { palette: FERN, variants: 2, near: 1.8, lean: 0.12, sink: 0 });
    K.grass({ kind: 'reed', min: 1.5, max: 9, density: 0.8, height: 1.05, colors: { root: '#6a6a3a', tips: ['#b5b088', '#ece6d2'] }, where: (x, z) => { const s = G.side(x, z); return s.f > 0.53 && s.f < 0.585 ? sm(0.4, 0.6, fbm2(x * 0.09, z * 0.09, 2)) : 0; } });
    khmer.put(ctx, 'bkBog', low({ n: n(60), min: 1, max: 6, from: 0.27, to: 0.38, side: 1, gap: 1.5 }).concat(low({ n: n(30), min: 1, max: 6, from: 0.94, to: 0.99, gap: 1.5 })));
  }

  function rocks() {
    const geo = (k) => modelParts('courses/bokor/rocks.glb', { node: k })[0].geo, put = (k, list, o = {}) => K.place(geo(k), list, { mat: M.mat, name: 'bokor-' + k, far: 240, keep: 0, ...o });
    const field = K.beside({ n: n(190), min: 2, max: 46, gap: 2, power: 1.2, cluster: { n: 5, r: 6 }, where: (x, z) => (steep(x, z) > 0.55 ? 0 : 0.2 + 0.8 * heath(x, z)) });
    layers(put);
    for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 5.5 + (i % 4) * 1.6, x = P.tower.x + Math.sin(a) * r, z = P.tower.z + Math.cos(a) * r; field.push({ x, z, y: K.height(x, z), ry: a, big: 1.5 }); }
    for (const v of [0, 1, 2]) put('boulder' + v, field.filter((_, i) => i % 3 === v).map((s, i) => ({ x: s.x, z: s.z, y: (s.y ?? K.height(s.x, s.z)) - 0.12, ry: s.ry, s: s.big || 0.45 + ((i * 0.618) % 1) ** 2 * 1.75 })));
    K.place(modelParts('courses/bokor/bits.glb', { node: 'villa' })[0].geo, villas.map((v) => ({ x: v.x, z: v.z, y: Math.min(...[[-4, -3], [4, -3], [-4, 3], [4, 3], [0, 0]].map(([x, z]) => { const p = local(v, x, z); return K.height(p.x, p.z); })) + 0.28, ry: v.ry + v.turn })), { mat: M.mat, name: 'bokor-villa', far: 300, keep: 0 }); // roofless houses of the old hill station
    put('stack', [{ ...at(0.927, 31), s: 1 }, { ...at(0.985, 34), s: 0.62 }, { ...local(P.yeay, -25, 14), s: 0.9 }].map((s) => ({ ...s, y: K.height(s.x, s.z), ry: s.ry })));
    // the five boats: long low rocks in a row beside the temple, bows to the sea, and the one like a mushroom
    const boats = [[0.457, -27.5, 0.95], [0.4655, -33, 0.8], [0.474, -27, 1], [0.482, -34, 0.85], [0.4885, -26, 0.75]].map(([f, d, s], i) => { const p = at(f, d); return { ...p, y: K.height(p.x, p.z) - 0.1, ry: P.wat.ry + 2.2 + i * 0.14, s }; }); put('boat0', boats.filter((_, i) => i % 2 === 0), { far: 420 }); put('boat1', boats.filter((_, i) => i % 2), { far: 420 });
    const m = local(P.wat, 17.5, -4); put('shroom', [{ ...m, y: K.height(m.x, m.z) - 0.1, s: 0.8 }], { far: 420 });
  }

  // beds of dark sandstone: the cut beside the road, ledges higher up the slope, mossy ones in the forest, and the towers of the "gate"
  function layers(put) {
    const vary = (s, i, k = 1) => ({ x: s.x, z: s.z, y: K.height(s.x, s.z) - 0.5, ry: s.ry + ((i * 0.618) % 1 - 0.5) * 0.5, s: [k * (0.85 + ((i * 0.382) % 1) * 0.4), k * (0.7 + ((i * 0.618) % 1) * 0.65), k] }), split = (list, o) => { for (const v of [0, 1]) put('ledge' + v, list.filter((_, i) => (i * 5) % 8 < 4 === !v), { far: 260, ...o }); };
    const dry = [[0.154, 0.2, 4.6, 9, 1], [0.244, 0.262, 5.6, 9, 1], [0.284, 0.388, 4.8, 9.5, 1], [0.158, 0.2, 14, 14, 1.15], [0.25, 0.378, 14.5, 13, 1.2]].flatMap(([from, to, off, every, k]) => K.along({ every, off, side: 1, from, to, jitter: 3 }).map((s, i) => vary(s, i, k)));
    split(dry.concat([[0.092, -17, 0.8], [0.157, -18.5, 0.9], [0.262, -17.5, 0.7]].map(([f, d, k], i) => vary(at(f, d), i, k)))); split(K.along({ every: 11, off: 5, side: 1, from: 0.72, to: 0.772, jitter: 3 }).map((s, i) => ({ ...vary(s, i, 0.95), c: '#a9b890' })), { name: 'bokor-ledge-wood' });
    const g = P.gate, ring = [[-4.4, 6, 1, 1.0], [4.2, 5.2, 0, 1.05], [-9.2, 1.5, 2, 1.15], [8.8, 0.4, 1, 1.1], [-5.6, -5.2, 0, 1.25], [3.6, -6.4, 1, 1.2], [-0.8, -9.2, 2, 1.3], [12.6, 5.4, 2, 0.9], [-13, 7.4, 0, 0.85], [13.4, -6, 0, 1.2], [-13.6, -5, 1, 1.0], [16.5, 8.6, 2, 0.7]];
    for (const v of [0, 1, 2]) put('crag' + v, ring.filter((r) => r[2] === v).map(([x, z, , s], i) => { const p = local(g, x, z); return { x: p.x, z: p.z, y: K.height(p.x, p.z) - 0.4, ry: x * 1.7 + i, s }; }).concat([[0.175, 24], [0.268, 24.5], [0.318, 25], [0.347, 23.5]].filter((_, i) => i % 3 === v).map(([f, d], i) => { const p = at(f, d); return { x: p.x, z: p.z, y: K.height(p.x, p.z) - 0.5, ry: f * 90, s: 1.05 }; })), { far: 330 });
    // people with umbrellas on the sand between them
    khmer.put(ctx, 'bkGuest', [[-1, 8.6, 0, Math.PI], [1.6, 9.4, 2, 0.2], [-7, 10, 6, 0.6], [7.4, 9.2, 1, 0], [0.4, 1.4, 5, 0], [-1.8, -2.4, 3, 0.4], [11, 11, 0, 2.2]].map(([x, z, variant, turn]) => local(g, x, z, { variant, turn }))); K.put('parasol', [local(g, -2.1, 8.2), local(g, 2.6, 9.0), local(g, 6.6, 9.4)].map((p, i) => ({ x: p.x, z: p.z, y: K.height(p.x, p.z), s: 0.72, c: ['#ffffff', '#ffd9a0', '#ffc9d8'][i] })), { look: { c: '#d8433a', c2: '#e8685a', r: 1.05, h: 2.6 }, far: 140 });
    K.trees('bush', K.beside({ n: n(120), side: 1, from: 0.14, to: 0.36, min: 7, max: 22, gap: 1.6, cluster: { n: 4, r: 3 } }), { height: [0.9, 2.2], palette: { leaf: ['#2a3c14', '#566a24', '#98a24a'], bark: '#6b5a48' }, tint: 0.3, variants: 1, seed: 8 });
  }

  function palace() { // the oval lawn before the steps with its ornament of clipped hedges, visitors round it, cars across the road
    const Q = P.palace, oval = Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2, p = local(Q, Math.cos(a) * 14.5, 11.6 + Math.sin(a) * 4.5); return [p.x, p.z]; }); K.ground({ poly: oval }, { tex: 'meadow', colors: ['#3f6a24', '#7fa244'], size: 1.8 }, { step: 1.5 });
    const box = (pts, every = 0.72) => K.line(pts.map(([x, z]) => { const p = local(Q, x, 11.6 + z); return [p.x, p.z]; }), { every }), scroll = (cx, cz, r, s, k) => Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * 5.2, e = r * (1 - 0.62 * i / 14); return [s * (cx + e * Math.cos(a) * k), cz + e * Math.sin(a)]; });
    const ring = Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * Math.PI * 2) * 1.7, Math.sin(i / 12 * Math.PI * 2) * 1.7]), beds = [box(ring)]; for (const s of [-1, 1]) beds.push(box(scroll(4.7, 0.2, 2.5, s, 1)), box(scroll(9.4, -0.1, 2.1, s, -1)));
    K.trees('hedge', beds.flat(), { height: [0.5, 0.56], palette: { leaf: ['#122a10', '#234a1a', '#4d7a30'], bark: '#4a3a2a' }, variants: 1, lean: 0 });
    khmer.put(ctx, 'bkGuest', [local(P.palace, -4, 6.9, { variant: 0, turn: Math.PI }), local(P.palace, 6, 6.6, { variant: 1 }), local(P.palace, 16.5, 10.5, { variant: 2, turn: 0.4 }), local(P.palace, -16.5, 13, { variant: 6, turn: 0.3 }), local(P.palace, -20, 10, { variant: 5 })]);
    const lot = [[-9, 47.5, 0, 0.2], [-5.6, 47.6, 1, 0.15], [-2.2, 47.4, 3, 0.1], [4.5, 47.6, 2, -0.05], [8, 48, 4, -0.1]]; khmer.put(ctx, 'bkCar', lot.map(([x, z, variant, r]) => local(P.palace, x, z, { variant, turn: Math.PI + r }))); khmer.put(ctx, 'motorbike', [12, 13.1, 14.3].map((x, i) => local(P.palace, x, 47, { variant: [0, 2, 4][i], turn: Math.PI + 0.3 })));
    khmer.put(ctx, 'bkGuest', [local(P.palace, 1.4, 46.2, { variant: 3, turn: Math.PI }), local(P.palace, 16.5, 46.5, { variant: 0, turn: Math.PI })]); khmer.put(ctx, 'bkBin', [local(P.palace, 18.5, 46.3, { turn: Math.PI })]); khmer.put(ctx, 'flagNation', [local(P.palace, 8.4, 12.2)]);
    // the nation's flag and the Buddhist flag in turn along the straight, as on every feast day
    const poles = K.along({ every: 15, off: 1.2, side: 1, from: 0.962, to: 0.04 }).concat(K.along({ every: 15, off: 1.2, side: -1, from: 0.945, to: 0.978 })); khmer.put(ctx, 'flagNation', poles.filter((_, i) => i % 2 === 0)); khmer.put(ctx, 'flagBuddhist', poles.filter((_, i) => i % 2));
    // guests who came out to see the start, along both sides of the straight
    const line = [...K.along({ every: 6.5, off: 1.7, side: -1, from: 0.972, to: 0.03, jitter: 3 }), ...K.along({ every: 9, off: 1.9, side: 1, from: 0.965, to: 0.028, jitter: 4 })]; khmer.put(ctx, 'bkGuest', line.map((p, i) => ({ ...p, y: undefined, variant: [5, 0, 1, 4, 6, 5, 2, 0][(i * 3) % 8] })));
    K.trees('hedge', K.line([[-22, 4.2], [-9.5, 4.2]].map(([x, z]) => { const p = local(P.palace, x, z); return [p.x, p.z]; }), { every: 1.5 }).concat(K.line([[9.5, 4.2], [22, 4.2]].map(([x, z]) => { const p = local(P.palace, x, z); return [p.x, p.z]; }), { every: 1.5 })), { height: [0.7, 0.9], variants: 1 });
  }

  function heathRoad() { // concrete poles along the inside of the table, a couple at the church, riders on their way
    khmer.wires(ctx, { path: K.along({ every: 9, off: 8.6, side: 1, from: 0.075, to: 0.2, margin: 2 }).map((s) => [s.x, s.z]), every: 34, style: 'country' });
    khmer.put(ctx, 'bkGuest', [local(P.church, -7, 4.5, { variant: 0, turn: Math.PI - 0.7 }), local(P.church, -5.5, 9, { variant: 1, turn: 0.3 }), local(P.church, 4.5, 8, { variant: 2, turn: 0.2 })]); khmer.put(ctx, 'motorbike', [local(P.church, -10, 11, { variant: 1, turn: 1.9 }), local(P.church, -11.2, 11.4, { variant: 3, turn: 2.1 })]);
  }

  function viewpoint() { // the concrete edge above the gulf
    const v = P.view; khmer.put(ctx, 'bkGuest', [local(v, -5, -4.6, { variant: 4, turn: Math.PI }), local(v, -1.5, -4.8, { variant: 3, turn: Math.PI }), local(v, 2.4, -4.2, { variant: 1, turn: -0.2 }), local(v, 6.5, -4.6, { variant: 0, turn: Math.PI - 0.3 })]);
    khmer.put(ctx, 'stall', [local(v, -9, -1, { variant: 1, turn: 0.25 })]); khmer.put(ctx, 'umbrella', [local(v, 9.5, -1.5, { variant: 3 })]); khmer.put(ctx, 'chairs', [local(v, 9.5, -1.3, { variant: 1 })]); khmer.put(ctx, 'motorbike', [local(v, 4, 1.4, { variant: 2, turn: 1.4 }), local(v, 5.6, 1.4, { variant: 5, turn: 1.5 })]);
    const e = (x, h, z = -6.6) => { const p = local(v, x, z); return { x: p.x, z: p.z, y: K.height(p.x, p.z) + h }; }, wall = new Shape(); wall.box(3.02, 0.85, 0.3, { at: [0, 0.3, 0], c: '#cfc6ad', surf: 'concrete' }).box(3.02, 0.08, 0.4, { at: [0, 0.76, 0], c: '#dcd4be', surf: 'concrete' }); K.place(wall, [-9, -6, -3, 0, 3, 6, 9].map((x) => ({ ...e(x, 0), ry: v.ry })), { name: 'edge', far: 200 });
  }

  function jump() { // friends at the ramp over the clouds
    khmer.put(ctx, 'bkGuest', [[0.2665, 4], [0.27, 5], [0.2735, 1], [0.277, 0], [0.281, 5]].map(([f, variant], i) => ({ ...at(f, 15.6 + (i % 2) * 0.9), y: undefined, variant })));
  }

  function temple() { // quiet: two monks far from the road, a few visitors, small trees; pennants at the edge of the court
    khmer.put(ctx, 'monks', [local(P.wat, 8.6, 6.2, { variant: 1, turn: 0.5 })]); khmer.put(ctx, 'bkGuest', [local(P.wat, -4.5, 9.2, { variant: 2, turn: Math.PI }), local(P.wat, 16, 7.5, { variant: 6, turn: 0.4 })]);
    khmer.put(ctx, 'jar', [local(P.wat, 7.5, 5.2, { variant: 0 }), local(P.wat, -7.4, 5.4, { variant: 1 })]); K.trees('blossom', [local(P.wat, -19, 4), local(P.wat, 19.5, 3)].map((p) => ({ x: p.x, z: p.z })), { height: [3.4, 4], palette: { leaf: ['#f3ead6', '#fff7e6', '#ffffff'], bark: '#8a7d6c', blossom: '#ffe9a8' }, variants: 1 });
    const pole = K.along({ every: 9, off: 2.4, side: 1, from: 0.405, to: 0.455 }), top = pole.map((p) => [p.x, p.y + 3.4, p.z]); const post = new Shape(); post.cyl(0.045, 0.035, 3.5, { c: '#b9a27c', surf: 'wood', seg: 6 }); K.place(post, pole.map((p) => ({ x: p.x, y: p.y, z: p.z })), { name: 'pennant-pole', far: 160 }); K.strings(top.slice(1).map((p, i) => [top[i], p]), { kind: 'bunting', colors: ['#c8322c', '#ee8a2c', '#c8322c', '#f3c23a'], sag: 0.5, size: 1.15 });
  }

  function foot() { // the stalls under their umbrellas on the left, families under the trees on the right
    const S = (f, d0, variant, turn = 0) => { const d = d0 < 0 ? d0 + 1.9 : d0; return { ...at(f, d), variant, ry: at(f, d).ry + turn, y: undefined }; };
    khmer.put(ctx, 'stall', [S(0.6, -20, 1, 0.1), S(0.6115, -20.4, 2, -0.05), S(0.623, -20, 9, 0.08), S(0.6345, -20.3, 4), S(0.646, -20, 7, -0.1), S(0.6575, -20.4, 0, 0.05)]); khmer.put(ctx, 'umbrella', [S(0.6055, -21.6, 0), S(0.6175, -21.8, 2), S(0.6295, -21.6, 4), S(0.6405, -21.8, 1), S(0.652, -21.6, 3)]);
    khmer.put(ctx, 'chairs', [S(0.6055, -21.6, 0), S(0.6175, -21.8, 1), S(0.6295, -21.6, 2), S(0.6405, -21.8, 0), S(0.652, -21.6, 1)]); khmer.put(ctx, 'hammockCafe', [S(0.587, -23.5, 0)]); khmer.put(ctx, 'coolbox', [S(0.6085, -18.6, 0), S(0.6375, -18.8, 1), S(0.655, -18.6, 2)]);
    khmer.put(ctx, 'folk', [S(0.614, -18.2, 1, 0.4), S(0.632, -18.0, 7), S(0.6435, -18.1, 2), S(0.6545, -18.2, 4, -0.3), S(0.603, -18.0, 5, 0.6)]); khmer.put(ctx, 'dog', [S(0.62, -17.2, 0, 1.2)]); khmer.put(ctx, 'spiritHouse', [S(0.6675, -19.5, 2)]); khmer.put(ctx, 'bkBin', [S(0.6265, -17.6, 0)]);
    khmer.put(ctx, 'remork', [S(0.571, -17.6, 1, 1.5)]); khmer.put(ctx, 'moto', [S(0.594, -17.3, 2, 1.4), S(0.6695, -16.6, 7, 1.7)]); khmer.put(ctx, 'motorbike', [S(0.5985, -17.2, 0, 1.2), S(0.649, -17.3, 2, 1.4), S(0.6505, -17.3, 4, 1.45)]);
    khmer.put(ctx, 'bkShelter', [{ ...picnic[0], y: undefined, variant: 0 }, { ...picnic[2], y: undefined, variant: 1 }]); khmer.put(ctx, 'bkMat', [{ ...picnic[1], y: undefined, variant: 0 }, S(0.615, 21, 1, 0.4), S(0.638, 22.5, 0, -0.3)]); khmer.put(ctx, 'bkCar', [S(0.5775, 18, 3, Math.PI / 2 + 0.1), S(0.6465, 18.4, 1, Math.PI / 2 - 0.06), S(0.6535, 18.6, 0, Math.PI / 2 + 0.05)]); khmer.put(ctx, 'bkGuest', [S(0.629, 19, 6), S(0.601, 18.6, 5)]);
    K.trees('flowerBush', K.along({ every: 1.5, off: 1.9, side: -1, from: 0.672, to: 0.688 }).concat(K.along({ every: 1.5, off: 1.9, side: -1, from: 0.556, to: 0.569 }), K.along({ every: 1.5, off: 1.7, side: 1, from: 0.655, to: 0.668 })), { height: [1.0, 1.5], palette: BOUGAIN, variants: 2 });
    K.trees('banana', [S(0.606, -25, 0), S(0.627, -26, 0), S(0.65, -25.5, 0)].map((p) => ({ x: p.x, z: p.z })), { height: [3.2, 4.2], variants: 1 }); K.put('lamp', K.along({ every: 34, off: 1.6, side: -1, from: 0.575, to: 0.665 }), { look: { c: '#9aa0a4', h: 8 } });
    // the red-brown heart for photographs at the waterfall
    const heart = new Shape(), H = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [0.105 * 16 * Math.sin(a) ** 3, 2.15 + 0.105 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), 0]; }); heart.tube(H, 0.13, { c: '#8f3222', gloss: 0.35, seg: 7 }).box(1.7, 0.4, 0.9, { at: [0, 0.2, 0], c: '#a39a8c', surf: 'concrete' }); const hp = local(P.fall, 12.5, 15.5); K.place(heart, [{ x: hp.x, z: hp.z, y: K.height(hp.x, hp.z) - 0.05, ry: hp.ry }], { far: 150, name: 'heart' });
    khmer.put(ctx, 'bkGuest', [local(P.fall, -11, 13.5, { variant: 0, turn: Math.PI - 0.5 }), local(P.fall, 12.5, 17, { variant: 1, turn: 0.1 })]);
  }

  function statue() { // the plaza: people come to greet her, buy flowers and take one picture together
    const y = P.yeay, H = 18.8, f = 0.627 * H; khmer.put(ctx, 'bkPray', [-2.6, 0.4, 2.8].map((x, i) => local(y, x, f + 8.2, { variant: i % 2, turn: Math.PI }))); khmer.put(ctx, 'bkGuest', [[-7, 12.5, 2, Math.PI], [6.5, 12, 1, 0], [11.5, 15, 0, Math.PI + 0.3], [-13, 14.5, 6, 0.4], [1, 17.5, 5, 0], [-19, 9, 3, 2.4]].map(([x, z, variant, turn]) => local(y, x, f + z, { variant, turn })));
    khmer.put(ctx, 'stall', [local(y, -20, f + 10, { variant: 6, turn: 0.9 }), local(y, 20, f + 9, { variant: 1, turn: -0.9 })]); khmer.put(ctx, 'umbrella', [local(y, -21.5, f + 5, { variant: 0 }), local(y, 21.5, f + 4, { variant: 4 })]);
    // forest close behind her, open air before her
    const back = Array.from({ length: 46 }, (_, i) => { const a = -1.75 + 3.5 * ((i * 0.618) % 1), r = 21 + ((i * 0.382) % 1) * 22; return local(y, Math.sin(a) * r, 2 - Math.cos(a) * r); }).map((p) => ({ x: p.x, z: p.z })).filter((p) => t.P.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 21)); K.trees('broadleaf', back.filter((_, i) => i % 2), { height: [6.5, 11], palette: { leaf: ['#1c3a18', '#3f6128', '#8fa84c'], bark: '#7a6a58' }, variants: 2, seed: 6 }); K.trees('jungle', back.filter((_, i) => i % 2 === 0), { height: [9, 14], palette: FOREST, variants: 2, near: 0.5, seed: 6 });
    const S = (g, d, variant, turn) => ({ ...at(g + 0.01, d), y: undefined, variant, ry: at(g + 0.01, d).ry + turn }); khmer.put(ctx, 'bkCar', [S(0.8785, 18.5, 1, 1.5), S(0.8845, 18.4, 0, 1.6), S(0.903, 18.6, 2, 1.55), S(0.909, 18.4, 3, 1.62)]); khmer.put(ctx, 'motorbike', [S(0.8925, 17.6, 0, 1.3), S(0.894, 17.6, 3, 1.35), S(0.8955, 17.6, 5, 1.3)]); khmer.put(ctx, 'moto', [S(0.8985, 18, 2, 1.5)]);
    khmer.put(ctx, 'bkGuest', [local(P.black, -3, 14, { variant: 3, turn: Math.PI }), local(P.black, 12, 13, { variant: 6, turn: 0.2 })]);
  }

  function animals() {
    khmer.put(ctx, 'bkMonkey', [[0.5605, 15.8, 0, 0.3], [0.5632, 16.4, 2, -0.2], [0.6815, -16, 1, 1.2], [0.745, 16.2, 0, 0.2], [0.7475, 16.8, 2, 0], [0.8125, -15.6, 0, 0.1]].map(([f, d, variant, r]) => ({ ...at(f, d), y: undefined, variant, ry: at(f, d).ry + r })));
    K.flock('swallow', [{ ...at(0.09, -34), y: 34, radius: 16 }, { ...at(0.33, -38), y: 19, radius: 20 }, { ...at(0.985, -78), y: 46, radius: 22 }], { n: 9, height: 7 }); K.flock('butterfly', [{ ...at(0.605, 20) }, { ...at(0.24, 17) }].map((p) => ({ x: p.x, z: p.z, y: K.height(p.x, p.z) + 1.2 })), { n: 6, radius: 5, height: 1.4 });
    // a pair of hornbills over the forest of the climb
    const a = at(0.69, 62), b = at(0.8, 46), c = at(0.77, -40), S = khmer.stage(ctx), from = S.movers.length; khmer.drive(ctx, 'bkHornbill', [a, b, c].map((p) => [p.x, p.z]), { n: 2, speed: 9, gap: 7, blob: null }); for (const m of S.movers.slice(from)) for (let i = 0; i < m.R.n; i++) m.R.p[i * 3 + 1] = 46 + Math.sin(i * 0.05) * 3;
  }

  function signs() {
    const S = (f, d, o) => ({ ...at(f, d), y: undefined, ...o }), to = (f, d, o = {}) => { const p = S(f, d, o), k = Math.round(f * t.N) % t.N, T = t.T[k]; p.ry = Math.atan2(-T.x, -T.z) + (o.turn || 0); return p; }; // to: faces the traffic
    khmer.sign(ctx, [to(0.968, 17.5, { style: 'welcome', km: 'bokorPark', turn: -0.35 }), to(0.442, 16.2, { style: 'limit', n: 20 }), to(0.447, 16.2, { style: 'warn', pic: 'twisty' }), to(0.722, 16, { style: 'limit', n: 20 }), to(0.727, 16, { style: 'warn', pic: 'twisty' }), to(0.436, -16.6, { style: 'road', km: 'sampovpram', arrow: 'up', turn: 0.15 }), to(0.662, 17, { style: 'brown', km: 'popokvil', arrow: 'right', turn: -0.2 }),
      to(0.576, -18, { style: 'helmet', km: 'helmet', turn: 0.3 }), to(0.874, 17, { style: 'brown', km: 'yeaymao', arrow: 'right', turn: -0.2 }), to(0.917, -17, { style: 'brown', km: 'blackPalace', arrow: 'left', turn: 0.2 }), S(0.0225, 17.6, { style: 'notice', km: 'noLitter' }), S(0.6345, -22.6, { style: 'shop', km: 'durian', color: 'yellow', w: 2.4, h: 0.7, y0: 2.5, posts: 2 }), S(0.6575, -22.8, { style: 'shop', km: 'pepper', color: 'green', w: 2.4, h: 0.7, y0: 2.5, posts: 2 })]);
    khmer.milestone(ctx, { ...S(0.912, 15.4), name: 'bokor', n: 5 });
  }
}
