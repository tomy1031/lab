// player/chop.js — what a tree does while you cut it (every hit, on a screen or with the real swing of a VR hand):
// the bite in the trunk where the edge went in, chips, the shiver through the crown, a creak when little is left, the
// fall towards the side you cut, the thud, and then logs lying there to be picked up.
//
// The rules stay in sim/resources.js (how many hits, which yields). This file only owns the tree being worked on: its
// instance in the plant field is swapped for a mesh of its own (the same shape; the lower trunk is redrawn with the cuts).
import * as THREE from 'three';
import { bambooStem } from '../world/flora/builders.js';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const WOOD = ['#e8c48c', '#dcb074', '#efd3a2', '#d3a469'].map((c) => new THREE.Color(c));
const HEART = new THREE.Color('#b9804a');
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

/** the main stem again, from local height y0 to y1, with the notches cut into it → { pos, col } */
function drawTrunk(T, tint, y0, y1, notches, { capTop = false, capBottom = false } = {}) {
  const P = T.pts, H = P[P.length - 1].y, n = P.length - 1, pos = [], col = [], c = new THREE.Color();
  const at = (y) => {
    const f = clamp(y / H, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    return { x: P[i].x + (P[i + 1].x - P[i].x) * u, z: P[i].z + (P[i + 1].z - P[i].z) * u, r: T.rad(i / n) * (1 - u) + T.rad((i + 1) / n) * u, i, u };
  };
  const rows = new Set([y0, y1]);
  for (let y = Math.ceil(y0 / 0.3) * 0.3; y < y1; y += y < 2.4 ? 0.3 : 1.2) if (y > y0) rows.add(+y.toFixed(3));
  for (const q of notches) for (const d of [-1, -0.62, -0.3, 0, 0.3, 0.62, 1]) { const y = q.y + d * q.w; if (y > y0 && y < y1) rows.add(+y.toFixed(3)); }
  const ys = [...rows].sort((a, b) => a - b), sub = 4, S = T.sides * sub, half = Math.PI / T.sides;
  // the stem is a T.sides-cornered prism (as in flora/builders.js); a notch is a straight cut across it
  const ring = (y) => {
    const m = at(y), out = [];
    for (let j = 0; j < S; j++) {
      const a = (j / S) * TAU, dx = -Math.cos(a), dz = Math.sin(a);
      const full = (m.r * Math.cos(half)) / Math.cos((a % (2 * half)) - half);
      let r = full;
      for (const q of notches) {
        const k = 1 - Math.abs(y - q.y) / q.w;
        if (k <= 0) continue;
        const cosA = dx * q.dx + dz * q.dz, lim = m.r * (1 - q.d * k);
        if (cosA > 0.05 && r * cosA > lim) r = Math.max(0.02, lim / cosA);
      }
      out.push({ x: m.x + dx * r, y, z: m.z + dz * r, cut: full - r > 0.006, deep: 1 - r / full });
    }
    return { out, m };
  };
  const rings = ys.map(ring);
  const push = (a, b, d, k) => { for (const p of [a, b, d]) { pos.push(p.x, p.y, p.z); col.push(k.r, k.g, k.b); } };
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1], bark = T.col(A.m.i / n, A.m.i).lerp(T.col((A.m.i + 1) / n, A.m.i + 1), A.m.u).multiply(tint);
    for (let j = 0; j < S; j++) {
      const j2 = (j + 1) % S, a = A.out[j], b = A.out[j2], d = B.out[j2], e = B.out[j];
      const shade = 0.88 + 0.24 * Math.abs(Math.sin((Math.floor(j / sub) + 0.5) / T.sides * TAU + 0.7));
      const paint = (...q) => { const cuts = q.filter((v) => v.cut).length; if (cuts < 2) return c.copy(bark).multiplyScalar(shade); return c.copy(WOOD[Math.floor(hash(j, i) * 4)]).lerp(HEART, Math.max(...q.map((v) => v.deep)) * 0.6); };
      push(a, b, d, paint(a, b, d)); push(a, d, e, paint(a, d, e));
    }
  }
  const cap = (R, up) => { const m = { x: R.m.x, y: R.out[0].y, z: R.m.z }; for (let j = 0; j < S; j++) { const a = R.out[j], b = R.out[(j + 1) % S]; const mid = (p, k) => ({ x: m.x + (p.x - m.x) * k, y: m.y, z: m.z + (p.z - m.z) * k }); const p = mid(a, 0.55), q = mid(b, 0.55); c.copy(HEART).lerp(WOOD[0], 0.35); up ? push(m, p, q, c) : push(m, q, p, c); c.copy(WOOD[j % 2 ? 0 : 1]); up ? (push(p, a, b, c), push(p, b, q, c)) : (push(p, b, a, c), push(p, q, b, c)); } };
  if (capTop) cap(rings[rings.length - 1], true);
  if (capBottom) cap(rings[0], false);
  return { pos, col, ring: (y) => at(y) };
}

