// race/items/shots.js — everything that has been thrown, sent out or put down, one small object per kind:
//   start(sys, s, k)   fill in the shot s when kart k uses the item
//   step(sys, s, dt)   physics on the track frame; return true when it is over
//   draw(sys, s, dt, look)
// All of them live in sys.shots (puddings that have landed: sys.traps) and share: kind, pos (Vector3), prog, owner,
// target, age, life, gy (height of the road below), n (road normal).
import * as THREE from 'three';
import { clamp, damp, lerp, mod, smoothstep } from '../../engine/util.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
export const BUBBLE_R = 0.75, BOMB_R = 0.58, BLAST = 6, METEOR_R = 7;
const G = 30;

// ---- helpers
// where is the shot on the road: sets idx, prog, d, gy, n. Returns the track's answer
function onRoad(sys, s) {
  const L = sys.track.locate(s.pos, s.idx, sys.loc);
  s.idx = L.i; s.prog = L.prog; s.d = L.d; s.gy = L.y; s.n.set(L.ux, L.uy, L.uz);
  return L;
}
// fly, fall and bounce with radius r; restitution e. Rolling on the ground it follows the slope. Returns the speed of an impact
function fall(s, dt, r, e = 0.4) {
  const gy = s.gy + r;
  if (s.grounded) {
    if (gy > s.pos.y - 0.45) { s.pos.y = gy; return 0; }
    s.grounded = false; s.vy = 0;
  }
  s.vy -= G * dt; s.pos.y += s.vy * dt;
  if (s.pos.y > gy) return 0;
  const hit = -s.vy; s.pos.y = gy;
  if (hit > 3) { s.vy = hit * e; return hit; }
  s.vy = 0; s.grounded = true;
  return 0;
}
// the walls: bounce (true), or slip out through an opening in the wall and be gone ('out')
function walls(sys, s, L, r, keep = 1) {
  const lim = L.wall - r;
  if (Math.abs(L.d) <= lim) return false;
  if (sys.gapAt(s.prog)) return Math.abs(L.d) > L.wall + 2.5 ? 'out' : false;
  const sg = Math.sign(L.d), over = Math.abs(L.d) - lim;
  s.pos.x -= L.rx * sg * over; s.pos.z -= L.rz * sg * over;
  const vn = (s.vel.x * L.rx + s.vel.z * L.rz) * sg;
  if (vn <= 0) return false;
  s.vel.x -= (1 + keep) * vn * L.rx * sg; s.vel.z -= (1 + keep) * vn * L.rz * sg;
  s.wn.set(L.rx * -sg, 0, L.rz * -sg);
  return true;
}
// turn a ball of radius r as it rolls along v
function roll(q, vx, vz, dt, r) { const v = Math.hypot(vx, vz); if (v > 0.01) q.premultiply(_q.setFromAxisAngle(_a.set(vz / v, 0, -vx / v), v * dt / r)); }
// place · squash along n by a (and swell across it) · turn · scale
function squashed(out, pos, q, sc, n, a) {
  const b = 1 / Math.sqrt(Math.max(0.2, a)), k = a - b, e = out.elements;
  e[0] = b + k * n.x * n.x; e[4] = k * n.x * n.y; e[8] = k * n.x * n.z; e[12] = pos.x;
  e[1] = k * n.x * n.y; e[5] = b + k * n.y * n.y; e[9] = k * n.y * n.z; e[13] = pos.y;
  e[2] = k * n.x * n.z; e[6] = k * n.y * n.z; e[10] = b + k * n.z * n.z; e[14] = pos.z;
  e[3] = e[7] = e[11] = 0; e[15] = 1;
  return out.multiply(_m2.compose(_b.set(0, 0, 0), q, _s.setScalar(sc)));
}
// a one-dimensional spring towards 1 (squash and stretch): s[key], s[key + 'v']
function spring(s, key, dt, k = 260, c = 11) { s[key + 'v'] += ((1 - s[key]) * k - s[key + 'v'] * c) * dt; s[key] = clamp(s[key] + s[key + 'v'] * dt, 0.45, 1.6); }
const facing = (q, dir) => q.setFromRotationMatrix(_m.lookAt(dir, _b.set(0, 0, 0), UP)); // local +z along dir

