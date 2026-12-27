// js/game/parts.js — needles, the orbs you touch to choose, and words that hang in the air.
import * as THREE from 'three';
import { COLORS, GROUND } from '../config.js';
import { english } from '../i18n.js';
const V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, ...o });

// a glass needle: slow enough to read, with the path it has flown drawn behind it
const nGeo = new THREE.OctahedronGeometry(1, 0).scale(0.02, 0.15, 0.02), tGeo = new THREE.CylinderGeometry(0.006, 0.0015, 1, 6, 1, true).translate(0, -0.5, 0);
const mats = { foe: flat(COLORS.shu), player: flat(COLORS.gold) }, tm = { foe: flat(COLORS.shu, { transparent: true, opacity: 0.42, depthWrite: false }), player: flat(COLORS.gold, { transparent: true, opacity: 0.55, depthWrite: false }) };
const bGeo = new THREE.OctahedronGeometry(1, 0).scale(0.014, 0.045, 0.014), sGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.008, 4), aGeo = new THREE.OctahedronGeometry(1, 0).scale(0.012, 0.32, 0.012), GEO = { needle: nGeo, bullet: bGeo, star: sGeo, arrow: aGeo }, LEN = { needle: 1.5, bullet: 2.6, star: 0.9, arrow: 1.8 };
// style: needle | bullet (a longer wake) | star (flies on a curve) | arrow
export class Needle {
  constructor(scene, pos, dir, speed, owner = 'foe', from = null, style = 'needle', curve = null) { this.style = style; this.curve = curve;
    this.pos = pos.clone(); this.prev = pos.clone(); this.dir = dir.clone().normalize(); this.speed = speed; this.owner = owner; this.from = from; this.flown = 0; this.age = 0; this.held = null; this.gone = false; this.nearest = 9; this.seek = null;
    this.mesh = new THREE.Mesh(GEO[style], mats[owner]); this.trail = new THREE.Mesh(tGeo, tm[owner]); this.group = new THREE.Group(); this.group.add(this.mesh, this.trail); scene.add(this.group); this.sync();
  }
  hold(by, off = null) { this.held = by; this.off = off; this.flown = 0; }
  fire(dir, speed, owner, from = null) { this.held = null; this.curve = this.seek = null; this.dir.copy(dir).normalize(); this.speed = speed; this.owner = owner; this.from = from; this.flown = 0; this.age = 0; this.nearest = 9; this.prev.copy(this.pos); this.mesh.material = mats[owner]; this.trail.material = tm[owner]; }
  update(gdt) { this.prev.copy(this.pos); if (!this.held) { this.age += gdt; if (this.curve) { this.dir.addScaledVector(this.curve, gdt).normalize(); if (this.style === 'star') this.mesh.rotation.y += 14 * gdt; } this.pos.addScaledVector(this.dir, this.speed * gdt); this.flown += this.speed * gdt; if (this.age > 9 || this.pos.y < GROUND.y) this.gone = true; } this.sync(); }
  // the way it came, to the very point it left; it is yours now, so it has your colour
  unwind(gdt) { this.prev.copy(this.pos); const s = Math.min(this.flown, this.speed * gdt); this.age = Math.max(0, this.age - gdt); this.pos.addScaledVector(this.dir, -s); this.flown -= s; if (this.curve) { this.dir.addScaledVector(this.curve, -gdt).normalize(); if (this.style === 'star') this.mesh.rotation.y -= 14 * gdt; } this.nearest = 9; this.passed = false; this.tint('player'); this.sync(); return this.flown < 1e-4; }
  tint(o = this.owner) { this.mesh.material = mats[o]; this.trail.material = tm[o]; }
  sync() { this.group.position.copy(this.pos); this.group.quaternion.setFromUnitVectors(Y, this.dir); this.trail.scale.set(1, Math.max(0.001, Math.min(LEN[this.style], this.flown)), 1); this.trail.visible = this.flown > 0.02; }
  remove() { this.gone = true; this.group.parent?.remove(this.group); }
}

