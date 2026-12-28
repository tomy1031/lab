// js/game/kinematics.js — where the weapons are in the world, computed every frame from the hand poses (pure).
//
// Geometry (WEAPONS[id].geom, metres in grip space):
//   blade    axis = grip −Z rotated by bladeTiltDeg about grip +X (a positive tilt moves the tip towards grip −Y), i.e. the
//            local direction (0, −sin tilt, −cos tilt); base = grip + axis·start, tip = grip + axis·(start + length)
//   hammer   same axis; base = grip, tip = centre of the head = grip + axis·headCenter
//   gauntlet base = tip = fist sphere centre          shield  base = tip = disc centre, `normal` = outward face normal
//   blaster  AIM pose: rayOrigin = tip = base = muzzle, rayDir = aim −Z
//   staff    world space from both grips: C = midpoint, u = left grip → right grip (the right grip's −Z when the hands are
//            closer than minHands). hands[1] = right blade C + u·handle … C + u·halfLength, hands[0] = the left one.
//            With one hand tracked: C = that grip, u = its −Z.
//
// Besides the WeaponState of js/core/types.js every state carries a few extra fields for the swept collision:
// `baseVelocity` (smoothed velocity of `base`), `prevNormal`, `prevRayOrigin`, `prevRayDir`, `fresh` (true on a frame
// with no motion history: first frame, after reset(), on (re)connect, or when dt is 0 — then prev* = current and the
// velocities are zero, so nothing is swept).

import * as THREE from 'three';
import { WEAPONS, normalizeLoadout, weaponForHand } from '../core/weapons.js';

/** Time constant (s) of the velocity smoothing: about three frames at 72–90 Hz, one frame at 30 Hz. */
const VEL_TAU = 0.022;
/** Instantaneous speeds above this (m/s) are tracking glitches or clamped-dt spikes and are cut down to it. */
const MAX_SPEED = 40;

const _v = new THREE.Vector3();
const _axis = new THREE.Vector3();

/** A fresh WeaponState (js/core/types.js). */
export function makeState(index) {
  return {
    index, weapon: 'blade', kind: 'slash', active: false,
    base: new THREE.Vector3(), tip: new THREE.Vector3(),
    prevBase: new THREE.Vector3(), prevTip: new THREE.Vector3(),
    velocity: new THREE.Vector3(), baseVelocity: new THREE.Vector3(), speed: 0,
    radius: WEAPONS.blade.geom.radius,
    normal: new THREE.Vector3(0, 0, -1), prevNormal: new THREE.Vector3(0, 0, -1),
    rayOrigin: new THREE.Vector3(), rayDir: new THREE.Vector3(0, 0, -1),
    prevRayOrigin: new THREE.Vector3(), prevRayDir: new THREE.Vector3(0, 0, -1),
    trigger: false, fresh: true,
    _live: false, _samples: 0,
  };
}

function colliderRadius(weapon) {
  const g = WEAPONS[weapon].geom;
  switch (weapon) {
    case 'hammer': return g.headRadius;
    case 'blaster': return 0;
    default: return g.radius;
  }
}

/** Remember the current pose as the previous one. */
function shift(s) {
  s.prevBase.copy(s.base); s.prevTip.copy(s.tip); s.prevNormal.copy(s.normal);
  s.prevRayOrigin.copy(s.rayOrigin); s.prevRayDir.copy(s.rayDir);
}

function smooth(vel, cur, prev, dt, k) {
  _v.subVectors(cur, prev).divideScalar(dt);
  const l = _v.length();
  if (l > MAX_SPEED) _v.multiplyScalar(MAX_SPEED / l);
  vel.lerp(_v, k);
}

/** Close the update of one state: velocities, or a fresh start when there is no usable history. */
function finish(s, dt) {
  if (!s._live || !(dt > 1e-5)) {
    shift(s);
    s.velocity.set(0, 0, 0); s.baseVelocity.set(0, 0, 0); s.speed = 0;
    s._samples = 0; s.fresh = true;
  } else {
    // exponential smoothing weighted by time: a tiny dt adds little, so jitter cannot blow the speed up
    const k = s._samples === 0 ? 1 : 1 - Math.exp(-dt / VEL_TAU);
    smooth(s.velocity, s.tip, s.prevTip, dt, k);
    smooth(s.baseVelocity, s.base, s.prevBase, dt, k);
    s.speed = s.velocity.length();
    s._samples++; s.fresh = false;
  }
  s._live = true; s.active = true;
}

/** The hand is not tracked: keep the last pose, stop all motion. */
function drop(s) {
  shift(s);
  s.velocity.set(0, 0, 0); s.baseVelocity.set(0, 0, 0); s.speed = 0;
  s.active = false; s.trigger = false; s.fresh = true;
  s._live = false; s._samples = 0;
}

/** Turns the two hand poses into world-space weapon colliders with motion history. */
export class WeaponKinematics {
  constructor() {
    /** @type {[object, object]} WeaponState per hand (0 = left, 1 = right); the objects are reused every frame */
    this.hands = [makeState(0), makeState(1)];
    /** Only meaningful with the staff loadout: centre and unit axis (left grip → right grip) of the rod. */
    this.staff = { active: false, center: new THREE.Vector3(), axis: new THREE.Vector3(1, 0, 0) };
    this.loadout = { left: 'blade', right: 'blade' };
    /** Blade tilt (degrees) used by the last update. */
    this.bladeTiltDeg = 0;
    this._isStaff = false;
    this._staffMode = 0;
    this.setLoadout(this.loadout);
  }

