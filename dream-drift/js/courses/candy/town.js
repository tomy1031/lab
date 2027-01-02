// courses/candy/town.js — the main street and the square: houses of cake shoulder to shoulder, stalls, lamps, café tables, bunting
import { SPOTS } from './plan.js';
import { put } from './stuff.js';

export const HOUSES = ['shortcake', 'narrow', 'cupcake', 'biscuit', 'tier', 'rollhouse'], HALF = { shortcake: 4.9, narrow: 3.7, cupcake: 5.1, biscuit: 4.5, tier: 4.8, rollhouse: 5.4 };
const TINTS = ['#ffffff', '#ffe9ea', '#fff3df', '#eef8ee', '#ffeedd'];
const EAST = ['tier', 'narrow', 'shortcake', 'biscuit', 'rollhouse', 'narrow', 'cupcake', 'shortcake', 'biscuit', 'tier', 'narrow', 'rollhouse', 'shortcake', 'biscuit'];
const WEST = ['rollhouse', 'biscuit', 'cupcake', 'narrow', 'shortcake', 'tier', 'biscuit', 'narrow', 'rollhouse', 'shortcake', 'narrow', 'cupcake', 'biscuit', 'tier'];

export function buildTown(ctx, K) {
  const at = Object.fromEntries(HOUSES.map((h) => [h, []])), rng = K.rng, wall = ctx.track.wallD(4), house = (h, x, z, ry, s = 1) => { at[h].push({ x, z, ry, s, y: K.height(x, z) - 0.15, c: rng.pick(TINTS) }); K.keep({ circle: [x, z, 6.2 * s] }); };
  for (const [side, row] of [[1, EAST], [-1, WEST]]) { // two rows of fronts, the second one looks over the first
    let z = 150; for (const h of row) { z -= HALF[h] * 1.06; if (z < -10) break; house(h, side * (wall + 9.6 + rng.next() * 1.2), z, -side * Math.PI / 2 + (rng.next() - 0.5) * 0.10, 1.04); z -= HALF[h] * 1.06 + 0.5; }
    let q = 146; for (const h of [...row].reverse()) { q -= 6.4; if (q < -4) break; house(h, side * (wall + 25 + rng.next() * 4), q, -side * Math.PI / 2 + (rng.next() - 0.5) * 0.5, 1.12 + rng.next() * 0.25); q -= 7; }
  }
  const [sx, sz, sr] = SPOTS.square.circle; for (let i = 0; i < 7; i++) { const a = 1.75 + i * 0.62; house(HOUSES[(i * 5 + 1) % 6], sx + Math.cos(a) * (sr + 5), sz + Math.sin(a) * (sr + 5), Math.atan2(-Math.cos(a), -Math.sin(a)), 1.05); } // round the square, open to the road
  let h0 = 2; for (const p of K.along({ from: 0.793, to: 0.912, every: 12.6, off: 7.6, face: 'road', jitter: 2, margin: 6 })) if (Math.hypot(p.x - 110, p.z - 234) > 24) house(HOUSES[(h0 += 5) % 6], p.x, p.z, p.ry + (rng.next() - 0.5) * 0.22, 1.02); // the village along the almond road
  at.tier.push({ x: 110, z: 234, ry: 2.9, s: 2.3, y: K.height(110, 234) - 0.4 }); K.keep({ circle: [110, 234, 13] });             // the town hall, dead ahead when you come off the bridge
  for (const h of HOUSES) put(K, 'town', h, at[h], { near: 46, far: 380 });

  put(K, 'town', 'fountain', [{ x: sx, z: sz, y: K.height(sx, sz) - 0.05 }], { near: 80 }); K.keep({ circle: [sx, sz, 5] });
  const lamps = [...K.along({ from: 0.93, to: 0.13, every: 17, off: 0.9 }), ...K.along({ from: 0.78, to: 0.93, every: 24, off: 0.9 })]; put(K, 'town', 'lamp', lamps, { near: 45, far: 220 });
  const walk = K.along({ from: 0.94, to: 0.128, every: 8.5, off: 2.6, jitter: 3 }).filter((p) => p.z > -8); // the pavement in front of the shops
  put(K, 'town', 'stall', walk.filter((_, i) => i % 5 === 2).map((p) => ({ ...p, ry: p.ry })), { near: 40, far: 260 });
  put(K, 'town', 'table', [...walk.filter((_, i) => i % 5 === 0), ...K.within(SPOTS.square, { n: 9, gap: 6, edge: 4 })].map((p) => ({ ...p, ry: p.ry + rng.next() })), { near: 34, far: 190 });
  const spans = []; for (let i = 0; i < 6; i++) { const z = 104 - i * 20, w = wall + 5.6, y = K.height(w, z) + 7.6; spans.push([{ x: -w, y: y + (i % 2) * 0.8, z }, { x: w, y, z: z - 3 }]); }
  K.strings(spans, { kind: 'bunting', colors: ['#e5566f', '#fff2df', '#58b7c9', '#f2b23c'], sag: 1.5, size: 1.5, line: '#8a5a34' });
}
