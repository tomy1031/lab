// js/assist.js — the shot assist. Your swing makes the ball; only when it would miss does the assist look for the
// smallest change of the launch that lands it: a little up or down, a little in from the side, a little slower
// (or faster). The spin is never touched, and the ball lands at the near edge of what was possible, so a ball hit
// left goes left and a flat hard one stays low and fast. `amount` (0 … 1) sets how big a change is allowed: a
// near miss is saved at the weakest setting, a wild one is a miss at every setting but the strongest.
import { air, step, makeBall, copyBall, H, TABLE, NET, BALL_R } from './physics.js';

const D2R = Math.PI / 180;
/** the largest change at `a`: elevation and azimuth (rad), speed (a share of it). 0.25: 9°, 8°, 15 % · 0.5: 18°, 14°, 28 % · 1: 40°, 30°, 60 % */
export const assistReach = (a) => ({ el: (2 + 26 * a + 12 * a * a) * D2R, az: (2 + 20 * a + 8 * a * a) * D2R, sp: 0.04 + 0.4 * a + 0.16 * a * a });
/** how much wider the paddle catches (m): the rim counts as the face, and at the stronger settings a little beyond it */
export const catchGrow = (a) => (a > 0 ? 0.007 + 0.018 * a : 0);

const PLANE = TABLE.h + BALL_R, CORD = TABLE.h + NET.h + BALL_R;
const OVER = 0.012, END = 0.05, SIDE = 0.04;          // kept clear of the cord, the end line and the side lines (m)
const _b = makeBall(), _r = { x: 0, z: 0, clear: 0 };
const _ev = [];

/** fly to the table's height beyond the net (as if the table were endless): where it lands and its height over the cord */
function reach(b0, dEl, dAz, k) {
  const b = copyBall(b0, _b);
  turnLaunch(b, dEl, dAz, k);
  _r.clear = -1;
  for (let i = 0; i < 160; i++) {
    const z0 = b.p.z, y0 = b.p.y;
    air(b, 0.01);
    if (z0 > 0 && b.p.z <= 0) _r.clear = y0 + (b.p.y - y0) * z0 / (z0 - b.p.z) - CORD;
    if (b.p.y < PLANE && b.v.y < 0) break;
  }
  _r.x = b.p.x; _r.z = b.p.z;
  return _r;
}
/** −1: into the net or short of it, +1: long, 0: over the net and down in time */
function depth(b, dEl, dAz, k) {
  const r = reach(b, dEl, dAz, k);
  if (r.z >= -0.04 || r.clear < OVER) return -1;
  return r.z < -TABLE.halfL + END ? 1 : 0;
}
/** the smallest change of elevation within ±lim that lands at speed × k, or null */
function elevation(b, az, k, lim) {
  const c0 = depth(b, 0, az, k);
  if (!c0) return 0;
  const dir = -c0;                                     // net: up, long: down
  let lo = 0, hi = -1, ok = null;
  for (let i = 1; i <= 3 && hi < 0; i++) {
    const e = lim * i / 3, c = depth(b, dir * e, az, k);
    if (c === c0) lo = e; else { hi = e; if (c === 0) ok = e; }
  }
  if (hi < 0) return null;
  for (let i = 0; i < 6; i++) {                        // the near edge of what lands (perhaps skipped over)
    const m = (lo + hi) / 2, c = depth(b, dir * m, az, k);
    if (c === c0) lo = m; else { hi = m; if (c === 0) ok = m; }
  }
  return ok === null ? null : dir * ok;
}
/** the further turn (rad) about the hitter that brings the landing point inside the side lines */
function azimuth(b, dEl, az, k) {
  const r = reach(b, dEl, az, k), px = b.p.x, pz = b.p.z;
  const dx = r.x - px, dz = pz - r.z, D = Math.hypot(dx, dz), a0 = Math.atan2(dx, dz);
  const lim = TABLE.halfW - SIDE, x = Math.max(-lim, Math.min(lim, r.x));
  return x === r.x ? 0 : Math.asin(Math.max(-1, Math.min(1, (x - px) / D))) - a0;
}

/** does the ball, as it flies now, land on the far half? (the real physics) */
export function lands(b0) {
  const b = copyBall(b0, _b);
  for (let i = 0; i < 700; i++) {
    _ev.length = 0;
    step(b, H * 2, _ev);
    for (const e of _ev) { if (e.type === 'net') { if (!e.cord) return false; } else return e.type === 'table' && e.side === -1; }
  }
  return false;
}

