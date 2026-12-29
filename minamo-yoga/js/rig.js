// js/rig.js — 体の うごきの 計算。ポーズは「腰の 位置と 向き・背骨の 曲げ・手首と 足首の 行き先」で 書き、
// 手足は 毎フレーム IK で 解く。だから ポーズの 間の うごきでも、床に ついた 手足は すべらない。
//
// 座標は 先生の 中（+Z = 先生の 正面、+X = 先生の 左手 = 向かいあった 人から 見て 右）。長さは m、角度は 度。
// 先生は 鏡として うごくので、データの「R」（使う人の 右）は 先生の 左手足（+X）に なる。
import * as THREE from 'three';

const D = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const _m = new THREE.Matrix4(), ez = (k) => k * k * (3 - 2 * k);
const X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
/** f 前に 曲げる・s +X へ 倒す・t +X へ ひねる */
export const bend = (f = 0, s = 0, t = 0, o = Q()) => o.setFromAxisAngle(Y, t * D).multiply(Q().setFromAxisAngle(Z, -s * D)).multiply(Q().setFromAxisAngle(X, f * D));
const frame = (d, b, o = Q()) => { const x = d.clone().normalize(), y = b.clone().addScaledVector(x, -b.dot(x)); if (y.lengthSq() < 1e-9) y.set(x.y, x.z, x.x).addScaledVector(x, -(x.x * x.y + x.y * x.z + x.z * x.x)); y.normalize(); return o.setFromRotationMatrix(_m.makeBasis(x, y, V().crossVectors(x, y))); };
/** ベクトルの 向きを 弧で、長さを まっすぐに まぜる（腕が 肩の まわりを まわる） */
function arc(a, b, k) {
  const la = a.length(), lb = b.length(); if (la < 1e-6 || lb < 1e-6) return a.clone().lerp(b, k);
  const u = a.clone().divideScalar(la), v = b.clone().divideScalar(lb), q = Q().setFromUnitVectors(u, v);
  return u.applyQuaternion(Q().slerp(q, k)).multiplyScalar(la + (lb - la) * k);
}

export const SIDES = ['L', 'R'];   // L = 先生の 右手足（-X）、R = 先生の 左手足（+X）…使う人から 見た 左右
const BONE = { R: 'left', L: 'right' };
const CHAIN = [['spine', .3], ['chest', .35], ['upperChest', .35]];

