// js/gfx/onedraw.js — a headset draws everything twice, and it is the NUMBER of things that costs, not their triangles.
// So a body made of 28 pieces, a hand, a gun: each becomes one thing.
//   fuse(root, key): pieces that still move against each other (one shared material) → one mesh, each piece a bone
//   weld(root, key): pieces that never move against each other → one mesh per material
// Both keep the merged geometry under `key`, so the tenth gun or the tenth figure uploads nothing new.
import * as THREE from 'three';
const cache = new Map(), I = new THREE.Matrix4();

// positions + normals of many geometries, end to end; each: { geo, matrix?, bone? }
function merge(list) {
  let n = 0; const flat = list.map((x) => { const g = x.geo.index ? x.geo.toNonIndexed() : x.geo.clone(); if (x.matrix) g.applyMatrix4(x.matrix); n += g.attributes.position.count; return g; });
  const p = new Float32Array(n * 3), m = new Float32Array(n * 3), b = new Uint8Array(n * 4), w = new Uint8Array(n * 4); let o = 0;
  flat.forEach((g, i) => { const c = g.attributes.position.count; p.set(g.attributes.position.array, o * 3); m.set(g.attributes.normal.array, o * 3); for (let k = 0; k < c; k++) { b[(o + k) * 4] = list[i].bone || 0; w[(o + k) * 4] = 255; } o += c; });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(m, 3));
  if (list[0].bone !== undefined) { out.setAttribute('skinIndex', new THREE.BufferAttribute(b, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); }
  return out;
}

export function fuse(root, key) {
  const parts = []; root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) parts.push(o); });
  if (!cache.has(key)) cache.set(key, merge(parts.map((o, bone) => ({ geo: o.geometry, bone }))));
  const mesh = new THREE.SkinnedMesh(cache.get(key), parts[0].material); for (const o of parts) o.visible = false;   // they go on moving; only the one mesh is drawn
  mesh.bind(new THREE.Skeleton(parts, parts.map(() => I)), I); mesh.frustumCulled = false; root.add(mesh); return mesh;
}

// all of it as one shape, whatever it is made of (for its shadow)
export function solid(root, key) { if (!cache.has(key)) cache.set(key, merge(root.children.filter((o) => o.isMesh && !o.isInstancedMesh).map((o) => { o.updateMatrix(); return { geo: o.geometry, matrix: o.matrix }; }))); return cache.get(key); }

// a fused body and one more thing it carries: the same bones and one more
export function withThing(skin, thing, key) {
  if (!cache.has(key)) { const g = skin.geometry, n = g.attributes.position.count, t = solid(thing, 'solid' + key), m = t.attributes.position.count, p = new Float32Array((n + m) * 3), b = new Uint8Array((n + m) * 4), w = new Uint8Array((n + m) * 4), o = new THREE.BufferGeometry(); p.set(g.attributes.position.array); p.set(t.attributes.position.array, n * 3); b.set(g.attributes.skinIndex.array); w.set(g.attributes.skinWeight.array); for (let i = n; i < n + m; i++) { b[i * 4] = skin.skeleton.bones.length; w[i * 4] = 255; }
    o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('skinIndex', new THREE.BufferAttribute(b, 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); cache.set(key, o); }
  const bones = [...skin.skeleton.bones, thing], mesh = new THREE.SkinnedMesh(cache.get(key), skin.material); mesh.bind(new THREE.Skeleton(bones, bones.map(() => I)), I); return mesh;
}

export function weld(root, key) {
  const still = root.children.filter((o) => o.isMesh && !o.isInstancedMesh && !o.children.length && !Array.isArray(o.material)); if (still.length < 2) return root;
  if (!cache.has(key)) { const by = new Map(); for (const o of still) { o.updateMatrix(); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push({ geo: o.geometry, matrix: o.matrix }); } cache.set(key, [...by].map(([mat, list]) => [merge(list), mat])); }
  root.remove(...still); for (const [geo, mat] of cache.get(key)) root.add(new THREE.Mesh(geo, mat)); return root;
}
