// track/road/sweep.js — builds everything that runs along the road or stands beside it: profiles swept along the track
// and small parts set down next to it. All of it ends up in a few big pieces of geometry (one per stretch of road, near and
// far version) with ONE material, so a whole lap of kerbstones, rails, posts and signs costs only a handful of draw calls.
//
// stuff('#hex', { rough, metal, glow, grain, k }) describes a material: grain 'stone' | 'wood' | 'paint' | 'metal', k = how strong
import * as THREE from 'three';
import { mod } from '../../engine/util.js';
import { bindMask, patchable } from './surface.js';

const GRAIN = { paint: 0, stone: 1, wood: 2, metal: 3 };
const cache = new Map();
export function stuff(hex, { rough = 0.6, metal = 0, glow = 0, grain = 'paint', k = 1 } = {}) {
  const key = hex + rough + '|' + metal + '|' + glow + grain + k;
  let s = cache.get(key);
  if (!s) {
    const c = new THREE.Color(hex);
    s = { r: c.r, g: c.g, b: c.b, rough, metal, glow, grain: (GRAIN[grain] ?? 0) + Math.min(0.95, k * 0.5) };
    cache.set(key, s);
  }
  return s;
}
/** a lighter (k > 1) or darker variant */
export const shade = (s, k) => ({ ...s, r: Math.min(1, s.r * k), g: Math.min(1, s.g * k), b: Math.min(1, s.b * k) });

// ---- profiles: lists of runs; each run is a smooth polyline of [x, y, nx, ny] (x = outwards from the road, y = up) + its stuff
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
/** straight facets with hard edges between them. pts walk so that the outside is on the left (up the road side, over the top, down) */
export function facets(pts, s) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], [nx, ny] = norm(-(by - ay), bx - ax);
    out.push({ s: Array.isArray(s) ? s[i % s.length] : s, p: [[ax, ay, nx, ny], [bx, by, nx, ny]] });
  }
  return out;
}
/** one smooth run through the points */
export function curve(pts, s) {
  const p = pts.map(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], [nx, ny] = norm(-(b[1] - a[1]), b[0] - a[0]);
    return [x, y, nx, ny];
  });
  return [{ s, p }];
}
/** a tube round (cx, cy) */
export function tube(cx, cy, r, n, s, ry = r) {
  const p = [];
  for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); p.push([cx + x * r, cy + y * ry, ...norm(x / r, y / ry)]); }
  return [{ s, p }];
}
/** a block with rounded upper edges, open below: from the foot on the road side over the top to the foot outside */
export function coped(x0, x1, y0, y1, r, s, n = 3) {
  const p = [[x0, y0, -1, 0], [x0, y1 - r, -1, 0]];
  for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push([x0 + r - Math.cos(a) * r, y1 - r + Math.sin(a) * r, -Math.cos(a), Math.sin(a)]); }
  p.push([x1 - r, y1, 0, 1]);
  for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push([x1 - r + Math.sin(a) * r, y1 - r + Math.cos(a) * r, Math.sin(a), Math.cos(a)]); }
  p.push([x1, y0, 1, 0]);
  return [{ s, p }];
}

