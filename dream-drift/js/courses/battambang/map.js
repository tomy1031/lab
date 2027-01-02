// courses/battambang/map.js — where everything lies, the land, the water and the rice.
// The true plan (docs/cambodia/battambang.md §3): +x = north, +z = east. The old town stands on the west bank (left of the start
// straight), the Sangker flows on the right, the railway runs behind the town, rice beyond it, Phnom Sampov on the western horizon.
import { shapeDist } from '../../track/kit/index.js';
import { fbm2 } from '../../track/kit/land.js';
import { planLanes, bankTop, ditch, cropMesh, DITCH } from './fields.js';

export const RAIL = [[-620, -55], [-300, -78], [0, -98], [300, -108], [620, -96]];
export const NORRY = [[25, -235], [175, -228]];
export const CANAL = { path: [[-40, -470], [-62, -330], [-76, -240], [-82, -150], [-80, -112], [-88, -72]], width: 14 };
export const POND = { circle: [-95, -50, 25] };
// the bank runs down the town, past the old bridge, round the terrace of the statue and away
export const RIVER = { poly: [[620, 34], [320, 40], [-19, 40], [-28, 46], [-31, 58], [-33, 72], [-41, 79], [-62, 87], [-92, 108], [-140, 180], [-250, 420], [-190, 420], [-88, 226], [-40, 134], [0, 101], [40, 92], [320, 92], [620, 88]] };
export const LEVEL = { field: -0.85, town: -0.12, river: -2.7, canal: -1.75, pond: -1.45, rail: -0.15 };

export const SPOTS = {
  residence: { x: -27, z: -36, ry: 0 }, station: { x: 40, z: -81, ry: 0 }, market: { x: 118, z: -55.4, ry: 0 }, bridge: { x: -27, z: 64, ry: 0 },
  statue: { x: -46, z: 59, r: 12 }, school: { x: 252, z: -90, ry: -Math.PI / 2 }, sampov: { x: -480, z: -330 }, shops: { x0: 24, x1: 84, z: -17 },
};
/** the built-up part: level ground, paving, no rice */
export const TOWN = { poly: [[-64, 30], [-58, -14], [-52, -62], [8, -92], [140, -96], [164, -78], [176, -38], [250, -62], [226, -66], [224, -112], [292, -114], [292, -30], [236, -4], [180, 34], [60, 60], [-60, 90]] };

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export const railDist = (x, z) => shapeDist({ path: RAIL, width: 0 }, x, z);
const norryDist = (x, z) => shapeDist({ path: [[12, NORRY[0][1]], [188, NORRY[1][1]]], width: 0 }, x, z);
const canalDist = (x, z) => shapeDist(CANAL, x, z);

