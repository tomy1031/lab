// actor.js — 歩く・くもに のって とぶ・手に のる。Character を 部屋の 中で 動かす。
import * as THREE from 'three';
import { Character } from './character.js';
import { Kit } from './kingdom.js';
const angD = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
let cloudM = null;
export function cloud() { if (!cloudM) { const k = new Kit(); for (const [x, y, z, r] of [[0, 0, 0, .52], [.4, -.05, .05, .36], [-.42, -.04, 0, .38], [.1, -.02, .34, .36], [-.12, -.03, -.34, .36], [.32, -.07, -.25, .28], [-.3, -.07, .28, .28]]) k.ball('#fff6f0', [x, y - .3, z], [r, r * .62, r], '#ffffff'); cloudM = k.mesh(); } return cloudM.clone(); }

export class Actor {
  constructor(id, size, scene) { this.id = id; this.size = size; this.ch = new Character(id, { size }); this.g = this.ch.group; scene.add(this.g); this.pos = this.g.position; this.yaw = 0; this.goal = null; this.fly = null; this.held = null; this.hover = false; this.think = 2 + Math.random() * 3; this.cl = cloud(); this.cl.scale.setScalar(.001); this.g.add(this.cl); this.cl.position.y = .02; this.face = null; this.onStep = null; }
  put(p, yaw) { this.pos.copy(p); if (yaw != null) this.yaw = yaw; this.goal = this.fly = null; }
  /** 近くは はねて、遠くや 段差は くもで 行く */
  go(p, { fly, sp = 1 } = {}) { return new Promise((ok) => { const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), dy = Math.abs(p.y - this.pos.y); this.ch.pose = 'stand'; if (fly || d > .55 || dy > .035) { const T = Math.min(2.8, .9 + d / .8); this.goal = null; this.fly = { a: this.pos.clone(), b: p.clone(), t: 0, T, h: .1 + d * .16, ok }; } else { this.fly = null; this.goal = { p: p.clone(), sp, ok }; } }); }
  update(dt, user) {
    const c = this.ch; let v = 0, want = null, air = this.hover ? 1 : 0;
    if (this.held) { const h = this.held; this.pos.lerp(h.pos, 1 - Math.exp(-14 * dt)); want = Math.atan2(user.x - this.pos.x, user.z - this.pos.z); }
    else if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + dt / f.T); const e = f.t * f.t * (3 - 2 * f.t); this.pos.lerpVectors(f.a, f.b, e); this.pos.y += Math.sin(e * Math.PI) * f.h; want = f.t < .9 ? Math.atan2(f.b.x - f.a.x, f.b.z - f.a.z) : null; if (Math.hypot(f.b.x - f.a.x, f.b.z - f.a.z) < .02) want = null; air = 1; c.tilt = .12 * Math.sin(e * Math.PI); if (f.t >= 1) { this.fly = null; c.squash(-2.2); f.ok(); } }
    else if (this.goal) { const g = this.goal, dx = g.p.x - this.pos.x, dz = g.p.z - this.pos.z, d = Math.hypot(dx, dz); want = Math.atan2(dx, dz); const s = Math.min(this.size * 1.35 * g.sp, d / Math.max(dt, .001)); if (d < .006) { this.goal = null; g.ok(); } else { const turn = Math.max(0, Math.cos(angD(this.yaw, want))); v = s * turn; this.pos.x += (dx / d) * v * dt; this.pos.z += (dz / d) * v * dt; this.pos.y += (g.p.y - this.pos.y) * Math.min(1, dt * 8); v /= this.size; } }
    if (want == null && this.face) want = Math.atan2(this.face.x - this.pos.x, this.face.z - this.pos.z);
    if (want != null) this.yaw += angD(this.yaw, want) * (1 - Math.exp(-7 * dt)); this.g.rotation.y = this.yaw;
    const cs = this.cl.scale.x + (air - this.cl.scale.x) * (1 - Math.exp(-7 * dt)); this.cl.scale.setScalar(Math.max(.001, cs)); this.cl.visible = cs > .02; c.alt = cs * .1 + (air ? Math.sin(c.t * 2.2) * .02 : 0); this.cl.position.y = c.alt + .03; if (c.shadow) c.shadow.visible = cs < .5 && !this.held;
    const ph = c.hop % 1; c.vel = v; c.update(dt); if (v > .05 && ph < .72 && c.hop % 1 >= .72) this.onStep?.();
  }
}
