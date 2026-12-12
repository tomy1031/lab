// js/combat/strike.js — DESIGN §4.4 / §5.1: what kind of blow an open hand made, and how much it hurts.
// Plus the small geometry used by every contact test (segment vs capsule). Pure (arrays only).
import { STRIKE } from '../config.js';

export const sat = (x, lo, hi) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// palm strike vs knife hand: decided by which face of the open hand led the blow
export function classifyOpen(vel, palmNormal, edgeDir, fingerDir) {
  const d = norm(vel);
  if (dot(d, palmNormal) >= STRIKE.dirDot) return 'palm';
  if (Math.abs(dot(d, edgeDir)) >= STRIKE.dirDot) return 'knife';
  if (dot(d, fingerDir) >= STRIKE.dirDot) return 'knife';   // 貫手 — treated as a knife hand in the MVP
  return 'weak';
}

// which kind a hand blow is, from its shape (and the open hand's direction)
export function blowKind(hand) {
  if (hand.shape === 'fist') return 'fist';
  if (hand.shape === 'pinch') return 'weak';
  return classifyOpen(hand.vel, hand.palmNormal, hand.edgeDir, hand.fingerDir);
}

// part: 'head' | 'torso' | 'limb' | 'vital'; state: 'guarded' | 'open' | 'broken'
export function damage(kind, vHit, part, state = 'open', opts = {}) {
  if (vHit < STRIKE.vMin) return null;               // a touch, not a blow
  const k = STRIKE.kinds[kind] || STRIKE.kinds.weak;
  const s = sat(vHit, STRIKE.vMin, STRIKE.vMax);
  if (part === 'vital' && kind !== 'knife') part = 'limb';
  const [pHp, pPost] = STRIKE.parts[part] || STRIKE.parts.torso;
  let hp = k.hp * s * pHp * (opts.edge ? STRIKE.edgeMult : 1);
  hp = Math.max(0.5, Math.ceil(hp * 2 - 1e-9) / 2);
  let posture = k.posture * (0.5 + 0.5 * s) * pPost;
  if (state === 'guarded') { hp = 0; posture *= 0.5; }
  return { kind, s, hp, posture, push: k.push || 0 };
}

// closest distance between segments p1-q1 and p2-q2 (+ the parameters along each)
export function segSeg(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  const EPS = 1e-9;
  if (a <= EPS && e <= EPS) { s = t = 0; }
  else if (a <= EPS) { s = 0; t = Math.min(1, Math.max(0, f / e)); }
  else {
    const c = dot(d1, r);
    if (e <= EPS) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
    else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > EPS ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
      else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
    }
  }
  const c1 = [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s];
  const c2 = [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t];
  return { d: len(sub(c1, c2)), s, t, c1, c2 };
}

export function pointSeg(p, a, b) {
  const ab = sub(b, a), l2 = dot(ab, ab);
  const t = l2 > 0 ? Math.min(1, Math.max(0, dot(sub(p, a), ab) / l2)) : 0;
  const c = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
  return { d: len(sub(p, c)), t, c };
}

// angle (deg) between a motion and a line, folded to 0..90
export function crossAngle(vel, lineDir) {
  const c = Math.abs(dot(norm(vel), norm(lineDir)));
  return (Math.acos(Math.min(1, c)) * 180) / Math.PI;
}
