// courses/forest/plants.js — what grows: the wall of trees, the storey under it, ferns, moss, glowing flowers
import { shapeDist } from '../../track/kit/index.js';
import { PAL, POND, TREE, LAP, sight } from './plan.js';
import { hero, beside } from './hero.js';
import { waking, LAP as LAPS } from './wake.js';
import { CRYSTAL, GEMS } from './log.js';

export function buildPlants(K, wake, crystals) {
  const fine = K.q0.fine, V = (n) => (fine ? n : 1), M = (n) => Math.round(n * { high: 1, mid: 0.78, low: 0.44, vr: 0.36 }[K.q0.name]);                             // weak machines: fewer kinds, fewer trees behind the first row
  const dry = (x, z) => (shapeDist(POND, x, z) > 3 ? 1 : 0), treeFree = (x, z) => (Math.hypot(x - TREE.x, z - TREE.z) > 46 && dry(x, z) && !sight(x, z) ? 1 : 0);
  // the storey of middle-sized trees, and the forest behind, layer after layer into the haze
  K.trees('broadleaf', K.beside({ n: M(64), min: 9, max: 46, gap: 9, where: treeFree }), { height: [8, 14], palette: PAL.wood, variants: V(3), seed: 5 });
  K.trees('pine', K.beside({ n: 50, min: 14, max: 70, gap: 9, where: treeFree }), { height: [14, 24], palette: PAL.dark, variants: V(2), seed: 9 });
  K.trees('jungle', K.around({ n: M(90), min: 34, max: 210, gap: 17, where: treeFree }), { height: [30, 46], palette: PAL.dark, variants: V(3), seed: 3, near: 0.7 });
  K.trees('broadleaf', K.around({ n: M(150), min: 40, max: 200, gap: 10, where: treeFree }), { height: [12, 20], palette: PAL.wood, variants: V(2), seed: 12, near: 0.6 });
  K.trees('broadleaf', K.beside({ n: 26, min: 6, max: 26, gap: 7, from: 0.79, to: 0.925, where: treeFree }), { height: [8, 13], palette: PAL.violet, variants: V(2), seed: 19 });
  K.trees('broadleaf', K.beside({ n: 22, min: 5, max: 24, gap: 7, from: LAP.climb[0], to: LAP.climb[1], where: treeFree }), { height: [7, 12], palette: PAL.wood, variants: V(2), seed: 29 });
  // the way up from the pond is lined with crystals that ring with light
  const R = K.rng, gems = Array.from({ length: 34 }, (_, i) => beside(K, 0.332 + (i + R.next() * 0.7) * 0.0034, (i % 2 ? 1 : -1) * (1.4 + R.next() * R.next() * 13), { s: 0.8 + R.next() * 1.5, turn: R.next() * 6 })).map((s, i) => ({ ...s, c: GEMS[i % 3] })).filter((s) => K.free(s.x, s.z, 1));
  hero(K, 'giants', 'crystal', [...gems, ...crystals], { near: 50, far: 220, mat: waking(K, wake, 'crystal', CRYSTAL), attrs: LAPS, name: 'gem' });
  const shore = (x, z) => { const d = shapeDist(POND, x, z); return d > 5 && d < 46 && x > 128 ? 1 : 0; };
  K.trees('jungle', K.around({ n: M(34), min: 12, max: 130, gap: 13, where: shore }), { height: [22, 38], palette: PAL.wood, variants: V(2), seed: 41, near: 0.7 });
  K.trees('broadleaf', K.around({ n: M(60), min: 9, max: 130, gap: 7, where: shore }), { height: [7, 14], palette: PAL.violet, variants: V(2), seed: 17, near: 0.7 });
  // the floor
  K.trees('fern', K.beside({ n: 420, min: 0.5, max: 16, gap: 1.2, cluster: { n: 5, r: 2.4 }, where: dry }), { height: [0.8, 1.7], palette: PAL.fern, variants: V(2), cast: false });
  K.trees('taro', K.beside({ n: 120, min: 0.8, max: 14, gap: 1.6, cluster: { n: 4, r: 2 }, where: dry }), { height: [1.0, 2.1], palette: PAL.glow, variants: V(2), cast: false });
  K.trees('bush', K.beside({ n: M(130), min: 2, max: 22, gap: 2.4, cluster: { n: 3, r: 3 }, where: dry }), { height: [1.0, 2.2], palette: PAL.wood, variants: V(2) });
  K.grass({ kind: 'lawn', max: 17, height: 1.3, colors: { root: '#1f5a4c', tips: ['#4fae80', '#9af0b8'] }, glow: 0.12, where: dry,
    flowers: [{ kind: 'spike', colors: ['#9a7cff', '#c4a4ff'], patch: 0.35, density: 0.9 }, { kind: 'daisy', colors: ['#bffff4', '#ffffff'], patch: 0.3, density: 0.9 }, { kind: 'cup', colors: ['#ffc46a', '#ff9ad0'], patch: 0.16, density: 0.8 }] });
}
