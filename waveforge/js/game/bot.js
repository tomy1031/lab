// js/game/bot.js — a perfect but plausible player (pure). It drives the demo mode and the tests, and a chart that
// the Bot clears is physically playable.
//
// Every note becomes a STROKE: the weapon's working point runs along a straight line through the note with a smooth
// speed profile (rest → cosine ramp → constant speed through the contact → cosine ramp → rest). The stroke is timed
// so that the FIRST CONTACT (what the game judges and the player hears) falls on note.t; the working point reaches
// the centre a few milliseconds later. Between strokes the hand glides (minimum jerk) from the end of one stroke to
// the start of the next and waits there; with nothing to do for a while it returns to a rest pose outside the lanes.
// All motion is a function of song time, so the Bot plays the same at any update rate.
//
//   blade    the blade points from the hand at the note; the wrist turns it through the lane line, the hand follows a little
//   hammer   the head passes through the note; the shaft swings from "up and back" to "down and forward"
//   gauntlet the fist travels along the required direction (forward, sideways for hooks, up for uppercuts)
//   shield   carried to the bolt's lane, face forward, pushed into the bolt
//   blaster  aims at the next target ahead of time and pulls the trigger in the update that contains note.t
//   staff    one rigid rod, grips 0.5 m apart; the rod turns about its centre so that the correct end cuts
//   head     leans out of side walls and ducks under top walls; the hands keep working
//
// Output: hands[0|1] look like HandInput (connected, position, quaternion, aimPosition, aimQuaternion, trigger,
// triggerDown, triggerUp, triggerHeld) — exactly what WeaponKinematics.update() and XRRig.setOverride() take.

import * as THREE from 'three';
import { laneX, laneY, shotX, shotY, HIT_Z, RADIUS, DIR_VECTORS, DEFAULT_EYE_HEIGHT } from '../core/constants.js';
import { WEAPONS, normalizeLoadout, weaponForHand } from '../core/weapons.js';
import { sortedByTime } from './scoring.js';

/** Hands never move faster than this (m/s); a chart that needs more is not playable. */
export const MAX_HAND_SPEED = 12;
/** The first contact is aimed this much (s) before note.t when the exact compensation would cramp the arm. */
const EARLY = 0.012;
const GRIP_HALF = 0.25;        // staff: each grip this far from the centre of the rod
const REST_GAP = 1.1;          // s without work before a weapon returns to its rest pose
const HOLD = 0.04;             // s a blaster stays on its target after the shot
const AIM_AHEAD = 0.1;         // s a blaster is on its target before the shot
const MODEL = { swing: 0, push: 1, staff: 2, staff2: 3 };

const V = () => new THREE.Vector3();
const _m = new THREE.Matrix4();
const _x = V(), _y = V(), _z = V(), _t = V(), _p1 = V(), _p2 = V();
const _pos = V(), _axis = V(), _pa = V(), _pb = V();
const _q = new THREE.Quaternion();

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smoother = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

function makeHand(index) {
  return {
    index, connected: true,
    position: V(), quaternion: new THREE.Quaternion(), aimPosition: V(), aimQuaternion: new THREE.Quaternion(),
    trigger: 0, triggerDown: false, triggerUp: false, triggerHeld: false,
    squeeze: 0, squeezeDown: false, squeezeHeld: false, stick: { x: 0, y: 0 }, stickDown: false,
    aDown: false, aHeld: false, bDown: false, bHeld: false, pulse() {},
  };
}

