// js/game/view/weapons-geom.js — a tiny mesh-building kit for the weapon models (three.js maths only: runs in Node too).
//
// `Kit` collects flat-shaded (or smooth) triangles with everything the forge shader needs per vertex:
//   position            metres, in the weapon's own space
//   aN    (int8 ×4)     normal
//   aCol  (uint8 ×4)    albedo (square-root encoded, the shader squares it) + gloss
//   aFx   (uint8 ×4)    emissive 0..1 · heat (0 = flat inlay, 1 = crystal: white-hot towards em = 1) ·
//                       pulse (0 = breathes slowly, 1 = beats like a core) · side (0 = colour A, 1 = colour B)
//   aEdge (uint8 ×4)    distance to the up-to-four hard edges of the face, in units of EDGE_RANGE (the shader
//                       draws a thin worn highlight there: that is what makes the low-poly metal look bevelled).
//                       Distances are linear across a triangle, so the interpolation is exact as long as they are
//                       not clamped: EDGE_RANGE is therefore much larger than the highlight itself.
// `GlowKit` collects camera-facing glow cards (round sprites and round-ended "beams" along a segment).
import * as THREE from 'three';

/** Distance (m) that maps to 1.0 in the aEdge attribute (faces up to this size get exact edge distances). */
export const EDGE_RANGE = 0.12;

const _m = new THREE.Matrix4();
const _c = new THREE.Color();
const TAU = Math.PI * 2;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
function unit(a) { const l = len(a); return l > 1e-20 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; }
function centroid(ring) {
  const c = [0, 0, 0];
  for (const p of ring) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }
  return [c[0] / ring.length, c[1] / ring.length, c[2] / ring.length];
}
/** Distance from p to the line a–b (∞ when a and b coincide). */
function lineDist(p, a, b) {
  const d = sub(b, a), l = len(d);
  return l < 1e-9 ? Infinity : len(cross(sub(p, a), d)) / l;
}

/**
 * Inset a convex 2-D polygon ([[x, y], …], any winding) by `b` metres.
 * @returns {number[][]}
 */
export function insetPoly(pts, b) {
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
  const sgn = area >= 0 ? 1 : -1;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    let d1x = p1[0] - p0[0], d1y = p1[1] - p0[1], d2x = p2[0] - p1[0], d2y = p2[1] - p1[1];
    const l1 = Math.hypot(d1x, d1y) || 1, l2 = Math.hypot(d2x, d2y) || 1;
    d1x /= l1; d1y /= l1; d2x /= l2; d2y /= l2;
    // inward normals (left of the direction for a counter-clockwise polygon)
    const n1x = -d1y * sgn, n1y = d1x * sgn, n2x = -d2y * sgn, n2y = d2x * sgn;
    const k = b / Math.max(0.2, 1 + n1x * n2x + n1y * n2y);
    out.push([p1[0] + (n1x + n2x) * k, p1[1] + (n1y + n2y) * k]);
  }
  return out;
}

/** A rectangle (centre cx, cy; size sx, sy) with its corners cut by `c`: 8 points, counter-clockwise. */
export function chamferRect(cx, cy, sx, sy, c = 0) {
  const hx = sx / 2, hy = sy / 2;
  if (c <= 0) return [[cx + hx, cy - hy], [cx + hx, cy + hy], [cx - hx, cy + hy], [cx - hx, cy - hy]];
  return [
    [cx + hx - c, cy - hy], [cx + hx, cy - hy + c], [cx + hx, cy + hy - c], [cx + hx - c, cy + hy],
    [cx - hx + c, cy + hy], [cx - hx, cy + hy - c], [cx - hx, cy - hy + c], [cx - hx + c, cy - hy],
  ];
}

/** A regular n-gon of circumradius r ([[x, y], …]); phase turns it; sx / sy squash it. */
export function ngon(n, r, phase = 0, sx = 1, sy = 1) {
  const out = [];
  for (let j = 0; j < n; j++) { const a = phase + j * TAU / n; out.push([Math.cos(a) * r * sx, Math.sin(a) * r * sy]); }
  return out;
}

export class Kit {
  constructor() {
    this._pos = []; this._nrm = []; this._col = []; this._fx = []; this._edge = [];
    /** Current transform: every primitive is emitted through it. */
    this.m = new THREE.Matrix4();
    this._stack = [];
    this._col4 = [0.4, 0.4, 0.42, 0.8];
    this._em = 0; this._heat = 0; this._pulse = 0; this._side = 0;
  }

  /** Triangles emitted so far. */
  get triangles() { return this._pos.length / 9; }

