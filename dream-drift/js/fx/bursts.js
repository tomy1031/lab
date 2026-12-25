// fx/bursts.js — the one-shot effects, by name (docs/DESIGN.md section 6). Each has a snap (a flash, the brightest two
// frames), a body (shapes flying) and a fade (smoke, a mark, a twinkle).
//   BURST[kind](fx, x, y, z, o)   o: { kart, vx, vz, gy, nx, ny, nz, scale, pal, dir }   filled in by RaceFX.burst
import { REFX, REFZ, GY, NX, NZ, LIFE, S1, ALPHA, FIN } from '../engine/particles.js';
import { S, PAL, DRIFT, flameOf, hueAt } from './palette.js';

const R = Math.random, TAU = Math.PI * 2;

// ---- small helpers: everything that belongs to a burst moves on with whoever it happened to (o.vx, o.vz)
function put(P, s, x, y, z, vx, vy, vz, o, scale = 1, edge = s.edge, core = s.core, keep = 1) {
  const i = P.spawn(s, x, y, z, o.vx * keep + vx, vy, o.vz * keep + vz, scale, edge, core);
  if (i >= 0) { const D = P.D; D[i + GY] = o.gy - ((x - o.x) * o.nx + (z - o.z) * o.nz) / Math.max(0.3, o.ny); D[i + REFX] = o.vx; D[i + REFZ] = o.vz; }
  return i;
}
function flat(P, s, x, z, o, scale, edge, core, keep = 1, lift = 0.07) {
  const i = put(P, s, x, o.gy + lift, z, 0, 0, 0, o, scale, edge, core, keep);
  if (i >= 0) { P.D[i + NX] = o.nx / o.ny; P.D[i + NZ] = o.nz / o.ny; }
  return i;
}
// a ball of n things flying apart; up 0…1 lifts the ball towards a fountain
function spray(P, s, n, x, y, z, speed, o, { up = 0.3, scale = 1, pal = null, keep = 1, spread = 0.1 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, u = R() * 2 - 1, q = Math.sqrt(1 - u * u), v = speed * (0.45 + 0.75 * R()), dx = Math.cos(a) * q, dy = u * (1 - up) + up * (0.4 + 0.8 * R()), dz = Math.sin(a) * q;
    const c = pal === 'rainbow' ? hueAt(R()) : pal || s;
    put(P, s, x + dx * spread, y + dy * spread, z + dz * spread, dx * v, dy * v, dz * v, o, scale, c.edge, c.core, keep);
  }
}
function flash(fx, x, y, z, o, size, C, keep = 1) {
  const A = fx.parts.add;
  put(A, S.glow, x, y, z, 0, 0, 0, o, size * 2.0, C.glow, C.edge, keep); put(A, S.fur, x, y, z, 0, 0, 0, o, size * 1.4, C.edge, C.core, keep); put(A, S.flash, x, y, z, 0, 0, 0, o, size, C.edge, C.core, keep);
}
// puffs rolling outwards along the ground, lit by the course's sun
function dustRing(fx, n, x, z, o, speed, scale, col, keep = 0.75, glow = null, y = 0.22) {
  for (let i = 0; i < n; i++) { const a = (i + R() * 0.7) / n * TAU, v = speed * (0.7 + 0.5 * R()), L = fx.smokeTint(col, glow || PAL.white.glow, glow ? 0.35 : 0); put(fx.parts.soft, S.puff, x + Math.cos(a) * 0.35 * scale, o.gy + y, z + Math.sin(a) * 0.35 * scale, Math.cos(a) * v, 0.5 + 0.7 * R(), Math.sin(a) * v, o, scale * (0.7 + 0.5 * R()), L.shade, L.lit, keep); }
}
const smoke = (fx, n, x, y, z, o, speed, scale, col, keep = 0.6, glow = null) => {
  for (let i = 0; i < n; i++) { const a = R() * TAU, v = speed * R(), L = fx.smokeTint(col, glow || PAL.white.glow, glow ? 0.4 : 0); put(fx.parts.soft, S.puff, x + Math.cos(a) * 0.3 * scale, y + (R() - 0.3) * 0.5 * scale, z + Math.sin(a) * 0.3 * scale, Math.cos(a) * v, 0.4 + 1.2 * R(), Math.sin(a) * v, o, scale * (0.8 + 0.5 * R()), L.shade, L.lit, keep); }
};
const WHITE = [0.92, 0.92, 0.95], GREY = [0.35, 0.34, 0.36], CREAM = [1.0, 0.93, 0.78], CARAMEL = [0.42, 0.14, 0.03], CUSTARD = [1.0, 0.68, 0.18];

