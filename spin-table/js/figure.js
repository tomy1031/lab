// js/figure.js — the players' bodies: a sporty figure with a slightly large head and a face you can read from the
// other end of the table. One mesh (rig.js): the bones are the body's segments, the pupils, brows and mouths
// of the face. avatar.js moves them.
import * as THREE from 'three';
import { Parts, ball, loft, arc, rbox, capsule, geometry } from './rig.js';
import { addHand, inPaddle } from './hands.js';
import { headPoint, BLADE, HALF_T } from './paddle.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const LEN = { upper: 0.29, fore: 0.255, thigh: 0.43, shin: 0.42, torso: 0.46 };
export const HEAD = 0.128;                       // half the head's width

// the head: an egg, wider at the cheeks, with a small chin. Its surface in front of (x, y):
const headShape = (g) => {
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const low = Math.max(0, -y), top = Math.max(0, y);
    x *= HEAD * (1 - 0.17 * low * low - 0.05 * top); z *= 0.122 * (1 - 0.10 * low * low) + (z > 0 ? 0.004 * low : 0); y *= y > 0 ? 0.138 : 0.142;
    P.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
};
/** z of the face at (x, y) */
export function faceZ(x, y) {
  const v = y / (y > 0 ? 0.138 : 0.142), low = Math.max(0, -v), top = Math.max(0, v);
  const u = x / (HEAD * (1 - 0.17 * low * low - 0.05 * top));
  return Math.sqrt(Math.max(0, 1 - v * v - u * u)) * 0.122 * (1 - 0.10 * low * low);
}

/** a paddle for looks (4 m away, or in a mirror of yours): blade, two rubbers, handle */
function paddleParts(parts, bone, fh, bh) {
  const sheet = (z0, z1, grow) => {
    const pos = [], idx = [], N = 36, p = { x: 0, y: 0 };
    for (const z of [z0, z1]) for (let i = 0; i < N; i++) { headPoint(i / N * Math.PI * 2, grow, p); pos.push(p.x, Math.max(p.y, BLADE.yc - BLADE.a + 0.012), z); }
    const wall = pos.length / 3;
    for (let k = 0; k < wall; k++) pos.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);      // separate faces: hard edges
    const c = pos.length / 3;
    pos.push(0, BLADE.yc, z0, 0, BLADE.yc, z1);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(i, i + N, j, j, i + N, j + N, c, wall + i, wall + j, c + 1, wall + N + j, wall + N + i); }
    return geometry(pos, idx);
  };
  parts.add(bone, sheet(-0.0029, 0.0029, 0.001), 0x15171c);
  parts.add(bone, sheet(0.0029, HALF_T, 0), fh);
  parts.add(bone, sheet(-HALF_T, -0.0029, 0), bh);
  parts.add(bone, loft([[-0.064, 0.0155, 0.0115], [-0.05, 0.0150, 0.0112], [0.0, 0.0128, 0.0105], [0.032, 0.0135, 0.0105], [0.05, 0.02, 0.004]], 12, 2.6), 0xc99a5e);
}

const HAIR = {
  // hair(add): locks around the headband
  short: (add, hair) => {
    for (const [x, y, z, rx, ry, rz, tilt] of [[-0.066, 0.098, 0.088, 0.042, 0.026, 0.026, 0.55], [-0.022, 0.112, 0.098, 0.046, 0.028, 0.028, 0.28], [0.030, 0.112, 0.096, 0.046, 0.027, 0.028, -0.15], [0.074, 0.094, 0.078, 0.038, 0.025, 0.026, -0.6]]) add(ball(rx, ry, rz, 10), hair, [x, y, z], [0.35, 0, tilt]);
    for (const [x, y, z, h, rx, rz] of [[-0.05, 0.135, 0.03, 0.055, 0.1, 0.55], [0.0, 0.146, 0.0, 0.06, -0.15, 0.12], [0.055, 0.135, 0.01, 0.055, -0.1, -0.5], [-0.03, 0.135, -0.05, 0.06, -0.7, 0.35], [0.035, 0.13, -0.06, 0.06, -0.85, -0.25]]) add(new THREE.ConeGeometry(0.034, h, 8), hair, [x, y, z], [rx, 0, rz]);
  },
  tail: (add, hair) => {
    for (const [x, y, z, rx, ry, rz, tilt] of [[-0.05, 0.105, 0.09, 0.062, 0.030, 0.030, 0.55], [0.055, 0.102, 0.086, 0.056, 0.030, 0.030, -0.6]]) add(ball(rx, ry, rz, 10), hair, [x, y, z], [0.35, 0, tilt]);
    add(ball(0.036, 0.034, 0.034, 10), hair, [0, 0.10, -0.135]);
    add(loft([[0, 0.012], [0.04, 0.034, 0.030], [0.10, 0.034, 0.028], [0.17, 0.018, 0.016], [0.2, 0.004]], 10), hair, [0, 0.10, -0.145], [-2.5, 0, 0]);
  },
};

