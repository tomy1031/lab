// race/items/road.js — what stands on the road for everybody: the item boxes (glass capsules tied like a present, a star
// turning inside) and the star shards (rows and arcs of small stars), and the rings that show where something will land.
import * as THREE from 'three';
import { clamp, mod, smoothstep } from '../../engine/util.js';

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);

// how far a thing may be from every pair of human eyes and still be worth drawing (m)
const SEEN = 170;
export function eyes(race) { return race.humans.length && !race.attract ? race.humans : null; }
const seen = (who, p, lim = SEEN) => { if (!who) return true; for (const k of who) { const x = k.pos.x - p.x, z = k.pos.z - p.z; if (x * x + z * z < lim * lim) return true; } return false; };

// ---- item boxes
export const BOX_BACK = 2.5; // seconds until a box has grown back
export class Boxes {
  constructor(sys) {
    this.sys = sys; this.rows = []; this.list = [];
    const { race, track: tr } = sys, N = tr.N;
    for (const f of race.course.itemRows || [0.25, 0.6]) {
      const prog = mod(f * N, N), hw = tr.HW[Math.floor(prog)], row = { prog, boxes: [] };
      const n = clamp(Math.round(hw * 1.5 / 2.9) + 1, 4, 6);
      for (let i = 0; i < n; i++) {
        const d = (i / (n - 1) * 2 - 1) * hw * 0.72;
        const b = { d, prog, active: true, respawn: 0, pos: tr.pointAt(prog, d, new THREE.Vector3()), size: 1, vel: 0, turn: i * 0.9, twist: 0 };
        b.gy = b.pos.y; b.pos.y += 1.32;
        row.boxes.push(b); this.list.push(b);
      }
      this.rows.push(row);
    }
    this.rows.sort((a, b) => a.prog - b.prog);
  }

  step(dt) {
    const { race, track: { N } } = this.sys;
    for (const b of this.list) if (!b.active && (b.respawn -= dt) <= 0) { b.active = true; b.size = 0; b.vel = 0; b.twist = 5; }
    for (const k of race.karts) {
      for (const row of this.rows) {
        let ds = Math.abs(row.prog - k.prog); if (ds > N / 2) ds = N - ds;
        if (ds > 2) continue;
        for (const b of row.boxes) {
          if (!b.active) continue;
          const dx = b.pos.x - k.pos.x, dz = b.pos.z - k.pos.z;
          if (dx * dx + dz * dz < 4 && Math.abs(b.pos.y - k.pos.y) < 3) { b.active = false; b.respawn = BOX_BACK; this.sys.opened(k, b); }
        }
      }
    }
  }

  draw(look, dt) {
    const who = eyes(this.sys.race), t = look.t;
    this.list.forEach((b, i) => {
      // grows back like a balloon: a spring that overshoots a little
      if (b.active) { b.vel += ((1 - b.size) * 150 - b.vel * 13) * dt; b.size = Math.max(0, b.size + b.vel * dt); } else b.size = 0;
      b.twist *= Math.exp(-3 * dt); b.turn += (0.85 + b.twist) * dt;
      if (b.size < 0.01 || !seen(who, b.pos)) return;
      _v.copy(b.pos); _v.y += Math.sin(t * 2 + i * 0.8) * 0.12;
      const s = b.size * 0.80;
      _q.setFromAxisAngle(UP, b.turn).multiply(_q2.setFromAxisAngle(X, 0.13));
      look.at('box_shell', _v, _q, s); look.at('box_ribbon', _v, _q, s);
      // the star inside swings its face to and fro and beats softly
      _q.setFromAxisAngle(UP, this.face(b) + Math.sin(t * 1.7 + i) * 0.75);
      look.at('box_star', _v, _q, s * (1.02 + 0.06 * Math.sin(t * 4.4 + i)));
      look.shade(b.pos.x, b.gy, b.pos.z, UP, 0.95 * s);
    });
  }
  // the stars look back at whoever is coming
  face(b) { return b.back ??= this.sys.track.headingAt(b.prog) + Math.PI; }
}

// ---- star shards
export const SHARD_BACK = 7;
export class Shards {
  constructor(sys) {
    this.sys = sys; this.list = []; this.loose = [];
    const { track: tr, race } = sys, course = race.course;
    for (const g of course.shards || autoShards(tr, course)) this.group(tr, g);
    this.list.sort((a, b) => a.prog - b.prog);
    // where in the list a stretch of road begins, so a kart only looks at the shards near it
    this.CELL = 16; this.cells = Array.from({ length: Math.ceil(tr.N / this.CELL) }, () => []);
    for (const s of this.list) this.cells[Math.floor(s.prog / this.CELL)].push(s);
  }