  /**
   * Choose the weapons. Forgets the motion history.
   * @param {{left: string, right: string}} loadout
   */
  setLoadout(loadout) {
    const l = normalizeLoadout(loadout);
    this.loadout = l;
    this._isStaff = l.left === 'staff';
    for (let i = 0; i < 2; i++) {
      const s = this.hands[i];
      s.weapon = weaponForHand(l, i);
      s.kind = WEAPONS[s.weapon].kind;
      s.radius = colliderRadius(s.weapon);
    }
    this.reset();
  }

  /** Forget the motion history (after a pause, a teleport of the rig …): the next update sweeps nothing. */
  reset() {
    for (let i = 0; i < 2; i++) {
      const s = this.hands[i];
      s._live = false; s._samples = 0; s.fresh = true; s.trigger = false;
      s.velocity.set(0, 0, 0); s.baseVelocity.set(0, 0, 0); s.speed = 0;
      shift(s);
    }
    this._staffMode = 0;
  }

  /**
   * Compute the weapon states for this frame.
   * @param {number} dt seconds since the previous update (0 → no sweep, zero velocity)
   * @param {Array<{connected:boolean, position:THREE.Vector3, quaternion:THREE.Quaternion, aimPosition?:THREE.Vector3,
   *   aimQuaternion?:THREE.Quaternion, triggerDown?:boolean}>} hands [left, right]
   * @param {{bladeTiltDeg?: number}} [opts]
   */
  update(dt, hands, opts) {
    const tiltDeg = (opts && Number.isFinite(opts.bladeTiltDeg)) ? opts.bladeTiltDeg : 0;
    this.bladeTiltDeg = tiltDeg;
    if (this._isStaff) { this._updateStaff(dt, hands); return; }
    this.staff.active = false;
    const tilt = tiltDeg * Math.PI / 180;
    for (let i = 0; i < 2; i++) this._updateHand(this.hands[i], hands ? hands[i] : null, dt, tilt);
  }

  _updateHand(s, hand, dt, tilt) {
    if (!hand || !hand.connected) { drop(s); return; }
    shift(s);
    const g = WEAPONS[s.weapon].geom;
    const p = hand.position, q = hand.quaternion;
    switch (s.weapon) {
      case 'hammer':
        _axis.set(0, -Math.sin(tilt), -Math.cos(tilt)).applyQuaternion(q);
        s.base.copy(p);
        s.tip.copy(p).addScaledVector(_axis, g.headCenter);
        break;
      case 'gauntlet':
        s.tip.set(g.center[0], g.center[1], g.center[2]).applyQuaternion(q).add(p);
        s.base.copy(s.tip);
        break;
      case 'shield':
        s.tip.set(g.center[0], g.center[1], g.center[2]).applyQuaternion(q).add(p);
        s.base.copy(s.tip);
        s.normal.set(g.normal[0], g.normal[1], g.normal[2]).applyQuaternion(q).normalize();
        break;
      case 'blaster': {
        const ap = hand.aimPosition || p, aq = hand.aimQuaternion || q;
        s.rayDir.set(0, 0, -1).applyQuaternion(aq).normalize();
        s.rayOrigin.set(g.muzzle[0], g.muzzle[1], g.muzzle[2]).applyQuaternion(aq).add(ap);
        s.tip.copy(s.rayOrigin);
        s.base.copy(s.rayOrigin);
        break;
      }
      default: // blade
        _axis.set(0, -Math.sin(tilt), -Math.cos(tilt)).applyQuaternion(q);
        s.base.copy(p).addScaledVector(_axis, g.start);
        s.tip.copy(p).addScaledVector(_axis, g.start + g.length);
    }
    s.trigger = !!hand.triggerDown;
    finish(s, dt);
  }

  _updateStaff(dt, hands) {
    const L = hands ? hands[0] : null, R = hands ? hands[1] : null;
    const lc = !!(L && L.connected), rc = !!(R && R.connected);
    const left = this.hands[0], right = this.hands[1];
    const mode = (lc ? 1 : 0) | (rc ? 2 : 0);
    if (mode === 0) { drop(left); drop(right); this.staff.active = false; this._staffMode = 0; return; }
    if (mode !== this._staffMode) { left._live = false; right._live = false; this._staffMode = mode; } // the rod jumps
    shift(left); shift(right);
    const g = WEAPONS.staff.geom;
    const C = this.staff.center, u = this.staff.axis;
    if (mode === 3) {
      C.addVectors(L.position, R.position).multiplyScalar(0.5);
      u.subVectors(R.position, L.position);
      const d = u.length();
      if (d < g.minHands) u.set(0, 0, -1).applyQuaternion(R.quaternion).normalize(); else u.multiplyScalar(1 / d);
    } else {
      const h = rc ? R : L;
      C.copy(h.position);
      u.set(0, 0, -1).applyQuaternion(h.quaternion).normalize();
    }
    this.staff.active = true;
    right.base.copy(C).addScaledVector(u, g.handle);
    right.tip.copy(C).addScaledVector(u, g.halfLength);
    left.base.copy(C).addScaledVector(u, -g.handle);
    left.tip.copy(C).addScaledVector(u, -g.halfLength);
    left.trigger = false; right.trigger = false;
    finish(left, dt); finish(right, dt);
  }
}
