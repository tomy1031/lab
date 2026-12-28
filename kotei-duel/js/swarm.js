// js/swarm.js — the bugs, the stars of the table. A bug of size n is n beetles that crawl about on their stage
// card, so "it doubles" is something you see: each beetle swells, splits and the pair runs apart (1 → 2 → 4 → 8).
// Found bugs sit under a glass dome: caught, they no longer grow. Fixing pops the beetles one by one.
//
// All beetles are one InstancedMesh and all domes another, so a table full of bugs costs two draw calls (plus a
// small sign per bug). The legs walk in the vertex shader.
import * as THREE from 'three';

const MAX_BEETLES = 256, MAX_DOMES = 40;
const LEN = 0.036; // metres of a lone beetle on a card of scale 1
const each = (n) => (n < 2 ? 1 : n < 4 ? 0.92 : n < 8 ? 0.86 : 0.82); // one beetle's scale when the bug has size n
const POP_AT = 0.42; // seconds from the start of a growth to the split

// ---------- geometry: every part in one buffer (colour per vertex, aLeg = walking phase of a leg, 0 elsewhere)
function merge(parts, alpha) {
  let n = 0;
  const flat = parts.map((p) => { const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo).applyMatrix4(p.m); n += g.attributes.position.count; return g; });
  const size = alpha ? 4 : 3;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * size), leg = new Float32Array(n);
  let o = 0;
  parts.forEach((p, i) => {
    const g = flat[i], k = g.attributes.position.count, c = new THREE.Color(p.color);
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let j = 0; j < k; j++) {
      col[(o + j) * size] = c.r; col[(o + j) * size + 1] = c.g; col[(o + j) * size + 2] = c.b;
      if (alpha) col[(o + j) * size + 3] = typeof p.a === 'function' ? p.a(g.attributes.position.getY(j)) : p.a;
      leg[o + j] = p.leg || 0;
    }
    o += k;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, size));
  out.setAttribute('aLeg', new THREE.BufferAttribute(leg, 1));
  return out;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// a beetle one unit long, head toward −z, feet at y = 0
function beetleGeometry() {
  const red = '#ff1f2b', dark = '#26070b', p = [];
  p.push({ geo: new THREE.SphereGeometry(0.5, 14, 9), color: red, m: at(0, 0.29, 0.08, 0, 0, 0, 0.82, 0.62, 0.92) });
  p.push({ geo: new THREE.SphereGeometry(0.5, 8, 7), color: dark, m: at(0, 0.292, 0.08, 0, 0, 0, 0.045, 0.64, 0.93) }); // the line between the wings
  for (const s of [-1, 1]) for (const [x, y, z, r] of [[0.2, 0.545, -0.08, 0.085], [0.24, 0.5, 0.22, 0.095]]) p.push({ geo: new THREE.SphereGeometry(r, 7, 5), color: dark, m: at(s * x, y, z, 0, 0, 0, 1, 0.45, 1) });
  p.push({ geo: new THREE.SphereGeometry(0.21, 10, 7), color: dark, m: at(0, 0.27, -0.42) });
  for (const s of [-1, 1]) {
    p.push({ geo: new THREE.SphereGeometry(0.085, 8, 6), color: '#ffffff', m: at(s * 0.12, 0.37, -0.555) });
    p.push({ geo: new THREE.SphereGeometry(0.042, 6, 5), color: '#140306', m: at(s * 0.125, 0.385, -0.63) });
    p.push({ geo: new THREE.BoxGeometry(0.025, 0.025, 0.3), color: dark, m: at(s * 0.17, 0.46, -0.72, 0.35, -s * 0.5, 0) });
    for (let i = 0; i < 3; i++) {
      const z = -0.2 + i * 0.27, ph = 1 + ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI;
      p.push({ geo: new THREE.BoxGeometry(0.3, 0.05, 0.055), color: dark, m: at(s * 0.5, 0.26, z, 0, 0, s * 0.25), leg: ph });
      p.push({ geo: new THREE.BoxGeometry(0.28, 0.045, 0.05), color: dark, m: at(s * 0.7, 0.15, z, 0, 0, -s * 1.05), leg: ph });
    }
  }
  return merge(p);
}
// a glass dome of radius 1 with a brass ring
function domeGeometry() {
  const p = [];
  p.push({ geo: new THREE.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2), color: '#a9ecff', a: (y) => 0.34 - 0.24 * Math.min(1, y * 1.3), m: at(0, 0, 0, 0, 0, 0, 1, 0.86, 1) });
  p.push({ geo: new THREE.SphereGeometry(1.01, 8, 2, Math.PI * 0.2, 1.15, 0.62, 0.09), color: '#ffffff', a: 0.55, m: at(0, 0, 0, 0, 0, 0, 1, 0.86, 1) });
  p.push({ geo: new THREE.TorusGeometry(1, 0.03, 5, 28), color: '#ffcf3f', a: 1, m: at(0, 0.03, 0, Math.PI / 2) });
  p.push({ geo: new THREE.SphereGeometry(0.075, 8, 6), color: '#ffcf3f', a: 1, m: at(0, 0.9, 0) });
  return merge(p, true);
}

