// js/race/race.js — Full 8-car Gran Turismo race manager: 5-light start sequence, slipstream, collisions, standings, lap times
import * as THREE from 'three';
import { AI_DRIVERS, getCarById } from '../data/cars.js';
import { buildCarModel } from '../car/model.js';
import { RaceCar, lateralLimit, brakeLimit, CAR_LEN, CAR_WID } from '../car/physics.js';
import { RacingAI } from '../car/ai.js';
import { clamp } from '../engine/gesture-math.js';
import { saveLap } from './records.js';

const _mid = new THREE.Vector3();
const _rival = { near: 0, pan: 0, rpm: 0, closing: 0 };

export class RaceManager {
  constructor(scene, audio, particles) {
    this.scene = scene;
    this.audio = audio;
    this.particles = particles;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.cars = [];
    this.ais = [];
    this.player = null;
    this.spline = null;
    this.course = null;
    this.startLights = [];

    this.state = 'idle'; // idle | countdown | racing | finished
    this.countdownTimer = 0;
    this.lightsLit = 0;
    this.raceTime = 0;
    this.totalLaps = 3;
    this.difficulty = 'pro';
    this.wrongWay = false;
    this.onFinish = null;
    this.onLapBanner = null;
  }

  clear() {
    while (this.group.children.length) {
      this.group.remove(this.group.children[0]);
    }
    this.cars = [];
    this.ais = [];
    this.player = null;
    this.state = 'idle';
  }

  setup({ spline, course, playerCarId, totalLaps = 3, difficulty = 'pro', startLights = [] }) {
    this.clear();
    this.spline = spline;
    this.course = course;
    this.totalLaps = totalLaps;
    this.difficulty = difficulty;
    this.startLights = startLights;
    this.raceTime = 0;
    this.countdownTimer = 0;
    this.lightsLit = 0;
    this.state = 'countdown';
    this.brakeNow = this.newBest = this.anyBest = false;
    this.beside = 0;

    const pSpec = getCarById(playerCarId);

    // Build 7 AI rivals + 1 Player (starting P6 on an 8-car staggered GT grid for exciting overtakes!)
    const gridOrder = [];
    const AI_NUMBERS = ['01', '12', '23', '44', '55', '77', '88'];
    for (let i = 0; i < 7; i++) {
      const drv = AI_DRIVERS[i];
      const spec = getCarById(drv.carId);
      const visual = buildCarModel(spec, { color: drv.color, accent: drv.accent }, AI_NUMBERS[i]);
      this.group.add(visual.root);
      const car = new RaceCar({
        id: `ai_${i}`,
        name: drv.name,
        team: drv.team,
        carSpec: spec,
        isPlayer: false,
        visual,
      });
      // Balance of performance: rivals' engines are pulled most of the way to the player's car, so any car can be raced
      car.topSpeed += (pSpec.topSpeed - car.topSpeed) * 0.65;
      car.accel += (pSpec.accel - car.accel) * 0.65;
      this.cars.push(car);
      this.ais.push(new RacingAI(car, drv.skill, difficulty));
      gridOrder.push(car);
    }

    // Player car
    const pVisual = buildCarModel(pSpec, null, '07');
    this.group.add(pVisual.root);
    this.player = new RaceCar({
      id: 'player',
      name: 'YOU',
      team: 'KHMER GT WORKS',
      carSpec: pSpec,
      isPlayer: true,
      visual: pVisual,
    });
    this.cars.push(this.player);
    // Insert player at grid slot 6 (index 5) so there are 5 cars ahead and 2 behind
    gridOrder.splice(5, 0, this.player);

    // Place cars on 2x4 staggered starting grid behind start line (s = 0)
    gridOrder.forEach((car, idx) => {
      const row = Math.floor(idx / 2);
      const col = idx % 2;
      const startS = spline.length - 12 - row * 10.5 - col * 3.5;
      const lateralD = col === 0 ? -3.4 : 3.4;
      car.placeOnGrid(spline, startS, lateralD);
      car.position = idx + 1;
    });

    // How fast this car can take every point of the racing line: drives the braking arrows on the road
    this.profile = spline.speedProfile(
      pSpec.topSpeed * 1.4, (v, bank) => lateralLimit(pSpec, course, v, bank), brakeLimit(pSpec, course) * 0.8
    );

    this.audio?.setCarProfile(pSpec);
    this.updateStartLights(0);
  }

  updateStartLights(count, green = false) {
    for (let i = 0; i < this.startLights.length; i++) {
      const mat = this.startLights[i];
      if (!mat) continue;
      if (green) {
        mat.emissive.set('#27f56b');
        mat.emissiveIntensity = 3.2;
      } else if (i < count) {
        mat.emissive.set('#ff1e2d');
        mat.emissiveIntensity = 3.0;
      } else {
        mat.emissive.set('#ff1e2d');
        mat.emissiveIntensity = 0.0;
      }
    }
  }

