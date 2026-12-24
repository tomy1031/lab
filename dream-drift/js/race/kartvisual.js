// race/kartvisual.js — how a kart moves on screen: standing on its springs, leaning, squatting and diving, the drift
// angle, tricks, the four ways of being hit, wheels that keep to the road, growing and shrinking, and the status looks.
// Everything here is for the eye only: the physics (race/kart.js) never reads it back.
// The body is a mass on springs. Forces push it (cornering, braking, landings, bumps, rough ground) and it answers a
// moment later with a little overshoot — light karts quickly and bouncily, heavy ones slowly and calmly.
import * as THREE from 'three';
import { clamp, damp, hsl, linearOut, smoothstep } from '../engine/util.js';
import { buildKart, animateDriver } from './characters.js';
import { TUNE } from './tune.js';

const _f = new THREE.Vector3(), _x = new THREE.Vector3(), _n = new THREE.Vector3(), _mat = new THREE.Matrix4();
const UPV = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const CM = 0.85; // height of the point flips turn about

// a spring towards a target, solved exactly for any time step (so it feels the same at 30, 60 and 144 Hz and never
// blows up). hz: how fast; zeta: 1 = no overshoot, 0.4 = a lively one
export class Spring {
  constructor(hz = 3, zeta = 0.5, x = 0) { this.w = hz * TAU; this.z = zeta; this.x = x; this.v = 0; }
  step(target, dt) {
    const { w, z } = this, e = this.x - target;
    if (z >= 0.999) {
      const j = this.v + w * e, q = Math.exp(-w * dt);
      this.x = target + (e + j * dt) * q; this.v = (this.v - w * j * dt) * q;
    } else {
      const wd = w * Math.sqrt(1 - z * z), q = Math.exp(-z * w * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt);
      const b = (this.v + z * w * e) / wd;
      this.x = target + q * (e * c + b * s);
      this.v = q * (this.v * c - (z * w * b + wd * e) * s);
    }
    return this.x;
  }
  set(x) { this.x = x; this.v = 0; return x; }
}

const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const easeOut = (u, p = 2.2) => 1 - (1 - clamp(u, 0, 1)) ** p;

export class KartVisual {
  constructor(k) {
    this.k = k;
    const rig = this.rig = buildKart(k.char, { noWheel: k.vrSeat });
    rig.visual.rotation.order = 'YXZ'; // turn, then pitch, then roll: flips stay flips whatever the drift angle
    const heavy = clamp((k.weight - 0.8) / 0.6, 0, 1), q = 1 - 0.32 * heavy; // 0 light … 1 heavy
    this.heavy = heavy; this.soft = 1.18 - 0.36 * heavy; // how far the body moves
    this.yaw = new Spring(2.1 * q, 0.6); this.roll = new Spring(2.5 * q, 0.42); this.pitch = new Spring(2.7 * q, 0.44);
    this.heave = new Spring(3.1 * q, 0.36); this.squash = new Spring(4.4 * q, 0.34); this.size = new Spring(2.5, 0.42, 1);
    this.flatS = new Spring(5, 0.3, 1);
    this.wheelY = [0, 1, 2, 3].map(() => new Spring(7, 0.5));
    // what carries each wheel (the wheel itself only spins): its resting height is where the suspension works from
    this.carriers = rig.wheels.map((w, i) => (i < 2 && rig.pivots[i]) || (w.parent && w.parent !== rig.chassis && w.parent.children.length === 1 ? w.parent : w));
    this.rest = this.carriers.map((c) => c.position.y);
    this.at = this.carriers.map((c) => [c.position.x, c.position.z]);
    this.wheelSpin = [0, 0, 0, 0];
    this.dist = 0; this.t = (k.index || 0) * 1.7; this.lastSpeed = 0; this.accLong = 0; this.groundV = 0; this.lastY = null;
    this.stop = 0; this.wasAir = false; this.flash = 0; this.driftWas = false; this.boostWas = 0; this.steerA = 0;
    this.pose = { yaw: 0, roll: 0, pitch: 0, heave: 0, lat: 0, long: 0, flip: 0 }; // for the driver's animation and the effects
    this.shieldMesh = null; this.cometMesh = null; this.safe = 0;
    this.look = { rainbow: 0, ghost: 0, flash: 0 };
  }

