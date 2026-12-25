// courses/candy/plan.js — where everything lies. North = -z. The lap turns clockwise round the pudding mountain: main street →
// through the bakery → orchard and jelly hills → out over the clouds past the harbour → the chocolate fall dead ahead → bridge → town.
import { shapeDist } from '../../track/kit/index.js';

export const POINTS = [[0, 6, 130], [0, 6, 60], [0, 6, -10], [0, 6, -72], [15, 7.4, -122], [58, 11, -158], [110, 14, -148], [160, 16.4, -166], [212, 16.6, -142], [240, 13.6, -84], [245, 9, -24, 1.12], [228, 6.8, 30, 1.12], [184, 7.4, 58, 1.05], [143, 9.2, 76], [125, 10, 114], [120, 9.8, 160], [92, 8.6, 206], [42, 7, 224], [9, 6.2, 190]];
/** lap fractions: where the places begin and end */
export const AT = { street: [0.92, 0.135], hall: [0.142, 0.188], orchard: [0.2, 0.49], sky: [0.505, 0.69], bridge: [0.7, 0.765], back: [0.775, 0.93], jump: 0.712 };

const ISLAND_PTS = [[-92, 240], [-104, 150], [-98, 40], [-104, -60], [-84, -150], [-34, -212], [50, -232], [140, -226], [222, -208], [276, -166], [284, -118], [262, -98], [222, -88], [184, -74], [160, -34], [150, 8], [149, 40], [160, 66], [153, 90], [150, 104], [151, 126], [163, 150], [160, 192], [134, 236], [84, 266], [20, 276], [-46, 268]];
const smoothClosed = (P, n = 6) => { // Catmull-Rom through the points
  const out = [], N = P.length, at = (i) => P[(i + N) % N];
  for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) { const t = j / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), q = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); out.push([q(0), q(1)]); }
  return out;
};
export const ISLAND = { poly: smoothClosed(ISLAND_PTS) };
export const rim = (x, z) => shapeDist(ISLAND, x, z);                                             // metres outside the edge of the island
/** a chance for the scatter functions: only on the island, `m` metres from its edge */
export const inland = (m = 8) => (x, z) => (rim(x, z) < -m ? 1 : 0);

export const SEA = -15;                                                                           // the clouds' surface
export const RIVER = { path: [[70, 20], [62, 40], [72, 62], [92, 82], [112, 100], [128, 112], [146, 115], [160, 115]], width: 15 };
export const POOL = { circle: [70, 16, 12] };
export const FALL = { x: 151.5, z: 115, w: 21, top: 8.1 };
export const SPOTS = {
  bakery: { x: 0, z: -42, w: 74, d: 44, ry: 0 }, pudding: { x: 78, z: -34, r: 40 }, light: { x: 292, z: 78, r: 13 },
  square: { circle: [-46, 176, 24] }, harbour: [[276, -30, 17], [270, 34, 15], [205, 96, 14]],
};
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
