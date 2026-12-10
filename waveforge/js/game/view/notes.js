// js/game/view/notes.js — every Entity on the track as a 音晶 (sound crystal), and how each one ends.
//
// Immediate-mode instancing: every frame the live entities and the running endings are written into a handful of
// instanced batches (one draw call per shape family). Sparks and debris are GPU particles: written once when they
// are emitted (origin, velocity, birth time) and animated entirely in the vertex shader.
//
// Draw calls (at most, all batches busy): cube, cubeAny, shard, facet, gem, ore, band, orb, pearl, mine, ring, decal,
// wall, glow, sparks, debris = 16 (only one pair of cube / shard batches is in use at a time). Empty batches are hidden.
//
// 刃晶 legibility (settings.noteShape): 'cube' (default) — a solid bevelled cube of edge 2 × CUBE.half (= its
// collider) in the hand's colour, rolled about Z so the ONE white wedge + entry bar on its front face points where the
// weapon must travel (diagonals: turned 45°); dir ANY: an upright cube with a big white dot. 'flat' — a gem whose big
// flat table faces the player with the same mark on a dark field (dir ANY: an octagonal face with a dot). Slash notes
// only get a thin rim glow so nothing washes the mark out.
import * as THREE from 'three';
import { RADIUS, CUBE, HAZARD_COLOR, DIR_VECTORS, dirAngle, cubeAngle } from '../../core/constants.js';
import { cubeGeometry, CUBE_BEVEL, faceGeometry, FACE_TABLE_Z, gemGeometry, oreGeometry, sphereGeometry, spikeGeometry, ringGeometry, chunkGeometry, quadGeometry } from './notes-geom.js';
import { hitStrength, debrisScale } from '../feedback.js';
import { crystalMaterial, ringMaterial, glowMaterial, sparkMaterial, debrisMaterial, decalMaterial, wallMaterial } from './notes-shaders.js';

const EYE = new THREE.Vector3(0, 1.6, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const GOLD = new THREE.Color(1.0, 0.78, 0.42);
const GREY = new THREE.Color(0.32, 0.31, 0.33);

// temporaries (no per-frame allocation)
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _c2 = new THREE.Color();
const _plane = new THREE.Vector4();
const _t = new THREE.Vector3();
const _ds = [1, 1, 1];          // debrisScale(): [count ×, speed ×, spread ×] of the hit being drawn
const _NOPLANE = new THREE.Vector4(0, 0, 0, 0);

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A per-frame instanced batch: InstancedMesh + its extra per-instance attributes. */
class Batch {
  constructor(geometry, material, cap, attrs, renderOrder) {
    for (const [name, size] of Object.entries(attrs)) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, a);
    }
    this.mesh = new THREE.InstancedMesh(geometry, material, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.cap = cap;
    this.n = 0;
    this.attrs = Object.keys(attrs).map((k) => geometry.attributes[k]);
    this.a = Object.fromEntries(Object.keys(attrs).map((k) => [k, geometry.attributes[k].array]));
  }
  reset() { this.n = 0; }
  /** Reserve the next instance and write its matrix. Returns the index or −1 when full. */
  push(pos, quat, scale) {
    if (this.n >= this.cap) return -1;
    const i = this.n++;
    _m.compose(pos, quat, scale).toArray(this.mesh.instanceMatrix.array, i * 16);
    return i;
  }
  set4(name, i, x, y, z, w) { const a = this.a[name], k = i * 4; a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = w; }
  set2(name, i, x, y) { const a = this.a[name], k = i * 2; a[k] = x; a[k + 1] = y; }
  finish() {
    const n = this.n;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (!n) return;
    const im = this.mesh.instanceMatrix;
    im.clearUpdateRanges(); im.addUpdateRange(0, n * 16); im.needsUpdate = true;
    for (const at of this.attrs) { at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; }
  }
}

/** GPU particle ring buffer (sparks or debris) on an InstancedBufferGeometry. */
class Particles {
  constructor(geometry, material, cap, attrs, renderOrder) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = geometry.index;
    for (const k of Object.keys(geometry.attributes)) g.setAttribute(k, geometry.attributes[k]);
    this.attrs = {};
    for (const [name, size] of Object.entries(attrs)) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      this.attrs[name] = a;
    }
    g.instanceCount = 0;
    this.src = geometry;
    this.geometry = g;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
    this.cap = cap;
    this.cursor = 0;
    this.wrapped = false;
    this.lo = Infinity; this.hi = -1;
    this.deadAt = 0;
  }
  /** Next slot (overwrites the oldest when full). */
  slot(now, life) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.cap;
    if (this.cursor === 0) this.wrapped = true;
    if (i < this.lo) this.lo = i;
    if (i > this.hi) this.hi = i;
    if (now + life > this.deadAt) this.deadAt = now + life;
    return i;
  }
  w(name, i, x, y, z, w) { const a = this.attrs[name].array, s = this.attrs[name].itemSize, k = i * s; a[k] = x; a[k + 1] = y; if (s > 2) { a[k + 2] = z; a[k + 3] = w; } }
  finish(now) {
    if (this.hi >= 0) {
      for (const a of Object.values(this.attrs)) {
        a.clearUpdateRanges(); a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize); a.needsUpdate = true;
      }
      this.lo = Infinity; this.hi = -1;
    }
    if (now > this.deadAt) { this.cursor = 0; this.wrapped = false; }
    const n = now > this.deadAt ? 0 : this.wrapped ? this.cap : this.cursor;
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
  }
  kill() {
    for (const a of Object.values(this.attrs)) { a.array.fill(0); a.clearUpdateRanges(); a.needsUpdate = true; }
    this.cursor = 0; this.wrapped = false; this.deadAt = 0; this.lo = Infinity; this.hi = -1;
    this.geometry.instanceCount = 0; this.mesh.visible = false;
  }
  dispose() { this.geometry.dispose(); this.src.dispose(); this.mesh.material.dispose(); }
}

