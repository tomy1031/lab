// courses/bokor/place.js — where everything of Bokor stands: lap fractions and metres from the road centre
// (d < 0: outside, the sea side; d > 0: inside, the plateau) turned into world positions, and the shape of the mountain.
import { fbm2 } from '../../track/kit/land.js';

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
/** a value along the lap: [[fraction, value], …] rising in fraction, smooth, closed round the start line */
export const lap = (pts) => (f) => {
  f -= Math.floor(f); const n = pts.length;
  for (let i = 0; i <= n; i++) { const a = i ? pts[i - 1] : [pts[n - 1][0] - 1, pts[n - 1][1]], b = i < n ? pts[i] : [pts[0][0] + 1, pts[0][1]]; if (f <= b[0]) return mix(a[1], b[1], sm(a[0], b[0], f)); }
  return pts[n - 1][1];
};

const SEA = -76; // level of the gulf: the drop from the plateau is about 115 m
export const LOW = SEA;

/** the spots of the landmarks: { x, z, y (ground), ry (its +z looks at the road) } */
export function places(track) {
  const N = track.N, at = (f, d) => { const p = track.pointAt(f * N, d), k = Math.round(f * N) % N, R = track.R[k], s = Math.sign(d) || 1; return { x: p.x, z: p.z, y: track.P[k].y, ry: Math.atan2(-s * R.x, -s * R.z), f, d }; };
  const look = (p, f, d = 0) => { const q = at(f, d); return { ...p, ry: Math.atan2(q.x - p.x, q.z - p.z) }; };
  return {
    at, look,
    palace: { ...at(0.003, -30), y: 39.6 },
    tower: { ...at(0.052, 50), y: 48 },
    church: (() => { const p = look(at(0.124, -35), 0.113); return { ...p, y: p.y + 2.2 }; })(), // on the sea side, alone against the sky, its tower turned to those who come
    gate: (() => { const p = at(0.222, 37); return { ...p, y: p.y + 1.3 }; })(), // the towers of black sandstone people walk between
    hotel: { ...at(0.19, 128), y: 46.5 },
    view: { ...at(0.302, -19.5), y: 22 },
    wat: { ...at(0.503, -36), y: 13.4 },
    fall: { ...at(0.689, 38), y: 7.6 },
    yeay: { ...look(at(0.905, 45), 0.862), y: 28.4 }, // she looks out over the road to the sea; drivers meet her in three-quarter view
    black: { ...at(0.934, -40), y: 33.2 },
  };
}

// how far the ground stays level outside the wall (m), and how sheer the drop behind it is (1 a cliff over the gulf, 0 a forest slope)
const LEDGE = lap([[0.03, 66], [0.078, 10], [0.098, 58], [0.148, 58], [0.168, 12], [0.255, 12], [0.272, 4], [0.29, 10], [0.315, 10], [0.335, 4], [0.44, 4], [0.47, 44], [0.535, 44], [0.565, 16], [0.6, 48], [0.66, 48], [0.7, 14], [0.78, 7], [0.88, 7], [0.91, 46], [0.95, 50], [0.965, 66]]);
const CLIFF = lap([[0.03, 1], [0.55, 1], [0.6, 0], [0.9, 0], [0.95, 1]]);

