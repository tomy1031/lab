// race/camera.js — the cameras of a race:
//   chase   behind your kart: calm on the straights, swinging round through a drift so the inside of the corner stays in
//           view, pulling back and widening with a boost, dropping on a landing, rising over rivals who sit behind you
//   intro   a flight over the course, a low pass along the grid, a crane down to your kart
//   finish  from the front as you cross the line, then a slow orbit and more angles
//   attract the title screen's "TV" director: cuts between karts and lenses, on the action
// Every movement goes through a spring (no steps in speed, so no jolts) that is exact for any frame time (no judder).
import * as THREE from 'three';
import { clamp, damp, mod, lerp, smoothstep, wrapAngle, makeRng } from '../engine/util.js';
import { INTRO_TIME } from './race.js';
import { TUNE } from './tune.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const DEG = Math.PI / 180;
// about where each moving shot puts the lens, seen from its kart: [metres ahead, metres to the side]. The TV director uses it
// to pick a shot with nobody else in the way
const PLACES = { front: [6.8, 1.9], side: [0.4, 5], wheel: [-2.9, 1.75], low: [-5.4, 0.5], orbit: [4.6, 4.6] };
const PLANTED = new Set(['post', 'crane', 'tele']); // cameras that stand beside the road
const seedOf = () => (typeof location !== 'undefined' && Number(new URLSearchParams(location.search).get('seed'))) || (Math.random() * 1e6) | 0;

// a critically damped follower: catches up without overshoot, whatever the frame time. `vt` = how fast the target itself
// moves (then it follows without falling behind)
class Follow {
  constructor(x = 0) { this.x = x; this.v = 0; }
  set(x, v = 0) { this.x = x; this.v = v; }
  step(target, w, dt, vt = 0) {
    const e = this.x - (target - vt * dt), d = this.v - vt, j = d + w * e, q = Math.exp(-w * dt);
    this.x = target + (e + j * dt) * q; this.v = vt + (d - w * j * dt) * q;
    return this.x;
  }
}

export class RaceCamera {
  constructor(camera) {
    this.cam = camera;
    this.yaw = 0;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.fov = 62; this.roll = 0;
    this.kicks = []; this.shakeX = 0; this.shakeY = 0;
    this.t = 0;
    this.lookBack = false; // set it to look behind (a cut, both ways)
    this.mode = '';
    // the chase camera's springs: where the kart is, ground height, direction, arm length, height, zoom, tilt
    this.ax = new Follow(); this.az = new Follow(); this.gy = new Follow(); this.yawF = new Follow();
    this.dist = new Follow(7.4); this.lift = new Follow(); this.fovF = new Follow(62); this.rollF = new Follow(); this.drop = new Follow(); this.panF = new Follow();
    this.lead = 0; this.bend = 0; this.pushX = 0; this.pushZ = 0; this.vx = 0; this.vz = 0;
    this.wasAir = false;
    this.rng = makeRng(seedOf() + 77);
    this.cut = { kart: 0, style: '', t: 0, age: 0, side: 1, anchor: new THREE.Vector3() };
  }

  snap(k) {
    this.yaw = k.heading; this.yawF.set(k.heading);
    this.ax.set(k.pos.x, k.vel.x); this.az.set(k.pos.z, k.vel.z); this.gy.set(k.pos.y); this.vx = k.vel.x; this.vz = k.vel.z;
    this.dist.set(TUNE.camDist); this.lift.set(0); this.rollF.set(0); this.drop.set(0); this.panF.set(0); this.fovF.set(TUNE.camFov); this.fov = TUNE.camFov;
    this.lead = 0; this.bend = 0; this.pushX = this.pushZ = 0; this.wasAir = k.air; this.kicks.length = 0; this.hint = -1;
    this.frame(k.pos, 0);
    this.apply();
  }

  // a knock: a damped wobble that starts from zero (no jump on the first frame) and dies away in ~0.6 s
  addShake(a) {
    const ks = this.kicks;
    if (ks.length >= 3) ks.shift();
    ks.push({ a: Math.min(1.2, a), t: 0 });
  }

