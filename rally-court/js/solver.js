// js/solver.js — inverse ballistics: the launch velocity that lands a ball with a given speed and spin on a
// target point, clearing the net. Used by the CPU, the ball machine, the PC swing and the (optional) shot
// assist. Same physics as the live ball.
import { step, H, makeBall, netHeight, BALL_R, COURT, inSingles, inServiceBox } from './physics.js';

const _b = makeBall();
const _ev = [];

/** spin vector for a ball travelling along horizontal direction (dx, dz): + topspin, − backspin; side: + curves right */
export function spinVector(dx, dz, top, side = 0) {
  const l = Math.hypot(dx, dz) || 1;
  const ux = dx / l, uz = dz / l;
  // topspin axis = up × d = (uz, 0, −ux): the top of the ball turns forward and Magnus pushes it down.
  // Side spin about −y pushes the ball to the right of its path.
  return { x: top * uz, y: -side, z: -top * ux };
}

/**
 * Fly a ball launched from P with speed s at elevation th (rad) along azimuth unit (ux, uz) with spin w.
 * Returns { range (along the azimuth to the first bounce), lat, bx, bz, clear (height over the net; −1 = net) , t }
 */
export function flyOnce(P, s, th, ux, uz, w, surf, tMax = 3, h = H, D = Infinity) {
  const b = _b;
  b.p.x = P.x; b.p.y = P.y; b.p.z = P.z;
  const c = Math.cos(th);
  b.v.x = s * c * ux; b.v.y = s * Math.sin(th); b.v.z = s * c * uz;
  b.w.x = w.x; b.w.y = w.y; b.w.z = w.z;
  b.rolling = false; b.stopped = false;
  let clear = Infinity;
  const N = Math.ceil(tMax / h);
  let prevZ = P.z;
  for (let i = 1; i <= N; i++) {
    _ev.length = 0;
    const x0 = b.p.x, y0 = b.p.y;
    step(b, h, surf, _ev);
    for (const e of _ev) {
      if (e.type === 'net') return { range: -1, lat: 0, bx: e.x, bz: e.z, clear: -1, t: i * h };
      if (e.type === 'bounce') {
        const dx = e.x - P.x, dz = e.z - P.z;
        if (clear === Infinity) clear = 9;   // never crossed the net (short shot on own half)
        return { range: dx * ux + dz * uz, lat: dx * uz - dz * ux, bx: e.x, bz: e.z, clear, t: i * h };
      }
    }
    // already past the target in the air: it lands long (only the sign matters to the caller)
    const along = (b.p.x - P.x) * ux + (b.p.z - P.z) * uz;
    if (along > D + 0.3) return { range: along, lat: 0, bx: b.p.x, bz: b.p.z, clear: clear === Infinity ? 9 : clear, t: i * h, early: true };
    if (Math.sign(b.p.z) !== Math.sign(prevZ) && prevZ !== 0) {
      const f = prevZ / (prevZ - b.p.z);
      const xc = x0 + (b.p.x - x0) * f, yc = y0 + (b.p.y - y0) * f;
      clear = Math.min(clear, yc - BALL_R - netHeight(xc));
    }
    prevZ = b.p.z;
    if (b.p.y > 40) break;
  }
  return { range: 1e9, lat: 0, bx: b.p.x, bz: b.p.z, clear, t: tMax };
}

/**
 * Launch velocity from P (contact point) to land at T {x,z} with launch speed s (m/s) and spin top (rad/s,
 * + topspin) and side spin. kind: 'drive' (the low solution) or 'lob' (the high one).
 * Returns { ok, v:{x,y,z}, w:{x,y,z}, th, clear, t } or { ok:false }.
 */
export function solveShot(P, T, s, top, surf, kind = 'drive', side = 0) {
  let dx, dz, ux = 0, uz = -1;
  // sidespin curves the ball: aim off by the lateral drift (two corrections)
  let aimX = T.x, aimZ = T.z;
  let res = null;
  for (let pass = 0; pass < (side ? 3 : 1); pass++) {
    dx = aimX - P.x; dz = aimZ - P.z;
    const Dk = Math.hypot(dx, dz);
    ux = dx / Dk; uz = dz / Dk;
    const ww = spinVector(ux, uz, top, side);
    res = solveElevation(P, Dk, s, ux, uz, ww, surf, kind);
    if (!res) return { ok: false };
    if (!side) break;
    // correct for the drift seen at the landing point
    const ex = T.x - res.bx, ez = T.z - res.bz;
    aimX += ex; aimZ += ez;
  }
  const c = Math.cos(res.th);
  return {
    ok: true, th: res.th, clear: res.clear, t: res.t, bx: res.bx, bz: res.bz,
    v: { x: s * c * ux, y: s * Math.sin(res.th), z: s * c * uz }, w: spinVector(ux, uz, top, side),
  };
}