// footprints in the snow: one draw, the oldest go first. step() looks at both feet and leaves a print where one has come down
export class Prints {
  // marks: do they stay (snow), or is it only told where a foot came down (water, the dark)
  constructor(scene, max = 160) { this.marks = true; this.max = max; this.n = 0; const g = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2).scale(0.05, 1, 0.125); this.mesh = new THREE.InstancedMesh(g, flat(0x8fa9d6), max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.position.y = 0.007; scene.add(this.mesh); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.one = V().setScalar(1); }
  // returns where a foot has just come down, or null
  step(f) {
    if (f.flip || f.fall > 0.02 || f.pos.y > 0.1 || f.dead || f.state === 'grow') return null; let hit = null; const last = (f.printed ||= {});
    for (const s of ['L', 'R']) { if (f.rig.foot[s].y > 0.085) continue; const p = f.world('ft' + s).setY(0); if (last[s] && last[s].distanceTo(p) < 0.24) continue; last[s] = p; hit = p; if (!this.marks) continue; this.mesh.setMatrixAt(this.n % this.max, this.m.compose(p, this.q.setFromAxisAngle(Y, f.yaw + (s === 'L' ? -0.12 : 0.12)), this.one)); this.n++; }
    if (hit && this.marks) { this.mesh.count = Math.min(this.n, this.max); this.mesh.instanceMatrix.needsUpdate = true; } return hit;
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

// Two typefaces, shipped with the game (fonts/, SIL OFL): a Mincho for what is said, a Gothic for what is explained.
export const MINCHO = '"ZEN Mincho", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif', GOTHIC = '"ZEN Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif';
export const typefaces = () => Promise.race([Promise.all([['700 40px "ZEN Mincho"', '止'], ['900 40px "ZEN Mincho"', '禅'], ['500 40px "ZEN Gothic"', '止']].map(([f, t]) => document.fonts.load(f, t))), new Promise((r) => setTimeout(r, 6000))]);
// how a line is set: face, size (of the word's own), space between the letters, leading, colour
// at night the ink is light (Word.night, set by the world you are in)
// the letters of an alphabet stand close; the characters of ours want air (js/i18n.js)
const AIR = () => (english() ? 0.08 : 1);
const INKS = [['#1c2a4c', '#4c5b84', '236,242,250'], ['#f2f5ff', '#b9c6ea', '14,20,46']], STYLE = {
  title: { first: [700, MINCHO, 1, 0.16], rest: [700, MINCHO, 1, 0.16], over: [500, GOTHIC, 0.42, 0.4], lead: 1.5, mist: 0.66 },
  text: { first: [500, GOTHIC, 1, 0.1], rest: [500, GOTHIC, 1, 0.1], lead: 1.66, mist: 0.6 },
  gloss: { first: [700, MINCHO, 1, 0], rest: [700, MINCHO, 1, 0], lead: 1.4, mist: 0.6 },
  koan: { first: [700, MINCHO, 1, 0], rest: [700, MINCHO, 1, 0], lead: 1.24, mist: 0.7 },
  orb: { first: [700, MINCHO, 1, 0.12], rest: [500, GOTHIC, 0.66, 0.08], lead: 1.4, mist: 0.6 },
};
// words that hang in the world. h: the height of one line. No box, no outline: where what lies behind is dark, a little mist gathers behind them
export class Word {
  constructor(scene, h = 0.1, style = 'text') { this.c = document.createElement('canvas'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.h = h; this.style = STYLE[style]; this.fit = [0.5, 0.5]; this.in = 1; this.o = 1; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: false, toneMapped: false })); this.mesh.renderOrder = 5; scene.add(this.mesh); this.mesh.visible = false; this.text = ''; }
  // over: a small line above the first one, with a hair of a rule between them (it does not move the text itself)
  set(text, over = '') {
    if (text === this.text && over === this.over && this.night === Word.night) return this; this.night = Word.night; const [INK, SOFT, MIST] = INKS[Word.night ? 1 : 0]; this.text = text; this.over = over; this.in = 0; const st = this.style, g = this.c.getContext('2d'), px = 96, lines = String(text).split('\n');
    const air = AIR(), face = ([w, f, k, sp]) => { sp *= air; g.font = `${w} ${Math.round(px * k)}px ${f}`; g.letterSpacing = `${(px * k * sp).toFixed(1)}px`; return px * k * sp; }, put = (t, how, y, color) => { const sp = face(how); g.fillStyle = color; g.fillText(t, W / 2 + sp / 2, y); };   // the space after the last letter is not part of the line
    const wide = (t, how) => { const sp = face(how); return g.measureText(t).width - sp; }, tw = Math.max(1, ...lines.map((l, i) => wide(l, i ? st.rest : st.first)), over ? wide(over, st.over) : 0), rows = lines.map((_, i) => px * st.lead * (i ? st.rest : st.first)[2]), th = rows.reduce((a, b) => a + b, 0), up = over && st.over ? px * 1.02 : 0;
    const pad = st.mist ? px * 1.25 : 12, W = Math.ceil(tw + pad * 2), H = Math.ceil(th + 2 * (up + (st.mist ? px * 0.5 : 6))); this.c.width = W; this.c.height = H; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (st.mist && text) { g.save(); g.translate(W / 2, H / 2 - up / 2); g.scale(W / 2, (th + up) / 2 + px * 0.5); const m = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [at, k] of [[0, 1], [0.45, 0.86], [0.72, 0.42], [0.9, 0.1], [1, 0]]) m.addColorStop(at, `rgba(${MIST},${(st.mist * k).toFixed(3)})`); g.fillStyle = m; g.fillRect(-1, -1, 2, 2); g.restore(); }
    let y = (H - th) / 2; lines.forEach((l, i) => { put(l, i ? st.rest : st.first, y + rows[i] / 2, i && st.rest !== st.first && !(english() && st === STYLE.text) ? SOFT : INK); y += rows[i]; });
    if (up) { const top = (H - th) / 2; put(over, st.over, top - px * 0.6, SOFT); g.fillStyle = SOFT; g.globalAlpha = 0.55; g.fillRect(W / 2 - px * 0.5, top - px * 0.12, px, 2.5); g.globalAlpha = 1; }
    const u = this.h / (px * 1.5); this.tex.dispose(); this.tex.needsUpdate = true; this.mesh.scale.set(W * u, H * u, 1); this.fit = [tw / W / 2, (th + 2 * up) / H / 2]; this.show(); return this;
  }
  at(p, face) { this.mesh.position.copy(p); this.mesh.lookAt(face); this.show(); return this; }
  // they come up out of nothing, quickly
  tick(dt) { if (this.in < 1) { this.in = Math.min(1, this.in + dt / 0.5); this.show(); } }
  show() { const k = this.o * this.in * (2 - this.in); this.mesh.material.opacity = k; this.mesh.visible = this.o > 0.01 && !!this.text; }
  get opacity() { return this.o; } set opacity(o) { this.o = o; this.show(); }
}

