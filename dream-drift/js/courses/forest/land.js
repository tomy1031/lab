// courses/forest/land.js — the forest floor: moss and leaves, the hollow of the pond, the step in the land the falls come over
import { shapeDist } from '../../track/kit/index.js';
import { fbm2 } from '../../track/kit/land.js';
import { TREE, FALLS, POND, smooth, mix } from './plan.js';

/** how high the land lies away from the road */
export function wild(x, z) {
  const n = fbm2(x * 0.012 + 3, z * 0.012, 3), far = Math.max(0, Math.hypot(x - 20, (z + 10) * 0.92) - 190);
  let y = 1.2 + (n - 0.42) * 7 + smooth(0, 170, far) * (9 + n * 16);                                                     // rolling floor, higher all round: the forest closes in
  const north = smooth(-128, -236, z), step = mix(smooth(-240, -252, z), smooth(-222, -262, z), smooth(110, 40, x));    // the ground climbs to the north, and breaks off in a cliff behind the pond
  y = mix(y, mix(9 + n * 5, y, smooth(40, 120, x)), north); y = mix(y, FALLS.top + 1 + (n - 0.5) * 6, step);
  y = mix(y, 11 + n * 5, smooth(-120, -175, x) * smooth(-30, -190, z));                                                  // the shoulder the hollow trunk ends on
  const t = Math.hypot(x - TREE.x, z - TREE.z); y = mix(TREE.y + 1.5, y, smooth(12, 62, t));                                // the great tree stands on its own mound
  return y;
}

export function buildLand(K) {
  const near = (x, z, _, i) => {
    const h = wild(x, z), road = i.roadY - 0.32, d = shapeDist(POND, x, z);
    let y = mix(road, h, smooth(1.5, 12 + Math.abs(h - road) * 1.5, i.edge));
    y += (fbm2(x * 0.09, z * 0.09, 2) - 0.5) * 1.1 * smooth(2, 9, i.edge);
    if (d < 14) y = mix(y, POND.level - 2.2, smooth(9, -7, d));
    return y;
  };
  const pads = (x, z) => fbm2(x * 0.045 + 9, z * 0.045, 2);
  const land = K.terrain({
    size: 760, shape: near, apron: 700, base: 6, hills: 0,
    layers: [{ tex: 'grass', colors: ['#2f7a5a', '#58a872'], size: 2.6, relief: 0.7 }, { tex: 'dirt', colors: ['#5d5470', '#7a6a80'], size: 3.6 }, { tex: 'rock', colors: ['#6a7496', '#8f9cba'], size: 7 }, { tex: 'litter', colors: ['#5a4a6e', '#7d6382'], size: 2.6 }],
    auto: { road: 1, steep: 2, patch: 3 }, roadBand: 1.6, patches: 0.42, slope: [0.7, 1.15],
    mix: (x, y, z) => { const d = shapeDist(POND, x, z), t = Math.hypot(x - TREE.x, z - TREE.z); return [d < 3 ? smooth(3, -1, d) : undefined, undefined, Math.max(smooth(0.58, 0.72, pads(x, z)) * 0.9, 0.7 * smooth(46, 20, t))]; },
  });
  // the sheet reaches a little under the shore: the edge of the water is where the ground is
  const poly = POND.poly.map(([x, z], i, P) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [x + (dz / l) * 6, z - (dx / l) * 6]; });
  const water = K.water({ poly }, { level: POND.level, kind: { shallow: '#3fc4bc', deep: '#1c4f9a', foam: '#d8fff6', depth: 13, wave: 0.34, size: 8, speed: 0.55, foamy: 0.3, clear: 0.45, swell: 0, bank: ['#1c4a62', 0.24, 0.5], glow: 0.35 } });
  K.keep({ circle: [TREE.x, TREE.z, 30] });
  return { land, water };
}
