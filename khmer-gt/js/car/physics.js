// js/car/physics.js — Gran Turismo inspired vehicle physics: 6-speed gearbox, RPM, tire slip, slipstream, ERS boost, banking
import * as THREE from 'three';
import { clamp } from '../engine/gesture-math.js';

const GEAR_RATIOS = [0, 0.24, 0.40, 0.56, 0.72, 0.87, 1.04];
const LAT_GRIP = 25;      // m/s² the tyres hold sideways at grip 1.0
const BRAKE_SCALE = 0.7;  // share of brakeForce that reaches the road
const HALF_CAR = 0.95;    // centre to outer wheel (m)
export const CAR_LEN = 4.55;
export const CAR_WID = 2.0;

// What the car can do on this course; also feeds the driving line and the rivals (speedProfile)
export const lateralLimit = (spec, course, v, bank = 0) =>
  LAT_GRIP * spec.grip * course.gripMul * (1 + 0.55 * spec.downforce * (v / 76) ** 2) * (1 + bank * 1.2);
export const brakeLimit = (spec, course) => spec.brakeForce * BRAKE_SCALE * course.gripMul;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _back = new THREE.Vector3();
const _p = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);
const SMOKE = [0.8, 0.82, 0.85], SMOKE_CYBER = [0.15, 0.8, 0.95], DUST = [0.55, 0.42, 0.28];
const newFrame = () => ({
  pos: new THREE.Vector3(), tangent: new THREE.Vector3(), right: new THREE.Vector3(), normal: new THREE.Vector3(),
  width: 16, bank: 0, curvature: 0, kerbL: 0, kerbR: 0, s: 0,
});

export class RaceCar {
  constructor({ id, name, team, carSpec, isPlayer = false, visual }) {
    this.id = id;
    this.name = name;
    this.team = team;
    this.spec = carSpec;
    this.isPlayer = isPlayer;
    this.visual = visual;

    // Track-space state (guarantees rock-solid ground/banking adherence at 320 km/h)
    this.s = 0;            // arc length along spline (0..trackLen)
    this.d = 0;            // lateral offset from centerline (m)
    this.heading = 0;      // angle relative to track tangent (rad, + = right)
    this.speed = 0;        // forward speed (m/s)
    this.latVel = 0;       // lateral slip velocity (m/s)
    this.steerAngle = 0;
    this.wheelSpin = 0;

    // GT Telemetry
    this.gear = 1;
    this.rpm = 1400;
    this.rpmNorm = 0.18;
    this.ers = 1.0;        // 0..1 rechargeable overtake battery
    this.boosting = false;
    this.slipstream = 0;   // 0..1 draft bonus behind rival
    this.slip = 0;         // tire slip intensity (0..1)
    this.roll = 0;
    this.pitch = 0;
    this.offTrack = false;
    this.kerb = 0;         // 0..1 wheels on the kerb, + right side, - left side
    this.wallTime = 0;     // s until the engine pulls properly again after hitting the guardrail
    this._wallS = -99;     // where it last touched it
    this.braking = 0;
    this.stopped = 0;      // s spent standing on the brake
    this.topSpeed = carSpec.topSpeed; // rivals get theirs balanced against the player's car
    this.accel = carSpec.accel;

    // Race Progress
    this.lap = 1;
    this.totalDist = 0;
    this.lapStartTime = 0;
    this.bestLap = Infinity;
    this.lastLap = 0;
    this.finished = false;
    this.finishTime = 0;
    this.position = 1;

    this._frame = newFrame();
    this._frame2 = newFrame();

    // World transform cache
    this.worldPos = new THREE.Vector3();
    this.worldQuat = new THREE.Quaternion();
    this.forwardDir = new THREE.Vector3(0, 0, -1);
    this.rightDir = new THREE.Vector3(1, 0, 0);
    this.upDir = new THREE.Vector3(0, 1, 0);
  }

  placeOnGrid(spline, startS, lateralD) {
    this.s = spline.wrapS(startS);
    this.d = lateralD;
    this.heading = 0;
    this.speed = 0;
    this.latVel = 0;
    this.steerAngle = 0;
    this.gear = 1;
    this.rpm = 1600;
    this.rpmNorm = 0.2;
    this.ers = 1.0;
    this.boosting = false;
    this.slipstream = 0;
    this.slip = 0;
    this.roll = 0;
    this.pitch = 0;
    this.lap = 1;
    this.totalDist = startS - spline.length; // negative before crossing line initially
    if (this.totalDist > 0) this.totalDist -= spline.length;
    this.bestLap = Infinity;
    this.lastLap = 0;
    this.finished = false;
    this.finishTime = 0;
    this.syncTransform(spline);
  }

