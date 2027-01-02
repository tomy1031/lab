// js/gfx/daruma.js — だるまさんがころんだ. 達磨 sat nine years with his face to a wall (無門関 第四十一則: "Bring me your heart and I will
// quiet it"). He counts ten beats with his back to you — by HIS clock, not yours — and turns round. While he looks, nobody moves.
// On his back hang ten beads: with every beat one more is lit, so you see how long you still have.
// His eyes are white; when a wish has come true, one paints them in.
import * as THREE from 'three';
import { lit, glow } from './materials.js';
import { weld } from './onedraw.js';

const DARK = new THREE.Color(0x5a1713), LIT = new THREE.Color(0xfff3dc);
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
export class Daruma {
  constructor(g, x, y, z, k) {
    const red = lit(0xd8321f, { roughness: 0.34, env: 0.9, facet: true }), pale = lit(0xf3e6d2, { roughness: 0.7, env: 0.4, facet: true }), ink = lit(0x1a1d2c, { roughness: 0.6, env: 0.5, facet: true }), gilt = lit(0xe2b45a, { roughness: 0.35, metalness: 0.4, facet: true });
    const o = this.g = new THREE.Group(); o.position.set(x, y, z); o.scale.setScalar(k); g.add(o); const put = (m, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const q = new THREE.Mesh(geo, m); q.position.set(...p); q.rotation.set(...r); q.scale.set(...s); o.add(q); return q; };
    const prof = [[0.01, 0], [0.62, 0.02], [0.86, 0.22], [0.98, 0.6], [0.95, 1.0], [0.82, 1.4], [0.72, 1.62], [0.6, 1.9], [0.34, 2.12], [0.01, 2.2]].map((q) => new THREE.Vector2(...q)); put(red, new THREE.LatheGeometry(prof, 20), [0, 0, 0], [0, 0.1, 0]);
    // the face looks along +z
    put(pale, new THREE.SphereGeometry(0.55, 14, 10), [0, 1.42, 0.36], [0, 0, 0], [1, 0.82, 0.86]); for (const s of [-1, 1]) {
      put(ink, new THREE.TorusGeometry(0.2, 0.06, 5, 10, 2.3), [s * 0.22, 1.56, 0.78], [-0.2, s * 0.3, s > 0 ? 0.25 : Math.PI - 2.3 - 0.25]); put(ink, new THREE.TorusGeometry(0.19, 0.055, 5, 10, 2.2), [s * 0.27, 1.16, 0.76], [0.25, s * 0.35, s > 0 ? -2.4 : Math.PI + 0.2]);
      put(gilt, new THREE.TorusGeometry(0.3, 0.02, 4, 12, 2.4), [s * 0.44, 0.56, 0.78], [-0.05, s * 0.5, s > 0 ? -0.6 : 1.4]); put(gilt, new THREE.TorusGeometry(0.17, 0.018, 4, 10, 2.4), [s * 0.44, 0.52, 0.82], [-0.05, s * 0.5, s > 0 ? -0.6 : 1.4]); }
    put(pale, new THREE.ConeGeometry(0.07, 0.16, 4), [0, 1.36, 0.85], [0.25, 0.78, 0]); put(ink, new THREE.BoxGeometry(0.24, 0.028, 0.05), [0, 1.13, 0.8]); weld(o, 'daruma');
    this.white = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); this.shu = glow(0xff2a12); this.eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(new THREE.CircleGeometry(0.115, 20), this.white); e.position.set(s * 0.2, 1.43, 0.853); e.rotation.set(-0.02, s * 0.24, 0); o.add(e); return e; });
    this.dots = this.eyes.map((e) => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.066, 16), new THREE.MeshBasicMaterial({ color: 0x14172a, fog: false })); d.position.copy(e.position); d.position.z += 0.012; d.rotation.copy(e.rotation); d.visible = false; o.add(d); return d; });
    // a string of ten on his back, from his left shoulder round to the right
    this.beads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.105, 0), new THREE.MeshBasicMaterial({ fog: false }), 10); const M = new THREE.Matrix4(); for (let i = 0; i < 10; i++) { const a = (i - 4.5) / 4.5, y = 0.78 + 0.62 * a * a, rad = 0.99 - 0.17 * Math.max(0, y - 1), w = a * 0.98; M.makeRotationY(i).setPosition(Math.sin(w) * rad, y, -Math.cos(w) * rad); this.beads.setMatrixAt(i, M); } this.beads.frustumCulled = false; o.add(this.beads); this.count(0);
    this.on(false);
  }
  // so many of the ten are lit
  count(n) { if (this.lit === n) return; this.lit = n; for (let i = 0; i < 10; i++) this.beads.setColorAt(i, i < n ? LIT : DARK); this.beads.instanceColor.needsUpdate = true; }
  on(yes) { this.play = yes; this.count(0); this.g.visible = yes; this.t = 0; this.n = 0; this.mode = 'wait'; this.yaw = Math.PI; this.g.rotation.y = Math.PI; for (const d of this.dots) d.visible = false; for (const e of this.eyes) e.material = this.white; this.round = 0; }
  // ten beats, then he looks. Each round the beats fall differently; the longer you take, the quicker he counts. ease: he looks away sooner
  tempo() { const r = this.round, a = [0.34, 0.27, 0.4, 0.22, 0.32][r % 5]; return (i) => a * (r % 3 === 1 ? 1.35 - i * 0.07 : r % 3 === 2 ? 0.72 + i * 0.06 : 1); }
  get watching() { return this.play && this.mode === 'look'; }
  // seconds until he looks
  get due() { return !this.play ? 99 : this.mode === 'count' ? Math.max(0, this.next - this.t) + (9 - this.n) * 0.3 : this.mode === 'wait' ? 9 : 0; }
  // real time. ev: what he did in this step
  update(dt, ease = 0) {
    const ev = []; if (!this.play) return ev; this.t += dt; const turn = (to, s) => { this.yaw += (to - this.yaw) * (1 - Math.exp(-dt * s)); this.g.rotation.y = this.yaw; };
    if (this.mode === 'done' || this.mode === 'wait') this.count(0);
    if (this.mode === 'done') { turn(0, 5); this.dots.forEach((d, i) => { d.visible = this.t > 0.5 + i * 0.45; }); return ev; }
    if (this.mode === 'wait') { turn(Math.PI, 9); if (this.t > (this.round ? 0.5 : 1.4)) { this.mode = 'count'; this.t = 0; this.n = -1; this.next = 0; this.beat = this.tempo(); } }
    else if (this.mode === 'count') { const k = (this.n + 1) / 10; turn(Math.PI - 0.55 * smooth(k * 1.2 - 0.2), 10); if (this.t >= this.next) { this.n++; this.next = this.t + this.beat(this.n) * (1 + 0.15 * ease); if (this.n >= 9) { this.mode = 'look'; this.t = 0; this.over = 0; ev.push('look'); for (const e of this.eyes) e.material = this.shu; } ev.push(this.n); this.count(this.n + 1); } }
    else if (this.mode === 'look') { turn(0, 16); if (this.t > 1.9 - 0.2 * ease) { this.mode = 'wait'; this.t = 0; this.round++; for (const e of this.eyes) e.material = this.white; ev.push('away'); } }
    return ev;
  }
  // how much you moved while he looked. → 0 … 1: caught
  watch(dt, T, ease = 0) { if (!this.watching || this.t < 0.38) return 0; this.over = Math.max(0, this.over + (T > 0.22 + 0.05 * ease ? dt * (0.6 + T) : -dt * 0.5)); return Math.min(1, this.over / 0.2); }
  finish() { if (!this.play) return; this.mode = 'done'; this.t = 0; for (const e of this.eyes) e.material = this.white; }
}
