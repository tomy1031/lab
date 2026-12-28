// js/fparms.js — your own arms in VR. The hands sit exactly on the controllers (the WebXR grip space is the hand
// frame of js/arm.js). Everything above the wrist is estimated: the neck from the headset, the arm lengths from
// your standing height, how far the shoulders are turned from what both hands need (within reach, and with the
// forearm in line with the hand: nobody plays with a broken wrist), and the elbows by IK, pulled to where a
// straight wrist would put them. What the hands do (grip, hold the ball, open after the toss, take the racket with
// both hands) is decided by the game.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Arm } from './arm.js';

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _f = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _pole = new THREE.Vector3(), _nat = new THREE.Vector3();
const SIDES = ['left', 'right'];
const HALF = 0.185, DROP = 0.14;          // m: neck → shoulder sideways, down
const TURN = 1.45;                         // rad: how far the shoulders turn away from where the head looks

/** head with a cap, trunk, legs: 1.8 m tall, standing at the origin, facing −z */
function shadowBody() {
  const at = (g, x, y, z) => g.translate(x, y, z);
  const parts = [at(new THREE.SphereGeometry(0.115, 10, 8), 0, 1.68, -0.02), at(new THREE.BoxGeometry(0.17, 0.015, 0.12), 0, 1.73, -0.14), at(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), 0, 1.54, 0),
    at(new THREE.CylinderGeometry(0.19, 0.155, 0.46, 12).scale(1, 1, 0.62), 0, 1.25, 0), at(new THREE.CylinderGeometry(0.155, 0.17, 0.2, 12).scale(1, 1, 0.65), 0, 0.93, 0)];
  for (const s of [-1, 1]) parts.push(at(new THREE.CylinderGeometry(0.08, 0.045, 0.9, 8).rotateZ(s * 0.13), s * 0.14, 0.45, 0), at(new THREE.BoxGeometry(0.1, 0.07, 0.27), s * 0.2, 0.035, -0.05));
  return mergeGeometries(parts);
}

