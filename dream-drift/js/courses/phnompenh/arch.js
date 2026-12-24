// courses/phnompenh/arch.js — buildings made in Blender (tools/blender/courses/phnompenh): one mesh each, coloured per vertex
// with the shade already baked in, no pictures of its own. The names of their materials say what the surface is
// ("tiles|0.3|0|0" = SURF name | gloss | metal | glow), so all of them share the kit's solid material and one draw call each.
import * as THREE from 'three';
import { has } from '../../engine/assets.js';

const cache = new Map(), U = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Matrix4();
const SIZE = [2, 2.4, 1.2, 1.6, 3, 1.6, 1.6, 3, 0.5, 1.4, 1.2, 2.4]; // metres a surface of the kit repeats after, in the order of SURF
function part({ geo, mat }, SURF) {
  const [name, gloss = 0, metal = 0, glow = 0] = mat.name.split('|'), layer = SURF[name] ?? 0, m = SIZE[layer], pos = geo.attributes.position, nor = geo.attributes.normal, c = geo.attributes.color, n = pos.count;
  const uv = new Float32Array(n * 2), s = new Uint8Array(n * 4), k = new Float32Array(n * 3).fill(1);
  for (let i = 0; i < n; i++) { // laid along the slope: rows of tiles follow the eaves
    N.fromBufferAttribute(nor, i); P.fromBufferAttribute(pos, i); T.crossVectors(U, N); if (T.lengthSq() < 1e-3) T.set(1, 0, 0); else if (Math.abs(T.x) > Math.abs(T.z)) T.set(Math.sign(T.x), 0, 0); else T.set(0, 0, Math.sign(T.z));
    B.crossVectors(N, T); uv[i * 2] = P.dot(T) / m; uv[i * 2 + 1] = P.dot(B) / m; s.set([layer, gloss * 255, metal * 255, 255 - glow * 255], i * 4); if (c) k.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSurf', new THREE.BufferAttribute(s, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.setIndex(geo.index); return g;
}
// a file holds one half ('_m') or one part of n ('_tn') of whatever is symmetric
const COPY = { '': [M.clone()], _m: [M.clone(), new THREE.Matrix4().makeScale(-1, 1, 1)], ...Object.fromEntries([4, 5, 8].map((n) => ['_t' + n, Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeRotationY((i / n) * Math.PI * 2))])) };
/** node of a file as one geometry for kit.solid(); null while the file is missing */
export function arch(kit, path, node) {
  const key = path + '|' + node; if (cache.has(key)) return cache.get(key);
  if (!has(path)) { console.warn('phnompenh: not loaded: ' + path); return null; }
  const list = Object.entries(COPY).flatMap(([tag, mats]) => kit.modelParts(path, { node: node + tag }).map((p) => part(p, kit.SURF)).flatMap((g) => mats.map((m, i) => {
    if (!i) return g; const q = g.clone().applyMatrix4(m); if (m.determinant() < 0) { const x = q.index.array; for (let j = 0; j < x.length; j += 3) { const t = x[j]; x[j] = x[j + 1]; x[j + 1] = t; } } return q; })));
  const g = kit.joinGeometry(list); g.computeBoundingSphere(); cache.set(key, g); return g;
}
/** set a building out. lods: [[node, metres], …] nearest first (the last one goes on for ever unless it has a distance) */
export function build(K, kit, path, spots, { lods = [['near', 90], ['far', Infinity]], ...o } = {}) {
  const g = lods.map(([n]) => arch(kit, path, n)); if (g.some((q) => !q)) return null;
  return K.place(g, spots, { to: lods.map(([, d]) => d), name: 'pp-' + path.split('/').pop().replace('.glb', ''), keep: 60, ...o });
}
/** The kit's solid material declares `uv`, which three.js has already declared, and then its shader does not compile. The second
 *  declaration is taken out here, for this course only, until the kit itself is mended; after that this finds nothing to change. */
export function mendSolid(K) {
  const set = K.mats.set.bind(K.mats);
  K.mats.set = (key, m) => {
    if (String(key).startsWith('solid|')) {
      const compile = m.onBeforeCompile, name = m.customProgramCacheKey();
      m.onBeforeCompile = (sh, r) => { compile.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('attribute vec4 aSurf; attribute vec2 uv;', 'attribute vec4 aSurf;'); };
      m.customProgramCacheKey = () => name + '|pp';
    }
    return set(key, m);
  };
}
