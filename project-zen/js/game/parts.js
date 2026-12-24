// js/game/parts.js — needles, the orbs you touch to choose, and words that hang in the air.
import * as THREE from 'three';
import { COLORS } from '../config.js';
const V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, ...o });

// a glass needle: slow enough to read, with the path it has flown drawn behind it
const nGeo = new THREE.OctahedronGeometry(1, 0).scale(0.02, 0.15, 0.02), tGeo = new THREE.CylinderGeometry(0.006, 0.0015, 1, 6, 1, true).translate(0, -0.5, 0);
const mats = { foe: flat(COLORS.shu), player: flat(COLORS.gold) }, tm = { foe: flat(COLORS.shu, { transparent: true, opacity: 0.42, depthWrite: false }), player: flat(COLORS.gold, { transparent: true, opacity: 0.55, depthWrite: false }) };
const bGeo = new THREE.OctahedronGeometry(1, 0).scale(0.014, 0.045, 0.014), sGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.008, 4), aGeo = new THREE.OctahedronGeometry(1, 0).scale(0.012, 0.32, 0.012), GEO = { needle: nGeo, bullet: bGeo, star: sGeo, arrow: aGeo }, LEN = { needle: 1.5, bullet: 2.6, star: 0.9, arrow: 1.8 };
// style: needle | bullet (a longer wake) | star (flies on a curve) | arrow
export class Needle {
  constructor(scene, pos, dir, speed, owner = 'foe', from = null, style = 'needle', curve = null) { this.style = style; this.curve = curve;
    this.pos = pos.clone(); this.prev = pos.clone(); this.dir = dir.clone().normalize(); this.speed = speed; this.owner = owner; this.from = from; this.flown = 0; this.age = 0; this.held = null; this.gone = false; this.nearest = 9;
    this.mesh = new THREE.Mesh(GEO[style], mats[owner]); this.trail = new THREE.Mesh(tGeo, tm[owner]); this.group = new THREE.Group(); this.group.add(this.mesh, this.trail); scene.add(this.group); this.sync();
  }
  hold(by, off = null) { this.held = by; this.off = off; this.flown = 0; }
  fire(dir, speed, owner, from = null) { this.held = null; this.curve = null; this.dir.copy(dir).normalize(); this.speed = speed; this.owner = owner; this.from = from; this.flown = 0; this.age = 0; this.nearest = 9; this.prev.copy(this.pos); this.mesh.material = mats[owner]; this.trail.material = tm[owner]; }
  update(gdt) { this.prev.copy(this.pos); if (!this.held) { this.age += gdt; if (this.curve) { this.dir.addScaledVector(this.curve, gdt).normalize(); if (this.style === 'star') this.mesh.rotation.y += 14 * gdt; } this.pos.addScaledVector(this.dir, this.speed * gdt); this.flown += this.speed * gdt; if (this.age > 9 || this.pos.y < 0) this.gone = true; } this.sync(); }
  // the way it came, to the very point it left; it is yours now, so it has your colour
  unwind(gdt) { this.prev.copy(this.pos); const s = Math.min(this.flown, this.speed * gdt); this.age = Math.max(0, this.age - gdt); this.pos.addScaledVector(this.dir, -s); this.flown -= s; if (this.curve) { this.dir.addScaledVector(this.curve, -gdt).normalize(); if (this.style === 'star') this.mesh.rotation.y -= 14 * gdt; } this.nearest = 9; this.passed = false; this.tint('player'); this.sync(); return this.flown < 1e-4; }
  tint(o = this.owner) { this.mesh.material = mats[o]; this.trail.material = tm[o]; }
  sync() { this.group.position.copy(this.pos); this.group.quaternion.setFromUnitVectors(Y, this.dir); this.trail.scale.set(1, Math.max(0.001, Math.min(LEN[this.style], this.flown)), 1); this.trail.visible = this.flown > 0.02; }
  remove() { this.gone = true; this.group.parent?.remove(this.group); }
}

// footprints in the snow: one draw, the oldest go first. step() looks at both feet and leaves a print where one has come down
export class Prints {
  constructor(scene, max = 160) { this.max = max; this.n = 0; const g = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2).scale(0.05, 1, 0.125); this.mesh = new THREE.InstancedMesh(g, flat(0x8fa9d6), max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.position.y = 0.007; scene.add(this.mesh); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.one = V().setScalar(1); }
  // returns where a foot has just come down, or null
  step(f) {
    if (f.flip || f.fall > 0.02 || f.pos.y > 0.1 || f.dead || f.state === 'grow') return null; let hit = null; const last = (f.printed ||= {});
    for (const s of ['L', 'R']) { if (f.rig.foot[s].y > 0.085) continue; const p = f.world('ft' + s).setY(0); if (last[s] && last[s].distanceTo(p) < 0.24) continue; last[s] = p; this.mesh.setMatrixAt(this.n % this.max, this.m.compose(p, this.q.setFromAxisAngle(Y, f.yaw + (s === 'L' ? -0.12 : 0.12)), this.one)); this.n++; hit = p; }
    if (hit) { this.mesh.count = Math.min(this.n, this.max); this.mesh.instanceMatrix.needsUpdate = true; } return hit;
  }
  clear() { this.n = 0; this.mesh.count = 0; }
}