// ---- drift: a step up. A ring of light runs out along the road from each rear wheel
function step(level) {
  return (fx, x, y, z, o) => {
    const A = fx.parts.add, C = DRIFT[level], kf = o.kart && fx.of(o.kart);
    for (let i = 0; i < 2; i++) {
      const p = kf ? kf.wheel[i] : null, px = p ? p.x : x, pz = p ? p.z : z, py = p ? p.y : y;
      flat(A, S.wave, px, pz, o, (0.7 + 0.1 * level) * o.scale, C.edge, C.edge); flat(A, S.pool, px, pz, o, 3.0, C.glow, C.edge);
      put(A, S.flash, px, py + 0.25, pz, 0, 0, 0, o, 1.1 + 0.2 * level, C.edge, C.core);
      for (let j = 0; j < 7 + 2 * level; j++) { const a = R() * TAU, v = 3 + 4 * R(), q = level === 3 ? hueAt(R()) : C; put(A, S.sparkBig, px, py + 0.2, pz, Math.cos(a) * v, 1 + 4 * R(), Math.sin(a) * v, o, 1, q.edge, q.core); }
      for (let j = 0; j < level; j++) { const q = level === 3 ? hueAt(R()) : C; put(A, S.starFloat, px, py + 0.3, pz, (R() - 0.5) * 5, 2 + 2.5 * R(), (R() - 0.5) * 5, o, 1.15, q.edge, q.core); }
    }
  };
}
// ---- drift: let go. The charge goes out of the pipes
function release(level) {
  return (fx, x, y, z, o) => {
    const A = fx.parts.add, C = DRIFT[level], kf = o.kart && fx.of(o.kart);
    const n = kf ? kf.pipe.length : 1, b = kf ? kf.back : o.dir || { x: 0, y: 0, z: -1 };
    for (let i = 0; i < n; i++) {
      const p = kf ? kf.pipe[i] : { x, y, z };
      flash(fx, p.x + b.x * 0.2, p.y, p.z + b.z * 0.2, o, 0.55 + 0.13 * level, C);
      for (let j = 0; j < 8 + 5 * level; j++) {
        const v = 5 + 9 * R(), sx = (R() - 0.5) * 6, sy = (R() - 0.2) * 4.5, sz = (R() - 0.5) * 6, q = level === 3 ? hueAt(R()) : C;
        put(A, R() < 0.5 ? S.sparkBig : S.spark, p.x, p.y, p.z, b.x * v + sx, sy, b.z * v + sz, o, 1.1, q.edge, q.core);
      }
      for (let j = 0; j < 4 + 2 * level; j++) { const v = 3 + 6 * R(), q = level === 3 ? hueAt(0.72 + 0.26 * R()) : C; put(A, S.fire, p.x + b.x * 0.3, p.y, p.z + b.z * 0.3, b.x * v + (R() - 0.5) * 3, 0.6 + 1.8 * R(), b.z * v + (R() - 0.5) * 3, o, 1.3 + 0.2 * level, q.edge, q.core); }
      for (let j = 0; j < level; j++) { const q = level === 3 ? hueAt(R()) : C; put(A, S.star, p.x, p.y, p.z, b.x * 3 + (R() - 0.5) * 6, 2.5 + 3 * R(), b.z * 3 + (R() - 0.5) * 6, o, 0.9, q.edge, q.core); }
      smoke(fx, 1, p.x + b.x * 0.4, p.y - 0.2, p.z + b.z * 0.4, o, 2, 0.8, WHITE, 0.55, C.glow);
    }
    flat(A, S.pool, o.x, o.z, o, 4.6, C.glow, C.edge);
  };
}

