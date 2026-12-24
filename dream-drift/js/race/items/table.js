// race/items/table.js — who gets what. Front runners get things to defend themselves with, the middle gets things to
// fight with, the last ones get things to come back with. The big ones (bell, meteor, star express) are rare: one at a
// time, with a rest in between, and never in the first seconds.
import { lerp } from '../../engine/util.js';

// weights at five places in the field: first … last
const TABLE = {
  boost:        [12, 18, 18, 10, 2],
  triple:       [0, 5, 14, 20, 16],
  pudding:      [30, 16, 7, 1, 0],
  bubble:       [20, 16, 9, 3, 0],
  triplebubble: [8, 10, 9, 5, 0],
  homing:       [0, 13, 15, 10, 4],
  firework:     [8, 9, 9, 6, 1],
  cream:        [0, 2, 5, 6, 4],
  shield:       [18, 7, 3, 1, 0],
  ghost:        [4, 4, 4, 3, 1],
  bell:         [0, 0, 1, 4, 7],
  giant:        [0, 0, 4, 10, 15],
  comet:        [0, 0, 2, 9, 18],
  meteor:       [0, 0, 2, 5, 5],
  express:      [0, 0, 0, 5, 27],
};
export const RARE = { bell: { rest: 28, from: 18 }, meteor: { rest: 24, from: 14 }, express: { rest: 6, from: 20, gap: 70 } };

/**
 * an item for the kart in `place` of `n`. ctx (optional):
 *   gap    metres to the leader: far behind counts as further back, close behind as further forward
 *   ban    a Set of ids that must not come up now
 */
export function rollItem(place, n, rnd = Math.random, ctx = null) {
  let r = n > 1 ? (place - 1) / (n - 1) : 0.4;
  if (ctx && ctx.gap !== undefined && place > 1) r = Math.min(1, Math.max(r * 0.55, r * 0.6 + Math.min(1, ctx.gap / 170) * 0.42));
  const x = r * 4, i = Math.min(3, Math.floor(x)), f = x - i;
  let total = 0;
  for (const id in TABLE) if (!ctx?.ban?.has(id)) total += lerp(TABLE[id][i], TABLE[id][i + 1], f);
  let pick = rnd() * total;
  for (const id in TABLE) { if (ctx?.ban?.has(id)) continue; pick -= lerp(TABLE[id][i], TABLE[id][i + 1], f); if (pick <= 0) return id; }
  return 'boost';
}