  // ---- material state -------------------------------------------------------------------------------------
  /** Opaque metal of this sRGB colour; gloss 0 (matte wrap) … 1 (polished). Switches the emission off. */
  metal(hex, gloss = 0.8) {
    _c.set(hex);
    this._col4 = [Math.sqrt(_c.r), Math.sqrt(_c.g), Math.sqrt(_c.b), gloss];
    this._em = 0; this._heat = 0; this._pulse = 0;
    return this;
  }

  /** Make the following faces emit: em 0..1, heat 0 (inlay) … 1 (crystal), pulse 0 (breathe) … 1 (core beat). */
  light(em = 1, heat = 0, pulse = 0) { this._em = em; this._heat = heat; this._pulse = pulse; return this; }

  /** Which palette colour the following light uses: 0 = A, 1 = B, between = a mix. */
  side(s) { this._side = s; return this; }

  // ---- transform ------------------------------------------------------------------------------------------
  push() { this._stack.push(this.m.clone()); return this; }
  pop() { this.m.copy(this._stack.pop()); return this; }
  translate(x, y, z) { this.m.multiply(_m.makeTranslation(x, y, z)); return this; }
  rotateX(a) { this.m.multiply(_m.makeRotationX(a)); return this; }
  rotateY(a) { this.m.multiply(_m.makeRotationY(a)); return this; }
  rotateZ(a) { this.m.multiply(_m.makeRotationZ(a)); return this; }
  scale(x, y, z) { this.m.multiply(_m.makeScale(x, y, z)); return this; }