const HIT_GEO = new THREE.SphereGeometry(1, 8, 6);
const HIT_MAT = new THREE.MeshBasicMaterial();
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _col = new THREE.Color();

let seedN = 0;
const rnd = () => { seedN = (seedN * 16807 + 11) % 2147483647; return seedN / 2147483647; };

export class Swarm {
  // makeSign() → a sprite with userData.paint(text, bg)
  constructor(group, makeSign) {
    this.group = group;
    this.makeSign = makeSign;
    this.bugs = new Map(); // bid → bug (a THREE.Group with the hit ball and the sign; the beetles are instances)
    this.t = 0;
    this.k = 1; // the scale of the cards they live on
    this.uTime = { value: 0 };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.uTime;
      sh.vertexShader = 'uniform float uTime; attribute float aLeg;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        if (aLeg > 0.0) { float w = sin(uTime * 24.0 + aLeg + float(gl_InstanceID) * 1.9); transformed.z += w * 0.09 * abs(position.x); transformed.y += max(0.0, w) * 0.05; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * 0.42;');
    };
    this.mesh = new THREE.InstancedMesh(beetleGeometry(), mat, MAX_BEETLES);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BEETLES * 3).fill(1), 3);
    this.domes = new THREE.InstancedMesh(domeGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }), MAX_DOMES);
    this.domes.renderOrder = 14;
    for (const m of [this.mesh, this.domes]) { m.frustumCulled = false; m.raycast = () => {}; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); }
  }

  get(bid) { return this.bugs.get(bid); }
  // how much room a bug of this size takes (metres)
  room(n, found) { return (found ? 0.0215 : 0.021) * Math.sqrt(n) * (0.62 + 0.38 * each(n)) * this.k * (n >= 8 ? 1.5 : 1.25); }

  // place / update one bug. pos: the centre on the card, quat: the card's surface (y = its normal), from: where it crawls in from
  set(bid, { size, found, pos, quat, from, hit }) {
    let b = this.bugs.get(bid);
    if (!b) {
      b = new THREE.Group();
      const ball = new THREE.Mesh(HIT_GEO, HIT_MAT); // what the pointer hits (never drawn)
      ball.visible = false;
      const sign = this.makeSign();
      b.add(ball, sign);
      b.userData = { bid, key: 'bug:' + bid, ball, sign, born: this.t, n: 0, size: 0, found: false, dome: 0, bees: [], pos: pos.clone(), quat: quat.clone(), swell: 0, pops: 0, ph: rnd() * 6, from: from || null };
      b.position.copy(pos); b.quaternion.copy(quat);
      this.group.add(b);
      this.bugs.set(bid, b);
    }
    const u = b.userData;
    u.hit = hit;
    u.pos.copy(pos); u.quat.copy(quat);
    if (found && !u.found) { u.found = true; u.dome = 0.0001; u.caught = this.t; }
    if (u.size !== size && !(u.split && u.split.to === size)) {
      if (!u.size) { u.size = size; for (let i = 0; i < size; i++) this.bee(u, i, true); }
      else { u.size = size; while (u.bees.length < size) this.bee(u, u.bees.length, false); if (u.bees.length > size) u.bees.length = size; }
    }
    this.sign(u);
    return b;
  }
  sign(u) {
    const n = u.size, f = u.found;
    // caught: a gold price tag (the effort it costs to fix, the colour of effort); loose: a plain count, hotter as it grows
    if (f) u.sign.userData.paint(String(n), '#ffcf3f', '#3a2500');
    else u.sign.userData.paint(String(n), n >= 8 ? '#ff3d00' : n >= 4 ? '#e8262f' : '#6d5aa6');
  }
  // one more beetle: crawling in from the edge of its card, or out of its parent
  bee(u, i, fresh) {
    const mum = fresh ? null : u.bees[i % Math.max(1, u.bees.length >> 1)] || u.bees[0];
    const a = rnd() * 6.283;
    u.bees.push({ x: mum ? mum.x : 0, z: mum ? mum.z : 0, y: 0, a, s: mum ? 0.35 : 0, ph: rnd() * 20, t0: this.t + (fresh ? 0.05 + i * 0.08 : 0), crawl: fresh && u.from ? 1 : 0, dead: 0 });
  }

  // the bug doubles: swell, shake, split. Returns the seconds until the split
  grow(bid, to, delay = 0) {
    const b = this.bugs.get(bid);
    if (!b) return 0;
    const u = b.userData;
    u.split = { to, at: this.t + delay + POP_AT, t0: this.t + delay };
    return delay + POP_AT;
  }

  // the bug goes away. how: 'pop' (its beetles burst one by one, step seconds apart, after wait) or 'march' (they run to `to`)
  remove(bid, { how = 'pop', wait = 0, step = 0.05, to = null } = {}) {
    const b = this.bugs.get(bid);
    if (!b || b.userData.gone) return;
    const u = b.userData;
    u.gone = { how, at: this.t + wait, step, to };
    u.hit = null;
    b.userData.sign.visible = how === 'march';
  }

  // hover / hot: the keys ('bug:<bid>') the pointer or the guide points at. onPop(worldPos, bug): a beetle burst or split
  tick(dt, hover, hot, onPop) {
    this.t += dt;
    this.uTime.value = this.t % 1000;
    let n = 0, d = 0;
    const ease = (k) => 1 - Math.exp(-k * dt);
    for (const [bid, b] of this.bugs) {
      const u = b.userData;
      if (u.gone && u.gone.how === 'march' && this.t > u.gone.at) { u.pos.lerp(u.gone.to, ease(7)); if (this.t > u.gone.at + 0.7) { this.drop(bid, b); continue; } }
      b.position.lerp(u.pos, ease(u.gone ? 9 : 8));
      b.quaternion.slerp(u.quat, ease(8));
      // growing
      u.swell = 0;
      let shake = 0;
      if (u.split) {
        const k = (this.t - u.split.t0) / POP_AT;
        if (k > 0) { u.swell = Math.min(1, k) ** 2 * 0.75; shake = Math.min(1, k); }
        if (this.t >= u.split.at) {
          const old = u.bees.length, to = u.split.to;
          u.split = null; u.size = to; u.popped = this.t;
          for (let i = 0; i < old; i++) onPop?.(this.world(b, u.bees[i], _p), 'split', to, i);
          while (u.bees.length < to) this.bee(u, u.bees.length, false);
          this.sign(u);
        }
      }
      const since = this.t - (u.popped ?? -9);
      const pop = since < 0.5 ? Math.sin(since / 0.5 * Math.PI) * 0.35 : 0;
      const nBee = u.bees.length, room = this.room(u.size, u.found);
      const busy = u.found ? 0.35 : 1;
      const isHot = hover === u.key || hot.has(u.key);
      const size = LEN * this.k * each(u.size) * (1 + u.swell + pop) * (isHot ? 1.12 + 0.1 * Math.sin(this.t * 8) : 1);
      for (let i = 0; i < nBee; i++) {
        const e = u.bees[i];
        const age = this.t - e.t0;
        if (age < 0) continue;
        if (u.gone && u.gone.how === 'pop' && !e.dead && this.t > u.gone.at + i * u.gone.step) { e.dead = this.t; onPop?.(this.world(b, e, _p), 'fix', u.size, i); }
        if (e.dead) { if (i === nBee - 1 && this.t - e.dead > 0.2) { u.done = true; } continue; }
        // a wandering path with stops; the lone beetle stays near the middle
        const tau = (this.t + e.ph) * busy + 0.75 * busy * Math.sin((this.t + e.ph) * 1.15);
        const r = room * (nBee === 1 ? 0.42 : 0.9) * (u.found ? 0.62 : 1);
        const ring = nBee > 1 ? (i / nBee) * 6.283 : 0, rr = nBee > 1 ? r * (nBee > 4 && i % 3 === 0 ? 0.28 : 0.72) : 0;
        let tx = Math.cos(ring + u.ph) * rr + Math.sin(tau * 1.1 + e.ph) * r * (nBee > 1 ? 0.42 : 1), tz = Math.sin(ring + u.ph) * rr + Math.cos(tau * 0.83 + e.ph * 1.7) * r * (nBee > 1 ? 0.42 : 1);
        if (e.crawl) { // from the edge of the card to the middle
          const k = Math.min(1, age / 0.75);
          if (age <= dt * 1.5) { e.x = u.from.x; e.z = u.from.z; }
          tx = u.from.x + (tx - u.from.x) * k; tz = u.from.z + (tz - u.from.z) * k;
          if (k >= 1) e.crawl = 0;
        }
        const ox = e.x, oz = e.z, k = ease(e.crawl ? 14 : since < 0.6 ? 9 : 5);
        e.x += (tx - e.x) * k; e.z += (tz - e.z) * k;
        const vx = e.x - ox, vz = e.z - oz;
        if (vx * vx + vz * vz > 1e-9) { let da = Math.atan2(-vx, -vz) - e.a; da -= Math.round(da / 6.28319) * 6.28319; e.a += da * ease(12); }
        e.s += (1 - e.s) * ease(9);
        const jx = shake ? Math.sin(this.t * 70 + i * 2) * 0.0025 * shake : 0;
        _p.set(e.x + jx, pop * 0.02 * (i % 2 ? 1 : 0.4), e.z).applyQuaternion(b.quaternion).add(b.position);
        _q.setFromAxisAngle(_up, e.a + jx * 40); _q2.copy(b.quaternion).multiply(_q);
        const sc = size * e.s * (nBee > 1 && i === 0 ? 1.22 : 1);
        _m.compose(_p, _q2, _s.set(sc, sc * (1 - 0.06 * Math.sin(this.t * 14 + i)), sc));
        if (n < MAX_BEETLES) {
          this.mesh.setMatrixAt(n, _m);
          // hotter as it grows: red → orange
          const h = u.size >= 8 ? 0.5 + 0.25 * Math.sin(this.t * 9 + i) : u.size >= 4 ? 0.22 : 0;
          _col.setRGB(1 + h, 1 + h * 2.6, 1); this.mesh.setColorAt(n, _col);
          n++;
        }
      }
      // the dome drops over a found bug
      const rd = room * 1.12 + LEN * this.k * 0.3;
      if (u.found && !(u.gone && this.t > u.gone.at)) {
        u.dome += (1 - u.dome) * ease(10);
        const fall = Math.max(0, 1 - (this.t - u.caught) / 0.22);
        _p.set(0, fall * 0.12, 0).applyQuaternion(b.quaternion).add(b.position);
        const w = rd * (0.4 + 0.6 * u.dome) * (isHot ? 1.05 + 0.03 * Math.sin(this.t * 8) : 1);
        if (d < MAX_DOMES) this.domes.setMatrixAt(d++, _m.compose(_p, b.quaternion, _s.set(w, w, w)));
      }
      u.ball.scale.setScalar(Math.max(0.017 * this.k, rd * 0.8));
      u.ball.position.y = 0.006;
      const sg = u.sign, sw = 0.034 * this.k * (u.size >= 8 ? 1.7 : u.size >= 4 ? 1.35 : 1.1) * (1 + pop * 1.6);
      sg.scale.set(sw, sw / 2, 1);
      sg.position.set(0, 0.014 * this.k, (u.found ? rd * 1.02 : room * 0.75 + LEN * this.k * 0.6) + 0.004); // a price tag in front
      if (!u.gone) sg.visible = this.t - u.born > 0.7;
      if (u.done) this.drop(bid, b);
    }
    this.mesh.count = n; this.domes.count = d;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.domes.instanceMatrix.needsUpdate = true;
  }
  world(b, e, out) { return out.set(e.x, 0.01, e.z).applyQuaternion(b.quaternion).add(b.position); }
  drop(bid, b) { this.group.remove(b); this.bugs.delete(bid); b.userData.sign.material.map?.dispose(); b.userData.sign.material.dispose(); }
  clear() { for (const [bid, b] of this.bugs) this.drop(bid, b); this.mesh.count = this.domes.count = 0; }
}
