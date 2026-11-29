// js/input/hand-pose.js — DESIGN §5.2: the 25 WebXR hand joints → finger curls → a hand shape
// (fist / open / pinch / none) with hysteresis so the shape does not flicker at the edges. Pure (arrays only).
import { HANDPOSE as H } from '../config.js';

export const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const BONES = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
export const JOINTS = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
  ...FINGERS.flatMap((f) => BONES.map((b) => `${f}-${b}`))];

const sat = (x, lo, hi) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const dist = (a, b) => len(sub(a, b));
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function boneLength(j, f) {
  let L = dist(j.wrist, j[`${f}-metacarpal`]);
  for (let i = 0; i < BONES.length - 1; i++) L += dist(j[`${f}-${BONES[i]}`], j[`${f}-${BONES[i + 1]}`]);
  return L;
}

// joints: { name: [x, y, z] }; lengths: optional averaged bone lengths per finger
export function handFeatures(j, handedness = 'right', lengths = null) {
  const curls = FINGERS.map((f, i) => {
    const L = (lengths && lengths[i]) || boneLength(j, f);
    return 1 - sat(dist(j[`${f}-tip`], j.wrist) / L, H.curlR[0], H.curlR[1]);
  });
  const width = dist(j['index-finger-phalanx-proximal'], j['pinky-finger-phalanx-proximal']) || 0.07;
  const thumbCurl = 1 - sat(dist(j['thumb-tip'], j['index-finger-phalanx-proximal']) / width, H.thumbR[0], H.thumbR[1]);
  const a = sub(j['index-finger-phalanx-proximal'], j.wrist), b = sub(j['pinky-finger-phalanx-proximal'], j.wrist);
  let palm = norm(cross(a, b));
  if (handedness === 'left') palm = [-palm[0], -palm[1], -palm[2]];
  return {
    curls,
    curlAvg: curls.reduce((s, c) => s + c, 0) / 4,
    curlMax: Math.max(...curls),
    thumbCurl,
    pinchDist: dist(j['thumb-tip'], j['index-finger-tip']),
    palmNormal: palm,
    edgeDir: norm(sub(j['pinky-finger-phalanx-proximal'], j['index-finger-phalanx-proximal'])),
    fingerDir: norm(sub(j['middle-finger-phalanx-proximal'], j.wrist)),
    pos: j['middle-finger-phalanx-proximal'].slice(),
    wrist: j.wrist.slice(),
  };
}

// which shape the features ask for, given the current shape (hysteresis: entering is stricter than staying)
export function rawShape(f, current) {
  const stay = {
    pinch: f.pinchDist < H.pinchOut,
    fist: f.curlAvg > H.fistOut,
    open: f.curlMax < H.openOut,
  };
  if (current !== 'none' && stay[current]) {
    // a pinch is only kept while it is not a full fist
    if (!(current === 'pinch' && f.curlAvg >= H.fistIn)) return current;
  }
  if (f.pinchDist <= H.pinchIn && f.curlAvg < H.fistIn) return 'pinch';
  if (f.curlAvg >= H.fistIn) return 'fist';
  if (f.curlMax <= H.openIn) return 'open';
  return 'none';
}

// per-hand state: averaged bone lengths, a shape that changes only after H.confirm seconds
export class ShapeTracker {
  constructor(handedness) { this.side = handedness; this.shape = 'none'; this.pending = null; this.pendingFor = 0; this.lengths = null; this.feat = null; this.changed = false; }
  update(dt, joints, { overlap = false } = {}) {
    this.changed = false;
    const L = FINGERS.map((f) => boneLength(joints, f));
    if (!this.lengths) this.lengths = L;
    else { const k = 1 - Math.exp(-dt / H.lenAvg); this.lengths = this.lengths.map((x, i) => x + (L[i] - x) * k); }
    const f = handFeatures(joints, this.side, this.lengths);
    this.feat = f;
    if (overlap) return this.shape;          // hands crossing: tracking is unreliable, keep the shape
    const want = rawShape(f, this.shape);
    if (want === this.shape) { this.pending = null; this.pendingFor = 0; return this.shape; }
    if (want !== this.pending) { this.pending = want; this.pendingFor = 0; }
    this.pendingFor += dt;
    if (this.pendingFor >= H.confirm - 1e-9) { this.shape = want; this.pending = null; this.pendingFor = 0; this.changed = true; }
    return this.shape;
  }
  grabStrength() { return this.feat ? this.feat.curlAvg : 0; }
}