  // after being put somewhere else: no leftovers from before
  reset() {
    for (const s of [this.yaw, this.roll, this.pitch, this.heave, this.squash]) s.set(0);
    this.lastY = null; this.accLong = 0; this.lastSpeed = this.k.speed; this.stop = 0; this.wasAir = false;
  }

  sync(dt, track) {
    const k = this.k, rig = this.rig, L = k.loc;
    this.ground(dt, L);
    if (dt <= 0) return;
    this.t += dt; k.joltT += dt; this.dist += Math.abs(k.speed) * dt;
    // hit-stop: a big knock freezes the body in its most extreme pose for a moment (the kart itself moves on)
    if (this.stop > 0) { this.stop -= dt; this.wheels(dt, true); this.status(dt); return; }
    this.body(dt);
    this.wheels(dt, false);
    this.status(dt);
  }

  // where the kart stands and which way is up
  ground(dt, L) {
    const k = this.k, rig = this.rig;
    rig.root.position.copy(k.pos);
    if (L.ux !== undefined) {
      _n.set(L.ux, L.uy, L.uz);
      if (k.air) _n.lerp(UPV, 0.5);
      if (dt > 0) k.normal.lerp(_n, 1 - Math.exp(-12 * dt)).normalize(); else k.normal.copy(_n);
    }
    // up a ramp the nose points up it
    this.rampPitch = dt > 0 ? damp(this.rampPitch || 0, k.air ? 0 : k.rampSlope, 16, dt) : 0;
    _f.set(Math.sin(k.heading), 0, Math.cos(k.heading));
    _f.addScaledVector(k.normal, -_f.dot(k.normal)).normalize();
    if (this.rampPitch > 0.001) _f.addScaledVector(k.normal, this.rampPitch).normalize();
    _x.crossVectors(k.normal, _f).normalize();
    _n.crossVectors(_f, _x);
    _mat.makeBasis(_x, _n, _f);
    rig.root.quaternion.setFromRotationMatrix(_mat);
  }

