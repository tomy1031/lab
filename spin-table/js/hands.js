// js/hands.js — hands with three-jointed fingers and a thumb: your free hand (it opens under the ball for the
// serve and relaxes after it), the hand around your paddle, and the opponent's hands. The finger table comes from
// the lab's tennis hands (rally-court).
//
// The frame of the right hand is the WebXR grip space: the origin is the middle of the closed fist, a rod held in
// it runs along −z toward the thumb, +y goes up the forearm, the back of the hand faces +x (the palm −x). The left
// hand is its mirror image.
import * as THREE from 'three';
import { Parts, limb, rbox, ball, capsule, loft } from './rig.js';

const D2R = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** where the forearm ends */
export const WRIST = V(0.03, 0.09, -0.004);
/** the ball on the open palm: its centre */
export const ON_PALM = V(-0.006, -0.012, 0.002);

// knuckle, lengths of the three bones, radius, splay (degrees)
const FINGERS = [
  { base: [0.026, -0.033, -0.030], len: [0.042, 0.025, 0.021], r: 0.0092, splay: -6 },
  { base: [0.028, -0.036, -0.010], len: [0.046, 0.028, 0.022], r: 0.0095, splay: -1.5 },
  { base: [0.027, -0.034, 0.010], len: [0.043, 0.027, 0.021], r: 0.0091, splay: 3 },
  { base: [0.024, -0.028, 0.029], len: [0.034, 0.021, 0.018], r: 0.0081, splay: 8 },
];
// curl of the three joints (degrees toward the palm) of index … little finger, the thumb's joints, how far the fingers spread
const POSES = {
  palm: { curl: [[4, 9, 7], [2, 7, 6], [5, 9, 7], [9, 12, 9]], thumb: [[0.022, 0.032, -0.030], [0.014, 0.010, -0.060], [0.006, -0.010, -0.078], [-0.002, -0.027, -0.090]], spread: 1.2 },
  relaxed: { curl: [[20, 30, 18], [26, 36, 22], [31, 40, 24], [36, 44, 26]], thumb: [[0.022, 0.032, -0.030], [0.006, 0.002, -0.052], [-0.008, -0.018, -0.060], [-0.016, -0.034, -0.060]], spread: 0.8 },
  // round the paddle's handle: the index finger along the edge of the backhand rubber, the thumb on the forehand side
  paddle: { curl: [[-2, 16, 12], [66, 84, 44], [78, 92, 50], [86, 98, 54]], thumb: [[0.022, 0.030, -0.032], [0.002, 0.008, -0.050], [-0.017, -0.012, -0.060], [-0.021, -0.034, -0.068]], spread: 1 },
  fist: { curl: [[72, 88, 48], [76, 90, 48], [80, 92, 50], [84, 94, 52]], thumb: [[0.022, 0.032, -0.030], [0.004, 0.006, -0.046], [-0.018, -0.006, -0.042], [-0.032, -0.012, -0.030]], spread: 1 },
};

const _q = new THREE.Quaternion(), X = V(1, 0, 0);
/** the 15 bones of the right hand, k of the way from pose a to pose b: out = [start, end, …] */
function joints(a, b, k, out) {
  const A = POSES[a], B = POSES[b], mix = (p, q) => p + (q - p) * k;
  let n = 0;
  FINGERS.forEach((f, i) => {
    _q.setFromAxisAngle(X, f.splay * D2R * mix(A.spread, B.spread));
    let ang = 0;
    out[n].fromArray(f.base);
    for (let j = 0; j < 3; j++) {
      ang += mix(A.curl[i][j], B.curl[i][j]) * D2R;
      const e = out[n + 1].set(-Math.sin(ang), -Math.cos(ang), 0).applyQuaternion(_q).multiplyScalar(f.len[j]).add(out[n]);
      if (j < 2) out[n + 2].copy(e);
      n += 2;
    }
  });
  for (let j = 0; j < 3; j++) {
    for (const e of [0, 1]) out[n + e].set(mix(A.thumb[j + e][0], B.thumb[j + e][0]), mix(A.thumb[j + e][1], B.thumb[j + e][1]), mix(A.thumb[j + e][2], B.thumb[j + e][2]));
    n += 2;
  }
  return out;
}
const buffer = () => Array.from({ length: 30 }, () => V(0, 0, 0));
const radius = (i) => (i < 12 ? FINGERS[Math.floor(i / 3)].r * [1, 0.93, 0.86][i % 3] : [0.0128, 0.0108, 0.0097][i - 12]);

