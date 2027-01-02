// js/avatar.js — a player you see: the opponent (ハル), and yourself on PC and in the demo. The body stands in a
// ready stance (knees bent, on the toes, leaning in), hops as the other strikes, runs with side steps, and strokes:
// the stroke is built backwards from the plan, so at the contact the paddle is exactly where the ball is, with the
// planned face (normal) and swing velocity — a backswing before it and a follow-through after. Arms and legs are
// two-bone IK. The head and the eyes follow the ball, look at you between points, and the face and a few gestures
// (a bow, a small fist, an "oops", a clap on the paddle, a nod) show what it thinks of the last ball.
import * as THREE from 'three';
import { BLADE, HALF_T } from './paddle.js';
import { BALL_R } from './physics.js';
import { buildPaddle, RUBBER_COLORS } from './paddlemesh.js';
import { limb } from './rig.js';
import { buildFigure, LEN } from './figure.js';
import { WRIST, ON_PALM, inPaddle } from './hands.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const _d = V(), _pp = V(), _m = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _q = new THREE.Quaternion();
/** two-bone IK: the middle joint from root to target with lengths a, b, bending toward the direction `pole` → out; pulls the target within reach */
function bend(root, target, a, b, pole, out) {
  _d.subVectors(target, root);
  let L = _d.length() || 1e-6;
  const max = (a + b) * 0.998;
  if (L > max) { target.copy(root).addScaledVector(_d, max / L); _d.multiplyScalar(max / L); L = max; }
  _d.divideScalar(L);
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  _pp.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  return out.copy(root).addScaledVector(_d, x).addScaledVector(_pp, h);
}
const hermite = (p0, m0, k0, p1, m1, k1, s, out) => {
  const s2 = s * s, s3 = s2 * s;
  return out.copy(p0).multiplyScalar(2 * s3 - 3 * s2 + 1).addScaledVector(m0, k0 * (s3 - 2 * s2 + s)).addScaledVector(p1, -2 * s3 + 3 * s2).addScaledVector(m1, k1 * (s3 - s2));
};

/** paddle rotation whose face (FH: +Z, BH: −Z) has normal n and whose handle→tip points as near to d0 as it can */
export function paddleBasis(n, d0, wing, out = new THREE.Quaternion()) {
  _z.copy(n).multiplyScalar(wing === 'bh' ? -1 : 1);
  _y.copy(d0).addScaledVector(n, -d0.dot(n));
  if (_y.lengthSq() < 1e-6) _y.set(0, 1, 0).addScaledVector(n, -n.y);
  _y.normalize();
  return out.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y, _z).normalize(), _y, _z));
}
/** the hand (paddle origin) that puts the face's contact point under the ball at P */
export function handFor(P, n, q, wing) {
  const s = wing === 'bh' ? -1 : 1;
  return P.clone().addScaledVector(n, -BALL_R).sub(V(0, BLADE.yc + BLADE.sweetY, s * HALF_T).applyQuaternion(q));
}

/** how long each gesture lasts (s) */
const ACTS = { bow: 1.9, joy: 1.5, oops: 1.9, clap: 2.0, nod: 1.1, wave: 1.9 };
/** faces: the mouth, brows (up m, slant rad: + is stern), eyes ('open', 'shut' laughing, 'wide') */
const FACES = {
  calm: ['smile', 0, 0, 'open'], keen: ['smile', -0.003, 0.15, 'open'], firm: ['firm', -0.004, 0.20, 'open'], happy: ['laugh', 0.007, -0.05, 'open'], joy: ['laugh', 0.009, -0.08, 'shut'],
  oh: ['oh', 0.013, -0.10, 'wide'], sad: ['sad', 0.003, -0.38, 'open'], kind: ['smile', 0.008, -0.08, 'open'], bow: ['smile', 0, 0, 'shut'],
};
const FREE_HANDS = ['handL', 'restL', 'fistL'];
const MOUTHS = ['smile', 'laugh', 'oh', 'sad', 'firm'];

const LOOKS = {
  c: { skin: 0xf0c3a0, hair: 0x6b3a20, brow: 0x2f1a12, hairStyle: 'short', shirt: 0xd8323c, trim: 0xffffff, shorts: 0x1a2036, band: 0xe23a44, shoe: 0xd8323c },
  p: { skin: 0xe8b894, hair: 0x2e1c16, brow: 0x241510, hairStyle: 'tail', shirt: 0x1f55a8, trim: 0xffd23f, shorts: 0x14161c, band: 0xffd23f, shoe: 0x1f55a8 },
};