// raindrops you have struck out of the air: they fly where your hand went, in game time, for 7 m. All of them are one draw
export class Spray {
  constructor(scene, max = 64) { this.max = max; this.reach = 7; this.list = []; this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0).scale(0.013, 0.1, 0.013), flat(0x3f6fd6), max); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = V(); this.d = V(); }
  add(pos, dir, speed = 7.5) { if (this.list.length < this.max) this.list.push({ pos: pos.clone(), prev: pos.clone(), vel: dir.clone().setLength(speed), flown: 0, gone: false }); }
  // hit(drop) is asked once for every step a drop has made
  update(gdt, hit = null) {
    if (!this.list.length) { this.mesh.count = 0; return; }
    for (const d of this.list) { d.prev.copy(d.pos); d.vel.y -= 1.6 * gdt; d.pos.addScaledVector(d.vel, gdt); d.flown += d.vel.length() * gdt; if (hit && gdt > 0) hit(d); if (d.flown > this.reach || d.pos.y < 0) d.gone = true; }
    this.list = this.list.filter((d) => !d.gone); this.list.forEach((d, i) => this.mesh.setMatrixAt(i, this.m.compose(d.pos, this.q.setFromUnitVectors(Y, this.d.copy(d.vel).normalize()), this.s.setScalar(Math.min(1, 1.6 - d.flown / this.reach * 1.3))))); this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.list = []; this.mesh.count = 0; }
}

