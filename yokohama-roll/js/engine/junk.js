// junk.js — everything stuck to the ball, drawn with a single draw call.
//
// Each catch copies its model into one shared vertex buffer; where it sits on the ball comes from a small
// data texture (two texels per item: position + scale, rotation) rewritten every frame. So things can fly
// in, ride outward as the ball grows, squeeze flat under the ball and sink away without touching the buffer.
//
// - Things ride on the surface as the ball grows. They shrink against it, but never below about a third of
//   its radius, so you can always tell what is stuck there; they sink in when something new lands on them,
//   or, smallest first, when the ball is full.
// - What was caught also paints the core under it, so the gaps show a patchwork of everything eaten so far
//   instead of a bare ball.
import * as THREE from 'three';
import { makeToyMaterial } from '../material.js';

const CORE_K = 0.86;     // core radius ÷ ball radius
const OUT_K = 1.32;             // nothing sticks out further than this × radius …
const PRESS_K = 1.0;            // … and only this far where the ball meets the ground or NexMax's hands
const EMBED = 0.2;              // how much of a thing is stuck inside the core
const SPECK = 0.1;              // smaller catches (size ÷ radius) only leave their colour
const FLOOR = 0.28, FLOOR_VAR = 0.14; // a thing is shown at least this large (÷ radius): a third of it, give or take
const FLY_T = 0.24;             // seconds a catch takes to land on the ball
const SINK_T = 0.6;
const FACES = 6;                // icosahedron detail of the core

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const _wq = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = new THREE.Vector3(), _best = new THREE.Vector3();
const CREAM = new THREE.Color(0xfbe9c6);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wide = (rel) => Math.min(1.1, rel * 0.42); // angle a thing covers, seen from the centre of the ball
// how large a thing is shown (÷ radius): never tiny, and the very big ones a little smaller than they are
const shown = (rel, floor) => (rel > 0.85 ? 0.85 + (rel - 0.85) * 0.45 : Math.max(rel, floor));
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

const FETCH = `
  vec4 jA = texelFetch(uJunk, ivec2(0, int(slot + 0.5)), 0), jB = texelFetch(uJunk, ivec2(1, int(slot + 0.5)), 0);`;
