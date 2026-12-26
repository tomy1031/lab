// js/game/ghost.js — 倩女離魂 (無門関 第三十五則): a girl's soul left her, and there were two of her. Which was the real one?
// Turn time back, and who you were just now is still there, a step beside you. He does once more what you did, with what you held.
// You are free to do something else. What he does belongs to a moment of the world: turn back again, and he does it again.
import * as THREE from 'three';
import { Vessel, DIM } from '../enemy/rig.js';
import { makeMesh } from '../objects/items.js';
import { COLORS } from '../config.js';

const V = () => new THREE.Vector3(), clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// what you did, by the world's clock
export class Past {
  constructor() { this.clear(); }
  clear() { this.frames = []; this.acts = []; }
  step(at, head, hands) {
    const f = this.frames; if (f.length && at - f.at(-1).at < 1 / 60) return; f.push({ at, p: head.pos.clone(), f: head.fwd.clone(), h: hands.map((h) => h.tracked ? { p: h.disp.clone(), q: (h.holding ? h.holding.quat : h.quat).clone(), k: h.holding && !h.holding.spec.spring ? h.holding.type : null } : null) }); if (f.length > 460) f.shift();
  }
  // kind: shot | arrow | throw | push | blow. p: from where, dir: whither
  act(at, kind, o) { this.acts.push({ at, kind, ...o }); if (this.acts.length > 80) this.acts.shift(); }
  // everything after a moment leaves you
  take(from) { const cut = (list) => { const i = list.findIndex((x) => x.at >= from); return i < 0 ? [] : list.splice(i); }; return { frames: cut(this.frames), acts: cut(this.acts) }; }
}

export class Ghost {
  // side: where he stands (−1 left, 1 right); all: { frames, acts } up to the moment you turned back
  constructor(scene, side, all, tall) {
    this.scene = scene; this.frames = all.frames; this.acts = all.acts; this.off = new THREE.Vector3(side * 0.95, 0, 0.12); this.tall = tall; this.to = this.frames.at(-1).at; this.from = this.to; this.at = this.to; this.gone = false; this.k = 0; this.held = [null, null];
    this.rig = new Vessel(scene, { seed: 3 }); this.rig.mat.userData.uniforms.uGlass.value.set(COLORS.ai).lerp(new THREE.Color(0x4f7fe0), 0.45); this.yaw = Math.PI; this.head = V(); this.hands = [V(), V()]; this.q = [new THREE.Quaternion(), new THREE.Quaternion()]; this.pose(this.to, 0);
  }
  frame(at) { const f = this.frames; let lo = 0, hi = f.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (f[m].at <= at) lo = m; else hi = m; } const a = f[lo], b = f[hi]; return [a, b, b.at > a.at ? clamp((at - a.at) / (b.at - a.at), 0, 1) : 0]; }
  // is he there at that moment?
  has(at) { return at >= this.from - 1e-6 && at < this.to; }
  // aim: { q, k }: his weapon turns to whoever he is about to shoot
  pose(at, dt, aim = null) {
    const [a, b, k] = this.frame(at), r = this.rig, g = r.group; this.at = at; this.head.lerpVectors(a.p, b.p, k).add(this.off); const f = V().lerpVectors(a.f, b.f, k);
    if (Math.hypot(f.x, f.z) > 0.2) { const d = Math.atan2(f.x, f.z) - this.yaw; this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (dt ? 1 - Math.exp(-dt * 8) : 1); }
    const s = clamp(this.tall / (DIM.headY - 0.02), 0.75, 1.2); g.position.set(this.head.x, 0, this.head.z); g.rotation.y = this.yaw; g.scale.setScalar(s); g.updateMatrixWorld(true); r.crouch = clamp((DIM.headY - 0.02 - this.head.y / s) / 0.24, 0, 3.4); r.headLook.set(0, f.y, 1);
    [0, 1].forEach((i) => { const A = a.h[i], B = b.h[i], on = A && B, t = r.handTarget[i ? 'L' : 'R']; if (on) { this.hands[i].lerpVectors(A.p, B.p, k).add(this.off); this.q[i].slerpQuaternions(A.q, B.q, k); if (aim?.hand === i) this.q[i].slerp(aim.q, aim.k); t.copy(r.toLocal(this.hands[i])); } else { t.set(i ? -0.2 : 0.2, 0.92, 0.1); this.hands[i].copy(this.head).add(V().set(i ? 0.2 : -0.2, -0.6, 0)); }
      const kind = on ? A.k : null, h = this.held[i]; if (h?.kind !== kind) { h?.m.parent?.remove(h.m); this.held[i] = kind ? { kind, m: makeMesh(kind) } : null; if (kind) this.scene.add(this.held[i].m); } if (this.held[i]) { this.held[i].m.position.copy(this.hands[i]); this.held[i].m.quaternion.copy(this.q[i]); } });
    r.pose(dt); r.updateWorld();
  }
  show(on) { this.rig.group.visible = on; for (const h of this.held) if (h) h.m.visible = on; }
  // what he does between two moments
  between(a, b) { return this.acts.filter((e) => e.at > a && e.at <= b); }
  next(at, within) { return this.acts.find((e) => e.at > at && e.at - at < within && e.kind !== 'blow'); }
  chest() { return this.rig.toWorld(this.rig.j.chest); }
  remove() { this.gone = true; for (const h of this.held) h?.m.parent?.remove(h.m); this.rig.remove(); }
}