function solveElevation(P, D, s, ux, uz, w, surf, kind) {
  const lo = -14 * Math.PI / 180, hi = (kind === 'lob' ? 68 : 40) * Math.PI / 180;
  const stepA = 2 * Math.PI / 180;
  const f = (th, h) => { const r = flyOnce(P, s, th, ux, uz, w, surf, 3, h, D); return r.range < 0 ? -1e3 : r.range - D; };
  // coarse scan (half resolution in time) for the brackets; the drive is the first, the lob the last
  const brackets = [];
  let prev = null;
  for (let th = lo; th <= hi + 1e-9; th += stepA) {
    const v = f(th, H * 2);
    if (prev && Math.sign(prev.v) !== Math.sign(v)) { brackets.push([prev.th, th]); if (kind !== 'lob') break; }
    prev = { th, v };
  }
  if (!brackets.length) return null;
  // refine with the exact physics (widen a little: the coarse steps move the crossing slightly)
  let [a, b] = kind === 'lob' ? brackets[brackets.length - 1] : brackets[0];
  a -= stepA * 0.5; b += stepA * 0.5;
  let fa = f(a, H), fb = f(b, H);
  if (Math.sign(fa) === Math.sign(fb)) { a -= stepA; fa = f(a, H); if (Math.sign(fa) === Math.sign(fb)) return null; }
  for (let k = 0; k < 13; k++) {
    const m = (a + b) / 2;
    const fm = f(m, H);
    if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m;
  }
  const th = (a + b) / 2;
  const r = flyOnce(P, s, th, ux, uz, w, surf);
  if (r.range < 0 || r.clear < 0 || Math.abs(r.range - D) > 0.25) return null;
  return { th, clear: r.clear, t: r.t, bx: r.bx, bz: r.bz };
}

/**
 * Like solveShot, but if the ball cannot clear the net by `minClear` at speed s, slows down (and finally lobs).
 */
export function solveSafe(P, T, s, top, surf, minClear = 0.15, side = 0) {
  for (const k of [0, 1, 2, 4, 6]) {
    const sk = s * (1 - 0.07 * k);
    const r = solveShot(P, T, sk, top, surf, 'drive', side);
    if (r.ok && r.clear >= minClear) return { ...r, speed: sk };
  }
  const r = solveShot(P, T, Math.max(12, s * 0.6), top * 0.5, surf, 'lob');
  if (r.ok) return { ...r, speed: Math.max(12, s * 0.6) };
  return { ok: false };
}

/**
 * Shot assist: turn the ball's launch (keeping its speed and the topspin part of its spin) toward `target`
 * by `amount` (0 = pure physics, 1 = exactly at the target). Returns true if it could.
 */
