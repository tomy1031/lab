// js/courses/khmer/stage.js — what the Cambodian parts are made with and drawn by.
//  Form   the kit's Shape plus: tint (parts that take the colour of the single copy), pictures from the letter atlas, limbs, lofted
//         bodies, and turning parts (wheels, legs, heads) that move in the vertex shader.
//  Stage  one per course: ALL parts, near and far versions, still or driving, are one THREE.BatchedMesh, so the whole of Cambodia's
//         roadside life costs one draw call (and one per shadow map), plus one for the soft shadows on the ground.
import * as THREE from 'three';
import { solidMaterial } from '../../track/kit/core.js';
import { Shape } from '../../track/kit/shape.js';
import { open as openKit } from '../../track/kit/index.js';
import { makeRng, mod } from '../../engine/util.js';
import { Atlas, PAINT, resolve } from './letters.js';

const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
const v3 = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));

/** closed body along z out of rings { z, y, w, h, x?, n? } (centre height y, half width w, half height h, n: 2 round … 5 boxy) */
export function loftGeometry(rings, seg = 12, round = 0.5) {
  const p = [], idx = [], R = rings.map((r) => (Array.isArray(r) ? { z: r[0], y: r[1], w: r[2], h: r[3], n: r[4], x: r[5] } : r)), cap = (r, dz) => ({ ...r, z: r.z + dz, w: r.w * 0.55, h: r.h * 0.55 });
  const A = round ? [cap(R[0], Math.sign(R[0].z - R[1].z) * Math.min(R[0].w, R[0].h) * round), ...R, cap(R[R.length - 1], Math.sign(R[R.length - 1].z - R[R.length - 2].z) * Math.min(R[R.length - 1].w, R[R.length - 1].h) * round)] : R;
  for (const r of A) for (let j = 0; j < seg; j++) { const a = ((j + 0.5) / seg) * Math.PI * 2, e = 2 / (r.n ?? 2), s = Math.sin(a), c = Math.cos(a); p.push((r.x || 0) + Math.sign(s) * Math.abs(s) ** e * r.w, r.y + Math.sign(c) * Math.abs(c) ** e * r.h, r.z); }
  const up = A[A.length - 1].z > A[0].z;
  for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg; if (up) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  for (const [k, f] of [[0, up], [A.length - 1, !up]]) { const o = p.length / 3, r = A[k]; p.push(r.x || 0, r.y, r.z + (round ? Math.sign(r.z - A[k ? k - 1 : 1].z) * Math.min(r.w, r.h) * 0.25 : 0)); for (let j = 0; j < seg; j++) { const a = k * seg + j, b = k * seg + ((j + 1) % seg); if (f) idx.push(o, a, b); else idx.push(o, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export class Form extends Shape {
  constructor(stage = null) { super(); this.t = []; this.x = []; this.a = []; this.stage = stage; this.turn = null; }
  add(geo, o = {}) {
    const from = this.count; super.add(geo, o); const U = geo.attributes.uv, r = o.tex, w = this.stage?.atlas.white, T = this.turn, tint = typeof o.tint === 'function' ? o.tint : null, P = geo.attributes.position;
    for (let i = from, k = 0; i < this.count; i++, k++) {
      this.t.push(tint ? tint(P.getX(k), P.getY(k), P.getZ(k)) : o.tint || 0);
      if (r) { const [u, v] = o.texAt ? o.texAt(P.getX(k), P.getY(k), P.getZ(k)) : [U.getX(k), U.getY(k)]; this.x.push(r.x + 0.5 + u * (r.w - 1), r.y + 0.5 + (1 - v) * (r.h - 1)); } else this.x.push(w ? w.x + 12 : 0, w ? w.y + 12 : 0);
      if (T) this.a.push(...T); else this.a.push(0, 0, 0, 0);
    }
    return this;
  }
  /** a rounded box from many thin boxes is dear: slats, spokes and rails take plain ones */
  slab(w, h, d, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), o); }
  loft(rings, o = {}) { return this.add(loftGeometry(rings, o.seg ?? 12, o.round ?? 0.5), o); }
  /** arm, leg, branch, handle: a tube with round ends */
  limb(points, r, o = {}) { const P = points.map(v3), R = Array.isArray(r) ? r : P.map(() => r), seg = o.seg ?? 7; this.tube(P, R, { seg, ...o }); const e = { seg, rows: 3, ...o, at: undefined }; for (const i of [0, P.length - 1]) if (!(o.open && o.open.includes(i ? 1 : 0))) { const at = P[i].toArray(); this.ball(R[i], { ...e, at }); } return this; }
  /** thin bar from a to b */
  bar(a, b, r = 0.012, o = {}) { return this.tube([a, b], r, { seg: 5, ...o }); }
  /** square turning: a pillar, plinth or stepped spire out of [[half width, y], …] with flat sides. deep: depth / width */
  square(profile, o = {}) {
    const p = [], idx = [], d = o.deep ?? 1; for (let i = 0; i + 1 < profile.length; i++) { const [a, y] = profile[i], [e, Y] = profile[i + 1]; if (a === e && y === Y) continue; for (const [cx, cz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const q = p.length / 3, P = (r, yy, s) => p.push((cx ? cx : cz * s) * r, yy, (cx ? -cx * s : cz) * r * d); P(a, y, -1); P(a, y, 1); P(e, Y, 1); P(e, Y, -1); if (a > 1e-5) idx.push(q, q + 1, q + 2); if (e > 1e-5) idx.push(q, q + 2, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return this.add(g, o);
  }
  /** a flat triangle mesh out of points and faces, seen from both sides when `both` */
  mesh(p, idx, o = {}) { const g = new THREE.BufferGeometry(), n = p.length, P = p.flat(), I = [...idx]; if (o.both) { P.push(...P.slice()); for (let i = 0; i < idx.length; i += 3) I.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (o.uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(o.both ? [...o.uvs.flat(), ...o.uvs.flat()] : o.uvs.flat(), 2)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, o.uvs ? { uv: 'keep', ...o } : o); }
  /** a flame: the small upright leaf that edges everything Khmer. stands on the origin, h high, bent over by `bend` in x */
  flame(w, h, t = 0.05, bend = 0, o = {}) { return this.mesh([[-w / 2, 0, 0], [0, 0, t], [w / 2, 0, 0], [0, 0, -t], [bend * 0.35 - w * 0.36, h * 0.45, 0], [bend * 0.35, h * 0.5, t * 0.7], [bend * 0.35 + w * 0.36, h * 0.45, 0], [bend * 0.35, h * 0.5, -t * 0.7], [bend, h, 0]], [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 8, 5, 6, 8, 6, 7, 8, 7, 4, 8], o); }
  /** a row of hanging or standing scallops from a to b (same height): h < 0 hangs */
  fringe(a, b, h, w, o = {}) { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / w)), p = [], idx = [], at = (t, y) => [a[0] + (b[0] - a[0]) * t, a[1] + y, a[2] + (b[2] - a[2]) * t]; for (let i = 0; i < n; i++) { const q = p.length; p.push(at(i / n, 0), at((i + 1) / n, 0), at((i + 0.94) / n, h * 0.55), at((i + 0.5) / n, h), at((i + 0.06) / n, h * 0.55)); idx.push(q, q + 4, q + 1, q + 4, q + 2, q + 1, q + 4, q + 3, q + 2); } return this.mesh(p, idx, { both: true, ...o }); }
  ring(R, r, o = {}) { return this.add(new THREE.TorusGeometry(R, r, o.seg ?? 5, o.rows ?? 20), o); }
  /** a flat picture: a painted board (style of letters.js), or draw(c, w, h). w, h in metres; ppm: pixels a metre */
  picture(w, h, o = {}) {
    const { style, draw, ppm = 128, ...q } = o, S = this.stage; let r = null;
    if (S) { const d = draw || ((c, a, b) => PAINT[style](c, a, b, q.r)); if (style) q.r = resolve(q); r = S.atlas.region(o.key || JSON.stringify([style, q.km, q.en, q.color, q.arrow, q.ground, q.rows, q.dir, q.n, q.pic, q.out, q.seed, q.font, q.ink, w, h, ppm]), w * ppm, h * ppm, d); }
    return this.add(new THREE.PlaneGeometry(w, h, o.nx ?? 1, o.ny ?? 1), { gloss: 0.35, ...pick(o), tex: r, c: '#ffffff' });
  }
  /** a painted piece of the atlas for `tex`: cloth patterns and the like. w, h in pixels */
  paint(key, w, h, draw) { return this.stage?.atlas.region(key, w, h, draw) || null; }
  /** parts built in fn turn about a pivot: { at: [x, y, z], amp (rad) | spin, rate (rad/s), phase 0..3 quarters, axis: 'x' | 'z' | 'y' } */
  turning({ at = [0, 0, 0], amp = 0.4, spin = false, rate = 4, phase = 0, axis = 'x' }, fn) {
    _v.set(...at).applyMatrix4(this.top()); const old = this.turn, off = { x: [_v.y, _v.z], z: [_v.x, _v.y], y: [_v.x, _v.z] }[axis]; // code: axis · 100 + phase · 10 + amplitude; spin: amplitude 9
    this.turn = [off[0], off[1], rate, { x: 0, z: 1, y: 2 }[axis] * 100 + (phase % 4) * 10 + (spin ? 9 : Math.min(8, amp))]; fn(this); this.turn = old; return this;
  }
  put(o, pos, rot, scale) { const from = this.count; super.put(o, pos, rot, scale); for (let i = 0; i < o.count; i++) { this.t.push(o.t?.[i] || 0); this.x.push(o.x?.[i * 2] ?? 0, o.x?.[i * 2 + 1] ?? 0); if (this.turn) this.a.push(...this.turn); else this.a.push(...(o.a ? o.a.slice(i * 4, i * 4 + 4) : [0, 0, 0, 0])); } void from; return this; }
  /** the same thing repeated: pts [[x, y, z, ry?, s?], …] */
  copies(o, pts) { for (const [x, y, z, ry = 0, s = 1] of pts) this.put(o, [x, y, z], [0, ry, 0], s); return this; }
  /** darker where parts sit close to each other below something: a cheap ambient shade, k per vertex from fn(x, y, z) 0..1 */
  dim(fn) { for (let i = 0; i < this.count; i++) { const k = fn(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2], this.n[i * 3 + 1]); for (let q = 0; q < 3; q++) this.c[i * 3 + q] *= k; } return this; }

  /** the same seen from far: vertices of one little cube (side in metres), one colour and one direction become one. Thin things vanish */
  coarse(cell) {
    const o = new Form(this.stage), M = new Map(), to = new Int32Array(this.count), sum = [], seen = new Set(), sg = (v) => (v > 0.38 ? 2 : v < -0.38 ? 0 : 1);
    const place = new Map(); for (let i = 0; i < this.count; i++) { // one place a cube, whatever the colour: no cracks
      const q = i * 3, ck = `${Math.round(this.p[q] / cell)},${Math.round(this.p[q + 1] / cell)},${Math.round(this.p[q + 2] / cell)},${this.a[i * 4 + 3]}`; let c = place.get(ck); if (!c) place.set(ck, c = [0, 0, 0, 0]); c[0] += this.p[q]; c[1] += this.p[q + 1]; c[2] += this.p[q + 2]; c[3]++; sum.push(c);
      const k = `${ck}|${sg(this.n[q])}${sg(this.n[q + 1])}${sg(this.n[q + 2])}|${(this.c[q] * 6) | 0}${(this.c[q + 1] * 6) | 0}${(this.c[q + 2] * 6) | 0}|${this.x[i * 2] >> 5},${this.x[i * 2 + 1] >> 5}`; let j = M.get(k);
      if (j === undefined) { j = o.count; M.set(k, j); for (let e = 0; e < 3; e++) { o.p.push(0); o.n.push(this.n[q + e]); o.c.push(this.c[q + e]); } o.u.push(this.u[i * 2], this.u[i * 2 + 1]); o.x.push(this.x[i * 2], this.x[i * 2 + 1]); o.t.push(this.t[i]); for (let e = 0; e < 4; e++) { o.s.push(this.s[i * 4 + e]); o.k.push(this.k[i * 4 + e]); o.a.push(this.a[i * 4 + e]); } }
      to[i] = j;
    }
    for (let i = 0; i < this.count; i++) { const c = sum[i], j = to[i] * 3; for (let e = 0; e < 3; e++) o.p[j + e] = c[e] / c[3]; }
    for (let i = 0; i < this.i.length; i += 3) { const [a, b, c] = [this.i[i], this.i[i + 1], this.i[i + 2]], [A, B, C] = [sum[a], sum[b], sum[c]]; if (A === B || B === C || A === C) continue; const t = [to[a], to[b], to[c]], k = [...t].sort((m, n) => m - n).join(); if (seen.has(k)) continue; seen.add(k); o.i.push(...t); }
    return o;
  }

  packed() { // small vertices: 44 bytes
    const n = this.count, g = new THREE.BufferGeometry(), N = new Int8Array(n * 4), C = new Uint16Array(n * 4), K = new Uint8Array(n * 4), X = new Uint16Array(n * 2), A = new Int16Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let q = 0; q < 3; q++) { N[i * 4 + q] = Math.round(this.n[i * 3 + q] * 127); C[i * 4 + q] = Math.min(65535, Math.max(0, Math.round(this.c[i * 3 + q] * 65535))); } C[i * 4 + 3] = (this.t[i] || 0) * 65535;
      for (let q = 0; q < 4; q++) K[i * 4 + q] = this.k[i * 4 + q]; X[i * 2] = this.x[i * 2]; X[i * 2 + 1] = this.x[i * 2 + 1];
      A[i * 4] = (this.a[i * 4] / 16) * 32767; A[i * 4 + 1] = (this.a[i * 4 + 1] / 16) * 32767; A[i * 4 + 2] = (this.a[i * 4 + 2] / 64) * 32767; A[i * 4 + 3] = this.a[i * 4 + 3] * 100;
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aSurf', new THREE.Uint8BufferAttribute(this.s, 4, true)); g.setAttribute('aKit', new THREE.BufferAttribute(K, 4, true)); g.setAttribute('aTex', new THREE.BufferAttribute(X, 2)); g.setAttribute('aTurn', new THREE.BufferAttribute(A, 4));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
const pick = ({ at, rot, scale, surf, gloss, metal, glow, tint, sway, flutter }) => Object.fromEntries(Object.entries({ at, rot, scale, surf, gloss, metal, glow, tint, sway, flutter }).filter(([, v]) => v !== undefined));

const TURN = /* glsl */`
attribute vec4 aTurn; attribute vec2 aTex; varying vec2 vTex; uniform sampler2D kAtlas; uniform vec2 kAtlasSize; 
void kTurnBy(out float ang, out float axis) {
  float code = aTurn.w * 0.01, amp = mod(code, 10.0); axis = floor(code * 0.01 + 0.0001); ang = 0.0; if (amp < 0.001) return;
  float ph = floor(mod(code * 0.1, 10.0) + 0.0001) * 1.5707963, t = kTime * aTurn.z * 0.001953185;
  #ifdef USE_BATCHING
    float own = fract(getIndirectIndex(gl_DrawID) * 0.618034) * 6.2831853;
  #else
    float own = 0.0;
  #endif
  ang = amp > 8.5 ? t : amp * sin(t + ph + own);
}
vec3 kRot(vec3 p, float a, float axis) { float c = cos(a), s = sin(a); return axis < 0.5 ? vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z) : axis < 1.5 ? vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z) : vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }`;
const once = (s, a, b) => { if (!s.includes(a)) console.warn('khmer: shader chunk missing ' + a.slice(0, 40)); return s.replace(a, b); };
/** the kit's solid material, able to do all of the above. Also right for a plain Mesh made from Form.packed() */
function stageMaterial(K, atlas, glow) {
  const m = solidMaterial({ mats: new Map(), q0: K.q0, U: K.U }, { sway: true, glow }), base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r); sh.uniforms.kAtlas = { value: atlas.tex }; sh.uniforms.kAtlasSize = { value: atlas.size }; let v = sh.vertexShader;
    if (v.includes('attribute vec2 uv; varying')) v = v.replace('attribute vec2 uv; varying', 'varying'); // three declares it itself
    v = once(v, '#include <clipping_planes_pars_vertex>', '#include <clipping_planes_pars_vertex>\n' + TURN);
    v = once(v, '#include <color_vertex>', `vColor = vec4(color.rgb, 1.0); vTex = aTex * kAtlasSize;
      #ifdef USE_BATCHING_COLOR
        vColor.rgb *= mix(vec3(1.0), getBatchingColor(getIndirectIndex(gl_DrawID)).rgb, color.a);
      #endif`);
    v = once(v, '#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat kAng, kAxis; kTurnBy(kAng, kAxis); if (kAng != 0.0) objectNormal = kRot(objectNormal, kAng, kAxis);');
    v = once(v, '#include <begin_vertex>', `#include <begin_vertex>
      if (kAng != 0.0) { vec2 o = aTurn.xy * 0.00048829; vec3 piv = kAxis < 0.5 ? vec3(0.0, o) : kAxis < 1.5 ? vec3(o, 0.0) : vec3(o.x, 0.0, o.y); transformed = kRot(transformed - piv, kAng, kAxis) + piv; }`);
    v = once(v, 'vec3 kAt = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; mat3 kIm = mat3(1.0);', `#ifdef USE_BATCHING
        vec3 kAt = (modelMatrix * vec4(batchingMatrix[3].xyz, 1.0)).xyz; mat3 kIm = mat3(batchingMatrix);
      #else
        vec3 kAt = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; mat3 kIm = mat3(1.0);
      #endif`);
    sh.vertexShader = v;
    sh.fragmentShader = once(once(sh.fragmentShader, '#include <common>', '#include <common>\nvarying vec2 vTex; uniform sampler2D kAtlas;'), '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= texture2D(kAtlas, vTex).rgb;');
  };
  m.customProgramCacheKey = () => 'khmer-stage' + K.q0.fine; return m;
}

// ---- parts ---------------------------------------------------------------------------------------------------
/** name → { build(b, variant, lod 0 | 1, stage), variants, to: [near, far] metres, tints, blob: [w, d] | null, cell }. A third, much coarser version for the
 *  back half of the distance is made by itself (cell: the size of what it may lose, metres; 0 = none). Filled by the other files */
export const PARTS = new Map();
export const part = (name, def) => { const D = { variants: 1, to: [38, 170], blob: null, cell: 0.06, ...def }; if (D.to.length === 2 && D.cell) D.to = [D.to[0], D.to[0] + (D.to[1] - D.to[0]) * 0.3, D.to[1]]; PARTS.set(name, D); };

const stages = new WeakMap();
export const stage = (ctx) => { if (!stages.has(ctx)) stages.set(ctx, new Stage(ctx)); return stages.get(ctx); };

class Stage {
  constructor(ctx) {
    this.ctx = ctx; const K = this.K = openKit(ctx); this.rng = makeRng((ctx.course.seed || 1) * 7 + 3); this.level = K.q0.name;
    this.atlas = new Atlas({ scale: this.level === 'low' ? 0.5 : 1 }); this.mat = stageMaterial(K, this.atlas, 1); this.geos = new Map(); this.items = []; this.movers = []; this.blobs = []; this.mesh = null; this.blob = null; this.at = new THREE.Vector3(1e9, 0, 0); this.dirty = true; this.n = 0;
    K.every(Object.assign((dt, t, cam) => this.update(dt, t, cam), { quality: () => { this.dirty = true; } }));
  }
  grow(verts, idx, inst) { // room for more, a good deal at a time
    let B = this.mesh;
    if (!B) { B = this.mesh = new THREE.BatchedMesh(256, 60000, 120000, this.mat); this.V = 60000; this.I = 120000; this.N = 256; this.v = this.i = 0; B.name = 'khmer'; B.sortObjects = false; B.frustumCulled = false; B.castShadow = B.receiveShadow = true; this.mat.addEventListener('dispose', () => B.dispose()); this.K.add(B); }
    if (this.v + verts > this.V || this.i + idx > this.I) { this.V = Math.ceil(Math.max(this.V * 1.6, this.v + verts)); this.I = Math.ceil(Math.max(this.I * 1.6, this.i + idx)); B.setGeometrySize(this.V, this.I); }
    if (this.n + inst > this.N) { this.N = Math.ceil(Math.max(this.N * 1.6, this.n + inst)); B.setInstanceCount(this.N); } return B;
  }
  geometry(name, variant, lod) { // build once, on first use
    const key = `${name}|${variant}|${lod}`; if (this.geos.has(key)) return this.geos.get(key);
    const D = PARTS.get(name), coarse = lod === 2 && D.cell, own = coarse ? this.last : null; // the far one comes straight after the middle one: use it again
    if (coarse) return this.form(key, (own?.key === `${name}|${variant}` ? own.b : this.fresh(D, variant)).coarse(D.cell));
    const b = new Form(this); D.build(b, variant, lod, this); if (lod === 1) this.last = { key: `${name}|${variant}`, b }; return this.form(key, b);
  }
  fresh(D, variant) { const b = new Form(this); D.build(b, variant, 1, this); return b; }
  form(key, b) {
    if (this.geos.has(key)) return this.geos.get(key); const g = b.packed(), nv = g.attributes.position.count, ni = g.index.count, B = this.grow(nv, ni, 0), id = B.addGeometry(g); this.v += nv; this.i += ni; const e = { id, tris: ni / 3, r: g.boundingSphere.radius + g.boundingSphere.center.length() }; g.dispose(); this.geos.set(key, e); return e;
  }
  item(lods, to, p, { blob = null } = {}) { // lods: geometry entries, nearest first
    const B = this.grow(0, 0, 1), i = B.addInstance(lods[0].id); this.n++;
    const y = p.y ?? this.K.height(p.x, p.z), it = { i, lods, to, x: p.x, y, z: p.z, ry: p.ry || 0, rx: p.rx || 0, rz: p.rz || 0, s: p.s ?? 1, was: 0, blob: -1 };
    this.place(it); B.setColorAt(i, _c.set(p.c ?? '#ffffff')); if (blob) { it.blob = this.blobs.length; this.blobs.push({ it, w: blob[0], d: blob[1], o: blob[2] || 0 }); } this.items.push(it); this.dirty = true; return it;
  }
  place(it) { const s = it.s; _s.set(...(Array.isArray(s) ? s : [s, s, s])); this.mesh.setMatrixAt(it.i, _m.compose(_v.set(it.x, it.y, it.z), _q.setFromEuler(_e.set(it.rx, it.ry, it.rz, 'YXZ')), _s)); }

  /** set out copies of a part. spots: [{ x, z, y?, ry?, s?, variant?, c? }] (or one); o: { variant, tints, far (metres), blob } → items */
  put(name, spots, o = {}) {
    const D = PARTS.get(name); if (!D) { console.warn('khmer: no part called ' + name); return []; }
    return [].concat(spots).filter(Boolean).map((p, k) => {
      const v = mod(p.variant ?? o.variant ?? (D.variants > 1 ? k : 0), D.variants), lods = D.to.map((_, l) => this.geometry(name, v, l)), to = o.far ? D.to.map((d, l) => (l === D.to.length - 1 ? o.far : d)) : D.to, tints = o.tints || D.tints;
      return this.item(lods, to, { ...p, c: p.c ?? o.c ?? (tints ? tints[Math.floor(this.rng.next() * tints.length)] : undefined) }, { blob: o.blob === null ? null : D.blob });
    });
  }
  /** copies that travel. path: [[x, z], …]; closed (default) or back and forth is one loop with round ends; speed m/s; n copies evenly spread */
  drive(name, path, { n = 1, speed = 4, offset = 0, closed = true, gap = null, ...o } = {}) {
    const R = route(path, closed, (x, z) => this.K.height(x, z)); const D = PARTS.get(name);
    for (let k = 0; k < n; k++) for (const it of this.put(name, { x: path[0][0], z: path[0][1], variant: o.variant ?? k, c: o.c }, { ...o, tints: o.tints || D?.tints })) this.movers.push({ it, R, speed, s: offset + (gap ? k * gap : (k * R.len) / n), lift: o.lift || 0 });
    this.step(0); return this;
  }
  step(t, cam) {
    for (const m of this.movers) {
      const { R, it } = m, s = mod(m.s + t * m.speed, R.len), f = s / R.step, i = Math.floor(f), k = f - i, a = i % R.n, b = (i + 1) % R.n, P = R.p;
      it.x = P[a * 3] + (P[b * 3] - P[a * 3]) * k; it.y = P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * k + m.lift; it.z = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * k; let d = R.h[b] - R.h[a]; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; it.ry = R.h[a] + d * k; it.rx = -Math.atan2(P[b * 3 + 1] - P[a * 3 + 1], R.step);
      if (!cam || (it.x - cam.x) ** 2 + (it.z - cam.z) ** 2 < 4e4) { this.place(it); if (it.blob >= 0 && this.blob) this.shadow(it.blob); }
    }
    if (this.blob && this.movers.length) this.blob.instanceMatrix.needsUpdate = true;
  }
  shadow(k) { // the soft dark patch lies on the ground as it slopes
    const { it, w, d, o } = this.blobs[k], H = (x, z) => this.K.height(x, z), s = Array.isArray(it.s) ? it.s[0] : it.s, x = it.x + Math.sin(it.ry) * o * s, z = it.z + Math.cos(it.ry) * o * s, e = 0.7, y = it.y;
    const n = _v.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(_q.setFromAxisAngle(UP, it.ry)); this.blob.setMatrixAt(k, _m.compose(new THREE.Vector3(x, y + 0.025, z), q, _s.set(w * s, 1, d * s)));
  }
  finish() { // first frame: everything is there; the ground shadows get their one mesh
    const B = this.mesh; B.setGeometrySize(this.v, this.i); this.V = this.v; this.I = this.i;
    if (this.blobs.length && !this.blob) {
      const soft = this.level === 'low' || this.level === 'vr' ? 0.5 : 0.34, g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), im = c.createImageData(64, 64); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const x = Math.abs(i - 31.5) / 32, y = Math.abs(j - 31.5) / 32, r = Math.pow(x ** 3 + y ** 3, 1 / 3), a = Math.min(1, Math.max(0, (1 - r) / 0.62)); im.data[(j * 64 + i) * 4 + 3] = 255 * a * a * (3 - 2 * a); } c.putImageData(im, 0, 0);
      const m = new THREE.MeshBasicMaterial({ color: '#1a1008', map: new THREE.CanvasTexture(cv), transparent: true, opacity: soft, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const M = this.blob = new THREE.InstancedMesh(g, m, this.blobs.length); M.name = 'khmer-shade'; M.frustumCulled = false; M.renderOrder = 1; for (let k = 0; k < this.blobs.length; k++) this.shadow(k); this.K.add(M);
    }
  }
  update(dt, t, cam) {
    if (!this.mesh) return; if (this.n !== this.done) { this.done = this.n; this.finish(); this.dirty = true; }
    const p = cam.position; if (this.movers.length) this.step(t, p);
    this.tick = (this.tick || 0) + 1; if (!this.dirty && this.at.distanceToSquared(p) < 1 && !(this.movers.length && this.tick % 12 === 0)) return; this.at.copy(p); this.dirty = false;
    const k = this.K.q.dist, B = this.mesh;
    for (const it of this.items) {
      const d = Math.hypot(it.x - p.x, it.y - p.y, it.z - p.z) / k; let j = 0; while (j < it.to.length && d > it.to[j] * (it.was === j ? 1.05 : 1)) j++;
      if (j === it.was) continue; if (j >= it.to.length) B.setVisibleAt(it.i, false); else { if (it.was >= it.to.length) B.setVisibleAt(it.i, true); B.setGeometryIdAt(it.i, it.lods[j].id); } it.was = j;
    }
  }
  /** what is there: for tests and notes */
  stats() { return { parts: this.geos.size, items: this.items.length, movers: this.movers.length, vertices: this.v, atlas: [this.atlas.W, this.atlas.H, this.atlas.map.size], tris: Object.fromEntries([...this.geos].map(([k, e]) => [k, e.tris])) }; }
}
const UP = new THREE.Vector3(0, 1, 0);

/** a line of points → evenly stepped track with heights and headings. open: there and back, 1.6 m apart, with round ends */
function route(path, closed, H) {
  let P = path.map(([x, z]) => new THREE.Vector3(x, 0, z));
  if (!closed) { const o = (i, s) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.z - a.z) || 1; return new THREE.Vector3(P[i].x + ((b.z - a.z) / d) * s, 0, P[i].z - ((b.x - a.x) / d) * s); }; const l = P.map((_, i) => o(i, -0.9)), r = P.map((_, i) => o(i, 0.9)).reverse(); P = [...l, ...r]; }
  const c = new THREE.CatmullRomCurve3(P, true, 'centripetal'), len = c.getLength(), n = Math.max(8, Math.round(len / 1.5)), p = new Float32Array(n * 3), h = new Float32Array(n), q = c.getSpacedPoints(n);
  for (let i = 0; i < n; i++) { p.set([q[i].x, H(q[i].x, q[i].z), q[i].z], i * 3); const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; h[i] = Math.atan2(b.x - a.x, b.z - a.z); }
  return { p, h, n, len, step: len / n };
}
