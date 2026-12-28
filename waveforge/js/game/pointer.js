// js/game/pointer.js — playing with one pointer, a mouse or a finger, instead of two controllers (pure).
//
// One cursor stands for both hands: whichever hand the next note belongs to reaches for the cursor, the other one waits.
// What is judged is what is seen: the weapon under the cursor is the line of sight through it, so a note is cut where
// it is on the screen, not where a hand would have to be in the room.
//   blade, staff     sweep the cursor through the note the way its arrow points; a slow or wrong stroke does nothing
//                    (WeaponState.soft), so the player can try again until the note has passed
//   hammer, fist     press while the note arrives under the cursor
//   blaster          press while the ring closes (the gun of the target under the cursor fires)
//   shield           carry it to the bolt; a press in the same moment pushes (better quality)
// Two notes at once are cleared together: the other hand follows the first.
//
// `kin` is what GameSession.update() judges; `hands` are the poses the player sees (XRRig.setOverride, WeaponKinematics).
import * as THREE from 'three';
import { DEFAULT_EYE_HEIGHT, DIR_VECTORS, HIT_Z, PUNCH, GUARD, SMASH, TIMING } from '../core/constants.js';
import { WEAPONS, normalizeLoadout, weaponForHand } from '../core/weapons.js';
import { makeState } from './kinematics.js';
import { quatNegZ, quatNegY } from './bot.js';
import { timingQuality } from './scoring.js';

/** The plane (z, m) on which the cursor's speed is measured, and how much faster than the cursor a blade counts. */
const PLANE_Z = -0.95, GAIN = 2;
/** The line of sight cuts between these two depths. */
const NEAR_Z = -0.35, FAR_Z = -2.6;
/** A press hits a note whose centre is this close (× its radius) to the line of sight. */
const REACH = 1.7;
const SWITCH = 0.07;            // s for a hand to reach the cursor or to go back
const STRIKE = 0.2;             // s of a visible blow
const VEL_TAU = 0.018;
const REST_X = 0.34;

const V = () => new THREE.Vector3();
const _a = V(), _b = V(), _c = V(), _dir = V(), _eye = V(), _tip = V(), _hand = V(), _axis = V(), _up = new THREE.Vector3(0, 0, -1);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const makePose = () => ({
  connected: true, position: V(), quaternion: new THREE.Quaternion(), aimPosition: V(), aimQuaternion: new THREE.Quaternion(),
  trigger: 0, triggerDown: false,
});

/** Distance from the point p to the ray (o, d unit). */
function rayDist(o, d, p) {
  _c.subVectors(p, o);
  const k = _c.dot(d);
  return Math.sqrt(Math.max(0, _c.lengthSq() - k * k));
}

