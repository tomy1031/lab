// track/kit/model.js — many copies of anything: GLB files, Shapes, bare geometry; and joining static things into few draws.
import * as THREE from 'three';
import { model, has } from '../../engine/assets.js';
import { Pool, solidMaterial } from './core.js';
import { Shape } from './shape.js';

const plain = (a) => { // packed files store small integers: back to floats before a matrix is applied
  if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) return a.clone();
  const o = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let q = 0; q < a.itemSize; q++) o[i * a.itemSize + q] = a.getComponent(i, q); return new THREE.BufferAttribute(o, a.itemSize);
};
function baked(geo, matrix) {
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) if (!/^skin/.test(k)) g.setAttribute(k, k === 'position' || k === 'normal' || k === 'tangent' ? plain(a) : a);
  if (geo.index) g.setIndex(geo.index); if (matrix) g.applyMatrix4(matrix); if (!g.attributes.normal) g.computeVertexNormals(); return g;
}
/** the meshes of a GLB as [{ geo, mat }], placed as in the file. node: only this object (name or list); recolor(material) → material */
export function modelParts(path, { node = null, recolor = null } = {}) {
  const root = model(path).scene, out = []; root.updateMatrixWorld(true); const only = node && [].concat(node);
  const inv = new THREE.Matrix4(); const walk = (o, on) => { on = on || !only || only.includes(o.name); if (on && o.isMesh && o.visible) out.push({ geo: baked(o.geometry, inv.copy(o.matrixWorld)), mat: recolor ? recolor(o.material) || o.material : o.material }); for (const c of o.children) walk(c, on); }; walk(root, false);
  const by = new Map(); for (const p of out) { if (!by.has(p.mat)) by.set(p.mat, []); by.get(p.mat).push(p.geo); }
  return [...by].map(([mat, list]) => ({ mat, geo: list.length > 1 ? joinGeometry(list) : list[0] }));
}
/** put a GLB (path under assets/, preloaded) at placements [{ x, y?, z, ry?, s?, c? }].
 *  far: metres after which it is not drawn; lods: [{ path?, node?, to }] cheaper versions; node, recolor: see modelParts; cast, receive, tint */
export function placeModel(K, path, placements, { far = Infinity, lods = null, node = null, recolor = null, cast = true, receive = true, tint = true, keep = 38, sink = 0, thin = false } = {}) {
  if (!has(path)) { console.warn('kit.model: not preloaded: ' + path); return null; }
  const list = lods ? lods.map((l) => ({ to: l.to ?? far, cast: l.cast ?? cast, receive, parts: modelParts(l.path || path, { node: l.node ?? node, recolor }) })) : [{ to: far, cast, receive, parts: modelParts(path, { node, recolor }) }];
  return pool(K, list, placements, { keep, sink, name: path.split('/').pop(), thin, tint });
}
function pool(K, lods, placements, { keep, sink = 0, name, thin, tint = true, attrs = null }) {
  let r = 0, h = 0; for (const p of lods[0].parts) { p.geo.computeBoundingBox(); const b = p.geo.boundingBox; r = Math.max(r, Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z), (b.max.y - b.min.y) / 2)); h = Math.max(h, b.max.y + b.min.y); }
  if (!tint) for (const l of lods) for (const p of l.parts) p.tint = false;
  const items = placements.map((p) => ({ ...p, y: (p.y ?? K.height(p.x, p.z)) - sink })); return new Pool(K, { name, lods, items, radius: r, height: h, keep, thin, attrs });
}
/** the same for a Shape or a geometry (or [near, …, far] of them with `to` distances) */
export function place(K, what, placements, { to = null, far = Infinity, mat = null, cast = true, receive = true, keep = 38, sink = 0, name = 'thing', thin = false, tint = true, sway = false, glow = 1, attrs = null } = {}) {
  const list = Array.isArray(what) ? what : [what], ends = to || list.map((_, i) => (i === list.length - 1 ? far : 40 * (i + 1)));
  const lods = list.map((w, i) => { const g = w instanceof Shape ? w.geometry() : w; return { to: ends[i], cast: cast && i === 0, receive, parts: [{ geo: g, mat: mat || solidMaterial(K, { glow, sway: sway || !!g.attributes.aKit }) }] }; });
  return pool(K, lods, placements, { keep, sink, name, thin, tint, attrs });
}

/** geometries with the same attributes → one */
export function joinGeometry(list) {
  const names = Object.keys(list[0].attributes).filter((k) => list.every((g) => g.attributes[k])), out = new THREE.BufferGeometry(), idx = []; let base = 0, total = 0; for (const g of list) total += g.attributes.position.count;
  for (const k of names) { const a0 = list[0].attributes[k], same = list.every((g) => g.attributes[k].array.constructor === a0.array.constructor && g.attributes[k].normalized === a0.normalized && !g.attributes[k].isInterleavedBufferAttribute), n = a0.itemSize, A = new (same ? a0.array.constructor : Float32Array)(total * n); let o = 0; for (const g of list) { const a = g.attributes[k]; if (same) A.set(a.array.subarray(0, a.count * n), o); else for (let i = 0; i < a.count; i++) for (let q = 0; q < n; q++) A[o + i * n + q] = a.getComponent(i, q); o += a.count * n; } out.setAttribute(k, new THREE.BufferAttribute(A, n, same && a0.normalized)); }
  for (const g of list) { const n = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base); else for (let i = 0; i < n; i++) idx.push(i + base); base += n; }
  out.setIndex(idx); return out;
}
/** join static things into one mesh per material (and per square of `cell` metres, so what is behind you is not drawn).
 *  list: Object3D (whole trees of meshes, with their transforms) | Shape | { shape | geo, mat?, at?: {x,y,z,ry,s} } */
export function merge(K, list, { cast = true, receive = true, cell = 0, mat = null, name = 'merged' } = {}) {
  const by = new Map(), box = new THREE.Vector3(), put = (geo, m) => { let key = m.uuid; if (cell) { geo.computeBoundingBox(); geo.boundingBox.getCenter(box); key += `|${Math.floor(box.x / cell)}|${Math.floor(box.z / cell)}`; } if (!by.has(key)) by.set(key, { m, l: [] }); by.get(key).l.push(geo); };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const it of [].concat(list)) {
    if (it.isObject3D) { it.updateMatrixWorld(true); it.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) put(baked(o.geometry, o.matrixWorld), Array.isArray(o.material) ? o.material[0] : o.material); }); continue; }
    const src = it instanceof Shape ? { shape: it } : it, g = src.shape ? src.shape.geometry() : src.geo, a = src.at || {}, s = a.s ?? 1; put(baked(g, M.compose(new THREE.Vector3(a.x || 0, a.y ?? (src.at ? K.height(a.x || 0, a.z || 0) : 0), a.z || 0), q.setFromEuler(e.set(a.rx || 0, a.ry || 0, a.rz || 0, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s))), src.mat || mat || solidMaterial(K, { sway: !!g.attributes.aKit }));
  }
  const out = new THREE.Group(); out.name = 'kit-' + name;
  for (const { m, l } of by.values()) { const g = l.length > 1 ? joinGeometry(l) : l[0]; g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = receive; mesh.matrixAutoUpdate = false; out.add(mesh); }
  return K.add(out);
}