// ---- the bubble: rolls straight on, bounces off walls, ripples when it does
const bubble = {
  start(sys, s, k, { back, from }) {
    const f = _c.set(Math.sin(k.heading), 0, Math.cos(k.heading)), sp = back ? -Math.max(24, 34 - k.speed * 0.4) : Math.max(k.speed + 18, 43);
    s.pos.copy(from || _a.set(k.pos.x + f.x * (back ? -2.8 : 2.8), k.pos.y + BUBBLE_R, k.pos.z + f.z * (back ? -2.8 : 2.8)));
    s.vel.set(f.x * sp, 0, f.z * sp); s.life = 7; s.vy = k.air ? k.vy * 0.5 : 0; s.w = 1; s.wv = 3; s.wn = new THREE.Vector3(0, 1, 0); s.bounces = 0;
    s.fx = sys.fx.attach('bubble', s.obj);
  },
  step(sys, s, dt) {
    s.pos.x += s.vel.x * dt; s.pos.z += s.vel.z * dt;
    const L = onRoad(sys, s), hitY = fall(s, dt, BUBBLE_R, 0.45);
    if (hitY > 3) { s.wn.copy(UP); s.wv = -Math.min(9, hitY); }
    const w = walls(sys, s, L, BUBBLE_R);
    if (w === 'out') return true;
    if (w) {
      s.bounces++; s.w = 0.72; s.wv = 0;
      sys.fx.burst('bump', s.pos, { dir: s.wn, color: '#8fe9ff', scale: 0.7 });
      sys.race.emit('bounce', { shot: s, pos: s.pos });
      if (s.bounces > 6) return true;
    }
    roll(s.q, s.vel.x, s.vel.z, dt, BUBBLE_R); spring(s, 'w', dt, 420, 9);
    return sys.blocked(s.pos);
  },
  draw(sys, s, dt, look) {
    const k = smoothstep(0, 0.12, s.age);
    squashed(_m, s.pos, s.q, k, s.wn, s.w); look.put('bubble_core', _m); look.put('film', _m);
    look.shade(s.pos.x, s.gy, s.pos.z, s.n, 0.7);
  },
  end(sys, s) { sys.fx.burst('bubble', s.pos, { scale: 1 }); },
};