export class PointerPlayer {
  /** @param {{session: object, loadout: object, eyeHeight?: number, bladeTiltDeg?: number}} opts */
  constructor({ session, loadout, eyeHeight = DEFAULT_EYE_HEIGHT, bladeTiltDeg = 0 }) {
    this.session = session;
    this.eye = eyeHeight;
    this.loadout = normalizeLoadout(loadout);
    this.weapons = [weaponForHand(this.loadout, 0), weaponForHand(this.loadout, 1)];
    this.staff = this.loadout.left === 'staff';
    this.hands = [makePose(), makePose()];
    this.kin = { hands: [makeState(0), makeState(1)] };
    for (let h = 0; h < 2; h++) {
      const s = this.kin.hands[h], w = WEAPONS[this.weapons[h]];
      s.weapon = w.id; s.kind = w.kind; s.soft = true;
      s.radius = w.kind === 'slash' ? 0.05 : w.id === 'hammer' ? w.geom.headRadius : w.geom.radius || 0;
      s.normal.set(0, 0, -1); s.prevNormal.set(0, 0, -1);
    }
    /** The hand that follows the cursor, and how far each has reached for it (0 at rest … 1). */
    this.lead = 1;
    this._k = [0, 0];
    this._blow = [null, null];                 // a visible blow { t, from, to }
    this._tips = [V(), V()];
    this._u = new THREE.Vector3(1, 0, 0);       // the staff's axis
    this._vel = V(); this._at = V(); this._was = V();
    this._jumps = -1; this._presses = null; this._pushed = 9;
    this._qTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), bladeTiltDeg * Math.PI / 180);
    this._qAim = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 40 * Math.PI / 180);
    this._twins = [];
    this._off = session.on('hit', (h) => this._onHit(h));
  }

  dispose() { this._off(); }

  /**
   * One frame, before session.update(now, dt, this.kin, head).
   * @param {number} now song time @param {number} dt
   * @param {{cursor:{x:number,y:number}, on:boolean, jumps:number, presses:number}} pointer js/xr/desktop.js
   * @param {THREE.PerspectiveCamera} camera
   */
  update(now, dt, pointer, camera) {
    for (let i = 0; i < this._twins.length; i++) { const w = this._twins[i]; this._clear(w.e, w.quality, w.err); }   // the other half of a double
    this._twins.length = 0;
    camera.updateMatrixWorld();
    _eye.setFromMatrixPosition(camera.matrixWorld);
    _dir.set(pointer.cursor.x, pointer.cursor.y, 0.5).unproject(camera).sub(_eye).normalize();
    const fresh = pointer.jumps !== this._jumps || !(dt > 1e-5);
    this._jumps = pointer.jumps;
    const pressed = this._presses !== null && pointer.presses !== this._presses;
    this._presses = pointer.presses;
    this._was.copy(this._at);
    this._sight(PLANE_Z, this._at);
    if (fresh) this._vel.set(0, 0, 0);
    else {
      _a.subVectors(this._at, this._was).multiplyScalar(GAIN / dt); _a.z = 0;
      this._vel.lerp(_a, 1 - Math.exp(-dt / VEL_TAU));
      if (_a.lengthSq() > this._vel.lengthSq()) this._vel.lerp(_a, 0.5);       // a flick starts at once
    }
    this._pushed = pressed ? 0 : this._pushed + dt;
    this._chooseHand(now);
    for (let h = 0; h < 2; h++) this._collider(h, fresh, pointer.on);
    if (pressed) this._press(now - dt * 0.5);
    this._poses(dt, pointer.on);
  }

  /** The point on the line of sight at depth z. */
  _sight(z, out) { return out.copy(_eye).addScaledVector(_dir, (z - _eye.z) / Math.min(-1e-3, _dir.z)); }

  _collider(h, fresh, on) {
    const s = this.kin.hands[h];
    s.prevBase.copy(s.base); s.prevTip.copy(s.tip); s.prevRayDir.copy(s.rayDir); s.prevRayOrigin.copy(s.rayOrigin);
    s.trigger = false;
    s.velocity.set(0, 0, 0); s.baseVelocity.set(0, 0, 0);
    switch (s.kind) {
      case 'slash':
        this._sight(NEAR_Z, s.base); this._sight(FAR_Z, s.tip);
        s.velocity.copy(this._vel); s.baseVelocity.copy(this._vel);
        break;
      case 'guard':
        this._sight(this._guardZ(h, fresh), s.tip); s.base.copy(s.tip);
        if (this._pushed < 0.15) s.velocity.z = -GUARD.bashSpeed;
        break;
      case 'shot':
        s.rayOrigin.copy(this.hands[h].aimPosition);
        this._sight(HIT_Z.shot, _a); s.rayDir.subVectors(_a, s.rayOrigin).normalize();
        s.tip.copy(s.rayOrigin); s.base.copy(s.rayOrigin);
        break;
      default:                                  // hammer, fist: beads are touched, notes wait for a press
        this._sight(HIT_Z[s.kind], s.tip); s.base.copy(s.tip);
    }
    s.speed = s.velocity.length();
    if (fresh || !s.active) { s.prevBase.copy(s.base); s.prevTip.copy(s.tip); s.prevRayDir.copy(s.rayDir); s.prevRayOrigin.copy(s.rayOrigin); }
    s.active = !!on;
  }

  /** How deep the shield stands: on the plane where bolts arrive — or, when a finger lands a little late, just behind the bolt. */
  _guardZ(h, fresh) {
    let z = HIT_Z.guard - 0.05;
    if (fresh) for (const e of this.session.entities) if (e.kind === 'guard' && e.type === 'note' && e.hand === h && e.state === 'active' && e.pos.z > z - 0.2 && e.pos.z < 0.2) z = Math.max(z, e.pos.z + 0.1);
    return z;
  }

  /** The hand of the next note leads; without one the last hand keeps the cursor. */
  _chooseHand(now) {
    let best = null;
    for (const e of this.session.entities) {
      if ((e.type !== 'note' && e.type !== 'bead') || e.state !== 'active' || e.timeToHit < -0.1 || e.timeToHit > 0.8) continue;
      if (!best || e.t < best.t || (e.t === best.t && e.hand === this.lead)) best = e;
    }
    if (best) this.lead = best.hand;
  }

  /** The button went down (song time `time`): the hammer falls, the fist goes, the gun fires. */
  _press(time) {
    let best = null, score = Infinity;
    for (const e of this.session.entities) {
      if (e.type !== 'note' || e.state !== 'active' || e.kind === 'slash' || e.kind === 'guard') continue;
      const err = Math.abs(time - e.t);
      if (err > TIMING.window) continue;
      const d = rayDist(_eye, _dir, e.pos) / (e.radius * (e.kind === 'shot' ? 2.4 : REACH));
      if (d <= 1 && err + 0.1 * d < score) { best = e; score = err + 0.1 * d; }
    }
    if (best) this.lead = best.hand;
    const h = this.lead, kind = this.kin.hands[h].kind;
    if (kind === 'shot') this.kin.hands[h].trigger = true;       // the session finds the target in the aim cone
    else if (kind === 'smash' || kind === 'punch') {
      if (best) {
        const err = time - best.t, d = rayDist(_eye, _dir, best.pos) / (best.radius * REACH);
        this._clear(best, 0.55 * timingQuality(Math.abs(err)) + 0.45 * (1 - 0.6 * d * d), err);
      } else { this._sight(HIT_Z[kind], _b); this._swing(h, _b, 8); }
    }
  }

  /** Clear a note without a sweep and show the blow. */
  _clear(e, quality, err) {
    if (e.state !== 'active') return;
    const slash = e.kind === 'slash', d = DIR_VECTORS[e.dir] || DIR_VECTORS[8];
    if (e.kind === 'smash') _a.set(0, -SMASH.fullSpeed, 0);
    else if (e.dir >= 8 && !slash) _a.set(0, 0, -PUNCH.fullSpeed);
    else if (e.dir >= 8) _a.set(0, -5, 0);
    else _a.set(d[0] * 5, d[1] * 5, slash ? 0 : -1);
    this._swing(e.hand, e.pos, e.dir);
    const normal = slash ? new THREE.Vector3(-_a.y, _a.x, 0).normalize() : null;
    this.session.clear(e, clamp(quality, 0, 1), err, _a, normal, clamp(quality, 0.3, 1));
  }

  _onHit(h) {
    // the note's twin: the other hand's note at the same moment
    for (const e of this.session.entities) {
      if (e.type === 'note' && e !== h.entity && e.state === 'active' && e.hand !== h.entity.hand && Math.abs(e.t - h.entity.t) < 0.02) {
        this._twins.push({ e, quality: h.quality, err: h.timingError });
        break;
      }
    }
  }

  /** Start the visible blow of hand h at the point p. */
  _swing(h, p, dir) {
    const kind = this.kin.hands[h].kind, z = Math.max(p.z, HIT_Z[kind] - 0.25), b = { t: 0, from: V(), to: new THREE.Vector3(p.x, p.y, z) };
    if (kind === 'smash') { b.from.copy(b.to).add(_c.set(0, 0.55, 0.3)); b.to.y -= 0.12; }
    else if (kind === 'punch') { const d = DIR_VECTORS[dir] || DIR_VECTORS[8]; b.from.copy(b.to).add(_c.set(-d[0] * 0.4, -d[1] * 0.4, dir >= 8 ? 0.35 : 0.1)); }
    else { const d = dir < 8 ? DIR_VECTORS[dir] : [0, -1]; b.from.copy(b.to).add(_c.set(-d[0] * 0.5, -d[1] * 0.5, 0)); b.to.add(_c.set(d[0] * 0.5, d[1] * 0.5, 0)); }
    this._blow[h] = b;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // what the player sees
  // ---------------------------------------------------------------------------------------------------------------

  _poses(dt, on) {
    const eye = this.eye;
    for (let h = 0; h < 2; h++) {
      const kind = this.kin.hands[h].kind, side = h ? 1 : -1, blow = this._blow[h];
      const want = blow || (on && (h === this.lead || kind === 'shot')) ? 1 : 0;
      this._k[h] = clamp(this._k[h] + (want ? dt : -dt) / SWITCH, 0, 1);
      const tip = this._tips[h];
      // at rest: low at the side, pointing up the track
      if (kind === 'slash') tip.set(side * (REST_X + 0.12), eye - 0.28, -1.1);
      else if (kind === 'smash') tip.set(side * (REST_X + 0.2), eye - 0.34, -0.4);
      else tip.set(side * REST_X, eye - 0.42, -0.35);
      if (blow) {
        blow.t += dt;
        _tip.lerpVectors(blow.from, blow.to, ease(blow.t / (STRIKE * 0.45)));
        if (blow.t > STRIKE) this._blow[h] = null;
      } else {
        this._sight(kind === 'slash' ? PLANE_Z : HIT_Z[kind] === HIT_Z.shot ? PLANE_Z : HIT_Z[kind], _tip);
        if (kind === 'smash') _tip.add(_c.set(side * 0.16, 0.44, 0.12));                    // raised over the cursor, ready to fall
        else if (kind === 'punch') _tip.lerp(tip, 0.45);
      }
      tip.lerp(_tip, ease(this._k[h]));
    }
    if (this.staff) { this._staffPose(dt); return; }
    for (let h = 0; h < 2; h++) this._handPose(h);
  }

  _handPose(h) {
    const p = this.hands[h], tip = this._tips[h], side = h ? 1 : -1, eye = this.eye;
    switch (this.weapons[h]) {
      case 'gauntlet': case 'shield': {
        const c = WEAPONS[this.weapons[h]].geom.center;
        quatNegY(_up.set(0, 0, -1), p.quaternion);
        p.position.set(c[0], c[1], c[2]).applyQuaternion(p.quaternion).negate().add(tip);
        break;
      }
      case 'blaster':
        p.aimPosition.set(side * 0.3, eye - 0.3, -0.35);
        this._sight(HIT_Z.shot, _a); _axis.subVectors(_a, p.aimPosition).normalize();
        quatNegZ(_axis, p.aimQuaternion);
        p.position.copy(p.aimPosition);
        p.quaternion.copy(p.aimQuaternion).multiply(this._qAim);
        return;
      default: {                                  // blade, hammer: from the shoulder's side to the point
        const L = this.weapons[h] === 'hammer' ? WEAPONS.hammer.geom.headCenter : 0.95;
        _hand.set(side * 0.24 + 0.42 * (tip.x - side * 0.24), eye - 0.42 + 0.4 * (tip.y - (eye - 0.42)), -0.12);
        _axis.subVectors(tip, _hand).normalize();
        p.position.copy(tip).addScaledVector(_axis, -L);
        quatNegZ(_axis, p.quaternion).multiply(this._qTilt);
      }
    }
    p.aimPosition.copy(p.position); p.aimQuaternion.copy(p.quaternion);
  }

  /** One rod: the end of the leading hand goes to its point, the other end swings behind. */
  _staffPose(dt) {
    const h = this._blow[1 - this.lead] && !this._blow[this.lead] ? 1 - this.lead : this.lead, tip = this._tips[h];
    _hand.set(0.2 * tip.x, this.eye - 0.4 + 0.2 * (tip.y - this.eye + 0.4), -0.42);
    _axis.subVectors(tip, _hand).normalize();
    if (h === 0) _axis.negate();
    if (_axis.dot(this._u) < -0.95) this._u.y += 0.3;                            // not through itself
    this._u.lerp(_axis, 1 - Math.exp(-dt / 0.03)).normalize();
    const R = this.hands[1], L = this.hands[0];
    R.position.copy(_hand).addScaledVector(this._u, 0.25);
    L.position.copy(_hand).addScaledVector(this._u, -0.25);
    quatNegZ(this._u, R.quaternion); quatNegZ(_b.copy(this._u).negate(), L.quaternion);
    for (const p of this.hands) { p.aimPosition.copy(p.position); p.aimQuaternion.copy(p.quaternion); }
  }
}
