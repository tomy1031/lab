// track/kit/scatter.js — where things go. Shapes describe areas; K.keep(...) marks areas that stay clear; the scatter functions
// return spots { x, y, z, ry, … } that keep off the road, off those areas and apart from each other.
//   shape: { circle: [x, z, r] } | { rect: [x, z, w, d, rot?] } | { poly: [[x, z] …] } | { path: [[x, z] …], width }
import { mod } from '../../engine/util.js';

const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
/** signed distance to a shape's edge in metres: negative inside */
export function shapeDist(s, x, z) {
  if (typeof s === 'function') return s(x, z);
  if (s.circle) return Math.hypot(x - s.circle[0], z - s.circle[1]) - s.circle[2];
  if (s.rect) { const [cx, cz, w, d, rot = 0] = s.rect, c = Math.cos(rot), n = Math.sin(rot), dx = x - cx, dz = z - cz, u = Math.abs(dx * c - dz * n) - w / 2, v = Math.abs(dx * n + dz * c) - d / 2; return Math.min(Math.max(u, v), 0) + Math.hypot(Math.max(u, 0), Math.max(v, 0)); }
  if (s.poly) { const P = s.poly; let d = Infinity, ins = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { d = Math.min(d, segDist(x, z, P[j][0], P[j][1], P[i][0], P[i][1])); if ((P[i][1] > z) !== (P[j][1] > z) && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) ins = !ins; } return ins ? -d : d; }
  if (s.path) { let d = Infinity; for (let i = 0; i + 1 < s.path.length; i++) d = Math.min(d, segDist(x, z, s.path[i][0], s.path[i][1], s.path[i + 1][0], s.path[i + 1][1])); return d - s.width / 2; }
  if (s.any) return Math.min(...s.any.map((q) => shapeDist(q, x, z)));
  throw new Error('kit: unknown shape');
}
export function shapeBounds(s, pad = 0) {
  if (s.circle) { const [x, z, r] = s.circle; return [x - r - pad, z - r - pad, x + r + pad, z + r + pad]; }
  if (s.rect) { const [x, z, w, d] = s.rect, r = Math.hypot(w, d) / 2; if (!s.rect[4]) return [x - w / 2 - pad, z - d / 2 - pad, x + w / 2 + pad, z + d / 2 + pad]; return [x - r - pad, z - r - pad, x + r + pad, z + r + pad]; }
  if (s.any) { const b = s.any.map((q) => shapeBounds(q, pad)); return [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))]; }
  const P = s.poly || s.path, w = (s.width || 0) / 2 + pad; return [Math.min(...P.map((p) => p[0])) - w, Math.min(...P.map((p) => p[1])) - w, Math.max(...P.map((p) => p[0])) + w, Math.max(...P.map((p) => p[1])) + w];
}

/** quick "which bit of road is nearest": near(x, z) → { d: distance to the centre line, k: sample } (the object is reused) */
export function roadFinder(track, cell = 10) {
  if (track._kitNear) return track._kitNear;
  const cells = new Map(), out = { d: 0, k: 0 }, { P, N } = track, diag = cell * Math.SQRT2;
  return (track._kitNear = (x, z) => {
    const i = Math.floor(x / cell), j = Math.floor(z / cell), key = i * 100003 + j; let list = cells.get(key);
    if (!list) { const cx = (i + 0.5) * cell, cz = (j + 0.5) * cell, D = new Float32Array(N); let m = Infinity; for (let k = 0; k < N; k++) { D[k] = Math.hypot(P[k].x - cx, P[k].z - cz); if (D[k] < m) m = D[k]; } list = []; for (let k = 0; k < N; k++) if (D[k] <= m + diag) list.push(k); cells.set(key, list); }
    let b = Infinity; for (const k of list) { const d = (P[k].x - x) ** 2 + (P[k].z - z) ** 2; if (d < b) { b = d; out.k = k; } }
    out.d = Math.sqrt(b); return out;
  });
}

/** metres outside the outer edge of the road strip (the wall): negative on the road or its shoulders */
export function offRoad(K, x, z) { const t = K.ctx.track, n = roadFinder(t)(x, z); return n.d - t.wallD(n.k); }
/** areas nothing is scattered on from now on: lakes, houses, tracks … */
export function keep(K, ...shapes) { K.keeps.push(...shapes); return K; }
export const free = (K, x, z, margin = 1) => offRoad(K, x, z) >= margin && !K.keeps.some((s) => shapeDist(s, x, z) < Math.min(margin, 3));

class Spacer { // minimum distance between spots
  constructor(gap) { this.g = gap; this.m = new Map(); }
  ok(x, z) { const { g, m } = this; if (!g) return true; const i = Math.floor(x / g), j = Math.floor(z / g); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const l = m.get((i + a) * 100003 + j + b); if (l) for (const p of l) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < g * g) return false; } const k = i * 100003 + j; if (!m.has(k)) m.set(k, []); m.get(k).push([x, z]); return true; }
}
/** heading (rotation.y) that turns local +z towards the road */
const facing = (track, k, side) => { const R = track.R[mod(Math.round(k), track.N)]; return Math.atan2(-side * R.x, -side * R.z); };
const finish = (K, s, o) => { s.y = o.y ?? K.height(s.x, s.z); return s; };

/** beside the road, `off` = metres outside the wall (min may be negative: on the shoulder).
 *  n spots; or cluster: { n: per clump, r: radius }; from/to: lap fractions; side: -1 left, 1 right, 0 both; gap: least distance;
 *  face: 'road' | 'along' | null; where(x, z, spot) → chance 0..1 */