export class Avatar {
  /** opts: { side (the half it plays on), fhColor, bhColor, model (a detailed paddle: seen from near), lite } */
  constructor(scene, opts = {}) {
    this.side = opts.side ?? -1;
    this.f = V(0, 0, -this.side); this.r = V(this.side, 0, 0);     // forward (to the net) and to its right
    const rub = (k) => (RUBBER_COLORS[k] || RUBBER_COLORS.red).top;
    const fig = buildFigure({ ...LOOKS[this.side < 0 ? 'c' : 'p'], paddle: opts.model ? false : { fh: rub(opts.fhColor || 'red'), bh: rub(opts.bhColor || 'black') } }, { shadows: !opts.lite });
    this.root = new THREE.Group();
    this.root.add(fig.mesh);
    scene.add(this.root);
    this.B = fig.bones;
    this.paddle = opts.model ? buildPaddle({ fhColor: opts.fhColor || 'red', bhColor: opts.bhColor || 'black', lite: opts.lite }) : new THREE.Object3D();
    scene.add(this.paddle);
    this.padPos = V(); this.padQ = new THREE.Quaternion();
    this.anim = null; this.act = null;
    this.face = 'calm'; this.faceT = 0; this.base = 'calm';
    this.blink = 2; this.clock = 0;
    this.hop = 0; this.stepPh = 0;
    this.yaw = 0; this.pitch = 0; this.brow = [0, 0];
    this.feet = null;
    this.lean = 0.42; this.turn = 0; this.hipY = 0.82;
    this.free = V(); this.freeSet = false; this.elL = V(); this.holdT = 9;
    this.grip = inPaddle('R');
    this.wristR = WRIST.clone().applyMatrix4(this.grip);
    this.wristL = V(-WRIST.x, WRIST.y, WRIST.z); this.ballL = V(-ON_PALM.x, ON_PALM.y, ON_PALM.z);
    // scratch
    this.t = { p: V(), q: new THREE.Quaternion(), rp: V(), rq: new THREE.Quaternion(), hips: V(), neck: V(), fT: V(), rT: V(), s: V(), w: V(), e: V(), want: V(), look: V(), a: V(), pole: V(), k: V(), n: V(), u: V() };
    this.visible = true;
  }
  setVisible(v) { this.visible = v; this.root.visible = v; this.paddle.visible = v; }

  /** a gesture; it gives way to the next stroke */
  play(name) { this.act = { name, t: 0, dur: ACTS[name] }; }
  /** a face for a while (then the base face again) */
  show(face, secs = 1.2) { this.face = face; this.faceT = secs; }
  /** the small hop as the other player strikes */
  split() { if (!this.act) this.hop = 1; }

  // a point beside the body: metres to its right, up from the floor, toward the net
  at(body, r, y, f, out) { return out.set(body.x, y, body.z).addScaledVector(this.r, r).addScaledVector(this.f, f); }

  readyPose(body, p, q) {
    const { n, u } = this.t;
    this.at(body, 0.13, 0.98 + this.bob, 0.42, p);
    n.copy(this.f).multiplyScalar(0.6).addScaledVector(this.r, -0.75).normalize();
    u.copy(this.f).multiplyScalar(0.7).addScaledVector(UP, 0.55).addScaledVector(this.r, 0.25);
    paddleBasis(n, u, 'fh', q);
  }