/** cut a triangle soup at height y → [below, above] */
function split(pos, col, y) {
  const out = [{ pos: [], col: [] }, { pos: [], col: [] }];
  for (let i = 0; i < pos.length; i += 9) {
    const v = [0, 1, 2].map((k) => ({ p: [pos[i + k * 3], pos[i + k * 3 + 1], pos[i + k * 3 + 2]], c: [col[i + k * 3], col[i + k * 3 + 1], col[i + k * 3 + 2]] }));
    for (const side of [0, 1]) {
      const inn = (q) => (side ? q.p[1] >= y : q.p[1] < y), poly = [];
      for (let k = 0; k < 3; k++) {
        const a = v[k], b = v[(k + 1) % 3];
        if (inn(a)) poly.push(a);
        if (inn(a) !== inn(b)) { const u = (y - a.p[1]) / (b.p[1] - a.p[1]); poly.push({ p: a.p.map((q, x) => q + (b.p[x] - q) * u), c: a.c }); }
      }
      for (let k = 1; k < poly.length - 1; k++) for (const q of [poly[0], poly[k], poly[k + 1]]) { out[side].pos.push(...q.p); out[side].col.push(...q.c); }
    }
  }
  return out;
}
const soup = (parts) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(parts.flatMap((p) => p.pos), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(parts.flatMap((p) => p.col), 3));
  g.computeVertexNormals(); return g;
};

export class Chop {
  constructor(game) {
    this.game = game;
    this.work = new Map();   // node id → the tree being cut
    this.falling = []; this.stumps = []; this.later = [];
    this.group = new THREE.Group(); this.group.name = 'chop';
    game.world.scene.add(this.group);
    game.world.flora.onClear = (inside) => this.clear(inside);
    this.told = false;
  }
  get bits() { return this.game.world.bits; }

  /** can this node be cut with visible bites? */
  handles(node) { return !!node && (node.kind === 'tree' || node.kind === 'bamboo') && !!node.mesh?.setMatrixAt; }

  /** the tree gets a mesh of its own (once); need = hits to bring it down */
  begin(node, need) {
    let w = this.work.get(node.id);
    if (w) { w.need = need; w.idle = 0; return w; }
    const F = this.game.world.flora, geo = F.geos[node.kind][node.variant], T = geo.userData.trunk, tint = node.mesh.getColorAt(node.index, new THREE.Color());
    const root = new THREE.Group(); // placed like the instance; `sway` turns about the foot
    node.matrix.decompose(root.position, root.quaternion, root.scale);
    const sway = new THREE.Group(); root.add(sway);
    const mat = F.material(node.kind === 'tree' ? 'tree' : 'mid');
    const p = geo.attributes.position.array, q = geo.attributes.color.array, from = T ? T.tris * 9 : 0, col = new Float32Array(q.length - from);
    for (let i = from; i < q.length; i += 3) { col[i - from] = q[i] * tint.r; col[i - from + 1] = q[i + 1] * tint.g; col[i - from + 2] = q[i + 2] * tint.b; }
    w = { node, need, root, sway, mat, T, tint, rest: { pos: Array.from(p.subarray(from)), col: Array.from(col) }, notches: [], s: root.scale.x, shake: 0, shakeT: 9, axis: new THREE.Vector3(1, 0, 0), lean: 0, hits: 0, H: geo.userData.height || 6, crown: geo.userData.crown || 1.5, idle: 0 };
    w.restMesh = new THREE.Mesh(soup([w.rest]), mat); w.restMesh.castShadow = w.restMesh.receiveShadow = true; sway.add(w.restMesh);
    if (T) { w.trunk = new THREE.Mesh(this.trunkGeo(w), mat); w.trunk.castShadow = w.trunk.receiveShadow = true; sway.add(w.trunk); }
    this.group.add(root);
    node.mesh.setMatrixAt(node.index, new THREE.Matrix4().makeScale(0, 0, 0));
    this.work.set(node.id, w);
    // only a few trees keep their cuts
    if (this.work.size > 5) { const old = [...this.work.values()].find((o) => o !== w); this.restore(old); }
    return w;
  }
  trunkGeo(w) { return soup([drawTrunk(w.T, w.tint, 0, w.H, w.notches)]); }