const FONT = '"Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "Noto Serif JP", "Noto Serif CJK JP", serif';
export class Word {
  constructor(scene, h = 0.1) { this.c = document.createElement('canvas'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.h = h; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: false, toneMapped: false })); this.mesh.renderOrder = 5; scene.add(this.mesh); this.mesh.visible = false; this.text = ''; }
  set(text, color = '#1c2a4c', weight = 700) {
    if (text === this.text) return this; this.text = text; const g = this.c.getContext('2d'), px = 96, lines = String(text).split('\n'); g.font = `${weight} ${px}px ${FONT}`;
    const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 60, H = Math.round(px * 1.4 * lines.length) + 20; this.c.width = w; this.c.height = H; g.font = `${weight} ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = 'rgba(255,255,255,0.95)'; g.shadowBlur = 16;
    g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 20; g.lineJoin = 'round'; lines.forEach((l, i) => g.strokeText(l, w / 2, px * 0.75 + 10 + i * px * 1.4)); g.shadowBlur = 0; lines.forEach((l, i) => g.fillText(l, w / 2, px * 0.75 + 10 + i * px * 1.4));   // a pale rim: it must read before a dark bell as well as before snow
    
    this.tex.dispose(); this.tex.needsUpdate = true; this.mesh.scale.set(this.h * lines.length * w / H, this.h * lines.length, 1); return this;
  }
  at(p, face) { this.mesh.position.copy(p); this.mesh.lookAt(face); this.mesh.visible = !!this.text; return this; }
  get opacity() { return this.mesh.material.opacity; } set opacity(o) { this.mesh.material.opacity = o; this.mesh.visible = o > 0.01 && !!this.text; }
}

// what an explosion or a stillness looks like: a faceted sphere that opens, stays, and thins out (game time)
export class Bubble {
  constructor(scene, pos, r, life, color, o = 0.3) { this.pos = pos.clone(); this.r = r; this.life = life; this.t = 0; this.o = o; this.m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, fog: false })); this.w = new THREE.LineSegments(new THREE.EdgesGeometry(this.m.geometry), new THREE.LineBasicMaterial({ color, transparent: true, opacity: o * 1.6 })); this.m.add(this.w); this.m.position.copy(pos); scene.add(this.m); this.update(0); }
  get open() { return Math.min(1, this.t / 0.14); }
  update(gdt) { this.t += gdt; const k = Math.max(0, 1 - Math.max(0, this.t - this.life * 0.7) / (this.life * 0.3)); this.m.scale.setScalar(Math.max(0.05, this.r * (1 - Math.pow(1 - this.open, 3)))); this.m.material.opacity = this.o * k; this.w.material.opacity = this.o * 1.6 * k; return this.t >= this.life; }
  has(p) { return p.distanceTo(this.pos) < this.r * this.open; }
  remove() { this.m.parent?.remove(this.m); }
}

// an orb within arm's reach: just touch it. No pointing, no speed, no distance.
export class Orbs {
  constructor(scene) { this.scene = scene; this.list = []; this.age = 0; }
  // specs: { id, label, big?, color?, off:[right, down, forward] } around the head
  show(specs, head, yaw) {
    this.clear(); this.age = 0; const q = new THREE.Quaternion().setFromAxisAngle(Y, yaw);
    for (const s of specs) {
      const r = s.r || (s.big ? 0.075 : 0.042), m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: s.color ?? COLORS.glass, roughness: 0.12, flatShading: true, transparent: true, opacity: 0.86, envMapIntensity: 1.2, fog: false }));
      m.position.copy(head).add(new THREE.Vector3(s.off[0], s.off[1], -s.off[2]).applyQuaternion(q)); m.visible = !s.ghost; this.scene.add(m);
      // one stroke of the brush around it, not quite closed, facing you; a second, lying, for empty hands
      (s.rings || []).forEach((on, k) => { if (!on) return; const g = new THREE.Mesh(new THREE.TorusGeometry(r * (k ? 1.36 : 1.6), 0.0022, 5, 44, k ? 6.2832 : 5.7), new THREE.MeshBasicMaterial({ color: COLORS.ai, fog: false })); g.rotation.order = 'YXZ'; g.face = Math.atan2(head.x - m.position.x, head.z - m.position.z); g.rotation.set(k ? Math.PI / 2 - 0.35 : 0, g.face, k ? 0 : 1.9); m.add(g); });
      const w = new Word(this.scene, s.big ? 0.042 : 0.026).set(s.label); w.at(m.position.clone().add(new THREE.Vector3(0, s.ghost ? -(s.label.includes('\n') ? 0.27 : 0.235) : (s.rings?.[0] ? r * 1.6 : r) + (s.big ? 0.042 : 0.026) * s.label.split('\n').length / 2 + 0.016, 0)), head);
      this.list.push({ ...s, r, m, w, armed: false, glow: 0 });
    }
  }
  clear() { for (const o of this.list) { this.scene.remove(o.m, o.w.mesh); for (const g of o.m.children) { g.geometry.dispose(); g.material.dispose(); } o.m.geometry.dispose(); o.m.material.dispose(); o.w.tex.dispose(); } this.list = []; }
  update(dt, hands) {
    this.age += dt; let hit = null;
    for (const o of this.list) {
      let d = 9; for (const h of hands) if (h.tracked && h.source !== 'desktop') { const e = h.pos.distanceTo(o.m.position); if (e < d) { d = e; o.hand = h; } }
      if (d > o.r + 0.09 || this.age > 1.2) o.armed = true;                 // a hand already there does not choose by accident
      if (this.age > 0.35 && o.armed && d < o.r + 0.05) hit ||= o;
      const near = Math.max(o.look ? 1 : 0, 1 - Math.max(0, d - o.r - 0.05) / 0.2); o.glow += (Math.max(0, near) - o.glow) * Math.min(1, dt * 14);
      o.m.scale.setScalar(Math.min(1, this.age * 4) * (1 + 0.22 * o.glow)); o.m.rotation.y += dt * 0.5; for (const g of o.m.children) g.rotation.y = g.face - o.m.rotation.y; o.m.material.emissive.set(o.m.material.color).multiplyScalar(0.5 * o.glow);
    }
    return hit;
  }
  gaze(pos, fwd) { let best = null; for (const o of this.list) { const a = V().subVectors(o.m.position, pos).normalize().angleTo(fwd); o.look = false; if (a < 0.2 && (!best || a < best.a)) best = { o, a }; } if (best) best.o.look = true; return best?.o || null; }
}

// the palm that stops things: a thin ring that closes as its strength runs out
export class PalmRing {
  constructor(scene, R) { this.R = R; this.g = new THREE.Group(); scene.add(this.g);
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(R, 24), flat(0x5b8fe0, { transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.004, 5, 36), flat(0x2f62c0, { transparent: true, opacity: 0.9 })); this.in = new THREE.Mesh(new THREE.TorusGeometry(R, 0.0025, 5, 36), flat(0x5b8fe0, { transparent: true, opacity: 0.7 })); this.g.add(this.disc, this.ring, this.in); this.g.visible = false; this.k = 0; this.pulse = 0; }
  update(dt, on, pos, dir, energy) { this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 16); this.pulse = Math.max(0, this.pulse - dt * 3); this.g.visible = this.k > 0.03; if (!this.g.visible) return; if (pos) { this.g.position.copy(pos); this.g.lookAt(pos.clone().add(dir)); } this.g.scale.setScalar(this.k * (1 + 0.12 * this.pulse)); this.in.scale.setScalar(Math.max(0.05, energy)); this.disc.material.opacity = 0.1 + 0.3 * this.pulse; }
}
