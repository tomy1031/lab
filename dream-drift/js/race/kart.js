// race/kart.js — arcade kart physics on the track frame: speed, steering, drift + mini-turbo, hop, charged jump, ramps
// and tricks, walls (scrape / crash), off-road, the four ways of being hit, and what the item states do to the driving
// (tiny, giant, ghost, comet, the self-driving express). How the kart looks while it does that is race/kartvisual.js;
// sparks, flames and smoke are fx/fx.js.
import * as THREE from 'three';
import { clamp, dampAngle, wrapAngle, mod } from '../engine/util.js';
import { statMultipliers } from './characters.js';
import { KartVisual } from './kartvisual.js';
import { TUNE } from './tune.js';

export const SPEED_CLASSES = {
  easy: { id: 'easy', label: 'やさしい', max: 21, accel: 15, ai: [0.86, 0.93], aggr: 0.5 },
  normal: { id: 'normal', label: 'ふつう', max: 25, accel: 17, ai: [0.92, 0.98], aggr: 0.8 },
  hard: { id: 'hard', label: 'むずかしい', max: 29, accel: 19, ai: [0.97, 1.02], aggr: 1 },
};

// how a hit goes: seconds without control, how much speed is left, how hard it throws the kart up, gravity on the way down
export const HITS = {
  spin: { t: 1.1, keep: 0.34, vy: 3.4, g: 30 },
  tumble: { t: 1.4, keep: 0.26, vy: 9.4, g: 20.5 },
  launch: { t: 1.7, keep: 0.12, vy: 15, g: 21.5 },
  squash: { t: 0, flat: 2, keep: 0.6, vy: 0, g: 34 },
};
export const SAFE_AFTER_HIT = 1.5; // seconds nothing can hit you again
export const DRIFT_AT = [0, 0.7, 1.45, 2.4]; // charge for blue / amber / magenta
export const MINI_BOOST = [0, 0.55, 0.95, 1.4]; // seconds of boost they give
export const JUMP_HOLD = 0.6; // hold the button this long without steering for a charged jump
export const SHARD_MAX = 10, SHARD_SPEED = 0.006;
const HOP = { v: 5.7, g: 40.8 }; // 0.28 s, 0.4 m
const HOP_VR = { v: 3.6, g: 34 }; // gentler for the stomach
const GRAV = { hop: HOP.g, jump: 34, ramp: 27, hit: 21, drop: 34 };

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
    this.airKind = ''; // why it is in the air: hop | jump (charged) | ramp | hit | drop
    this.airT = 0; this.airG = 34; this.landV = 0; // seconds in the air; gravity of this flight; how hard the last landing was (m/s)
    this.idx = 0; this.prog = 0; this.raceDist = 0;
    this.lap = 0; this.finished = false; this.finishTime = 0; this.place = 0;
    this.drift = { active: false, dir: 0, charge: 0, level: 0 };
    this.driftBlend = 0; this.driftDir = 1; this.driftSteer = 0; this.driftArm = 0; this.yawRate = 0;
    this.charge = 0; // 0..1 towards the next drift level, or (without a drift) towards a charged jump
    this.holdT = 0; this.jumpCharge = 0; // the button held without steering: seconds, and 0..1 (1 = ready to jump)
    this.bumpT = 0; this.jolt = 0; this.joltT = 9; this.joltSide = 1; this.bumpFx = 0;
    this.boost = 0; this.boostKind = ''; this.boostT = 9; // seconds left, colour, seconds since it kicked in
    this.spin = 0; this.shield = 0; this.comet = 0; this.invuln = 0;
    // item states: seconds left (0 = off). See docs/DESIGN.md for what each one does
    this.tiny = 0; this.giant = 0; this.express = 0; this.ghost = 0; this.cream = 0;
    this.hitKind = ''; this.hitT = 0; this.hitSide = 1; // how you were hit: spin | tumble | launch | squash; seconds since; which way it turns you
    this.flat = 0; // squashed flat: seconds left (slow, but you can steer)
    this.item = null; this.itemCount = 0; this.roulette = 0;
    this.item2 = null; this.item2Count = 0; // the second slot
    this.shards = 0; // star shards collected (0..10): each one adds a little top speed
    this.shardsLost = 0; // how many the last hit scattered
    this.slip = 0; // slipstream charge 0..1
    this.loc = {};
    this.offroad = false; this.surface = 'road'; this.rough = 0; // road | curb | the ground's name; 0..1 how bumpy it is
    this.scrape = 0; this.wallSide = 0; // seconds of wall contact left to show; which side (+1 right)
    this.rampM = -99; this.rampLift = 0; this.rampSlope = 0; // jump ramp: metres past its foot (−99: none near), height, slope
    this.rubber = 1;
    this.steer = 0; this.throttle = 0; this.brake = 0; this.rev = 0; // rev: engine note / shudder 0..1 (also on the grid)
    this.lastDriftBtn = false;
    this.trick = 0; this.trickT = 0; this.trickArm = 0; this.trickDir = 1; // 1 spin, 2 barrel roll, 3 backflip
    this.wrongWay = 0; this.stuckT = 0; this.stuckRef = 0;
    this.normal = new THREE.Vector3(0, 1, 0);
    this.squash = 0; // landing / bump impulse the body absorbs (read by the visual)
    this.events = [];
    this.camHide = false; // set by the race when the camera is inside this kart
    this.vis = new KartVisual(this);
    this.rig = this.vis.rig;
  }

  get padJump() { return this.air && this.airKind === 'ramp'; }
  // nothing can touch it: hits and other karts go through or bounce off
  get untouchable() { return this.comet > 0 || this.express > 0 || this.ghost > 0; }
  // the size the physics uses (contact circle); the visual grows and shrinks with a spring
  get size() { return this.express > 0 ? 1 : this.giant > 0 ? 1.75 : this.tiny > 0 ? 0.55 : 1; }

  // put the kart on the track at progress p (sample units) and lateral offset d, facing forward
  placeOnTrack(track, p, d) {
    track.pointAt(p, d, this.pos);
    this.heading = track.headingAt(p);
    this.vel.set(0, 0, 0);
    this.speed = 0; this.vy = 0; this.yawRate = 0;
    this.resetMoves();
    const L = track.locate(this.pos, -1, this.loc);
    this.idx = L.i; this.prog = L.prog;
    this.raceDist = L.prog > track.N / 2 ? L.prog - track.N : L.prog;
    this.normal.set(L.ux, L.uy, L.uz);
    this.vis?.reset();
    this.syncVisual(0, track);
  }

  resetMoves() {
    this.air = false; this.airKind = ''; this.airT = 0; this.vy = 0;
    this.drift.active = false; this.drift.level = 0; this.drift.charge = 0; this.driftBlend = 0; this.driftArm = 0;
    this.holdT = 0; this.jumpCharge = 0; this.charge = 0; this.trick = 0; this.trickArm = 0;
    this.spin = 0; this.flat = 0; this.hitKind = ''; this.scrape = 0; this.bumpT = 0;
    this.rampM = -99; this.rampLift = 0; this.rampSlope = 0;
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

  // kind: 'pad' | 'item' | 'mini1' | 'mini2' | 'mini3' | 'slip' | 'trick' | 'jump' | 'start' — the colour of the flames.
  // A boost starts with a kick (a jump in speed), then holds, then eases off
  giveBoost(t, kind = 'item') {
    if (this.flat > 0) t *= 0.5;
    this.boost = Math.max(this.boost, t); this.boostKind = kind; this.boostT = 0;
    if (this.speed > 0) this.speed = Math.min(Math.max(this.speed, this.topSpeed()), this.speed + 2.4);
    this.events.push('boost');
  }

  // leave the ground
  leap(kind, vy) {
    this.vy = vy; this.air = true; this.airKind = kind; this.airT = 0; this.airG = GRAV[kind] || 34;
  }

  // hit by an item / trap / kart: spin | tumble | launch | squash. returns true if it hurt
  hit(kind = 'spin') {
    if (kind === 'big') kind = 'tumble';
    const h = HITS[kind] || HITS.spin;
    if (this.untouchable || this.invuln > 0) return false;
    if (this.shield > 0) { this.shield = 0; this.events.push('shieldpop'); this.invuln = 0.6; return false; }
    if (this.giant > 0) { // too big to be knocked over: only a big bang brings the giant down
      if (kind !== 'launch') { this.squash = 0.12; return false; }
      this.giant = 0;
    }
    this.hitKind = HITS[kind] ? kind : 'spin'; this.hitT = 0; this.hitSide = this.steer > 0.1 ? 1 : this.steer < -0.1 ? -1 : this.index % 2 ? 1 : -1;
    this.spin = h.t; this.flat = h.flat || 0;
    this.speed *= h.keep;
    if (this.drift.active) { this.drift.active = false; this.drift.level = 0; this.drift.charge = 0; }
    this.boost = 0; this.slip = 0; this.holdT = 0; this.trick = 0; this.trickArm = 0;
    if (h.vy) this.leap('hit', this.vrSeat ? Math.min(3, h.vy * 0.3) : h.vy); // (in the headset: a small bump, never thrown about)
    this.airG = h.g;
    this.invuln = h.t + (h.flat || 0) + SAFE_AFTER_HIT;
    this.shardsLost = Math.min(3, this.shards); this.shards -= this.shardsLost;
    this.events.push('hit');
    return true;
  }

  topSpeed() {
    const base = this.maxSpeed * this.rubber * (1 + SHARD_SPEED * Math.min(SHARD_MAX, this.shards));
    if (this.express > 0) return base * 1.62;
    let top = base * (1 + 0.025 * this.slip);
    const tough = this.boost > 0 || this.comet > 0 || this.giant > 0;
    if (this.offroad && !tough) top *= 0.55;
    if (this.boost > 0) top = base * (1.3 + 0.07 * Math.exp(-this.boostT / 0.35)); // the kick, then the plateau
    if (this.comet > 0) top = Math.max(top, base * 1.2);
    if (this.giant > 0) top = Math.max(top, base * 1.1);
    if (this.tiny > 0) top *= 0.76;
    if (this.flat > 0) top *= 0.55;
    return top;
  }

  // one physics step. ctl = {steer, throttle, brake, drift}
  step(dt, ctl, race) {
    const track = race.track;
    let steer = clamp(ctl.steer || 0, -1, 1), thr = clamp(ctl.throttle || 0, 0, 1), brk = clamp(ctl.brake || 0, 0, 1);
    let btn = !!ctl.drift;
    if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt); steer = 0; thr = 0; brk = 0; }
    if (this.hitKind) { this.hitT += dt; if (this.spin <= 0 && this.flat <= 0) this.hitKind = ''; }
    this.boostT += dt;
    for (const s of TIMERS) if (this[s] > 0) this[s] = Math.max(0, this[s] - dt);
    this.steer = steer; this.throttle = thr; this.brake = brk;
    if (this.express > 0) { this.ride(dt, race); return; }
    if (this.riding) { this.riding = false; this.invuln = Math.max(this.invuln, SAFE_AFTER_HIT); this.giveBoost(0.7, 'item'); }

    // ---- speed. Standing on the brake ends a boost (a tap, to throw something backwards, does not)
    this.brakeT = brk > 0.5 ? (this.brakeT || 0) + dt : 0;
    if (this.brakeT > 0.2 && this.boost > 0) this.boost = 0;
    const top = this.topSpeed();
    const sp01 = clamp(this.speed / this.maxSpeed, 0, 1);
    const acc = this.accel * (1 - 0.5 * sp01) + (this.boost > 0 ? 32 : 0) + (this.comet > 0 ? 12 : 0) + (this.giant > 0 ? 6 : 0);
    if (brk > 0.1 && this.boost <= 0) {
      if (this.speed > 0.5) this.speed -= 30 * brk * dt;
      else this.speed = Math.max(this.speed - 12 * brk * dt, -8);
    } else if (thr > 0.05 || this.boost > 0) {
      if (this.speed < top) this.speed = Math.min(top, this.speed + acc * Math.max(thr, this.boost > 0 ? 1 : 0) * dt * (this.speed < 0 ? 2.5 : 1));
    } else {
      const dec = (this.spin > 0 ? 9 : 5) * dt;
      this.speed = Math.abs(this.speed) < dec ? 0 : this.speed - Math.sign(this.speed) * dec;
    }
    if (this.speed > top) this.speed = Math.max(top, this.speed - (this.offroad && this.boost <= 0 ? 24 : 8) * dt);
    this.rev += (clamp(0.18 + 0.62 * sp01 + 0.2 * thr + (this.boost > 0 ? 0.2 : 0), 0, 1) - this.rev) * (1 - Math.exp(-7 * dt));

    this.button(dt, btn, steer);

    // ---- steering
    const spdAbs = Math.abs(this.speed);
    // full-lock turn rate at this speed
    this.turn = TUNE.turn * this.stats.handling * (this.tiny > 0 ? 1.12 : 1);
    const lock = this.lockRate();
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
    if (this.air) yaw *= this.airKind === 'ramp' || this.airKind === 'jump' ? 0.7 : TUNE.hopTurn; // the drift hop only nudges the nose round
    // into, through and out of a drift (and over a hop) the turn rate itself changes smoothly — no lurch
    if (this.drift.active || this.driftBlend > 0 || this.air) yaw = this.yawRate + (yaw - this.yawRate) * (1 - Math.exp(-dt / Math.max(1e-4, TUNE.turnLag)));
    this.yawRate = yaw;
    this.heading = wrapAngle(this.heading - yaw * dt);

    // ---- velocity (grip pulls the velocity toward the facing direction; low grip = slide)
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let grip = TUNE.grip + (TUNE.driftGrip - TUNE.grip) * db; // the body shows the drift angle; the path slides only a little
    if (this.air && (this.airKind === 'ramp' || this.airKind === 'jump')) grip = 1.2; // a drift hop keeps its grip (it used to land sliding sideways and run wide)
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
    race.rampUnder?.(this);
    this.vertical(dt, L);

    this.walls(dt, L);
    this.progress(dt, L, track, fx, fz);
  }

  // full-lock turn rate (rad/s) at the present speed. The CPU drivers use it to work out how far to turn the wheel
  lockRate() {
    const v = Math.abs(this.speed);
    return this.turn * clamp(v / 6, 0, 1) * (1 - TUNE.highSpeedLess * clamp(v / this.maxSpeed, 0, 1.2));
  }

  // the one button. Press: hop. Steer during the hop (or as you land from a jump) and keep it held: drift; release
  // for a mini-turbo. Held without steering: a jump charges up. Pressed as you leave a ramp: a trick.
  // Holding the button and steering later does not start a drift out of nowhere
  button(dt, btn, steer) {
    const D = this.drift, press = btn && !this.lastDriftBtn, release = !btn && this.lastDriftBtn;
    const free = this.spin <= 0 && this.flat <= 0;
    this.trickArm = Math.max(0, this.trickArm - dt);
    if (press && this.spin <= 0) {
      this.trickArm = this.rampM > -6 ? 0.6 : 0.3; // (just before a ramp the button means a trick, not a hop)
      if (!this.air && this.rampM <= -6 && this.flat <= 0) {
        const h = this.vrSeat ? HOP_VR : HOP;
        this.leap('hop', h.v); this.airG = h.g; this.events.push('hop');
      }
    }
    if (this.trickArm > 0 && this.padJump && !this.trick && this.airT < 0.42 && free) this.startTrick(steer);
    if (this.trick) this.trickT += dt;

    if (press) this.driftArm = 0.4;
    else if (btn && this.air) this.driftArm = 0.24; // (a moment after the landing still counts)
    else this.driftArm = Math.max(0, this.driftArm - dt);
    if (btn && !D.active && this.driftArm > 0 && Math.abs(steer) > TUNE.driftStart && this.speed > 10 && free && !this.trick) {
      D.active = true; D.dir = Math.sign(steer); D.charge = 0; D.level = 0;
      this.driftArm = 0; this.driftSteer = 0; // starts as a neutral drift; steering in/out takes effect smoothly
      this.holdT = 0;
      this.events.push('driftstart');
    }
    if (D.active) {
      if (!btn || this.speed < 7 || this.spin > 0) {
        const lv = D.level;
        D.active = false; D.level = 0; D.charge = 0;
        if (lv >= 1 && this.spin <= 0) { this.giveBoost(MINI_BOOST[lv], 'mini' + lv); this.events.push('miniturbo' + lv); }
      } else {
        D.charge += dt * (0.7 + 0.6 * clamp(steer * D.dir, 0, 1)) * (this.offroad ? 0.4 : 1) * (this.air ? 0.5 : 1);
        const lv = D.charge >= DRIFT_AT[3] ? 3 : D.charge >= DRIFT_AT[2] ? 2 : D.charge >= DRIFT_AT[1] ? 1 : 0;
        if (lv > D.level) this.events.push('driftlevel' + lv);
        D.level = lv;
      }
    }

    // the charged jump: the button held and the wheel straight (steering lets the charge run out again)
    if (btn && !D.active && free && this.speed > 3) {
      if (Math.abs(steer) < 0.34) this.holdT += dt; else this.holdT = Math.max(0, this.holdT - dt * 2.5);
    } else {
      if (release && this.holdT >= JUMP_HOLD && !this.air && free) {
        const p = clamp((this.holdT - JUMP_HOLD) / 0.7, 0, 1);
        this.leap('jump', (11 + 1.4 * p) * (this.vrSeat ? 0.75 : 1)); this.jumpPower = p;
        this.events.push('chargejump');
      }
      this.holdT = 0;
    }
    this.jumpCharge = clamp((this.holdT - 0.18) / (JUMP_HOLD - 0.18), 0, 1);
    this.charge = D.active ? (D.level >= 3 ? 1 : (D.charge - DRIFT_AT[D.level]) / (DRIFT_AT[D.level + 1] - DRIFT_AT[D.level])) : this.jumpCharge;
    this.lastDriftBtn = btn;
  }

  // steer picks the trick: straight = spin or backflip in turn, left / right = barrel roll that way
  startTrick(steer) {
    this.trickN = (this.trickN || 0) + 1;
    this.trick = Math.abs(steer) > 0.35 ? 2 : (this.trickN + this.index) % 2 ? 1 : 3;
    this.trickDir = Math.abs(steer) > 0.1 ? Math.sign(steer) : this.trickN % 2 ? 1 : -1;
    this.trickT = 0; this.trickArm = 0;
    // it has to be over before the wheels touch down: time left in the air (flat ground)
    const g = this.airG, h = Math.max(0.2, this.pos.y - (this.loc.y ?? this.pos.y));
    this.trickDur = clamp((this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * g * h))) / g - 0.1, 0.35, 0.8);
    this.events.push('trick');
  }

  // up and down: hops, jumps, landing
  vertical(dt, L) {
    const ground = L.y + this.rampLift;
    if (!this.air) { this.pos.y = ground; this.airT = 0; return; }
    this.airT += dt;
    this.vy -= this.airG * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y > ground || this.vy > 0) return;
    this.pos.y = ground;
    const v = -this.vy, kind = this.airKind;
    this.landV = v;
    // a hard hit bounces once more
    if (kind === 'hit' && v > 6 && !this.vrSeat) { this.vy = v * 0.3; this.airG = 26; this.airT = 0; this.squash = 0.2; this.events.push('land'); return; }
    this.air = false; this.airKind = ''; this.vy = 0;
    this.squash = Math.min(0.28, v * 0.02);
    this.events.push('land');
    if (kind === 'ramp') { if (this.spin <= 0) this.giveBoost(this.trick ? 1.0 : 0.35, this.trick ? 'trick' : 'pad'); }
    else if (kind === 'jump') this.giveBoost(0.3 + 0.2 * (this.jumpPower || 0), 'jump');
    this.trick = 0;
  }

  // walls: a glancing touch scrapes along (sparks, little loss), a head-on hit bounces back
  walls(dt, L) {
    const lim = L.wall - 0.95 * Math.max(1, this.size * 0.85);
    if (Math.abs(L.d) <= lim) { this.touching = false; return; }
    const s = Math.sign(L.d), over = Math.abs(L.d) - lim;
    this.pos.x -= L.rx * s * over; this.pos.z -= L.rz * s * over; L.d -= s * over;
    const vn = (this.vel.x * L.rx + this.vel.z * L.rz) * s, v = Math.hypot(this.vel.x, this.vel.z);
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    this.wallSide = s;
    if (vn > 0) {
      const head = vn / Math.max(v, 1); // sine of the angle to the wall
      if (vn > 7 && head > 0.36 && !this.touching) {
        const hard = clamp((head - 0.36) / 0.5, 0, 1);
        this.vel.x -= L.rx * s * vn * 1.6; this.vel.z -= L.rz * s * vn * 1.6;
        this.speed *= 0.72 - 0.38 * hard;
        this.events.push('wall'); this.wallFx = 0.3;
        this.bumpT = Math.max(this.bumpT, 0.16 + 0.12 * hard);
        this.jolt = clamp(vn / 14, 0.4, 1); this.joltT = 0; this.joltSide = -s * (Math.sign(L.rx * Math.cos(this.heading) - L.rz * Math.sin(this.heading)) || 1);
        if (this.drift.active) { this.drift.active = false; this.drift.level = 0; this.drift.charge = 0; }
      } else {
        this.vel.x -= L.rx * s * vn * 1.05; this.vel.z -= L.rz * s * vn * 1.05;
        if (!this.touching) this.speed *= 1 - Math.min(0.2, 0.5 * head);
        this.speed *= 1 - 0.5 * dt;
        if (v > 6) {
          if (this.scrape <= 0 || !this.touching) { this.events.push('scrape'); this.scrapeT = 0; }
          this.scrape = 0.16;
          if (!this.touching && vn > 2.5) { this.jolt = clamp(vn / 16, 0.15, 0.5); this.joltT = 0; this.joltSide = -s; }
        }
      }
    }
    this.touching = true;
    // nose pointing into the wall: turn it back along the road (forgiving for gesture steering)
    const into = (fx * L.rx + fz * L.rz) * s;
    const fwdDot = fx * L.tx + fz * L.tz;
    if (into > 0 && fwdDot > -0.2 && this.spin <= 0) this.heading = dampAngle(this.heading, L.heading, 3.5, dt);
  }

  // surface state, progress round the lap, wrong way
  progress(dt, L, track, fx, fz) {
    const a = Math.abs(L.d), onCurb = a > L.hw - 0.3 && a <= L.hw + track.curb;
    this.offroad = !this.air && a > L.hw + track.curb;
    if (!this.air) this.surface = this.offroad ? track.surfaceAt?.(L.prog, L.d) || track.def?.road?.ground || 'grass' : onCurb ? 'curb' : 'road';
    this.rough = this.air ? 0 : this.offroad ? 1 : onCurb ? 0.45 : 0;
    const N = track.N;
    let dp = L.prog - this.prog;
    if (dp < -N / 2) dp += N; else if (dp > N / 2) dp -= N;
    this.raceDist += dp;
    this.prog = L.prog;
    const along = fx * L.tx + fz * L.tz;
    this.wrongWay = along < -0.35 && this.speed > 3 ? this.wrongWay + dt : 0;
  }

  // the star express: it drives itself along the racing line at high speed, whatever the driver does
  ride(dt, race) {
    const track = race.track, N = track.N;
    if (!this.riding) {
      this.riding = true;
      this.resetMoves(); this.boost = 0; this.slip = 0;
    }
    const top = this.topSpeed();
    this.speed += (top - this.speed) * (1 - Math.exp(-3.2 * dt));
    const line = race.line || track.racing;
    const ahead = this.prog + (5 + this.speed * 0.32) / track.step, i = mod(Math.round(ahead), N);
    const p = track.pointAt(ahead, line[i] * 0.8, _p);
    const want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z), h0 = this.heading;
    this.heading = dampAngle(this.heading, want, 7, dt);
    this.yawRate = dt > 0 ? -wrapAngle(this.heading - h0) / dt : 0;
    this.steer = clamp(this.yawRate / 1.2, -1, 1); this.throttle = 1; this.rev = 1;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading), k = 1 - Math.exp(-14 * dt);
    this.vel.x += (fx * this.speed - this.vel.x) * k; this.vel.z += (fz * this.speed - this.vel.z) * k;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const L = track.locate(this.pos, this.idx, this.loc);
    this.idx = L.i;
    race.rampUnder?.(this);
    if (this.air) this.vertical(dt, L); else this.pos.y = L.y + this.rampLift;
    this.walls(dt, L);
    this.progress(dt, L, track, fx, fz);
    this.offroad = false;
    this.lastDriftBtn = true; // (a button still held when the ride ends does not hop at once)
  }

  // respawn at the centre of the road, a little behind where we are
  respawn(track) {
    const p = this.prog - 3;
    track.pointAt(p, 0, this.pos);
    this.heading = track.headingAt(p);
    this.vel.set(0, 0, 0); this.speed = 0; this.yawRate = 0;
    this.resetMoves();
    const L = track.locate(this.pos, -1, this.loc);
    let dp = L.prog - this.prog;
    if (dp < -track.N / 2) dp += track.N; else if (dp > track.N / 2) dp -= track.N;
    this.raceDist += dp; this.prog = L.prog; this.idx = L.i;
    this.invuln = 2;
    this.respawnT = 0; // (the visual flashes white and fades)
    this.vis.reset();
    this.respawns = (this.respawns || 0) + 1;
    this.events.push('respawn');
  }

  syncVisual(dt, track) { this.vis.sync(dt, track); }
}

const _p = new THREE.Vector3();
const TIMERS = ['boost', 'shield', 'comet', 'invuln', 'tiny', 'giant', 'express', 'ghost', 'cream', 'flat', 'scrape'];
