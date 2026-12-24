// race/kart.js — arcade kart physics on the track frame: speed, steering, drift + mini-turbo, hops and jumps,
// walls, off-road, hits. How the kart looks while it does that is race/kartvisual.js; sparks, flames and smoke are fx/fx.js.
import * as THREE from 'three';
import { clamp, dampAngle, wrapAngle } from '../engine/util.js';
import { statMultipliers } from './characters.js';
import { KartVisual } from './kartvisual.js';
import { TUNE } from './tune.js';

export const SPEED_CLASSES = {
  easy: { id: 'easy', label: 'やさしい', max: 21, accel: 15, ai: [0.86, 0.93], aggr: 0.5 },
  normal: { id: 'normal', label: 'ふつう', max: 25, accel: 17, ai: [0.92, 0.98], aggr: 0.8 },
  hard: { id: 'hard', label: 'むずかしい', max: 29, accel: 19, ai: [0.97, 1.02], aggr: 1 },
};

export class Kart {
  // vrSeat: the player rides in this kart in VR (1st person) — no fixed wheel, and the cockpit never
  // spins, flips or blinks around them
  constructor(char, { index = 0, isHuman = false, cls = SPEED_CLASSES.normal, vrSeat = false } = {}) {
    this.char = char;
    this.index = index;
    this.isHuman = isHuman;
    this.stats = statMultipliers(char);
    this.vrSeat = vrSeat;
    this.maxSpeed = cls.max * this.stats.speed;
    this.accel = cls.accel * this.stats.accel;
    this.turn = TUNE.turn * this.stats.handling; // refreshed every step (the tuning panel can change it)
    this.weight = this.stats.weight;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = 0; this.speed = 0; this.vy = 0; this.air = false;
    this.idx = 0; this.prog = 0; this.raceDist = 0;
    this.lap = 0; this.finished = false; this.finishTime = 0; this.place = 0;
    this.drift = { active: false, dir: 0, charge: 0, level: 0 };
    this.driftBlend = 0; this.driftDir = 1; this.driftSteer = 0; this.driftArm = 0; this.yawRate = 0;
    this.bumpT = 0; this.jolt = 0; this.joltT = 9; this.joltSide = 1; this.bumpFx = 0;
    this.boost = 0; this.boostKind = ''; this.spin = 0; this.shield = 0; this.comet = 0; this.invuln = 0;
    // item states: seconds left (0 = off). See docs/DESIGN.md for what each one does
    this.tiny = 0; this.giant = 0; this.express = 0; this.ghost = 0; this.cream = 0;
    this.hitKind = ''; // how the current spin looks: spin | tumble | launch | squash
    this.item = null; this.itemCount = 0; this.roulette = 0;
    this.item2 = null; this.item2Count = 0; // the second slot
    this.shards = 0; // star shards collected (0..10): each one adds a little top speed
    this.slip = 0; // slipstream charge 0..1
    this.loc = {};
    this.offroad = false;
    this.rubber = 1;
    this.steer = 0; this.throttle = 0;
    this.lastDriftBtn = false;
    this.padJump = false; this.trick = 0;
    this.wrongWay = 0; this.stuckT = 0; this.stuckRef = 0;
    this.normal = new THREE.Vector3(0, 1, 0);
    this.squash = 0; // landing / bump impulse the body absorbs (read by the visual)
    this.events = [];
    this.camHide = false; // set by the race when the camera is inside this kart
    this.vis = new KartVisual(this);
    this.rig = this.vis.rig;
  }

  // put the kart on the track at progress p (sample units) and lateral offset d, facing forward
  placeOnTrack(track, p, d) {
    track.pointAt(p, d, this.pos);
    this.heading = track.headingAt(p);
    this.vel.set(0, 0, 0);
    this.speed = 0; this.vy = 0; this.air = false; this.yawRate = 0;
    const L = track.locate(this.pos, -1, this.loc);
    this.idx = L.i; this.prog = L.prog;
    this.raceDist = L.prog > track.N / 2 ? L.prog - track.N : L.prog;
    this.normal.set(L.ux, L.uy, L.uz);
    this.syncVisual(0, track);
  }