  /** hits already in this tree (you may walk away and come back) */
  progress(node) { return this.work.get(node.id)?.hits || 0; }

  restore(w) {
    if (w.node.alive) this.game.world.nodes.setScale(w.node, w.node.kind === 'bamboo' && (w.node.data.left ?? 1) <= 0 ? 0.45 : 1);
    this.drop(w); this.work.delete(w.node.id);
  }
  drop(w) { this.group.remove(w.root); w.root.traverse((o) => o.geometry?.dispose?.()); }

  /** the axis of the stem at a height above its foot (metres) → { x, z, r } in the world; of a bamboo clump the stem nearest to `near` */
  stemAt(node, h, near = this.game.player.pos) {
    const geo = this.game.world.flora.geos[node.kind]?.[node.variant], T = geo?.userData.trunk, s = node.scale || 1;
    if (!T) {
      const m = node.matrix.elements; let best = null, bd = Infinity;
      for (const q of geo?.userData.stems || []) { const x = m[0] * q.x + m[8] * q.z + node.x, z = m[2] * q.x + m[10] * q.z + node.z, d = Math.hypot(x - near.x, z - near.z); if (d < bd) { bd = d; best = { x, z, r: 0.075 * s, at: q }; } }
      return best || { x: node.x, z: node.z, r: (node.cr || 0.4) * 0.8 };
    }
    const P = T.pts, H = P[P.length - 1].y, n = P.length - 1, f = clamp(h / s / H, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    const lx = P[i].x + (P[i + 1].x - P[i].x) * u, lz = P[i].z + (P[i + 1].z - P[i].z) * u, r = T.rad(i / n) * (1 - u) + T.rad((i + 1) / n) * u;
    const m = node.matrix.elements;
    return { x: m[0] * lx + m[8] * lz + node.x, z: m[2] * lx + m[10] * lz + node.z, r: r * s };
  }

  /** a hit on its way: the view model needs `delay` seconds to bring the edge down */
  swing(node, need, delay = 0) { this.later.push({ t: delay, f: () => this.hit(node, need, this.aimed(node)) }); }
  /** where a hit from the screen lands: on your side of the trunk, a little to the right, at the height you look at */
  aimed(node) {
    const g = this.game, P = g.player, cam = g.renderer.camera, w = this.work.get(node.id);
    const d = Math.max(0.5, Math.hypot(node.x - cam.position.x, node.z - cam.position.z) - 0.35), f = P.forward, fl = Math.hypot(f.x, f.z) || 1;
    const h = w?.cutH ?? clamp(cam.position.y + (f.y / fl) * d - node.y, 0.55, 1.3);
    const a = Math.atan2(P.pos.z - node.z, P.pos.x - node.x) - 0.42;
    return { h: h + (Math.random() - 0.5) * 0.05, a, power: 1, near: w?.near || { x: cam.position.x + (f.x / fl) * d, z: cam.position.z + (f.z / fl) * d } };
  }

  /** the edge goes in. h: height above the foot (m), a: direction from the stem to the cut (radians, atan2(z, x)), power ~0.5–1.6 */
  hit(node, need, { h, a, power = 1, point = null, near = point || undefined }) {
    const g = this.game, w = this.begin(node, need);
    w.hits = Math.min(need, w.hits + power); w.idle = 0;
    const st = this.stemAt(node, h, near), dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const at = point || new THREE.Vector3(st.x + dir.x * st.r, node.y + h, st.z + dir.z * st.r);
    w.near = near; w.stem = st.at;
    if (w.T) {
      w.cutH ??= h;
      // the same cut gets deeper, or a new one starts
      const l = dir.clone().applyQuaternion(w.root.quaternion.clone().invert()), y = h / w.s;
      let q = w.notches.find((o) => Math.abs(o.y - y) < 0.2 / w.s && Math.abs(wrap(Math.atan2(l.z, l.x) - Math.atan2(o.dz, o.dx))) < 0.75);
      if (!q) { q = { y, dx: l.x, dz: l.z, d: 0, w: 0.04 / w.s, n: 0 }; w.notches.push(q); }
      q.n += power; q.y += (y - q.y) * 0.25;
      const ang = Math.atan2(q.dz, q.dx) + wrap(Math.atan2(l.z, l.x) - Math.atan2(q.dz, q.dx)) * 0.3; q.dx = Math.cos(ang); q.dz = Math.sin(ang);
      const k = Math.min(1, q.n / need);
      q.d = 0.94 * Math.pow(k, 0.75); q.w = (0.05 + 0.13 * Math.pow(k, 0.8)) / w.s;
      w.trunk.geometry.dispose(); w.trunk.geometry = this.trunkGeo(w);
      w.lean = w.hits / need > 0.6 ? 0.012 * (w.hits / need) : 0;
    }
    // it answers: chips, a shiver, leaves from the crown
    const day = 1 - (g.world.env?.night ?? 0) * 0.8, bark = w.T ? w.T.col(0.1, 0).multiply(w.tint) : null;
    const back = dir.clone().multiplyScalar(0.9).add(new THREE.Vector3(0, 0.55, 0));
    this.bits.burst('chip', Math.round(5 + 7 * power), at, { dir: back, speed: 2.1 + power, spread: 0.6, r: 0.03, scale: node.kind === 'bamboo' ? 0.7 : 1, color: node.kind === 'bamboo' ? '#cfd08a' : null });
    if (bark) this.bits.burst('bark', 3 + Math.round(2 * power), at, { dir: back, speed: 1.6, spread: 0.7, r: 0.04, color: bark });
    this.bits.burst('leaf', Math.round(2 + 4 * power), { x: node.x, y: node.y + w.H * w.s * 0.78, z: node.z }, { speed: 0.6, spread: 1, r: w.crown * w.s * 0.7, color: null });
    this.bits.puff(1, at, { size: 0.16, grow: 1.4, rise: 0.15, life: 0.5, a: 0.22 * day, color: '#e6d3ae' });
    w.axis.set(dir.z, 0, -dir.x).applyQuaternion(w.root.quaternion.clone().invert()); w.shake = 0.011 * power * clamp(6 / w.H, 0.45, 1.6); w.shakeT = 0;
    g.sys.sfx?.play('chop_bite', { volume: clamp(0.45 + 0.45 * power, 0.4, 1.15), pitch: node.kind === 'bamboo' ? 1.6 : 1.1 - 0.25 * (w.hits / need) });
    g.sys.sfx?.play('rustle', { volume: 0.35 });
    if (w.hits / need > 0.6 && w.hits < need) g.sys.sfx?.play('creak', { volume: 0.5 + 0.4 * (w.hits / need) });
    return w;
  }

  /** it comes down. ys: the yields [[id, n, extra]] that will lie on the ground */
  fell(node, ys) {
    // a hit may still be on its way to the trunk
    if (this.later.length) { this.later.push({ t: this.later[this.later.length - 1].t + 0.02, f: () => this.fellNow(node, ys) }); return; }
    this.fellNow(node, ys);
  }
  fellNow(node, ys) {
    const g = this.game, w = this.begin(node, 1), P = g.player.pos;
    this.work.delete(node.id);
    // a liana comes down with its tree (it hangs from the same spot) and lies there with the wood
    for (const v of g.world.nodes.query(node.x, node.z, 3, (q) => q.kind === 'vine' && Math.abs(q.matrix.elements[12] - node.x) < 0.01 && Math.abs(q.matrix.elements[14] - node.z) < 0.01)) {
      if (v.data.left !== 0) ys = [...ys, ['vine', 1, { q: v.data.q }]];
      g.world.nodes.hide(v); g.world.nodes.remove(v);
    }
    // towards the side with the deepest cuts — but never straight at you: it passes to the side the cut leans to
    const n = new THREE.Vector3(); for (const q of w.notches) n.add(new THREE.Vector3(q.dx, 0, q.dz).multiplyScalar(q.d)); n.applyQuaternion(w.root.quaternion);
    const you = Math.atan2(P.z - node.z, P.x - node.x), near = Math.hypot(P.x - node.x, P.z - node.z) < 6;
    let a = n.lengthSq() > 1e-4 ? Math.atan2(n.z, n.x) : you - 1.3;
    const off = wrap(a - you); if (near && Math.abs(off) < 1.25) a = you + (off >= 0 && off !== 0 ? 1.25 : -1.25);
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), t = g.world.terrain;
    let topGeo, hinge, off0 = null;
    if (w.T) {
      const deep = w.notches.slice().sort((p, q) => q.d - p.d)[0], y = deep?.y ?? 0.9 / w.s;
      const [lo, hi] = split(w.rest.pos, w.rest.col, y), low = drawTrunk(w.T, w.tint, 0, y, w.notches, { capTop: true }), up = drawTrunk(w.T, w.tint, y, w.H, w.notches, { capBottom: true });
      topGeo = soup([hi, up]);
      const stump = new THREE.Mesh(soup([lo, low]), w.mat); stump.castShadow = stump.receiveShadow = true;
      const sg = new THREE.Group(); sg.position.copy(w.root.position); sg.quaternion.copy(w.root.quaternion); sg.scale.copy(w.root.scale); sg.add(stump);
      this.group.add(sg); this.stumps.push({ g: sg, x: node.x, z: node.z });
      if (this.stumps.length > 14) { const o = this.stumps.shift(); this.group.remove(o.g); o.g.children[0].geometry.dispose(); }
      const c = low.ring(y), ld = dir.clone().applyQuaternion(w.root.quaternion.clone().invert());
      hinge = new THREE.Vector3(c.x + ld.x * c.r * 0.55, y, c.z + ld.z * c.r * 0.55);
    } else { topGeo = bambooStem(node.id); w.H = 6.4; hinge = new THREE.Vector3(w.stem?.x || 0, 0.35, w.stem?.z || 0); off0 = new THREE.Vector3(hinge.x, 0, hinge.z); }
    // a group whose origin is the hinge; turning it about `axis` lays the tree down along dir
    const pivot = new THREE.Group(), body = new THREE.Mesh(topGeo, w.mat); body.castShadow = body.receiveShadow = true;
    pivot.position.copy(hinge).applyMatrix4(node.matrix);
    const q0 = w.T ? w.root.quaternion.clone() : new THREE.Quaternion(); body.position.copy(hinge).negate(); if (off0) body.position.add(off0); body.position.multiplyScalar(w.s).applyQuaternion(q0); body.quaternion.copy(q0); body.scale.setScalar(w.s);
    pivot.add(body); this.group.add(pivot);
    if (w.T) this.drop(w); else this.restore(w);
    const L = (w.H - hinge.y) * w.s, gy = t.heightAt(pivot.position.x + dir.x * L * 0.85, pivot.position.z + dir.z * L * 0.85);
    const end = Math.PI / 2 + Math.atan2(pivot.position.y - gy - Math.min(1.1, w.crown * w.s * 0.32), L * 0.85);
    this.falling.push({ node, ys, pivot, body, dir, axis: new THREE.Vector3(dir.z, 0, -dir.x), th: 0.02, om: 0.02, end: clamp(end, 0.7, 2.3), L, t: 0, k: (1.5 * 9.8) / Math.max(4, L) * 1.15, crown: w.crown * w.s, landed: 0, tree: !!w.T });
    g.sys.sfx?.play('tree_crack', { pitch: w.T ? 1 : 1.5, volume: w.T ? 1 : 0.6 });
    if (w.T && !this.told) { this.told = true; g.bus.emit('toast', { text: '倒れるぞ！（切った ほうへ 倒れる）', kind: 'info' }); }
    g.bus.emit('tree:falling', { x: node.x, z: node.z });
    this.buzz(0.35, 160);
  }