/** the ground at (x, z). i: { edge: metres outside the wall, k: nearest sample, roadY } */
export function mountain(track, P) {
  const N = track.N;
  return (x, z, _y, i) => {
    const k = i.k, p = track.P[k], R = track.R[k], inside = (x - p.x) * R.x + (z - p.z) * R.z > 0, e = Math.max(0, i.edge), f = k / N, road = i.roadY - 0.42;
    const n = fbm2(x * 0.013 + 7, z * 0.013, 3) - 0.5, fine = fbm2(x * 0.07, z * 0.07, 2) - 0.5;
    let y;
    if (inside) {
      // the table: flat, a little lower towards the climb, ending in a lower tongue on the cape
      const table = 45.5 + n * 7 - 26 * sm(35, 140, z) - 7 * sm(150, 205, z), up = (table - road) * (1 - 0.94 * sm(0.194, 0.205, f) * (1 - sm(0.239, 0.25, f)) * (1 - sm(34, 46, e))), w = Math.max(15, Math.abs(up) * 1.12), lawn = 21 * sm(0.565, 0.585, f) * (1 - sm(0.655, 0.672, f)); // the picnic lawn at the foot
      // the cut beside the road from the heath down to the cape: beds of rock in steps, with plants on the treads
      let t = sm(2.5 + lawn, 2.5 + lawn + w, e); const cut = sm(0.135, 0.16, f) * (1 - sm(0.36, 0.4, f)); if (cut > 0) { const q = t * 3 + (n + fine * 0.4) * sm(0, 0.2, t) * (1 - t), r = Math.floor(q); t = mix(t, clamp01((r + sm(0.42, 0.95, q - r)) / 3), cut * 0.85); }
      y = road + 0.3 * sm(1, 6, e) + up * t + fine * 1.6 * sm(3, 12, e);
      // Popokvil: the ground steps back beside the falls, a pool lies at their foot
      const v = P.fall, dx = x - v.x, dz = z - v.z, c = Math.cos(v.ry), s = Math.sin(v.ry), across = dx * c - dz * s, back = -(dx * s + dz * c); // back: metres behind the foot of the falls
      if (Math.abs(across) < 34 && back > -24 && back < 40) { const t = (1 - sm(13, 32, Math.abs(across))) * sm(-24, -18, back) * (1 - sm(26, 40, back)), h = v.y - 1.2 * sm(-19, -13, back) * (1 - sm(2, 5, back)) + 6.6 * sm(4, 6.5, back) + 8.6 * sm(13, 16, back); y = mix(y, h, t); }
    } else {
      const led = LEDGE(f), c = CLIFF(f), drop = road - LOW + 6, t = Math.max(0, e - led - fine * 5 - n * 7);
      const sheer = 0.5 * sm(0, 24, t) + 0.5 * sm(12, 105, t), gentle = 0.34 * sm(0, 90, t) + 0.66 * sm(70, 260, t);
      y = road + n * 3 * sm(3, 14, e) * (1 - sm(0, 20, t)) - drop * mix(gentle, sheer, c) + fine * 5 * sm(2, 14, t);
    }
    // the climb up to Lok Yeay Mao: the bank beside the road stays low, so that she is in sight all the way up
    if (inside) { const open = sm(0.775, 0.8, f) * (1 - sm(0.91, 0.925, f)); if (open > 0) y = mix(y, Math.min(y, road + 0.4 + 0.1 * e + fine * 1.2 * sm(3, 12, e) + 40 * sm(34, 80, e) * sm(0.86, 0.79, f)), open); }
    const flat = (q, r0, r1, h) => { const d = Math.hypot(x - q.x, z - q.z); if (d < r1) y = mix(h, y, sm(r0, r1, d)); };
    flat(P.tower, 7, 30, P.tower.y); flat(P.church, 13, 30, P.church.y); flat(P.gate, 17, 30, P.gate.y); for (const [f0, d, h] of [[0.073, 25, 1.2], [0.352, 27, 2.6], [0.958, 30, 1]]) { const p = P.at(f0, d); flat(p, 6, 13, p.y + h); } flat(P.hotel, 40, 70, P.hotel.y); flat(P.yeay, 32, 52, P.yeay.y);
    if (!inside && LEDGE(f) > 30) y = mix(y, f > 0.45 && f < 0.56 ? P.wat.y : f > 0.9 && f < 0.955 ? P.black.y : f > 0.955 || f < 0.05 ? P.palace.y : f > 0.09 && f < 0.16 ? P.church.y - 1.2 + n * 3 : y, sm(3, 9, e) * (1 - sm(LEDGE(f) - 14, LEDGE(f) - 3, e)));
    return y;
  };
}