  update(dt, race, k, mode) {
    this.t += dt;
    if (mode !== this.mode) {
      if (mode === 'finish') { this.cut.t = 0; this.cut.age = 0; this.cut.style = ''; this.finishT = 0; }
      if (mode === 'chase' && this.mode !== 'intro' && this.mode !== '') this.snap(k);
      if (mode === 'chase' && this.mode === 'intro' && !this.landed) this.snap(k); // the intro was skipped: cut
      if (mode === 'intro') { this.landed = false; this.shot = -1; }
      this.mode = mode;
    }
    if (dt <= 0) { this.apply(); return; }
    this.roll = 0;
    if (mode === 'intro') this.intro(dt, race, k);
    else if (mode === 'finish') this.finish(dt, race, k);
    else if (mode === 'attract') this.director(dt, race);
    else this.chase(dt, race, k);
    this.shakeX = 0; this.shakeY = 0;
    if (this.kicks.length && mode !== 'attract') {
      for (const q of this.kicks) {
        q.t += dt;
        const e = q.a * 0.26 * Math.exp(-6 * q.t);
        this.shakeX += e * Math.sin(q.t * 31); this.shakeY += e * Math.sin(q.t * 23) * 1.2;
      }
      while (this.kicks.length && this.kicks[0].t > 0.9) this.kicks.shift(); // (the oldest is always first)
    } else this.kicks.length = 0;
    this.apply();
  }

  // ---------------------------------------------------------------------------------------------- chase
  chase(dt, race, k) {
    this.glance = !!k.lookBack; // the driver asks for it (controls.lookBack)
    const tr = race.track, sp01 = clamp(k.speed / k.maxSpeed, 0, 1.4), D = k.drift, L = k.loc;
    // where the kart is. Knocks and wall contacts move it in steps: the follower takes the edge off, and because it knows
    // the kart's speed it does not lag behind
    const r = 1 - Math.exp(-11 * dt);
    this.vx += (k.vel.x - this.vx) * r; this.vz += (k.vel.z - this.vz) * r;
    this.ax.step(k.pos.x, 15, dt, this.vx); this.az.step(k.pos.z, 15, dt, this.vz);
    // height: the road under the kart, and part of the way up when it flies (it rises in the picture)
    const ground = L.y ?? k.pos.y, up = Math.max(0, k.pos.y - ground - (k.rampLift || 0));
    this.gy.step(ground + (k.rampLift || 0) * 0.6 + up * (k.airKind === 'hop' ? 0.12 : k.airKind === 'hit' ? 0.72 : 0.42), 9, dt);

    // ---- direction: along the way the kart travels more than where its nose points, turned a little into the corner,
    // and a little towards where the road goes next
    let target = k.heading;
    const vs = Math.hypot(k.vel.x, k.vel.z);
    if (vs > 4 && k.speed > 0) {
      // (not when it moves sideways or backwards: after a bounce off a wall that flips from frame to frame)
      const slip = wrapAngle(Math.atan2(k.vel.x, k.vel.z) - k.heading), w = 1 - smoothstep(0.5, 1.0, Math.abs(slip));
      target += (D.active ? TUNE.camFollowDrift : 0.35) * slip * w;
    }
    const w = (k.spin > 0 ? 2 : D.active || k.driftBlend > 0.3 ? TUNE.camTurnDrift : TUNE.camTurn) * 1.55;
    const calm = k.spin > 0 ? 0 : 1;
    this.lead = damp(this.lead, k.yawRate * calm, 6, dt);
    const ri = mod(Math.round((L.prog ?? 0) + (6 + 18 * sp01) / tr.step), tr.N), T = tr.T[ri];
    const bend = clamp(wrapAngle(Math.atan2(T.x, T.z) - k.heading), -0.7, 0.7) * smoothstep(0.2, 0.6, sp01) * calm;
    this.bend = damp(this.bend, k.wrongWay > 0 ? 0 : bend, 3.2, dt);
    target += -this.lead * (2 / w + 0.05) + this.bend * TUNE.camLead - (D.active ? D.dir * 0.05 * k.driftBlend : 0);
    this.yaw = this.yawF.step(this.yawF.x + wrapAngle(target - this.yawF.x), w, dt);

    // ---- arm and lens: longer and wider with speed, thrown back by a boost and slow to come home
    const boost = k.boost > 0 || k.comet > 0 || k.express > 0 ? 1 : 0, grid = race.phase === 'countdown' || race.phase === 'intro' ? 1 : 0;
    const big = k.rig.root.scale.x || 1;
    const distT = TUNE.camDist * (0.55 + 0.45 * big) + (sp01 - 0.8) * 0.5 + boost * 0.95 - grid * 0.5 + (k.brake > 0.3 ? -0.35 : 0) + (k.airKind === 'hit' ? Math.min(1.6, up * 0.5) : 0);
    this.dist.step(distT, distT > this.dist.x ? 6.5 : 3.2, dt);
    const fovT = TUNE.camFov + clamp((k.speed - 12) / 14, 0, 1) * 4 + boost * (k.express > 0 ? 13 : 9);
    this.fovF.step(fovT, fovT > this.fovF.x ? 9 : 4, dt); this.fov = this.fovF.x;
    // landing: the camera drops with the kart and comes up again
    if (this.wasAir && !k.air) this.drop.v -= clamp(k.landV - 4, 0, 14) * 0.16;
    this.wasAir = k.air;
    this.drop.step(0, 11, dt);
    this.rollF.step(-clamp(k.speed * k.yawRate / 34, -1, 1) * 0.026 * calm - (D.active ? D.dir * 0.016 : 0), 5, dt); this.roll = this.rollF.x;

    // in a drift the lens also looks a little into the corner: the kart slides towards the outside of the picture
    this.panF.step(-(D.active ? D.dir * (0.075 + 0.035 * k.driftSteer) * k.driftBlend : clamp(this.lead, -1, 1) * 0.03), 3.4, dt);

    this.lift.step(this.overKarts(race, k), this.lift.x < this.liftT ? 5 : 2.4, dt);
    _a.set(this.ax.x, this.gy.x + this.drop.x, this.az.x);
    this.frame(_a, dt, race);
    // rough ground: a small, smooth rocking (by distance travelled)
    if (k.rough > 0 && !k.air) { const q = k.rough * clamp(sp01, 0, 1) * 0.02, s = k.vis?.dist || 0; this.pos.y += q * Math.sin(s * 1.3); this.look.y += q * 0.6 * Math.sin(s * 1.3 + 0.6); }
  }