function palm(parts, bone, skin, M, cuff) {
  const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z).premultiply(M);
  parts.add(bone, rbox(0.030, 0.088, 0.084, 0.0125), skin, at(0.031, 0.006, 0));
  parts.add(bone, ball(0.0175, 0.029, 0.0205, 12), skin, at(0.021, 0.027, -0.024));       // the ball of the thumb
  parts.add(bone, loft([[0.03, 0.022, 0.034], [0.05, 0.0215, 0.031], [0.075, 0.021, 0.027], [0.1, 0.021, 0.0255]], 14), skin, at(0.031, 0, -0.001));
  if (cuff !== undefined) parts.add(bone, loft([[0.082, 0.0225, 0.0275], [0.084, 0.0265, 0.031], [0.124, 0.0275, 0.032], [0.127, 0.024, 0.029]], 18), cuff, at(0.031, 0, -0.001));
}
const mirror = (side) => new THREE.Matrix4().makeScale(side === 'L' ? -1 : 1, 1, 1);

/** a hand in one pose, part of a figure: at: Matrix4 in the bone's frame */
export function addHand(parts, bone, side, pose, skin, { at = null, cuff } = {}) {
  const M = mirror(side);
  if (at) M.premultiply(at);
  palm(parts, bone, skin, M, cuff);
  const J = joints(pose, pose, 0, buffer());
  for (let i = 0; i < 15; i++) parts.add(bone, capsule(J[i * 2], J[i * 2 + 1], radius(i), ...(cuff === undefined ? [5, 2] : [8, 3])), skin, M);
}

/**
 * The right hand's frame inside the paddle's frame for a shakehand grip: the handle crosses the palm at `angle`
 * from the forearm's line, the forehand face on the palm's side. (left: the mirror image in x)
 */
export function inPaddle(side = 'R', angle = 50) {
  const a = angle * D2R, m = new THREE.Matrix4().makeBasis(V(0, Math.sin(a), -Math.cos(a)), V(0, -Math.cos(a), -Math.sin(a)), V(-1, 0, 0)).transpose();
  return side === 'L' ? mirror('L').multiply(m).multiply(mirror('L')) : m;
}

/** your free hand: one mesh whose fingers move between two poses */
export class Hand {
  constructor(side, skin, cuff) {
    const P = new Parts();
    this.side = side;
    this.palm = P.bone();
    palm(P, this.palm, skin, mirror(side), cuff);
    this.J = buffer();
    joints('relaxed', 'palm', 0, this.J);
    this.seg = [];
    for (let i = 0; i < 15; i++) {
      const b = P.bone(this.palm), a = this.J[i * 2], L = a.distanceTo(this.J[i * 2 + 1]);
      P.add(b, capsule(V(0, 0, 0), V(0, L, 0), radius(i), 8), skin);
      this.seg.push([b, L]);
    }
    this.mesh = P.build({ lift: 0.06, roughness: 0.6 });
    this.k = -1;
    this.open(0);
  }
  /** 0: relaxed, 1: an open palm */
  open(k) {
    if (Math.abs(k - this.k) < 1e-3) return;
    this.k = k;
    joints('relaxed', 'palm', k, this.J);
    if (this.side === 'L') for (const p of this.J) p.x *= -1;
    this.seg.forEach(([b, L], i) => limb(b, this.J[i * 2], this.J[i * 2 + 1], L, FRONT));
  }
}
const FRONT = V(1, 0, 0);

/** the hand around your paddle, in the paddle's frame */
export function paddleHand(side, skin, cuff) {
  const P = new Parts(), b = P.bone();
  addHand(P, b, side, 'paddle', skin, { at: inPaddle(side), cuff });
  return P.build({ lift: 0.06, roughness: 0.6 });
}
