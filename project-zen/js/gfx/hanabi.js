// js/gfx/hanabi.js — 花火: shells of light that open as fast as you move, and hang there open when you stop. All of them are one draw.
import * as THREE from 'three';
const V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), N = 150, SHELLS = 5, PAIRS = [[0xffc35a, 0xfff0c8], [0x9fd4ff, 0xf2f8ff], [0xd9b8ff, 0xffe9b0], [0xffe08a, 0x9fd4ff]];
// directions spread evenly over a ball, no two shells turned the same way
const DIRS = Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
export class Hanabi {
  constructor(scene) {
    this.list = []; this.m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0).scale(0.016, 0.1, 0.016), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }), N * SHELLS); this.m.frustumCulled = false; this.m.count = 0; scene.add(this.m);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = V(); this.P = V(); this.D = V(); this.C = new THREE.Color(); this.n = 0; this.due = 0;
  }
  // R: how wide it opens; t: how long it has been open already
  burst(p, R = 2.2, t = 0, life = 4.2) { const [a, b] = PAIRS[this.n % PAIRS.length].map((c) => new THREE.Color(c)); this.list.push({ p: p.clone(), R, t, life, a, b, turn: new THREE.Quaternion().setFromAxisAngle(Y, this.n++ * 1.7) }); if (this.list.length > SHELLS) this.list.shift(); this.at(); }
  clear() { this.list = []; this.m.count = 0; }
  update(gdt) { if (!this.list.length) return; this.due += gdt; if (this.due < 0.004) return; /* while you stand still there is next to nothing to do */ const dt = this.due; this.due = 0; for (const s of this.list) s.t += dt; this.list = this.list.filter((s) => s.t < s.life); this.at(); }
  at() {
    let n = 0; for (const s of this.list) { const e = Math.exp(-2.4 * s.t), big = 0.55 + 0.42 * s.R, fade = Math.min(1, (s.life - s.t) / 1.6); for (let i = 0; i < N; i++) {
      const core = i % 4 === 0, r = s.R * (core ? 0.5 : 0.9 + 0.1 * ((i * 7919) % 11) / 11), d = this.D.copy(DIRS[i]).applyQuaternion(s.turn); this.P.copy(s.p).addScaledVector(d, r * (1 - e)); this.P.y -= 0.2 * s.t * s.t; d.multiplyScalar(r * 2.4 * e); d.y -= 0.32 * s.t; const v = d.length();
      // what glows goes out piece by piece, not all at once
      const k = Math.max(0.001, big * Math.min(1, fade * 1.7 - ((i * 31) % 17) / 24)); this.m.setMatrixAt(n, this.M.compose(this.P, this.Q.setFromUnitVectors(Y, d.normalize()), this.S.set(k, k * (0.5 + Math.min(1.7, v * 0.4)), k))); this.m.setColorAt(n++, this.C.copy(core ? s.b : s.a)); } }
    this.m.count = n; this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
  }
}
