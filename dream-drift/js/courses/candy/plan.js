// courses/candy/plan.js — where everything lies. North = -z. The lap turns clockwise round the pudding mountain: main street →
// through the bakery → a glazed avenue of cotton candy → a canyon cut into a birthday cake → honeycomb road past the jelly hills → through a
// swiss roll → out over the clouds past the harbour and the lighthouse → the chocolate fall dead ahead → the jump → the village.
import { shapeDist } from '../../track/kit/index.js';

export const POINTS = [[0, 6, 130], [0, 6, 60], [0, 6, -10], [0, 5.9, -56], [0.5, 7.0, -78], [12, 10.8, -122], [58, 13.6, -158], [110, 14.8, -148], [160, 16.4, -166], [212, 16.6, -142], [240, 13.6, -84], [245, 9, -24, 1.12], [228, 6.8, 30, 1.12], [194, 7.3, 55, 1.05], [168, 8.1, 62], [149, 9.3, 80], [139, 10, 106], [133, 10.2, 132], [126, 10.2, 156], [112, 9.7, 186], [84, 8.5, 212], [50, 7.2, 221], [20, 6.5, 206], [4, 6.2, 176]];
/** lap fractions: where the places begin and end */
export const AT = { street: [0.92, 0.135], hall: [0.142, 0.188], orchard: [0.2, 0.49], glaze: [0.192, 0.326], canyon: [0.329, 0.386], honey: [0.388, 0.505], roll: [0.457, 0.485], sky: [0.505, 0.69], bridge: [0.715, 0.775], back: [0.785, 0.92], jump: 0.736 };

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
export const RIVER = { path: [[112, 90], [122, 102], [133, 111], [146, 115], [160, 115]], width: 15 };
export const POOL = { circle: [114, 89, 16] };
export const CASCADE = { x: 99, z: 87, w: 31, top: 30, foot: 8.2, ry: 0.22 };                    // the great fall: from the top of a vanilla cake into the pool
export const FALL = { x: 151.5, z: 115, w: 21, top: 8.1 };
export const SPOTS = {
  bakery: { x: 0, z: -42, w: 74, d: 44, ry: 0 }, pudding: { x: 78, z: -34, r: 40 }, light: { x: 248, z: 61, r: 13 },
  square: { circle: [-46, 176, 24] }, 
};
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