  update(dt, playerInput, paused = false) {
    if (paused || !this.player || !this.spline || this.state === 'idle') return;

    // 1. GT 5-Light Start Sequence (3.2 seconds)
    if (this.state === 'countdown') {
      this.countdownTimer += dt;
      const lit = Math.min(5, Math.floor(this.countdownTimer / 0.52) + 1);
      if (lit !== this.lightsLit && this.countdownTimer < 2.85) {
        this.lightsLit = lit;
        this.updateStartLights(lit, false);
        this.audio?.playBeep(440 + lit * 22, 0.12, 0.16);
      }
      if (this.countdownTimer >= 3.05) {
        this.state = 'racing';
        this.updateStartLights(5, true);
        this.audio?.playBeep(980, 0.32, 0.24);
        for (const c of this.cars) c.lapStartTime = 0;
        setTimeout(() => this.updateStartLights(0, false), 1400);
      }
    }

    const canMove = this.state === 'racing' || this.state === 'finished';
    if (this.state === 'racing') {
      this.raceTime += dt;
    }

    this._hitWait = Math.max(0, (this._hitWait || 0) - dt);

    // 2. Compute slipstream (drafting behind any car 5..34m ahead in same lane)
    for (const c of this.cars) {
      let bestDraft = 0;
      for (const other of this.cars) {
        if (other === c) continue;
        let ds = other.s - c.s;
        if (ds < -this.spline.length * 0.5) ds += this.spline.length;
        if (ds > this.spline.length * 0.5) ds -= this.spline.length;
        if (ds > 5 && ds < 34 && Math.abs(other.d - c.d) < 2.4 && c.speed > 30) {
          const factor = (1 - (ds - 5) / 29) * (1 - Math.abs(other.d - c.d) / 2.4);
          if (factor > bestDraft) bestDraft = factor;
        }
      }
      c.slipstream += (bestDraft - c.slipstream) * (1 - Math.exp(-6 * dt));
    }

    // 3. Step Player & AI cars
    const onLap = (car, isFinish) => {
      if (!car.isPlayer) return;
      this.newBest = car.lastLap > 0 && saveLap(this.course.id, car.lastLap, car.spec.id);
      this.anyBest ||= this.newBest;
      if (isFinish) {
        this.state = 'finished';
        this.audio?.playLapFanfare(true);
        this.onFinish?.(this.getStandings());
      } else {
        this.audio?.playLapFanfare(false);
        this.onLapBanner?.(car.lap, car.lastLap);
      }
    };

    const onCollision = (intensity, side) => this.hit(intensity, side);

    // Player runs on AI autopilot softly after crossing finish line for cinematic cool-down lap
    let pIn = playerInput;
    if (this.player.finished) {
      if (!this._cooldownAI) this._cooldownAI = new RacingAI(this.player, 0.72, 'rookie');
      pIn = this._cooldownAI.computeInput(dt, this.spline, this.course, this.cars, null);
    } else {
      this._cooldownAI = null;
    }

    this.player.step(dt, pIn, this.spline, this.course, {
      canMove,
      raceTime: this.raceTime,
      totalLaps: this.totalLaps,
      particles: this.particles,
      onLap,
      onCollision,
    });

    for (const ai of this.ais) {
      const inp = ai.computeInput(dt, this.spline, this.course, this.cars, this.player);
      ai.car.step(dt, inp, this.spline, this.course, {
        canMove,
        raceTime: this.raceTime,
        totalLaps: this.totalLaps,
        particles: this.particles,
        onLap: null,
        onCollision: null,
      });
    }

    // 4. Car-to-car contact
    if (canMove) this.resolveContacts(dt);

    // 5. Update live race standings
    const sorted = this.getStandings();
    sorted.forEach((c, idx) => {
      c.position = idx + 1;
    });

    // What the driver needs to know: too fast for the corner ahead, somebody alongside (1 left, 2 right)
    const me = this.player;
    this.brakeNow = this.state === 'racing' && this.difficulty !== 'master' && pIn.brake < 0.1 && me.speed > 20
      && me.speed > this.spline.lookup(this.profile, me.s + me.speed * 0.22) * 1.05;
    this.beside = 0;
    for (const c of this.cars) {
      if (c === me) continue;
      let ds = c.s - me.s;
      if (ds < -this.spline.length * 0.5) ds += this.spline.length;
      if (ds > this.spline.length * 0.5) ds -= this.spline.length;
      if (ds > -9 && ds < 3.5 && Math.abs(c.d - me.d) < 7) this.beside |= c.d < me.d ? 1 : 2;
      c.visual.setNear(c.worldPos.distanceToSquared(me.worldPos) < 3600);
    }

    // Wrong-way check
    this.wrongWay = this.player.speed < -2.5;

    // 6. Update GT engine audio for player car
    this.audio?.updateDriving({
      active: true,
      rpmNorm: this.player.rpmNorm,
      throttle: clamp(pIn.throttle || 0, 0, 1),
      speedRatio: clamp(Math.abs(this.player.speed) / this.player.spec.topSpeed, 0, 1.3),
      speed: Math.abs(this.player.speed),
      kerb: Math.abs(this.player.kerb),
      rough: this.player.offTrack ? 1 : 0,
      rival: canMove ? this.nearestRival() : null,
      slip: this.player.slip,
      gear: this.player.gear,
      boosting: this.player.boosting,
    });
  }