const HEAD = `
attribute float slot;
uniform highp sampler2D uJunk;
vec3 junkTurn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
const PLACE = '\n  transformed = junkTurn(jB, transformed * jA.w) + jA.xyz;';

/** the colour a model reads as from afar: the one that covers the most area */
function mainColor(proto) {
  if (proto.mainColor) return proto.mainColor;
  const pos = proto.geom.attributes.position, col = proto.geom.attributes.color, idx = proto.geom.index;
  const bins = new Map(), n = (idx ? idx.count : pos.count);
  for (let i = 0; i < n; i += 3) {
    const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
    _a.fromBufferAttribute(pos, a); _b.fromBufferAttribute(pos, b).sub(_a); _d.fromBufferAttribute(pos, c).sub(_a);
    const area = _b.cross(_d).length(), r = col.getX(a), g = col.getY(a), bl = col.getZ(a);
    const key = ((r * 7.9) | 0) * 64 + ((g * 7.9) | 0) * 8 + ((bl * 7.9) | 0);
    let e = bins.get(key);
    if (!e) bins.set(key, (e = [0, 0, 0, 0]));
    e[0] += r * area; e[1] += g * area; e[2] += bl * area; e[3] += area;
  }
  let best = [1, 1, 1, 1], top = 0;
  for (const e of bins.values()) if (e[3] > top) { top = e[3]; best = e; }
  return (proto.mainColor = new THREE.Color(best[0] / best[3], best[1] / best[3], best[2] / best[3]).lerp(CREAM, 0.14));
}

export class Junk {
  // max: how many things can stick out at once; verts: size of the shared vertex buffer;
  // fine: small things with more triangles than this use their simplified model
  constructor({ map, max = 120, verts = 72000, fine = 600 } = {}) {
    this.group = new THREE.Group();
    this.items = [];     // on the ball, oldest first: { o, size, gained, … }
    this.sinking = [];   // on their way into the core
    this.max = max;
    this.cap = verts;
    this.fine = fine;

    // ---- shared buffer
    const g = this.geom = new THREE.BufferGeometry();
    const at = (n) => { const a = new THREE.BufferAttribute(new Float32Array(verts * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.attrs = { position: at(3), normal: at(3), color: at(3), glow: at(1), slot: at(1) };
    for (const k in this.attrs) g.setAttribute(k, this.attrs[k]);
    this.whole = false;  // the whole buffer goes to the GPU next time, not just the parts that changed
    this.attrs.slot.onUpload(() => { this.whole = false; });
    this.none = max;     // a slot that is never shown (scale 0): vertices nobody uses point at it
    this.attrs.slot.array.fill(max);
    g.setDrawRange(0, 0);
    this.free = [{ a: 0, n: verts }];
    this.slots = Array.from({ length: max }, (_, i) => max - 1 - i);

    const tex = this.tex = new THREE.DataTexture(new Float32Array((max + 1) * 8), 2, max + 1, THREE.RGBAFormat, THREE.FloatType);
    tex.needsUpdate = true;
    const mat = makeToyMaterial(), toy = mat.onBeforeCompile;
    mat.onBeforeCompile = (s) => {
      toy(s);
      s.uniforms.uJunk = { value: tex };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + HEAD)
        .replace('#include <beginnormal_vertex>', FETCH + '\n#include <beginnormal_vertex>\n  objectNormal = junkTurn(jB, objectNormal);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>' + PLACE);
    };
    mat.customProgramCacheKey = () => 'toy-junk';
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.name = 'junk';
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    const depth = this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = (s) => {
      s.uniforms.uJunk = { value: tex };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + HEAD)
        .replace('#include <begin_vertex>', FETCH + '\n#include <begin_vertex>' + PLACE);
    };

    // ---- core: a faceted ball whose facets take the colour of what was caught there
    const cg = this.coreGeom = new THREE.IcosahedronGeometry(1, FACES);
    const nV = cg.attributes.position.count;
    this.paint = new THREE.BufferAttribute(new Float32Array(nV * 4), 4);
    this.paint.setUsage(THREE.DynamicDrawUsage);
    cg.setAttribute('paint', this.paint);
    cg.attributes.position.setUsage(THREE.DynamicDrawUsage);
    // corners shared by several facets move together
    const seen = new Map(), P = cg.attributes.position;
    this.corner = new Uint16Array(nV);
    const dirs = [];
    for (let i = 0; i < nV; i++) {
      const key = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`;
      let c = seen.get(key);
      if (c === undefined) { c = dirs.length / 3; seen.set(key, c); dirs.push(P.getX(i), P.getY(i), P.getZ(i)); }
      this.corner[i] = c;
    }
    this.dirs = new Float32Array(dirs);
    this.bump = new Float32Array(dirs.length / 3);
    this.mids = new Float32Array(nV); // facet centres
    for (let f = 0; f < nV; f += 3) {
      _v.set(0, 0, 0);
      for (let j = 0; j < 3; j++) _v.add(_w.fromBufferAttribute(P, f + j));
      _v.normalize().toArray(this.mids, f);
    }
    const cm = new THREE.MeshLambertMaterial({ map, flatShading: true });
    cm.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 paint;\nvarying vec4 vPaint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPaint = paint;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPaint;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vPaint.rgb, vPaint.a);');
    };
    cm.customProgramCacheKey = () => 'ball-core';
    this.core = new THREE.Mesh(cg, cm);
    this.core.castShadow = true;
    this.coreDirty = false;
    this.group.add(this.core, this.mesh);
    this.thump = 0;      // how hard a lump just rolled under NexMax's hands (0…1), for vibration
    this.bob = 0;        // the ball riding up over its own lumps (× radius)
  }

  // ---------------------------------------------------------------- buffer space
  _alloc(n) {
    for (let i = 0; i < this.free.length; i++) {
      const f = this.free[i];
      if (f.n < n) continue;
      const a = f.a;
      f.a += n; f.n -= n;
      if (!f.n) this.free.splice(i, 1);
      return a;
    }
    return -1;
  }
  _release(it) {
    const s = this.attrs.slot;
    s.array.fill(this.none, it.a, it.a + it.n);
    this._changed(s, it.a, it.n);
    this.tex.image.data.fill(0, it.slot * 8, it.slot * 8 + 8);
    this.slots.push(it.slot);
    // give the space back, joined with its free neighbours
    const F = this.free;
    let i = 0;
    while (i < F.length && F[i].a < it.a) i++;
    F.splice(i, 0, { a: it.a, n: it.n });
    if (i + 1 < F.length && F[i].a + F[i].n === F[i + 1].a) { F[i].n += F[i + 1].n; F.splice(i + 1, 1); }
    if (i > 0 && F[i - 1].a + F[i - 1].n === F[i].a) { F[i - 1].n += F[i].n; F.splice(i, 1); }
    this._range();
  }
  _changed(attr, a, n) {
    if (!this.whole) attr.addUpdateRange(a * attr.itemSize, n * attr.itemSize);
    attr.needsUpdate = true;
  }
  _range() {
    const F = this.free, l = F[F.length - 1];
    this.geom.setDrawRange(0, l && l.a + l.n === this.cap ? l.a : this.cap);
  }
  // close the gaps between items (only when there is room in total but not in one piece)
  _pack() {
    const all = [...this.items, ...this.sinking].sort((x, y) => x.a - y.a);
    let a = 0;
    for (const it of all) {
      if (it.a !== a) for (const k in this.attrs) { const t = this.attrs[k], s = t.itemSize; t.array.copyWithin(a * s, it.a * s, (it.a + it.n) * s); }
      it.a = a; a += it.n;
    }
    this.attrs.slot.array.fill(this.none, a);
    this.whole = true;
    for (const k in this.attrs) { this.attrs[k].clearUpdateRanges(); this.attrs[k].needsUpdate = true; }
    this.free = a < this.cap ? [{ a, n: this.cap - a }] : [];
    this._range();
  }
  // room for n vertices and a slot; the least noticeable things make way
  _room(n) {
    for (let guard = 0; guard < 24; guard++) {
      if (this.slots.length) {
        const a = this._alloc(n);
        if (a >= 0) return a;
        if (this.free.reduce((s, f) => s + f.n, 0) >= n) { this._pack(); continue; }
      }
      const gone = this.sinking.shift() || this._least();
      if (!gone) return -1;
      this._release(gone);
    }
    return -1;
  }
  _least() { // the smallest, but what was only just caught may show itself for a while
    let k = -1, low = Infinity;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i], w = it.size * (it.age < 4 ? 2.5 : 1);
      if (w < low) { low = w; k = i; }
    }
    return k < 0 ? null : this.items.splice(k, 1)[0];
  }

  // ---------------------------------------------------------------- catching
  // o: the caught object; ball: { pos, r }, q: the ball's rotation. r is the radius it was caught at.
  add(o, pos, q, r, gained) {
    const rel = o.size / r;
    _r.copy(q).invert();
    const dir = _v.copy(o.center).sub(pos);
    if (dir.lengthSq() < 1e-12) dir.set(0, -1, 0);
    const from = dir.clone().applyQuaternion(_r);
    dir.copy(from).normalize();
    this._paint(dir, mainColor(o.proto), rel);
    if (rel < SPECK) return null;

    const far = o.proto.lodK === 1 && o.proto.lodGeom, full = tris(o.proto.geom);
    const geom = far && (full > 1400 || (rel < 0.5 && full > this.fine)) ? far : o.proto.geom;
    const n = tris(geom) * 3;
    if (n > this.cap * 0.5) return null;
    const floor = FLOOR + FLOOR_VAR * Math.random(), mine = wide(shown(rel, floor));
    this._spread(dir, mine);
    // things it lands on top of get buried
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.rad < mine * 1.25 && Math.acos(Math.min(1, it.dir.dot(dir))) < mine * 0.62) this._sink(i);
    }
    const a = this._room(n);
    if (a < 0) return null;
    const slot = this.slots.pop();
    this._copy(geom, o.proto.center, a, slot);

    const it = {
      o, slot, a, n, size: o.size, gained, scale: o.scale, dir: dir.clone(), from, age: 0, vis: 1, e: 0, hold: 0, floor, rad: mine,
      q0: _r.clone().multiply(o.quat), q: new THREE.Quaternion(),
      wig: o.proto.kind === 'person' || o.proto.kind === 'animal' ? 0.16 : 0, ph: Math.random() * 6.28,
    };
    this._pose(it, rel);
    this.items.push(it);
    if (this.items.length > this.max * 0.86) { const l = this._least(); if (l) { l.vis = 1; this.sinking.push(l); } }
    return it;
  }
  _copy(geom, c, a, slot) {
    const idx = geom.index, G = geom.attributes, n = idx ? idx.count : G.position.count;
    const { position: P, normal: N, color: C, glow: L, slot: S } = this.attrs;
    if (!idx) {
      N.array.set(G.normal.array.subarray(0, n * 3), a * 3);
      C.array.set(G.color.array.subarray(0, n * 3), a * 3);
      if (G.glow) L.array.set(G.glow.array.subarray(0, n), a); else L.array.fill(0, a, a + n);
    }
    for (let i = 0; i < n; i++) {
      const v = idx ? idx.getX(i) : i, k = (a + i) * 3;
      P.array[k] = G.position.getX(v) - c.x; P.array[k + 1] = G.position.getY(v) - c.y; P.array[k + 2] = G.position.getZ(v) - c.z;
      if (idx) {
        N.array[k] = G.normal.getX(v); N.array[k + 1] = G.normal.getY(v); N.array[k + 2] = G.normal.getZ(v);
        C.array[k] = G.color.getX(v); C.array[k + 1] = G.color.getY(v); C.array[k + 2] = G.color.getZ(v);
        L.array[a + i] = G.glow ? G.glow.getX(v) : 0;
      }
    }
    S.array.fill(slot, a, a + n);
    for (const k in this.attrs) this._changed(this.attrs[k], a, n);
    this._range();
  }
  // nudge the landing spot (up to ~40°) to where the ball is still bare
  _spread(dir, rad) {
    let low = Infinity;
    for (let k = 0; k < 9; k++) {
      _w.copy(dir);
      if (k) { const t = 0.25 + 0.45 * (k / 8); _u.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); _w.addScaledVector(_u, t).normalize(); }
      let cost = k ? 0.1 + k * 0.02 : 0;
      for (const it of this.items) {
        const gap = rad + it.rad - Math.acos(Math.min(1, Math.max(-1, it.dir.dot(_w))));
        if (gap > 0) cost += gap * Math.min(1, it.rad / rad);
      }
      if (cost < low) { low = cost; _best.copy(_w); }
    }
    dir.copy(_best);
  }
  // Turn it (as little as possible) so that it reads on the ball: small things stand on it a little askew,
  // long big ones lie along it, wide flat ones lie on their base.
  _pose(it, rel) {
    const p = it.o.proto, w = Math.max(p.w, p.d), tall = p.h > w * 1.3, long = w > p.h * 2.2;
    let tilt = tall ? (rel < 0.75 ? 0.3 + 0.5 * Math.random() : 1.25 + 0.2 * Math.random()) : long && rel > 0.7 ? 0.1 : 0.15 + 0.4 * Math.random();
    _u.set(0, 1, 0).applyQuaternion(it.q0); // the thing's own "up" on the ball
    const now = Math.acos(Math.min(1, Math.max(-1, _u.dot(it.dir))));
    _w.crossVectors(_u, it.dir);
    if (_w.lengthSq() < 1e-6) _w.set(1, 0, 0).cross(it.dir);
    _q.setFromAxisAngle(_w.normalize(), now - tilt);
    it.q.copy(it.q0).premultiply(_q);
    // half its thickness along the way out, half its width across
    _q.copy(it.q).invert();
    _w.copy(it.dir).applyQuaternion(_q);
    it.e = 0.5 * it.scale * (Math.abs(_w.x) * p.w + Math.abs(_w.y) * p.h + Math.abs(_w.z) * p.d);
    it.top = 0.94 + 0.06 * Math.random();
  }
  _sink(i) { this.sinking.push(this.items.splice(i, 1)[0]); }
  /** take one off the ball at once (it fell off) */
  remove(it) {
    const i = this.items.indexOf(it);
    if (i < 0) return;
    this.items.splice(i, 1);
    this._release(it);
  }
  /** a new unit of length (metres → planet units) */
  rescale(k) {
    for (const l of [this.items, this.sinking]) for (const it of l) { it.size *= k; it.scale *= k; it.e *= k; it.from.multiplyScalar(k); }
  }

  // ---------------------------------------------------------------- core
  _paint(dir, color, rel) {
    const rad = Math.min(0.9, 0.1 + rel * 0.32), cos = Math.cos(rad), M = this.mids, A = this.paint.array;
    const x = dir.x, y = dir.y, z = dir.z;
    for (let f = 0; f < M.length; f += 3) {
      const d = M[f] * x + M[f + 1] * y + M[f + 2] * z;
      if (d < cos || Math.random() < 0.25) continue;
      const k = 0.74 + 0.3 * Math.random();
      for (let j = 0; j < 3; j++) { const b = (f + j) * 4; A[b] = color.r * k; A[b + 1] = color.g * k; A[b + 2] = color.b * k; A[b + 3] = 1; }
    }
    const D = this.dirs, B = this.bump;
    for (let c = 0; c < B.length; c++) {
      const d = D[c * 3] * x + D[c * 3 + 1] * y + D[c * 3 + 2] * z;
      if (d > cos) B[c] = B[c] * 0.6 + (Math.random() * 0.1 + 0.02) * 0.4 + 0.012;
    }
    this.coreDirty = true;
  }
  _dress() {
    this.coreDirty = false;
    const P = this.coreGeom.attributes.position, A = P.array, D = this.dirs, B = this.bump, C = this.corner;
    for (let i = 0; i < C.length; i++) {
      const c = C[i], k = 1 + Math.min(0.1, B[c]);
      A[i * 3] = D[c * 3] * k; A[i * 3 + 1] = D[c * 3 + 1] * k; A[i * 3 + 2] = D[c * 3 + 2] * k;
    }
    P.needsUpdate = true; this.paint.needsUpdate = true;
  }

  // ---------------------------------------------------------------- per frame
  // s: { r, q (the ball's rotation), up, heading, hands: NexMax is pushing }
  update(dt, s) {
    const r = s.r, core = r * CORE_K, T = this.tex.image.data;
    this.core.scale.setScalar(core);
    if (this.coreDirty) this._dress();
    // directions of the ground and of NexMax, seen from the turning ball
    _r.copy(s.q).invert();
    const down = _u.copy(s.up).negate().applyQuaternion(_r), back = _w.copy(s.heading).negate().applyQuaternion(_r);
    let lift = 0;
    this.thump = 0;
    for (let pass = 0; pass < 2; pass++) {
      const list = pass ? this.sinking : this.items;
      for (let i = list.length - 1; i >= 0; i--) {
        const it = list[i];
        it.age += dt;
        if (pass && (it.vis -= dt / SINK_T) <= 0) { list.splice(i, 1); this._release(it); continue; }
        const vis = smooth(0, 1, it.vis), rel = it.size / r, blow = shown(rel, it.floor) / rel;
        it.rad = wide(rel * blow);
        const e = it.e * blow, d = it.dir;
        const seat = Math.min(core + e * (1 - 2 * EMBED), r * OUT_K * it.top - e);
        let c = core - e * 1.04 + (seat - core + e * 1.04) * vis;
        // squeezed in where it meets the ground and where NexMax pushes
        const onGround = smooth(0.55, 0.92, d.dot(down)), onHands = s.hands ? smooth(0.5, 0.86, d.dot(back)) : 0;
        const over = c + e - r * PRESS_K, press = Math.max(onGround, onHands);
        if (over > 0) {
          lift = Math.max(lift, onGround * over);
          c -= over * press;
          if (onHands > 0.5 && !it.hold) this.thump = Math.max(this.thump, Math.min(1, over / (r * 0.3)));
          it.hold = onHands > 0.5 ? 1 : 0;
        }
        _p.copy(d).multiplyScalar(c);
        let k = it.scale * blow;
        _q.copy(it.q);
        const t = it.age / FLY_T;
        if (t < 1) { // flies in, turning to its pose, with a little pop
          const u = 1 - (1 - t) * (1 - t);
          _p.lerp(it.from, 1 - u);
          _q.copy(it.q0).slerp(it.q, u);
          k *= (1 + (blow - 1) * u) / blow * (1 + 0.22 * Math.sin(Math.PI * t));
        } else if (it.wig) { // people and animals wriggle
          const a = it.wig * Math.sin(it.age * 9 + it.ph);
          _q.multiply(_wq.setFromAxisAngle(X, a));
        }
        const b = it.slot * 8;
        T[b] = _p.x; T[b + 1] = _p.y; T[b + 2] = _p.z; T[b + 3] = k;
        T[b + 4] = _q.x; T[b + 5] = _q.y; T[b + 6] = _q.z; T[b + 7] = _q.w;
      }
    }
    this.tex.needsUpdate = true;
    this.bob += (Math.min(0.07, (lift / r) * 0.3) - this.bob) * (1 - Math.exp(-dt * 14));
  }
}