  _x(p) {
    const e = this.m.elements, x = p[0], y = p[1], z = p[2];
    return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], p[3]];
  }

  _dir(d) {
    const e = this.m.elements;
    return [e[0] * d[0] + e[4] * d[1] + e[8] * d[2], e[1] * d[0] + e[5] * d[1] + e[9] * d[2], e[2] * d[0] + e[6] * d[1] + e[10] * d[2]];
  }

  // ---- emission (points are already transformed here) ---------------------------------------------------
  _vert(p, n, e) {
    this._pos.push(p[0], p[1], p[2]);
    this._nrm.push(n[0], n[1], n[2]);
    this._col.push(this._col4[0], this._col4[1], this._col4[2], this._col4[3]);
    this._fx.push((p[3] === undefined ? 1 : p[3]) * this._em, this._heat, this._pulse, this._side);
    this._edge.push(e[0], e[1], e[2], e[3]);
  }

  _tri(a, b, c, na, nb, nc, ea, eb, ec) {
    if (len(cross(sub(b, a), sub(c, a))) < 1e-11) return;
    this._vert(a, na, ea); this._vert(b, nb, eb); this._vert(c, nc, ec);
  }

  /** Quad a-b-c-d, counter-clockwise seen from outside. mask: hard edges ab = 1, bc = 2, cd = 4, da = 8. */
  _quad(a, b, c, d, mask = 15, normals = null) {
    let N = normals;
    if (!N) {
      const nn = cross(sub(c, a), sub(d, b));
      if (len(nn) < 1e-12) return;
      const n = unit(nn);
      N = [n, n, n, n];
    }
    const pts = [a, b, c, d];
    const E = pts.map((p) => [
      mask & 1 ? Math.min(1, lineDist(p, a, b) / EDGE_RANGE) : 1,
      mask & 2 ? Math.min(1, lineDist(p, b, c) / EDGE_RANGE) : 1,
      mask & 4 ? Math.min(1, lineDist(p, c, d) / EDGE_RANGE) : 1,
      mask & 8 ? Math.min(1, lineDist(p, d, a) / EDGE_RANGE) : 1,
    ]);
    this._tri(a, b, c, N[0], N[1], N[2], E[0], E[1], E[2]);
    this._tri(a, c, d, N[0], N[2], N[3], E[0], E[2], E[3]);
  }

  // ---- primitives (points are in the current local space: [x, y, z] or [x, y, z, em]) -----------------------
  /** A flat quad; a-b-c-d counter-clockwise seen from its front. mask: hard edges ab = 1, bc = 2, cd = 4, da = 8. */
  quad(a, b, c, d, mask = 15) {
    const A = this._x(a), B = this._x(b), C = this._x(c), D = this._x(d);
    if (this.m.determinant() < 0) this._quad(A, D, C, B, ((mask & 8) >> 3) | ((mask & 4) >> 1) | ((mask & 2) << 1) | ((mask & 1) << 3));
    else this._quad(A, B, C, D, mask);
    return this;
  }

  /** A flat triangle, counter-clockwise seen from its front. mask: hard edges ab = 1, bc = 2, ca = 4. */
  tri(a, b, c, mask = 7) { return this.quad(a, b, c, c, (mask & 3) | ((mask & 4) << 1)); }

  /** A flat convex polygon (fan around its centre), counter-clockwise seen from its front. */
  poly(pts, hard = true) {
    const T = pts.map((p) => this._x(p));
    if (this.m.determinant() < 0) T.reverse();
    this._fan(T, null, hard);
    return this;
  }

  _fan(T, outward, hard) {
    const n = T.length;
    const c = centroid(T);
    let em = 0, has = false;
    for (const p of T) { if (p[3] !== undefined) has = true; em += p[3] === undefined ? 1 : p[3]; }
    c[3] = has ? em / n : undefined;
    // the polygon's own normal (Newell)
    const nn = [0, 0, 0];
    for (let j = 0; j < n; j++) {
      const p = T[j], q = T[(j + 1) % n];
      nn[0] += (p[1] - q[1]) * (p[2] + q[2]); nn[1] += (p[2] - q[2]) * (p[0] + q[0]); nn[2] += (p[0] - q[0]) * (p[1] + q[1]);
    }
    if (len(nn) < 1e-14) return;
    const flip = outward ? dot(nn, outward) < 0 : false;
    const nrm = unit(flip ? [-nn[0], -nn[1], -nn[2]] : nn);
    const N = [nrm, nrm, nrm, nrm];
    for (let j = 0; j < n; j++) {
      const p = T[j], q = T[(j + 1) % n];
      if (flip) this._quad(c, q, p, p, hard ? 2 : 0, N); else this._quad(c, p, q, q, hard ? 2 : 0, N);
    }
  }

  /**
   * Skin a row of rings (each an array of the same number of points). Faces are turned outwards automatically
   * (away from the rings' centres).
   * @param {number[][][]} rings
   * @param {object} [o]
   * @param {boolean} [o.closed=true]   each ring is a closed loop
   * @param {boolean|Function} [o.capA] close the first ring (a function is called first, to set the material)
   * @param {boolean|Function} [o.capB] close the last ring
   * @param {boolean} [o.smooth=false]  averaged normals instead of flat faces
   * @param {boolean|Function} [o.rails] hard-edge highlight along the loft at ring point j (default: !smooth)
   * @param {boolean|Function} [o.hoops] hard-edge highlight around ring i (default: !smooth)
   * @param {Function} [o.mat]          (i, j) called before each face: set the material state there
   * @param {boolean} [o.inside]        turn the faces inwards (a bore, a socket)
   * @param {number[]} [o.facing]       for a flat loft (a washer): the direction its faces must look
   */
  loft(rings, o = {}) {
    const closed = o.closed !== false, smooth = !!o.smooth;
    const railF = typeof o.rails === 'function' ? o.rails : () => (o.rails === undefined ? !smooth : !!o.rails);
    const hoopF = typeof o.hoops === 'function' ? o.hoops : () => (o.hoops === undefined ? !smooth : !!o.hoops);
    const T = rings.map((r) => r.map((p) => this._x(p)));
    const R = T.length, n = T[0].length, m = closed ? n : n - 1;
    const cen = T.map(centroid);
    const facing = o.facing ? this._dir(o.facing) : null;
    // orientation: a vote of all faces
    let vote = 0;
    const fn = [];
    for (let i = 0; i < R - 1; i++) {
      for (let j = 0; j < m; j++) {
        const a = T[i][j], b = T[i][(j + 1) % n], c = T[i + 1][(j + 1) % n], d = T[i + 1][j];
        const nn = cross(sub(c, a), sub(d, b));
        fn.push(nn);
        if (facing) vote += dot(nn, facing);
        else vote += nn[0] * ((a[0] + b[0] + c[0] + d[0]) / 4 - (cen[i][0] + cen[i + 1][0]) / 2) + nn[1] * ((a[1] + b[1] + c[1] + d[1]) / 4 - (cen[i][1] + cen[i + 1][1]) / 2) + nn[2] * ((a[2] + b[2] + c[2] + d[2]) / 4 - (cen[i][2] + cen[i + 1][2]) / 2);
      }
    }
    let flip = vote < 0;
    if (o.inside) flip = !flip;
    let VN = null;
    if (smooth) {
      VN = T.map((r) => r.map(() => [0, 0, 0]));
      let q = 0;
      for (let i = 0; i < R - 1; i++) {
        for (let j = 0; j < m; j++) {
          const nn = fn[q++], j2 = (j + 1) % n, s = flip ? -1 : 1;
          for (const v of [VN[i][j], VN[i][j2], VN[i + 1][j2], VN[i + 1][j]]) { v[0] += nn[0] * s; v[1] += nn[1] * s; v[2] += nn[2] * s; }
        }
      }
      // rings that close on themselves along the loft (a torus) share their normals
      if (o.wrap) for (let j = 0; j < n; j++) { const a = VN[0][j], b = VN[R - 1][j]; a[0] += b[0]; a[1] += b[1]; a[2] += b[2]; b[0] = a[0]; b[1] = a[1]; b[2] = a[2]; }
      for (const r of VN) for (let j = 0; j < n; j++) r[j] = unit(r[j]);
    }
    for (let i = 0; i < R - 1; i++) {
      for (let j = 0; j < m; j++) {
        if (o.mat) o.mat(i, j);
        const j2 = (j + 1) % n;
        const a = T[i][j], b = T[i][j2], c = T[i + 1][j2], d = T[i + 1][j];
        const mk = (hoopF(i) ? 1 : 0) | (railF(j2) ? 2 : 0) | (hoopF(i + 1) ? 4 : 0) | (railF(j) ? 8 : 0);
        if (flip) this._quad(a, d, c, b, ((mk & 8) >> 3) | ((mk & 4) >> 1) | ((mk & 2) << 1) | ((mk & 1) << 3), VN && [VN[i][j], VN[i + 1][j], VN[i + 1][j2], VN[i][j2]]);
        else this._quad(a, b, c, d, mk, VN && [VN[i][j], VN[i][j2], VN[i + 1][j2], VN[i + 1][j]]);
      }
    }
    if (o.capA && closed) {
      if (typeof o.capA === 'function') o.capA(this);
      let out = sub(cen[0], cen[1]);
      if (len(out) < 1e-9) out = facing || [0, 0, 1];
      this._fan(T[0], o.inside ? [-out[0], -out[1], -out[2]] : out, hoopF(0));
    }
    if (o.capB && closed) {
      if (typeof o.capB === 'function') o.capB(this);
      let out = sub(cen[R - 1], cen[R - 2]);
      if (len(out) < 1e-9) out = facing || [0, 0, 1];
      this._fan(T[R - 1], o.inside ? [-out[0], -out[1], -out[2]] : out, hoopF(R - 1));
    }
    return this;
  }

  /**
   * A solid of revolution about the local Z axis with n sides.
   * profile: [[z, r, matFn?], …] — matFn(kit) is called before the band that starts at that entry.
   * o: loft options plus phase (rad), sx / sy (squash), shape(j) → radius factor of side j.
   */
  lathe(profile, n, o = {}) {
    const ph = o.phase || 0, sx = o.sx || 1, sy = o.sy || 1;
    const rings = profile.map((s) => {
      const ring = [];
      for (let j = 0; j < n; j++) {
        const a = ph + j * TAU / n, r = s[1] * (o.shape ? o.shape(j) : 1);
        ring.push([Math.cos(a) * r * sx, Math.sin(a) * r * sy, s[0]]);
      }
      return ring;
    });
    return this.loft(rings, { ...o, mat: (i, j) => { if (j === 0 && profile[i][2]) profile[i][2](this); if (o.mat) o.mat(i, j); } });
  }

  /**
   * Extrude a convex 2-D polygon (in local XY) from z0 to z1 with chamfered rims.
   * o.lit > 0 puts a glowing seam of that height around the middle (set o.litMat to style it; default light(1)).
   */
  slab(pts, z0, z1, bevel = 0, o = {}) {
    const at = (poly, z) => poly.map((p) => [p[0], p[1], z]);
    const rings = [];
    const tags = [];
    if (bevel > 0) { rings.push(at(insetPoly(pts, bevel), z0)); tags.push('m'); }
    rings.push(at(pts, z0 + Math.sign(z1 - z0) * bevel)); tags.push('m');
    if (o.lit > 0) {
      const zm = (z0 + z1) / 2, h = o.lit / 2 * Math.sign(z1 - z0);
      const seam = insetPoly(pts, o.litInset === undefined ? 0.0008 : o.litInset);
      tags[tags.length - 1] = 'm';
      rings.push(at(pts, zm - h * 1.6)); tags.push('m');
      rings.push(at(seam, zm - h)); tags.push('l');
      rings.push(at(seam, zm + h)); tags.push('m');
      rings.push(at(pts, zm + h * 1.6)); tags.push('m');
    }
    rings.push(at(pts, z1 - Math.sign(z1 - z0) * bevel)); tags.push('m');
    if (bevel > 0) rings.push(at(insetPoly(pts, bevel), z1));
    const saved = [this._col4, this._em, this._heat, this._pulse];
    const restore = () => { [this._col4, this._em, this._heat, this._pulse] = saved; };
    this.loft(rings, {
      capA: true, capB: restore, ...o,
      mat: (i, j) => {
        if (j === 0 && o.lit > 0) { restore(); if (tags[i] === 'l') { if (o.litMat) o.litMat(this); else this.light(1); } }
        if (o.mat) o.mat(i, j);
      },
    });
    restore();
    return this;
  }

  /** A box centred at (cx, cy, cz) with all twelve edges chamfered by `bevel`. */
  box(cx, cy, cz, sx, sy, sz, bevel = 0, o = {}) {
    return this.slab(chamferRect(cx, cy, sx, sy, bevel), cz - sz / 2, cz + sz / 2, bevel, o);
  }

  // ---- output ---------------------------------------------------------------------------------------------
  /** @returns {THREE.BufferGeometry} */
  build() {
    const nv = this._pos.length / 3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this._pos), 3));
    const N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), F = new Uint8Array(nv * 4), E = new Uint8Array(nv * 4);
    const u8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    for (let i = 0; i < nv; i++) {
      N[i * 4] = Math.round(this._nrm[i * 3] * 127); N[i * 4 + 1] = Math.round(this._nrm[i * 3 + 1] * 127); N[i * 4 + 2] = Math.round(this._nrm[i * 3 + 2] * 127);
      for (let k = 0; k < 4; k++) { C[i * 4 + k] = u8(this._col[i * 4 + k]); F[i * 4 + k] = u8(this._fx[i * 4 + k]); E[i * 4 + k] = u8(this._edge[i * 4 + k]); }
    }
    g.setAttribute('aN', new THREE.BufferAttribute(N, 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true));
    g.setAttribute('aFx', new THREE.BufferAttribute(F, 4, true));
    g.setAttribute('aEdge', new THREE.BufferAttribute(E, 4, true));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