  buzz(k, ms) { const x = this.game.xr; if (x?.presenting) x.buzz('both', k, ms); else navigator.vibrate?.(Math.round(ms * k)); }

  /** where huts and fires go, stumps go */
  clear(inside) { this.stumps = this.stumps.filter((s) => { if (!inside(s.x, s.z)) return true; this.group.remove(s.g); s.g.children[0].geometry.dispose(); return false; }); }

  update(dt) {
    if (this.later.length) { for (const l of this.later) l.t -= dt; while (this.later.length && this.later[0].t <= 0) this.later.shift().f(); }
    for (const w of this.work.values()) {
      w.shakeT += dt; w.idle += dt;
      w.sway.quaternion.setFromAxisAngle(w.axis, w.lean - w.shake * Math.exp(-3.2 * w.shakeT) * Math.sin(w.shakeT * 26));
    }
    for (const f of this.falling) this.fall(f, dt);
    if (this.falling.some((f) => f.done)) this.falling = this.falling.filter((f) => !f.done);
  }

  fall(f, dt) {
    f.t += dt;
    if (!f.landed) {
      // a tall pendulum standing on its end: slow at first, then all at once
      for (let i = 0; i < 3; i++) { f.om += f.k * Math.sin(f.th) * (dt / 3); f.th += f.om * (dt / 3); }
      if (f.th >= f.end) { f.th = f.end; f.landed = 1e-6; f.bounce = Math.min(0.09, f.om * 0.045); this.land(f); }
      if (Math.random() < dt * 14) { const u = f.pivot.position, r = f.L * 0.8; this.game.world.bits.burst('leaf', 2, { x: u.x + f.dir.x * r * Math.sin(f.th), y: u.y + r * Math.cos(f.th), z: u.z + f.dir.z * r * Math.sin(f.th) }, { speed: 1, spread: 1, r: f.crown * 0.6 }); }
    } else {
      f.landed += dt;
      const u = f.landed; f.th = f.end - (u < 0.42 ? f.bounce * Math.sin((u / 0.42) * Math.PI) : 0);
      if (u > 1.5) { // the branches are cleared away; what is worth taking lies there
        if (!f.given) { f.given = true; this.give(f); }
        const k = clamp(1 - (u - 1.5) / 0.45, 0, 1); f.body.scale.setScalar(Math.max(1e-3, (f.s0 ||= f.body.scale.x) * k));
        if (k <= 0) { f.done = true; this.group.remove(f.pivot); f.body.geometry.dispose(); }
      }
    }
    f.pivot.quaternion.setFromAxisAngle(f.axis, f.th);
  }