export class FirstPersonArms {
  constructor(scene) {
    const o = { sleeve: 0xf2f6fa, stripe: 0x2f74c8, band: 0xf4f6f8, skin: 0xd59f7c };
    this.arms = { left: new Arm('L', o), right: new Arm('R', o) };
    // per arm: the wrist, and where the elbow would be with a straight wrist
    this.w = { left: new THREE.Vector3(), right: new THREE.Vector3() };
    this.e = { left: new THREE.Vector3(), right: new THREE.Vector3() };
    this.pole = { left: null, right: null };
    for (const a of Object.values(this.arms)) { a.group.visible = false; scene.add(a.group); for (const m of a.group.children) m.renderOrder = 1; }
    // your body is not drawn, but it throws its shadow on the court with the arms and the racket
    this.body = new THREE.Mesh(shadowBody(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.body.castShadow = true; this.body.visible = false;
    scene.add(this.body);
    this.yaw = null;
    this.standY = 1.6;
    this.k = 1;
    this.neck = new THREE.Vector3();
  }

  hide() { this.arms.left.group.visible = this.arms.right.group.visible = this.body.visible = false; }

  /** angle difference a − b wrapped to (−π, π] */
  static dAng(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI; return d; }

  /** the shoulder for a turn of the shoulders `y` */
  shoulder(side, y, out) {
    const s = (side === 'right' ? 1 : -1) * HALF * this.k;
    return out.set(this.neck.x + s * Math.cos(y) + 0.02 * Math.sin(y), this.neck.y - DROP * this.k, this.neck.z - s * Math.sin(y) + 0.02 * Math.cos(y));
  }

  /** how badly a turn `y` of the shoulders suits the hands: out of reach, a bent wrist, far from the first guess */
  cost(y, prior, hands) {
    let c = 0.5 * (y - prior) ** 2;
    for (const side of SIDES) {
      if (!hands[side]) continue;
      const a = this.arms[side];
      this.shoulder(side, y, _s);
      const over = _s.distanceTo(this.w[side]) - (a.l1 + a.l2) * 0.97;
      if (over > 0) c += 6 * over * over + 0.3 * over;
      const el = _s.distanceTo(this.e[side]) - a.l1;
      c += el * el * (el > 0 ? 0.8 : 0.3);
    }
    return c;
  }

  /**
   * camera: the XR camera (world pose); hands: { left, right } each null (hidden) or
   * { pos, quat (grip frame, world), pose } ; dt for smoothing.
   */
  update(dt, camera, hands) {
    camera.getWorldPosition(_p); camera.getWorldQuaternion(_q);
    // your size from your standing eye height (crouching doesn't shrink you)
    if (_p.y > this.standY) this.standY = _p.y;
    else this.standY += (Math.max(1.2, _p.y) - this.standY) * Math.min(1, dt / 40);
    const k = this.k = Math.max(0.86, Math.min(1.12, this.standY / 0.935 / 1.8));
    _f.set(0, 0, -1).applyQuaternion(_q);
    // where the head looks (looking straight up or down: the top of the head says it)
    if (Math.abs(_f.y) > 0.9) _f.set(0, Math.sign(_f.y), 0).applyQuaternion(_q).multiplyScalar(-1);
    const headYaw = Math.atan2(-_f.x, -_f.z);
    // the neck: below and behind the eyes (follows nods)
    this.neck.set(0, -0.1, 0.085).applyQuaternion(_q).add(_p);
    for (const side of SIDES) {
      const h = hands[side], a = this.arms[side];
      a.group.visible = !!h;
      if (!h) continue;
      a.k = k;
      this.w[side].copy(a.wristLocal).applyQuaternion(h.quat).add(h.pos);
      this.e[side].set(0, a.l2, 0).applyQuaternion(h.quat).add(this.w[side]);
    }
    // the shoulders' turn: halfway from the head to the middle of the hands, moved to what suits the arms
    let prior = headYaw;
    if (hands.left && hands.right) {
      _d.addVectors(hands.left.pos, hands.right.pos).multiplyScalar(0.5).sub(this.neck);
      if (Math.hypot(_d.x, _d.z) > 0.12) prior += Math.max(-0.9, Math.min(0.9, FirstPersonArms.dAng(Math.atan2(-_d.x, -_d.z), headYaw))) * 0.55;
    }
    let want = prior, best = Infinity;
    for (let i = -8; i <= 8; i++) {
      const y = headYaw + (i / 8) * TURN, c = this.cost(y, prior, hands);
      if (c < best) { best = c; want = y; }
    }
    if (this.yaw == null) this.yaw = want;
    this.yaw += FirstPersonArms.dAng(want, this.yaw) * Math.min(1, dt / 0.07);
    const off = FirstPersonArms.dAng(this.yaw, headYaw);
    if (Math.abs(off) > TURN) this.yaw = headYaw + Math.sign(off) * TURN;
    this.body.visible = true;
    this.body.position.set(this.neck.x, 0, this.neck.z);
    this.body.rotation.y = this.yaw;
    this.body.scale.set(k, Math.max(0.5, (_p.y + 0.05) / 1.72), k);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    for (const side of SIDES) {
      const h = hands[side], arm = this.arms[side], w = this.w[side];
      if (!h) { this.pole[side] = null; continue; }
      const s = side === 'right' ? 1 : -1;
      this.shoulder(side, this.yaw, _s);
      // the shoulder comes up and forward with a high hand
      _s.y += 0.05 * k * Math.min(1, Math.max(0, (w.y - _s.y) / 0.4));
      _d.subVectors(w, _s).normalize();
      // the elbow: down, out and a little back — and toward where a straight wrist puts it
      _pole.set(s * 0.55 * cy + 0.35 * sy, -1, -s * 0.55 * sy + 0.35 * cy);
      _pole.addScaledVector(_d, -_pole.dot(_d)).normalize();
      _nat.subVectors(this.e[side], _s);
      _nat.addScaledVector(_d, -_nat.dot(_d));
      _pole.addScaledVector(_nat, 5.5);
      _pole.normalize();
      const pl = this.pole[side];
      if (!pl) this.pole[side] = _pole.clone();
      else pl.lerp(_pole, Math.min(1, dt / 0.04)).normalize();
      arm.setPose(_s, h.pos, h.quat, this.pole[side], h.pose);
    }
  }
}