/**
 * A rally ball just struck: turn it so that it lands, if that takes no more than `amount` allows.
 * 'own': it lands as it is · 'helped' · 'miss': nothing small enough would save it.
 */
export function assistBall(b, amount) {
  if (lands(b)) return 'own';
  if (!(amount > 0) || b.v.z >= -0.5) return 'miss';
  const R = assistReach(amount);
  let best = null, cost = 1;
  for (let i = 0; i <= 16; i++) {
    const k = i % 2 ? 1 - 0.035 * (i + 1) : 1 + 0.035 * i;        // 1, 0.93, 1.07, 0.86, 1.14 …
    const cs = Math.abs(k - 1) / R.sp;
    if (cs >= cost) continue;
    let e = null, a = 0;
    for (let n = 0; n < 3; n++) {                        // turned in, it flies deeper: look again
      e = elevation(b, a, k, R.el * Math.sqrt(1 - cs * cs));
      const d = e === null ? 0 : azimuth(b, e, a, k);
      if (!d) break;
      a += d * 1.02;
    }
    if (e === null || Math.abs(a) > R.az) continue;
    const c = Math.hypot(cs, e / R.el);
    if (c < cost) { cost = c; best = [e, a, k]; }
  }
  if (!best) return 'miss';
  turnLaunch(b, best[0], best[1], best[2]);
  return 'helped';
}

/** the same for a serve: first on your half, then over the net onto the far half */
export function assistServe(b, amount) {
  if (serveLands(b, 0, 0, 1)) return 'own';
  if (!(amount > 0) || b.v.z >= -0.3) return 'miss';
  const R = assistReach(Math.min(1, amount * 1.3));
  const near = [];
  for (let i = -7; i <= 7; i++) for (let j = -4; j <= 4; j++) { const c = Math.hypot(i / 7, j / 4); if (c <= 1) near.push([c, i / 7 * R.el, 1 + j / 4 * R.sp]); }
  near.sort((p, q) => p[0] - q[0]);
  for (const [, e, k] of near) {
    if (!serveLands(b, e, 0, k)) continue;
    turnLaunch(b, e, 0, k);
    return 'helped';
  }
  // straight enough? turn it toward the middle and try once more
  const mid = Math.atan2(-b.p.x * 0.6, b.p.z + 0.7) - Math.atan2(b.v.x, -b.v.z);
  if (Math.abs(mid) < 1e-3 || Math.abs(mid) > R.az) return 'miss';
  for (const [, e, k] of near) if (serveLands(b, e, mid, k)) { turnLaunch(b, e, mid, k); return 'helped'; }
  return 'miss';
}
function serveLands(b0, e, a, k) {
  const b = copyBall(b0, _b);
  turnLaunch(b, e, a, k);
  let own = false;
  for (let i = 0; i < 400; i++) {
    _ev.length = 0;
    step(b, H * 4, _ev);
    if (b.p.y < TABLE.h || b.p.z < (own ? -TABLE.halfL : 0)) return false;
    for (const v of _ev) {
      if (v.type !== 'table') return false;            // the net too: a let is no help
      if (!own) { if (v.side !== 1) return false; own = true; } else return v.side === -1 && Math.abs(v.x) < TABLE.halfW - 0.02 && v.z > -TABLE.halfL + 0.03;
    }
  }
  return false;
}

/** turn the launch by dEl up and dAz to the right (rad), its speed × k; the spin turns with it */
function turnLaunch(b, dEl, dAz, k) {
  const v = b.v, s = Math.hypot(v.x, v.y, v.z), el = Math.asin(Math.max(-1, Math.min(1, v.y / s))) + dEl;
  const az = Math.atan2(v.x, -v.z) + dAz, c = Math.cos(el) * s * k;
  v.x = c * Math.sin(az); v.y = Math.sin(el) * s * k; v.z = -c * Math.cos(az);
  if (dAz) {
    const ca = Math.cos(dAz), sa = Math.sin(dAz), wx = b.w.x, wz = b.w.z;
    b.w.x = wx * ca - wz * sa; b.w.z = wx * sa + wz * ca;
  }
}