/** Quaternion whose −Z axis is `dir` and whose +X axis is as close to world +X as possible. */
function quatNegZ(dir, out) {
  _z.copy(dir).negate();
  _x.set(1, 0, 0).addScaledVector(_z, -_z.x);
  if (_x.lengthSq() < 0.02) _x.set(0, 1, 0).addScaledVector(_z, -_z.y);
  _x.normalize();
  _y.crossVectors(_z, _x);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** Quaternion whose −Y axis (knuckles / shield face) is `dir`, with −Z (towards the thumb) as close to up as possible. */
function quatNegY(dir, out) {
  _y.copy(dir).negate();
  _z.set(0, -1, 0).addScaledVector(_y, _y.y);
  if (_z.lengthSq() < 0.02) _z.set(0, 0, 1).addScaledVector(_y, -_y.z);
  _z.normalize();
  _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** Spherical interpolation of unit vectors (goes around a perpendicular when they are opposite). */
function slerpDir(a, b, w, out) {
  const d = a.dot(b);
  if (d > 0.9995) return out.lerpVectors(a, b, w).normalize();
  if (d < -0.999) {
    _t.set(0, 0, 1).cross(a);
    if (_t.lengthSq() < 1e-4) _t.set(0, 1, 0).cross(a);
    _t.normalize();
    const ang = Math.PI * w;
    return out.copy(a).multiplyScalar(Math.cos(ang)).addScaledVector(_t, Math.sin(ang));
  }
  const th = Math.acos(d), s = Math.sin(th);
  const ka = Math.sin((1 - w) * th) / s, kb = Math.sin(w * th) / s;
  return out.set(a.x * ka + b.x * kb, a.y * ka + b.y * kb, a.z * ka + b.z * kb);
}

/** Signed distance along the stroke line at x seconds from the centre pass (0 there, speed v around it). */
function strokeS(st, x) {
  if (x <= 0) {
    const c = st.cPre, y = -x / c;
    if (y <= st.Tc) return -st.v * c * y;
    let z = y - st.Tc; if (z > st.Ta) z = st.Ta;
    return -st.v * c * (st.Tc + 0.5 * z + st.Ta / (2 * Math.PI) * Math.sin(Math.PI * z / st.Ta));
  }
  const c = st.cPost, y = x / c;
  if (y <= st.Tc2) return st.v * c * y;
  let z = y - st.Tc2; if (z > st.Td) z = st.Td;
  return st.v * c * (st.Tc2 + 0.5 * z + st.Td / (2 * Math.PI) * Math.sin(Math.PI * z / st.Td));
}

/** Pose of a stroke at distance s: swing → grip position + weapon axis; push → collider centre + facing; staff → centre + axis. */
function strokePose(st, s, pos, axis) {
  switch (st.model) {
    case MODEL.swing:
      axis.copy(st.aN).multiplyScalar(st.rho).addScaledVector(st.d, (1 - st.kappa) * s).normalize();
      pos.copy(st.P).addScaledVector(st.d, s).addScaledVector(axis, -st.rho);
      break;
    case MODEL.push:
      pos.copy(st.P).addScaledVector(st.d, s);
      axis.copy(st.aN);
      break;
    case MODEL.staff:
      pos.copy(st.Cn).addScaledVector(st.d, st.kappa * s);
      axis.copy(st.P).addScaledVector(st.d, s).sub(pos).normalize().multiplyScalar(st.sigma);
      break;
    default: // both ends cut at once: the rod is the line through the two working points
      _p1.copy(st.P).addScaledVector(st.d, s);
      _p2.copy(st.P2).addScaledVector(st.d2, s);
      axis.subVectors(_p1, _p2).normalize();
      pos.addVectors(_p1, _p2).multiplyScalar(0.5);
  }
}

function newStroke(model, t, tc, v, Ta, Tc, Tc2, Td) {
  return {
    model, t, tc, v, Ta, Tc, Tc2, Td, cPre: 1, cPost: 1, t0: 0, t1: 0, trans: 0.2,
    P: V(), d: V(), aN: V(), rho: 0, kappa: 0, Cn: V(), sigma: 1, P2: V(), d2: V(),
    startPos: V(), startAxis: V(), endPos: V(), endAxis: V(),
  };
}

/** Squeeze strokes that are too close in time, then fix their time span, end poses and the glide before each. */
function finalize(strokes, minC) {
  strokes.sort((a, b) => a.tc - b.tc);
  for (let i = 0; i + 1 < strokes.length; i++) {
    const a = strokes[i], b = strokes[i + 1];
    const need = a.Tc2 + a.Td + b.Tc + b.Ta + 0.03;
    const avail = b.tc - a.tc;
    if (need > avail) { const c = Math.max(minC, avail / need); a.cPost = c; b.cPre = c; }
  }
  for (let i = 0; i < strokes.length; i++) {
    const st = strokes[i];
    st.t0 = st.tc - st.cPre * (st.Tc + st.Ta);
    st.t1 = st.tc + st.cPost * (st.Tc2 + st.Td);
    strokePose(st, strokeS(st, st.t0 - st.tc), st.startPos, st.startAxis);
    strokePose(st, strokeS(st, st.t1 - st.tc), st.endPos, st.endAxis);
    if (i > 0) {
      const p = strokes[i - 1];
      const dist = st.startPos.distanceTo(p.endPos) + 0.4 * st.startAxis.distanceTo(p.endAxis);
      st.trans = clamp(dist / 2.2, 0.1, 0.32);
    }
  }
  return strokes;
}

function blend(pa, aa, pb, ab, w, pos, axis) {
  pos.lerpVectors(pa, pb, w);
  slerpDir(aa, ab, w, axis);
}

/** Pose of an actor (a hand or the staff) at song time `time`. */
function actorPose(actor, time, pos, axis) {
  const S = actor.strokes, n = S.length;
  const rp = actor.restPos, ra = actor.restAxis;
  if (n === 0) { pos.copy(rp); axis.copy(ra); return; }
  let i = actor.idx;
  if (i > n) i = n;
  while (i > 0 && S[i - 1].t1 >= time) i--;       // the clock went back
  while (i < n && S[i].t1 < time) i++;
  actor.idx = i;
  if (i < n && time >= S[i].t0) { strokePose(S[i], strokeS(S[i], time - S[i].tc), pos, axis); return; }
  if (i === 0) {                                    // before the first stroke
    const w = S[0].t0;
    blend(rp, ra, S[0].startPos, S[0].startAxis, smoother((time - (w - 0.45)) / 0.35), pos, axis);
  } else if (i === n) {                             // after the last
    const p = S[n - 1];
    blend(p.endPos, p.endAxis, rp, ra, smoother((time - p.t1) / 0.35), pos, axis);
  } else {
    const p = S[i - 1], st = S[i];
    const e = p.t1, w = st.t0, gap = w - e;
    if (gap > REST_GAP) {
      if (time < e + 0.35) blend(p.endPos, p.endAxis, rp, ra, smoother((time - e) / 0.35), pos, axis);
      else blend(rp, ra, st.startPos, st.startAxis, smoother((time - (w - 0.45)) / 0.35), pos, axis);
    } else {
      const tr = Math.min(gap, st.trans);
      blend(p.endPos, p.endAxis, st.startPos, st.startAxis, smoother((time - e) / tr), pos, axis);
    }
  }
}

/** A perfect player. */
export class Bot {
  /**
   * @param {{chart: object, eyeHeight?: number, speedScale?: number, bladeTiltDeg?: number}} opts
   */
  constructor(opts) {
    const chart = opts.chart;
    this.chart = chart;
    this.eyeHeight = opts.eyeHeight > 0 ? opts.eyeHeight : DEFAULT_EYE_HEIGHT;
    this.speedScale = opts.speedScale > 0 ? opts.speedScale : 1;
    this.bladeTiltDeg = Number.isFinite(opts.bladeTiltDeg) ? opts.bladeTiltDeg : 0;
    this.loadout = normalizeLoadout(chart.loadout);
    this.speed = (chart.speed > 0 ? chart.speed : 11) * this.speedScale;
    /** @type {[object, object]} HandInput-like, reused every update */
    this.hands = [makeHand(0), makeHand(1)];
    /** World position of the head. */
    this.head = { position: new THREE.Vector3(0, this.eyeHeight, 0) };

    this._qTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.bladeTiltDeg * Math.PI / 180);
    this._qAimToGrip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 40 * Math.PI / 180);
    this._notes = sortedByTime(chart.notes);
    this._beads = sortedByTime(chart.beads);
    this._walls = sortedByTime(chart.walls);
    this._wallStart = 0;
    this._last = null;
    this._actors = [];
    if (this.loadout.left === 'staff') this._actors.push(this._buildStaff());
    else { this._actors.push(this._buildHand(0)); this._actors.push(this._buildHand(1)); }
    this.update(-1000, 0);
    this._last = null;
  }

  /**
   * Move to songTime. Works at any update rate; the trigger goes down in the update whose interval contains a
   * target's time.
   * @param {number} songTime seconds
   * @param {number} dt seconds since the last update (only used for the very first trigger interval)
   */
  update(songTime, dt) {
    const now = songTime;
    const jump = this._last === null || now < this._last || now - this._last > 0.25;
    const from = jump ? now - Math.max(0, dt || 0) : this._last;
    const maxStep = jump ? Infinity : MAX_HAND_SPEED * (now - this._last);
    for (let k = 0; k < this._actors.length; k++) {
      const a = this._actors[k];
      if (a.type === 'aim') this._outAim(a, now, from);
      else {
        actorPose(a, now, _pos, _axis);
        if (a.type === 'staff') this._outStaff(_pos, _axis, maxStep);
        else if (a.type === 'swing') this._outSwing(a, _pos, _axis, maxStep);
        else this._outPush(a, _pos, _axis, maxStep);
      }
    }
    this._moveHead(now);
    this._last = now;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // outputs
  // ---------------------------------------------------------------------------------------------------------------

  _setPos(hand, target, maxStep) {
    const p = hand.position;
    const d = p.distanceTo(target);
    if (d > maxStep && d > 1e-9) p.lerp(target, maxStep / d); else p.copy(target);
    hand.aimPosition.copy(p);
  }

  _outSwing(a, pos, axis, maxStep) {
    const hand = this.hands[a.hand];
    quatNegZ(axis, hand.quaternion).multiply(this._qTilt);
    hand.aimQuaternion.copy(hand.quaternion);
    this._setPos(hand, pos, maxStep);
  }

  _outPush(a, centre, axis, maxStep) {
    const hand = this.hands[a.hand];
    quatNegY(axis, hand.quaternion);
    hand.aimQuaternion.copy(hand.quaternion);
    const c = WEAPONS[a.weapon].geom.center;
    _pa.set(c[0], c[1], c[2]).applyQuaternion(hand.quaternion);
    _pb.subVectors(centre, _pa);
    this._setPos(hand, _pb, maxStep);
  }

  _outStaff(centre, axis, maxStep) {
    const L = this.hands[0], R = this.hands[1];
    _pa.copy(centre).addScaledVector(axis, GRIP_HALF);
    this._setPos(R, _pa, maxStep);
    _pb.copy(centre).addScaledVector(axis, -GRIP_HALF);
    this._setPos(L, _pb, maxStep);
    quatNegZ(axis, R.quaternion); R.aimQuaternion.copy(R.quaternion);
    _t.copy(axis).negate();
    _pa.copy(_t);
    quatNegZ(_pa, L.quaternion); L.aimQuaternion.copy(L.quaternion);
  }

  _outAim(a, now, from) {
    const hand = this.hands[a.hand];
    const T = a.targets, n = T.length;
    let i = a.idx;
    if (i > n) i = n;
    while (i > 0 && T[i - 1].t + HOLD >= now) i--;
    while (i < n && T[i].t + HOLD < now) i++;
    a.idx = i;
    const pos = a.restPos;
    const fromDir = i > 0 ? _pa.subVectors(T[i - 1].pos, pos).normalize() : _pa.copy(a.restAxis);
    if (i < n) {
      const k = T[i];
      const prevEnd = i > 0 ? T[i - 1].t + HOLD : -Infinity;
      let b = k.t - AIM_AHEAD, s = Math.max(prevEnd, b - 0.4);
      if (b - s < 0.06) { s = prevEnd; b = k.t - Math.min(AIM_AHEAD, 0.4 * (k.t - prevEnd)); }
      _pb.subVectors(k.pos, pos).normalize();
      slerpDir(fromDir, _pb, now >= b ? 1 : smoother((now - s) / (b - s)), _axis);
    } else if (n > 0) {
      slerpDir(fromDir, a.restAxis, smoother((now - (T[n - 1].t + HOLD)) / 0.5), _axis);
    } else _axis.copy(a.restAxis);
    hand.position.copy(pos);
    hand.aimPosition.copy(pos);
    quatNegZ(_axis, hand.aimQuaternion);
    hand.quaternion.copy(hand.aimQuaternion).multiply(this._qAimToGrip);
    // trigger: down in the update whose interval (from, now] contains a target's time
    const F = a.fire;
    let j = a.fireIdx;
    if (j > F.length) j = F.length;
    while (j > 0 && F[j - 1] > from) j--;
    let down = false, lastFire = -Infinity;
    while (j < F.length && F[j] <= now) { down = true; lastFire = F[j]; j++; }
    a.fireIdx = j;
    if (j > 0) lastFire = F[j - 1];
    const held = now - lastFire < 0.06;
    hand.triggerUp = hand.triggerHeld && !held;
    hand.triggerDown = down;
    hand.triggerHeld = held;
    hand.trigger = held ? 1 : 0;
  }

  _moveHead(now) {
    const W = this._walls, eye = this.eyeHeight;
    let i = this._wallStart;
    if (i > W.length) i = W.length;
    while (i > 0 && W[i - 1].t + (W[i - 1].dur || 0) + 0.6 >= now) i--;
    while (i < W.length && W[i].t + (W[i].dur || 0) + 0.6 < now) i++;
    this._wallStart = i;
    let lean = 0, duck = 0;
    for (; i < W.length && W[i].t - 0.7 <= now; i++) {
      const w = W[i];
      const k = smoother((now - (w.t - 0.6)) / 0.4) * (1 - smoother((now - (w.t + (w.dur || 0) + 0.1)) / 0.35));
      if (w.type === 'top') { if (k > duck) duck = k; } else if (w.type === 'right') lean -= k; else lean += k;
    }
    this.head.position.set(clamp(lean, -1, 1) * 0.26, eye - duck * (0.16 * eye + 0.19), 0);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // planning
  // ---------------------------------------------------------------------------------------------------------------

  /** Notes and beads of one hand as work items in time order. */
  _items(hand) {
    const eye = this.eyeHeight, out = [];
    for (const n of this._notes) {
      if ((n.hand === 1 ? 1 : 0) !== hand) continue;
      out.push({ t: n.t, x: n.x, y: n.y, dir: n.dir >= 0 && n.dir < 8 ? n.dir | 0 : 8, bead: false, cx: 0, cy: -1 });
    }
    const B = this._beads;
    let ni = 0;
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      if ((b.hand === 1 ? 1 : 0) !== hand) continue;
      // a bead that sits on a note of the same hand is taken by that note's stroke
      while (ni < out.length && !out[ni].bead && out[ni].t < b.t - 0.05) ni++;
      if (ni < out.length && !out[ni].bead && Math.abs(out[ni].t - b.t) <= 0.05) continue;
      let o = null;
      for (let j = i + 1; j < B.length && j < i + 6; j++) if (B[j].chain === b.chain && B[j].hand === b.hand) { o = B[j]; break; }
      let cx = 0, cy = -1;
      if (o) { cx = laneX(o.x) - laneX(b.x); cy = laneY(o.y, eye) - laneY(b.y, eye); }
      else {
        for (let j = i - 1; j >= 0 && j > i - 6; j--) if (B[j].chain === b.chain && B[j].hand === b.hand) { o = B[j]; break; }
        if (o) { cx = laneX(b.x) - laneX(o.x); cy = laneY(b.y, eye) - laneY(o.y, eye); }
      }
      const l = Math.hypot(cx, cy);
      if (l > 1e-4) { cx /= l; cy /= l; } else { cx = 0; cy = -1; }
      out.push({ t: b.t, x: b.x, y: b.y, dir: 8, bead: true, cx, cy });
    }
    out.sort((p, q) => p.t - q.t);
    return out;
  }

  _buildHand(hand) {
    const weapon = weaponForHand(this.loadout, hand);
    const kind = WEAPONS[weapon].kind;
    const eye = this.eyeHeight, side = hand ? 1 : -1;
    const items = this._items(hand);
    const actor = { type: 'swing', hand, weapon, kind, strokes: [], idx: 0, restPos: V(), restAxis: V() };
    if (kind === 'shot') {
      actor.type = 'aim';
      actor.restPos.set(side * 0.24, eye - 0.3, -0.3);
      actor.restAxis.set(side * 0.08, -0.12, -1).normalize();
      actor.targets = items.map((it) => ({ t: it.t, fire: !it.bead, pos: new THREE.Vector3(shotX(it.x), shotY(it.y, eye), HIT_Z.shot) }));
      actor.fire = actor.targets.filter((k) => k.fire).map((k) => k.t);
      actor.fireIdx = 0;
      return actor;
    }
    const shoulder = new THREE.Vector3(side * 0.2, eye - 0.22, 0);
    let prev = null;
    if (kind === 'slash' || kind === 'smash') {
      actor.restPos.set(side * 0.42, 0.45 * eye, -0.1);
      if (kind === 'slash') actor.restAxis.set(side * 0.3, -0.35, -0.89).normalize();
      else actor.restAxis.set(side * 0.25, -0.6, -0.76).normalize();
      for (const it of items) { prev = this._swingStroke(it, weapon, shoulder, prev); actor.strokes.push(prev); }
      finalize(actor.strokes, kind === 'slash' ? 0.62 : 0.55);
    } else {
      actor.type = 'push';
      actor.restPos.set(side * 0.26, 0.66 * eye, -0.16);
      actor.restAxis.set(0, 0, -1);
      for (const it of items) actor.strokes.push(this._pushStroke(it, weapon));
      finalize(actor.strokes, 0.5);
    }
    return actor;
  }

  /** Blade or hammer. */
  _swingStroke(it, weapon, shoulder, prev) {
    const eye = this.eyeHeight, sp = this.speed, hammer = weapon === 'hammer';
    let st, zc;
    if (it.bead) {
      st = newStroke(MODEL.swing, it.t, it.t, hammer ? 1.0 : 1.2, 0.04, 0.012, 0.012, 0.04);
      st.d.set(it.cx, it.cy, 0);
      zc = hammer ? HIT_Z.smash : HIT_Z.slash;
    } else if (hammer) {
      const v = 7.5;
      const lead = Math.max(0, (RADIUS.smash + WEAPONS.hammer.geom.headRadius) / Math.hypot(v, sp) - EARLY);
      st = newStroke(MODEL.swing, it.t, it.t + lead, v, 0.09, 0.03, 0.01, 0.09);
      if (it.dir < 8) st.d.set(DIR_VECTORS[it.dir][0], DIR_VECTORS[it.dir][1], 0); else st.d.set(0, -1, 0);
      zc = HIT_Z.smash + sp * lead;
    } else {
      const v = 5.6;
      const lead = (RADIUS.slash + WEAPONS.blade.geom.radius - 0.005) / v; // the blade enters the note sideways
      st = newStroke(MODEL.swing, it.t, it.t + lead, v, 0.07, 0.045, 0.012, 0.08);
      if (it.dir < 8) st.d.set(DIR_VECTORS[it.dir][0], DIR_VECTORS[it.dir][1], 0);
      else if (prev && !prev.bead && it.t - prev.t < 0.8) st.d.copy(prev.d).negate(); // cut back the way the blade came
      else st.d.set(0, -1, 0);
      zc = HIT_Z.slash;
    }
    st.bead = it.bead;
    st.P.set(laneX(it.x), laneY(it.y, eye), zc);
    if (hammer) {
      st.rho = WEAPONS.hammer.geom.headCenter; st.kappa = 0.45;
      _t.set(shoulder.x + 0.5 * (st.P.x - shoulder.x), shoulder.y + 0.5 * (st.P.y - shoulder.y) - 0.12, -0.22);
      st.aN.subVectors(st.P, _t).normalize();
    } else {
      st.kappa = 0.35;
      _t.set(shoulder.x + 0.6 * (st.P.x - shoulder.x), shoulder.y + 0.55 * (st.P.y - shoulder.y), -0.33);
      st.aN.subVectors(st.P, _t);
      st.rho = st.aN.length();
      st.aN.normalize();
    }
    return st;
  }

  /** Gauntlet or shield: the collider centre travels along the stroke line, facing fixed. */
  _pushStroke(it, weapon) {
    const eye = this.eyeHeight, sp = this.speed, shield = weapon === 'shield';
    let st;
    if (it.bead) {
      st = newStroke(MODEL.push, it.t, it.t, 1.0, 0.04, 0.012, 0.012, 0.04);
      st.d.set(0, 0, -1); st.aN.set(0, 0, -1);
      st.P.set(laneX(it.x), laneY(it.y, eye), shield ? HIT_Z.guard : HIT_Z.punch);
    } else if (shield) {
      st = newStroke(MODEL.push, it.t, it.t, 1.5, 0.1, 0.03, 0.02, 0.1);
      st.d.set(0, 0, -1); st.aN.set(0, 0, -1);
      st.P.set(laneX(it.x), laneY(it.y, eye), HIT_Z.guard);
    } else {
      const v = 3.4;
      const straight = it.dir >= 8;
      const rel = straight ? sp + v : Math.hypot(sp, v);
      const lead = Math.max(0, (RADIUS.punch + WEAPONS.gauntlet.geom.radius) / rel - EARLY);
      st = newStroke(MODEL.push, it.t, it.t + lead, v, 0.09, 0.03, 0.012, 0.08);
      if (straight) { st.d.set(0, 0, -1); st.aN.set(0, 0, -1); }
      else { st.d.set(DIR_VECTORS[it.dir][0], DIR_VECTORS[it.dir][1], 0); st.aN.copy(st.d).addScaledVector(_t.set(0, 0, -1), 0.7).normalize(); }
      st.P.set(laneX(it.x), laneY(it.y, eye), HIT_Z.punch + sp * lead);
    }
    st.bead = it.bead;
    return st;
  }

  _buildStaff() {
    const eye = this.eyeHeight, sp = this.speed;
    const actor = { type: 'staff', hand: 1, weapon: 'staff', kind: 'slash', strokes: [], idx: 0, restPos: V(), restAxis: V() };
    actor.restPos.set(0, eye - 0.5, -0.32);
    actor.restAxis.set(1, 0.15, 0).normalize();
    const all = this._items(0).map((it) => ((it.hand = 0), it)).concat(this._items(1).map((it) => ((it.hand = 1), it)));
    all.sort((a, b) => a.t - b.t || a.bead - b.bead);
    const noteTimes = all.filter((it) => !it.bead).map((it) => it.t);
    const R = RADIUS.slash + WEAPONS.staff.geom.radius;
    const lastDir = [null, null], lastT = [-10, -10];
    const pick = (it) => {
      if (it.bead) return _p1.set(it.cx, it.cy, 0);
      if (it.dir < 8) return _p1.set(DIR_VECTORS[it.dir][0], DIR_VECTORS[it.dir][1], 0);
      if (lastDir[it.hand] && it.t - lastT[it.hand] < 0.8) return _p1.copy(lastDir[it.hand]).negate();
      return _p1.set(0, -1, 0);
    };
    for (let i = 0; i < all.length; i++) {
      const it = all[i];
      if (it.used) continue;
      if (it.bead) { // beads only where no note needs the rod
        let busy = false;
        for (const t of noteTimes) if (Math.abs(t - it.t) < 0.2) { busy = true; break; }
        if (busy) continue;
      }
      const o = !it.bead && i + 1 < all.length && !all[i + 1].bead && all[i + 1].hand !== it.hand && all[i + 1].t - it.t < 0.015 ? all[i + 1] : null;
      let st;
      if (o) { // both ends at once: the rod lies in a plane across the lanes
        o.used = true;
        const r = it.hand === 1 ? it : o, l = it.hand === 1 ? o : it;
        const zd = -0.62;
        st = newStroke(MODEL.staff2, it.t, it.t + (zd - HIT_Z.slash) / sp, 5.6, 0.08, 0.03, 0.012, 0.08);
        st.P.set(laneX(r.x), laneY(r.y, eye), zd);
        st.P2.set(laneX(l.x), laneY(l.y, eye), zd);
        if (r.dir < 8) st.d.set(DIR_VECTORS[r.dir][0], DIR_VECTORS[r.dir][1], 0);
        else if (l.dir < 8) st.d.set(-DIR_VECTORS[l.dir][0], -DIR_VECTORS[l.dir][1], 0);
        else st.d.set(0, -1, 0);
        if (l.dir < 8) st.d2.set(DIR_VECTORS[l.dir][0], DIR_VECTORS[l.dir][1], 0); else st.d2.copy(st.d).negate();
        lastDir[1] = st.d.clone(); lastDir[0] = st.d2.clone(); lastT[0] = lastT[1] = it.t;
      } else {
        const v = it.bead ? 1.2 : 5.6;
        const lead = it.bead ? 0 : Math.max(0, R / Math.hypot(sp, v) - EARLY);
        st = it.bead ? newStroke(MODEL.staff, it.t, it.t, v, 0.04, 0.012, 0.012, 0.04)
          : newStroke(MODEL.staff, it.t, it.t + lead, v, 0.08, 0.03, 0.012, 0.08);
        st.sigma = it.hand ? 1 : -1;
        st.kappa = 0.25;
        st.d.copy(pick(it));
        st.P.set(laneX(it.x), laneY(it.y, eye), (it.bead ? -0.8 : HIT_Z.slash) + sp * lead);
        // the rod's centre: beside the note, across the cut, as close to the chest as possible
        const hx = 0, hy = eye - 0.38;
        let bx = 0, by = 0, best = Infinity;
        for (let k = 0; k < 2; k++) {
          const ex = (k ? 1 : -1) * -st.d.y, ey = (k ? 1 : -1) * st.d.x;
          const cx = st.P.x - st.sigma * ex * 0.72, cy = st.P.y - st.sigma * ey * 0.72;
          const dist = Math.hypot(cx - hx, cy - hy);
          if (dist < best) { best = dist; bx = cx; by = cy; }
        }
        st.Cn.set(clamp(bx, -0.22, 0.22), clamp(by, eye - 0.62, eye - 0.12), -0.5);
        _t.subVectors(st.Cn, st.P);
        const len = _t.length();
        if (len < 0.56) st.Cn.copy(st.P).addScaledVector(_t.multiplyScalar(1 / Math.max(len, 1e-6)), 0.56);
        else if (len > 1.0) st.Cn.copy(st.P).addScaledVector(_t.multiplyScalar(1 / len), 1.0);
        if (!it.bead) { lastDir[it.hand] = st.d.clone(); lastT[it.hand] = it.t; }
      }
      st.bead = it.bead;
      actor.strokes.push(st);
    }
    finalize(actor.strokes, 0.62);
    return actor;
  }
}