  /** set up the stroke for a new plan (from now until the contact) */
  plan(pl, now) {
    const { f, r } = this;
    const n = V(pl.n.x, pl.n.y, pl.n.z);
    const vp = V(pl.vp.x, pl.vp.y, pl.vp.z);
    const sp = vp.length();
    const P = V(pl.P.x, pl.P.y, pl.P.z);
    const wing = pl.wing || 'fh';
    // where the tip points at contact
    let d0;
    if (pl.shot === 'push') d0 = f.clone().multiplyScalar(0.8).addScaledVector(r, wing === 'fh' ? 0.6 : -0.6);
    else if (wing === 'fh') d0 = r.clone().multiplyScalar(0.85).addScaledVector(f, 0.35).addScaledVector(UP, pl.shot === 'serve' ? -0.4 : -0.15);
    else d0 = r.clone().multiplyScalar(-0.85).addScaledVector(f, 0.25).addScaledVector(UP, 0.3);
    const qc = paddleBasis(n, d0, wing);
    const hc = handFor(P, n, qc, wing);
    const tc = pl.tAbs;
    const Tb = Math.min(0.45, Math.max(0.16, 0.14 + 0.014 * sp));
    const dir = sp > 0.01 ? vp.clone().divideScalar(sp) : f.clone();
    const back = 0.12 + 0.026 * sp;
    const hb = hc.clone().addScaledVector(dir, -back);
    if (pl.shot === 'loop') hb.y -= 0.12;
    const yaw = (wing === 'fh' ? 1 : -1) * (0.5 + 0.02 * sp) * -this.side;
    const qb = new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(qc);
    const hf = hc.clone().addScaledVector(dir, 0.10 + 0.02 * sp).add(V(0, 0.08 + 0.006 * sp, 0));
    const qf = new THREE.Quaternion().setFromAxisAngle(UP, -yaw * 0.8).multiply(qc);
    this.anim = { t0: now, tb: Math.max(now + 0.05, tc - Tb), tc, tf: tc + 0.18 + 0.006 * sp, p0: this.padPos.clone(), q0: this.padQ.clone(), hb, qb, hc, qc, vp, hf, qf, wing, sp, src: pl };
    this.act = null;
  }

  /** where the paddle is at time t */
  pose(t, body, p, q) {
    const A = this.anim, Z = this.t.k.set(0, 0, 0), { rp, rq } = this.t;
    if (!A) { this.readyPose(body, p, q); return; }
    if (t < A.tb) {
      const s = smooth((t - A.t0) / Math.max(0.05, A.tb - A.t0));
      p.copy(A.p0).lerp(A.hb, s); q.copy(A.q0).slerp(A.qb, s);
    } else if (t < A.tc) {
      const T = A.tc - A.tb, s = (t - A.tb) / T;
      hermite(A.hb, Z, 0, A.hc, A.vp, T, s, p); q.copy(A.qb).slerp(A.qc, smooth(s * 1.15));
    } else if (t < A.tf) {
      const T = A.tf - A.tc, s = (t - A.tc) / T;
      hermite(A.hc, A.vp, T, A.hf, Z, 0, s, p); q.copy(A.qc).slerp(A.qf, smooth(s));
    } else {
      const s = smooth((t - A.tf) / 0.45);
      this.readyPose(body, rp, rq);
      if (s >= 1) { this.anim = null; p.copy(rp); q.copy(rq); return; }
      p.copy(A.hf).lerp(rp, s); q.copy(A.qf).slerp(rq, s);
    }
  }

