// vr/fireplay.js — making fire in the headset with both hands on the real thing, in place of the flat work table
// (player/handwork.js hands its flow to `table`; the same steps, the same scores, the same chances).
//
//   hand drill   both palms on the spindle, rub back and forth; dust, then smoke, thicker the faster and longer you go
//   bow drill    the left hand presses from above, the right hand saws the bow
//   sparks       strike the steel down along the stone, over the tinder
//   then         an ember: take the tinder nest in your hands, bring it to your mouth and blow, away to breathe
//                (waving it, or a hand beside it, fans it as well), until it flames and goes into the fireplace
//
// It stands on a log at the height of your chest, wherever you play from: standing, or sitting on a chair. Nothing
// here moves your view. The controllers shake all along: the grain of the wood, the ember catching, every breath.
import * as THREE from 'three';
import { HAND_MAT, TOOL_MAT, handGeometry } from '../player/handmodels.js';
import { packGeometry } from '../world/pack.js';
import { flameTexture } from '../world/fire.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, u) => a + (b - a) * u;
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const cv = (l) => { if (l.length < 2) return 0; const m = mean(l); return Math.sqrt(mean(l.map((v) => (v - m) ** 2))) / (m || 1); };
const _a = V(0, 0, 0), _b = V(0, 0, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const TOP = 0.72, REACH = 0.48;       // the board: this far below the eyes, this far in front
const paint = (c, flat = true) => new THREE.MeshStandardMaterial({ color: c, flatShading: flat });
const part = (g, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, paint(color)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
const pack = (g) => new THREE.Mesh(packGeometry(g), TOOL_MAT);

/** a log standing on its end, `h` high, its top at y = 0 */
function buildLog(h) {
  const g = new THREE.Group();
  part(g, new THREE.CylinderGeometry(0.2, 0.225, h, 11, 1, true), '#6a4f35', 0, -h / 2, 0);
  part(g, new THREE.CylinderGeometry(0.182, 0.2, 0.012, 11), '#d8b684', 0, -0.006, 0);
  for (const [r, c] of [[0.135, '#c9a472'], [0.09, '#dcbc8c'], [0.045, '#bb9360']]) part(g, new THREE.CircleGeometry(r, 11), c, 0.006, 0.0008 + (0.135 - r) * 0.004, 0, -Math.PI / 2);
  return pack(g);
}
/** the fire board: a flat piece of soft wood with a few burnt holes and a notch (the spindle stands at the origin) */
function buildBoard() {
  const g = new THREE.Group();
  part(g, new THREE.BoxGeometry(0.3, 0.018, 0.075), '#cfa873', 0.055, -0.009, 0.012);
  part(g, new THREE.BoxGeometry(0.3, 0.0182, 0.012), '#b98f5c', 0.055, -0.0089, -0.022);
  for (const x of [0.06, 0.115]) part(g, new THREE.CircleGeometry(0.012, 9), '#2c211a', x, 0.0006, 0.012, -Math.PI / 2);
  part(g, new THREE.CircleGeometry(0.0145, 10), '#3a2a1e', 0, 0.0006, 0, -Math.PI / 2);
  part(g, new THREE.BoxGeometry(0.009, 0.0186, 0.036), '#2a1d14', 0, -0.0089, 0.034);
  return pack(g);
}
/** the spindle, standing on y = 0; light and dark sides, so that you see it turn */
function buildSpindle(len, r) {
  const g = new THREE.Group(), geo = new THREE.CylinderGeometry(r * 0.92, r, len, 6, 5).toNonIndexed(), p = geo.attributes.position, c = [], k = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) { const a = Math.atan2(p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), p.getX(i) + p.getX(i + 1) + p.getX(i + 2)); k.set(Math.sin(a * 2 + 0.4) > 0.2 ? '#d8b47e' : Math.sin(a * 2 + 0.4) > -0.5 ? '#b58a55' : '#8d6539'); for (let q = 0; q < 3; q++) c.push(k.r, k.g, k.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true })); m.position.y = len / 2 + 0.012; g.add(m);
  part(g, new THREE.CylinderGeometry(r, r * 0.6, 0.014, 6), '#2a1c13', 0, 0.006, 0);
  return pack(g);
}
/** the bow along −z, its handle at the origin, the cord at x = −0.05 */
function buildBow() {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(V(-0.05 + Math.sin(u * Math.PI) * 0.055 + (u < 0.2 ? (0.2 - u) * 0.1 : 0), 0, 0.07 - u * 0.62)); }
  part(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0095, 6), '#8a6238');
  for (const p of [pts[1], pts[8]]) part(g, new THREE.TorusGeometry(0.0125, 0.0035, 5, 9), '#d9c08c', p.x, 0, p.z);
  part(g, new THREE.CylinderGeometry(0.0022, 0.0022, 0.545, 4), '#d9c08c', -0.05, 0, -0.274, Math.PI / 2);
  for (const y of [-0.006, 0, 0.006]) part(g, new THREE.TorusGeometry(0.0135, 0.0024, 4, 10), '#d9c08c', -0.05, y, -0.27, Math.PI / 2);
  return pack(g);
}
/** the stone (or shell) in the left hand that holds the spindle down */
function buildSocket() { const g = new THREE.Group(), m = part(g, new THREE.IcosahedronGeometry(0.034, 1), '#8a867c'); m.scale.set(1.15, 0.6, 0.9); return pack(g); }
/** flint or fire steel, and what you strike it with; both along z like everything held */
function buildStrikers(steel) {
  const L = new THREE.Group(), R = new THREE.Group();
  if (steel) { part(L, new THREE.CylinderGeometry(0.0055, 0.0055, 0.09, 7), '#4a4d52', 0, 0, -0.07, Math.PI / 2); part(L, new THREE.CylinderGeometry(0.011, 0.011, 0.06, 7), '#c8602f', 0, 0, 0, Math.PI / 2); part(R, new THREE.BoxGeometry(0.018, 0.004, 0.09), '#b9c0c6', 0, 0, -0.045); }
  else { const s = part(L, new THREE.IcosahedronGeometry(0.03, 0), '#4b4a50', 0, 0, -0.045); s.scale.set(0.7, 1, 1.3); part(R, new THREE.BoxGeometry(0.012, 0.024, 0.085), '#7d858c', 0, 0, -0.045); }
  return [pack(L), pack(R)];
}
/** a bird's nest of dry grass, open at the top */
function buildNest() {
  const pos = [], col = [], c = new THREE.Color(), rnd = (i) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
  const tri = (p, k) => { for (const q of p) { pos.push(q.x, q.y, q.z); col.push(k.r, k.g, k.b); } };
  for (let i = 0; i < 150; i++) {
    const a = rnd(i) * 6.283, len = 0.7 + rnd(i + 200) * 1.3, r0 = 0.05 + rnd(i + 400) * 0.034, y0 = -0.018 + rnd(i + 600) * 0.044, dy = (rnd(i + 800) - 0.45) * 0.03, out = (rnd(i + 1000) - 0.4) * 0.03, w = 0.0016 + rnd(i + 1200) * 0.0014;
    c.set(['#d9bf7c', '#c4a35c', '#e6d197', '#a98746'][i % 4]).multiplyScalar(0.8 + 0.3 * rnd(i + 1400));
    let prev = null;
    for (let k = 0; k <= 4; k++) {
      const u = k / 4, an = a + len * (u - 0.5), r = r0 + out * u * u + (y0 > 0 ? 0.006 : -0.012 * (0.4 + y0 * -20)), y = y0 + dy * u, p = V(Math.cos(an) * r, y, Math.sin(an) * r), o = V(Math.cos(an) * w, w * 1.4, Math.sin(an) * w);
      const s = [p.clone().add(o), p.clone().sub(o)];
      if (prev) { tri([prev[0], prev[1], s[1]], c); tri([prev[0], s[1], s[0]], c); }
      prev = s;
    }
  }
  c.set('#6e5227'); for (let i = 0; i < 12; i++) { const p = (j, r, y) => V(Math.cos((j / 12) * 6.283) * r, y, Math.sin((j / 12) * 6.283) * r); tri([V(0, -0.016, 0), p(i + 1, 0.058, 0.002), p(i, 0.058, 0.002)], c); tri([V(0, -0.03, 0), p(i, 0.066, -0.008), p(i + 1, 0.066, -0.008)], c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95, emissive: '#ff5a14', emissiveIntensity: 0 }));
}
let glowTex = null;
function glowSprite(color, size) {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s;
}