  land(f) {
    const g = this.game, u = f.pivot.position, t = g.world.terrain, big = f.tree ? 1 : 0.35;
    const d = Math.hypot(u.x - g.player.pos.x, u.z - g.player.pos.z);
    g.sys.sfx?.play('tree_down', { volume: big * clamp(1.2 - d / 60, 0.2, 1.1), pitch: f.tree ? 1 : 1.8 });
    for (let i = 0; i < 9 * big; i++) {
      const r = f.L * (0.25 + 0.75 * Math.random()), x = u.x + f.dir.x * r, z = u.z + f.dir.z * r;
      this.bits.puff(1, { x, y: t.heightAt(x, z) + 0.15, z }, { size: 0.8, grow: 2.2, rise: 0.35, life: 1.7, a: 0.3, color: '#b8a888', r: 0.8, dir: { x: (Math.random() - 0.5), y: 0, z: (Math.random() - 0.5) } });
    }
    const c = { x: u.x + f.dir.x * f.L * 0.8, z: u.z + f.dir.z * f.L * 0.8 }; c.y = t.heightAt(c.x, c.z) + 0.8;
    this.bits.burst('leaf', Math.round(34 * big), c, { speed: 2.6, spread: 1, r: f.crown * 0.8 });
    g.bus.emit('noise', { x: c.x, z: c.z, radius: 90 });
    this.buzz(clamp(1.1 - d / 25, 0.3, 1) * big, 260);
    if (!g.reduceShake && !g.vrActive) g.player.jolt = Math.max(g.player.jolt || 0, clamp(1 - d / 25, 0, 1) * big);
  }