  // one group: { at: lap fraction of its middle, d: sideways (−1…1 of half the road), n: how many, gap: metres between
  // them, curve: how far (half roads) the middle bows out, slant: from one side to the other, over: height of an arc in
  // the air (m), across: side by side instead of one behind the other }
  group(tr, { at, d = 0, n = 5, gap = 4.2, curve = 0, slant = 0, over = 0, across = false }) {
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, prog = mod(at * tr.N + (across ? 0 : u * (n - 1) / 2 * gap / tr.step), tr.N);
      const hw = tr.HW[Math.floor(prog)], dd = clamp((across ? u * (n - 1) / 2 * gap / hw : 0) + d + curve * (1 - u * u) + slant * u, -0.86, 0.86) * hw;
      const pos = tr.pointAt(prog, dd, new THREE.Vector3()), gy = pos.y; pos.y += 0.85 + over * (1 - u * u);
      this.list.push({ kind: 'shard', pos, prog, d: dd, gy, active: true, respawn: 0, size: 1, i: this.list.length });
    }
  }

  step(dt) {
    const { race, track: { N } } = this.sys;
    for (const s of this.list) if (!s.active && (s.respawn -= dt) <= 0) s.active = true;
    for (const k of race.karts) {
      if (k.finished) continue;
      const c = Math.floor(mod(k.prog, N) / this.CELL);
      for (let o = -1; o <= 1; o++) {
        for (const s of this.cells[mod(c + o, this.cells.length)]) {
          if (!s.active) continue;
          const dx = s.pos.x - k.pos.x, dz = s.pos.z - k.pos.z, dy = s.pos.y - k.pos.y;
          if (dx * dx + dz * dz < 2.7 && dy > -1.4 && dy < 2.6) { s.active = false; s.respawn = SHARD_BACK; this.sys.gotShard(k, s); }
        }
      }
    }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const s = this.loose[i];
      if ((s.age += dt) > 1.5) { this.loose.splice(i, 1); continue; }
      s.vel.y -= 26 * dt; s.pos.addScaledVector(s.vel, dt);
      if (s.pos.y < s.gy + 0.3 && s.vel.y < 0) { s.pos.y = s.gy + 0.3; s.vel.y *= -0.55; s.vel.x *= 0.7; s.vel.z *= 0.7; }
    }
  }

  // a hit shakes some of them out of the kart
  scatter(k, n) {
    for (let i = 0; i < n; i++) {
      // a fan to both sides and ahead (never straight back, into the camera)
      const a = k.heading + ((i + 0.3 + 0.4 * Math.random()) / n - 0.5) * 3.4, v = 4 + 2 * Math.random();
      this.loose.push({ pos: new THREE.Vector3(k.pos.x, k.pos.y + 1.1, k.pos.z), vel: new THREE.Vector3(k.vel.x * 0.75 + Math.sin(a) * v, 6 + Math.random() * 3, k.vel.z * 0.75 + Math.cos(a) * v), gy: k.loc.y ?? k.pos.y, age: 0 });
    }
  }

  draw(look, dt) {
    const who = eyes(this.sys.race), t = look.t;
    for (const s of this.list) {
      s.size = s.active ? Math.min(1, s.size + dt * 3.5) : 0;
      if (s.size <= 0 || !seen(who, s.pos, 130)) continue;
      // they turn one after the other, so a wave of glints runs down the row
      _v.copy(s.pos); _v.y += Math.sin(t * 2.6 - s.i * 0.55) * 0.08;
      look.at('shard', _v, _q.setFromAxisAngle(UP, t * 2.4 - s.i * 0.42), smoothstep(0, 1, s.size) * 1.05);
      look.shade(s.pos.x, s.gy, s.pos.z, UP, 0.42 * s.size);
    }
    for (const s of this.loose) look.at('shard', s.pos, _q.setFromAxisAngle(UP, s.age * 14), clamp((1.5 - s.age) * 3, 0, 1));
  }
}

// no shards given by the course: between two item rows put rows on the racing line, a sweep from one side to the other
// before a corner, and an arc in the air over every ramp; keep clear of boxes and pads
export function autoShards(tr, course) {
  const N = tr.N, out = [], busy = [];
  for (const f of course.itemRows || []) busy.push([f * N, 11]);
  for (const b of course.boosts || []) busy.push([b.at * N, 7]);
  for (const j of course.jumps || []) { busy.push([j.at * N, 18]); out.push({ at: j.at + 6.5 / N, d: 0, n: 5, gap: 3.0, over: 1.9 }); }
  busy.push([0, 14]); // the grid
  const free = (p, half) => busy.every(([q, r]) => { let ds = Math.abs(mod(p - q + N / 2, N) - N / 2); return ds > r + half; });
  const want = clamp(Math.round(N * tr.step / 95), 6, 12); // a group about every 95 m
  for (let i = 0; i < want; i++) {
    let p = null;
    for (let o = 0; o < 24 && p === null; o++) { const q = (i + 0.5) / want * N + (o % 2 ? -1 : 1) * Math.ceil(o / 2) * 4; if (free(q, 6)) p = mod(q, N); }
    if (p === null) continue;
    busy.push([p, 10]);
    const k = Math.floor(p), hw = tr.HW[k], line = clamp(tr.racing[k] / hw, -0.6, 0.6), c = tr.curv[mod(k + 6, N)];
    const kind = i % 4;
    if (Math.abs(c) > 0.012) out.push({ at: p / N, d: clamp(line - Math.sign(c) * 0.22, -0.7, 0.7), n: 6, gap: 3.6, curve: Math.sign(c) * 0.30 }); // through the apex
    else if (kind === 0) out.push({ at: p / N, d: 0, n: 5, gap: 2.9, across: true });
    else if (kind === 2) out.push({ at: p / N, d: 0, n: 7, gap: 3.6, slant: (i % 8 < 4 ? 1 : -1) * 0.45 });
    else out.push({ at: p / N, d: clamp(line + (kind === 1 ? 0.35 : -0.35), -0.65, 0.65), n: 5, gap: 4.0 });
  }
  return out;
}