/** when does something that goes to and fro turn round? feed positions along a line; true at each turn */
class Turns {
  constructor(min) { this.min = min; this.x = 0; this.ext = 0; this.dir = 0; this.amp = 0; this.from = 0; }
  move(d) {
    this.x += d;
    if (!this.dir) { if (Math.abs(this.x - this.ext) > this.min) { this.dir = Math.sign(this.x - this.ext); this.from = this.ext; this.ext = this.x; } return false; }
    if ((this.x - this.ext) * this.dir > 0) { this.ext = this.x; return false; }
    if (Math.abs(this.x - this.ext) < this.min) return false;
    this.amp = Math.abs(this.ext - this.from); this.from = this.ext; this.ext = this.x; this.dir = -this.dir; return true;
  }
}

export class FirePlay {
  constructor(xr) {
    this.xr = xr; this.game = xr.game; this.active = null; this.place = null; this.closed = -9;
    this.table = (flow, opts) => new Promise((resolve) => this.open(flow, opts, resolve));
    this.group = new THREE.Group(); this.group.name = 'fireplay'; this.group.visible = false;
  }
  get bits() { return this.game.world.bits; }
  sfx(n, o) { this.game.sys.sfx?.play(n, o); }

  build() {
    if (this.parts) return;
    const p = this.parts = { log: null, board: buildBoard(), drill: buildSpindle(0.46, 0.0095), stub: buildSpindle(0.25, 0.012), bow: buildBow(), socket: buildSocket(), steel: buildStrikers(true), flint: buildStrikers(false), nest: buildNest() };
    p.dust = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.011, 9), new THREE.MeshStandardMaterial({ color: '#6b4a2c', roughness: 1, emissive: '#ff4a10', emissiveIntensity: 0 }));
    p.coal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0085, 0), new THREE.MeshBasicMaterial({ color: '#ff5a1e' })); p.glow = glowSprite('#ff7a2a', 0.1); p.coal.add(p.glow);
    p.flames = [0, 1, 2].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.center.set(0.5, 0.06); s.userData.ph = i * 2.1; s.position.set((i - 1) * 0.022, -0.01, (i % 2) * 0.02 - 0.01); p.nest.add(s); return s; });
    p.hands = [1, -1].map((side) => { const m = new THREE.Mesh(handGeometry(side, 'palm'), HAND_MAT); m.userData.pose = 'palm'; m.userData.side = side; return m; });
    this.group.add(p.board, p.drill, p.stub, p.bow, p.socket, ...p.steel, ...p.flint, p.nest, p.dust, p.coal, ...p.hands);
    for (const o of this.group.children) o.frustumCulled = false;
  }
  pose(i, pose) { const m = this.parts.hands[i]; if (m.userData.pose !== pose) { m.userData.pose = pose; m.geometry = handGeometry(m.userData.side, pose); } }

  /** the log, in front of you: a little below the chest whether you stand or sit */
  settle() {
    const cam = this.game.renderer.camera, yaw = this.xr.headYaw(), F = V(-Math.sin(yaw), 0, -Math.cos(yaw)), B = cam.position.clone().addScaledVector(F, REACH);
    B.y = Math.max(cam.position.y - TOP, this.game.world.terrain.heightAt(B.x, B.z) + 0.3);
    this.place = { B, F, R: V(-F.z, 0, F.x), yaw };
    const h = B.y - 0.018 - this.game.world.terrain.heightAt(B.x, B.z) + 0.15, p = this.parts;
    if (p.log) { this.group.remove(p.log); p.log.geometry.dispose(); }
    p.log = buildLog(h); p.log.position.set(B.x, B.y - 0.018, B.z); p.log.rotation.y = yaw; this.group.add(p.log);
    p.board.position.copy(B); p.board.rotation.y = yaw;
  }

  open(flow, opts, resolve) {
    const g = this.game, scene = g.world.scene;
    this.build(); if (this.group.parent !== scene) scene.add(this.group);
    const wasPaused = g.paused; g.pause?.(true); // as on the table: the clock and the animals wait
    const again = performance.now() - this.closed < 2500 && this.place;
    if (!again) this.settle();
    const bow = opts.method === 'bow_drill', spark = flow[0].kind === 'strike', first = flow[0];
    opts = { ...opts, title: opts.title.replace(/（.*?）/, '') };
    const st = this.active = { flow, opts, resolve, bow, spark, phase: spark ? 'strike' : 'rub', t: 0, wasPaused, results: [], extra: {}, tol: opts.tol || 1, held: again && !spark, hp: null,
      need: spark ? first.n : first.n * 2 * 1.4 * (opts.mode === 'assist' || opts.mastered ? 0.55 : 1), work: 0, iv: [], last: null, still: 0, ang: 0, q: 0, v: 0, e: this.place.F.clone(), turns: new Turns(0.02), puff: 0, hum: 0, sparks: [], glow: 0.4, breaths: [], lastB: -9, near: false, away: 9, nestP: null, grab: [false, false] };
    if (again) st.work = st.need * Math.min(0.4, 0.2 + 0.1 * (opts.warm || 0));
    const p = this.parts, { B, F, R, yaw } = this.place;
    p.board.visible = !spark; p.drill.visible = !spark && !bow; p.stub.visible = p.bow.visible = p.socket.visible = bow;
    p.steel.forEach((o) => { o.visible = spark && opts.method === 'firesteel'; }); p.flint.forEach((o) => { o.visible = spark && opts.method !== 'firesteel'; });
    for (const d of [p.drill, p.stub]) { d.position.copy(B); d.rotation.set(0, yaw, 0); }
    p.dust.position.copy(B).addScaledVector(F, -0.047).add(V(0, -0.016, 0)); p.dust.scale.setScalar(0.01); p.dust.visible = !spark; p.dust.material.color.set('#7a5533'); p.dust.material.emissiveIntensity = 0;
    p.coal.visible = false; p.nest.visible = true; p.nest.material.emissiveIntensity = 0; p.nest.rotation.set(0, yaw, 0); p.nest.scale.setScalar(1);
    st.home = B.clone().addScaledVector(F, spark ? -0.02 : -0.125).add(V(0, 0.012, 0)).addScaledVector(R, spark ? 0 : -0.03); p.nest.position.copy(st.home);
    for (const f of p.flames) f.visible = false;
    this.group.visible = true; this.hud = null;
  }

  close(r, keep = false) {
    const st = this.active; if (!st) return;
    this.active = null; this.closed = keep ? performance.now() : -9; this.group.visible = false;
    for (const h of [this.xr.hands.left, this.xr.hands.right]) { h.away = false; this.xr.hands.setPose(h, 'rest'); }
    this.xr.wrist.mesh.visible = true;
    if (st.lightAt) { st.opts.light.position.copy(st.lightAt); st.opts.light.intensity = 0; }
    if (!st.wasPaused) this.game.pause?.(false);
    st.resolve(r);
  }
  cancel() { this.close({ cancelled: true }); }
  end(st, keep) { this.close({ results: st.results, extra: st.extra }, keep); }

  /** おまかせ: the rest of this step goes by itself, a little less well */
  auto() {
    const st = this.active; if (!st) return;
    if (st.phase === 'rub' || st.phase === 'strike') { st.forced = (this.score(st) + 0.55) / 2; st.work = st.need; this.decide(st); } else if (st.phase === 'blow') { st.breaths = []; st.glow = 1.2; }
  }
  score(st) {
    if (st.forced != null) return st.forced;
    if (st.spark) return st.sparks.length ? mean(st.sparks) : 0.5;
    if (st.iv.length < 2) return 0.5;
    const [lo, hi] = st.flow[0].band || [0.12, 0.42], ok = st.iv.filter((v) => v >= lo / st.tol && v <= hi * st.tol).length / st.iv.length;
    return clamp(0.5 * clamp(1 - cv(st.iv) / (0.65 * st.tol), 0, 1) + 0.5 * ok, 0, 1);
  }

  // ---------------------------------------------------------------- every frame (vr/xr.js, after the hands)
  update(dt) {
    const st = this.active; if (!st || dt <= 0) return;
    const H = this.xr.hands, L = H.left, R = H.right, hp = [R.p, L.p], on = [R.on, L.on];
    st.t += dt; st.day = 1 - (this.game.world.env?.night ?? 0) * 0.65;
    const was = st.hp || hp.map((q) => q.clone()), d = hp.map((q, i) => q.clone().sub(was[i])); st.hp = hp.map((q) => q.clone());
    this[st.phase](st, dt, hp, d, on);
    if (this.active !== st) return;
    this.shine(st);
    L.away = R.away = !!st.model; for (const m of this.parts.hands) m.visible = !!st.model;
    this.xr.wrist.mesh.visible = !st.model;
  }

  /** the fireplace lends its (still dark) light to the ember in your hands: a new light would stall the headset for a moment */
  shine(st) {
    const l = st.opts.light, lit = st.phase === 'blow' || st.phase === 'flame'; if (!l || !lit) return;
    st.lightAt ||= l.position.clone();
    l.position.copy(this.parts.nest.position).add(_a.set(0, 0.09, 0)); l.parent.worldToLocal(l.position);
    const f = 0.85 + 0.15 * Math.sin(st.t * 19) * Math.sin(st.t * 11.3);
    l.intensity = st.phase === 'flame' ? 1.1 * f * clamp(st.t / 0.5, 0.2, 1) : (0.03 + 0.16 * clamp(st.glow, 0, 1) ** 2 + 0.12 * (st.flare || 0) * st.glow) * f;
  }

  /** the two hands on the spindle / the bow */
  rub(st, dt, hp, d, on) {
    const p = this.parts, { B, F } = this.place, H = st.bow ? 0.25 : 0.46, lo = B.y + 0.13, hi = B.y + H - 0.05;
    const far = (q, y0, y1) => Math.max(Math.hypot(q.x - B.x, q.z - B.z), q.y < y0 ? y0 - q.y : q.y > y1 ? q.y - y1 : 0);
    const dist = [0, 1].filter((i) => on[i]).map((i) => far(hp[i], lo - 0.05, hi + (st.bow && i ? 0.12 : 0.05)));
    const reach = Math.max(...dist, dist.length ? 0 : 9);
    if (!st.held && reach < (st.bow ? 0.34 : 0.27)) { st.held = true; this.xr.buzz('both', 0.5, 60); this.sfx('pick', { volume: 0.5 }); } else if (st.held && reach > 0.62) { st.held = false; }
    st.model = st.held;
    // the stroke: hand against hand (or the bow hand against the spindle), along whichever way you move
    const rel = st.bow ? d[0].clone() : on[0] && on[1] ? d[0].clone().sub(d[1]) : on[0] ? d[0].clone() : d[1].clone().negate(); rel.y = 0;
    const sp = rel.length() / dt;
    if (sp > 0.12) { const s = Math.sign(rel.dot(st.e)) || 1; st.e.lerp(rel.clone().normalize().multiplyScalar(s), 1 - Math.exp(-5 * dt)).normalize(); }
    const go = st.held ? clamp(rel.dot(st.e), -0.06, 0.06) : 0;
    st.v = mix(st.v, Math.abs(go) / dt, 0.35); st.q = clamp(st.q + go, -0.16, 0.16) * Math.exp(-0.7 * dt); st.ang += go / (st.bow ? 0.013 : 0.018);
    st.still += dt;
    if (st.held && st.turns.move(go)) {
      if (st.last != null && st.t - st.last < 1.2) st.iv.push(st.t - st.last);
      const iv = st.last == null ? 0.4 : st.t - st.last; st.last = st.t; st.still = 0;
      const good = iv <= 0.42 * st.tol * 1.15; st.slow = good ? 0 : (st.slow || 0) + 1;
      st.work = Math.min(st.need, st.work + (good ? 1 : 0.5) * clamp(st.turns.amp / 0.07, 0.5, 1.25));
      const heat = st.work / st.need;
      this.sfx('rub', { volume: 0.35 + 0.4 * Math.min(1, st.v), pitch: 0.85 + 0.35 * heat + 0.15 * Math.min(1.5, st.v) + (st.turns.dir > 0 ? 0.06 : 0) });
      this.bits.burst('ash', 2, p.dust.position, { speed: 0.25, spread: 0.5, r: 0.008, scale: 0.6, color: heat < 0.4 ? '#8a5f38' : '#3a2a1e' });
      if (st.work >= st.need) return this.decide(st);
    }
    if (st.still > 0.9) st.work = Math.max(0, st.work - dt * st.need * 0.05);
    const heat = st.work / st.need, fast = clamp(st.v / 1.1, 0, 1);
    // smoke from the notch: thin threads first, then thick
    st.puff += dt * (heat < 0.1 ? 0 : (0.6 + 15 * heat ** 1.2) * (0.25 + 0.75 * fast));
    while (st.puff > 1) { st.puff--; this.bits.puff(1, p.dust.position, { size: 0.045 + 0.1 * heat, grow: 2.6 + 2 * heat, rise: 0.22 + 0.24 * heat, life: 0.9 + 0.8 * heat, a: (0.2 + 0.65 * heat) * st.day, color: heat > 0.7 ? '#e4e1d8' : '#cfccc4', r: 0.008 }); }
    p.dust.scale.set(0.25 + 0.95 * heat, 0.2 + 1.1 * heat, 0.25 + 0.95 * heat); p.dust.material.color.set('#8a5f38').lerp(new THREE.Color('#1c1410'), clamp(heat * 1.3 - 0.2, 0, 1)); p.dust.material.emissiveIntensity = clamp(heat - 0.8, 0, 0.2) * 3;
    // the grain of the wood in both palms
    st.hum += dt;
    if (st.held && st.v > 0.08 && st.hum > 0.045) { st.hum = 0; const k = (0.05 + 0.34 * fast) * (0.65 + 0.7 * heat) * (0.75 + Math.random() * 0.5); this.xr.buzz('right', k, 40); this.xr.buzz('left', st.bow ? k * 0.7 : k, 40); }
    this.drawDrill(st, hp, on, lo, hi);
    const slow = st.held && st.slow > 2;
    this.hud = { label: st.opts.title, progress: Math.round(heat * 50) / 50, foot: 'A：おまかせ　B：やめる',
      hint: !st.held ? (st.bow ? '右手で 弓を、左手で 上の 石を つかむ（手を 近づける）' : '両手を 棒に 近づけて はさむ') : st.still > 1.2 && heat > 0.05 ? '手が 止まると 冷める。つづけて！' : slow ? 'もっと 速く' : heat > 0.72 ? 'もう少し！ 煙が 濃く なって きた' : heat > 0.3 ? '煙が 出て きた。そのまま 速く 一定に' : st.bow ? '左手で おさえて、右手の 弓を 前後に 引く' : '手のひらを 合わせて、前後に こすり合わせる' };
  }

  drawDrill(st, hp, on, lo, hi) {
    const p = this.parts, { B, F, R, yaw } = this.place, spin = st.bow ? p.stub : p.drill;
    spin.quaternion.setFromAxisAngle(UP, yaw + st.ang);
    const tilt = _a.crossVectors(UP, st.e); spin.quaternion.premultiply(_q.setFromAxisAngle(tilt.normalize(), clamp(st.q, -0.1, 0.1) * 0.25));
    const [hR, hL] = p.hands;
    if (!st.bow) {
      const y = clamp(on[0] && on[1] ? (hp[0].y + hp[1].y) / 2 : hp[on[0] ? 0 : 1].y, lo, hi); st.hy = st.hy == null ? y : mix(st.hy, y, 0.25);
      // palms against the spindle, fingers away from you; they slide past each other
      const Fd = st.e.dot(F) >= 0 ? st.e.clone() : st.e.clone().negate(), Rt = V(-Fd.z, 0, Fd.x), o = clamp(st.q, -0.075, 0.075) * (st.e.dot(F) >= 0 ? 1 : -1);
      _q.setFromRotationMatrix(_m.makeBasis(Rt, Fd.clone().negate(), V(0, -1, 0)));
      this.pose(0, 'palm'); this.pose(1, 'palm');
      hR.quaternion.copy(_q); hL.quaternion.copy(_q);
      hR.position.set(B.x, st.hy, B.z).addScaledVector(Fd, 0.012 + o * 0.6).addScaledVector(Rt, 0.012); hL.position.set(B.x, st.hy + 0.004, B.z).addScaledVector(Fd, 0.012 - o * 0.6).addScaledVector(Rt, -0.012);
      return;
    }
    // the left hand on the socket, the right hand on the end of the bow
    const top = B.y + 0.278; p.socket.position.set(B.x, top, B.z).addScaledVector(st.e, clamp(st.q, -0.1, 0.1) * 0.05); p.socket.rotation.y = yaw;
    this.pose(1, 'rest'); hL.position.copy(p.socket.position).add(V(0, 0.03, 0)).addScaledVector(F, -0.012);
    hL.quaternion.setFromRotationMatrix(_m.makeBasis(V(0, -1, 0), F.clone().negate(), R.clone().negate()));
    const Fd = st.e.dot(F) >= 0 ? st.e.clone() : st.e.clone().negate(), Rt = V(-Fd.z, 0, Fd.x), o = clamp(st.q, -0.16, 0.16) * (st.e.dot(F) >= 0 ? 1 : -1);
    p.bow.quaternion.setFromRotationMatrix(_m.makeBasis(Rt, UP, Fd.clone().negate()));
    p.bow.position.set(B.x, B.y + 0.13 + o * 0.03, B.z).addScaledVector(Rt, 0.063).addScaledVector(Fd, -0.27 + o);
    this.pose(0, 'fwd'); hR.position.copy(p.bow.position).addScaledVector(Rt, -0.035); hR.quaternion.setFromRotationMatrix(_m.makeBasis(Rt, UP, Fd.clone().negate()));
  }

  /** stone and steel over the tinder */
  strike(st, dt, hp, d, on) {
    const p = this.parts, set = st.opts.method === 'firesteel' ? p.steel : p.flint, H = this.xr.hands;
    set[1].position.copy(H.right.g.position); set[1].quaternion.copy(H.right.g.quaternion); set[0].position.copy(H.left.g.position); set[0].quaternion.copy(H.left.g.quaternion);
    this.xr.hands.setPose(H.right, 'fist'); this.xr.hands.setPose(H.left, 'fist');
    st.model = false; st.cool = (st.cool || 0) - dt;
    // where the two meet: the tips, a hand's breadth in front of the fists
    const tip = [H.right, H.left].map((h) => _a.set(0, 0, -0.085).applyQuaternion(h.q).add(h.p).clone()), rod = new THREE.Line3(H.left.p, tip[1]).closestPointToPoint(tip[0], true, V(0, 0, 0));
    const gap = Math.min(tip[0].distanceTo(rod), tip[0].distanceTo(tip[1])), at = tip[0].clone().lerp(rod, 0.5);
    const rel = d[0].clone().sub(d[1]), v = rel.length() / dt; st.v = Math.max(v, (st.v || 0) * Math.exp(-12 * dt));
    if (st.cool <= 0 && st.v > 0.8 && gap < 0.14 && on[0] && on[1]) {
      st.cool = 0.28;
      const over = Math.hypot(at.x - p.nest.position.x, at.z - p.nest.position.z), s = clamp(st.v / 2.2, 0.35, 1) * clamp(1.35 - over / 0.2, 0.15, 1);
      this.bits.burst('spark', Math.round(6 + 14 * s), at, { dir: V(rel.x, -Math.abs(rel.y) - 0.01, rel.z).normalize().multiplyScalar(0.8), speed: 1.6 + s, spread: 0.45, r: 0.01 });
      this.sfx('flint', { volume: 0.6 + 0.4 * s, pitch: 0.95 + Math.random() * 0.15 }); this.xr.buzz('right', 0.5 + 0.5 * s, 45); this.xr.buzz('left', 0.35 + 0.4 * s, 45);
      st.far = over > 0.2; st.sparks.push(s); st.work = st.sparks.length;
      if (s > 0.4) this.bits.puff(1, p.nest.position, { size: 0.05, grow: 2.4, rise: 0.25, life: 0.9, a: 0.25 * st.day });
      if (st.work >= st.need) return this.decide(st);
    }
    this.hud = { label: st.opts.title, progress: st.work / st.need, foot: 'A：おまかせ　B：やめる', hint: st.far ? 'かれ草の 真上で 打つ' : '左手の 石に、右手の 金具を すばやく 打ちおろす。火花を かれ草へ' };
  }

  /** the work is done: is there an ember? (the same dice as on the table) */
  decide(st) {
    const f = st.flow[0], p = this.score(st); st.results.push({ kind: f.kind, p, n: f.n }); st.model = false;
    if (st.opts.gate?.(0, st.results) === false) { st.extra.stopped = true; st.phase = 'fail'; st.t = 0; this.sfx('fire_out', { volume: 0.25, pitch: 1.4 }); this.xr.buzz('both', 0.25, 200); return; }
    st.phase = 'coal'; st.t = 0; const q = this.parts, { B, F, R, yaw } = this.place; q.coal.visible = true; q.coal.scale.setScalar(1);
    for (const set of [q.steel, q.flint]) set.forEach((o, i) => { o.position.copy(B).addScaledVector(R, i ? 0.13 : -0.12).addScaledVector(F, 0.06).add(V(0, 0.004, 0)); o.rotation.set(0, yaw + (i ? -0.5 : 0.4), 0); }); // laid aside
    st.from = st.spark ? q.nest.position.clone().add(V(0, 0.05, 0)) : q.dust.position.clone(); q.coal.position.copy(st.from);
    this.sfx('discover', { volume: 0.5 }); this.xr.buzz('both', 0.9, 130);
  }

  fail(st) {
    const p = this.parts; st.model = false;
    if (Math.random() < 0.25 * (1.2 - st.t)) this.bits.puff(1, st.spark ? p.nest.position : p.dust.position, { size: 0.07, grow: 3, rise: 0.3, life: 1.2, a: 0.25 * st.day });
    this.hud = { label: st.opts.title, progress: 0, hint: st.spark ? '火は うつらなかった。もう一度！' : '火種に ならなかった。まだ 温かい。もう一度！' };
    if (st.t > 1.3) this.end(st, true);
  }

  /** the ember goes into the nest; the drill is laid aside */
  coal(st) {
    const p = this.parts, { F, R, yaw } = this.place, u = clamp(st.t / 0.9, 0, 1), e = u * u * (3 - 2 * u), stick = st.bow ? p.stub : p.drill;
    p.coal.position.copy(st.from).lerp(_b.copy(p.nest.position).add(V(0, 0.004, 0)), e); p.coal.position.y += Math.sin(u * Math.PI) * 0.07;
    if (!st.spark) { stick.position.copy(this.place.B).addScaledVector(F, 0.1 * e).addScaledVector(R, 0.12 * e); stick.quaternion.setFromAxisAngle(UP, yaw).multiply(_q.setFromAxisAngle(V(0, 0, 1), 1.5 * e)); p.bow.visible = p.socket.visible = p.bow.visible && u < 0.15; p.dust.scale.multiplyScalar(1 - e * 0.1); }
    this.ember(0.45 + 0.2 * Math.sin(st.t * 20));
    if (Math.random() < 0.2) this.bits.puff(1, p.coal.position, { size: 0.04, grow: 2.5, rise: 0.3, life: 0.9, a: 0.3 * st.day, r: 0.005 });
    this.hud = { label: '火種が できた！', progress: 0.4, hint: 'かれ草の 玉を 手に とる（手を 近づける）' };
    if (u >= 1) { st.phase = 'blow'; st.t = 0; st.glow = 0.42; st.grabT = 0; st.fan = [new Turns(0.05), new Turns(0.05)]; if (st.flow.length > 2) st.results.push({ kind: 'place', p: st.results[0].p, n: 1 }); }
  }

  ember(k) { // how the glow looks at 0…1
    const p = this.parts; p.coal.material.color.set('#8a1c06').lerp(new THREE.Color('#ffc24a'), clamp(k, 0, 1)); p.glow.material.opacity = 0.25 + 0.75 * k; p.glow.scale.setScalar((0.06 + 0.16 * k) / p.coal.scale.x); p.nest.material.emissiveIntensity = k * k * 0.2;
  }

  /** a breath (or a wave of the hand): what the ember makes of it */
  breath(st, gain, kind) {
    const iv = st.t - st.lastB; if (iv < 0.24) return;
    st.lastB = st.t; if (st.breaths.length || iv < 5) st.breaths.push(iv);
    st.glow += gain; st.flare = 1;
    const at = this.parts.coal.position;
    this.bits.burst('spark', 1 + Math.round(5 * st.glow), at, { speed: 0.7, spread: 0.7, r: 0.015, scale: 0.55 });
    this.bits.puff(2, at, { size: 0.07 + 0.05 * st.glow, grow: 3, rise: 0.45, life: 1.2, a: (0.25 + 0.3 * st.glow) * st.day, r: 0.02 });
    this.sfx(kind === 'fan' ? 'whoosh' : 'breath', { volume: kind === 'fan' ? 0.4 : 0.8, pitch: 0.9 + 0.2 * st.glow }); this.xr.buzz('both', 0.15 + 0.35 * st.glow, 130);
  }

  blow(st, dt, hp, d, on) {
    const p = this.parts, cam = this.game.renderer.camera, H = this.xr.hands; st.model = false;
    // the nest is in the hand (or both hands) that came for it
    for (const i of [0, 1]) if (!st.grab[i] && on[i] && hp[i].distanceTo(p.nest.position) < 0.16) { st.grab[i] = true; this.xr.buzz(i ? 'left' : 'right', 0.4, 50); if (!st.grab[1 - i]) this.sfx('rustle', { volume: 0.4 }); } else if (st.grab[i] && (!on[i] || (st.grab[1 - i] && hp[i].distanceTo(p.nest.position) > 0.34))) st.grab[i] = false;
    const hold = [0, 1].filter((i) => st.grab[i]);
    if (hold.length) {
      const t = _a.set(0, 0, 0); for (const i of hold) t.add(hp[i]); t.divideScalar(hold.length); t.y += hold.length > 1 ? 0.035 : 0.055; if (hold.length < 2) t.addScaledVector(this.place.R, hold[0] ? 0.045 : -0.045);
      st.nestV = (st.nestV || V(0, 0, 0)).copy(p.nest.position); p.nest.position.lerp(t, 1 - Math.exp(-22 * dt));
      for (const i of hold) H.setPose(i ? H.left : H.right, 'rest');
    }
    p.coal.position.copy(p.nest.position).add(_b.set(0, -0.004, 0));
    // your mouth: a hand's breadth below the eyes
    const mouth = _b.set(0, -0.09, -0.04).applyQuaternion(cam.getWorldQuaternion(_q)).add(cam.getWorldPosition(_a)), dist = p.nest.position.distanceTo(mouth);
    st.d = dist;
    if (dist > 0.4) st.away = st.t; // room for air again
    if (dist < 0.33 && !st.near) { st.near = true; this.breath(st, 0.15, 'breath'); } else if (st.near && dist > 0.385) st.near = false;
    if (st.near && st.t - st.lastB > 0.95) this.breath(st, 0.1, 'breath'); // just holding it there works too, only slower
    if (st.trig) { st.trig = false; this.breath(st, 0.13, 'breath'); }
    // fanning: the nest itself, or a free hand beside it, to and fro
    for (const i of [0, 1]) {
      if (!on[i] || st.near) continue;
      const beside = st.grab[i] || hp[i].distanceTo(p.nest.position) < 0.45, side = d[i].x * this.place.R.x + d[i].z * this.place.R.z, big = Math.abs(d[i].y) > Math.abs(side) && !st.grab[i] ? d[i].y : side;
      if (beside && st.fan[i].move(big) && st.fan[i].amp > 0.07) this.breath(st, 0.1, 'fan');
    }
    st.glow -= dt * 0.05 * (hold.length ? 1 : 0.4); st.flare = Math.max(0, (st.flare || 0) - dt * 2.2);
    const k = clamp(st.glow, 0, 1); this.ember(clamp(k * 0.8 + st.flare * 0.35 + 0.04 * Math.sin(st.t * 17), 0.05, 1));
    st.puff += dt * (1.5 + 11 * k); while (st.puff > 1) { st.puff--; this.bits.puff(1, p.coal.position, { size: 0.05 + 0.06 * k, grow: 2.8, rise: 0.4, life: 1.2, a: (0.14 + 0.28 * k) * st.day * (st.near ? 0.5 : 1), r: 0.018 }); }
    if (st.glow >= 1) { st.extra.flame = true; st.results.push({ kind: 'tend', p: 0.4 + 0.6 * clamp(1 - cv(st.breaths.slice(1)) / (0.7 * st.tol), 0, 1), n: 1 }); st.phase = 'flame'; st.t = 0; this.sfx('ignite', { volume: 0.8 }); this.xr.buzz('both', 1, 300); this.bits.burst('spark', 16, p.coal.position, { speed: 1.3, spread: 0.9, r: 0.03, scale: 0.7 }); return; }
    if (st.glow <= 0 || st.t > 45) { st.extra.flame = false; st.results.push({ kind: 'tend', p: 0, n: 1 }); this.sfx('fire_out', { volume: 0.25, pitch: 1.4 }); return this.end(st); }
    this.hud = { label: k > 0.75 ? '赤く なって きた！' : '火種を そだてる', progress: Math.round(k * 50) / 50, foot: 'トリガーでも ひと吹き　A：おまかせ',
      hint: !hold.length ? 'かれ草の 玉を 手に とる（手を 近づける）' : k < 0.22 ? '消えそう！ 口もとへ 近づけて ふーっ' : st.near && st.t - st.lastB > 0.5 ? 'いったん はなして 息つぎ' : '口もとへ 近づけて ふーっ、はなして 息つぎ。くり返す' };
  }

  /** it burns: a moment to look at it, then into the fireplace */
  flame(st, dt) {
    const p = this.parts, u = clamp((st.t - 1.1) / 0.9, 0, 1), hp = st.hp, hold = [0, 1].filter((i) => st.grab[i]); st.model = false;
    if (!u && hold.length) { const t = _a.set(0, 0, 0); for (const i of hold) t.add(hp[i]); t.divideScalar(hold.length); t.y += hold.length > 1 ? 0.035 : 0.055; p.nest.position.lerp(t, 1 - Math.exp(-14 * dt)); st.from = p.nest.position.clone(); }
    st.from ||= p.nest.position.clone();
    const to = st.opts.at; if (u && to) { p.nest.position.copy(st.from).lerp(_b.set(to.x, to.y + 0.22, to.z), u * u * (3 - 2 * u)); p.nest.position.y += Math.sin(u * Math.PI) * 0.25; }
    p.coal.position.copy(p.nest.position); this.ember(1); p.nest.material.emissiveIntensity = 0.32 + 0.08 * Math.sin(st.t * 23);
    const grow = clamp(st.t / 0.7, 0, 1);
    for (const f of p.flames) { const h = 0.62 + 0.38 * Math.sin(st.t * 13 + f.userData.ph) * Math.sin(st.t * 7.3 + f.userData.ph); f.visible = true; f.scale.set(0.12 * (0.5 + 0.5 * grow), 0.26 * grow * h + 0.03, 1); }
    st.puff += dt * 9; while (st.puff > 1) { st.puff--; this.bits.puff(1, _b.copy(p.nest.position).add(V(0, 0.16, 0)), { size: 0.08, grow: 3, rise: 0.7, life: 1.2, a: 0.22 * st.day, r: 0.03 }); }
    if (st.t < 1.1 && Math.random() < dt * 14) this.xr.buzz('both', 0.12 + Math.random() * 0.2, 30);
    this.hud = { label: '火が ついた！', progress: 1, hint: u ? '' : 'たき火へ うつす' };
    if (u >= 1) this.end(st);
  }
}