/**
 * look: { skin, hair, brow, hairStyle ('short' | 'tail'), shirt, trim, shorts, band, shoe, paddle: false | { fh, bh } }
 * Returns { mesh, bones }.
 */
export function buildFigure(look, opts = {}) {
  const P = new Parts(), B = {};
  const { skin, hair, shirt, trim, shorts, band, shoe } = look;
  for (const k of ['torso', 'hips', 'neck', 'head', 'upperR', 'upperL', 'foreR', 'foreL', 'thighR', 'thighL', 'shinR', 'shinL', 'footR', 'footL', 'handL', 'restL', 'fistL', 'handR']) B[k] = P.bone();

  // ── the shirt: narrow at the waist, sloping shoulders, a band of the trim colour across the chest ──
  B.torso.userData.len = LEN.torso;
  const T = LEN.torso, sh = [[-0.075, 0.163, 0.132], [-0.03, 0.160, 0.126], [0.03, 0.154, 0.114], [0.12, 0.148, 0.103], [0.235, 0.160, 0.108]], chest = [[0.235, 0.160, 0.108], [0.275, 0.166, 0.111]], top = [[0.275, 0.166, 0.111], [0.34, 0.172, 0.108], [0.395, 0.160, 0.095], [0.435, 0.115, 0.078], [0.462, 0.062, 0.058]];
  P.add(B.torso, loft([[-0.0755, 0.145, 0.112], ...sh], 20, 2.3), shirt).add(B.torso, loft(chest, 20, 2.3), trim).add(B.torso, loft(top, 20, 2.3), shirt);
  P.add(B.torso, loft([[T - 0.012, 0.060, 0.056], [T + 0.004, 0.062, 0.058], [T + 0.016, 0.056, 0.052]], 16), trim);
  // ── shorts ──
  P.add(B.hips, loft([[-0.105, 0.128, 0.098], [-0.05, 0.158, 0.118], [0.01, 0.150, 0.108], [0.075, 0.125, 0.085], [0.085, 0.11, 0.07]], 18, 2.4), shorts);
  B.neck.userData.len = 0.08;
  P.add(B.neck, loft([[-0.03, 0.048], [0.03, 0.043], [0.1, 0.044]], 12), skin);

  // ── arms and legs: a shaped limb and the cloth over it ──
  for (const [s, k] of [['R', 1], ['L', -1]]) {
    const U = B['upper' + s], F = B['fore' + s], H = B['thigh' + s], S = B['shin' + s];
    P.add(U, loft([[-0.02, 0.03], [0.02, 0.044], [0.12, 0.041], [0.22, 0.036], [LEN.upper, 0.033], [LEN.upper + 0.02, 0.02]], 12), skin);
    P.add(U, loft([[-0.045, 0.02], [-0.032, 0.046], [0.0, 0.062, 0.060], [0.07, 0.060, 0.058], [0.125, 0.062, 0.060]], 14), shirt);
    P.add(U, loft([[0.125, 0.062, 0.060], [0.143, 0.0625, 0.0605], [0.144, 0.05, 0.048]], 14), trim);
    P.add(F, loft([[-0.022, 0.018], [-0.008, 0.033], [0.05, 0.037], [0.13, 0.032], [LEN.fore, 0.024], [LEN.fore + 0.012, 0.018]], 12), skin);
    P.add(H, loft([[0.0, 0.066], [0.2, 0.062], [0.36, 0.05], [LEN.thigh, 0.047], [LEN.thigh + 0.03, 0.03]], 12), skin);
    P.add(H, loft([[-0.05, 0.05], [-0.02, 0.083, 0.086], [0.1, 0.088, 0.090], [0.215, 0.094, 0.094], [0.23, 0.094, 0.094], [0.231, 0.08, 0.08]], 16), shorts);
    P.add(H, loft([[0.216, 0.0948, 0.0948], [0.232, 0.0952, 0.0952]], 16), trim);
    P.add(S, loft([[-0.025, 0.028], [-0.005, 0.046], [0.04, 0.047, 0.047], [0.12, 0.048, 0.055, 0, -0.012], [0.25, 0.038, 0.041, 0, -0.005], [LEN.shin, 0.031]], 12), skin);
    P.add(S, loft([[0.262, 0.036, 0.039, 0, -0.004], [0.264, 0.0415, 0.0445, 0, -0.004], [0.3, 0.0405, 0.042], [LEN.shin + 0.02, 0.036]], 12), 0xf4f4f4);
    P.add(S, loft([[0.276, 0.0420, 0.0447, 0, -0.003], [0.29, 0.0418, 0.0440, 0, -0.002]], 12), trim);
    // the shoe: sole, upper, toe cap; the frame: the ankle, the toes toward +z
    const O = B['foot' + s];
    P.add(O, rbox(0.108, 0.034, 0.285, 0.016), 0xf6f6f6, [k * 0.004, -0.066, 0.050]);
    P.add(O, ball(0.049, 0.052, 0.075, 14), shoe, [0, -0.036, -0.012]);
    P.add(O, ball(0.050, 0.040, 0.098, 14), shoe, [k * 0.004, -0.044, 0.078]);
    P.add(O, ball(0.043, 0.028, 0.044, 12), trim, [k * 0.004, -0.050, 0.139]);
    P.add(O, loft([[-0.02, 0.043, 0.046], [0.012, 0.043, 0.046], [0.013, 0.034, 0.036]], 14), shoe);
  }
  // the hands: the paddle hand is posed in the paddle's frame; the free hand opens for the ball or rests
  const side = look.left ? 'L' : 'R';
  addHand(P, B.handR, side, 'paddle', skin, { at: inPaddle(side) });
  if (look.paddle) paddleParts(P, B.handR, look.paddle.fh, look.paddle.bh);
  addHand(P, B.handL, 'L', 'palm', skin);
  addHand(P, B.restL, 'L', 'relaxed', skin);
  addHand(P, B.fistL, 'L', 'fist', skin);

  // ── the head ──
  const blush = new THREE.Color(0xe58a78), c0 = new THREE.Color(skin);
  P.add(B.head, headShape(new THREE.SphereGeometry(1, 34, 26)), (x, y, z, out) => {
    const d = Math.hypot((Math.abs(x) - 0.074) / 0.030, (y + 0.030) / 0.022);
    out.copy(c0).lerp(blush, z > 0 ? 0.55 * Math.max(0, 1 - d * d * 0.55) : 0);
  });
  for (const s of [1, -1]) {
    P.add(B.head, ball(0.016, 0.031, 0.023, 12), skin, [s * 0.127, -0.006, -0.004], [0, 0, s * -0.12]);
    P.add(B.head, ball(0.006, 0.017, 0.012, 8), blush.getHex(), [s * 0.1385, -0.006, 0.003]);
  }
  P.add(B.head, ball(0.0125, 0.0105, 0.013, 12), new THREE.Color(skin).lerp(blush, 0.3).getHex(), [0, -0.024, faceZ(0, -0.024) + 0.004]);
  // hair: a cap that stays under the skin below the hairline
  const cap = new THREE.SphereGeometry(1, 40, 38), Q = cap.attributes.position;
  for (let i = 0; i < Q.count; i++) {
    const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i);
    const line = z > 0 ? 0.36 + 0.18 * z - (Math.abs(x) > 0.86 ? (Math.abs(x) - 0.86) * 4.2 : 0) : 0.30 + z * 1.05;
    const t = Math.max(0, Math.min(1, (y - line) / 0.10)), k = 0.95 + 0.115 * t;
    const low = Math.max(0, -y);
    Q.setXYZ(i, x * HEAD * (1 - 0.17 * low * low) * k, y * 0.139 * k, z * 0.124 * k - 0.002);
  }
  cap.computeVertexNormals();
  P.add(B.head, cap, hair);
  const add = (geo, col, at, rot) => P.add(B.head, geo, col, at, rot);
  (HAIR[look.hairStyle] || HAIR.short)(add, hair);
  if (band !== undefined) {
    // the headband, slanting back a little
    P.add(B.head, loft([[-0.0165, 0.1235, 0.1180], [-0.015, 0.1318, 0.1262], [0.013, 0.1300, 0.1245], [0.0145, 0.1215, 0.1160]], 34), band, [0, 0.068, -0.001], [-0.10, 0, 0]);
  }

  // ── the face: eyes that turn and blink, brows, five mouths ──
  for (const [s, k] of [['R', 1], ['L', -1]]) {
    const x = k * 0.047, y = 0.004, z = faceZ(x, y) - 0.0035, turn = k * 0.30;
    const E = B['eye' + s] = P.bone(B.head);
    E.position.set(x, y, z); E.rotation.y = turn;
    const O = B['open' + s] = P.bone(E);                // squeezed flat for a blink
    P.add(O, ball(0.0205, 0.0285, 0.0088, 18), 0xffffff);
    P.add(O, arc(0.0235, 0.0030, 0.32, Math.PI - 0.32, 10), 0x1d1411, [0, 0.0045, 0.0052], [-0.16, 0, 0]);      // the upper lash line
    const I = B['pupil' + s] = P.bone(O);
    P.add(I, ball(0.0138, 0.0192, 0.0040, 16), look.iris ?? 0x4a2a18);
    P.add(I, ball(0.0092, 0.0135, 0.0040, 14), 0x0d0908, [0, 0, 0.0012]);
    P.add(I, ball(0.0040, 0.0048, 0.0022, 8), 0xffffff, [-0.0045, 0.0072, 0.0042]);
    const L = B['shut' + s] = P.bone(E);                // the closed eye of a laugh: an arch
    P.add(L, arc(0.0205, 0.0036, 0.30, Math.PI - 0.30, 12), 0x1d1411, [0, -0.0125, 0.0058]);
    const W = B['brow' + s] = P.bone(B.head);
    W.position.set(k * 0.047, 0.050, faceZ(k * 0.047, 0.050) + 0.0015); W.rotation.y = turn;
    P.add(W, capsule(V(-k * 0.017, -0.001, 0.001), V(k * 0.004, 0.0035, 0.001), 0.0054, 7), look.brow ?? hair).add(W, capsule(V(k * 0.004, 0.0035, 0.001), V(k * 0.021, -0.0015, -0.002), 0.0044, 7), look.brow ?? hair);
  }
  const my = -0.062, mz = faceZ(0, my);
  const mouth = (name, f) => { const b = B[name] = P.bone(B.head); b.position.set(0, my, mz); b.rotation.x = 0.22; f((g, c, at, rot, sc) => P.add(b, g, c, at, rot, sc)); };
  mouth('smile', (a) => a(arc(0.030, 0.0036, -Math.PI * 0.82, -Math.PI * 0.18, 14), 0x7a2f2a, [0, 0.024, 0.0005]));
  mouth('laugh', (a) => {
    const D = new THREE.Shape(); D.moveTo(-0.030, 0.006); D.quadraticCurveTo(0, 0.0005, 0.030, 0.006); D.quadraticCurveTo(0.024, -0.025, 0, -0.026); D.quadraticCurveTo(-0.024, -0.025, -0.030, 0.006);
    const bend = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getX(i) ** 2 * 5); g.computeVertexNormals(); return g; };
    a(bend(new THREE.ShapeGeometry(D, 10)), 0x5a1a1c, [0, 0, 0.0035]);
    a(bend(new THREE.PlaneGeometry(0.044, 0.0068, 8, 1)), 0xffffff, [0, -0.0008, 0.0043]);
    a(ball(0.013, 0.0072, 0.0014, 12), 0xe0726c, [0, -0.0195, 0.0042]);
  });
  mouth('oh', (a) => { a(ball(0.0125, 0.0155, 0.0036, 14), 0x7a2f2a, [0, -0.002, 0.001]); a(ball(0.0092, 0.0120, 0.0036, 12), 0x3a1012, [0, -0.002, 0.0022]); });
  mouth('sad', (a) => a(arc(0.026, 0.0034, Math.PI * 0.24, Math.PI * 0.76, 12), 0x7a2f2a, [0, -0.027, 0.0005]));
  mouth('firm', (a) => a(arc(0.060, 0.0034, -Math.PI * 0.60, -Math.PI * 0.40, 8), 0x7a2f2a, [0, 0.058, 0.0010]));

  const mesh = P.build({ shadows: opts.shadows !== false, lift: 0.25, roughness: 0.74 });
  return { mesh, bones: B };
}