  // hit by another kart (n = direction the shove pushes this kart): it slides for a moment, jolts, sparks fly
  bumped(power, nx, nz, other) {
    const j = clamp(power / 9, 0.35, 1);
    this.bumpT = Math.max(this.bumpT, 0.12 + 0.2 * j);
    if (j >= this.jolt * Math.exp(-6 * this.joltT)) {
      this.jolt = j; this.joltT = 0;
      // which side the hit came from, seen from the driver's seat (for the roll / twist of the body)
      this.joltSide = -Math.sign(nx * Math.cos(this.heading) - nz * Math.sin(this.heading)) || 1;
    }
    this.bumpFx = 0.16; this.bumpNx = -nx; this.bumpNz = -nz;
    if (other) { this.bumpVx = (this.vel.x + other.vel.x) / 2; this.bumpVz = (this.vel.z + other.vel.z) / 2; }
  }

  // kind: 'pad' | 'item' | 'mini1' | 'mini2' | 'mini3' | 'slip' | 'trick' | 'start' — the colour of the flames
  giveBoost(t, kind = 'item') { this.boost = Math.max(this.boost, t); this.boostKind = kind; this.events.push('boost'); }

  // hit by an item / trap. returns true if it hurt
  hit(kind = 'spin') {
    if (this.comet > 0 || this.invuln > 0) return false;
    if (this.shield > 0) { this.shield = 0; this.events.push('shieldpop'); this.invuln = 0.6; return false; }
    this.spin = kind === 'big' ? 1.6 : 1.15;
    this.speed *= 0.3;
    this.drift.active = false; this.drift.level = 0;
    this.boost = 0;
    this.invuln = this.spin + 0.4;
    this.events.push('hit');
    return true;
  }

  topSpeed() {
    let top = this.maxSpeed * this.rubber;
    if (this.offroad && this.boost <= 0 && this.comet <= 0) top *= 0.55;
    if (this.boost > 0) top = this.maxSpeed * this.rubber * 1.32;
    if (this.comet > 0) top = Math.max(top, this.maxSpeed * this.rubber * 1.2);
    return top;
  }