// what an explosion or a stillness looks like: a shell of glass facets that opens, stays, and comes apart (game time). You see its edge, and through its middle
const SHELL = new THREE.IcosahedronGeometry(1, 3); { const p = SHELL.attributes.position, n = p.count, mid = new Float32Array(n * 3), bar = new Float32Array(n * 3), rnd = new Float32Array(n); for (let f = 0; f < n; f += 3) { const r = Math.abs(Math.sin(f * 12.9898) * 43758.5453) % 1; for (let k = 0; k < 3; k++) { for (let a = 0; a < 3; a++) mid[(f + k) * 3 + a] = (p.array[f * 3 + a] + p.array[f * 3 + 3 + a] + p.array[f * 3 + 6 + a]) / 3; bar[(f + k) * 3 + k] = 1; rnd[f + k] = r; } } SHELL.setAttribute('mid', new THREE.BufferAttribute(mid, 3)); SHELL.setAttribute('bar', new THREE.BufferAttribute(bar, 3)); SHELL.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1)); }
export class Bubble {
  // o: how strong; glint: the colour some of the facets catch
  constructor(scene, pos, r, life, color, o = 0.3, glint = 0xffffff) {
    this.pos = pos.clone(); this.r = r; this.life = life; this.t = 0;
    this.u = { uC: { value: new THREE.Color(color) }, uG: { value: new THREE.Color(glint) }, uO: { value: o }, uB: { value: 0 } };
    this.m = new THREE.Mesh(SHELL, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 mid, bar; attribute float rnd; uniform float uB; varying vec3 vN, vV, vBar; varying float vR; void main(){ float b = clamp(uB * 1.5 - rnd * 0.5, 0.0, 1.0); vec3 p = mid * (1.0 + b * (0.1 + 0.35 * rnd)) + (position - mid) * (1.0 - b); vec4 w = modelMatrix * vec4(p, 1.0); vN = normalize(mat3(modelMatrix) * mid); vV = normalize(cameraPosition - w.xyz); vBar = bar; vR = rnd; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 uC, uG; uniform float uO, uB; varying vec3 vN, vV, vBar; varying float vR; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))), rim = f * f, g = step(0.8, vR); vec3 e = vBar / max(fwidth(vBar), vec3(1e-4)); float line = 1.0 - smoothstep(0.6, 1.6, min(e.x, min(e.y, e.z))); gl_FragColor = vec4(mix(uC, uG, clamp(g * 0.75 + 0.25 * vR * (1.0 - rim), 0.0, 1.0)), clamp(uO * (0.16 + 2.4 * rim + 0.5 * g + 0.35 * line * (0.3 + rim)), 0.0, 0.85) * (1.0 - uB * uB)); \n#include <colorspace_fragment>\n }' }));
    this.m.position.copy(pos); this.m.rotation.set(pos.x, pos.z, 0); scene.add(this.m); this.update(0);
  }
  get open() { return Math.min(1, this.t / 0.14); }
  update(gdt) { this.t += gdt; this.u.uB.value = Math.min(1, Math.max(0, this.t - this.life * 0.55) / (this.life * 0.45)); this.m.scale.setScalar(Math.max(0.05, this.r * (1 - Math.pow(1 - this.open, 3)))); return this.t >= this.life; }
  has(p) { return p.distanceTo(this.pos) < this.r * this.open; }
  remove() { this.m.parent?.remove(this.m); this.m.material.dispose(); }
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
      const w = new Word(this.scene, s.big ? 0.046 : 0.03, 'orb').set(s.label); w.at(m.position.clone().add(new THREE.Vector3(0, s.ghost ? -(s.label.includes('\n') ? 0.27 : 0.235) : (s.rings?.[0] ? r * 1.6 : r) + w.mesh.scale.y * w.fit[1] + 0.012, 0)), head);
      this.list.push({ ...s, r, m, w, armed: false, glow: 0 });
    }
  }
  clear() { for (const o of this.list) { this.scene.remove(o.m, o.w.mesh); for (const g of o.m.children) { g.geometry.dispose(); g.material.dispose(); } o.m.geometry.dispose(); o.m.material.dispose(); o.w.tex.dispose(); } this.list = []; }
  update(dt, hands) {
    this.age += dt; let hit = null;
    for (const o of this.list) {
      o.w.tick(dt);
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