  /**
   * bot: its body {x,z,vx,vz} and plans; t: sim time; ball: the ball position; hold: the ball resting on the free
   * hand (before a toss) or null; eyes: { at: the other player's eyes, onBall: look at the ball, else at them }.
   */
  update(bot, t, dt, ball, hold, eyes) {
    const body = bot.body, B = this.B, S = this.t, { f, r } = this;
    this.clock += dt;
    const speed = Math.hypot(body.vx, body.vz);
    // on the toes while the ball is in play, breathing otherwise
    this.bob = eyes && eyes.onBall ? 0.010 * Math.sin(this.clock * 13) * (1 - Math.min(1, speed)) : 0.004 * Math.sin(this.clock * 2.2);
    this.hop = Math.max(0, this.hop - dt / 0.30);
    const up = this.hop > 0 ? Math.sin(Math.PI * this.hop) * 0.045 : 0;

    const pl = bot.plan || (bot.lastPlan && bot.lastPlan.tAbs > t - 0.5 ? bot.lastPlan : null);
    if (pl && (!this.anim || this.anim.src !== pl) && pl.tAbs > t - 0.01) this.plan(pl, t);
    this.pose(t, body, S.p, S.q);

    // ── the gesture, blended over the stance ──
    const act = this.act;
    let g = 0, u = 0, lean = 0.42, hipY = 0.82, nod = 0, roll = 0, down = 0;
    const free = S.want;
    this.at(body, -0.22, 0.98 + this.bob, 0.36, free);
    if (act) {
      act.t += dt;
      if (act.t >= act.dur) this.act = null;
      else {
        u = act.t / act.dur;
        g = smooth(act.t / 0.28) * smooth((act.dur - act.t) / 0.34);
        const { a, rq } = S, beat = act.t * 2 * Math.PI;
        rq.copy(S.q); a.copy(S.p);
        switch (act.name) {
          case 'bow': {
            const k = smooth(Math.sin(Math.PI * clamp((u - 0.12) / 0.76, 0, 1)) * 1.5), y = 0.70 - 0.20 * k;       // the hands slide down the thighs
            this.at(body, 0.18, y, 0.17, a); paddleBasis(S.n.copy(r).multiplyScalar(-1), S.u.copy(f).multiplyScalar(0.5).addScaledVector(UP, -0.9), 'fh', rq);
            free.lerp(this.at(body, -0.18, y, 0.17, S.w), g);
            lean += g * (0.02 + 0.55 * k); hipY += 0.05 * g; down = g * 0.45; break;
          }
          case 'joy': {
            const k = Math.max(0, Math.sin(act.t * 9)) * 0.09;
            this.at(body, 0.27, 1.26 - k, 0.24, a); paddleBasis(S.n.copy(r).multiplyScalar(-0.8).addScaledVector(f, 0.6).normalize(), S.u.copy(UP).addScaledVector(f, 0.2), 'fh', rq);
            free.lerp(this.at(body, -0.27, 1.16 - k, 0.24, S.w), g);
            lean -= 0.22 * g; hipY += (0.03 - k * 0.3) * g; break;
          }
          case 'oops':
            this.at(body, 0.27, 0.80, 0.16, a); paddleBasis(S.n.copy(r).multiplyScalar(-1), S.u.copy(f).addScaledVector(UP, -0.5), 'fh', rq);
            free.lerp(this.at(body, -0.17, 1.60 + 0.012 * Math.sin(beat * 2.4), 0.0, S.w), g);
            lean -= 0.26 * g; hipY += 0.045 * g; roll = 0.20 * g; nod = 0.06 * g; break;
          case 'clap': {
            const k = Math.abs(Math.sin(act.t * 10.5));
            this.at(body, 0.13, 1.06, 0.36, a); paddleBasis(S.n.copy(r).multiplyScalar(-1).addScaledVector(f, 0.25).normalize(), S.u.copy(UP).addScaledVector(f, 0.45), 'fh', rq);
            free.lerp(this.at(body, -0.005 - 0.15 * k, 1.19, 0.41, S.w), g);
            lean -= 0.24 * g; hipY += 0.045 * g; nod = -0.05 * g; break;
          }
          case 'wave':
            free.lerp(this.at(body, -0.36 + 0.06 * Math.sin(beat * 1.9), 1.52, 0.20, S.w), g);
            lean -= 0.24 * g; hipY += 0.045 * g; roll = 0.06 * Math.sin(beat * 0.95) * g; break;
          default: nod = 0.20 * Math.max(0, Math.sin(u * Math.PI * 4)) * g; lean -= 0.12 * g; break;
        }
        S.p.lerp(a, g); S.q.slerp(rq, g);
      }
    }
    this.padPos.copy(S.p); this.padQ.copy(S.q);
    this.paddle.position.copy(S.p); this.paddle.quaternion.copy(S.q);
    if (this.paddle.userData.tick) this.paddle.userData.tick(dt);
    if (!this.visible) return;

    // ── hips, torso ──
    const ease = 1 - Math.exp(-dt * 14);
    this.lean += (lean - this.lean) * ease;
    this.hipY += (hipY - Math.min(0.05, speed * 0.02) - this.hipY) * ease;
    const { hips, neck, fT, rT } = S;
    hips.set(body.x, this.hipY + this.bob + up, body.z).addScaledVector(f, -0.05 - 0.16 * Math.max(0, this.lean - 0.42));
    _d.subVectors(S.p, hips);
    const turn = (1 - down * 2) * clamp(Math.atan2(_d.dot(r) - 0.12, Math.max(0.12, _d.dot(f))) * 0.62, -0.75, 0.75);
    this.turn += (turn - this.turn) * (1 - Math.exp(-dt * 22));
    fT.copy(f).applyAxisAngle(UP, -this.turn); rT.crossVectors(fT, UP);
    neck.copy(hips).addScaledVector(UP, 0.03 + LEN.torso * Math.cos(this.lean)).addScaledVector(fT, LEN.torso * Math.sin(this.lean));
    S.s.copy(hips).addScaledVector(UP, 0.03);
    limb(B.torso, S.s, neck, LEN.torso, fT);
    // the torso's own up and front, for what hangs on it
    const uT = S.u.subVectors(neck, S.s).normalize(), nT = S.n.copy(fT).addScaledVector(uT, -fT.dot(uT)).normalize();
    _z.copy(f).applyAxisAngle(UP, -this.turn * 0.35);
    B.hips.position.copy(hips); B.hips.quaternion.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(UP, _z), UP, _z)); B.hips.rotateX(this.lean * 0.35);

    // ── the head and the eyes ──
    const hd = S.a.copy(neck).addScaledVector(uT, 0.045).addScaledVector(UP, 0.135).addScaledVector(fT, 0.028);
    const at = eyes && !eyes.onBall && eyes.at ? eyes.at : ball;
    const lk = S.look.set(at.x, at.y, at.z).sub(hd);
    const flat = Math.hypot(lk.x, lk.z), wantYaw = Math.atan2(lk.dot(r), lk.dot(f)), wantPitch = Math.atan2(lk.y, Math.max(0.05, flat));
    const hy = clamp(wantYaw, -1.0, 1.0) * (1 - down * 2), hp = clamp(wantPitch, -0.30, 0.30) * (1 - down) - down * 1.5;
    const eh = 1 - Math.exp(-dt * 11);
    this.yaw += (hy - this.yaw) * eh; this.pitch += (hp - this.pitch) * eh;
    // z: where the face points
    _z.copy(f).applyAxisAngle(UP, -this.yaw);
    _z.multiplyScalar(Math.cos(this.pitch - nod)).addScaledVector(UP, Math.sin(this.pitch - nod));
    _x.crossVectors(UP, _z).normalize(); _y.crossVectors(_z, _x);
    B.head.position.copy(hd);
    B.head.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    if (roll) B.head.rotateZ(roll);
    S.w.copy(neck).addScaledVector(uT, -0.02); S.e.copy(hd).addScaledVector(UP, -0.09).addScaledVector(fT, -0.012);
    limb(B.neck, S.w, S.e, B.neck.userData.len, fT);
    this.features(dt, clamp((wantYaw - this.yaw) / 0.7, -1, 1), clamp((wantPitch - this.pitch) / 0.6, -1, 1));

    // ── the paddle arm ──
    B.handR.position.copy(S.p); B.handR.quaternion.copy(S.q);
    const sh = S.s.copy(neck).addScaledVector(uT, -0.075).addScaledVector(rT, 0.175);
    const w = S.w.copy(this.wristR).applyQuaternion(S.q).add(S.p);
    sh.addScaledVector(_d.subVectors(w, sh), Math.max(0, _d.length() - 0.5) * 0.25);        // the shoulder goes with a long reach
    S.k.copy(w);
    bend(sh, S.k, LEN.upper, LEN.fore, S.pole.copy(rT).multiplyScalar(0.55).addScaledVector(UP, -1).addScaledVector(nT, -0.35), S.e);
    limb(B.upperR, sh, S.e, LEN.upper, nT); limb(B.foreR, S.e, w, LEN.fore, nT);

    // ── the free arm: under the ball, or for balance ──
    const sl = S.s.copy(neck).addScaledVector(uT, -0.075).addScaledVector(rT, -0.175);
    this.holdT = hold ? 0 : this.holdT + dt;
    const palm = this.holdT < 0.45;
    if (palm) {
      // the open hand, palm up, the fingers toward the net
      _y.copy(f).multiplyScalar(-1).addScaledVector(r, -0.35).normalize(); _x.copy(UP);
      _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z.crossVectors(_x, _y)));
      if (hold) this.free.set(hold.x, hold.y, hold.z).sub(_d.copy(this.ballL).applyQuaternion(_q));
    } else {
      if (!this.freeSet) { this.free.copy(free); this.freeSet = true; }
      this.free.lerp(free, 1 - Math.exp(-dt * 16));
      _y.subVectors(this.elL.lengthSq() ? this.elL : sl, this.free).normalize();
      _x.copy(rT).multiplyScalar(0.75).addScaledVector(UP, -0.65);
      if (act && act.name === 'wave') _x.copy(f); else if (act && act.name === 'clap') _x.copy(rT); else if (act && act.name === 'oops') _x.copy(UP).multiplyScalar(-1).addScaledVector(rT, 0.5);
      _x.addScaledVector(_y, -_x.dot(_y)).normalize();
      _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z.crossVectors(_x, _y)));
    }
    const kind = palm || (act && (act.name === 'wave' || act.name === 'clap')) ? 'handL' : act && act.name === 'joy' ? 'fistL' : 'restL';
    for (const h of FREE_HANDS) { B[h].position.copy(this.free); B[h].quaternion.copy(_q); B[h].scale.setScalar(h === kind ? 1 : 1e-4); }
    const wl = S.w.copy(this.wristL).applyQuaternion(_q).add(this.free);
    S.k.copy(wl);
    const high = clamp((wl.y - 1.25) * 3, 0, 1);
    bend(sl, S.k, LEN.upper, LEN.fore, S.pole.copy(rT).multiplyScalar(-0.6 - high).addScaledVector(UP, -1 + 0.8 * high).addScaledVector(nT, -0.3), this.elL);
    limb(B.upperL, sl, this.elL, LEN.upper, nT); limb(B.foreL, this.elL, wl, LEN.fore, nT);

    // ── legs: feet planted apart, stepping when moving ──
    if (!this.feet) this.feet = { r: V(body.x, 0, body.z).addScaledVector(r, 0.33), l: V(body.x, 0, body.z).addScaledVector(r, -0.33) };
    this.stepPh += dt * (3 + speed * 6);
    const wide = act && g > 0.5 ? (act.name === 'bow' ? 0.12 : 0.21) : 0.33;
    for (const s of [1, -1]) {
      const K = s > 0 ? 'R' : 'L', ft = this.feet[s > 0 ? 'r' : 'l'];
      S.want.set(body.x, 0, body.z).addScaledVector(r, s * wide).addScaledVector(f, s > 0 ? -0.07 : 0.05);
      const lift = up * 0.8 + (speed > 0.2 ? Math.max(0, Math.sin(this.stepPh + (s > 0 ? 0 : Math.PI))) * 0.06 : 0);
      ft.lerp(S.want, Math.min(1, dt * (speed > 0.2 ? 14 : 6)));
      const hip = S.s.copy(hips).addScaledVector(r, s * 0.082).addScaledVector(UP, -0.045);
      const ankle = S.k.set(ft.x, 0.088 + lift, ft.z);
      const out = S.look.copy(f).addScaledVector(r, s * 0.42).normalize();             // knees and toes a little out
      bend(hip, ankle, LEN.thigh, LEN.shin, out, S.e);
      limb(B['thigh' + K], hip, S.e, LEN.thigh, out); limb(B['shin' + K], S.e, ankle, LEN.shin, out);
      B['foot' + K].position.copy(ankle);
      B['foot' + K].quaternion.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(UP, out), UP, out));
    }
  }

  /** the face: ex, ey: how far the eyes turn beyond the head (−1 … 1) */
  features(dt, ex, ey) {
    if (this.faceT > 0 && (this.faceT -= dt) <= 0) this.face = this.base;
    const B = this.B, [mouth, by, bz, eye] = FACES[this.faceT > 0 ? this.face : this.base];
    for (const m of MOUTHS) B[m].scale.setScalar(m === mouth ? 1 : 1e-4);
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.2;
    const lid = this.blink < 0 ? Math.max(0.06, Math.abs(this.blink + 0.065) / 0.065) : 1;
    const k = 1 - Math.exp(-dt * 16);
    this.brow[0] += (by - this.brow[0]) * k; this.brow[1] += (bz - this.brow[1]) * k;
    for (const [s, q] of [['R', 1], ['L', -1]]) {
      const shut = eye === 'shut';
      B['shut' + s].scale.setScalar(shut ? 1 : 1e-4);
      B['open' + s].scale.set(shut ? 1e-4 : eye === 'wide' ? 1.1 : 1, shut ? 1e-4 : lid * (eye === 'wide' ? 1.14 : 1), shut ? 1e-4 : 1);
      const px = -ex * 0.0062, py = ey * 0.0082;        // the face looks along +z; its own right is −x
      const P = B['pupil' + s].position;
      P.x += (px - P.x) * k; P.y += (py - P.y) * k; P.z = 0.0068 - 22 * (P.x * P.x + P.y * P.y);
      const W = B['brow' + s];
      if (W.userData.y === undefined) W.userData.y = W.position.y;
      W.position.y = W.userData.y + this.brow[0]; W.rotation.z = q * this.brow[1];
    }
  }
}
