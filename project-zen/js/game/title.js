// js/game/title.js — the frame of the story (docs/DESIGN.md §6): you are sitting. A bell has just been struck, and the
// whole game happens before its sound has died away.
//   Bell   : swings and rings in a world that does not wait for you — until you take hold of it, and everything stops
//   Emblem : the character 禅, gathered out of the hanging rain by your own movement; touch it and it breaks into the game
//   Enso   : the circle that closes around you when you really sit down and keep still
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { lit } from '../gfx/materials.js';
const V = () => new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export class Emblem {
  constructor(scene, n = 4200) {
    this.n = n; this.k = 0; this.b = -1; this.h = 1; this.pts = []; const c = document.createElement('canvas'), Z = 160; c.width = c.height = Z; const g = c.getContext('2d', { willReadFrequently: true }); g.font = `900 ${Z * 0.86}px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Noto Serif CJK JP", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('禅', Z / 2, Z * 0.53);
    const d = g.getImageData(0, 0, Z, Z).data, on = []; for (let i = 0; i < Z * Z; i++) if (d[i * 4 + 3] > 128) on.push(i); const r = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let i = 0; i < n; i++) { const o = on.length ? on[Math.floor((i + r()) / n * on.length) % on.length] : Math.floor(r() * Z * Z), a = r() * 6.283, q = 1 + r() * 2.2; this.pts.push({ to: new THREE.Vector3((o % Z + r()) / Z - 0.5, 0.5 - (Math.floor(o / Z) + r()) / Z, (r() - 0.5) * 0.03), from: new THREE.Vector3(Math.cos(a) * q, (r() - 0.35) * 3.2, Math.sin(a) * q * 0.8), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), out: new THREE.Vector3(r() - 0.5, r() - 0.4, 0.35 + r()).normalize().multiplyScalar(0.8 + r() * 2.6), s: 0.6 + r() * 0.8, d: r() * 0.55 }); }
    this.m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), lit(0x2b3f74, { roughness: 0.15, env: 1.3, facet: true }), n); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.tint = this.m.material.color;
  }
  show(pos, h, face, k = 0) { this.m.position.copy(pos); this.m.lookAt(face); this.h = h; this.k = k; this.b = -1; this.m.visible = true; this.write(); }
  hide() { this.m.visible = false; this.b = -1; }
  burst() { if (this.m.visible && this.b < 0) { this.b = 0; this.k = Math.max(this.k, 0.9); } }
  update(dk, dt) { if (!this.m.visible) return; if (this.b >= 0) { this.b += dt / 0.9; if (this.b >= 1) return this.hide(); } else { if (this.k >= 1 && dk < 1e-5) return; this.k = Math.min(1, this.k + dk); } this.write(); }
  write() {
    const h = this.h, b = Math.max(0, this.b), out = 1 - Math.pow(1 - b, 2.4), fade = b > 0 ? 1 - ease(b) : 1;
    this.pts.forEach((p, i) => { const e = ease((this.k - p.d) / 0.42); P.lerpVectors(p.from, p.to, e).addScaledVector(p.out, out).multiplyScalar(h); Q.identity().slerp(p.q, e); if (b) Q.multiply(Q2.setFromAxisAngle(S.set(0.3, 0.9, 0.2).normalize(), b * 5 * p.s)); const t = h * 0.0068 * p.s * fade, long = 1 + 5 * (1 - e); this.m.setMatrixAt(i, M.compose(P, Q, S.set(t, t * long, t))); }); this.m.instanceMatrix.needsUpdate = true;
  }
}

export class Bell {
  constructor(scene) {
    this.g = new THREE.Group(); this.L = 1.9; this.t = 0; this.held = false; this.g.visible = false; scene.add(this.g); const prof = [[0.001, 0.075], [0.02, 0.073], [0.032, 0.06], [0.037, 0.03], [0.041, -0.02], [0.05, -0.052], [0.056, -0.062], [0.047, -0.062], [0.034, -0.02]].map((p) => new THREE.Vector2(...p));
    this.bell = new THREE.Mesh(new THREE.LatheGeometry(prof, 12), lit(0x33446e, { roughness: 0.22, metalness: 0.55, env: 1.5, facet: true })); this.bell.material.side = THREE.DoubleSide; const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1.82, 4).translate(0, 0.985, 0), new THREE.MeshBasicMaterial({ color: COLORS.ai })), clap = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 0), new THREE.MeshBasicMaterial({ color: COLORS.shu, toneMapped: false })), tag = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.09, 0.002), clap.material); clap.position.y = -0.065; tag.position.y = -0.135; this.bell.add(thread, clap, tag); this.g.add(this.bell); this.pos = V();
  }
  show(p, amp = 0.13) { this.g.position.copy(p).add(new THREE.Vector3(0, this.L, 0)); this.amp = amp; this.t = 0; this.held = false; this.side = 1; this.g.visible = true; this.update(0); }
  hide() { this.g.visible = false; }
  // returns true at the moment it rings (the end of every swing)
  update(gdt) { if (!this.g.visible) return false; if (!this.held) this.t += gdt; const a = this.amp * Math.sin(this.t * 2.6); this.bell.position.set(Math.sin(a) * this.L, -Math.cos(a) * this.L, 0); this.bell.rotation.z = a; this.pos.copy(this.g.position).add(this.bell.position); const s = Math.sign(Math.cos(this.t * 2.6)), hit = s !== this.side && !this.held; this.side = s; return hit; }
}

export class Enso {
  constructor(scene) { const g = new THREE.RingGeometry(0.66, 0.74, 120, 1, Math.PI / 2, -Math.PI * 1.94), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = (i % 121) / 120, w = 1 + 0.035 * Math.sin(k * 23) - 0.05 * k; p.setXY(i, p.getX(i) * w, p.getY(i) * w); } this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: COLORS.ai, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); this.m.rotation.x = -Math.PI / 2; this.m.position.y = 0.012; this.m.visible = false; this.n = g.index.count; scene.add(this.m); }
  set(k, at) { this.m.visible = k > 0.005; if (at) { this.m.position.x = at.x; this.m.position.z = at.z; } this.m.geometry.setDrawRange(0, Math.floor(this.n / 6 * Math.min(1, k)) * 6); }
}

// calligraphy standing in the world: columns from right to left
export const vertical = (cols) => { const n = Math.max(...cols.map((c) => c.length)); return Array.from({ length: n }, (_, r) => cols.slice().reverse().map((c) => c[r] || '　').join('　')).join('\n'); };