  step(dt, input, spline, course, { canMove = true, raceTime = 0, totalLaps = 3, particles = null, onLap = null, onCollision = null } = {}) {
    const sp = this.spec;
    const frame = spline.sampleAt(this.s, this._frame);

    // Pre-start revving on the grid
    if (!canMove) {
      const targetRpm = 0.2 + clamp(input.throttle, 0, 1) * 0.65;
      this.rpmNorm += (targetRpm - this.rpmNorm) * (1 - Math.exp(-8 * dt));
      this.rpm = Math.round(1100 + this.rpmNorm * (sp.audio.redline - 1100));
      this.braking = input.brake;
      this.visual.setVisualState({ steer: input.steer, wheelSpin: 0, brake: input.brake, roll: 0, pitch: 0, boost: false });
      return;
    }

    const throttle = clamp(input.throttle || 0, 0, 1);
    const brake = clamp(input.brake || 0, 0, 1);
    const steerIn = clamp(input.steer || 0, -1, 1);
    const driftHeld = !!input.drift;
    this.braking = brake;

    // ERS Overtake Boost management
    const wantBoost = !!input.boost && this.ers > 0.08 && throttle > 0.2;
    if (wantBoost) {
      this.boosting = true;
      this.ers = Math.max(0, this.ers - dt * 0.26);
    } else {
      this.boosting = false;
      // Harvest energy under braking + gentle passive regeneration
      const regen = brake > 0.2 && this.speed > 10 ? 0.18 * brake : 0.045;
      this.ers = Math.min(1, this.ers + dt * regen);
    }

    // What the wheels are on: road, kerb, or past it
    const halfW = frame.width * 0.5;
    const maxWall = halfW + 2.15;
    const kerbW = this.d > 0 ? frame.kerbR : frame.kerbL;
    const over = Math.abs(this.d) + HALF_CAR - halfW; // outer wheels past the white line (m)
    this.kerb = kerbW > 0.3 && over > 0.1 ? Math.sign(this.d) * clamp(over / 0.6, 0.35, 1) : 0;
    this.offTrack = over > Math.max(kerbW, 0.35) + HALF_CAR;
    const surfGrip = this.offTrack ? 0.72 : 1.0;

    // Top speed & aerodynamic drag + slipstream + ERS
    const boostMul = this.boosting ? sp.ersPower : 1.0;
    const draftMul = 1.0 + this.slipstream * 0.11;
    const maxV = this.topSpeed * boostMul * draftMul * (this.offTrack ? 0.78 : 1.0);

    // Forward acceleration & braking
    const speedRatio = clamp(this.speed / this.topSpeed, 0, 1.35);
    const accelCurve = 1.08 - 0.55 * clamp(speedRatio, 0, 1);
    this.wallTime = Math.max(0, this.wallTime - dt);
    const power = this.wallTime > 0 ? 0.25 : 1;
    let forwardAccel = throttle * this.accel * accelCurve * boostMul * draftMul * power;

    // Slope gravity effect (climb Bokor Mountain feels weighty, downhill flies!)
    const slope = frame.tangent.y;
    forwardAccel -= slope * 13.5;

    // Aerodynamic drag & rolling resistance
    forwardAccel -= 0.0019 * this.speed * Math.abs(this.speed) + 0.05 * this.speed;
    if (this.offTrack && this.speed > 14) forwardAccel -= 12;

    // Braking & reverse
    if (brake > 0.05) {
      if (this.speed > 1.2) {
        forwardAccel -= brake * brakeLimit(sp, course) * surfGrip;
        this.stopped = 0;
      } else if ((this.stopped += dt) > 0.7 || this.speed < -0.5) { // keep holding the brake to back up
        forwardAccel -= brake * 16;
      } else {
        this.speed = 0;
        forwardAccel = 0;
      }
    } else this.stopped = 0;

    // Steering asks for a turn; the tyres decide how much of it they give. Full lock always asks for a bit more than the
    // grip there is, so the car never snaps: too fast into a corner, it runs wide with screaming tyres.
    const steerSensitivity = 1.0 / (1.0 + Math.pow(Math.max(0, this.speed) / 48, 1.45));
    const absSpeed = Math.abs(this.speed);
    const hold = lateralLimit(sp, course, absSpeed, Math.abs(frame.bank)) * surfGrip * (1 - 0.18 * brake) * (driftHeld ? 1.08 : 1);
    const gripYaw = hold / Math.max(4, absSpeed);
    this.yawPerSteer = Math.min(sp.steerRate * (0.48 + 0.52 * steerSensitivity), gripYaw * 1.3);
    const steerReturning = Math.abs(steerIn) < Math.abs(this.steerAngle) || (steerIn * this.steerAngle < 0);
    this.steerAngle += (steerIn - this.steerAngle) * (1 - Math.exp(-(steerReturning ? 26 : 14) * dt));
    if (Math.abs(steerIn) < 0.01 && Math.abs(this.steerAngle) < 0.01) this.steerAngle = 0;

    const asked = this.steerAngle * this.yawPerSteer;
    const slide = clamp((Math.abs(asked) / gripYaw - 1) / 0.3, 0, 1); // 0 = rolling, 1 = scrubbing at full lock
    const yaw = Math.sign(asked) * Math.min(Math.abs(asked), gripYaw * (1 - 0.06 * slide));
    forwardAccel -= slide * 4.5 + (driftHeld ? Math.abs(this.steerAngle) * 5 : 0);
    this.speed = clamp(this.speed + forwardAccel * dt, -14, Math.max(maxV, this.speed - 22 * dt));

    // Yaw rate from steering
    const speedFactor = clamp(absSpeed / 14, 0, 1);
    const yawRate = yaw * speedFactor * (this.speed >= 0 ? 1 : -1);

    // Track curvature induces apparent heading change relative to spline tangent:
    // On a right turn (curvature > 0), going straight makes heading negative (drifting toward outside left).
    // The inside of a corner is the shorter way round, so the line you take matters.
    const ds = (this.speed * Math.cos(this.heading) * dt) / Math.max(0.5, 1 - frame.curvature * this.d);
    this.heading += yawRate * dt - frame.curvature * ds;

    // Crisp self-aligning stability on straights when steering is returned to center (prevents drifting in last-turned direction)
    this.heading = clamp(this.heading, -0.82, 0.82);
    if (Math.abs(steerIn) < 0.05 && Math.abs(this.speed) > 2) {
      // Only damp residual slip heading on near-straight segments; in curves curvature naturally pushes outward unless steered
      const straightness = clamp(1 - Math.abs(frame.curvature) * 180, 0.15, 1.0);
      this.heading *= Math.exp(-5.8 * straightness * dt);
      if (Math.abs(this.heading) < 0.002) this.heading = 0;
    }

    // Lateral velocity follows car heading according to tire grip; a shove from another car fades out the same way
    const latRate = (driftHeld ? 5 : 9.5) * surfGrip;
    this.latVel += (this.speed * Math.sin(this.heading) - this.latVel) * (1 - Math.exp(-latRate * dt));

    // Advance along track spline
    const prevS = this.s;
    this.s = spline.wrapS(this.s + ds);
    this.d += this.latVel * dt;
    this.totalDist += ds;

    // Guardrail: the hit costs what you drove into it with, then the car drags along while the rail turns it straight.
    // Turned over a moment, not in one frame: in VR you turn with it.
    if (Math.abs(this.d) > maxWall) {
      const side = Math.sign(this.d);
      const fresh = Math.abs(this._wallS - this.s) > 12;
      const hit = fresh ? Math.max(0, side * this.latVel) : 0;
      this.d = side * maxWall;
      this._wallS = this.s;
      if (side * this.heading > -0.04) this.heading += (-side * 0.05 - this.heading) * (1 - Math.exp(-6 * dt));
      this.latVel = -side * Math.min(2.2, hit * 0.2);
      this.speed *= Math.max(0.14, 1 - hit / 27 - (fresh ? 0.02 : 0)) * (1 - 0.45 * dt);
      this.wallTime = Math.max(this.wallTime, 0.3 + clamp((hit - 4) * 0.13, 0, 2.5)); // a hard crash leaves it limping
      if (onCollision && fresh && absSpeed > 8) onCollision(clamp(0.2 + hit / 14, 0.25, 1), side);
      if (particles && absSpeed > 15) {
        particles.emitSpark(_p.copy(this.worldPos).addScaledVector(this.rightDir, side), _dir.copy(this.rightDir).multiplyScalar(-side), course.isCyber);
      }
    }

    // Lap crossing detection (wrapped from near track.length to near 0)
    if (ds > 0 && prevS > spline.length * 0.78 && this.s < spline.length * 0.22 && this.totalDist > spline.length * 0.4) {
      const lapTime = raceTime - this.lapStartTime;
      if (lapTime > 10) {
        this.lastLap = lapTime;
        if (lapTime < this.bestLap) this.bestLap = lapTime;
      }
      this.lapStartTime = raceTime;
      if (this.lap >= totalLaps) {
        if (!this.finished) {
          this.finished = true;
          this.finishTime = raceTime;
          onLap?.(this, true);
        }
      } else {
        this.lap += 1;
        onLap?.(this, false);
      }
    }

    // 6-Speed Sequential Gearbox & Realistic RPM
    const absV = Math.max(0, this.speed);
    const vNorm = clamp(absV / this.topSpeed, 0, 1.25);
    let gear = 1;
    for (let g = 1; g <= 6; g++) {
      if (vNorm >= GEAR_RATIOS[g - 1] * 0.92) gear = g;
    }
    this.gear = this.speed < -0.5 ? 0 : gear; // 0 = Reverse
    const gMin = GEAR_RATIOS[Math.max(0, gear - 1)];
    const gMax = GEAR_RATIOS[Math.min(6, gear)];
    const inGear = clamp((vNorm - gMin * 0.72) / Math.max(0.08, gMax - gMin * 0.72), 0.12, 1.03);
    this.rpmNorm += (inGear - this.rpmNorm) * (1 - Math.exp(-14 * dt));
    this.rpm = Math.round(1200 + this.rpmNorm * (sp.audio.redline - 1200));

    // Tire slip & body suspension roll/pitch
    const latG = clamp((yaw * absV) / 26, -1.3, 1.3);
    const slipNow = clamp(Math.max(slide * 0.8, driftHeld ? 0.6 * Math.abs(this.steerAngle) : 0, brake > 0.7 && absV > 22 ? 0.34 : 0), 0, 1);
    this.slip += (slipNow - this.slip) * (1 - Math.exp(-12 * dt));
    const targetRoll = latG * 0.045;
    const targetPitch = clamp((throttle * 0.02 * (this.boosting ? 1.5 : 1)) - (brake * 0.034), -0.05, 0.05);
    this.roll += (targetRoll - this.roll) * (1 - Math.exp(-10 * dt));
    this.pitch += (targetPitch - this.pitch) * (1 - Math.exp(-10 * dt));

    // Sync 3D transform & emit tire smoke / boost flames
    this.syncTransform(spline);
    this.wheelSpin = (this.speed * dt) / 0.36;
    this.visual.setVisualState({
      steer: steerIn,
      wheelSpin: this.wheelSpin,
      brake,
      roll: this.roll,
      pitch: this.pitch,
      boost: this.boosting,
    });

    if (particles && absV > 14) {
      if (this.offTrack && Math.random() < 0.6) {
        _p.copy(this.worldPos).addScaledVector(this.forwardDir, -1.6);
        particles.emitSmoke(_p, _dir.copy(this.forwardDir).multiplyScalar(this.speed * 0.3), course.isCyber ? SMOKE_CYBER : DUST);
      } else if (this.slip > 0.36 && Math.random() < 0.45) {
        _p.copy(this.worldPos).addScaledVector(this.forwardDir, -1.5);
        particles.emitSmoke(_p, _dir.copy(this.forwardDir).multiplyScalar(this.speed * 0.3), course.isCyber ? SMOKE_CYBER : SMOKE);
      }
      if (this.boosting && Math.random() < 0.65) {
        _p.copy(this.worldPos).addScaledVector(this.forwardDir, -2.35).addScaledVector(this.upDir, 0.32);
        particles.emitBoostFlame(_p, _dir.copy(this.forwardDir).negate(), course.isCyber || sp.bodyStyle === 'cyber');
      }
    }
  }

  syncTransform(spline) {
    const f = spline.sampleAt(this.s, this._frame2);
    this.worldPos.copy(f.pos).addScaledVector(f.right, this.d).addScaledVector(f.normal, 0.04);

    // Orient car with road banking & slope, then rotate by local heading
    _m.makeBasis(f.right, f.normal, _back.copy(f.tangent).negate());
    this.worldQuat.setFromRotationMatrix(_m).multiply(_q.setFromAxisAngle(_UP, -this.heading));

    this.forwardDir.set(0, 0, -1).applyQuaternion(this.worldQuat).normalize();
    this.rightDir.set(1, 0, 0).applyQuaternion(this.worldQuat).normalize();
    this.upDir.set(0, 1, 0).applyQuaternion(this.worldQuat).normalize();

    this.visual.root.position.copy(this.worldPos);
    this.visual.root.quaternion.copy(this.worldQuat);
  }

  // Realistic displayed km/h (with subtle GT motorsport speed sensation factor)
  get kmh() {
    return Math.round(Math.abs(this.speed) * 3.85);
  }
}