export function buildLand(K) {
  const statue = SPOTS.statue, bankOf = (x, z) => mix(12, 1.6, 1 - smooth(16, 24, Math.hypot(x - statue.x, z - statue.z))); // a quay wall round the statue's terrace, grass elsewhere
  const track = K.ctx.track; planLanes(K);
  const shape = (x, z, _, info) => {
    const e = info.edge, road = info.roadY - 0.12, town = 1 - smooth(-2, 9, shapeDist(TOWN, x, z)), rough = (fbm2(x * 0.05, z * 0.05, 2) - 0.5) * 0.35;
    let y = mix(mix(LEVEL.field, -0.1, bankTop(K, x, z, e)) + rough * smooth(3, 12, e), LEVEL.town, town);
    const up = Math.max(0, info.roadY); y = mix(road, y, smooth(0.8, 5.5 + up * 3.2, e));                                    // the road's own bank
    const r = railDist(x, z); y = mix(Math.max(y, LEVEL.rail - 0.28), y, smooth(2.6, 6.5, r));                               // … and the railway's
    const n = norryDist(x, z); y = mix(Math.max(y, -0.62), y, smooth(1.6, 4.2, n));
    const c = canalDist(x, z); y = mix(y, LEVEL.canal - 1.5, smooth(6.5, -3.5, c));
    const p = shapeDist(POND, x, z); y = mix(y, LEVEL.pond - 1.6, smooth(6, -5, p));
    y = mix(y, DITCH.level - 0.75, ditch(track, x, z, info.k, e));
    const w = shapeDist(RIVER, x, z); if (w < 14) { const b = bankOf(x, z), cut = smooth(b, b < 4 ? -0.6 : -5, w); y = mix(y, LEVEL.river - 2, cut); if (e > 0 && w > 0 && w < 12) y += Math.sin(w * 1.1) * 0.05; }
    return y;
  };
  const gold = (x, z) => fbm2(x * 0.02 + 7, z * 0.026 - 3, 2);
  K.terrain({
    size: 1120, base: LEVEL.field, shape, apron: 1700, hills: 0,
    layers: [{ tex: 'grass', colors: ['#80803c', '#b0a052'], size: 2.6 }, { tex: 'gravel', colors: ['#b06a42', '#c98a5e'], size: 3.4, relief: 0.6 }, { tex: 'meadow', colors: ['#b59645', '#cfae5c'], size: 3 }, { tex: 'dirt', colors: ['#a78a68', '#bda07c'], size: 3.6, relief: 0.6 }],
    auto: { road: 1 }, roadBand: 2.4,
    mix: (x, y, z, info) => {
      const t = 1 - smooth(-3, 5, shapeDist(TOWN, x, z)), w = shapeDist(RIVER, x, z), far = smooth(70, 170, info.edge), r = railDist(x, z);
      const yard = t * (1 - smooth(9, 15, z)) * (Math.abs(x + 27) < 21 && z > -30 && z < -13 ? 0.12 : 1) * 0.95 * (0.8 + 0.4 * info.n), bank = w < 16 ? smooth(0.55, 0.75, gold(x, z)) * 0.6 : 0;   // on the river's side of the road: lawn
      const dry = (1 - t) * smooth(3, 8, info.edge) * smooth(24, 30, shapeDist(POND, x, z) + 26) * (0.45 + 0.55 * smooth(0.40, 0.56, gold(x + 60, z)));   // between the road and the first dikes: cut and ripe rice, not lawn
      return [info.edge < 3 ? undefined : Math.max(0, 0.75 * smooth(7, 2.5, r)), Math.max(far * smooth(0.36, 0.56, gold(x, z)), dry), Math.max(yard, bank)];
    },
  });

  const river = K.water({ poly: RIVER.poly.map(([x, z], i) => { const n = RIVER.poly.length, a = RIVER.poly[(i + n - 1) % n], b = RIVER.poly[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [x + (dz / l) * 9, z - (dx / l) * 9]; }) }, // a little wider than the bed: the shore is where the ground is
    { level: LEVEL.river, kind: { shallow: '#a8946a', deep: '#867546', foam: '#efe4c8', depth: 11, wave: 0.42, size: 8, speed: 1, foamy: 0.12, clear: 0.4, swell: 0, bank: ['#465430', 0.2, 0.5] } });
  const canal = K.water({ path: CANAL.path, width: CANAL.width + 9 }, { level: LEVEL.canal, kind: 'pond', flow: 0.35 });
  const pond = K.water({ circle: [POND.circle[0], POND.circle[1], POND.circle[2] + 5] }, { level: LEVEL.pond, kind: 'pond' });
  return { river, canal, pond };
}

/** rice: beside the road it is planted blade by blade (fields.js, last of all), farther out it stands as solid blocks with a dike's gap between them */
const FAR = { ripe: ['#cfa945', 0.8], ripe2: ['#dcbc5e', 0.8], late: ['#b8a648', 0.8], green: ['#7f9f3c', 0.7], fresh: ['#8dbb40', 0.6], stub: ['#bca673', 0.06], bare: ['#a58a62', 0.02] };
export function buildRice(K) {
  const pick = ['ripe', 'ripe', 'ripe2', 'ripe2', 'late', 'late', 'green', 'green', 'fresh', 'fresh', 'stub', 'stub', 'bare'], rng = K.rng, rot = 0.05, cr = Math.cos(rot), sr = Math.sin(rot), cw = 34, cd = 23;
  const jog = (i, j, q) => (fbm2(i * 3.7 + q * 9.1, j * 5.3, 1) - 0.5) * 0.5, at = (i, j) => { const u = (i + jog(i, j, 1)) * cw, v = (j + jog(i, j, 2)) * cd; return [25 + u * cr + v * sr, -90 - u * sr + v * cr]; };
  const wet = (x, z) => K.offRoad(x, z) > 7 && !K.laneAt(x, z).run && Math.min(shapeDist(RIVER, x, z) - 30, canalDist(x, z) - 9, shapeDist(POND, x, z) - 9, railDist(x, z) - 8, norryDist(x, z) - 14, shapeDist(TOWN, x, z) - 12) > 0;
  cropMesh(K, 'far-rice', (put, idx) => {
    for (let j = -24; j < 21; j++) for (let i = -19; i < 19; i++) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], mx = q.reduce((a, p) => a + p[0] / 4, 0), mz = q.reduce((a, p) => a + p[1] / 4, 0);
      if (![[mx, mz], ...q].every(([x, z]) => wet(x, z)) || Math.hypot(mx - SPOTS.sampov.x, mz - SPOTS.sampov.z) < 175) continue;
      const [hex, h] = FAR[pick[Math.floor(rng.next() * pick.length)]], tone = 0.93 + rng.next() * 0.14;
      const inset = q.map(([x, z]) => { const l = Math.hypot(mx - x, mz - z); return [x + ((mx - x) / l) * 1.3, z + ((mz - z) / l) * 1.3]; }), y = inset.map(([x, z]) => K.height(x, z));
      const top = inset.map(([x, z], n) => put(x, y[n] + h + 0.05, z, [0, 1, 0], hex, tone)); idx.push(top[0], top[2], top[1], top[0], top[3], top[2]);
      if (h > 0.3) for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, a = inset[e], b = inset[f], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, 0.35, -(b[0] - a[0]) / l], o = [put(a[0], y[e] - 0.1, a[1], n, hex, 0.5 * tone), put(b[0], y[f] - 0.1, b[1], n, hex, 0.5 * tone), put(b[0], y[f] + h + 0.05, b[1], n, hex, 0.95 * tone), put(a[0], y[e] + h + 0.05, a[1], n, hex, 0.95 * tone)]; idx.push(o[0], o[2], o[1], o[0], o[3], o[2]); }
    }
  });
}