/** Collects glow cards for the glow shader: camera-facing round sprites and round-ended beams along a segment. */
export class GlowKit {
  constructor() {
    this._pos = []; this._axis = []; this._corner = []; this._par = []; this._par2 = []; this._idx = [];
    this._n = 0; this._reach = 0;
    this.m = new THREE.Matrix4();
  }

  get triangles() { return this._idx.length / 3; }

  _v(p, ax, cx, cy, size, intensity, o) {
    this._pos.push(p[0], p[1], p[2]);
    this._axis.push(ax[0], ax[1], ax[2]);
    this._corner.push(cx, cy);
    this._par.push(size, intensity, o.side || 0, o.pulse || 0);
    this._par2.push(o.bias === undefined ? size * 0.6 : o.bias, o.white === undefined ? 0.18 : o.white);
    this._reach = Math.max(this._reach, len(p) + len(ax) + size * 1.5);
    return this._n++;
  }

  /**
   * A round glow of radius `size` at p. o: side (0 = colour A … 1 = colour B), pulse (0 breathe … 1 core beat),
   * bias (metres it is pulled towards the eye so that it lies in front of the model), white (0..1).
   */
  sprite(p, size, intensity = 1, o = {}) {
    const i0 = this._v(p, [0, 0, 0], -1, -1, size, intensity, o);
    this._v(p, [0, 0, 0], 1, -1, size, intensity, o);
    this._v(p, [0, 0, 0], 1, 1, size, intensity, o);
    this._v(p, [0, 0, 0], -1, 1, size, intensity, o);
    this._idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    return this;
  }

  /** A glow of half-width `size` along the segment p0 → p1, with round ends. Options as for sprite(). */
  beam(p0, p1, size, intensity = 1, o = {}) {
    const c = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
    const h = [(p1[0] - p0[0]) / 2, (p1[1] - p0[1]) / 2, (p1[2] - p0[2]) / 2];
    const i0 = this._n;
    for (const cy of [-2, -1, 1, 2]) { this._v(c, h, -1, cy, size, intensity, o); this._v(c, h, 1, cy, size, intensity, o); }
    for (let r = 0; r < 3; r++) { const a = i0 + r * 2; this._idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    return this;
  }

  /** @returns {THREE.BufferGeometry} */
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this._pos), 3));
    g.setAttribute('aAxis', new THREE.BufferAttribute(new Float32Array(this._axis), 3));
    g.setAttribute('aCorner', new THREE.BufferAttribute(new Float32Array(this._corner), 2));
    g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(this._par), 4));
    g.setAttribute('aGlow2', new THREE.BufferAttribute(new Float32Array(this._par2), 2));
    g.setIndex(this._idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), this._reach);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-this._reach, -this._reach, -this._reach), new THREE.Vector3(this._reach, this._reach, this._reach));
    return g;
  }
}