  body(dt) {
    const k = this.k, rig = this.rig, vr = k.vrSeat, soft = this.soft, sp01 = clamp(Math.abs(k.speed) / k.maxSpeed, 0, 1.4);

    // ---- forces
    const acc = clamp((k.speed - this.lastSpeed) / dt, -60, 60); this.lastSpeed = k.speed;
    this.accLong = damp(this.accLong, acc, 14, dt);
    this.steerA = damp(this.steerA, k.steer, 14, dt);
    const lat = clamp((k.speed * k.yawRate) / 34, -1.1, 1.1); // cornering, + = turning right
    const drifting = k.drift.active, dd = k.drift.dir;
    // up and down along the road: crests lift the body, dips press it down
    let bounce = 0;
    if (!k.air) {
      const y = k.pos.y, gv = this.lastY === null ? 0 : clamp((y - this.lastY) / dt, -14, 14);
      const sm = damp(this.groundV, gv, 16, dt);
      bounce = clamp((sm - this.groundV) / dt, -40, 40); this.groundV = sm; this.lastY = y;
    } else { this.lastY = null; this.groundV = 0; }

    // ---- impulses
    if (drifting && !this.driftWas) { this.roll.v += -dd * 1.5 * soft; this.yaw.v += -dd * 1.2; } // thrown into the slide
    if (!drifting && this.driftWas && !k.air) { this.yaw.v += this.driftDir * 2.0; this.roll.v += this.driftDir * 1.1; } // and snapping straight again
    this.driftWas = drifting; if (drifting) this.driftDir = dd;
    if (k.boostT < this.boostWas) { this.pitch.v -= 2.6 * soft; this.heave.v -= 0.9; this.squash.v += 1.5; } // a boost squats the tail and stretches the body
    this.boostWas = k.boostT;
    if (this.wasAir && !k.air) { // landing: the harder, the deeper
      const v = clamp(k.landV, 0, 16);
      this.heave.v -= v * 0.34 * soft; this.squash.v += -v * 0.3; this.pitch.v += v * 0.05;
    } else if (!this.wasAir && k.air) { this.heave.v += k.airKind === 'hop' ? 1.5 : 1.0; this.squash.v += k.airKind === 'jump' ? 4.5 : 1.7; } // springs stretch as it leaves the ground
    this.wasAir = k.air;
    if (k.joltT <= dt * 1.01) { // a knock from a kart or a wall: rocks and twists
      const j = k.jolt;
      this.roll.v += k.joltSide * j * 4.6 * soft; this.yaw.v += k.joltSide * j * 3.0; this.squash.v -= 1.6 * j;
      if (j > 0.75 && !vr) this.stop = 0.045;
    }
    if (k.hitT <= dt * 1.01 && k.hitKind && k.hitT > 0) { this.stop = vr ? 0 : 0.055; this.squash.v -= 5; this.flash = 1; }

    // ---- where the springs want to be
    const crouch = k.jumpCharge; // the charged jump winds up: down, and trembling
    const jw = k.air ? 0 : 1;
    const angle = drifting ? -dd * clamp(TUNE.driftAngle + TUNE.driftAngleSteer * k.driftSteer, 0.05, 0.9) * smoothstep(0, 0.35, k.driftBlend) : 0;
    this.yaw.step(angle - this.steerA * 0.07 * sp01 * jw, dt);
    this.roll.step((-lat * 0.105 - (drifting ? dd * 0.115 : 0) + (k.air ? this.steerA * 0.08 : 0)) * soft * TUNE.bodyRoll, dt);
    const dive = k.brake > 0.1 && k.speed > 2 ? 0.075 * k.brake * clamp(sp01 * 1.6, 0, 1) : 0;
    const climb = k.air && k.airKind !== 'hit' ? clamp(-Math.atan2(k.vy, Math.max(9, k.speed)) * 0.55, -0.3, 0.26) : 0;
    this.pitch.step((-clamp(this.accLong / 26, -1, 1) * 0.055 - (k.boost > 0 ? 0.045 : 0) + dive) * soft * TUNE.bodyRoll + climb, dt);
    this.heave.step(-clamp(bounce, -30, 30) * 0.0035 * soft - crouch * 0.13 - (k.boost > 0 && !k.air ? 0.03 : 0) + (k.air ? 0.07 : 0), dt);
    this.squash.step(crouch * -0.1 + (k.boost > 0 ? 0.045 * Math.exp(-k.boostT * 3) : 0), dt);
    k.squash = damp(k.squash, 0, 12, dt); // (kept for others to read; the spring above does the moving)

    // ---- small shakes: rough ground (by distance, so it is the ground and not a buzz), the engine, a wound-up jump
    const r = k.rough * clamp(sp01 * 1.5, 0, 1), s = this.dist;
    let shY = r * 0.034 * (Math.sin(s * 2.1) + 0.7 * Math.sin(s * 3.7 + 1)), shR = r * 0.026 * Math.sin(s * 1.7 + 2), shP = r * 0.022 * Math.sin(s * 2.6);
    const idle = clamp(1 - sp01 * 4, 0, 1) * (0.35 + 0.65 * k.rev);
    shY += idle * 0.0055 * Math.sin(this.t * 41); shR += idle * 0.007 * Math.sin(this.t * 33);
    if (crouch > 0) { shR += crouch * 0.012 * Math.sin(this.t * 58); shY += crouch * 0.007 * Math.sin(this.t * 71); }

    // ---- hits and tricks: whole turns about the middle of the kart
    let spinY = 0, flipP = 0, flipR = 0;
    if (!vr) {
      const u = k.hitT, sd = k.hitSide || 1;
      if (k.spin > 0) {
        if (k.hitKind === 'spin') { spinY = sd * 2 * TAU * easeOut(u / 1.1, 2); flipR = sd * 0.16 * Math.sin(Math.PI * clamp(u / 1.1, 0, 1)); }
        else if (k.hitKind === 'tumble') { flipR = sd * TAU * easeOut(u / 0.98, 1.6); spinY = sd * 0.5 * Math.sin(Math.PI * clamp(u / 1.35, 0, 1)); flipP = 0.35 * Math.sin(Math.PI * clamp(u / 0.95, 0, 1)); }
        else if (k.hitKind === 'launch') { flipP = -TAU * ease(u / 1.42); spinY = sd * TAU * ease(u / 1.62); flipR = sd * 0.3 * Math.sin(Math.PI * clamp(u / 1.4, 0, 1)); }
      }
      if (k.trick) {
        const e = ease(k.trickT / k.trickDur), arc = Math.sin(Math.PI * clamp(k.trickT / k.trickDur, 0, 1)), d = k.trickDir;
        if (k.trick === 1) { spinY += -d * TAU * e; flipP += -0.34 * arc; flipR += -d * 0.22 * arc; }
        else if (k.trick === 2) { flipR += d * TAU * e; spinY += -d * 0.35 * arc; }
        else { flipP += -TAU * e; }
      }
    }

    // ---- put together
    const damped = vr ? 0.16 : 1; // in the headset the kart around you only breathes
    const yaw = vr ? 0 : this.yaw.x + spinY, pitch = (this.pitch.x + shP) * damped + flipP, roll = (this.roll.x + shR) * damped + flipR;
    const hv = clamp(this.heave.x, -0.2, 0.16) * (vr ? 0.25 : 1) + shY;
    const v = rig.visual;
    v.rotation.set(pitch, yaw, roll);
    // flips turn about the kart's middle, not about the road under it
    const oy = CM * (1 - Math.cos(flipR) * Math.cos(flipP)), ox = CM * Math.sin(flipR), oz = -CM * Math.cos(flipR) * Math.sin(flipP);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    v.position.set(ox * cy + oz * sy, oy + hv, -ox * sy + oz * cy);
    // squash and stretch; flattened like a pancake; tiny and giant
    const flat = this.flatS.step(k.flat > 0.1 && !vr ? 0.24 : 1, dt);
    const sq = clamp(this.squash.x, -0.3, 0.24) * (vr ? 0.2 : 1);
    const wide = 1 / Math.sqrt(1 + sq);
    const fy = Math.max(0.16, flat), fx = 1 + (1 - Math.min(1, flat)) * 0.34;
    v.scale.set(wide * fx, (1 + sq) * fy, wide * fx);
    const size = this.size.step(vr ? 1 : k.express > 0 ? 1 : k.giant > 0 ? 1.8 : k.tiny > 0 ? 0.5 : 1, dt);
    rig.root.scale.setScalar(Math.max(0.3, size));

    const P = this.pose;
    P.yaw = yaw; P.roll = this.roll.x; P.pitch = this.pitch.x; P.heave = hv; P.lat = lat; P.long = this.accLong; P.flip = Math.abs(flipP) + Math.abs(flipR) + Math.abs(spinY);
    this.tilt = [hv, this.roll.x * damped + shR * damped, this.pitch.x * damped + shP * damped];

    // the driver: leans into the corner while the body leans out, back under power, forward under braking.
    // Newer rigs move their driver themselves (rig.ownsDriver) from the pose above
    if (!rig.ownsDriver) {
      this.lean = damp(this.lean || 0, this.steerA * 0.2 + (drifting ? dd * 0.2 : 0), 7, dt);
      rig.driver.rotation.z = this.lean;
      rig.driver.rotation.x = damp(rig.driver.rotation.x, k.boost > 0 ? -0.13 : dive * 1.4, 6, dt);
    }
    if (rig.anim && rig.driver.visible) animateDriver(rig, k, dt);
  }