// ---- the firefly: follows the road to the kart ahead in a lazy weave, climbs, and dives
const homing = {
  start(sys, s, k, { back }) {
    const st = sys.race.standings(), dir = back ? -1 : 1;
    let t = null;
    for (let i = k.place - 1 - dir; i >= 0 && i < st.length && !t; i -= dir) if (!st[i].finished && !(st[i].invuln > 1.2)) t = st[i];
    s.target = t; s.dir = dir; s.raceDist = k.raceDist + dir * 1.4; s.prog = mod(s.raceDist, sys.track.N); s.d = k.loc.d;
    s.life = t ? 13 : 3.2; s.h = 1.2; s.roll = 0; s.weave = Math.random() * 6;
    sys.track.pointAt(s.prog, s.d, s.pos); s.pos.y += 1.2; s.vel.copy(k.vel);
    s.fx = sys.fx.attach('homing', s.obj); s.trail = sys.fx.trail('homing');
  },
  step(sys, s, dt) {
    const tr = sys.track, tg = s.target, px = s.pos.x, py = s.pos.y, pz = s.pos.z;
    if (tg && (tg.finished || tg.ghost > 0 || tg.comet > 0 || tg.express > 0)) { s.target = null; s.life = Math.min(s.life, s.age + 1.6); }
    const gap = s.target ? (tg.raceDist - s.raceDist) * tr.step * s.dir : 1e9;
    s.dive = s.target && gap < (s.dive ? 22 : 13); // once it dives it stays with it
    if (s.dive) {
      // the dive: over the kart's tail, then down
      const aim = _a.copy(tg.pos); aim.y += 0.8 + clamp((gap - 4) * 0.28, 0, 2.2);
      aim.addScaledVector(tg.vel, 0.10);
      _b.subVectors(aim, s.pos); const l = _b.length() || 1, v = Math.max(s.dir > 0 ? tg.speed + 14 : 24, 26);
      s.pos.addScaledVector(_b, Math.min(1, v * dt / l));
      onRoad(sys, s); s.raceDist = tg.raceDist - s.dir * Math.hypot(tg.pos.x - s.pos.x, tg.pos.z - s.pos.z) / tr.step; s.d = tg.loc.d; s.h = s.pos.y - s.gy;
    } else {
      const v = s.target ? Math.max(41, tg.speed + 15) : 38, want = s.target ? tg.loc.d : s.d * 0.6;
      s.raceDist += s.dir * v * dt / tr.step; s.prog = mod(s.raceDist, tr.N);
      s.weave += dt * 5.2;
      const hw = tr.HW[Math.floor(s.prog)];
      s.d = clamp(s.d + clamp(want + Math.sin(s.weave) * 1.5 - s.d, -9 * dt, 9 * dt), -hw, hw);
      s.h = damp(s.h, 1.7 + 0.35 * Math.sin(s.weave * 1.7), 4, dt);
      tr.pointAt(s.prog, s.d, s.pos); s.gy = s.pos.y; s.pos.y += s.h; s.idx = Math.floor(s.prog); s.n.copy(tr.U[s.idx]);
    }
    const i = 1 / Math.max(dt, 1e-4); _c.set((s.pos.x - px) * i, (s.pos.y - py) * i, (s.pos.z - pz) * i);
    s.vel.lerp(_c, 1 - Math.exp(-14 * dt));
    return sys.blocked(s.pos);
  },
  draw(sys, s, dt, look) {
    const k = smoothstep(0, 0.2, s.age) * smoothstep(0, 0.3, s.life - s.age), t = look.t;
    // leans into its weave
    const side = -(s.vel.x * Math.cos(s.yaw ?? 0) - s.vel.z * Math.sin(s.yaw ?? 0)); s.yaw = Math.atan2(s.vel.x, s.vel.z);
    s.roll = damp(s.roll, clamp(side * 0.09, -0.6, 0.6), 6, dt);
    facing(s.q, s.vel); s.q.multiply(_q2.setFromAxisAngle(Z, s.roll));
    drawFirefly(look, s.pos, s.q, 0.92 * k, t);
    look.shade(s.pos.x, s.gy, s.pos.z, s.n, 0.45);
    s.trail.add(s.pos);
  },
  end(sys, s, why) { sys.fx.burst('homing', s.pos, { scale: why === 'hit' ? 1 : 0.6 }); },
};
export function drawFirefly(look, pos, q, sc, t) {
  look.at('firefly', pos, q, sc);
  // four wings beating (the blur is in the see-through film; they never vanish)
  for (const sd of [-1, 1]) for (const [up, rear, k] of [[0.62, 0, 1], [0.12, 0.14, 0.76]]) {
    const beat = Math.sin(t * 46 + rear * 9) * 0.5;
    _m.compose(pos, q, _s.setScalar(sc)).multiply(_m2.compose(_b.set(sd * 0.13, 0.24, -0.02 - rear), _q2.setFromAxisAngle(Z, sd * (up + beat)), _s.set(sd * k, k, k)));
    look.put('firefly_wing', _m);
  }
}

