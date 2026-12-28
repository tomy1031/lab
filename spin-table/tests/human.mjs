// tests/human.mjs — a person to play against the game without a headset: reads the ball late, meets it a few
// centimetres and hundredths of a second off, with the face, the swing's direction and its speed off by normal
// errors, on a paddle tracked at 72 Hz. Used by tests/assist.mjs to see what the assist is worth to whom.
import * as THREE from 'three';
import { copyBall, makeBall, step, H, G } from '../js/physics.js';
import { BLADE, HALF_T, PaddleBody } from '../js/paddle.js';
import { predict } from '../js/planner.js';

const D2R = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

export class Human {
  /** o: { face, lift, yaw (sd, degrees), pos (sd, m), time (sd, s), pace (sd of the swing speed, part), swing: { close, lift, speed } } */
  constructor(o, rng) {
    this.o = o; this.rng = rng;
    this.body = new PaddleBody({});
    this.plan = null; this.seen = -1; this.met = 0; this.tried = 0;
  }
  n(sd) { return sd * Math.sqrt(-2 * Math.log(Math.max(1e-9, this.rng()))) * Math.cos(2 * Math.PI * this.rng()); }
  /** where and when to meet the ball: near the top of its bounce, at arm's length behind the end line */
  read(sim) {
    const S = predict(copyBall(sim.ball, makeBall()), 1, 2, sim.rally.expect === 'return');
    if (!S.legal) return;
    let best = null, cost = 1e9;
    for (let i = S.bounceIdx + 30; i < S.states.length; i += 4) {
      const p = S.states[i].p;
      if (p.y < 0.8 || p.z < 1.2 || p.z > 2.3 || Math.abs(p.x) > 1.2) continue;
      const c = Math.abs(p.z - 1.6) + 0.6 * Math.abs(p.y - 1.0);
      if (c < cost) { cost = c; best = S.states[i]; }
    }
    if (best) this.swing(best.p, sim.time + best.t, this.o.swing);
  }
  /** a toss from the free hand, struck as it falls: down and forward, onto the own half first */
  serve(sim) {
    const p = { x: 0.12, y: 1.0, z: 1.55 }, v = { x: 0, y: Math.sqrt(2 * G * 0.3) * 1.05, z: 0 };
    if (!sim.tossBall(p, v)) return;
    const b = makeBall(p, v);
    let t = 0;
    while (b.v.y > 0 || b.p.y > 0.98) { step(b, H); t += H; }
    this.swing(b.p, sim.time + t, { close: 12, lift: -14, speed: 2.6 });
  }
  swing(P, t, sw) {
    const o = this.o;
    const yaw = Math.atan2(P.x, P.z + 0.9) / D2R + this.n(o.yaw);     // toward the middle of the far half
    const close = (sw.close + this.n(o.face)) * D2R, lift = (sw.lift + this.n(o.lift)) * D2R;
    const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw * D2R).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4()
      .makeBasis(V(0, Math.cos(close), -Math.sin(close)), V(1, 0, 0), V(0, -Math.sin(close), -Math.cos(close)))));
    const dir = V(0, Math.sin(lift), -Math.cos(lift)).applyAxisAngle(UP, yaw * D2R);
    const speed = Math.max(1, sw.speed * (1 + this.n(o.pace)));
    const at = V(P.x + this.n(o.pos), P.y + this.n(o.pos), P.z).sub(V(0, BLADE.yc + BLADE.sweetY, HALF_T + 0.02).applyQuaternion(q));
    this.plan = { t: t + this.n(o.time), at, dir, speed, q };
    this.tried++;
  }
  /** once per frame, before sim.update(dt) */
  frame(sim, dt) {
    const r = sim.rally;
    if (sim.phase === 'serveWait' && sim.time > sim.phaseT + 0.6) this.serve(sim);
    const coming = sim.live && r && r.last === 'c' && (r.expect === 'oppBounce' || r.expect === 'return') && sim.ball.v.z > 0;
    if (!coming) { this.seen = -1; if (this.plan && sim.time > this.plan.t + 0.15) this.plan = null; }
    else if (this.seen < 0) this.seen = sim.time;
    if (coming && !this.plan && sim.time - this.seen > (this.o.react ?? 0.15)) this.read(sim);
    const p = this.plan;
    if (p) {
      const lead = Math.max(-0.35, Math.min(0.12, sim.time + dt - p.t));
      this.body.setPose(p.at.clone().addScaledVector(p.dir, p.speed * lead), p.q, dt);
      this.body.enabled = sim.time + dt - p.t < 0.13;
    } else { this.body.valid = false; this.body.enabled = false; }
  }
}
