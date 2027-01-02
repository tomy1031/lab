// track/road/signs.js — boards outside sharp bends, countdown boards before them, and where the bends are.
import { clamp, mod } from '../../engine/util.js';
import { stuff, shade, piece, model, block, g } from './sweep.js';

/** the bends of the track: [{ k0, k1, apex, dir (+1 right, -1 left), r (tightest radius, m), turn (total angle, rad) }] */
export function findCorners(tr, { radius = 75, minTurn = 0.5 } = {}) {
  const N = tr.N, lim = 1 / radius, out = [];
  let start = 0; while (start < N && Math.abs(tr.curv[start]) > lim) start++;           // begin on a straight
  let c = null;
  for (let i = 0; i <= N; i++) {
    const k = start + i, v = tr.curv[mod(k, N)], in_ = i < N && Math.abs(v) > lim, dir = Math.sign(v);
    if (c && (!in_ || dir !== c.dir)) { if (c.turn > minTurn) out.push(c); c = null; }
    if (in_) { if (!c) c = { k0: k, k1: k, apex: k, dir, r: 1e9, turn: 0 }; c.k1 = k; c.turn += Math.abs(v) * tr.step; if (1 / Math.abs(v) < c.r) { c.r = 1 / Math.abs(v); c.apex = k; } }
  }
  return out;
}

// a big arrow on a board that turns its face towards the karts coming in (dir: which way the bend goes)
function board(dir, near, { color = '#d8322f', arrow = '#ffffff', glow = 0 }) {
  const face = stuff(color, { rough: 0.35 }), rim = shade(face, 0.55), arr = stuff(arrow, { rough: 0.4, glow }), post = stuff('#5d6167', { rough: 0.5, metal: 0.6, grain: 'metal' });
  const w = 1.7, h = 1.25, y = 1.75, z = (a) => a * dir;
  const parts = [piece(block(0.09, h, w, 0.04), face, [0, y, 0])];
  // two chevrons, each of two slanted bars standing proud of the face
  const bar = near ? 0.05 : 0.03;
  for (const o of [-0.34, 0.26]) for (const s of [1, -1]) parts.push(piece(block(bar, 0.17, 0.62, 0.015), arr, [-0.055, y + s * 0.2, z(o + 0.0)], [s * dir * 0.78, 0, 0]));
  if (near) parts.push(piece(block(0.06, h + 0.12, w + 0.12, 0.03), rim, [0.035, y, 0]), ...[-0.55, 0.55].map((q) => piece(g('cyl', 0.045, 0.05, 1.9, 7), post, [0.11, 0.85, q])), piece(block(0.05, 0.06, 1.3, 0.01), post, [0.1, y + 0.3, 0]), piece(block(0.05, 0.06, 1.3, 0.01), post, [0.1, y - 0.3, 0]));
  else parts.push(piece(g('cyl', 0.06, 0.06, 1.4, 4), post, [0.1, 0.6, 0]));
  return model(...parts);
}

export function cornerBoards(kit, tr, corners, { at, near, opts, gap }) {
  for (const c of corners) {
    if (c.r > 62 && c.turn < 1.1) continue;
    const side = -c.dir, tpl = board(c.dir, near, opts), step = 7 / tr.step, from = c.k0 + 4 / tr.step, to = Math.min(c.k1, c.k0 + 90 / tr.step);
    for (let p = from; p <= to; p += step) {
      const k = mod(Math.round(p), tr.N); if (gap?.(k)) continue;
      // face the road some way back
      const P = tr.pointAt(p, side * at(k)), Q = tr.pointAt(p - 26 / tr.step, 0), R = tr.R[k], T = tr.T[k];
      const dx = Q.x - P.x, dz = Q.z - P.z, tx = (dx * R.x + dz * R.z) * side, tz = -(dx * T.x + dz * T.z) * side;
      kit.put(tpl, p, side, at(k) + 0.9, { yaw: clamp(Math.atan2(tz, -tx), -1.35, 1.35) });
    }
  }
}