/**
 * The notes view. See docs/DESIGN.md §5.4.
 */
export class NoteViews {
  /** @param {{palette: {left:number, right:number, accent:number}, quality?: 'high'|'low', noteShape?: 'cube'|'flat'}} opts */
  constructor(opts = {}) {
    this.quality = opts.quality === 'low' ? 'low' : 'high';
    this.setNoteShape(opts.noteShape);
    this.group = new THREE.Group();
    this.group.name = 'notes';
    this._time = 0;
    this._uTime = { value: 0 };
    this._colors = [new THREE.Color(), new THREE.Color()];
    this._accent = new THREE.Color();
    this._hazard = new THREE.Color(HAZARD_COLOR);
    this.setPalette(opts.palette || { left: 0xffa033, right: 0x33ccff, accent: 0xfff1c9 });
    this._recs = new Map();
    this._fx = [];
    this._beadList = [];
    this._off = [];
    this._session = null;
    const low = this.quality === 'low';
    this._pmul = low ? 0.5 : 1;

    const U = this._uTime;
    const CR = { aColor: 4, aParams: 4, aPlane: 4 };
    this.b = {
      cube: new Batch(cubeGeometry(), crystalMaterial(U, { coreW: 0.45, face: 3, bevel: CUBE_BEVEL }), 96, CR, 10),
      cubeAny: new Batch(cubeGeometry(), crystalMaterial(U, { coreW: 0.45, face: 4, bevel: CUBE_BEVEL }), 48, CR, 10),
      shard: new Batch(faceGeometry(true), crystalMaterial(U, { coreW: 0.001, face: 1, tableZ: FACE_TABLE_Z }), 96, CR, 10),
      facet: new Batch(faceGeometry(false), crystalMaterial(U, { coreW: 0.001, face: 2, tableZ: FACE_TABLE_Z }), 48, CR, 10),
      gem: new Batch(gemGeometry(), crystalMaterial(U, { coreW: 0.38 }), 96, CR, 10),
      ore: new Batch(oreGeometry(), crystalMaterial(U, { coreW: 0.32, crack: 1 }), 64, CR, 10),
      band: new Batch(ringGeometry(0.085, 4, 22, true), crystalMaterial(U, { coreW: 0.01, grad: [0, 0, 0, 0] }), 64, CR, 10),
      orb: new Batch(sphereGeometry(2), crystalMaterial(U, { coreW: 0.32, gloss: 1 }), 64, CR, 10),
      pearl: new Batch(sphereGeometry(1), crystalMaterial(U, { coreW: 0.6, gloss: 1 }), 176, CR, 10),
      mine: new Batch(spikeGeometry(), crystalMaterial(U, { coreW: 0.3, dark: 1, glitch: 1 }), 16, CR, 10),
      ring: new Batch(ringGeometry(0.03, 3, 40, false), ringMaterial(U), 128, { aColor: 4, aRing: 2 }, 11),
      decal: new Batch(quadGeometry(), decalMaterial(U), 64, { aColor: 4, aDecal: 4 }, 12),
      wall: new Batch(new THREE.BoxGeometry(1, 1, 1), wallMaterial(U, this._hazard), 4, { aWall: 4 }, 9),
    };
    for (const k of Object.keys(this.b)) this.group.add(this.b[k].mesh);

    // glow batch (written every frame)
    const gcap = 640;
    const gg = new THREE.InstancedBufferGeometry();
    const quad = quadGeometry();
    gg.index = quad.index;
    gg.setAttribute('position', quad.attributes.position);
    this._glowQuad = quad;
    this._g = { cap: gcap, n: 0, geo: gg };
    for (const [k, s] of [['aPos', 4], ['aCol', 4], ['aAxis', 3]]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(gcap * s), s);
      a.setUsage(THREE.DynamicDrawUsage);
      gg.setAttribute(k, a);
      this._g[k] = a;
    }
    gg.instanceCount = 0;
    this._glowMesh = new THREE.Mesh(gg, glowMaterial());
    this._glowMesh.frustumCulled = false;
    this._glowMesh.renderOrder = 20;
    this.group.add(this._glowMesh);

    this.sparks = new Particles(quadGeometry(), sparkMaterial(U), low ? 1024 : 2048, { aA: 4, aB: 4, aC: 4, aD: 2 }, 21);
    this.debris = new Particles(chunkGeometry(), debrisMaterial(U), low ? 192 : 384, { aA: 4, aB: 4, aC: 4, aD: 4, aE: 4 }, 19);
    this.group.add(this.debris.mesh, this.sparks.mesh);