  /** the yields as things on the ground: the log along the trunk, the branches by the crown, the bark by the stump */
  give(f) {
    const g = this.game, u = f.pivot.position, yaw = Math.atan2(f.dir.x, f.dir.z), side = { x: f.dir.z, z: -f.dir.x };
    const spots = { log: 0.32, bamboo: 0.35, branch: 0.62, bark: 0.1, vine: 0.5 };
    for (const [id, n, extra] of f.ys) {
      const r = clamp(f.L * (spots[id] ?? 0.4), 0.7, 4.4), o = id === 'bark' ? 0.45 : id === 'branch' ? 0.25 : id === 'vine' ? -0.5 : 0;
      const node = g.sys.combat.spawnDrop(id, n, u.x + f.dir.x * r + side.x * o, u.z + f.dir.z * r + side.z * o, { ...extra });
      if (node?.object3d) { node.object3d.rotation.y = yaw + (id === 'bark' ? 0.7 : 0); g.sys.combat.settle?.(node); }
    }
    const c = { x: u.x + f.dir.x * f.L * 0.6, z: u.z + f.dir.z * f.L * 0.6 }; c.y = g.world.terrain.heightAt(c.x, c.z) + 0.4;
    this.bits.burst('leaf', f.tree ? 16 : 6, c, { speed: 1.4, spread: 1, r: f.crown * 0.7 });
  }
}