  // place lens and target on the arm round the point `at`
  frame(at, dt, race) {
    const back = this.lookBack || this.glance ? -1 : 1, d = this.dist.x, up = this.lift.x, sx = Math.sin(this.yaw) * back, sz = Math.cos(this.yaw) * back;
    const h = TUNE.camHeight + up;
    _v.set(at.x - sx * d, at.y + h, at.z - sz * d);
    if (race) {
      const x = _v.x, z = _v.z, y = _v.y;
      this.keepInside(race.track, _v, false, 1.0);
      // between the walls (eased, so touching the limit is not felt), over the ground there, over a passing train
      const q = 1 - Math.exp(-13 * dt);
      this.pushX += (_v.x - x - this.pushX) * q; this.pushZ += (_v.z - z - this.pushZ) * q;
      _v.set(x + this.pushX, y, z + this.pushZ);
      const under = (this.loc.y + TUNE.camHeight * 0.72) - y; // the road behind is higher (just over a crest, going down)
      this.rise = damp(this.rise || 0, Math.max(0, under), 6, dt);
      _v.y += this.rise;
      const y1 = _v.y; this.clearHazards(race, _v);
      this.over = damp(this.over || 0, _v.y - y1, 9, dt); _v.y = y1 + this.over;
    }
    this.pos.copy(_v);
    const ahead = Math.max(3, 10 - up * 3.1);
    const pa = this.yaw + this.panF.x * back, r = d + ahead, lx = Math.sin(pa) * back, lz = Math.cos(pa) * back;
    this.look.set(at.x - sx * d + lx * r, at.y + 0.55, at.z - sz * d + lz * r);
  }

