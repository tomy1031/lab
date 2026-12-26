// courses/angkor/models.js — the course's own GLBs (tools/blender/courses/angkor) as geometry, and edges of cut stone made on the spot
import * as THREE from 'three';
import { modelParts, joinGeometry } from '../../track/kit/index.js';

const cache = new Map();
/** one mesh of a file as geometry. A node called …half… holds only x >= 0: the other half is its mirror image */
export function geometry(file, node = null) {
  const key = file + '|' + node; if (cache.has(key)) return cache.get(key);
  let g = modelParts(file, { node })[0].geo;
  if (/half/.test(node || '')) {
    const m = g.clone().applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)), i = m.index.clone(); m.setIndex(i);
    for (let k = 0; k < i.count; k += 3) { const t = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, t); }
    g = joinGeometry([g, m]);
  }
  return g;
}

export const BLOCK = 0, CARVED = 0.25, LATERITE = 0.75, PLAIN = 1;
/** a cross-section [[out, y, shade?], …] pushed along [[x, z, y?], …]; `out` points to the right of the way. closed: a ring */
export function edging(profile, path, { closed = false, kind = BLOCK, tone = 0.5, caps = true } = {}) {
  const n = path.length, pos = [], nor = [], col = [], P = (i) => path[(i + n) % n], dir = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  const at = path.map((p, i) => {
    const d0 = closed || i > 0 ? dir(P(i - 1), p) : dir(p, P(i + 1)), d1 = closed || i < n - 1 ? dir(p, P(i + 1)) : d0, r0 = [-d0[1], d0[0]], t = [r0[0] - d1[1], r0[1] + d1[0]], k = Math.max(0.5, t[0] * r0[0] + t[1] * r0[1]);
    return profile.map(([o, y]) => [p[0] + (t[0] / k) * o, (p[2] || 0) + y, p[1] + (t[1] / k) * o]);
  });
  const quad = (a, b, c, d, s0, s1) => { // a, b along the section, c, d the same one step further on
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1;
    for (const [q, s] of [[a, s0], [c, s0], [b, s1], [b, s1], [c, s0], [d, s1]]) { pos.push(...q); nor.push(N[0] / l, N[1] / l, N[2] / l); col.push(s, tone, kind, 1); }
  };
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at[i], b = at[(i + 1) % n]; for (let j = 0; j + 1 < profile.length; j++) quad(a[j], a[j + 1], b[j], b[j + 1], profile[j][2] ?? 1, profile[j + 1][2] ?? 1); }
  if (caps && !closed) for (const e of [0, n - 1]) { // (a section is close to convex: a fan will do)
    const a = at[e], d = e ? dir(path[n - 2], path[n - 1]) : dir(path[1], path[0]);
    for (let j = 1; j + 1 < a.length; j++) for (const q of e ? [a[0], a[j + 1], a[j]] : [a[0], a[j], a[j + 1]]) { pos.push(...q); nor.push(d[0], 0, d[1]); col.push(0.9, tone, kind, 1); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s));
  g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i)); g.computeBoundingSphere(); return g;
}
/** a straight block: middle of its foot, size, turn */
export function block(x, y, z, w, h, d, ry = 0, o = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), a = [x - (c * w) / 2, z + (s * w) / 2], b = [x + (c * w) / 2, z - (s * w) / 2];
  return edging([[d / 2, 0, 0.6], [d / 2, h], [-d / 2, h], [-d / 2, 0, 0.6]], [[a[0], a[1], y], [b[0], b[1], y]], o);
}