export class Rig {
  /** rest: { boneName: Vector3 }（正規化した 骨の T ポーズの 位置） */
  constructor(rest) {
    this.r = rest; const d = (a, b) => rest[b].clone().sub(rest[a]); this.off = {};
    for (const [a, b] of [['hips', 'spine'], ['spine', 'chest'], ['chest', 'upperChest'], ['upperChest', 'neck'], ['neck', 'head']]) this.off[b] = d(a, b);
    for (const s of ['left', 'right']) { this.off[s + 'Shoulder'] = d('upperChest', s + 'Shoulder'); this.off[s + 'UpperArm'] = d(s + 'Shoulder', s + 'UpperArm'); this.off[s + 'UpperLeg'] = d('hips', s + 'UpperLeg'); }
    this.ua = d('leftUpperArm', 'leftLowerArm').length(); this.la = d('leftLowerArm', 'leftHand').length(); this.ul = d('leftUpperLeg', 'leftLowerLeg').length(); this.ll = d('leftLowerLeg', 'leftFoot').length();
    this.q = {}; this.p = {}; this.hips = V(); this.j = {};   // 骨の ローカル回転・関節の 位置
  }
  /** A から B へ k（0〜1）まで 進んだ 姿を 解く。add は 呼吸などの 小さな 足し算 */
  solve(A, B, k, add = {}) {
    const mix = (x, y) => x + (y - x) * k, m3 = (a, b, n) => a.map((x, i) => mix(x, (b ?? n)[i])), O = [0, 0, 0], q = this.q, W = {}, P = this.p;
    const hp = m3(A.hp, B.hp), Rh = bend(...(A.hr || O)).slerp(bend(...(B.hr || O)), k); this.hips.set(...hp); this.hips.y += add.hip || 0;
    W.hips = Rh; q.hips = Rh.clone(); P.hips = this.hips.clone();
    const bk = m3(A.bk || O, B.bk || O), nk = m3(A.nk || O, B.nk || O), arch = mix(A.arch || 0, B.arch || 0); let pr = 'hips';
    CHAIN.forEach(([n, w], i) => { const ex = (i === 2 ? -arch : i === 0 ? arch * .4 : 0) + (i === 2 ? add.chest || 0 : 0); q[n] = bend(bk[0] * w + ex, bk[1] * w, bk[2] * w); P[n] = this.off[n].clone().applyQuaternion(W[pr]).add(P[pr]); W[n] = W[pr].clone().multiply(q[n]); pr = n; });
    for (const [n, w] of [['neck', .5], ['head', .5]]) { q[n] = bend(nk[0] * w + (n === 'neck' ? -(add.chest || 0) * .5 : (add.nod || 0)), nk[1] * w + (n === 'head' ? add.tilt || 0 : 0), nk[2] * w + (n === 'head' ? add.turn || 0 : 0)); P[n] = this.off[n].clone().applyQuaternion(W[pr]).add(P[pr]); W[n] = W[pr].clone().multiply(q[n]); pr = n; }
    for (const s of SIDES) this.leg(s, A, B, k, W, P);
    for (const s of SIDES) this.arm(s, A, B, k, W, P, add);
    this.w = W; return this;
  }
  ref(t, s, W, P, root) {   // 行き先の 書き方： [x,y,z] または ['sh'|'ch'|'knee'|'ankle'|'head', x, y, z]
    if (typeof t[0] !== 'string') return V(...t);
    const v = V(t[1], t[2], t[3]);
    switch (t[0]) {
      case 'sh': return v.add(root);
      case 'ch': return v.applyQuaternion(W.upperChest).add(P.upperChest);
      case 'hip': return v.applyQuaternion(W.hips).add(P.hips);
      case 'head': return v.applyQuaternion(W.head).add(P.head);
      case 'kneeR': case 'kneeL': return v.add(P['knee' + t[0][4]]);
      case 'ankR': case 'ankL': return v.add(P['ank' + t[0][3]]);
      case 'shinR': case 'shinL': { const a = P['knee' + t[0][4]], b = P['ank' + t[0][4]]; return a.clone().lerp(b, .5).add(v); }
      default: throw new Error('ref ' + t[0]);
    }
  }
  static two(root, target, pole, l1, l2, max = .9995) {   // 二つの 骨の IK → 途中の 関節と 端の 位置
    const d = target.clone().sub(root); let L = d.length(); const M = (l1 + l2) * max, m = Math.abs(l1 - l2) * 1.02 + .01; if (L > M) { d.multiplyScalar(M / L); L = M; } else if (L < m) { d.multiplyScalar(m / Math.max(L, 1e-5)); L = m; }
    const u = d.clone().divideScalar(L), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = pole.clone().addScaledVector(u, -pole.dot(u)); if (p.lengthSq() < 1e-8) p.set(u.y, -u.x, .01); p.normalize();
    return { mid: root.clone().addScaledVector(u, a).addScaledVector(p, h), end: root.clone().add(d), pole: p };
  }
  leg(s, A, B, k, W, P) {
    const b = BONE[s], q = this.q, root = this.off[b + 'UpperLeg'].clone().applyQuaternion(W.hips).add(P.hips), a = A['l' + s], c = B['l' + s];
    const tg = (l) => this.ref(l.a, s, W, P, root).sub(root), t = arc(tg(a), tg(c), k).add(root); if (a.up || c.up || A.step || B.step) t.y += Math.sin(Math.PI * k) * Math.min(.09, V(...(a.a.slice(-3))).distanceTo(V(...(c.a.slice(-3)))) * .35) * (B.step ?? 0);
    t.y = Math.max(t.y, Math.min(tg(a).y, tg(c).y) + root.y, .056);   // 足は 床の 下を 通らない
    const loc = (l) => { const v = V(...(l.k || [0, 0, 1])).normalize(); return l.kl ? v.applyQuaternion(W.hips) : v; }, pole = arc(loc(a), loc(c), k), r = Rig.two(root, t, pole, this.ul, this.ll);
    const back = r.pole.clone().negate(), d1 = r.mid.clone().sub(root), d2 = r.end.clone().sub(r.mid), hinge = V().crossVectors(d1, back).normalize(), R0 = frame(V(0, -1), V(0, 0, -1)).invert();
    const Wu = frame(d1, back).multiply(R0), b2 = V().crossVectors(hinge, d2), Wl = frame(d2, b2).multiply(R0);
    q[b + 'UpperLeg'] = W.hips.clone().invert().multiply(Wu); q[b + 'LowerLeg'] = Wu.clone().invert().multiply(Wl);
    const foot = (l) => l.f ? frame(V(...l.f), V(...(l.n || [0, -1, 0]))).multiply(frame(Z, V(0, -1)).invert()) : Wl.clone().multiply(bend(l.p || 0, 0, 0)), Wf = foot(a).slerp(foot(c), k);
    q[b + 'Foot'] = Wl.clone().invert().multiply(Wf); q[b + 'Toes'] = bend(-((a.t || 0) + ((c.t || 0) - (a.t || 0)) * k)); P['knee' + s] = r.mid; P['ank' + s] = r.end; P['hip' + s] = root;
  }
  arm(s, A, B, k, W, P, add) {
    const b = BONE[s], sx = s === 'R' ? 1 : -1, q = this.q, a = A['a' + s], c = B['a' + s], base = this.off[b + 'Shoulder'].clone().applyQuaternion(W.upperChest).add(P.upperChest), up0 = this.off[b + 'UpperArm'];
    const sh0 = up0.clone().applyQuaternion(W.upperChest).add(base), dir = arc(this.ref(a.w, s, W, P, sh0).sub(sh0), this.ref(c.w, s, W, P, sh0).sub(sh0), k);
    // 腕が 上がると 鎖骨も いっしょに 上がる
    const lift = Math.max(0, dir.clone().normalize().applyQuaternion(W.upperChest.clone().invert()).y), su = (a.su || 0) + ((c.su || 0) - (a.su || 0)) * k + lift * 24 + (add.shrug || 0), sb = (a.sb || 0) + ((c.sb || 0) - (a.sb || 0)) * k;
    q[b + 'Shoulder'] = Q().setFromAxisAngle(Y, sx * sb * D).multiply(Q().setFromAxisAngle(Z, sx * su * D)); const Ws = W.upperChest.clone().multiply(q[b + 'Shoulder']), root = up0.clone().applyQuaternion(Ws).add(base);
    const t = arc(this.ref(a.w, s, W, P, root).sub(root), this.ref(c.w, s, W, P, root).sub(root), k).add(root); t.y = Math.max(t.y, .05);
    const pl = (l) => { const v = V(...(l.e || [sx * .5, -.6, -.6])).normalize(); return l.el ? v.applyQuaternion(W.upperChest) : v; }, pole = arc(pl(a), pl(c), k), r = Rig.two(root, t, pole, this.ua, this.la, .998);
    const inn = r.pole.clone().negate(), d1 = r.mid.clone().sub(root), d2 = r.end.clone().sub(r.mid), hinge = V().crossVectors(d1, inn).normalize(), R0 = frame(V(sx), V(0, 0, 1)).invert();
    const Wu = frame(d1, inn).multiply(R0), Wl = frame(d2, V().crossVectors(hinge, d2)).multiply(R0), H0 = frame(V(sx), V(0, -1)).invert();
    const hand = (l) => { if (!l.f) return Wl.clone().multiply(Q().setFromAxisAngle(X, (l.r || 0) * D)); const loc = (v) => { const u = V(...v); return l.hl ? u.applyQuaternion(W.upperChest) : u; }; return frame(loc(l.f), loc(l.n || [0, -1, 0])).multiply(H0); }, Wh = hand(a).slerp(hand(c), k);
    // 前腕は、手の ひねりの 半分を うけもつ（手首だけが ねじれない）
    const rel = Wl.clone().invert().multiply(Wh), tw = Q().set(rel.x, 0, 0, rel.w).normalize(); if (!isFinite(tw.w) || tw.length() < .5) tw.identity(); const half = Q().slerp(tw, .5), Wl2 = Wl.clone().multiply(half);
    q[b + 'UpperArm'] = Ws.clone().invert().multiply(Wu); q[b + 'LowerArm'] = Wu.clone().invert().multiply(Wl2); q[b + 'Hand'] = Wl2.clone().invert().multiply(Wh);
    const g = (a.g ?? .22) + ((c.g ?? .22) - (a.g ?? .22)) * k; this.fingers(b, sx, g); P['wri' + s] = r.end; P['elb' + s] = r.mid; P['sh' + s] = root; P['hand' + s] = V(sx * .09, 0, 0).applyQuaternion(Wh).add(r.end);
  }
  fingers(b, sx, g) {
    for (const [n, m] of [['Index', .85], ['Middle', .95], ['Ring', 1.05], ['Little', 1.15]]) for (const [j, w] of [['Proximal', 55], ['Intermediate', 75], ['Distal', 45]]) this.q[b + n + j] = Q().setFromAxisAngle(Z, -sx * g * w * m * D);
    this.q[b + 'ThumbMetacarpal'] = Q().setFromAxisAngle(Y, -sx * (12 + g * 14) * D).multiply(Q().setFromAxisAngle(Z, -sx * 14 * D)); this.q[b + 'ThumbProximal'] = Q().setFromAxisAngle(Y, -sx * (6 + g * 26) * D); this.q[b + 'ThumbDistal'] = Q().setFromAxisAngle(Y, -sx * (4 + g * 34) * D);
  }
  /** VRM の 正規化した 骨へ 書きこむ */
  apply(h) { for (const n in this.q) { const b = h.getNormalizedBoneNode(n); if (b) b.quaternion.copy(this.q[n]); } h.getNormalizedBoneNode('hips').position.copy(this.hips); }
}

// ── ポーズの データを 左右に ひっくり返す
const mv = (v) => (typeof v[0] === 'string' ? [v[0].replace(/[LR]$/, (c) => (c === 'L' ? 'R' : 'L')), -v[1], v[2], v[3]] : [-v[0], v[1], v[2]]);
const ml = (l) => { const o = { ...l }; for (const k of ['a', 'k', 'f', 'n', 'w', 'e']) if (o[k]) o[k] = mv(o[k]); return o; };
const mb = (b) => b && [b[0], -b[1], -b[2]];
export const mirror = (p) => ({ ...p, hp: mv(p.hp), hr: mb(p.hr) || [0, 0, 0], bk: mb(p.bk) || [0, 0, 0], nk: mb(p.nk) || [0, 0, 0], lL: ml(p.lR), lR: ml(p.lL), aL: ml(p.aR), aR: ml(p.aL) });
export const ease = ez;