export function beside(K, { n = 60, min = 2, max = 30, side = 0, from = 0, to = 1, gap = 0, margin = min, cluster = null, face = null, where = null, power = 1, rng = K.rng, ...o } = {}) {
  const t = K.ctx.track, out = [], sp = new Spacer(gap), v = { x: 0, y: 0, z: 0 }, tries = 10; const span = to > from ? to - from : 1 - from + to;
  const put = (x, z, base) => { if (offRoad(K, x, z) < margin || K.keeps.some((s) => shapeDist(s, x, z) < 0.5)) return false; if (where && rng.next() > where(x, z, base)) return false; if (!sp.ok(x, z)) return false; out.push(finish(K, { ...base, x, z }, o)); return true; };
  const count = cluster ? Math.ceil(n / cluster.n) : n;
  for (let i = 0; i < count; i++) for (let q = 0; q < tries; q++) {
    const p = (from + rng.next() * span) * t.N, k = mod(Math.round(p), t.N), s = side || rng.sign(), off = min + Math.pow(rng.next(), power) * (max - min), pt = t.pointAt(p, s * (t.wallD(k) + off));
    v.x = pt.x; v.z = pt.z; const ry = face === 'road' ? facing(t, k, s) : face === 'along' ? Math.atan2(t.T[k].x, t.T[k].z) : rng.next() * Math.PI * 2, base = { p: k, side: s, off, ry };
    if (!put(v.x, v.z, base)) continue;
    if (cluster) for (let j = 1; j < cluster.n; j++) { const a = rng.next() * Math.PI * 2, r = Math.sqrt(rng.next()) * cluster.r; put(v.x + Math.cos(a) * r, v.z + Math.sin(a) * r, { ...base, ry: face ? ry : rng.next() * Math.PI * 2 }); }
    break;
  }
  return out;
}
/** evenly spaced along the road: lamps, trees of an avenue, flag poles, spectators. off: metres outside the wall */
export function along(K, { every = 20, off = 1.5, side = 0, from = 0, to = 1, face = 'road', jitter = 0, margin = Math.min(off, 0.5), rng = K.rng, ...o } = {}) {
  const t = K.ctx.track, out = [], span = (to > from ? to - from : 1 - from + to) * t.N, step = every / t.step;
  for (let p = 0; p < span - 0.01; p += step) for (const s of side ? [side] : [-1, 1]) {
    const q = from * t.N + p + (jitter ? (rng.next() - 0.5) * jitter / t.step : 0), k = mod(Math.round(q), t.N), pt = t.pointAt(q, s * (t.wallD(k) + off + (jitter ? (rng.next() - 0.5) * jitter * 0.4 : 0)));
    if (offRoad(K, pt.x, pt.z) < margin || K.keeps.some((sh) => shapeDist(sh, pt.x, pt.z) < 0.3)) continue;
    out.push(finish(K, { x: pt.x, z: pt.z, p: k, side: s, off, ry: face === 'road' ? facing(t, k, s) : Math.atan2(t.T[k].x, t.T[k].z) }, o));
  }
  return out;
}
/** inside a shape: n spots or density (per m²) */
export function within(K, shape, { n = null, density = 0.02, gap = 0, margin = 1, edge = 0, where = null, rng = K.rng, ry = null, ...o } = {}) {
  const [x0, z0, x1, z1] = shapeBounds(shape), out = [], sp = new Spacer(gap), A = (x1 - x0) * (z1 - z0), tot = n ? n * 12 : Math.round(A * density);
  for (let i = 0; i < tot && (!n || out.length < n); i++) { const x = x0 + rng.next() * (x1 - x0), z = z0 + rng.next() * (z1 - z0), base = { ry: ry ?? rng.next() * Math.PI * 2 }; if (shapeDist(shape, x, z) > -edge) continue; if (!free(K, x, z, margin)) continue; if (where && rng.next() > where(x, z)) continue; if (!sp.ok(x, z)) continue; out.push(finish(K, { x, z, ...base }, o)); }
  return out;
}
/** all round the course, between rMin and rMax metres beyond the road */
export function around(K, { n = 100, min = 30, max = 250, gap = 0, where = null, cluster = null, rng = K.rng, ...o } = {}) {
  const b = K.ctx.track.bounds(), out = [], sp = new Spacer(gap), x0 = b.min.x - max, z0 = b.min.z - max, w = b.max.x - b.min.x + 2 * max, d = b.max.z - b.min.z + 2 * max;
  const put = (x, z) => { const off = offRoad(K, x, z); if (off < min || off > max || K.keeps.some((s) => shapeDist(s, x, z) < 1) || (where && rng.next() > where(x, z, off)) || !sp.ok(x, z)) return false; out.push(finish(K, { x, z, off, ry: rng.next() * Math.PI * 2 }, o)); return true; };
  for (let i = 0; i < n * 30 && out.length < n; i++) { const x = x0 + rng.next() * w, z = z0 + rng.next() * d; if (!put(x, z)) continue; if (cluster) for (let j = 1; j < cluster.n && out.length < n; j++) { const a = rng.next() * Math.PI * 2, r = Math.sqrt(rng.next()) * cluster.r; put(x + Math.cos(a) * r, z + Math.sin(a) * r); } }
  return out;
}
/** spots along your own line of points, every so many metres; ry looks along it (+ turn) */
export function line(K, path, { every = 5, turn = 0, closed = false, ...o } = {}) {
  const P = closed ? [...path, path[0]] : path, out = []; let left = 0;
  for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, bz - az); for (let s = left; s <= l + 1e-6; s += every) out.push(finish(K, { x: ax + ((bx - ax) * s) / l, z: az + ((bz - az) * s) / l, ry: h + turn }, o)); left = (every - ((l - left) % every)) % every; }
  return out;
}