  // one physics step. ctl = {steer, throttle, brake, drift}
  step(dt, ctl, race) {
    const track = race.track;
    let steer = clamp(ctl.steer || 0, -1, 1), thr = clamp(ctl.throttle || 0, 0, 1), brk = clamp(ctl.brake || 0, 0, 1);
    const btn = !!ctl.drift;
    if (this.spin > 0) { this.spin -= dt; steer = 0; thr = 0; brk = 0; }
    this.boost = Math.max(0, this.boost - dt);
    this.shield = Math.max(0, this.shield - dt);
    this.comet = Math.max(0, this.comet - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.steer = steer; this.throttle = thr;

    // ---- speed
    const top = this.topSpeed();
    const sp01 = clamp(this.speed / this.maxSpeed, 0, 1);
    const acc = this.accel * (1 - 0.5 * sp01) + (this.boost > 0 ? 32 : 0) + (this.comet > 0 ? 12 : 0);
    if (brk > 0.1 && this.boost <= 0) {
      if (this.speed > 0.5) this.speed -= 30 * brk * dt;
      else this.speed = Math.max(this.speed - 12 * brk * dt, -8);
    } else if (thr > 0.05 || this.boost > 0) {
      if (this.speed < top) this.speed = Math.min(top, this.speed + acc * Math.max(thr, this.boost > 0 ? 1 : 0) * dt * (this.speed < 0 ? 2.5 : 1));
    } else {
      const dec = 5 * dt;
      this.speed = Math.abs(this.speed) < dec ? 0 : this.speed - Math.sign(this.speed) * dec;
    }
    if (this.speed > top) this.speed = Math.max(top, this.speed - (this.offroad && this.boost <= 0 ? 24 : 8) * dt);

    // ---- drift: press the button to hop, steer during the hop (or as you land from a jump) and keep it held to
    // drift; release for a mini-turbo. Holding the button and steering later does not start a drift out of nowhere
    if (btn && !this.lastDriftBtn && !this.air && this.spin <= 0) {
      this.vy = 4.2; this.air = true; this.events.push('hop');
      if (this.padJump) this.trick = 1;
    }
    if (btn && this.air && this.padJump && !this.lastDriftBtn) this.trick = 1;
    if (btn && !this.lastDriftBtn) this.driftArm = 0.4;
    else if (btn && this.air) this.driftArm = Math.max(this.driftArm, 0.3);
    else this.driftArm = Math.max(0, this.driftArm - dt);
    if (btn && !this.drift.active && this.driftArm > 0 && Math.abs(steer) > TUNE.driftStart && this.speed > 10 && this.spin <= 0) {
      this.drift.active = true; this.drift.dir = Math.sign(steer); this.drift.charge = 0; this.drift.level = 0;
      this.driftArm = 0; this.driftSteer = 0; // starts as a neutral drift; steering in/out takes effect smoothly
    }
    if (this.drift.active) {
      if (!btn || this.speed < 7 || this.spin > 0) {
        const lv = this.drift.level;
        this.drift.active = false; this.drift.level = 0;
        if (lv >= 1 && this.spin <= 0) { this.giveBoost([0, 0.55, 0.95, 1.4][lv]); this.events.push('miniturbo' + lv); }
      } else {
        this.drift.charge += dt * (0.7 + 0.6 * clamp(steer * this.drift.dir, 0, 1)) * (this.offroad ? 0.4 : 1);
        const lv = this.drift.charge >= 2.4 ? 3 : this.drift.charge >= 1.45 ? 2 : this.drift.charge >= 0.7 ? 1 : 0;
        if (lv > this.drift.level) this.events.push('driftlevel' + lv);
        this.drift.level = lv;
      }
    }
    this.lastDriftBtn = btn;

    // ---- steering
    const spdAbs = Math.abs(this.speed);
    // full-lock turn rate at this speed
    this.turn = TUNE.turn * this.stats.handling;
    const lock = this.turn * clamp(spdAbs / 6, 0, 1) * (1 - TUNE.highSpeedLess * clamp(spdAbs / this.maxSpeed, 0, 1.2));
    let yaw = steer * lock;
    // drift: no steering follows an ordinary corner; steering in tightens it (for hairpins), steering out opens it
    // into a long sweeper. The steering inside a drift is smoothed and the drift eases in over ~0.4 s, so it never snaps
    if (this.drift.active) this.driftDir = this.drift.dir;
    this.driftBlend = this.drift.active ? Math.min(1, this.driftBlend + dt / TUNE.driftEase) : Math.max(0, this.driftBlend - dt / TUNE.driftRelease);
    const db = this.driftBlend * this.driftBlend * (3 - 2 * this.driftBlend);
    if (db > 0) {
      this.driftSteer += (steer * this.driftDir - this.driftSteer) * (1 - Math.exp(-dt / Math.max(1e-4, TUNE.driftSteerLag)));
      const sd = this.driftSteer;
      // at race speed: wide ≈ 160 m radius, neutral ≈ 55 m (a typical corner), tight ≈ 19 m (a hairpin)
      const k = Math.max(0, sd >= 0 ? TUNE.driftNeutral + TUNE.driftIn * sd : TUNE.driftNeutral + TUNE.driftOut * sd);
      yaw += (this.driftDir * lock * k - yaw) * db;
    }
    if (this.speed < 0) yaw = -yaw * 0.8;
    if (this.air) yaw *= this.padJump ? 0.7 : TUNE.hopTurn; // the drift hop only nudges the nose round
    // into, through and out of a drift (and over a hop) the turn rate itself changes smoothly — no lurch
    if (this.drift.active || this.driftBlend > 0 || this.air) yaw = this.yawRate + (yaw - this.yawRate) * (1 - Math.exp(-dt / Math.max(1e-4, TUNE.turnLag)));
    this.yawRate = yaw;
    this.heading = wrapAngle(this.heading - yaw * dt);

    // ---- velocity (grip pulls the velocity toward the facing direction; low grip = slide)
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let grip = TUNE.grip + (TUNE.driftGrip - TUNE.grip) * db; // the body shows the drift angle; the path slides only a little
    if (this.air && this.padJump) grip = 1.2; // a drift hop keeps its grip (it used to land sliding sideways and run wide)
    if (this.spin > 0) grip = 1.4;
    if (this.bumpT > 0) { grip = Math.min(grip, 3.2); this.bumpT -= dt; } // a shove from another kart carries
    const k = 1 - Math.exp(-grip * dt);
    this.vel.x += (fx * this.speed - this.vel.x) * k;
    this.vel.z += (fz * this.speed - this.vel.z) * k;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // ---- ground
    const L = track.locate(this.pos, this.idx, this.loc);
    this.idx = L.i;
    if (this.air) {
      this.vy -= 34 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= L.y && this.vy <= 0) {
        this.pos.y = L.y;
        this.air = false;
        this.squash = Math.min(0.25, -this.vy * 0.02);
        if (this.padJump) {
          this.giveBoost(this.trick ? 0.9 : 0.35);
          if (this.trick) this.events.push('trick');
          this.padJump = false; this.trick = 0;
        }
        this.vy = 0;
      }
    } else {
      this.pos.y = L.y;
    }

    // ---- walls
    const lim = L.wall - 0.95;
    if (Math.abs(L.d) > lim) {
      const s = Math.sign(L.d), over = Math.abs(L.d) - lim;
      this.pos.x -= L.rx * s * over; this.pos.z -= L.rz * s * over;
      const vn = (this.vel.x * L.rx + this.vel.z * L.rz) * s;
      if (vn > 0) {
        this.vel.x -= L.rx * s * vn * 1.7; this.vel.z -= L.rz * s * vn * 1.7;
        if (vn > 6) {
          this.speed *= 0.68; this.events.push('wall'); this.wallFx = 0.3;
          this.bumpT = Math.max(this.bumpT, 0.2);
          if (!this.vrSeat) { this.jolt = clamp(vn / 14, 0.4, 1); this.joltT = 0; this.joltSide = -s * (Math.sign(L.rx * Math.cos(this.heading) - L.rz * Math.sin(this.heading)) || 1); }
          if (this.drift.active) { this.drift.active = false; this.drift.level = 0; this.drift.charge = 0; }
        }
        else this.speed *= 1 - 1.2 * dt;
      }
      // nose pointing into the wall: turn it back along the road (forgiving for gesture steering)
      const into = (fx * L.rx + fz * L.rz) * s;
      const fwdDot = fx * L.tx + fz * L.tz;
      if (into > 0 && fwdDot > -0.2 && this.spin <= 0) this.heading = dampAngle(this.heading, L.heading, 3.5, dt);
    }

    // ---- surface state, progress, wrong way
    this.offroad = !this.air && Math.abs(L.d) > L.hw + track.curb;
    const N = track.N;
    let dp = L.prog - this.prog;
    if (dp < -N / 2) dp += N; else if (dp > N / 2) dp -= N;
    this.raceDist += dp;
    this.prog = L.prog;
    const along = fx * L.tx + fz * L.tz;
    this.wrongWay = along < -0.35 && this.speed > 3 ? this.wrongWay + dt : 0;
  }

  // respawn at the centre of the road, a little behind where we are
  respawn(track) {
    const p = this.prog - 3;
    track.pointAt(p, 0, this.pos);
    this.heading = track.headingAt(p);
    this.vel.set(0, 0, 0); this.speed = 0; this.vy = 0; this.air = false;
    this.drift.active = false; this.spin = 0; this.driftBlend = 0; this.yawRate = 0;
    const L = track.locate(this.pos, -1, this.loc);
    let dp = L.prog - this.prog;
    if (dp < -track.N / 2) dp += track.N; else if (dp > track.N / 2) dp -= track.N;
    this.raceDist += dp; this.prog = L.prog; this.idx = L.i;
    this.invuln = 2;
    this.respawns = (this.respawns || 0) + 1;
    this.events.push('respawn');
  }

  syncVisual(dt, track) { this.vis.sync(dt, track); }
}