  // Cars are boxes on the road: whichever side overlaps least decides if it is a bump from behind or door to door.
  // Speeds are only swapped once per hit (like two real masses), so cars bounce off and slide along each other.
  resolveContacts(dt) {
    const half = this.spline.length * 0.5;
    const ease = 1 - Math.exp(-22 * dt);
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i], b = this.cars[j];
        let ds = b.s - a.s;
        if (ds < -half) ds += this.spline.length;
        if (ds > half) ds -= this.spline.length;
        const dd = b.d - a.d;
        const lapS = CAR_LEN - Math.abs(ds), lapD = CAR_WID - Math.abs(dd);
        if (lapS <= 0 || lapD <= 0) continue;

        const side = dd >= 0 ? 1 : -1; // b is to the right of a
        let hit = 0;
        if (lapD < 0.75 || lapD < lapS * 0.6) {
          a.d -= side * lapD * 0.5 * ease;
          b.d += side * lapD * 0.5 * ease;
          const closing = (a.latVel - b.latVel) * side;
          if (closing > 0) {
            const swap = closing * 0.7;
            a.latVel -= side * swap;
            b.latVel += side * swap;
            a.heading -= side * swap / Math.max(18, a.speed);
            b.heading += side * swap / Math.max(18, b.speed);
            hit = closing;
          }
          const rub = (b.speed - a.speed) * Math.min(1, 0.7 * dt); // paint on paint
          a.speed += rub;
          b.speed -= rub;
        } else {
          const back = ds >= 0 ? a : b, front = ds >= 0 ? b : a;
          const gap = lapS * 0.5 * ease;
          back.s = this.spline.wrapS(back.s - gap); back.totalDist -= gap;
          front.s = this.spline.wrapS(front.s + gap); front.totalDist += gap;
          const closing = back.speed - front.speed;
          if (closing > 0) {
            const swap = closing * 0.62;
            back.speed -= swap;
            front.speed += swap;
            hit = closing;
            // Nose slips off to the open side instead of sticking to the bumper
            const slip = Math.min(2.5, 0.4 + closing * 0.15) * (back === a ? -side : side);
            back.latVel += slip;
            back.heading += slip / Math.max(18, back.speed);
          }
        }

        if (hit > 0.8 && (a.isPlayer || b.isPlayer)) {
          const me = a.isPlayer ? a : b, other = me === a ? b : a;
          this.hit(clamp(0.15 + hit / 12, 0.2, 1), Math.abs(other.d - me.d) > 0.9 ? Math.sign(other.d - me.d) : 0);
          this.particles?.emitSpark(_mid.copy(a.worldPos).lerp(b.worldPos, 0.5), a.upDir, this.course.isCyber);
        }
      }
    }
  }

  // Closest other car, for the sound of it going past
  nearestRival() {
    let best = null, d2 = 45 * 45;
    for (const c of this.cars) {
      if (c === this.player) continue;
      const q = c.worldPos.distanceToSquared(this.player.worldPos);
      if (q < d2) { d2 = q; best = c; }
    }
    if (!best) return null;
    _mid.copy(best.worldPos).sub(this.player.worldPos);
    _rival.near = 1 - Math.sqrt(d2) / 45;
    _rival.pan = clamp(_mid.dot(this.player.rightDir) / 8, -1, 1);
    _rival.rpm = best.rpmNorm;
    _rival.closing = best.speed - this.player.speed;
    return _rival;
  }

  // A knock the player feels: side -1 left, 1 right, 0 straight on
  hit(intensity, side = 0) {
    if (this._hitWait > 0) return;
    this._hitWait = 0.12;
    this.audio?.playCollision(intensity);
    this.onHit?.(intensity, side);
  }

  getStandings() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalDist - a.totalDist;
    });
  }
}