    this._handlers = {
      spawn: (e) => this._add(e),
      despawn: (e) => this._recs.delete(e.id),
      hit: (h) => this._onHit(h),
      bad: (b) => this._onBad(b),
      miss: (m) => { const r = this._recs.get(m.entity.id); if (r) r.missT = this._time; },
      collect: (c) => this._onCollect(c),
    };
    this._sortBeads = (a, b) => (a.e.chain - b.e.chain) || (a.e.t - b.e.t);
  }

  /** Subscribe to a GameSession (or any Emitter with the same events). Entities already alive are adopted. */
  bind(session) {
    this.unbind();
    this._session = session;
    for (const [type, fn] of Object.entries(this._handlers)) this._off.push(session.on(type, fn));
    if (session.entities) for (const e of session.entities) if (e.state === 'active' || e.state === 'missed') this._add(e);
  }

  /** Undo bind(). Live views stay until clear(). */
  unbind() {
    for (const off of this._off) off();
    this._off.length = 0;
    this._session = null;
  }

  /** settings.noteShape: 'cube' (default) or 'flat' — how slash notes look from the next frame on. */
  setNoteShape(shape) { this.noteShape = shape === 'flat' ? 'flat' : 'cube'; }

  /** Batch family of a slash note in the current shape. */
  _slashFam(dir) { return this.noteShape === 'cube' ? (dir < 8 ? 'cube' : 'cubeAny') : (dir < 8 ? 'shard' : 'facet'); }

  /** Note colours: left (warm) / right (cool) / accent, hex numbers. */
  setPalette(p) {
    this._colors[0].setHex(p.left);
    this._colors[1].setHex(p.right);
    this._accent.setHex(p.accent != null ? p.accent : 0xffffff);
  }

  /** Drop every view and effect at once. */
  clear() {
    this._recs.clear();
    this._fx.length = 0;
    for (const b of Object.values(this.b)) { b.reset(); b.finish(); }
    this._g.n = 0; this._g.geo.instanceCount = 0;
    this.sparks.kill(); this.debris.kill();
  }

  /** Free everything. The view is unusable afterwards. */
  dispose() {
    this.unbind();
    this.clear();
    for (const b of Object.values(this.b)) { b.mesh.geometry.dispose(); b.mesh.material.dispose(); b.mesh.dispose(); }
    this._g.geo.dispose(); this._glowQuad.dispose(); this._glowMesh.material.dispose();
    this.sparks.dispose(); this.debris.dispose();
    this.group.clear();
  }

  _add(e) {
    if (this._recs.has(e.id)) return;
    this._recs.set(e.id, { e, born: this._time, missT: -1, seed: (e.id * 0.6180339) % 1 });
  }

  /**
   * Advance the animation and write every live view into the batches.
   * @param {number} dt seconds since the last frame
   * @param {number} songTime current song time (unused except for completeness; entities carry their own timing)
   */
  update(dt, songTime) { // eslint-disable-line no-unused-vars
    this._time += Math.min(Math.max(dt, 0), 0.1);
    const now = this._time;
    this._uTime.value = now;
    for (const b of Object.values(this.b)) b.reset();
    this._g.n = 0;
    this._beadList.length = 0;
    for (const r of this._recs.values()) this._draw(r, now);
    this._ribbons();
    const fx = this._fx;
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      const u = (now - f.t0) / f.dur;
      if (u >= 1) { fx[i] = fx[fx.length - 1]; fx.pop(); continue; }
      if (u >= 0) this._drawFx(f, u, now);
    }
    for (const b of Object.values(this.b)) b.finish();
    const g = this._g;
    g.geo.instanceCount = g.n;
    this._glowMesh.visible = g.n > 0;
    if (g.n) for (const k of ['aPos', 'aCol', 'aAxis']) { const a = g[k]; a.clearUpdateRanges(); a.addUpdateRange(0, g.n * a.itemSize); a.needsUpdate = true; }
    this.sparks.finish(now);
    this.debris.finish(now);
  }

  // ------------------------------------------------------------------------------------------------ drawing
  _glow(x, y, z, size, r, g, b, shape, ax = 0, ay = 0, az = 0) {
    const G = this._g;
    if (G.n >= G.cap) return;
    const i = G.n++;
    const p = G.aPos.array, c = G.aCol.array, a = G.aAxis.array;
    p[i * 4] = x; p[i * 4 + 1] = y; p[i * 4 + 2] = z; p[i * 4 + 3] = size;
    c[i * 4] = r; c[i * 4 + 1] = g; c[i * 4 + 2] = b; c[i * 4 + 3] = shape;
    a[i * 3] = ax; a[i * 3 + 1] = ay; a[i * 3 + 2] = az;
  }

  _crystal(batch, pos, quat, scale, col, bright, flash, dissolve, seed, plane, cutBand = 0) {
    _s.setScalar(scale);
    const i = batch.push(pos, quat, _s);
    if (i < 0) return;
    batch.set4('aColor', i, col.r, col.g, col.b, bright);
    batch.set4('aParams', i, flash, dissolve, seed, cutBand);
    const p = plane || _NOPLANE;
    batch.set4('aPlane', i, p.x, p.y, p.z, p.w);
  }

  _ring(pos, quat, scale, col, intensity, speed, phase) {
    _s.setScalar(scale);
    const i = this.b.ring.push(pos, quat, _s);
    if (i < 0) return;
    this.b.ring.set4('aColor', i, col.r, col.g, col.b, intensity);
    this.b.ring.set2('aRing', i, speed, phase);
  }

  /** Orientation of a note (shared by the live view and its ending). */
  _orient(e, seed, now, out) {
    const kind = e.type === 'note' ? e.kind : e.type;
    if (kind === 'slash') {
      // the face stays square to the player (XY plane); the cube is rolled exactly like its collider (ANY upright),
      // the flat ANY face turns slowly in its plane (it has no direction)
      if (this.noteShape === 'cube') return out.setFromAxisAngle(Z_AXIS, cubeAngle(e.dir));
      return out.setFromAxisAngle(Z_AXIS, e.dir < 8 ? -dirAngle(e.dir) : now * 0.5 + seed * 6.28);
    }
    if (kind === 'smash' || kind === 'mine') {
      _v3.set(0.35, 1, 0.2).normalize();
      return out.setFromAxisAngle(_v3, now * (kind === 'mine' ? 1.3 : 0.6) + seed * 6.28);
    }
    if (kind === 'shot') return out.setFromAxisAngle(Z_AXIS, now * 1.1 + seed * 6.28);
    return out.identity();
  }

  _draw(r, now) {
    const e = r.e;
    if (r.dead || e.state === 'hit' || e.state === 'bad' || e.state === 'collected' || e.state === 'gone') return;
    const type = e.type;
    const kind = type === 'note' ? e.kind : type;
    const app = smooth(0, 0.15, now - r.born);
    const st = 0.88 + 0.24 * clamp01(e.strength == null ? 0.5 : e.strength);
    const R = e.radius || RADIUS[kind] || 0.2;
    const pos = e.pos;
    const hazard = type === 'mine' || type === 'wall';
    _c.copy(hazard ? this._hazard : this._colors[e.hand ? 1 : 0]);
    let dis = 0, bright = st, flash = (1 - app) * 0.8;
    const missU = r.missT >= 0 || e.state === 'missed' ? (r.missT < 0 ? (r.missT = now, 0) : clamp01((now - r.missT) / 0.5)) : -1;
    if (missU >= 0) {
      _c.lerp(this._hazard, 0.5 + 0.4 * missU).multiplyScalar(1 - 0.55 * missU);
      dis = missU * 0.85; bright *= 1 - 0.3 * missU;
    }
    const fade = app * (missU >= 0 ? 1 - missU : 1);
    const sc = R * st * (0.3 + 0.7 * app);
    const dist = pos.distanceTo(EYE);
    const q = this._orient(e, r.seed, now, _q);
    // soft halo: keeps far notes readable (grows a little with distance instead of aliasing away)
    const halo = (R * 1.7 + dist * 0.011) * st;
    const hi = (0.13 + Math.min(dist * 0.014, 0.3)) * fade * bright;

    if (type === 'wall') {
      const b = e.box;
      if (!b) return;
      _v.addVectors(b.min, b.max).multiplyScalar(0.5);
      _s.subVectors(b.max, b.min);
      const i = this.b.wall.push(_v, _q.identity(), _s);
      if (i >= 0) this.b.wall.set4('aWall', i, app, r.seed, 0, 0);
      return;
    }
    if (type === 'bead') {
      this._crystal(this.b.pearl, pos, q, sc * 0.95, _c, bright * 1.15, flash, dis, r.seed, null);
      this._glow(pos.x, pos.y, pos.z, halo * 0.9, _c.r * hi * 1.3, _c.g * hi * 1.3, _c.b * hi * 1.3, 0);
      if (missU < 0) this._beadList.push(r);
      return;
    }
    if (type === 'mine') {
      this._crystal(this.b.mine, pos, q, sc * 1.05, _c, bright, flash * 0.3, dis, r.seed, null);
      // glitching crimson aura: jittered, flickering
      const j = Math.sin(now * 61 + r.seed * 40) * Math.sin(now * 23.7 + r.seed * 9);
      const jx = j > 0.6 ? (j - 0.6) * 0.15 : 0;
      const k = (0.5 + 0.3 * Math.sin(now * 37 + r.seed * 7)) * fade;
      this._glow(pos.x + jx, pos.y, pos.z, R * 3.2, this._hazard.r * k, this._hazard.g * k * 0.5, this._hazard.b * k * 0.6, 0);
      this._glow(pos.x - jx * 0.7, pos.y + jx * 0.3, pos.z, R * 2.1, this._hazard.r * k * 0.9, this._hazard.g * k * 0.4, this._hazard.b * k * 0.5, 1);
      return;
    }
    switch (kind) {
      case 'slash': {
        // the face carries the direction; only a thin coloured rim glow (the face itself hides the halo's centre)
        // the cube is exactly its collider (no strength scaling); the flat face is scaled like the other crystals
        const cube = this.noteShape === 'cube';
        this._crystal(this.b[this._slashFam(e.dir)], pos, q, cube ? CUBE.half * (0.3 + 0.7 * app) : sc * 0.95, _c, bright, flash, dis, r.seed, null);
        const rk = hi * 0.55;
        this._glow(pos.x, pos.y, pos.z, sc * (1.5 + Math.min(dist * 0.02, 0.35)), _c.r * rk, _c.g * rk, _c.b * rk, 0);
        break;
      }
      case 'smash': {
        this._crystal(this.b.ore, pos, q, sc * 1.0, _c, bright, flash, dis, r.seed, null);
        _q2.setFromAxisAngle(X_AXIS, 1.2).premultiply(_q.setFromAxisAngle(Y_AXIS, now * 1.7 + r.seed * 6));
        _q2.premultiply(_q.setFromAxisAngle(Z_AXIS, 0.35));
        _c2.copy(_c).lerp(WHITE, 0.15);
        this._crystal(this.b.band, pos, _q2, sc * 1.42, _c2, bright * 1.1, flash, dis, r.seed + 0.5, null);
        this._glow(pos.x, pos.y, pos.z, halo * 1.1, _c.r * hi, _c.g * hi, _c.b * hi, 0);
        break;
      }
      case 'punch': {
        this._crystal(this.b.orb, pos, q, sc * 0.86, _c, bright * 1.05, flash, dis, r.seed, null);
        this._ring(pos, _q.identity(), sc * 1.28, _c, 1.1 * fade * bright, 1.6, r.seed * 6);
        _v.set(pos.x, pos.y, pos.z + sc * 0.9);
        _s.setScalar(sc * 0.86 * 2);
        const i = this.b.decal.push(_v, _q, _s);
        if (i >= 0) {
          this.b.decal.set4('aColor', i, _c.r, _c.g, _c.b, fade * bright);
          if (e.dir >= 8) this.b.decal.set4('aDecal', i, 1, 1, 0, 0);
          else {
            // a straight arrow pointing where the fist must travel (→ / ← hooks, ↑ uppercut)
            const dv = DIR_VECTORS[e.dir];
            this.b.decal.set4('aDecal', i, 2, 1, 1, Math.atan2(dv[1], dv[0]));
          }
        }
        this._glow(pos.x, pos.y, pos.z, halo * 0.85, _c.r * hi * 0.6, _c.g * hi * 0.6, _c.b * hi * 0.6, 0);
        break;
      }
      case 'guard': {
        _c2.copy(_c).lerp(WHITE, 0.15);
        this._crystal(this.b.pearl, pos, q, sc * 0.62, _c2, bright * 1.15, flash, dis, r.seed, null);
        const L = 1.5 * st * app, k = fade * bright;
        // tail trailing towards −Z: wide soft sheath + narrow hot core (head end = +axis)
        this._glow(pos.x, pos.y, pos.z - L * 0.5, sc * 0.95, _c.r * 0.7 * k, _c.g * 0.7 * k, _c.b * 0.7 * k, 2, 0, 0, L * 0.5);
        this._glow(pos.x, pos.y, pos.z - L * 0.32, sc * 0.32, (_c.r + 0.6) * k, (_c.g + 0.6) * k, (_c.b + 0.6) * k, 2, 0, 0, L * 0.32);
        this._glow(pos.x, pos.y, pos.z, halo * 0.9, (_c.r * 0.7 + 0.3) * hi * 1.4, (_c.g * 0.7 + 0.3) * hi * 1.4, (_c.b * 0.7 + 0.3) * hi * 1.4, 0);
        break;
      }
      case 'shot': {
        const tth = e.timeToHit;
        const ringR = 1 + Math.max(tth, 0) * 1.35;
        const S = Math.max(ringR + 0.2, 1.2);
        _s.setScalar(R * st * S * 2);
        const i = this.b.decal.push(pos, _q2.identity(), _s);
        if (i >= 0) {
          this.b.decal.set4('aColor', i, _c.r, _c.g, _c.b, fade * bright);
          this.b.decal.set4('aDecal', i, 0, S, tth, now * 0.9 + r.seed * 6);
        }
        this._crystal(this.b.gem, pos, q, R * 0.3 * st * (0.3 + 0.7 * app), _c, bright * 1.2, flash, dis, r.seed, null);
        const urg = 1 - smooth(0, 0.15, tth);
        const gk = hi * (1 + urg * 2.5);
        this._glow(pos.x, pos.y, pos.z, R * 1.5 * st, _c.r * gk * 0.6, _c.g * gk * 0.6, _c.b * gk * 0.6, 0);
        break;
      }
      default: {
        this._crystal(this.b.gem, pos, q, sc, _c, bright, flash, dis, r.seed, null);
      }
    }
  }

  /** Faint ribbons between consecutive live beads of the same chain. */
  _ribbons() {
    const L = this._beadList;
    if (L.length < 2) return;
    L.sort(this._sortBeads);
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1], b = L[i];
      if (a.e.chain !== b.e.chain) continue;
      const pa = a.e.pos, pb = b.e.pos;
      _v.subVectors(pb, pa);
      const len = _v.length();
      if (len > 4 || len < 1e-3) continue;
      const k = 0.22 * smooth(0, 0.25, this._time - b.born);
      const c = this._colors[a.e.hand ? 1 : 0];
      this._glow((pa.x + pb.x) / 2, (pa.y + pb.y) / 2, (pa.z + pb.z) / 2, 0.028, c.r * k, c.g * k, c.b * k, 3, _v.x * 0.5, _v.y * 0.5, _v.z * 0.5);
    }
  }

  // ------------------------------------------------------------------------------------------------ endings
  _n(n) { return Math.max(1, Math.round(n * this._pmul)); }

  _spark(o, vx, vy, vz, life, c, size, grav = -3, drag = 2.5) {
    const P = this.sparks, i = P.slot(this._time, life);
    P.w('aA', i, o.x, o.y, o.z, this._time);
    P.w('aB', i, vx, vy, vz, life);
    P.w('aC', i, c.r, c.g, c.b, size);
    P.w('aD', i, grav, drag);
  }

  _chunk(o, vx, vy, vz, life, c, size, hot, flat = 0, grav = -7) {
    const P = this.debris, i = P.slot(this._time, life);
    P.w('aA', i, o.x, o.y, o.z, this._time);
    P.w('aB', i, vx, vy, vz, life);
    P.w('aC', i, c.r, c.g, c.b, size);
    P.w('aD', i, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, (Math.random() - 0.5) * 22);
    P.w('aE', i, grav, hot, flat, 0);
  }

  /** Random unit vector into _v3. */
  _rndDir() { const z = Math.random() * 2 - 1, a = Math.random() * 6.2832, s = Math.sqrt(1 - z * z); return _v3.set(Math.cos(a) * s, Math.sin(a) * s, z); }

  _flash(pos, size0, size1, col, intensity, dur, shape = 0, delay = 0) {
    this._fx.push({ type: 'glow', t0: this._time + delay, dur, x: pos.x, y: pos.y, z: pos.z, size0, size1, r: col.r * intensity, g: col.g * intensity, b: col.b * intensity, shape });
  }

  _onHit(h) {
    const e = h.entity;
    const r = this._recs.get(e.id);
    if (r) r.dead = true;
    const kind = e.kind;
    const perfect = h.judgement === 'perfect';
    const col = this._colors[h.hand != null ? h.hand : e.hand ? 1 : 0];
    const pos = e.pos, R = e.radius || RADIUS[kind] || 0.2;
    const st = 0.88 + 0.24 * clamp01(e.strength == null ? 0.5 : e.strength);
    const vel = h.velocity || _v2.set(0, 0, 0);
    const speed = vel.length();
    // the swing decides the ending: a hard, clean hit throws more, faster debris, tighter along the cut / swing
    const str = hitStrength(kind, h.quality, h.power);
    debrisScale(str, _ds);
    const cnt = _ds[0], spd = _ds[1], spr = _ds[2];
    const more = (perfect ? 1.6 : 1) * cnt;
    const seed = r ? r.seed : 0.3;
    _c2.copy(col).lerp(WHITE, 0.45);
    const fl = 0.8 + 0.4 * str;
    if (perfect) { this._flash(h.point || pos, R * 1.0, R * 2.6 * fl, GOLD, 1.5 * fl, 0.15); this._flash(h.point || pos, R * 0.4, R * 1.3, WHITE, 1.4, 0.08); }
    else this._flash(h.point || pos, R * 0.8, R * 2.0 * fl, col, 0.8 * fl, 0.13);

    if (kind === 'slash') {
      const fam = this._slashFam(e.dir);
      const scale = this.noteShape === 'cube' ? CUBE.half : R * st * 0.95;
      const qn = this._orient(e, seed, this._time, new THREE.Quaternion());  // ending records keep their own copy
      const n = (h.normal && h.normal.lengthSq() > 0.5) ? h.normal : _v.set(-vel.y, vel.x, 0).normalize();
      if (n.lengthSq() < 0.5) n.set(1, 0, 0);
      const point = h.point || pos;
      // plane in object space: n_obj = q⁻¹ n, d = n_obj · (point − pos) / scale
      _q2.copy(qn).invert();
      const no = n.clone().applyQuaternion(_q2);
      const d = no.dot(_v2.subVectors(point, pos).applyQuaternion(_q2)) / scale;
      const vb = vel.clone().multiplyScalar(speed > 0.01 ? Math.min(1, 5 / speed) * 0.35 : 0);
      for (const sgn of [1, -1]) {
        const plane = new THREE.Vector4(no.x * sgn, no.y * sgn, no.z * sgn, d * sgn);
        const sepv = n.clone().multiplyScalar(sgn * 1.6 * spd).add(vb);
        const axis = new THREE.Vector3().crossVectors(n, Z_AXIS).multiplyScalar(sgn);
        if (axis.lengthSq() < 1e-4) axis.set(0, sgn, 0);
        axis.normalize();
        this._fx.push({ type: 'half', t0: this._time, dur: 0.45, fam, pos: pos.clone(), q: qn, scale, plane, vel: sepv, axis, spin: 7 + Math.random() * 5, col: col.clone(), seed });
      }
      // sparks along the cut direction (the blade's motion), fanning in the cut plane (across the motion)
      _t.copy(n);
      _v.copy(vel).normalize();
      if (_v.lengthSq() < 0.5) _v.set(0, -1, 0);
      _t.cross(_v);
      const ns = this._n(26 * more);
      for (let i = 0; i < ns; i++) {
        const sp = (2.5 + Math.random() * 6) * spd;
        const fan = (Math.random() - 0.5) * 2.2 * spr;
        const rd = this._rndDir();
        const j = 0.8 * spr;
        this._spark(point, _v.x * sp + _t.x * fan + rd.x * j, _v.y * sp + _t.y * fan + rd.y * j, _v.z * sp + _t.z * fan + rd.z * j + 0.6, 0.25 + Math.random() * 0.3, i % 3 ? col : _c2, 0.012 + Math.random() * 0.01);
      }
      // a thin white-hot line along the cut, briefly
      this._fx.push({ type: 'streak', t0: this._time, dur: 0.16, x: point.x, y: point.y, z: point.z, ax: _v.x * R * 1.6, ay: _v.y * R * 1.6, az: _v.z * R * 1.6, w: 0.025, r: 1.4, g: 1.3, b: 1.15 });
    } else if (kind === 'smash') {
      const nc = Math.round((8 + Math.random() * 6) * (this._pmul < 1 ? 0.75 : 1) * cnt);
      _c.copy(col).multiplyScalar(0.55);
      for (let i = 0; i < nc; i++) {
        const rd = this._rndDir();
        const o = _v.copy(pos).addScaledVector(rd, R * 0.5);
        const k = (0.45 + Math.random() * 0.25) * spd;      // thrown along the hammer's velocity …
        const sc = 2.6 * spr;                                 // … with less scatter when the smash is clean
        this._chunk(o, vel.x * k + rd.x * sc, vel.y * k + rd.y * sc + 0.8, vel.z * k + rd.z * 1.2 * spr + 0.5, 0.42 + Math.random() * 0.15, i % 4 ? _c : col, R * (0.22 + Math.random() * 0.2), 1.0);
      }
      this._flash(pos, R * 1.2, 0.75 * fl, col, 1.1 * fl, 0.24, 1);
      this._flash(pos, R * 0.8, 0.45 * fl, WHITE, 0.5, 0.16, 1, 0.03);
      const ns = this._n(28 * more);
      for (let i = 0; i < ns; i++) { const rd = this._rndDir(); this._spark(pos, rd.x * 5 * spd + vel.x * 0.3 * spd, rd.y * 5 * spd + vel.y * 0.3 * spd, rd.z * 3 + 1, 0.3 + Math.random() * 0.25, i % 2 ? col : _c2, 0.014, -5); }
    } else if (kind === 'punch') {
      this._fx.push({ type: 'cone', t0: this._time, dur: 0.3, x: pos.x, y: pos.y, z: pos.z, r: col.r, g: col.g, b: col.b, R });
      const ns = this._n(30 * more);
      for (let i = 0; i < ns; i++) {
        const rd = this._rndDir();
        const sp = (3 + Math.random() * 5) * spd;
        this._spark(pos, rd.x * 1.8 * spr + vel.x * 0.2 * spd, rd.y * 1.8 * spr + vel.y * 0.2 * spd, -sp, 0.3 + Math.random() * 0.25, i % 3 ? col : _c2, 0.016, -6, 1.8);
      }
      this._flash(pos, R, R * 2.2, col, 0.9, 0.18, 1);
    } else if (kind === 'guard') {
      const ns = this._n(30 * more);
      for (let i = 0; i < ns; i++) {
        const a = (i / ns) * 6.2832 + Math.random() * 0.2;
        const sp = (3 + Math.random() * 2.5) * spd;
        this._spark(h.point || pos, Math.cos(a) * sp, Math.sin(a) * sp, 0.8 + Math.random(), 0.28 + Math.random() * 0.15, i % 2 ? col : _c2, 0.015, -2, 3.5);
      }
      this._flash(h.point || pos, R, R * 2.8, col, 1.0, 0.2, 1);
    } else if (kind === 'shot') {
      const nc = this._n(12 * cnt);
      for (let i = 0; i < nc; i++) {
        const a = (i / nc) * 6.2832 + Math.random() * 0.4;
        const sp = (1.6 + Math.random() * 2.2) * spd;
        const o = _v.set(pos.x + Math.cos(a) * R * 0.6, pos.y + Math.sin(a) * R * 0.6, pos.z);
        this._chunk(o, Math.cos(a) * sp, Math.sin(a) * sp, 0.6 + Math.random(), 0.45 + Math.random() * 0.12, i % 3 ? col : _c2, R * (0.16 + Math.random() * 0.12), 1.4, 1, -3);
      }
      this._flash(pos, R * 0.9, R * 2.4, col, 1.2, 0.3, 1);
      this._flash(pos, R * 1.2, R * 2.2, perfect ? GOLD : col, 0.9, 0.16, 0);
      const ns = this._n(22 * more);
      for (let i = 0; i < ns; i++) { const rd = this._rndDir(); this._spark(pos, rd.x * 4, rd.y * 4, Math.abs(rd.z) * 2, 0.3 + Math.random() * 0.3, i % 2 ? col : _c2, 0.03, -2); }
    }
  }

  _onCollect(c) {
    const e = c.entity;
    const r = this._recs.get(e.id);
    if (r) r.dead = true;
    const col = this._colors[c.hand != null ? c.hand : e.hand ? 1 : 0];
    const p = c.point || e.pos;
    this._flash(p, 0.04, 0.2, col, 1.4, 0.14);
    _c2.copy(col).lerp(WHITE, 0.5);
    const ns = this._n(8);
    for (let i = 0; i < ns; i++) { const rd = this._rndDir(); this._spark(p, rd.x * 2.2, rd.y * 2.2, rd.z * 2.2, 0.2 + Math.random() * 0.12, _c2, 0.009, -1); }
  }

  _onBad(b) {
    const e = b.entity;
    const r = this._recs.get(e.id);
    if (r) r.dead = true;
    const pos = e.pos;
    const R = e.radius || RADIUS[e.kind || e.type] || 0.2;
    if (b.reason === 'mine' || e.type === 'mine') {
      // dark implosion: crimson sparks rushing inwards, a shrinking ring, glitching dark chunks
      const ns = this._n(28);
      for (let i = 0; i < ns; i++) {
        const rd = this._rndDir();
        const o = _v.copy(pos).addScaledVector(rd, 0.55);
        this._spark(o, -rd.x * 7, -rd.y * 7, -rd.z * 7, 0.16 + Math.random() * 0.06, this._hazard, 0.014, 0, 6);
      }
      this._flash(pos, 0.7, 0.05, this._hazard, 1.6, 0.22, 1);
      this._fx.push({ type: 'glitch', t0: this._time + 0.12, dur: 0.42, x: pos.x, y: pos.y, z: pos.z, R });
      _c.setRGB(0.05, 0.01, 0.03);
      const nc = this._n(8);
      for (let i = 0; i < nc; i++) { const rd = this._rndDir(); this._chunk(_v.copy(pos), rd.x * 1.6, rd.y * 1.6, rd.z * 1.6, 0.45, _c, R * 0.3, 0.0, 0, -1); }
      return;
    }
    // dull grey crumble: the crystal greys out, sags and falls apart; grey grit, no flash
    if (r && e.type === 'note') {
      const q = this._orient(e, r.seed, this._time, new THREE.Quaternion());
      this._fx.push({ type: 'ghost', t0: this._time, dur: 0.4, fam: e.kind === 'slash' ? this._slashFam(e.dir) : null, e: { type: e.type, kind: e.kind, dir: e.dir, hand: e.hand, strength: e.strength, radius: e.radius, pos: pos.clone(), timeToHit: 0, state: 'active' }, p0: pos.clone(), q, seed: r.seed, vel: (b.velocity || _v.set(0, 0, 0)).clone().multiplyScalar(0.15) });
    }
    const nc = this._n(9);
    for (let i = 0; i < nc; i++) {
      const rd = this._rndDir();
      this._chunk(_v.copy(pos).addScaledVector(rd, R * 0.4), rd.x * 0.9, rd.y * 0.5 - 0.3, rd.z * 0.9, 0.5 + Math.random() * 0.1, GREY, R * (0.16 + Math.random() * 0.12), 0, 0, -6);
    }
    _c.copy(GREY).multiplyScalar(0.8);
    const ns = this._n(10);
    for (let i = 0; i < ns; i++) { const rd = this._rndDir(); this._spark(pos, rd.x * 1.2, rd.y * 1.2 - 0.5, rd.z * 1.2, 0.4, _c, 0.01, -4); }
  }

  _drawFx(f, u, now) {
    switch (f.type) {
      case 'glow': {
        const k = (1 - u) * (1 - u);
        this._glow(f.x, f.y, f.z, f.size0 + (f.size1 - f.size0) * Math.sqrt(u), f.r * k, f.g * k, f.b * k, f.shape);
        break;
      }
      case 'streak': {
        const k = (1 - u);
        const s = 0.6 + 0.8 * u;
        this._glow(f.x, f.y, f.z, f.w * (1 - u * 0.5), f.r * k, f.g * k, f.b * k, 3, f.ax * s, f.ay * s, f.az * s);
        break;
      }
      case 'half': {
        const t = u * f.dur;
        _v.copy(f.pos).addScaledVector(f.vel, t * (1 - 0.35 * u));
        _q.setFromAxisAngle(f.axis, f.spin * t * (1 - 0.3 * u)).multiply(f.q);
        const sc = f.scale * (1 - 0.35 * u);
        const fl = Math.pow(1 - u, 6) * 0.25;
        this._crystal(this.b[f.fam], _v, _q, sc, f.col, 1.15, fl, smooth(0.3, 1.0, u) * 0.98, f.seed, f.plane, 1 - u * 0.7);
        break;
      }
      case 'cone': {
        // a forward (−Z) cone of light: one long streak + a wide short one
        const k = (1 - u) * (1 - u) * 1.4;
        const L = 0.3 + 1.6 * Math.sqrt(u);
        this._glow(f.x, f.y, f.z - L * 0.5, f.R * (0.7 + 1.6 * u), f.r * k, f.g * k, f.b * k, 3, 0, 0, -L * 0.5);
        this._glow(f.x, f.y, f.z - L * 0.25, f.R * 0.3, (f.r + 0.8) * k, (f.g + 0.8) * k, (f.b + 0.8) * k, 3, 0, 0, -L * 0.25);
        break;
      }
      case 'glitch': {
        const H = this._hazard;
        const fl = Math.sin(now * 90) > 0 ? 1 : 0.35;
        const k = (1 - u) * fl;
        const jx = (Math.random() - 0.5) * 0.12, jy = (Math.random() - 0.5) * 0.06;
        this._glow(f.x + jx, f.y + jy, f.z, f.R * (2 + u * 1.5), H.r * k * 1.2, H.g * k * 0.4, H.b * k * 0.5, 1);
        this._glow(f.x - jx, f.y, f.z, f.R * 1.2, H.r * k * 0.8, 0, H.b * k * 0.3, 0);
        break;
      }
      case 'ghost': {
        const e = f.e;
        const t = u * f.dur;
        e.pos.copy(f.p0).addScaledVector(f.vel, t);
        e.pos.y -= 0.6 * t * t;
        const fam = f.fam || (e.kind === 'smash' ? 'ore' : e.kind === 'punch' ? 'orb' : e.kind === 'shot' ? 'gem' : 'pearl');
        const R = e.radius || RADIUS[e.kind] || 0.2;
        const mul = fam === 'cube' || fam === 'cubeAny' ? CUBE.half / R : fam === 'shard' || fam === 'facet' ? 0.95 : fam === 'gem' ? (e.kind === 'shot' ? 0.4 : 0.92) : fam === 'orb' ? 0.86 : fam === 'pearl' ? 0.62 : 1;
        _c.copy(GREY);
        _q.setFromAxisAngle(X_AXIS, u * 0.6).multiply(f.q);
        this._crystal(this.b[fam], e.pos, _q, R * mul * (1 - 0.15 * u), _c, 0.9, 0, 0.15 + u * 0.85, f.seed, null, -1);
        break;
      }
      default: break;
    }
  }
}
