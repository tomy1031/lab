// js/car/ai.js — Rival drivers: follow the racing line, brake for corners like the player has to, pass and get passed
import { clamp } from '../engine/gesture-math.js';
import { lateralLimit, brakeLimit, CAR_LEN } from './physics.js';

// corner = share of the possible corner speed a driver dares, power = how much of the throttle is used on the straights
// wait = how much the leaders ease off when the player drops back, chase = how much the others push when the player runs away
const LEVEL = {
  rookie: { corner: 0.71, power: 0.61, wait: 0.16, chase: 0.12 },
  pro: { corner: 0.81, power: 0.80, wait: 0.13, chase: 0.06 },
  master: { corner: 0.89, power: 0.94, wait: 0.08, chase: 0.03 },
};
const PASS_GAP = 2.7; // m between car centres when going past

export class RacingAI {
  constructor(car, skill = 0.92, difficulty = 'pro') {
    this.car = car;
    this.level = LEVEL[difficulty] || LEVEL.pro;
    this.pace = 1 - (1 - skill) * 0.2; // the field spreads out a little, not a lot
    this.profile = null;
    this.offset = null;    // m beside the racing line right now
    this.passSide = 0;
    this.wander = Math.random() * 100;
    this.out = { steer: 0, throttle: 0, brake: 0, boost: false, drift: false };
  }

  computeInput(dt, spline, course, allCars, playerCar) {
    const c = this.car, o = this.out;
    if (!this.profile) {
      this.profile = spline.speedProfile(c.topSpeed * 1.3, (v, bank) => lateralLimit(c.spec, course, v, bank), brakeLimit(c.spec, course) * 0.85);
      this.lineD = spline.line.map((p) => p.d);
      this.lineK = spline.line.map((p) => p.k);
    }
    const half = spline.lookup(spline.widths, c.s) * 0.5 - 1.3;
    const v = Math.max(0, c.speed);

    // Hold the pack together without cheating: ease off far in front of the player, push a touch when far behind
    let pack = 1;
    if (playerCar && playerCar !== c) {
      const gap = c.totalDist - playerCar.totalDist;
      if (gap > 30) pack = 1 - clamp((gap - 30) / 220, 0, 1) * this.level.wait;
      else if (gap < -40) pack = 1 + clamp((-gap - 40) / 180, 0, 1) * this.level.chase;
    }

    const lineNow = spline.lookup(this.lineD, c.s);
    if (this.offset === null) this.offset = c.d - lineNow; // leave the grid straight, then ease onto the line
    this.wander += dt;
    let goal = Math.sin(this.wander * 0.5) * 0.35;
    let limit = Infinity;

    // The car right in front: go round it if there is room, else stay behind it. Cars alongside: leave them their space.
    let front = null, frontDs = 1e9;
    let lo = -half, hi = half;
    for (const other of allCars) {
      if (other === c) continue;
      let ds = other.s - c.s;
      if (ds < -spline.length * 0.5) ds += spline.length;
      if (ds > spline.length * 0.5) ds -= spline.length;
      if (Math.abs(ds) < CAR_LEN + 1.2) {
        if (other.d > c.d) hi = Math.min(hi, other.d - PASS_GAP * 0.9);
        else lo = Math.max(lo, other.d + PASS_GAP * 0.9);
      }
      const reach = 14 + Math.max(0, v - other.speed) * 1.6;
      if (ds > 1 && ds < reach && ds < frontDs && Math.abs(other.d - c.d) < 2.5) { front = other; frontDs = ds; }
    }
    if (front) {
      const roomR = half - front.d, roomL = front.d + half;
      if (!this.passSide || (this.passSide > 0 ? roomR : roomL) < PASS_GAP) {
        const ahead = spline.lookup(this.lineD, c.s + 50);
        this.passSide = roomR > PASS_GAP && (roomL < PASS_GAP || (Math.abs(roomR - roomL) < 3 ? ahead < front.d : roomR > roomL)) ? 1 : -1;
      }
      goal = front.d + this.passSide * PASS_GAP - lineNow;
      if (frontDs < CAR_LEN + 2.5 && Math.abs(front.d - c.d) < 1.9) limit = front.speed + (frontDs - CAR_LEN - 0.8) * 1.5;
    } else {
      this.passSide = 0;
    }
    this.offset += clamp(goal - this.offset, -3.2 * dt, 3.2 * dt);

    // Speed: the slowest point of the braking zone just ahead decides
    const offLine = Math.abs(c.d - lineNow);
    const dare = this.level.corner * this.pace * pack * (1 - Math.min(0.12, offLine * 0.014));
    const possible = Math.min(spline.lookup(this.profile, c.s + v * 0.05), spline.lookup(this.profile, c.s + v * 0.16));
    const want = Math.min(possible * dare, c.topSpeed * (0.5 + 0.5 * this.level.power) * this.pace * pack, limit);

    // Steering: the bend of the line itself, plus a pull back towards it
    const look = 7 + v * 0.38;
    const aim = clamp(clamp(spline.lookup(this.lineD, c.s + look) + this.offset, -half, half), Math.min(lo, half), Math.max(hi, -half));
    const heading = clamp(Math.atan2(aim - c.d, look) * 1.5, -0.4, 0.4);
    const yaw = spline.lookup(this.lineK, c.s + v * 0.06) * v + (heading - c.heading - this.lineSlope(spline, c.s) * 0.35) * 3.2;
    o.steer = clamp(yaw / Math.max(0.2, c.yawPerSteer || 1), -1, 1);

    const diff = want - v;
    o.brake = diff < -1.2 ? clamp(-diff / 7, 0.12, 1) : 0;
    o.throttle = o.brake ? 0 : diff > 1 ? this.level.power : 0.55;
    o.boost = this.level.corner > 0.85 && v > 42 && c.ers > 0.65 && possible > c.topSpeed && !!playerCar && c.totalDist < playerCar.totalDist + 10;
    return o;
  }

  lineSlope(spline, s) {
    return (spline.lookup(this.lineD, s + 4) - spline.lookup(this.lineD, s - 4)) / 8;
  }
}
