// js/gfx/bamboo.js — stalks within reach of a blade. Cut one and it slides along the slant you cut, leans toward the nearest
// figure, and comes down — as fast as you move. What it lands on shatters.
import * as THREE from 'three';
import { lit } from './materials.js';
const TOP = 6.4, R = 0.046, NODE = 0.43, SEG = 7, UP = new THREE.Vector3(0, 1, 0), LIGHT = new THREE.Color(0x86b896), DARK = new THREE.Color(0x3f7258), FACE = new THREE.Color(0xf1f4dd);
// from y0 to y1 above the ground, its own origin at y0; s0, s1: the slant of each end [per x, per z]
function stalkGeo(y0, y1, s0, s1) {
  const pos = [], col = [], idx = [], ring = (y, r, c, s = [0, 0]) => { const o = pos.length / 3; for (let i = 0; i < SEG; i++) { const a = i / SEG * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, y - y0 + x * s[0] + z * s[1], z); col.push(c.r, c.g, c.b); } return o; }, join = (a, b) => { for (let i = 0; i < SEG; i++) { const j = (i + 1) % SEG; idx.push(a + i, b + i, a + j, a + j, b + i, b + j); } }, cap = (y, r, s, up) => { const o = ring(y, r, FACE, s); for (let i = 1; i < SEG - 1; i++) idx.push(o, up ? o + i + 1 : o + i, up ? o + i : o + i + 1); };
  const rad = (y) => R * (1 - 0.45 * y / TOP); let last = ring(y0, rad(y0), LIGHT, s0); if (y0 > 0) cap(y0, rad(y0), s0, false);
  for (let y = (Math.floor((y0 + 0.08) / NODE) + 1) * NODE; y < y1 - 0.08; y += NODE) {
    const r = rad(y); for (const [d, k, c] of [[-0.012, 1, LIGHT], [-0.011, 1.16, DARK], [0.011, 1.16, DARK], [0.012, 1, LIGHT]]) { const n = ring(y + d, r * k, c); join(last, n); last = n; }
    if (y > 2.5) for (let i = 0; i < 3; i++) { const a = y * 7.3 + i * 2.1, L = 0.34 + 0.2 * Math.sin(y * 3 + i), o = pos.length / 3, p = (d, w, h) => { pos.push(Math.cos(a) * d - Math.sin(a) * w, y - y0 + h, Math.sin(a) * d + Math.cos(a) * w); col.push(DARK.r, DARK.g, DARK.b); }; p(0.03, 0, 0); p(L * 0.45, 0.035, 0.05); p(L * 0.45, -0.035, 0.05); p(L, 0, -0.1); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  join(last, ring(y1, rad(y1), LIGHT, s1)); if (y1 < TOP) cap(y1, rad(y1), s1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export class Grove {
  // at: [angle° (0 ahead, + right), metres]
  constructor(group, at) { this.g = group; this.at = at; this.mat = lit(0xffffff, { roughness: 0.45, env: 0.8, facet: true, vertexColors: true, side: THREE.DoubleSide }); this.whole = stalkGeo(0, TOP, [0, 0], [0, 0]); this.up = []; this.down = []; this.reset(); }
  mesh(geo, x, y, z) { const m = new THREE.Mesh(geo, this.mat); m.position.set(x, y, z); this.g.add(m); return m; }
  reset() {
    if (this.fresh) return; for (const s of [...this.up, ...this.down]) { this.g.remove(s.m); if (s.m.geometry !== this.whole) s.m.geometry.dispose(); }
    this.up = this.at.map(([a, d]) => { const x = Math.sin(a * Math.PI / 180) * d, z = -Math.cos(a * Math.PI / 180) * d; return { x, z, y1: TOP, m: this.mesh(this.whole, x, 0, z) }; }); this.down = []; this.fresh = true;
  }
  // a blade from a to b, its tip having come from `was`, moving along v. foes: where figures stand (it leans after them until it is well on its way). → where it was cut, or null
  cut(a, b, was, v, foes = []) {
    for (const s of this.up) for (const [p, q] of [[a, b], [was, b]]) {
      const dx = q.x - p.x, dz = q.z - p.z, L = dx * dx + dz * dz; if (L < 1e-6) continue; const t = Math.min(1, Math.max(0, ((s.x - p.x) * dx + (s.z - p.z) * dz) / L)), y = p.y + (q.y - p.y) * t; if (Math.hypot(p.x + dx * t - s.x, p.z + dz * t - s.z) > R + 0.03 || y < 0.35 || y > s.y1 - 0.12) continue;
      const n = new THREE.Vector3().subVectors(b, a).cross(v); if (n.y < 0) n.negate(); n.normalize(); const k = 1 / Math.max(0.55, n.y), sl = [-n.x * k, -n.z * k], from = new THREE.Vector3(s.x, 0, s.z), dir = from.clone().normalize(); let best = null;
      for (const f of foes) { const to = new THREE.Vector3(f.x - s.x, 0, f.z - s.z), d = to.length(); if (d < 0.3 || d > s.y1 - y + 0.2) continue; to.normalize(); const c = to.dot(dir); if (c > -0.35 && (!best || d < best.d)) best = { d, to, f }; } if (best) dir.copy(best.to);
      const old = s.m.geometry, tall = s.y1; this.g.remove(s.m); this.down.push({ x: s.x, z: s.z, y: y, y0: y, len: tall - y, dir, foe: best?.f, t: 0, m: this.mesh(stalkGeo(y, tall, sl, s.top || [0, 0]), s.x, y, s.z) }); s.m = this.mesh(stalkGeo(0, y, [0, 0], sl), s.x, 0, s.z); s.y1 = y; s.top = sl; if (old !== this.whole) old.dispose(); this.fresh = false;
      return new THREE.Vector3(s.x, y, s.z);
    }
    return null;
  }
  // gdt: game time. → stalks coming down now: { a, b (segment), dir, landed (this very moment) }
  update(gdt) {
    const out = []; for (const s of this.down) { if (s.lying) continue; s.t += gdt; if (s.foe && s.t < 0.95) { const to = new THREE.Vector3(s.foe.x - s.x, 0, s.foe.z - s.z); if (to.lengthSq() > 0.04) s.dir.lerp(to.normalize(), 1 - Math.exp(-gdt * 5)).normalize(); } const th = Math.min(Math.PI / 2 - 0.012, 0.16 * s.t + 0.82 * s.t * s.t); s.y = Math.max(0.05, s.y0 - 2.2 * s.t * s.t); const off = Math.min(0.22, 0.3 * s.t);
      s.m.position.set(s.x + s.dir.x * off, s.y, s.z + s.dir.z * off); s.m.quaternion.setFromAxisAngle(new THREE.Vector3().crossVectors(UP, s.dir), th); if (th >= Math.PI / 2 - 0.013 && s.y <= 0.051) s.lying = true;
      const b = new THREE.Vector3(0, s.len, 0).applyQuaternion(s.m.quaternion).add(s.m.position); out.push({ a: s.m.position.clone(), b, dir: s.dir, steep: th, landed: !!s.lying }); }
    return out;
  }
}