// ---- the firework ball: thrown in an arc, bounces, burns down, goes off
const firework = {
  start(sys, s, k, { back, from }) {
    const f = _c.set(Math.sin(k.heading), 0, Math.cos(k.heading));
    s.pos.copy(from || _a.set(k.pos.x + f.x * (back ? -2.4 : 1.2), k.pos.y + 1.6, k.pos.z + f.z * (back ? -2.4 : 1.2)));
    if (back) { s.vel.set(k.vel.x * 0.15 - f.x * 5, 0, k.vel.z * 0.15 - f.z * 5); s.vy = 4; }
    else { s.vel.set(k.vel.x + f.x * 18, 0, k.vel.z + f.z * 18); s.vy = 9.5; }
    s.fuse = 1.6; s.life = 9; s.w = 1; s.wv = 0; s.wn = new THREE.Vector3(0, 1, 0); s.back = back;
    s.fx = sys.fx.attach('firework', s.obj);
  },
  step(sys, s, dt) {
    s.pos.x += s.vel.x * dt; s.pos.z += s.vel.z * dt; s.fuse -= dt;
    const L = onRoad(sys, s), hitY = fall(s, dt, BOMB_R, 0.46), drag = Math.exp(-(s.grounded ? 1.9 : hitY ? 8 : 0.15) * dt);
    s.vel.x *= drag; s.vel.z *= drag;
    if (hitY > 3) { s.wn.copy(UP); s.w = 0.74; s.wv = 0; sys.fx.burst('land', _a.set(s.pos.x, s.gy, s.pos.z), { scale: 0.5 }); }
    if (walls(sys, s, L, BOMB_R, 0.5) === true) { s.w = 0.8; s.wv = 0; }
    roll(s.q, s.vel.x, s.vel.z, dt, BOMB_R); spring(s, 'w', dt, 300, 10);
    if (s.fuse > 0) return false;
    sys.explode(s.pos, BLAST, 'firework', s.owner);
    return true;
  },
  draw(sys, s, dt, look) {
    // the last breaths come quicker and swell more (a swelling, no flashing)
    const u = 1 - clamp(s.fuse / 1.6, 0, 1), puff = 1 + (0.03 + 0.11 * u * u) * Math.sin(u * u * 42);
    squashed(_m, s.pos, s.q, BOMB_R / 0.5 * puff, s.wn, s.w); look.put('bomb', _m);
    fuseSpark(look, _m, u); look.shade(s.pos.x, s.gy, s.pos.z, s.n, 0.75);
    if (s.fuse < 0.75) sys.ring(s).set(sys.track, s.prog, s.d, BLAST, 1 - s.fuse / 0.75, smoothstep(0.75, 0.5, s.fuse) * 0.8, s.age * 1.5);
  },
  end(sys, s, why) { if (why !== 'boom') sys.fx.burst('homing', s.pos, { scale: 0.6, color: '#ffb84a' }); },
};
// the burning end of the rope, for a ball whose matrix is m
const _sp = new THREE.Matrix4();
function fuseSpark(look, m, u, s = 1) {
  const p = _a.set(0.245, 0.93, 0.03).applyMatrix4(m), t = look.t;
  _sp.compose(p, _q.setFromAxisAngle(_b.set(0.3, 1, 0.2).normalize(), t * 9), _s.setScalar(s * (0.85 + 0.35 * u + 0.18 * Math.sin(t * 31) + 0.1 * Math.sin(t * 47)))); look.put('spark', _sp);
}

// ---- pudding tossed ahead: a hop through the air, then it is a trap
const pudding = {
  start(sys, s, k, { from }) {
    const f = _c.set(Math.sin(k.heading), 0, Math.cos(k.heading));
    s.pos.copy(from || _a.set(k.pos.x + f.x * 1.2, k.pos.y + 1.7, k.pos.z + f.z * 1.2));
    s.vel.set(k.vel.x + f.x * 17, 0, k.vel.z + f.z * 17); s.vy = 9; s.life = 6; s.wn = new THREE.Vector3();
    s.trail = sys.fx.trail('pudding');
  },
  step(sys, s, dt) {
    s.pos.x += s.vel.x * dt; s.pos.z += s.vel.z * dt;
    walls(sys, s, onRoad(sys, s), 0.9, 0.3);
    s.vy -= G * dt; s.pos.y += s.vy * dt;
    if (s.pos.y > s.gy + 0.05) return sys.blocked(s.pos);
    sys.putTrap(s.owner, s.prog, s.d, 1);
    return true;
  },
  draw(sys, s, dt, look) {
    _q.setFromAxisAngle(UP, s.age * 7); look.at('pudding', s.pos, _q.multiply(_q2.setFromAxisAngle(X, Math.sin(s.age * 9) * 0.25)), 0.95 * smoothstep(-0.05, 0.12, s.age));
    look.shade(s.pos.x, s.gy, s.pos.z, s.n, 0.8); s.trail.add(s.pos);
  },
  end() {},
};