export const BURST = {
  // ---- driving
  hop(fx, x, y, z, o) { const g = fx.groundOf(o.kart); dustRing(fx, 5, x, z, o, 1.8, 0.62 * o.scale, g.col, 0.7); },
  land(fx, x, y, z, o) {
    const g = fx.groundOf(o.kart), s = o.scale, A = fx.parts.add, M = fx.parts.soft;
    dustRing(fx, Math.round(7 + 5 * s), x, z, o, 3.6 * s, 0.85 * s, g.col, 0.72);
    if (s > 0.85) { flat(A, S.wave, x, z, o, 1.5 * s, PAL.white.glow, PAL.white.edge, 0.9); }
    if (g.water) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, L = fx.smokeTint(g.tint || g.col, PAL.white.glow, 0); put(M, S.splash, x + Math.cos(a), o.gy + 0.5, z + Math.sin(a), Math.cos(a) * 3, 2.4, Math.sin(a) * 3, o, 1.1 * s, L.shade, L.lit, 0.8); }
if (g.bits) for (let i = 0; i < 8 * s; i++) {
      const b = g.bits[(R() * g.bits.length) | 0], c = b.cols[(R() * b.cols.length) | 0], a = R() * TAU, v = 2 + 3 * R();
      if (g.glow) { const q = hueAt(R()); put(A, S[b.kind], x, o.gy + 0.2, z, Math.cos(a) * v, 1 + 2 * R(), Math.sin(a) * v, o, 1, q.edge, q.core, 0.85); }
      else { const L = fx.lit(c); put(M, S[b.kind], x, o.gy + 0.2, z, Math.cos(a) * v, 2 + 3 * R(), Math.sin(a) * v, o, 1, L.shade, L.lit, 0.85); }
    }
  },
  step(fx, x, y, z, o) { const g = fx.groundOf(o.kart); dustRing(fx, 7, x, z, o, 3.4, 0.95, g.col, 0.72); }, // a giant's footfall
  drift1: step(1), drift2: step(2), drift3: step(3),
  mini1: release(1), mini2: release(2), mini3: release(3),
  boost(fx, x, y, z, o) {
    const kf = o.kart && fx.of(o.kart), C = o.pal || flameOf(kf ? kf.kind : 'item')[0], D = flameOf(kf ? kf.kind : 'item')[1], A = fx.parts.add, b = kf ? kf.back : { x: 0, z: -1 };
    for (let i = 0; i < (kf ? kf.pipe.length : 1); i++) {
      const p = kf ? kf.pipe[i] : { x, y, z };
      flash(fx, p.x + b.x * 0.2, p.y, p.z + b.z * 0.2, o, 0.75, C); put(A, S.fur, p.x, p.y, p.z, 0, 0, 0, o, 1.3, D.edge, D.core);
      for (let j = 0; j < 9; j++) { const v = 4 + 9 * R(); put(A, S.sparkBig, p.x, p.y, p.z, b.x * v + (R() - 0.5) * 6, 3 * R(), b.z * v + (R() - 0.5) * 6, o, 1, C.edge, C.core); }
      for (let j = 0; j < 6; j++) { const v = 3 + 6 * R(); put(A, S.fire, p.x + b.x * 0.3, p.y, p.z + b.z * 0.3, b.x * v + (R() - 0.5) * 3, 0.4 + 1.2 * R(), b.z * v + (R() - 0.5) * 3, o, 1.6, C.edge, C.core); }
      smoke(fx, 1, p.x + b.x * 0.5, p.y - 0.3, p.z + b.z * 0.5, o, 2, 0.95, WHITE, 0.5, C.glow);
    }
    flat(A, S.pool, o.x, o.z, o, 4.6, C.glow, C.edge);
  },
  trick(fx, x, y, z, o) {
    const A = fx.parts.add; flash(fx, x, y + 1.0, z, o, 1.6, PAL.mint); put(A, S.ring, x, y + 0.9, z, 0, 0, 0, o, 1.0, PAL.mint.edge, PAL.mint.core);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = hueAt(i / 10); put(A, S.star, x, y + 1, z, Math.cos(a) * 5, 2.5 + 2.5 * Math.sin(a * 2) ** 2, Math.sin(a) * 5, o, 1.1, q.edge, q.core); }
    spray(A, S.twinkle, 8, x, y + 1, z, 4, o, { pal: 'rainbow' });
  },
  wall(fx, x, y, z, o) {
    const A = fx.parts.add, C = PAL.amber; flash(fx, x, y + 0.1, z, o, 1.25, C, 0.8);
    spray(A, S.sparkBig, 16, x, y, z, 7, o, { up: 0.45, pal: C, keep: 0.8 }); spray(A, S.ember, 8, x, y, z, 5, o, { up: 0.6, pal: C, keep: 0.8 });
    spray(A, S.star, 3, x, y + 0.3, z, 4.5, o, { up: 0.7, pal: PAL.gold, scale: 1.1 }); smoke(fx, 4, x, y - 0.1, z, o, 1.6, 0.75, WHITE, 0.55);
  },
  bump(fx, x, y, z, o) {
    const A = fx.parts.add, s = o.scale, C = o.pal || PAL.gold; put(A, S.flash, x, y, z, 0, 0, 0, o, 1.15 * s + 0.2, C.edge, C.core); put(A, S.ring, x, y, z, 0, 0, 0, o, 0.55 * s, C.edge, C.core);
    spray(A, S.spark, 9, x, y, z, 6 * s + 1, o, { up: 0.4, pal: C }); spray(A, S.star, 3, x, y + 0.2, z, 3.6, o, { up: 0.75, pal: C, scale: 0.95 }); smoke(fx, 2, x, y - 0.2, z, o, 1.2, 0.55, WHITE, 0.7);
  },
  hit(fx, x, y, z, o) {
    const A = fx.parts.add; flash(fx, x, y, z, o, 2.3, PAL.gold); put(A, S.ring, x, y, z, 0, 0, 0, o, 1.0, PAL.coral.edge, PAL.gold.core); flat(A, S.shock, x, z, o, 1.0, PAL.gold.edge, PAL.gold.core);
    spray(A, S.star, 9, x, y, z, 7, o, { up: 0.6, pal: PAL.gold, scale: 1.35 }); spray(A, S.moon, 2, x, y, z, 5, o, { up: 0.8, pal: PAL.violet, scale: 1.4 });
    spray(A, S.sparkBig, 14, x, y, z, 9, o, { up: 0.35, pal: PAL.gold }); smoke(fx, 7, x, y - 0.3, z, o, 3, 1.05, WHITE, 0.6);
  },
  respawn(fx, x, y, z, o) {
    const A = fx.parts.add, C = PAL.sky;
    for (let i = 0; i < 3; i++) { const j = put(A, S.beam, x + (i - 1) * 0.5, o.gy, z, 0, 0, 0, o, [1.6, 3.2, 1.6][i], C.edge, C.core); if (j >= 0) { A.D[j + LIFE] = 1.0 + 0.2 * i; } }
    flat(A, S.wave, x, z, o, 1.6, C.edge, C.core); flat(A, S.pool, x, z, o, 5, C.glow, C.edge);
    for (let i = 0; i < 18; i++) { const a = R() * TAU, r = 0.5 + 1.1 * R(); put(A, S.twinkle, x + Math.cos(a) * r, o.gy + 2.5 * R(), z + Math.sin(a) * r, 0, 1.5 + 3 * R(), 0, o, 1, C.edge, C.core); }
    spray(A, S.starFloat, 6, x, o.gy + 1, z, 2.5, o, { up: 0.8, pal: PAL.gold });
  },

  // ---- things you collect
  box(fx, x, y, z, o) {
    const A = fx.parts.add; flash(fx, x, y, z, o, 1.7, PAL.white, 0.75); put(A, S.ring, x, y, z, 0, 0, 0, o, 0.7, PAL.violet.edge, PAL.white.core, 0.75);
    spray(A, S.shard, 22, x, y, z, 7, o, { up: 0.35, pal: 'rainbow', keep: 0.88, spread: 0.6, scale: 1.7 }); spray(A, S.starFloat, 7, x, y, z, 4.5, o, { up: 0.3, pal: 'rainbow', keep: 0.92, scale: 1.7 }); spray(A, S.twinkle, 9, x, y, z, 4, o, { pal: 'rainbow', keep: 0.8 });
  },
  shard(fx, x, y, z, o) {
    const A = fx.parts.add, C = PAL.gold; put(A, S.flash, x, y, z, 0, 0, 0, o, 0.95, C.edge, C.core, 0.9); put(A, S.ring, x, y, z, 0, 0.6, 0, o, 0.34, C.edge, C.core, 0.95); put(A, S.glow, x, y, z, 0, 0, 0, o, 1.6, C.glow, C.edge, 0.9);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + R(); put(A, S.starFloat, x, y, z, Math.cos(a) * 2.4, 1.2 + 1.6 * R(), Math.sin(a) * 2.4, o, 0.8, C.edge, C.core, 0.98); } spray(A, S.twinkle, 3, x, y, z, 2, o, { pal: C, keep: 0.98 });
  },
  confetti(fx, x, y, z, o) {
    const A = fx.parts.add, M = fx.parts.soft;
    for (let i = 0; i < 46; i++) { const a = R() * TAU, v = 1.5 + 5.5 * R(), q = fx.lit(CONF[i % CONF.length]); put(i % 6 ? M : A, i % 6 ? S.confetti : S.starFloat, x, y, z, Math.cos(a) * v, 3 + 6 * R(), Math.sin(a) * v, o, 1.6, q.shade, q.lit, 0.9); }
    spray(A, S.twinkle, 8, x, y + 0.6, z, 5, o, { pal: 'rainbow', keep: 0.9 }); put(A, S.flash, x, y, z, 0, 0, 0, o, 1.6, PAL.gold.edge, PAL.gold.core, 0.9);
  },

  // ---- items
  shieldpop(fx, x, y, z, o) {
    const A = fx.parts.add; put(A, S.glow, x, y, z, 0, 0, 0, o, 5, PAL.cyan.glow, PAL.cyan.edge); put(A, S.ring, x, y, z, 0, 0, 0, o, 1.7, PAL.cyan.edge, PAL.cyan.core); put(A, S.ring, x, y, z, 0, 0, 0, o, 1.2, PAL.violet.edge, PAL.white.core);
    for (let i = 0; i < 26; i++) { const a = R() * TAU, u = R() * 1.7 - 0.7, q = Math.sqrt(Math.max(0, 1 - u * u)), C = R() < 0.6 ? PAL.cyan : PAL.violet, v = 2.5 + 4 * R(); put(A, S.hex, x + Math.cos(a) * q * 1.6, y + u * 1.3, z + Math.sin(a) * q * 1.6, Math.cos(a) * q * v, u * v + 1.5, Math.sin(a) * q * v, o, 1, C.edge, C.core); }
    spray(A, S.twinkle, 8, x, y, z, 5, o, { pal: PAL.cyan }); fx.dome(x, y - 0.4, z, 1.7, 2.9, 0.26, PAL.cyan, o);
  },
  pudding(fx, x, y, z, o) { // a wobbling thud: custard and caramel fly, a splat stays
    const M = fx.parts.soft, A = fx.parts.add; let L;
    put(A, S.flash, x, y + 0.5, z, 0, 0, 0, o, 1.5, PAL.gold.edge, PAL.gold.core, 0.6);
    for (let i = 0; i < 26; i++) { const a = R() * TAU, v = 1.5 + 5 * R(), c = i % 3 === 0 ? CARAMEL : i % 7 === 0 ? CREAM : CUSTARD; L = fx.gloss(c); put(M, S.blob, x + Math.cos(a) * 0.3, y + 0.4, z + Math.sin(a) * 0.3, Math.cos(a) * v, 2.5 + 5 * R(), Math.sin(a) * v, o, 1.15, L.shade, L.lit, 0.55); }
    L = fx.gloss(CUSTARD); fx.splat(x, z, o, 3.4, 6, L.shade, L.lit); L = fx.gloss(CARAMEL); fx.splat(x + 0.2, z + 0.1, o, 1.9, 6, L.shade, L.lit);
    spray(A, S.starFloat, 4, x, y + 0.6, z, 4, o, { up: 0.7, pal: PAL.gold, keep: 0.6 });
  },
  bubble(fx, x, y, z, o) {
    const A = fx.parts.add, M = fx.parts.soft, C = PAL.cyan; flash(fx, x, y, z, o, 2.2, C, 0.6); put(A, S.ring, x, y, z, 0, 0, 0, o, 1.4, C.edge, C.core, 0.6); flat(A, S.wave, x, z, o, 1.5, C.edge, C.core, 0.5);
    spray(A, S.bubble, 18, x, y, z, 6, o, { up: 0.3, pal: C, keep: 0.6, scale: 1.9 });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, L = fx.smokeTint(WHITE, C.glow, 0.25); put(M, S.splash, x + Math.cos(a) * 0.5, y + 0.1, z + Math.sin(a) * 0.5, Math.cos(a) * 3, 1.5 + 2 * R(), Math.sin(a) * 3, o, 1.25, L.shade, L.lit, 0.6); }
    for (let i = 0; i < 16; i++) { const a = R() * TAU, v = 3 + 4 * R(), L = fx.smokeTint(WHITE, C.glow, 0.3); put(M, S.drop, x, y, z, Math.cos(a) * v, 2 + 4 * R(), Math.sin(a) * v, o, 1.5, L.shade, L.lit, 0.6); }
  },
  homing(fx, x, y, z, o) {
    const A = fx.parts.add, C = o.pal || PAL.lime, k = o.scale; flash(fx, x, y, z, o, 2.7 * k, C, 0.7); flat(A, S.shock, x, z, o, 1.3 * k, C.edge, C.core, 0.6); put(A, S.ring, x, y, z, 0, 0, 0, o, 1.5 * k, C.edge, C.core, 0.7); fx.dome(x, y - 0.5, z, 0.6, 2.8 * k, 0.3, C, o); spray(A, S.star, 6, x, y, z, 6, o, { up: 0.6, pal: C, keep: 0.75, scale: 1.4 });
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU * 2, u = (i / 22) * 2 - 1, q = Math.sqrt(1 - u * u), v = (4 + 3 * R()) * k; put(A, i % 2 ? S.twinkle : S.comet, x, y, z, Math.cos(a) * q * v * 1.5, u * v * 1.5 + 1.5, Math.sin(a) * q * v * 1.5, o, i % 2 ? 1.5 : 0.7, C.edge, C.core, 0.75); }
    spray(A, S.ember, 14, x, y, z, 4, o, { up: 0.6, pal: C, keep: 0.75, scale: 1.4 }); smoke(fx, 4, x, y, z, o, 2, 0.85, WHITE, 0.55, C.glow);
  },
  firework(fx, x, y, z, o) { // a real one: a chrysanthemum in two colours, toy stars, a coloured cloud, crackle to end it
    const A = fx.parts.add, big = o.scale, B = [PAL.magenta, PAL.cyan, PAL.gold, PAL.lime, PAL.violet, PAL.coral], ci = (R() * 6) | 0, C = B[ci], D = B[(ci + 1 + ((R() * 4) | 0)) % 6], n = fx.density > 0.7 ? 64 : 36, y0 = y + 0.6;
    flash(fx, x, y0, z, o, 4.4 * big, PAL.white); fx.dome(x, o.gy, z, 0.8, 6.0 * big, 0.42, D, o); flat(A, S.shock, x, z, o, 2.4 * big, C.edge, C.core); flat(A, S.pool, x, z, o, 14 * big, C.glow, C.glow);
    for (let i = 0; i < n; i++) { // evenly spread directions: a clean ball of streaks, the inner shell in the second colour
      const u = 1 - (i + 0.5) / n * 1.7, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - u * u)), inner = i % 3 === 0, v = (inner ? 9 : 16) * big * (0.92 + 0.16 * R()), c = inner ? D : C;
      put(A, S.comet, x, y0, z, Math.cos(a) * q * v, u * v + 2, Math.sin(a) * q * v, o, (inner ? 1.05 : 0.9) * (0.6 + 0.4 * big), c.edge, c.core);
    }
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, c = hueAt(i / 14), v = (6 + 3 * R()) * big; put(A, S.star, x, y0, z, Math.cos(a) * v, 5 + 3 * R(), Math.sin(a) * v, o, 2.1, c.edge, c.core); }
    for (let i = 0; i < 26; i++) { const a = R() * TAU, u = R(), r = (2 + 3.8 * R()) * big, j = put(A, S.twinkle, x + Math.cos(a) * r, y0 + u * r, z + Math.sin(a) * r, 0, -1, 0, o, 1.8, PAL.gold.edge, PAL.gold.core); if (j >= 0) { A.D[j + LIFE] = 0.45 + 0.65 * R(); A.D[j + FIN] = 0.6; } }
    const tint = (c) => [0.55 + c.glow[0] * 0.5, 0.55 + c.glow[1] * 0.5, 0.55 + c.glow[2] * 0.5];
    smoke(fx, 7, x, y0, z, o, 4.5, 2.0 * big, tint(C), 1, C.glow); smoke(fx, 6, x, y0 + 0.5, z, o, 6, 1.6 * big, tint(D), 1, D.glow); dustRing(fx, 9, x, z, o, 5.5, 1.4, WHITE, 1, C.glow); fx.scorch(x, z, o, 5.5 * big, 7, C);
  },
  cream(fx, x, y, z, o) {
    const M = fx.parts.soft, A = fx.parts.add; put(A, S.flash, x, y + 0.4, z, 0, 0, 0, o, 1.6, PAL.white.edge, PAL.white.core, 0.9);
    for (let i = 0; i < 26; i++) { const a = R() * TAU, v = 1.5 + 4 * R(), L = fx.gloss(i % 6 ? CREAM : [1, 0.35, 0.5]); put(M, S.blob, x, y + 0.4, z, Math.cos(a) * v, 2 + 4.5 * R(), Math.sin(a) * v, o, i % 6 ? 1.35 : 0.7, L.shade, L.lit, 0.85); }
    const L = fx.gloss(CREAM); fx.splat(x, z, o, 2.8, 5, L.shade, L.lit); smoke(fx, 4, x, y + 0.3, z, o, 1.8, 0.8, CREAM, 0.8);
  },
  bell(fx, x, y, z, o) { // the sound made visible: three golden waves, notes
    const A = fx.parts.add; for (let i = 0; i < 3; i++) { const j = put(A, S.ring, x, y, z, 0, 0, 0, o, 1.1 + 0.9 * i, PAL.gold.edge, PAL.gold.core); if (j >= 0) { A.D[j + LIFE] = 0.5 + 0.18 * i; A.D[j + S1] = 5 + 3.4 * i; A.D[j + ALPHA] = 0.45; } const q = flat(A, S.wave, x, z, o, 1.6 + i, PAL.gold.edge, PAL.gold.core); if (q >= 0) { A.D[q + LIFE] = 0.55 + 0.2 * i; A.D[q + S1] = 7 + 5 * i; A.D[q + ALPHA] = 0.6; } }
    flash(fx, x, y, z, o, 1.8, PAL.gold); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = hueAt(i / 9); put(A, i % 2 ? S.note : S.notes, x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, Math.cos(a) * 3, 1 + 2 * R(), Math.sin(a) * 3, o, 1.3, q.edge, q.core); } spray(A, S.twinkle, 8, x, y, z, 5, o, { pal: PAL.gold });
  },
  tiny(fx, x, y, z, o) { // poof: inward swirl, a small cloud
    const A = fx.parts.add, C = PAL.violet; put(A, S.flash, x, y + 0.7, z, 0, 0, 0, o, 2.2, C.edge, C.core); smoke(fx, 9, x, y + 0.6, z, o, 2.4, 1.0, WHITE, 0.92, C.glow);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = hueAt(0.65 + 0.2 * R()); put(A, S.starFloat, x + Math.cos(a) * 1.6, y + 0.9, z + Math.sin(a) * 1.6, -Math.cos(a) * 3.2 - Math.sin(a) * 2.5, -0.6 + 1.2 * R(), -Math.sin(a) * 3.2 + Math.cos(a) * 2.5, o, 1.1, q.edge, q.core); }
    for (let i = 0; i < 2; i++) { const j = put(A, S.ring, x, y + 0.7, z, 0, 0, 0, o, 3.2 - i, C.edge, C.core); if (j >= 0) A.D[j + S1] = 0.3; }
  },
  grow(fx, x, y, z, o) {
    const A = fx.parts.add, C = PAL.gold; flash(fx, x, y + 1, z, o, 2.8, C); smoke(fx, 10, x, y + 0.6, z, o, 4.2, 1.25, WHITE, 0.9, C.glow); fx.dome(x, o.gy, z, 0.9, 3.6, 0.35, C, o);
    for (let i = 0; i < 2; i++) flat(A, S.shock, x, z, o, 1.0 + 0.5 * i, C.edge, C.core); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, q = hueAt(i / 14); put(A, S.star, x + Math.cos(a), y + 0.4, z + Math.sin(a), Math.cos(a) * 3.5, 4.5 + 3 * R(), Math.sin(a) * 3.5, o, 1.2, q.edge, q.core); }
  },
  ghost(fx, x, y, z, o) {
    const A = fx.parts.add, C = PAL.violet; put(A, S.glow, x, y + 0.8, z, 0, 0, 0, o, 4.5, C.glow, C.edge); smoke(fx, 8, x, y + 0.6, z, o, 2.2, 1.1, [0.75, 0.78, 1.0], 0.9, C.glow);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; put(A, S.moon, x + Math.cos(a) * 0.8, y + 0.6, z + Math.sin(a) * 0.8, -Math.sin(a) * 2.6, 1.4 + 2 * R(), Math.cos(a) * 2.6, o, 1, C.edge, C.core); } spray(A, S.twinkle, 8, x, y + 0.8, z, 3, o, { pal: PAL.sky });
  },
  comet(fx, x, y, z, o) { // star power on
    const A = fx.parts.add; flash(fx, x, y + 1, z, o, 3.4, PAL.white); fx.dome(x, y + 0.6, z, 0.9, 3.4, 0.32, PAL.magenta, o);
    for (let i = 0; i < 3; i++) { const q = hueAt(i / 3), j = flat(A, S.wave, x, z, o, 1.2, q.edge, q.core); if (j >= 0) { A.D[j + S1] = 5 + 2.2 * i; A.D[j + LIFE] = 0.34 + 0.1 * i; } }
    spray(A, S.star, 16, x, y + 1, z, 8, o, { up: 0.45, pal: 'rainbow', scale: 1.4 }); spray(A, S.sparkBig, 18, x, y + 1, z, 10, o, { up: 0.3, pal: 'rainbow', scale: 1.2 }); spray(A, S.twinkle, 12, x, y + 1, z, 5, o, { pal: 'rainbow', scale: 1.3 });
  },
  meteor(fx, x, y, z, o) { // it lands: light, a wall of dust, burning stones, a crater mark that glows out
    const A = fx.parts.add, M = fx.parts.soft, s = o.scale, C = PAL.coral, g = o.kart ? fx.groundOf(o.kart) : fx.near(x, z);
    flash(fx, x, o.gy + 1.2, z, o, 6.2 * s, PAL.gold); fx.dome(x, o.gy, z, 1, 7.4 * s, 0.46, C, o); for (let i = 0; i < 2; i++) { const j = flat(A, S.shock, x, z, o, 3.0 * s, C.edge, C.core); if (j >= 0) { A.D[j + S1] = (12 + 6 * i) * s; A.D[j + LIFE] = 0.45 + 0.2 * i; } }
    flat(A, S.pool, x, z, o, 20 * s, C.glow, PAL.gold.glow); dustRing(fx, 16, x, z, o, 9 * s, 2.0 * s, g.col, 1, C.glow, 0.5); smoke(fx, 12, x, o.gy + 1, z, o, 4, 2.2 * s, GREY, 1, C.glow);
    for (let i = 0; i < 16; i++) { const a = R() * TAU, v = 3 + 6 * R(); put(A, S.fire, x, o.gy + 0.6, z, Math.cos(a) * v, 3 + 6 * R(), Math.sin(a) * v, o, 2.4 * s, C.edge, PAL.gold.core); }
    for (let i = 0; i < 18; i++) { const a = R() * TAU, v = 4 + 8 * R(), L = fx.lit(ROCK); put(M, S.chip, x, o.gy + 0.4, z, Math.cos(a) * v, 5 + 8 * R(), Math.sin(a) * v, o, 2.2, L.shade, L.lit); }
    spray(A, S.star, 14, x, o.gy + 1, z, 11, o, { up: 0.6, pal: PAL.gold, scale: 1.7 }); spray(A, S.sparkBig, 30, x, o.gy + 0.8, z, 15, o, { up: 0.45, pal: C, scale: 1.7 }); fx.scorch(x, z, o, 9 * s, 9, C);
  },
  meteorup(fx, x, y, z, o) { // the falling star sets out: a gold flash over the kart, a ring on the road under it, stars left behind
    const A = fx.parts.add, C = PAL.gold; flash(fx, x, y, z, o, 3.2, C, 0.7); fx.dome(x, y - 1, z, 0.8, 3.6, 0.32, PAL.coral, o); flat(A, S.shock, x, z, o, 1.5, C.edge, C.core); flat(A, S.pool, x, z, o, 9, PAL.coral.glow, C.glow);
    spray(A, S.star, 12, x, y, z, 7, o, { up: 0.2, pal: C, scale: 1.5 }); spray(A, S.sparkBig, 18, x, y, z, 9, o, { up: -0.1, pal: PAL.coral, scale: 1.4 }); smoke(fx, 7, x, y - 0.6, z, o, 3, 1.3, WHITE, 0.85, PAL.coral.glow);
  },
  express(fx, x, y, z, o) { // the star train pulls out: steam, a fan of stars
    const A = fx.parts.add; flash(fx, x, y + 1, z, o, 3, PAL.gold); smoke(fx, 14, x, y + 0.6, z, o, 5, 1.5, WHITE, 0.6, PAL.gold.glow); spray(A, S.star, 16, x, y + 1, z, 8, o, { up: 0.5, pal: 'rainbow', scale: 1.35 }); spray(A, S.twinkle, 12, x, y + 1, z, 6, o, { pal: PAL.gold, scale: 1.3 });
    for (let i = 0; i < 2; i++) { const j = flat(A, S.wave, x, z, o, 1.4, PAL.gold.edge, PAL.gold.core); if (j >= 0) { A.D[j + S1] = 6 + 3 * i; A.D[j + LIFE] = 0.4 + 0.15 * i; } }
  },
  splash(fx, x, y, z, o) {
    const M = fx.parts.soft, s = o.scale; let L = fx.smokeTint(WHITE, PAL.white.glow, 0); const j = put(M, S.splash, x, y + 0.7 * s, z, 0, 1.5, 0, o, 1.9 * s, L.shade, L.lit, 0.8); if (j >= 0) M.D[j + LIFE] = 0.65;
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R(), v = 2 + 2 * R(); L = fx.smokeTint(WHITE, PAL.white.glow, 0); put(M, S.splash, x + Math.cos(a) * 0.4, y + 0.35, z + Math.sin(a) * 0.4, Math.cos(a) * v, 2.4 + 2.2 * R(), Math.sin(a) * v, o, 0.95 * s, L.shade, L.lit, 0.8); }
    for (let i = 0; i < 20; i++) { const a = R() * TAU, v = 1.5 + 4 * R(); L = fx.smokeTint(WHITE, PAL.white.glow, 0); put(M, S.drop, x, y + 0.2, z, Math.cos(a) * v, 3.5 + 4.5 * R(), Math.sin(a) * v, o, 1.2 * s, L.shade, L.lit, 0.8); }
    flat(fx.parts.add, S.wave, x, z, o, 1.1 * s, PAL.sky.glow, PAL.white.glow, 0.6);
  },
  steal(fx, x, y, z, o) { const A = fx.parts.add; put(A, S.flash, x, y + 0.6, z, 0, 0, 0, o, 1.4, PAL.violet.edge, PAL.violet.core); spray(A, S.starFloat, 8, x, y + 0.6, z, 3.5, o, { up: 0.6, pal: PAL.violet }); smoke(fx, 3, x, y + 0.5, z, o, 1.5, 0.7, [0.75, 0.78, 1], 0.9, PAL.violet.glow); },
  puff(fx, x, y, z, o) { smoke(fx, 5, x, y, z, o, 1.6, 0.7 * o.scale, WHITE, 0.8); },
};
BURST.triplebubble = BURST.bubble; BURST.triple = BURST.boost; BURST.bomb = BURST.explode = BURST.firework; BURST.giant = BURST.grow; BURST.squash = BURST.land; BURST.chargejump = BURST.land; BURST.slip = BURST.slipboost = BURST.boost; BURST.shield = (fx, x, y, z, o) => { const A = fx.parts.add; put(A, S.ring, x, y + 0.6, z, 0, 0, 0, o, 1.4, PAL.cyan.edge, PAL.cyan.core); spray(A, S.hex, 9, x, y + 0.6, z, 3, o, { pal: PAL.cyan, up: 0.5, spread: 1 }); flat(A, S.wave, x, z, o, 1.4, PAL.cyan.edge, PAL.cyan.core); };

const c3 = (r, g, b) => ({ edge: [r * 0.5, g * 0.5, b * 0.5], core: [r, g, b] });
const CONF = [c3(1.1, 0.08, 0.3), c3(0.05, 0.55, 1.2), c3(1.2, 0.75, 0.04), c3(0.1, 0.85, 0.35), c3(0.65, 0.15, 1.2), c3(1.1, 1.1, 1.1)], ROCK = c3(0.32, 0.22, 0.16);