  // the wheels stay on the road while the body moves over them, as far as the springs let them; they roll, slip under
  // power, lock under braking, and the front ones steer (against the slide in a drift)
  wheels(dt, frozen) {
    const k = this.k, rig = this.rig, [hv, roll, pitch] = this.tilt || [0, 0, 0];
    const r = k.rough * clamp(Math.abs(k.speed) / 14, 0, 1), s = this.dist, vr = k.vrSeat;
    for (let i = 0; i < 4; i++) {
      const c = this.carriers[i], [x, z] = this.at[i];
      const lift = hv + x * Math.sin(roll) - z * Math.sin(pitch); // how far the body has carried this corner up
      const bump = r * 0.045 * Math.max(0, Math.sin(s * 2.4 + i * 1.9) + 0.4 * Math.sin(s * 5.3 + i));
      const want = k.air ? -0.1 : clamp(-lift + bump, -0.11, 0.12);
      if (!frozen) c.position.y = this.rest[i] + this.wheelY[i].step(want, dt) * (vr ? 0.4 : 1);
      // rolling. Very fast spokes would seem to stand still or run backwards on screen, so the turning levels off
      const R = rig.wheelR?.[i] || 0.42;
      let w = k.speed / R;
      if (i >= 2 && k.boost > 0 && !k.air) w *= 1.25;
      if (i < 2 && k.brake > 0.5 && k.speed > 4) w *= 0.25;
      if (i >= 2 && Math.abs(k.speed) < 1 && k.rev > 0.5 && !k.air) w += k.rev * 10; // burning rubber on the grid
      this.wheelSpin[i] = damp(this.wheelSpin[i], w, 18, dt);
      const a = Math.abs(this.wheelSpin[i]);
      if (!frozen) rig.wheels[i].rotation.x += (Math.sign(this.wheelSpin[i]) * Math.min(a, 26 + a * 0.12) * dt) % TAU;
    }
    // front wheels: into the corner, or pointing where the kart slides to
    const slide = k.drift.active || Math.abs(this.yaw.x) > 0.12;
    const st = slide && !vr ? clamp(-this.yaw.x * 0.85 - k.steer * 0.2, -0.62, 0.62) : -k.steer * 0.42;
    for (const p of rig.pivots) p.rotation.y = damp(p.rotation.y, st, 14, dt);
    if (rig.car?.steer && !k.vrSeat) rig.car.steer.rotation.z = damp(rig.car.steer.rotation.z, clamp(st * 2.4, -1.3, 1.3), 12, dt);
  }

