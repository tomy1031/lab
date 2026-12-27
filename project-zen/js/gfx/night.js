// js/gfx/night.js — a night. What is dark is really dark (materials.js, uDark); what you see is what a lamp in your hand reaches, what a
// sound passes over (echo), and what has been lit again: every figure you break lights the lanterns around him.
import * as THREE from 'three';
import { shared } from './materials.js';

const V = () => new THREE.Vector3(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const NIGHT = { v: 7.5, far: 24 };   // how fast a sound goes (m a second of the world) and how far

// sounds that can be seen: a shell that runs outward and shows what it passes. By the world's clock: stand still and it stands too
export class Echoes {
  constructor() { this.list = []; }
  add(t, p, k = 1) { this.list.push({ t, p: p.clone(), k }); if (this.list.length > 6) this.list.shift(); }
  clear() { this.list = []; this.at(0); }
  at(t) { const on = this.list.filter((e) => t >= e.t && (t - e.t) * NIGHT.v < NIGHT.far).map((e) => ({ ...e, R: (t - e.t) * NIGHT.v })).sort((a, b) => b.t - a.t).slice(0, 3); shared.uEcho.value.forEach((u, i) => { const e = on[i]; if (e) u.set(e.p.x, e.p.y, e.p.z, e.R + 0.01); else u.w = 0; shared.uEchoK.value.setComponent(i, e ? e.k * (1 - e.R / NIGHT.far) ** 0.7 : 0); }); }
}

const DARK = new THREE.Color(0x232b4d), LIT = new THREE.Color(0xffc877);
export class Lanterns {
  // spots: [x, y, z, size]
  constructor(g, spots) {
    this.spots = spots.map(([x, y, z, s]) => ({ p: V().set(x, y, z), s, ev: [], k: -1 })); const n = spots.length, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V();
    const prof = [[0.05, -0.19], [0.1, -0.165], [0.135, -0.08], [0.142, 0], [0.135, 0.08], [0.1, 0.165], [0.05, 0.19]].map((q) => new THREE.Vector2(...q));
    this.paper = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }), n); this.caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.058, 0.058, 0.46, 6), new THREE.MeshBasicMaterial({ color: 0x0c1330 }), n);
    // the light of it on the ground
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,205,130,.75)'); r.addColorStop(0.4, 'rgba(255,180,100,.28)'); r.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    this.pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), n);
    this.spots.forEach((o, i) => { this.paper.setMatrixAt(i, M.compose(o.p, Q, S.setScalar(o.s))); this.caps.setMatrixAt(i, M); this.paper.setColorAt(i, DARK); }); for (const m of [this.paper, this.caps, this.pool]) { m.frustumCulled = false; g.add(m); } this.pool.renderOrder = 1;
    this.M = M; this.Q = Q; this.S = S; this.C = new THREE.Color(); this.share = 0;
  }
  // lit: the share that burns from the start
  start(t, lit = 0) { const order = this.spots.map((_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101)); this.spots.forEach((o) => { o.ev = [[t - 1, 0]]; }); order.slice(0, Math.round(lit * order.length)).forEach((i) => { this.spots[i].ev = [[t - 2, 1]]; }); this.at(t); }
  on(o, t) { let s = 0; for (const e of o.ev) if (e[0] <= t) s = e[1]; return s; }
  // n of them, the nearest ones that are dark, one after another
  light(t, p, n) { const dark = this.spots.filter((o) => !o.ev.at(-1)[1]).sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p)).slice(0, n); dark.forEach((o, i) => { o.ev = o.ev.filter((e) => e[0] <= t); o.ev.push([t + 0.12 + i * 0.07, 1]); }); return dark.length; }
  // a breath goes through the street, from the far end to you
  blow(t) { for (const o of this.spots) { o.ev = o.ev.filter((e) => e[0] <= t); o.ev.push([t + clamp((o.p.z + 50) / 50, 0, 1.1) * 1.1, 0]); } }
  at(t) { let sum = 0; this.spots.forEach((o, i) => { let was = 0, now = 0, since = 9; for (const e of o.ev) if (e[0] <= t) { was = now; now = e[1]; since = t - e[0]; } const k = was + (now - was) * smooth(since / 0.35); sum += k; if (Math.abs(k - o.k) < 1e-3) return; o.k = k; this.paper.setColorAt(i, this.C.copy(DARK).lerp(LIT, k)); this.paper.instanceColor.needsUpdate = true; this.pool.setMatrixAt(i, this.M.compose(this.S.set(o.p.x, 0.02, o.p.z).clone(), this.Q, this.S.setScalar(Math.max(0.001, k * (o.p.y < 2.2 ? 5.5 : 7.5) * (0.6 + 0.4 * o.s))))); this.pool.instanceMatrix.needsUpdate = true; }); this.share = sum / this.spots.length; }
}