  // how much higher the lens has to be so that karts behind you stay under the picture instead of filling it. What counts
  // is how high their heads are over your road: going downhill the ones behind stand higher
  overKarts(race, me) {
    const D = this.dist.x, sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), base = me.loc.y ?? me.pos.y;
    let need = 0;
    for (const o of race.karts) {
      if (o === me || Math.abs(o.pos.y - me.pos.y) > 4) continue;
      const dx = o.pos.x - me.pos.x, dz = o.pos.z - me.pos.z, s = -(dx * sx + dz * sz), lat = Math.abs(dx * sz - dz * sx);
      const size = o.rig.root.scale.x || 1;
      const w = (1 - smoothstep(1.3 * size, 3.1 * size, lat)) * smoothstep(1.4, 3.2, s) * (1 - smoothstep(D + 0.5, D + 3, s));
      if (w <= 0) continue;
      const top = ((o.rig.top?.y ?? 2.1) + 0.15) * size + clamp(o.pos.y - base, -1, 3);
      need = Math.max(need, w * (top + 0.72 * Math.max(0, D - s) + 0.5 - TUNE.camHeight));
    }
    this.liftT = clamp(need, 0, 2.1);
    return this.liftT;
  }

  // keep the lens out of solid moving things (a passing train): rise over them
  clearHazards(race, v) {
    let lifted = false;
    for (const h of race.hazards || []) if (h.clearCamera?.(v)) lifted = true;
    return lifted;
  }

  // pull a camera position back between the walls: everything else on a course stands outside them
  keepInside(tr, v, global = false, margin = 0.6) {
    if (global || this.hintTrack !== tr) this.hint = -1; // after a cut or a new course: search the whole track
    this.hintTrack = tr;
    const L = tr.locate(v, this.hint ?? -1, this.loc || (this.loc = {}));
    this.hint = L.i;
    const lim = L.wall - margin;
    if (Math.abs(L.d) > lim) {
      const over = Math.abs(L.d) - lim, s = Math.sign(L.d);
      v.x -= L.rx * s * over; v.z -= L.rz * s * over;
    }
    return L;
  }

  apply() {
    const c = this.cam;
    c.position.copy(this.pos);
    // a knock rocks the camera with a smooth few-hertz wobble (random per-frame jitter read as flicker), sideways
    // across the view and up/down
    if (this.shakeX || this.shakeY) {
      const sx = Math.cos(this.yaw), sz = -Math.sin(this.yaw);
      c.position.x += sx * this.shakeX; c.position.z += sz * this.shakeX; c.position.y += this.shakeY;
    }
    c.lookAt(this.look);
    if (this.roll) c.rotateZ(this.roll);
    // a narrow window (a phone held upright) still needs to see the road's width
    let f = this.fov; const as = c.aspect || 1.78;
    if (as < 1.4) f = clamp(2 * Math.atan(Math.tan((f * DEG) / 2) * (1.4 / as)) / DEG, f, 98);
    if (Math.abs(c.fov - f) > 0.02) { c.fov = f; c.updateProjectionMatrix(); }
  }

  // ---------------------------------------------------------------------------------------------- broadcast shots
  // Each puts lens and target into this.pos / this.look for a kart (or a place). fresh = the first frame after a cut.
  // The kart's place and direction come through followers, so a tracking shot is as steady as a real camera car
  track(k, dt, fresh) {
    const h = k.heading;
    if (fresh) { this.ax.set(k.pos.x, k.vel.x); this.az.set(k.pos.z, k.vel.z); this.gy.set(k.pos.y); this.yawF.set(h); this.vx = k.vel.x; this.vz = k.vel.z; this.hint = -1; }
    const r = 1 - Math.exp(-9 * dt);
    this.vx += (k.vel.x - this.vx) * r; this.vz += (k.vel.z - this.vz) * r;
    this.ax.step(k.pos.x, 12, dt, this.vx); this.az.step(k.pos.z, 12, dt, this.vz);
    this.gy.step((k.loc.y ?? k.pos.y) + Math.max(0, k.pos.y - (k.loc.y ?? k.pos.y)) * 0.6, 8, dt);
    this.yaw = this.yawF.step(this.yawF.x + wrapAngle(h - this.yawF.x), 5, dt);
    return _a.set(this.ax.x, this.gy.x, this.az.x);
  }
  // a lens carried along with the kart: side (m, + = its right), up, fwd; looking at the kart (or ahead of it)
  rig(k, dt, fresh, { side = 0, up = 1.4, fwd = 6, at = 0.95, toFwd = 0, toSide = 0, fov = 50, roll = 0 }, tr) {
    const c = this.track(k, dt, fresh), sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    this.pos.set(c.x + sx * fwd - sz * side, c.y + up, c.z + sz * fwd + sx * side);
    const L = this.keepInside(tr, this.pos, false, 0.8);
    this.pos.y = Math.max(this.pos.y, L.y + 0.32);
    this.look.set(c.x + sx * toFwd - sz * toSide, c.y + at, c.z + sz * toFwd + sx * toSide);
    this.fov = fov; this.roll = roll;
  }

  // the course intro. Three shots: over the course, low along the grid, and round your kart to its place behind you
  intro(dt, race, k) {
    const tr = race.track, t = race.phaseT, N = tr.N, T1 = INTRO_TIME * 0.36, T2 = INTRO_TIME * 0.66;
    const shot = t < T1 ? 0 : t < T2 ? 1 : 2, fresh = shot !== this.shot; this.shot = shot;
    if (shot === 0) {
      // a course may choose its own flight: course.flight = { from, to (lap fractions), h: [start, end], side: [start, end] }
      const F = race.course.flight || {}, u = t / T1, e = u * (0.75 + 0.25 * u);
      const p = lerp(F.from ?? 0.9, F.to ?? 1.0 - 46 / tr.length, e) * N;
      const [h0, h1] = F.h || [15, 8.5], [s0, s1] = F.side || [-0.55, 0.35];
      tr.pointAt(p, lerp(s0, s1, smoothstep(0, 1, u)) * tr.halfWidth, _v); _v.y += lerp(h0, h1, smoothstep(0, 1, u));
      tr.pointAt(p + 46 / tr.step, 0, _w); _w.y += 1;
      this.keepInside(tr, _v, fresh);
      if (fresh) { this.pos.copy(_v); this.look.copy(_w); }
      this.pos.lerp(_v, 1 - Math.exp(-7 * dt)); this.look.lerp(_w, 1 - Math.exp(-5 * dt));
      this.fov = 58; this.roll = lerp(0.05, -0.02, u);
    } else if (shot === 1) {
      // a dolly at bumper height across the front row, all the faces in one picture
      const u = (t - T1) / (T2 - T1), e = smoothstep(-0.15, 1.1, u), hw = tr.HW[0];
      tr.pointAt(mod(lerp(4.4, 2.2, e) / tr.step, N), lerp(-0.72, 0.42, e) * hw, _v); _v.y += lerp(0.55, 1.25, e);
      tr.pointAt(mod(-lerp(9, 13, e) / tr.step, N), lerp(-0.1, -0.12, e) * hw, _w); _w.y += lerp(1.0, 0.8, e);
      this.pos.copy(_v); this.look.copy(_w);
      this.fov = lerp(52, 46, e); this.roll = lerp(-0.045, 0.02, e);
    } else {
      // your kart: from its front corner up and round to the chase position
      const u = (t - T2) / (INTRO_TIME - T2), e = smoothstep(0.22, 1, u);
      if (fresh) { this.snap(k); this.landed = true; }
      this.chase(dt, race, k);
      const h = k.heading, a = lerp(0.62, Math.PI, e) * (k.loc.d > 0 ? 1 : -1), rad = lerp(4.6 - 0.5 * u, 6.4, Math.sin(e * Math.PI * 0.5));
      _v.set(k.pos.x + Math.sin(h + a) * rad, k.pos.y + lerp(1.05, 3.4, e) + Math.sin(e * Math.PI) * 0.8, k.pos.z + Math.cos(h + a) * rad);
      _w.set(k.pos.x, k.pos.y + 1.2, k.pos.z);
      const b = smoothstep(0.55, 1, u);
      this.pos.lerp(_v, 1 - b); this.look.lerp(_w, 1 - b);
      this.fov = lerp(44, this.fov, e); this.roll *= b;
    }
    this.yaw = Math.atan2(this.look.x - this.pos.x, this.look.z - this.pos.z);
  }

  // after the finish line: from the front, then slowly round, then more angles while the others come in
  finish(dt, race, k) {
    this.finishT = (this.finishT || 0) + dt;
    const c = this.cut, tr = race.track, t = this.finishT;
    const style = t < 2.6 ? 'front' : t < 7 ? 'orbit' : ['side', 'high', 'orbit', 'front'][Math.floor((t - 7) / 4) % 4];
    const fresh = style !== c.style; if (fresh) { c.style = style; c.age = 0; c.side = -c.side || 1; }
    c.age += dt;
    this.shoot(style, k, dt, fresh, tr, c);
  }

  // one shot of a moving kart
  shoot(style, k, dt, fresh, tr, c) {
    const s = c.side, a = c.age, e = smoothstep(0, 1, a / 4);
    switch (style) {
      case 'front': // low, ahead of it, looking back: the driver's face, the others behind
        this.rig(k, dt, fresh, { side: s * lerp(2.6, 1.1, e), up: lerp(0.7, 1.35, e), fwd: lerp(6.2, 7.6, e), at: 0.95, fov: 46, roll: s * 0.03 }, tr); break;
      case 'orbit': {
        const p = this.track(k, dt, fresh), g = this.yaw + s * (0.75 + a * 0.36);
        this.pos.set(p.x + Math.sin(g) * 6.6, p.y + lerp(1.3, 2.9, e), p.z + Math.cos(g) * 6.6);
        const L = this.keepInside(tr, this.pos, false, 0.8); this.pos.y = Math.max(this.pos.y, L.y + 0.4);
        this.look.set(p.x, p.y + 1.05, p.z); this.fov = 47; break;
      }
      case 'side': // alongside, sliding from the back wheel to the nose
        this.rig(k, dt, fresh, { side: s * 5.0, up: lerp(0.75, 1.1, e), fwd: lerp(-2.4, 2.6, e), at: 0.9, toFwd: lerp(1.0, 0, e), fov: 50 }, tr); break;
      case 'wheel': // on the back bumper, by the outer rear wheel: sparks and road
        this.rig(k, dt, fresh, { side: s * 1.75, up: 0.62, fwd: -2.9, at: 0.95, toFwd: 6, toSide: s * 0.3, fov: 72, roll: -s * 0.06 }, tr); break;
      case 'low': // close behind and low
        this.rig(k, dt, fresh, { side: s * 0.5, up: 1.25, fwd: -5.4, at: 1.1, toFwd: 3, fov: 66 }, tr); break;
      case 'high': // the helicopter: over the pack
        this.rig(k, dt, fresh, { side: s * 5, up: lerp(9, 12, e), fwd: lerp(-13, -9, e), at: 0, toFwd: 7, fov: 46, roll: s * 0.04 }, tr); break;
      case 'crane': // from the road up over the field as it comes by
      case 'post': // a camera on the ground at the roadside: they come at it and roar past
      case 'tele': { // from the outside of a corner, a long lens panning with them
        const p = this.track(k, dt, fresh);
        this.pos.copy(c.anchor);
        if (style === 'crane') this.pos.y += smoothstep(0, 3.2, a) * 6.5;
        _b.set(p.x, p.y + (style === 'tele' ? 0.9 : 1.05), p.z);
        if (fresh) this.look.copy(_b); else this.look.lerp(_b, 1 - Math.exp(-(style === 'post' ? 16 : 11) * dt));
        // one zoom per shot: a zoom that changes every frame makes every texture crawl
        if (fresh) c.fov = style === 'tele' ? clamp(1.9 * 2 * Math.atan(3.2 / this.pos.distanceTo(_b)) / DEG, 20, 40) : style === 'post' ? 52 : 54;
        this.fov = c.fov; this.roll = style === 'post' ? s * 0.07 : 0; break;
      }
      default: this.rig(k, dt, fresh, { side: s * 1.2, up: 2.4, fwd: -7, at: 1, toFwd: 4, fov: 58 }, tr);
    }
  }

  // title screen: cut between karts and lenses like a TV broadcast. A cut comes when a shot has had its time — or, once
  // it has been up for a moment, when something happens: a drift starts, a kart takes off from a ramp, somebody is hit
  director(dt, race) {
    const c = this.cut, ks = race.karts, tr = race.track;
    if (this.tvRace !== race) {
      this.tvRace = race; this.tip = null; c.style = ''; c.t = 0;
      race.on((type, d) => {
        if (this.tvRace !== race || !d.kart) return;
        const pick = type === 'kart:driftstart' ? ['wheel', 'side', 'front'] : type === 'jump' ? ['side', 'low', 'front'] : type === 'shothit' ? ['orbit'] : type === 'kart:miniturbo3' ? ['low'] : null;
        if (pick && c.age > 2.4 && !this.tip && this.rng.next() < 0.5) this.tip = { k: d.kart, style: this.rng.pick(pick), age: 0 };
      });
    }
    c.t -= dt; c.age += dt;
    let fresh = false, k = ks[c.kart] || ks[0];
    const gone = PLANTED.has(c.style) && c.passed;
    // another kart has driven up to the lens: cut away before it fills the picture
    const crowded = PLACES[c.style] && c.age > 0.7 && this.blocked(ks, k, this.pos.x, this.pos.z, 2.7);
    if (c.t <= 0 || !c.style || this.tip || crowded || (gone && c.age > c.passAt + 1.1)) {
      fresh = true;
      let style;
      if (this.tip) { c.kart = ks.indexOf(this.tip.k); style = this.tip.style; this.tip = null; }
      else {
        // somebody in a fight for a place, not the same one twice
        let best = 0, bs = -Infinity;
        ks.forEach((o, i) => {
          const near = ks.filter((q) => q !== o && Math.abs(q.raceDist - o.raceDist) * tr.step < 14).length;
          const s = near * 0.8 + this.rng.next() * 2 - (i === c.kart ? 3 : 0) + (o.drift.active ? 0.6 : 0) - (o.place > 5 ? 0.5 : 0);
          if (s > bs) { bs = s; best = i; }
        });
        c.kart = best;
        style = this.rng.pick(['post', 'front', 'tele', 'side', 'crane', 'low', 'high', 'wheel'].filter((q) => q !== c.style && q !== c.prev));
      }
      k = ks[c.kart];
      // is there room for it, on one side or the other? If not, a shot from outside the pack
      let sd = this.rng.next() < 0.5 ? -1 : 1;
      if (PLACES[style]) {
        const [f, w] = PLACES[style], sx = Math.sin(k.heading), sz = Math.cos(k.heading), full = (q) => this.blocked(ks, k, k.pos.x + sx * f - sz * w * q, k.pos.z + sz * f + sx * w * q, 5);
        if (full(sd)) { if (full(-sd)) style = this.rng.pick(['post', 'crane', 'tele', 'high'].filter((q) => q !== c.style)); else sd = -sd; }
      }
      c.prev = c.style; c.style = style; c.age = 0; c.side = sd; c.passed = false; c.passAt = 0;
      c.t = { post: 5, tele: 5.5, crane: 5, wheel: 3.2, high: 4.5 }[style] || 3.6 + this.rng.next() * 1.6;
      if (PLANTED.has(style)) {
        // beside the road ahead of the kart: a post at the kerb the karts will clip, a long lens on the outside of the bend
        const p = k.prog + (Math.max(12, k.speed) * (style === 'tele' ? 2.6 : 1.7)) / tr.step, i = mod(Math.round(p), tr.N);
        const out = Math.sign(tr.curv[i]) || c.side, side = style === 'tele' ? -out : style === 'post' ? Math.sign(race.line?.[i]) || out : c.side;
        tr.pointAt(p, side * (style === 'post' ? tr.HW[i] + 1.7 : tr.wallD(i) - 1.2), c.anchor);
        c.anchor.y += style === 'post' ? 0.75 : style === 'crane' ? 1.2 : 3.4; c.at = p; c.side = side;
      }
    }
    if (c.at !== undefined && !c.passed && PLANTED.has(c.style)) {
      let ds = k.prog - c.at; if (ds < -tr.N / 2) ds += tr.N; else if (ds > tr.N / 2) ds -= tr.N;
      if (ds > 0) { c.passed = true; c.passAt = c.age; }
    }
    this.shoot(c.style, k, dt, fresh, tr, c);
  }

  // is another kart at the lens (within r metres of x, z) or right between it and kart k?
  blocked(ks, k, x, z, r) {
    const dx = k.pos.x - x, dz = k.pos.z - z, D = Math.hypot(dx, dz) || 1;
    for (const o of ks) {
      if (o === k) continue;
      const ox = o.pos.x - x, oz = o.pos.z - z, a = (ox * dx + oz * dz) / D, b = Math.abs(ox * dz - oz * dx) / D;
      if (ox * ox + oz * oz < r * r || (a > 0 && a < D - 1 && b < 1.1)) return true;
    }
    return false;
  }
}