// ---- templates: a geometry with its stuff, ready to be set down many times (local x = outwards, y = up, z = along)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3();
export function piece(geo, s, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  const g = geo.index ? geo : geo.clone(), sc = Array.isArray(scale) ? scale : [scale, scale, scale];
  _m.compose(_p.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...sc));
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, nm = new THREE.Matrix3().getNormalMatrix(_m);
  const pos3 = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(_m); pos3.set([_v.x, _v.y, _v.z], i * 3); _n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([_n.x, _n.y, _n.z], i * 3); }
  const idx = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i);
  if (sc[0] * sc[1] * sc[2] < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
  return { pos: pos3, nor, idx, s: [s], n };
}
/** several pieces as one template */
export const model = (...pieces) => pieces.flat();
/** a box with chamfered edges (cheap: 44 triangles) */
export function block(w, h, d, b = 0.03) {
  const key = `b${w},${h},${d},${b}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const x = w / 2, y = h / 2, z = d / 2, c = Math.min(b, x * 0.6, y * 0.6, z * 0.6), P = [], N = [], I = [];
  const face = (n, pts) => { const o = P.length / 3; for (const q of pts) { P.push(...q); N.push(...n); } for (let i = 1; i < pts.length - 1; i++) I.push(o, o + i, o + i + 1); };
  const X = x - c, Y = y - c, Z = z - c, k = Math.SQRT1_2, t = 1 / Math.sqrt(3);
  for (const s of [1, -1]) {
    const f = (a) => (s > 0 ? a : [...a].reverse());
    face([s, 0, 0], f([[s * x, -Y, -Z], [s * x, Y, -Z], [s * x, Y, Z], [s * x, -Y, Z]]));
    face([0, s, 0], f([[-X, s * y, -Z], [-X, s * y, Z], [X, s * y, Z], [X, s * y, -Z]]));
    face([0, 0, s], f([[-X, -Y, s * z], [X, -Y, s * z], [X, Y, s * z], [-X, Y, s * z]]));
    for (const r of [1, -1]) {
      const g = (a) => (s * r > 0 ? a : [...a].reverse());
      face([s * k, r * k, 0], g([[s * x, r * Y, -Z], [s * X, r * y, -Z], [s * X, r * y, Z], [s * x, r * Y, Z]]));
      face([0, s * k, r * k], g([[-X, s * y, r * Z], [-X, s * Y, r * z], [X, s * Y, r * z], [X, s * y, r * Z]]));
      face([s * k, 0, r * k], g([[s * x, -Y, r * Z], [s * x, Y, r * Z], [s * X, Y, r * z], [s * X, -Y, r * z]]));
      for (const q of [1, -1]) { const h2 = (a) => (s * r * q > 0 ? a : [...a].reverse()); face([s * t, r * t, q * t], h2([[s * x, r * Y, q * Z], [s * X, r * y, q * Z], [s * X, r * Y, q * z]])); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setIndex(I);
  geoCache.set(key, geo);
  return geo;
}
const geoCache = new Map();
/** any three geometry by name, made once: g('cyl', 0.1, 0.1, 1, 8) */
export function g(kind, ...a) {
  const key = kind + a.join();
  if (!geoCache.has(key)) {
    const G = { cyl: THREE.CylinderGeometry, sph: THREE.SphereGeometry, torus: THREE.TorusGeometry, lathe: THREE.LatheGeometry, cone: THREE.ConeGeometry }[kind];
    geoCache.set(key, new G(...a));
  }
  return geoCache.get(key);
}
export function lathe(points, seg) {
  const key = 'L' + points.join() + '|' + seg;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg));
  return geoCache.get(key);
}
/** a tube bent along points (cane hooks, arches) */
export function bent(points, r, seg, rad) {
  const key = 'T' + points.join() + r + '|' + seg + rad;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, rad, false));
  return geoCache.get(key);
}

// ---- the accumulator
class Buf {
  constructor() { this.nv = 0; this.ni = 0; this.f = new Float32Array(4096 * 8); this.b = new Float32Array(4096 * 8); this.i = new Uint32Array(8192); }
  vert(x, y, z, nx, ny, nz, u, v, s, k = 1) {
    if ((this.nv + 1) * 8 > this.f.length) { const a = new Float32Array(this.f.length * 2); a.set(this.f); this.f = a; const c = new Float32Array(this.b.length * 2); c.set(this.b); this.b = c; }
    const o = this.nv * 8, f = this.f, b = this.b;
    f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = nx; f[o + 4] = ny; f[o + 5] = nz; f[o + 6] = u; f[o + 7] = v;
    b[o] = s.r * k; b[o + 1] = s.g * k; b[o + 2] = s.b * k; b[o + 3] = s.rough; b[o + 4] = s.metal; b[o + 5] = s.glow; b[o + 6] = s.grain;
    return this.nv++;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.i.length) { const n = new Uint32Array(this.i.length * 2); n.set(this.i); this.i = n; }
    this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c;
  }
}

export class Kit {
  /** chunk: length in metres of the pieces the road is cut into (each is drawn only while it is in view) */
  constructor(track, chunk = 64) {
    this.tr = track; this.cs = Math.max(8, Math.round(chunk / track.step)); this.nc = Math.max(1, Math.round(track.N / this.cs));
    this.bufs = new Map(); this.P = new THREE.Vector3(); this.R = new THREE.Vector3(); this.T = new THREE.Vector3();
  }
  buf(p) { const c = Math.min(this.nc - 1, Math.floor((mod(p, this.tr.N) / this.tr.N) * this.nc)); let b = this.bufs.get(c); if (!b) this.bufs.set(c, b = new Buf()); return b; }

  /** sweep a profile along samples k0…k1 on one side. at(k) → distance of its origin from the centre line; lift(k) → height;
   *  stuffAt(k, stuff) may swap the stuff per 2 m field; every: use only each nth sample; skip(k): leave a gap; caps: close the ends */
  sweep(runs, k0, k1, side, { at, lift = null, every = 1, skip = null, stuffAt = null, caps = true, dir = null, scaleAt = null } = {}) {
    const tr = this.tr, N = tr.N, { P, R, T } = this;
    let prev = null, cur = null, gapped = true;
    for (let k = k0; k <= k1; k += every) {
      const last = k + every > k1, kk = mod(k, N), D = at(kk), h = lift ? lift(kk) : 0, sc = scaleAt ? scaleAt(kk) : 1;
      P.copy(tr.P[kk]).addScaledVector(tr.R[kk], side * D); P.y += h;
      R.copy(tr.R[kk]).multiplyScalar(side); if (dir !== 'bank') { R.y = 0; R.normalize(); }
      cur = { P: P.clone(), R: R.clone(), v: k * tr.step, k, sc };
      if (prev) {
        const open = skip && skip(prev.k);
        if (!open) {
          const b = this.buf(prev.k + 0.001);
          for (const run of runs) {
            const s = stuffAt ? stuffAt(prev.k, run.s) : run.s; if (!s) continue;
            const p = run.p; let ua = 0;
            let A0 = -1, B0 = -1;
            for (let i = 0; i < p.length; i++) {
              if (i) ua += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
              const shadeK = p[i][1] < 0.06 && p[i][1] > -0.3 ? 0.72 : 1; // earth and shade at the foot
              const A = this.pv(b, prev, p[i], ua, s, shadeK), B = this.pv(b, cur, p[i], ua, s, shadeK);
              if (i) { if (side > 0) { b.tri(A0, A, B0); b.tri(A, B, B0); } else { b.tri(A0, B0, A); b.tri(A, B0, B); } }
              A0 = A; B0 = B;
            }
          }
          if (caps && gapped) this.cap(runs, prev, side, -1, stuffAt);
          if (caps && (last || (skip && skip(k)))) this.cap(runs, cur, side, 1, stuffAt);
          gapped = false;
        } else gapped = true;
      }
      prev = cur;
    }
  }
  pv(b, f, q, u, s, k) {
    const x = q[0] * f.sc;
    return b.vert(f.P.x + f.R.x * x, f.P.y + f.R.y * x + q[1], f.P.z + f.R.z * x, f.R.x * q[2], f.R.y * q[2] + q[3], f.R.z * q[2], f.v, u, s, k);
  }
  // closes the end of a sweep with a fan over the outline of all runs
  cap(runs, f, side, end, stuffAt) {
    const pts = runs.flatMap((r) => r.p); if (pts.length < 3) return;
    const s = stuffAt ? stuffAt(f.k - (end > 0 ? 1 : 0), runs[0].s) : runs[0].s; if (!s) return;
    const b = this.buf(f.k - (end > 0 ? 0.5 : 0)), T = this.tr.T[mod(f.k, this.tr.N)];
    let cx = 0, cy = 0; for (const q of pts) { cx += q[0]; cy += q[1]; } cx /= pts.length; cy /= pts.length;
    const V = (x, y) => b.vert(f.P.x + f.R.x * x, f.P.y + y, f.P.z + f.R.z * x, T.x * end, 0, T.z * end, x, y, s);
    const c = V(cx, cy); let a = V(pts[0][0], pts[0][1]); const first = a;
    const flip = side * end < 0;
    for (let i = 1; i <= pts.length; i++) { const n = i < pts.length ? V(pts[i][0], pts[i][1]) : first; if (flip) b.tri(c, a, n); else b.tri(c, n, a); a = n; }
  }

  /** set a template down at road position p (samples), d metres outwards from the centre on that side. The template's -x faces the road.
   *  yaw turns it; lift raises it; scale; mirror: +z always in driving direction */
  put(tpl, p, side, d, { lift = 0, yaw = 0, scale = 1, tilt = 0, stuffAt = null, bank = false } = {}) {
    const tr = this.tr, N = tr.N, { P, R, T } = this, b = this.buf(p);
    tr.pointAt(p, side * d, P); P.y += lift;
    const k = mod(Math.round(p), N); R.copy(tr.R[k]).multiplyScalar(side); if (!bank) R.y = 0; R.normalize(); T.copy(tr.T[k]).multiplyScalar(-side); if (!bank) T.y = 0; T.normalize();
    const c = Math.cos(yaw), s = Math.sin(yaw), sx = scale.length ? scale[0] : scale, sy = scale.length ? scale[1] : scale, sz = scale.length ? scale[2] : scale;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    for (const q of tpl) {
      const o = b.nv, m = stuffAt ? stuffAt(q.s[0]) : q.s[0], a = q.pos, n = q.nor;
      for (let i = 0; i < q.n * 3; i += 3) {
        let x = a[i] * sx, y = a[i + 1] * sy, z = a[i + 2] * sz, nx = n[i] / sx, ny = n[i + 1] / sy, nz = n[i + 2] / sz;
        if (tilt) { [x, y] = [x * ct - y * st, x * st + y * ct]; [nx, ny] = [nx * ct - ny * st, nx * st + ny * ct]; }
        const X = x * c + z * s, Z = -x * s + z * c, NX = nx * c + nz * s, NZ = -nx * s + nz * c, l = Math.hypot(NX, ny, NZ) || 1;
        // texture coordinates in metres from the side the surface faces
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), u = ax > az && ax > ay ? z : x, v = ay > ax && ay > az ? z : y;
        const kk = y + lift < 0.12 && y + lift > -0.3 ? 0.78 : 1;
        b.vert(P.x + R.x * X + T.x * Z, P.y + R.y * X + y, P.z + R.z * X + T.z * Z, (R.x * NX + T.x * NZ) / l, (R.y * NX + ny) / l, (R.z * NX + T.z * NZ) / l, v + p * 0.37, u + p * 0.61, m, kk);
      }
      for (let i = 0; i < q.idx.length; i += 3) b.tri(o + q.idx[i], o + q.idx[i + 1], o + q.idx[i + 2]);
    }
  }

  /** Map chunk → { geometry centred on its own middle, centre } */
  geometries() { const out = new Map(); for (const [c, B] of this.bufs) if (B.ni) out.set(c, finish(B)); return out; }
  get triangles() { let n = 0; for (const b of this.bufs.values()) n += b.ni / 3; return n; }
}

function finish(B) {
  const n = B.nv, ctr = new THREE.Vector3(), min = new THREE.Vector3(Infinity, Infinity, Infinity), max = min.clone().negate(), F = B.f, C = B.b;
  for (let o = 0; o < n * 8; o += 8) { min.x = Math.min(min.x, F[o]); min.y = Math.min(min.y, F[o + 1]); min.z = Math.min(min.z, F[o + 2]); max.x = Math.max(max.x, F[o]); max.y = Math.max(max.y, F[o + 1]); max.z = Math.max(max.z, F[o + 2]); }
  ctr.addVectors(min, max).multiplyScalar(0.5);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), col = new Uint16Array(n * 4), srf = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const o = i * 8;
    pos[i * 3] = F[o] - ctr.x; pos[i * 3 + 1] = F[o + 1] - ctr.y; pos[i * 3 + 2] = F[o + 2] - ctr.z;
    for (let j = 0; j < 3; j++) { nor[i * 4 + j] = Math.round(F[o + 3 + j] * 127); col[i * 4 + j] = Math.min(65535, C[o + j] * 65535); }
    uv[i * 2] = F[o + 6]; uv[i * 2 + 1] = F[o + 7]; col[i * 4 + 3] = 65535;
    srf[i * 4] = Math.min(255, C[o + 3] * 255); srf[i * 4 + 1] = Math.min(255, C[o + 4] * 255); srf[i * 4 + 2] = Math.min(255, (C[o + 5] / 8) * 255); srf[i * 4 + 3] = Math.min(255, (C[o + 6] / 4) * 255);
  }
  const G = new THREE.BufferGeometry(), A = THREE.BufferAttribute;
  G.setAttribute('position', new A(pos, 3)); G.setAttribute('normal', new A(nor, 4, true)); G.setAttribute('uv', new A(uv, 2));
  G.setAttribute('color', new A(col, 4, true)); G.setAttribute('surf', new A(srf, 4, true));
  G.setIndex(new A(n > 65535 ? B.i.slice(0, B.ni) : Uint16Array.from(B.i.subarray(0, B.ni)), 1));
  G.computeBoundingSphere();
  return { geometry: G, centre: ctr };
}

/** the same without a road: pieces put together in plain local coordinates (gates, single objects) */
export class Assembly {
  constructor() { this.b = new Buf(); }
  add(tpl, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}) {
    const sc = Array.isArray(scale) ? scale : [scale, scale, scale], M = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...sc)), Q = new THREE.Matrix3().getNormalMatrix(M), b = this.b, flip = sc[0] * sc[1] * sc[2] < 0;
    for (const q of tpl) {
      const o = b.nv;
      for (let i = 0; i < q.n * 3; i += 3) {
        _v.set(q.pos[i], q.pos[i + 1], q.pos[i + 2]); _n.set(q.nor[i], q.nor[i + 1], q.nor[i + 2]);
        const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z), u = (ax > az && ax > ay ? _v.z * sc[2] : _v.x * sc[0]) + pos[2] * 0.7, v = ay > ax && ay > az ? _v.z * sc[2] : _v.y * sc[1];
        _v.applyMatrix4(M); _n.applyMatrix3(Q).normalize();
        b.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, v + pos[1], u + pos[0], q.s[0]);
      }
      for (let i = 0; i < q.idx.length; i += 3) b.tri(o + q.idx[i], o + q.idx[flip ? i + 2 : i + 1], o + q.idx[flip ? i + 1 : i + 2]);
    }
    return this;
  }
  mesh({ cast = true } = {}) { const { geometry, centre } = finish(this.b), m = new THREE.Mesh(geometry, kitMaterial()); m.position.copy(centre); m.castShadow = cast; m.receiveShadow = true; return m; }
}

// ---- the one material of all of it
export function kitMaterial() {
  const u = { tKit: { value: null } };
  bindMask(u.tKit, 'kit', [128, 128, 0]);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.userData.road = u;
  return patchable(m, (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf; varying vec2 vKit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vKit = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tKit; varying vec4 vSurf; varying vec2 vKit; float kRough, kMetal;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 kt = texture2D(tKit, vKit * 0.5).rgb, kb = texture2D(tKit, vKit * 0.13 + 0.3).rgb;
          float kind = floor(vSurf.w * 4.0 + 0.02), ks = fract(vSurf.w * 4.0 + 0.02) * 2.0;
          float g = kind < 0.5 ? 1.0 - 0.10 * kb.b : kind < 1.5 ? 0.62 + 0.76 * kt.r : kind < 2.5 ? 0.5 + 1.0 * kt.g : 1.0 - 0.3 * kt.b;
          diffuseColor.rgb *= mix(1.0, g * (0.86 + 0.28 * kb.r), ks);
          kRough = clamp(vSurf.x + (kind > 0.5 && kind < 2.5 ? 0.25 * (0.5 - kt.r) * ks : 0.25 * kt.b * ks * (1.0 - vSurf.x)), 0.05, 1.0); kMetal = vSurf.y; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vSurf.z * 8.0;');
  }, () => 'roadkit');
}
