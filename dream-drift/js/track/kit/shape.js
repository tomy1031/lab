// track/kit/shape.js — a small modelling helper: rounded boxes, turned shapes, tubes and any three geometry, painted, given a
// surface (SURF in core.js) and collected into ONE geometry (one draw call) for solidMaterial.
//   const b = new Shape();
//   b.box(2, 1, 1, { at: [0, .5, 0], c: '#c83a2a', surf: 'wood', gloss: .2, bevel: .04 });
//   b.lathe([[.3, 0], [.25, 1]], { c: '#eee' }).tube([[0,0,0],[0,1,.2]], .05, { c: '#333', metal: 1, gloss: .6 });
//   const geo = b.geometry();
import * as THREE from 'three';
import { SURF, SURF_SIZE } from './core.js';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const v3 = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));

/** a box with rounded edges for the price of 44 triangles: flat faces, the edge strip shades smoothly from face to face */
export function roundedBox(w, h, d, r = 0.03) {
  const X = w / 2, Y = h / 2, Z = d / 2; r = Math.min(r, X * 0.98, Y * 0.98, Z * 0.98);
  const p = [], n = [], idx = [], F = [];
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], half = [X, Y, Z];
  for (const [f, dir] of dirs.entries()) { // four corners a face, inset by the edge
    const ax = f >> 1, u = (ax + 1) % 3, v = (ax + 2) % 3, sg = dir[ax];
    F.push(p.length / 3);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[ax] = sg * half[ax]; q[u] = a * (half[u] - r); q[v] = b * (half[v] - r); p.push(...q); n.push(...dir); }
    const o = F[f]; if (sg > 0) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); else idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  const at = (f, su, sv) => F[f] + (sv < 0 ? (su < 0 ? 0 : 1) : su > 0 ? 2 : 3);
  const corner = (ax, s) => { // vertex of face (ax, sign) next to the box corner s = [±1, ±1, ±1]
    return at(ax * 2 + (s[ax] > 0 ? 0 : 1), s[(ax + 1) % 3], s[(ax + 2) % 3]);
  };
  const tri = (a, b, c, out) => { // wind so that the triangle looks outward
    const P = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], A = P(a), B = P(b), C = P(c), e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], g = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const x = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    if (x[0] * out[0] + x[1] * out[1] + x[2] * out[2] >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const sa of [1, -1]) for (const sb of [1, -1]) { // twelve edges along c
    const s0 = [0, 0, 0], s1 = [0, 0, 0]; s0[a] = s1[a] = sa; s0[b] = s1[b] = sb; s0[c] = -1; s1[c] = 1;
    const o = [0, 0, 0]; o[a] = sa; o[b] = sb; const A = corner(a, s0), B = corner(b, s0), C = corner(b, s1), D = corner(a, s1);
    tri(A, B, C, o); tri(A, C, D, o);
  }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) tri(corner(0, [x, y, z]), corner(1, [x, y, z]), corner(2, [x, y, z]), [x, y, z]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx);
  return g;
}

