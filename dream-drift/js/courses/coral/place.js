// courses/coral/place.js — where everything is: the places of the lap, the sea floor, the trench, the level of the water.
//   start straight north through the reef garden → kelp forest in the north-east → the wreck, driven through from stern to bow →
//   the bridge over the trench → the hall and the arcade of the sunken temple → start
import { shapeDist } from '../../track/kit/index.js';
import { fbm2 } from '../../track/kit/land.js';

export const SURFACE = 36;                                   // the water's surface, metres above the start line
export const ZONES = { garden: [0.97, 0.245], kelp: [0.245, 0.475], wreck: [0.495, 0.605], trench: [0.715, 0.795], hall: [0.815, 0.875], arcade: [0.9, 0.97] };
export const POINTS = [[0, 0, 50], [0, 0, -20], [0, 0, -85], [22, -1, -142], [80, -3, -168], [138, -5.5, -150], [168, -7, -102], [206, -8, -66], [258, -9, -44], [290, -9.6, 4], [292, -10, 60], [292, -10, 125], [284, -10, 180], [240, -9, 222], [178, -6.5, 232], [105, -4.5, 226], [46, -3, 218], [6, -1.5, 184], [0, -0.3, 120]];
export const TRENCH = { path: [[178, 460], [160, 330], [149, 232], [136, 168], [100, 112], [104, 60]], width: 60 };
export const LOW = ['low', 'vr'];

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** a point beside the road at lap fraction f: off metres outside the barrier (null: d metres from the centre), side −1 left, 1 right */
export function by(K, f, side, off, { turn = 0, lift = 0, d = null, road = false } = {}) {
  const t = K.ctx.track, p = f * t.N, k = Math.round(p) % t.N, v = t.pointAt(p, d ?? side * (t.wallD(k) + off)), R = t.R[k];
  return { x: v.x, y: (road ? v.y : K.height(v.x, v.z)) + lift, z: v.z, ry: Math.atan2(-side * R.x, -side * R.z) + turn, f };
}
export const zoneOf = (f) => Object.keys(ZONES).find((z) => { const [a, b] = ZONES[z]; return a < b ? f >= a && f < b : f >= a || f < b; }) || null;

/** the sea floor: a broad sandy valley with the road in it, reef walls outside, the trench across it */
export function buildFloor(K) {
  const { track } = K.ctx, P = track.P.filter((_, k) => k % 6 === 0), N = track.N;
  const inside = (x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > z) !== (P[j].z > z) && x < ((P[j].x - P[i].x) * (z - P[i].z)) / (P[j].z - P[i].z) + P[i].x) c = !c; return c; };
  const shape = (x, z, y, i) => {
    const e = i.edge, n = fbm2(x * 0.016 + 9, z * 0.016 - 4, 3), r = fbm2(x * 0.05, z * 0.05, 3);
    if (e > 9) { // terraces: the reef climbs in steps, higher outside than in the middle of the lap
      const top = inside(x, z) ? 7 : 21, up = smooth(10, inside(x, z) ? 60 : 95, e) * (0.35 + 0.9 * n) * top, s = up / 3.4, f = s - Math.floor(s); y = i.roadY - 0.8 + (Math.floor(s) + smooth(0.55, 0.95, f)) * 3.4 * 0.75 + up * 0.25 + (r - 0.5) * 2.2 * smooth(9, 24, e);
    }
    const d = shapeDist(TRENCH, x, z) + (r - 0.5) * 14 * smooth(0, 6, e); // its walls fall in two steps, ragged away from the road
    if (d < 6) y -= 13 * smooth(5, -3, d) + 34 * smooth(-3, -17, d) - (n - 0.5) * 10 * smooth(-8, -20, d);
    return y;
  };
  const sand = '#fff6e2', tone = { garden: '#fff6f0', kelp: '#eadcc0', wreck: '#e6dcc6', trench: '#8ea2e0', hall: '#f4f0ff', arcade: '#f8f4ff' };
  K.terrain({
    size: 760, hills: 4, flat: 4, rise: 40, below: 0.32, apron: 700, macro: 0.03, layers: [{ tex: 'sand', colors: ['#e6c4ac', '#f8e0d0'], size: 3.6, relief: 0.9 }, { tex: 'litter', colors: ['#d08f98', '#ecc0b0'], size: 2.6, relief: 1 }, { tex: 'rock', colors: ['#8a7898', '#d0a4ae'], size: 6, relief: 1.2, steep: true }, { tex: 'grass', colors: ['#3f8a6a', '#8fb85a'], size: 2.4, relief: 0.8 }],
    auto: { patch: 1, steep: 2 }, patches: 0.62, slope: [0.45, 0.95], shape,
    mix: (x, y, z, i) => { const f = i.k / N, k = zoneOf(f) === 'kelp' ? 0.9 : 0.55; return [null, null, i.edge > 1 ? smooth(0.60, 0.74, fbm2(x * 0.045 + 3, z * 0.045 + 8, 3)) * k : 0]; },
    tint: (x, y, z, i) => { const deep = smooth(-12, -34, y); return deep > 0.5 ? '#5d74c8' : deep > 0.12 ? '#8ea2e0' : tone[zoneOf(i.k / N)] || sand; },
  });
  K.keep(TRENCH);
}