// ---- a blob of whipped cream on its way to somebody's screen
const cream = {
  start(sys, s, k, { target, wait }) {
    s.target = target; s.wait = wait; s.r0 = k.raceDist; s.d0 = k.loc.d; s.pos.copy(k.pos); s.pos.y += 2.4;
    s.T = clamp((target.raceDist - k.raceDist) * sys.track.step / 120, 0.75, 1.9); s.arc = 3.5 + Math.random() * 3; s.sway = (Math.random() - 0.5) * 7; s.life = 9; s.wn = new THREE.Vector3();
    s.trail = sys.fx.trail('cream');
  },
  step(sys, s, dt) {
    if (s.wait > 0) { s.wait -= dt; s.age = 0; s.r0 = s.owner.raceDist + 1.2; s.d0 = s.owner.loc.d; sys.track.pointAt(mod(s.r0, sys.track.N), s.d0, s.pos); s.pos.y += 2.4; return false; } // still in the bag
    const tr = sys.track, t = s.target, u = clamp(s.age / s.T, 0, 1), e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
    if (t.finished) return true;
    s.prog = mod(lerp(s.r0, t.raceDist, e), tr.N);
    _c.copy(s.pos); tr.pointAt(s.prog, lerp(s.d0, t.loc.d, e) + s.sway * Math.sin(u * Math.PI), s.pos);
    s.gy = s.pos.y; s.pos.y += lerp(2.4, 1.1, u) + s.arc * Math.sin(u * Math.PI) + (t.pos.y - (t.loc.y ?? t.pos.y)) * u;
    s.vel.subVectors(s.pos, _c).multiplyScalar(1 / Math.max(dt, 1e-4));
    if (u < 1) return false;
    sys.creamed(t, s.owner);
    return true;
  },
  draw(sys, s, dt, look) {
    if (s.wait > 0) return;
    facing(s.q, s.vel); s.q.multiply(_q2.setFromAxisAngle(Z, s.age * 9));
    const w = 1 + 0.16 * Math.sin(s.age * 21); look.at('cream_blob', s.pos, s.q, _s.set(0.95 * w, 0.95 * w, 1.15 / w)); s.trail.add(s.pos);
  },
  end() {},
};

// ---- the ghost: flies out, takes somebody's item, brings it back
const ghost = {
  start(sys, s, k, { target }) { s.target = target; s.life = 9; s.pos.copy(k.pos); s.phase = 0; s.t = 0; s.loot = null; s.from = new THREE.Vector3(); s.wn = new THREE.Vector3(); s.fx = sys.fx.attach('spirit', s.obj); },
  step(sys, s, dt) {
    const k = s.owner, t = s.target; if (k.finished) return true;
    s.t += dt;
    const a = s.phase ? t : k, b = s.phase ? k : t, u = clamp(s.t / 0.85, 0, 1), e = u * u * (3 - 2 * u), tr = sys.track;
    _c.copy(s.pos); s.prog = mod(lerp(a.raceDist, b.raceDist, e), tr.N);
    tr.pointAt(s.prog, lerp(a.loc.d, b.loc.d, e) + 2.2 * Math.sin(u * Math.PI), s.pos); s.gy = s.pos.y; s.pos.y += 2.1 + 1.4 * Math.sin(u * Math.PI);
    s.vel.subVectors(s.pos, _c).multiplyScalar(1 / Math.max(dt, 1e-4));
    if (u < 1) return false;
    if (!s.phase) { s.phase = 1; s.t = 0; s.loot = sys.stolen(t, k); s.obj.userData.loot = !!s.loot; return !s.loot; }
    sys.brought(k, t, s.loot);
    return true;
  },
  draw(sys, s, dt, look) {
    const k = smoothstep(0, 0.25, s.age); facing(s.q, _a.set(s.vel.x, 0, s.vel.z + 1e-4));
    s.q.multiply(_q2.setFromAxisAngle(X, 0.35)).multiply(_q2.setFromAxisAngle(Z, Math.sin(s.age * 7) * 0.18));
    _a.copy(s.pos); _a.y += Math.sin(s.age * 9) * 0.12; look.at('ghost', _a, s.q, 1.3 * k);
    // the loot hangs under it, where the one behind sees what it is
    if (s.loot) { _b.set(0, -0.95, 0.15).applyQuaternion(s.q).add(s.pos); look.at(MODEL[s.loot.id], _b, _q.setFromAxisAngle(UP, s.age * 3), 0.85); }
  },
  end(sys, s) { sys.fx.burst('ghost', s.pos, { scale: 0.7, kart: s.owner }); },
};