export function assistShot(ball, target, amount, surf, allowSlow = false) {
  let s = Math.hypot(ball.v.x, ball.v.y, ball.v.z);
  if (amount <= 0 || s < 3) return false;
  const P = { x: ball.p.x, y: ball.p.y, z: ball.p.z };
  const dx = target.x - P.x, dz = target.z - P.z, dl = Math.hypot(dx, dz) || 1;
  let top = ball.w.x * (dz / dl) - ball.w.z * (dx / dl);
  let sol = solveShot(P, target, s, top, surf, 'drive');
  // PC aiming: a floating backspin ball is flattened, and one too fast to drop in over the net loses some pace
  if (allowSlow && (!sol.ok || sol.clear < 0.05) && top < 0) { top = 0; sol = solveShot(P, target, s, top, surf, 'drive'); }
  for (let k = 1; allowSlow && k <= 6 && (!sol.ok || sol.clear < 0.05); k++) sol = solveShot(P, target, s * (1 - 0.05 * k), top, surf, 'drive');
  if (sol.ok && sol.clear >= 0.05) s = Math.hypot(sol.v.x, sol.v.y, sol.v.z);
  else sol = solveShot(P, target, s, top, surf, 'lob');
  if (!sol.ok) return false;
  const th0 = Math.asin(ball.v.y / s), ph0 = Math.atan2(ball.v.x, ball.v.z);
  const th1 = sol.th, ph1 = Math.atan2(sol.v.x, sol.v.z);
  let dph = ph1 - ph0;
  while (dph > Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  const th = th0 + (th1 - th0) * amount, ph = ph0 + dph * amount;
  ball.v.x = s * Math.cos(th) * Math.sin(ph); ball.v.z = s * Math.cos(th) * Math.cos(ph); ball.v.y = s * Math.sin(th);
  // the spin turns with the ball: keep its topspin about the new direction
  const ux = Math.sin(ph), uz = Math.cos(ph);
  ball.w.x = top * uz; ball.w.z = -top * ux;
  return true;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** where a launched ball comes down: { x, z, net: hit the net, clear } */
function landing(ball, surf) {
  const s = Math.hypot(ball.v.x, ball.v.y, ball.v.z), hs = Math.hypot(ball.v.x, ball.v.z) || 1e-6;
  const r = flyOnce(ball.p, s, Math.asin(clamp(ball.v.y / s, -1, 1)), ball.v.x / hs, ball.v.z / hs, ball.w, surf);
  return { x: r.bx, z: r.bz, net: r.range < 0, clear: r.clear };
}

/**
 * Shot assist in VR. A ball that is going in is left alone: that is your shot. One that would miss is turned back
 * by as much as it needs, up to a limit that grows with `amount` (0 = none … 1), so a slightly open face or a late
 * swing still gives a ball in the court, and a wild one still flies out. What it costs is quality: the more help a
 * ball needed, the slower and shorter it comes, and the opponent gets an easy one.
 * Returns { why: null | 'long' | 'net' | 'wide' (what was wrong with the shot), used: 0 … 1 (share of the limit) }.
 */
export function helpShot(ball, amount, surf, serve = null) {
  const v = ball.v, s0 = Math.hypot(v.x, v.y, v.z);
  const L = COURT.halfLen, S = COURT.singlesHalfW, sign = serve === 'deuce' ? -1 : 1;   // the box is on −x for the deuce court
  const isIn = (b) => !b.net && (serve ? inServiceBox(b.x, b.z, -1, serve) : inSingles(b.x, b.z, -1));
  const b0 = landing(ball, surf);
  if (s0 < 4 || isIn(b0)) return { why: null, used: 0 };
  const deep = serve ? COURT.serviceZ : L;
  const xIn = serve ? b0.x * sign > 0 && Math.abs(b0.x) < S : Math.abs(b0.x) < S;
  const why = b0.net || b0.z > -0.5 ? 'net' : b0.z < -deep ? 'long' : xIn ? 'long' : 'wide';
  if (amount <= 0 || v.z > -1) return { why, used: 0 };
  // aim: inside the line it missed, further inside the further it missed
  const P = ball.p, over = why === 'long' ? -b0.z - deep : 0;
  const z = why === 'net' ? -(serve ? 5.0 : 8.0) : why === 'long' ? -(deep - Math.min(serve ? 1.8 : 4.6, serve ? 0.5 + 0.3 * over : 1.3 + 0.5 * over)) : clamp(b0.z, -deep + 0.4, serve ? -3.5 : -5);
  let x = P.x + (v.x / v.z) * (z - P.z);
  const lim = S - Math.min(1.6, 0.35 + 0.35 * Math.max(0, Math.abs(x) - S));
  x = serve ? sign * clamp(x * sign, 0.45, lim) : clamp(x, -lim, lim);
  const dx = x - P.x, dz = z - P.z, dl = Math.hypot(dx, dz) || 1;
  const top = ball.w.x * (dz / dl) - ball.w.z * (dx / dl);
  const th0 = Math.asin(clamp(v.y / s0, -1, 1)), ux = dx / dl, uz = dz / dl;
  const spin = { x: top * uz, y: 0, z: -top * ux };
  // the launch angle of the drive that lands there at pace f·s0, or null. A quick search in coarse steps (this runs
  // on the frame of the hit): higher is longer
  const solve = (f) => {
    let a = -0.25, b = 0.75, r = null;
    for (let i = 0; i < 9; i++) {
      const m = (a + b) / 2, q = flyOnce(P, s0 * f, m, ux, uz, spin, surf, 3, H * 3, dl);
      if (q.range < dl) a = m; else { b = m; r = q; }
    }
    return r && r.range <= dl + 0.6 && r.clear >= 0.08 ? b : null;
  };
  // at the ball's own pace, else slower, else (a weak ball) with a little more
  let k = 1, th1 = solve(1);
  for (const f of [0.84, 0.7]) if (th1 === null) { k = f; th1 = solve(f); }
  for (let f = 1.15; th1 === null && f <= 1.001 + 0.7 * amount; f += 0.15) { k = f; th1 = solve(f); }
  if (th1 === null) return { why, used: 1 };
  let dph = Math.atan2(ux, uz) - Math.atan2(v.x, v.z);
  while (dph > Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  // the limit: how far the launch may be turned (rad); less on a serve, which would never miss otherwise
  const cap = (3 + 23 * amount) * (serve ? 0.75 : 1) * Math.PI / 180;
  const need = Math.hypot(th1 - th0, dph) / cap;
  // help costs pace: a shot that needed a lot of it floats over
  const slow = 1 - 0.34 * Math.min(1, need);
  if (k <= 1 && slow < k) { const t = solve(slow); if (t !== null) { k = slow; th1 = t; } }
  const f = Math.min(1, 1 / Math.max(need, 1e-6));
  const s = s0 * (1 + (k - 1) * f);
  const th = th0 + (th1 - th0) * f, ph = Math.atan2(v.x, v.z) + dph * f;
  v.x = s * Math.cos(th) * Math.sin(ph); v.y = s * Math.sin(th); v.z = s * Math.cos(th) * Math.cos(ph);
  ball.w.x = top * Math.cos(ph); ball.w.y *= 0.5; ball.w.z = -top * Math.sin(ph);
  return { why, used: Math.min(1, need) };
}