  // shadow, see-through, rainbow, flashes, bubbles
  status(dt) {
    const k = this.k, rig = this.rig, L = k.loc;
    // blob shadow stays on the ground while airborne
    const sz = rig.root.scale.x || 1, h = Math.max(0, k.pos.y - (L.y ?? k.pos.y) - (k.rampLift || 0));
    rig.blob.position.y = -h / sz + 0.05;
    const bs = 1 / (1 + h * 0.22);
    rig.blob.scale.set(bs, 1, bs);
    if (rig.blob.material) rig.blob.material.opacity = (k.ghost > 0 ? 0.35 : 1) * clamp(1.15 - h * 0.14, 0.25, 1);
    // invulnerable after a hit or a respawn: a soft light pulse that fades out (switching the kart on and off flickers)
    k.blinkOn = true;
    rig.visual.visible = !k.camHide;
    if (k.respawnT !== undefined && k.respawnT < 1) { if (k.respawnT === 0) this.flash = 1; k.respawnT += dt; }
    this.flash = damp(this.flash, 0, 7, dt);
    const lk = this.look, was = lk.rainbow + lk.ghost + lk.flash;
    lk.rainbow = damp(lk.rainbow, k.comet > 0 ? 1 : 0, k.comet > 0 ? 14 : 5, dt);
    lk.ghost = damp(lk.ghost, k.ghost > 0 ? 1 : 0, 8, dt);
    const safe = k.invuln > 0 && k.spin <= 0 && k.flat <= 0 && k.shield <= 0 && !k.untouchable && !k.vrSeat && KartVisual.auras;
    this.safe = damp(this.safe || 0, safe ? Math.min(1, k.invuln / 0.5) : 0, 8, dt);
    lk.flash = Math.max(this.flash * (k.vrSeat ? 0.2 : 0.8), this.safe * (0.2 + 0.12 * Math.sin(this.t * 8)));
    if (lk.flash < 0.01) lk.flash = 0;
    if (lk.rainbow < 0.004) lk.rainbow = 0;
    if (lk.ghost < 0.004) lk.ghost = 0;
    if (was || lk.rainbow || lk.ghost || lk.flash) rig.look?.(lk);
    if (!KartVisual.auras) return;
    // simple auras, for as long as the effects do not draw their own (race.js switches them off then)
    if (k.shield > 0 && !this.shieldMesh) this.shieldMesh = makeShield(rig.root);
    if (this.shieldMesh) {
      this.shieldMesh.visible = k.shield > 0;
      if (k.shield > 0) { this.shieldMesh.rotation.y += dt; this.shieldMesh.material.uniforms.t.value += dt; }
    }
    if (k.comet > 0 && !this.cometMesh) this.cometMesh = makeGlow(rig.root);
    if (this.cometMesh) {
      this.cometMesh.visible = k.comet > 0;
      if (k.comet > 0) this.cometMesh.material.color.copy(hsl(this.t * 1.6, 1, 0.6)).multiplyScalar(1.6);
    }
  }
}
KartVisual.auras = true;

function makeShield(root) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float t; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); float bands = 0.5 + 0.5*sin(vP.y*6.0 + t*4.0);
        vec3 c = mix(vec3(0.3,0.9,1.0), vec3(0.8,0.5,1.0), bands);
        gl_FragColor = vec4(c * 1.6, f * 0.85 + 0.06); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  linearOut(mat);
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.75, 24, 16), mat);
  m.position.y = 1.0; m.scale.set(1, 0.85, 1.15);
  root.add(m);
  return m;
}
function makeGlow(root) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.position.y = 0.9; m.scale.set(1, 0.8, 1.3);
  root.add(m);
  return m;
}