export class Shape {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.s = []; this.k = []; this.i = []; this.stack = [new THREE.Matrix4()]; this.sway = false; }
  get count() { return this.p.length / 3; }
  get tris() { return this.i.length / 3; }

  /** everything built in fn is placed by this transform (nests) */
  at(pos, rot, scale, fn) { this.stack.push(this.top().clone().multiply(this.matrix(pos, rot, scale))); fn(this); this.stack.pop(); return this; }
  top() { return this.stack[this.stack.length - 1]; }
  matrix(pos, rot, scale) {
    pos ??= [0, 0, 0]; rot ??= [0, 0, 0]; scale ??= 1;
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    return new THREE.Matrix4().compose(_v.set(...pos), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2], 'YXZ')), _s.set(...s));
  }

  /** any geometry. opts: at, rot (x, y, z in rad; turned about y last), scale, c colour | (x, y, z) => colour, surf, gloss 0..1, metal 0..1, glow 0..1,
   *  uv: 'keep' to use the geometry's own uv (in repeats), sway / flutter: how much the wind moves it (needs solidMaterial({ sway: true })), part: a number per vertex (people) */
  add(geo, { at, rot, scale, c = '#ffffff', surf = 'smooth', gloss = 0, metal = 0, glow = 0, uv = 'box', uvScale = 1, sway = 0, flutter = 0, smooth = null } = {}) {
    const P = geo.attributes.position; if (!geo.attributes.normal) geo.computeVertexNormals();
    const N = geo.attributes.normal, U = geo.attributes.uv, base = this.count, layer = SURF[surf] ?? 0, m2 = SURF_SIZE[layer] / uvScale;
    _m.copy(this.top()).multiply(this.matrix(at, rot, scale)); _n.getNormalMatrix(_m);
    const flip = _m.determinant() < 0, sc = Array.isArray(scale) ? scale : [scale ?? 1, scale ?? 1, scale ?? 1];
    const fn = typeof c === 'function' ? c : null, fs = typeof sway === 'function' ? sway : null; if (!fn) _c.set(c);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      _v.set(x, y, z).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      if (fn) _c.set(fn(x, y, z, nx, ny, nz, _v));
      this.c.push(_c.r, _c.g, _c.b);
      if (uv === 'keep' && U) this.u.push(U.getX(i) * uvScale, U.getY(i) * uvScale);
      else { // box projection in metres, before the part is turned: rows of tiles and planks follow the part
        const ax = Math.abs(nx) * 1.01, ay = Math.abs(ny), az = Math.abs(nz);
        if (ay >= ax && ay >= az) this.u.push((x * sc[0]) / m2, (-z * sc[2]) / m2); else if (ax > az) this.u.push((z * sc[2]) / m2, (y * sc[1]) / m2); else this.u.push((x * sc[0]) / m2, (y * sc[1]) / m2);
      }
      _v.set(nx, ny, nz).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.s.push(layer, gloss * 255, metal * 255, 255 - glow * 255);
      const sw = fs ? fs(x, y, z) : sway; this.k.push(sw * 255, 0, flutter * 255, 0); if (sw || flutter) this.sway = true;
    }
    const I = geo.index;
    if (I) for (let i = 0; i < I.count; i += 3) { const a = I.getX(i) + base, b = I.getX(i + 1) + base, d = I.getX(i + 2) + base; if (flip) this.i.push(a, d, b); else this.i.push(a, b, d); }
    else for (let i = 0; i < P.count; i += 3) { if (flip) this.i.push(base + i, base + i + 2, base + i + 1); else this.i.push(base + i, base + i + 1, base + i + 2); }
    return this;
  }

  box(w, h, d, o = {}) { return this.add(roundedBox(w, h, d, o.bevel ?? Math.min(0.03, Math.min(w, h, d) * 0.2)), o); }
  ball(r, o = {}) { const s = Array.isArray(r) ? r : [r, r, r]; return this.add(new THREE.SphereGeometry(1, o.seg ?? 12, o.rows ?? Math.max(4, Math.round((o.seg ?? 12) * 0.66)), 0, Math.PI * 2, 0, o.cut ?? Math.PI), { ...o, scale: s }); }
  cyl(r0, r1, h, o = {}) { return this.lathe(o.cap === false ? [[r0, 0], [r1, h]] : [[0, 0], [r0, 0], [r1, h], [0, h]], { seg: 10, ...o }); }
  /** profile: [radius, height] from the bottom up; corners sharper than ~40° stay sharp */
  lathe(profile, o = {}) {
    const seg = o.seg ?? 14, arc = o.arc ?? Math.PI * 2, p = [], n = [], idx = [], uv = [], rows = [];
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], dir = (a, b) => { const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; };
      const here = dir(profile[i], profile[i + 1]), prev = i ? dir(profile[i - 1], profile[i]) : here, next = i + 2 < profile.length ? dir(profile[i + 1], profile[i + 2]) : here;
      const mix = (a, b) => { if (o.sharp || a[0] * b[0] + a[1] * b[1] < 0.72) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
      rows.push([r0, y0, mix(here, prev), r1, y1, mix(here, next)]);
    }
    for (const [r0, y0, na, r1, y1, nb] of rows) {
      const b = p.length / 3;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * arc, s = Math.sin(a), c = Math.cos(a);
        p.push(s * r0, y0, c * r0, s * r1, y1, c * r1); n.push(s * na[0], na[1], c * na[0], s * nb[0], nb[1], c * nb[0]); uv.push((a * Math.max(r0, r1)) / 1, y0, (a * Math.max(r0, r1)) / 1, y1);
      }
      for (let j = 0; j < seg; j++) { const q = b + j * 2; if (r0 > 1e-5) idx.push(q, q + 2, q + 1); if (r1 > 1e-5) idx.push(q + 1, q + 2, q + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return this.add(g, o);
  }
  /** a pipe through points; r: number or one per point */
  tube(points, r, o = {}) {
    const g = tubeGeometry(points.map(v3), r, o.seg ?? 7); return this.add(g, { uv: 'keep', ...o, uvScale: o.uvScale ?? 1 / SURF_SIZE[SURF[o.surf] ?? 0] });
  }
  /** a flat outline [[x, y] …] pushed out by depth along z, with a small edge */
  plate(outline, depth, o = {}) {
    const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of o.holes || []) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const b = o.bevel ?? Math.min(0.02, depth * 0.25);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, depth - b * 2), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: o.curve ?? 6 }); g.translate(0, 0, b); return this.add(g, o);
  }
  /** copy another Shape in (placed) */
  put(other, pos, rot, scale) {
    const base = this.count; _m.copy(this.top()).multiply(this.matrix(pos, rot, scale)); _n.getNormalMatrix(_m);
    for (let i = 0; i < other.count; i++) { _v.fromArray(other.p, i * 3).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z); _v.fromArray(other.n, i * 3).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z); }
    for (const k of ['c', 'u', 's', 'k']) { const a = this[k], b = other[k]; for (let i = 0; i < b.length; i++) a.push(b[i]); }
    const flip = _m.determinant() < 0; for (let i = 0; i < other.i.length; i += 3) this.i.push(other.i[i] + base, other.i[i + (flip ? 2 : 1)] + base, other.i[i + (flip ? 1 : 2)] + base);
    this.sway = this.sway || other.sway; return this;
  }
  /** soft shade from below: vertices under y1 get darker towards y0 (contact with the ground) */
  shade(y0, y1, k = 0.45) { for (let i = 0; i < this.count; i++) { const t = Math.min(1, Math.max(0, (this.p[i * 3 + 1] - y0) / (y1 - y0))), f = 1 - k * (1 - t) * (1 - t); for (let q = 0; q < 3; q++) this.c[i * 3 + q] *= f; } return this; }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aSurf', new THREE.Uint8BufferAttribute(this.s, 4, true));
    if (this.sway) g.setAttribute('aKit', new THREE.Uint8BufferAttribute(this.k, 4, true));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

/** pipe along points with parallel-transported rings; uv in metres (u around, v along) */
export function tubeGeometry(pts, r, seg = 7) {
  const n = pts.length, p = [], nn = [], uv = [], idx = [], T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), last = new THREE.Vector3(); let len = 0;
  for (let i = 0; i < n; i++) {
    T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    if (!i) { N.set(Math.abs(T.y) > 0.9 ? 1 : 0, Math.abs(T.y) > 0.9 ? 0 : 1, 0); }
    N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
    if (i) len += pts[i].distanceTo(last); last.copy(pts[i]);
    const R = Array.isArray(r) ? r[i] : r;
    for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = N.x * c + B.x * s, y = N.y * c + B.y * s, z = N.z * c + B.z * s; p.push(pts[i].x + x * R, pts[i].y + y * R, pts[i].z + z * R); nn.push(x, y, z); uv.push(a * R, len); }
    if (i) for (let j = 0; j < seg; j++) { const a = (i - 1) * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
