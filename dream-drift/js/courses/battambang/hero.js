// courses/battambang/hero.js — our own models (tools/blender/courses/battambang/*.py) as geometry for the kit's `solid` material:
// colour with baked shade in _COL (sRGB), surface / gloss / metal / glow in _SURF, the surface's coordinates worked out here.
import * as THREE from 'three';
import { modelParts, solidMaterial } from '../../track/kit/index.js';
import { SURF_SIZE } from '../../track/kit/core.js';

const cache = new Map(), c = new THREE.Color();
export function heroGeo(file, node) {
  const key = file + '|' + node; if (cache.has(key)) return cache.get(key);
  const src = modelParts(`courses/battambang/${file}.glb`, { node })[0].geo, P = src.attributes.position, N = src.attributes.normal, C = src.attributes._col, S = src.attributes._surf, n = P.count, g = new THREE.BufferGeometry(), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    c.setRGB(C.getX(i), C.getY(i), C.getZ(i), THREE.SRGBColorSpace); c.toArray(col, i * 3);
    const nx = N.getX(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(N.getY(i)), az = Math.abs(nz), k = 1 / (SURF_SIZE[Math.round(S.getX(i) * 255)] || 2), x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const [u, v] = ay >= ax && ay >= az ? (ax > az + 0.05 ? [z, -Math.sign(nx) * x * 1.15] : az > 0.05 ? [x, -Math.sign(nz) * z * 1.15] : [x, -z]) : ax > az ? [z, y] : [x, y]; uv[i * 2] = u * k; uv[i * 2 + 1] = v * k; // rows of tiles run along the eaves
  }
  g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSurf', S); g.setIndex(src.index);
  cache.set(key, g); return g;
}
/** a model with its far version at some places */
export function hero(K, file, node, spots, { near = 70, far = Infinity, ...o } = {}) { return K.place([heroGeo(file, node), heroGeo(file, node + '_far')], spots, { to: [near, far], name: node, ...o }); }
/** one that moves by itself */
export function heroMesh(K, file, node) { const m = new THREE.Mesh(heroGeo(file, node), solidMaterial(K)); m.castShadow = m.receiveShadow = true; m.name = node; return m; }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** a troupe of single models that all move: ONE draw call. add(node) → id; set(id, x, y, z, ry, rx, rz, s); show(id, on) */
export class Actors {
  constructor(K, file, nodes, count) {
    const geos = nodes.map((n) => heroGeo(file, n)), sum = (f) => geos.reduce((a, g) => a + f(g), 0);
    this.mesh = new THREE.BatchedMesh(count, sum((g) => g.attributes.position.count), sum((g) => g.index.count), solidMaterial(K)); this.mesh.name = 'actors'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.sortObjects = false;
    this.ids = new Map(nodes.map((n, i) => [n, this.mesh.addGeometry(geos[i])])); K.add(this.mesh);
  }
  add(node) { return this.mesh.addInstance(this.ids.get(node)); }
  set(id, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) { this.mesh.setMatrixAt(id, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(s))); }
  show(id, on) { this.mesh.setVisibleAt(id, on); }
}

/** the shared solid material declares `uv` twice and does not compile until the kit's fix is published: harmless afterwards */
export function mendSolid(K) {
  const set = K.mats.set.bind(K.mats);
  K.mats.set = (key, m) => {
    if (String(key).startsWith('solid|')) { const f = m.onBeforeCompile, name = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('attribute vec4 aSurf; attribute vec2 uv;', 'attribute vec4 aSurf;'); }; m.customProgramCacheKey = () => name + '|bb'; }
    return set(key, m);
  };
}
