// courses/candy/garden.js — the pudding mountain, the cotton-candy orchard, jellies and cakes on the lawns, flowers of icing
import { AT, SPOTS, inland } from './plan.js';
import { put, sweet, geo } from './stuff.js';

const FLOSS = ['#f7aebd', '#fbd3d6', '#d9c3f0', '#fff0dc', '#bfe6d4', '#f59cb2'];
export function buildGarden(ctx, K) {
  const { pudding: P } = SPOTS, rng = K.rng; put(K, 'nature', 'pudding', [{ x: P.x, z: P.z, y: K.height(P.x, P.z) - 1 }], { near: 150 }); K.keep({ circle: [P.x, P.z, P.r + 6] });
  const trees = K.beside({ n: 150, min: 3, max: 46, gap: 6.5, from: AT.orchard[0], to: AT.orchard[1], where: inland(7) }), more = K.beside({ n: 60, min: 8, max: 60, gap: 8, from: 0.77, to: 0.96, where: inland(9) });
  for (const v of [0, 1, 2]) put(K, 'nature', 'floss' + v, [...trees, ...more].filter((_, i) => i % 3 === v).map((s) => ({ ...s, s: 0.8 + rng.next() * 0.45, c: FLOSS[Math.floor(rng.next() * 6)] })), { near: 75, wobble: 0 });
  const J = K.beside({ n: 34, min: 4, max: 34, gap: 11, from: 0.2, to: 0.5, where: inland(9) });
  for (const v of [0, 1, 2, 3]) put(K, 'nature', 'jelly' + v, J.filter((_, i) => i % 4 === v).map((s) => ({ ...s, s: 3.5 + rng.next() * 4 })), { near: 60, wobble: 16 });
  void sweet; void geo;
}