// ---- a ring on the road: where a star will fall, how far a firework reaches. It follows the shape of the road
const SEG = 48, RAD = [0, 0.3, 0.6, 0.86, 1];
let ringMat = null;
function ringMaterial() {
  if (ringMat) return ringMat;
  ringMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  ringMat.userData.shared = true;
  ringMat.onBeforeCompile = (m) => {
    m.vertexShader = m.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 polar; attribute vec3 look; varying vec2 vRing; varying vec3 vLook;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRing = polar; vLook = look;');
    m.fragmentShader = m.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vRing; varying vec3 vLook; // look = progress 0…1, strength 0…1, turning angle
      float band(float x, float c, float w, float e) { return smoothstep(w + e, w, abs(x - c)); }`)
      .replace('#include <map_fragment>', `
        vec2 q = vRing; float r = length(q), a = atan(q.y, q.x), e = fwidth(r) * 1.2 + 0.004;
        float rim = band(r, 0.955, 0.030, e);
        float dash = band(r, 0.83, 0.035, e) * smoothstep(0.10, 0.18, abs(fract((a + vLook.z) * 1.2732) - 0.5));   // 8 dashes going round
        float wait = band(r, mix(0.80, 0.02, vLook.x), 0.022, e);                                                 // closes in as time runs out
        float an = mod(a - vLook.z * 0.5 + 0.6283, 1.25664) - 0.6283, st = r * (0.62 + 0.38 * cos(an * 2.5)) ;     // a soft star in the middle
        float star = 1.0 - smoothstep(0.13, 0.13 + e, r * (1.0 + 1.3 * abs(an)));
        float ink = max(max(rim, dash), max(wait * 0.9, star)), veil = (1.0 - smoothstep(0.93, 0.98, r)) * (0.12 + 0.22 * r * r);
        diffuseColor.rgb = mix(vec3(1.0, 0.10, 0.28) * 1.1, vec3(2.1, 1.15, 1.35), ink);
        diffuseColor.a = max(ink * 0.96, veil) * vLook.y * (1.0 - smoothstep(0.985, 1.0, r));`);
  };
  ringMat.customProgramCacheKey = () => 'dd-item-ring';
  return ringMat;
}
export class GroundRing {
  constructor(group) {
    const n = RAD.length * (SEG + 1), g = this.geo = new THREE.BufferGeometry(), idx = [], polar = new Float32Array(n * 2);
    for (let j = 0; j < RAD.length; j++) for (let i = 0; i <= SEG; i++) {
      const a = i / SEG * Math.PI * 2, o = j * (SEG + 1) + i; polar[o * 2] = Math.cos(a) * RAD[j]; polar[o * 2 + 1] = Math.sin(a) * RAD[j];
      if (j < RAD.length - 1 && i < SEG) idx.push(o, o + 1, o + SEG + 1, o + 1, o + SEG + 2, o + SEG + 1);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('polar', new THREE.BufferAttribute(polar, 2)); g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, ringMaterial()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false; this.mesh.name = 'item-ring'; group.add(this.mesh);
  }
  // prog, d: the middle on the road; R: metres; t: 0…1 how much of the time is gone; k: strength 0…1; turn: angle
  set(tr, prog, d, R, t, k, turn) {
    const P = this.geo.attributes.position, L = this.geo.attributes.look, pol = this.geo.attributes.polar.array;
    for (let i = 0; i < P.count; i++) {
      tr.pointAt(prog + pol[i * 2] * R / tr.step, d + pol[i * 2 + 1] * R, _v);
      P.array[i * 3] = _v.x; P.array[i * 3 + 1] = _v.y + 0.07; P.array[i * 3 + 2] = _v.z;
      L.array[i * 3] = t; L.array[i * 3 + 1] = k; L.array[i * 3 + 2] = turn;
    }
    P.needsUpdate = L.needsUpdate = true; this.mesh.visible = true;
  }
  hide() { this.mesh.visible = false; }
}
export const scaleOf = (x, y, z) => _s.set(x, y, z);
