// js/time.js — DESIGN §3: how fast the world runs (T) from how much the player moves.
// Pure: positions are [x, y, z], rotations [x, y, z, w]; no three.js.
import { TIME } from './config.js';

export const sat = (x, lo, hi) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);

// one tracked point (head or a hand): a smoothed speed that ignores tracking jumps and holds briefly when lost
class Sensor {
  constructor() { this.prev = null; this.v = 0; this.raw = 0; this.lost = 0; }
  update(dt, pos, tracked = true) {
    if (!tracked || !pos) {
      this.lost += dt;
      if (this.lost > TIME.lostHold) { this.v = 0; this.raw = 0; this.prev = null; }
      return this.v;
    }
    this.lost = 0;
    if (this.prev) {
      const d = dist(pos, this.prev);
      if (d <= TIME.jump) {
        this.raw = d / dt;
        this.v += (this.raw - this.v) * ease(dt, TIME.tauVel);
      }
    }
    this.prev = [pos[0], pos[1], pos[2]];
    return this.v;
  }
}

class Rot {
  constructor() { this.prev = null; this.w = 0; }
  update(dt, q) {
    if (q && this.prev) {
      const dot = Math.min(1, Math.abs(q[0] * this.prev[0] + q[1] * this.prev[1] + q[2] * this.prev[2] + q[3] * this.prev[3]));
      const deg = (2 * Math.acos(dot) * 180) / Math.PI / dt;
      this.w += (deg - this.w) * ease(dt, TIME.tauVel);
    }
    if (q) this.prev = [q[0], q[1], q[2], q[3]];
    return this.w;
  }
}

const meanSd = (xs) => {
  if (!xs.length) return [0, 0];
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const v = xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length;
  return [m, Math.sqrt(v)];
};

export class TimeCtl {
  constructor() { this.reset(); }

  reset() {
    this.head = new Sensor(); this.rot = new Rot(); this.hands = [new Sensor(), new Sensor()];
    this.T = TIME.Tmin; this.m = 0; this.target = TIME.Tmin;
    this.still = false; this.zeroFor = 0; this.exceedFor = 0;
    this.intent = 0; this.capUntil = 0; this.cap = 1;
    this.dz = { head: TIME.head[0], rot: TIME.rot[0], hand: TIME.hand[0], handTracked: TIME.handTracked };
    this.calib = null;
    this.realTime = 0; this.gameTime = 0;
    this.v = { head: 0, rot: 0, hand: 0 };
    this.events = [];
  }

  // 礼: record the player's own wobble while they stand still
  beginCalibration() { this.calib = { head: [], rot: [], hand: [] }; }
  endCalibration() {
    const c = this.calib; this.calib = null;
    if (!c || c.head.length < 10) return this.dz;
    const fit = (xs, base) => { const [m, sd] = meanSd(xs); return Math.min(base * TIME.calibHi, Math.max(base * TIME.calibLo, m + 3 * sd)); };
    this.dz.head = fit(c.head, TIME.head[0]);
    this.dz.rot = fit(c.rot, TIME.rot[0]);
    const tracked = c.hand.some((h) => h.tracked);
    const hz = fit(c.hand.map((h) => h.v), tracked ? TIME.handTracked : TIME.hand[0]);
    if (tracked) this.dz.handTracked = hz; else this.dz.hand = hz;
    return this.dz;
  }

  // the player meant to do something (grip, shape change, grab/release): the world answers
  poke() { this.intent = TIME.intentHold; }
  // 見切り: the world stays slow for a moment
  capFor(cap, sec) { this.cap = cap; this.capUntil = this.realTime + sec; }

  // input: { head: { pos, quat }, hands: [{ pos, tracked, source }], exhale, broken }
  update(dt, input) {
    this.events.length = 0;
    this.realTime += dt;
    const vHead = this.head.update(dt, input.head?.pos, !!input.head?.pos);
    const wHead = this.rot.update(dt, input.head?.quat);
    let vHand = 0, rawHand = 0, handTracking = false;
    (input.hands || []).forEach((h, i) => {
      if (!this.hands[i]) return;
      const v = this.hands[i].update(dt, h?.pos, !!h && h.tracked !== false);
      if (h && h.source === 'hand') handTracking = true;
      vHand = Math.max(vHand, v);
      rawHand = Math.max(rawHand, this.hands[i].raw);
    });
    this.v.head = vHead; this.v.rot = wHead; this.v.hand = vHand;
    if (this.calib) {
      this.calib.head.push(vHead); this.calib.rot.push(wHead);
      this.calib.hand.push({ v: vHand, tracked: handTracking });
    }

    const widen = this.still ? TIME.stillWiden : 1;
    const hz = (handTracking ? this.dz.handTracked : this.dz.hand) * widen;
    const mHead = sat(vHead, this.dz.head * widen, TIME.head[1]);
    const mRot = sat(wHead, this.dz.rot * widen, TIME.rot[1]) * TIME.rotWeight;
    const mHand = sat(vHand, hz, TIME.hand[1]);
    let m = Math.max(mHead, mRot, mHand);

    // 止水: once properly still, breathing and trembling do not move the world
    if (this.still) {
      // leaving needs the raw motion over the widened zone for 0.08 s in a row (a one-frame glitch is not enough)
      const rawOver = rawHand > hz || this.head.raw > this.dz.head * widen || mRot > 0;
      if (m > 0 && rawOver) this.exceedFor += dt; else this.exceedFor = 0;
      if (this.exceedFor >= TIME.stillExit) { this.still = false; this.zeroFor = 0; this.events.push('unstill'); }
      else m = 0;
    } else {
      this.exceedFor = 0;
      if (m === 0) {
        this.zeroFor += dt;
        if (this.zeroFor >= TIME.stillAfter) { this.still = true; this.events.push('still'); }
      } else this.zeroFor = 0;
    }
    this.m = m;

    const Tmin = input.broken ? TIME.brokenTmin : TIME.Tmin;
    let target = Tmin + (TIME.Tmax - Tmin) * Math.pow(m, TIME.exponent);
    if (this.intent > 0) { this.intent -= dt; target = Math.max(target, TIME.intentT); }
    if (input.exhale) target = Math.max(target, TIME.exhaleT);
    this.target = target;
    const tau = target > this.T ? TIME.tauUp : TIME.tauDown;
    this.T += (target - this.T) * ease(dt, tau);
    if (this.T < Tmin) this.T = Math.max(this.T, Tmin);
    if (this.realTime < this.capUntil) this.T = Math.min(this.T, this.cap);
    return this.T;
  }
}