// ---- the bell's sound: runs down the road and shrinks everybody it passes
const bell = {
  start(sys, s, k) {
    s.raceDist = k.raceDist; s.life = 12; s.done = new Set([k]); s.pos.copy(k.pos); s.wn = new THREE.Vector3(); s.wait = 0.42;
    s.last = Math.max(...sys.race.karts.filter((o) => !o.finished).map((o) => o.raceDist)) + 6; // a little beyond the leader
  },
  step(sys, s, dt) {
    if (s.wait > 0) { s.wait -= dt; s.age = 0; s.raceDist = s.owner.raceDist; return false; }
    s.raceDist += 105 * dt / sys.track.step; s.prog = mod(s.raceDist, sys.track.N); sys.track.pointAt(s.prog, 0, s.pos); s.idx = Math.floor(s.prog);
    for (const k of sys.race.karts) if (!s.done.has(k) && !k.finished && k.raceDist <= s.raceDist) { s.done.add(k); if (k.raceDist > s.owner.raceDist) sys.shrink(k, s.owner); }
    return s.raceDist > s.last && s.age > 0.7;
  },
  draw(sys, s, dt, look) {
    if (s.wait > 0) return;
    const tr = sys.track, k = s.idx, w = (tr.HW[k] + 1.5) * smoothstep(0, 0.3, s.age), len = Math.min(13, s.age * 80); if (len < 0.1) return;
    if (!s.rings) { s.rings = true; s.fx = sys.fx.attach('bell', s.obj); }
    _m.makeBasis(_b.copy(tr.R[k]).negate(), tr.U[k], tr.T[k]); _q.setFromRotationMatrix(_m); _a.copy(s.pos); _a.y -= 0.1;
    look.at('wave', _a, _q, _s.set(w, 5.2 * smoothstep(0, 0.3, s.age), len));
  },
  end() {},
};

// ---- the falling star: up from whoever sent it, round and round above the leader, then down
const T_AIM = 0.36, T_UP = 1.05, T_ROUND = 2.85, T_FALL = 1.25;
const meteor = {
  start(sys, s, k, { target }) {
    s.target = target; s.life = 9; s.phase = 'up'; s.t = 0; s.pos.copy(k.pos); s.pos.y += 2; s.vel.set(0, 1, 0); s.wn = new THREE.Vector3(); s.turn = 0;
    s.raceDist = target.raceDist; s.d = target.loc.d; s.prog = target.prog; s.lead = target; s.from = new THREE.Vector3();
    s.fx = sys.fx.attach('meteor', s.obj); s.trail = sys.fx.trail('meteor');
    sys.race.emit('meteor', { kart: target, by: k, phase: 'launch', shot: s });
  },
  step(sys, s, dt) {
    const t = s.target, tr = sys.track; s.t += dt; _c.copy(s.pos);
    if (s.phase === 'up') {
      // it swells over the kart that sent it, then streaks across the sky, over the road, to the one in the lead
      const o = s.owner, top = (o.rig?.top?.y ?? 2.2) + 1.5;
      if (s.t < T_AIM) s.from.set(o.pos.x + Math.sin(o.heading) * 0.6, o.pos.y + top + 0.9 * smoothstep(0, T_AIM, s.t), o.pos.z + Math.cos(o.heading) * 0.6);
      else if (!s.sent) { s.sent = true; sys.fx.burst('meteorup', s.from, { kart: o }); }
      const e = clamp((s.t - T_AIM) / (T_UP - T_AIM), 0, 1) ** 1.5;
      tr.pointAt(t.prog, t.loc.d, _a); _a.x += 9; _a.y += 24;
      // (no faster than the eye and the trail can follow: a leader far ahead is out of sight anyway)
      const far = Math.hypot(_a.x - s.from.x, _a.z - s.from.z), w = far > 170 ? 170 / far : 1;
      s.pos.set(lerp(s.from.x, lerp(s.from.x, _a.x, w), e), lerp(s.from.y, w < 1 ? s.from.y + 40 : _a.y, e * e), lerp(s.from.z, lerp(s.from.z, _a.z, w), e));
      if (s.t >= T_UP) { s.phase = 'round'; s.t = 0; sys.race.emit('meteor', { kart: t, by: s.owner, phase: 'lock', shot: s }); }
    } else {
      // the ring on the road keeps up with the kart, but only as fast as a kart can go without a boost. So a boost in
      // the last moment gets you out from under it, and braking does not
      const cap = s.phase === 'fall' ? t.maxSpeed * (t.rubber || 1) * dt / tr.step : 1e9;
      if (!t.finished) { s.raceDist += clamp(t.raceDist - s.raceDist, -cap, cap); const side = s.phase === 'fall' ? 7 * dt : 1e9; s.d += clamp(t.loc.d - s.d, -side, side); }
      s.prog = mod(s.raceDist, tr.N); tr.pointAt(s.prog, s.d, _a); s.idx = Math.floor(s.prog); s.gy = _a.y; s.n.copy(tr.U[s.idx]);
      if (s.phase === 'round') {
        // it circles a little ahead of the kart, low enough for its driver to see it coming
        const u = s.t / T_ROUND, r = lerp(9, 5.5, u), a = s.t * 4.2, h = lerp(24, 7.5, smoothstep(0, 0.5, u)), T = tr.T[s.idx], f = 12 * smoothstep(0, 0.4, u);
        s.pos.set(_a.x + T.x * f + Math.cos(a) * r, _a.y + h + T.y * f + Math.sin(a * 2) * 0.6, _a.z + T.z * f + Math.sin(a) * r);
        if (s.t >= T_ROUND) { s.phase = 'fall'; s.t = 0; s.from = _b.subVectors(s.pos, _a).clone(); s.from.y += 4; sys.race.emit('meteor', { kart: t, by: s.owner, phase: 'fall', shot: s }); }
      } else {
        const u = clamp(s.t / T_FALL, 0, 1), e = u * u, up = 6 * Math.sin(u * Math.PI) * (1 - u);
        s.pos.set(_a.x + s.from.x * (1 - e), _a.y + 0.6 + s.from.y * (1 - e) + up, _a.z + s.from.z * (1 - e));
        if (u >= 1) { s.pos.copy(_a); sys.race.emit('meteor', { kart: t, by: s.owner, phase: 'land', shot: s }); sys.explode(s.pos, METEOR_R, 'meteor', s.owner); return true; }
      }
    }
    _b.subVectors(s.pos, _c).multiplyScalar(1 / Math.max(dt, 1e-4)); s.vel.lerp(_b, 1 - Math.exp(-16 * dt));
    return false;
  },
  draw(sys, s, dt, look) {
    s.turn += dt * 3;
    // its nose (model -y) goes first, the fire trails behind
    _q.setFromUnitVectors(_a.set(0, -1, 0), _b.copy(s.vel).normalize()); _q.multiply(_q2.setFromAxisAngle(UP, s.turn));
    const k = s.phase === 'up' ? smoothstep(0, 0.3, s.t) * (1.25 + 0.12 * Math.sin(s.t * 40) * smoothstep(T_AIM, 0.1, s.t)) + 0.5 * smoothstep(T_AIM, T_UP, s.t) : s.phase === 'round' ? 1.5 : 1.5 + s.t * 0.9;
    look.at('meteor', s.pos, _q, k); s.trail.add(s.pos);
    if (s.phase === 'up') return;
    const all = T_ROUND + T_FALL, gone = s.phase === 'round' ? s.t : T_ROUND + s.t;
    sys.ring(s).set(sys.track, s.prog, s.d, lerp(10.5, METEOR_R, smoothstep(0, 1.2, gone)), gone / all, smoothstep(0, 0.5, gone), gone * (0.7 + gone * 0.35));
  },
  end(sys, s) { sys.fx.decal('scorch', s.pos, s.n, 4.5, 6); },
};

export const KINDS = { bubble, homing, firework, pudding, cream, ghost, bell, meteor };

// which model shows an item in someone's hands or above their head
export const MODEL = { boost: 'rocket', triple: 'rocket', pudding: 'pudding', bubble: 'bubble_core', triplebubble: 'bubble_core', homing: 'firefly', firework: 'bomb', cream: 'cream_bag', shield: 'shield', ghost: 'ghost', bell: 'bell', giant: 'donut', comet: 'comet', meteor: 'meteor', express: 'express' };
export { squashed, spring, fuseSpark, facing };
