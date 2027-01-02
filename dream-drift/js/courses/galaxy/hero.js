// courses/galaxy/hero.js — our own models (tools/blender/courses/galaxy/*.py) for the kit's `solid` material: colour with baked shade in
// _COL (sRGB), surface / gloss / metal / 1 - glow in _SURF. One material for everything that is hard; things that move share one draw call.
import * as THREE from 'three';
import { modelParts, solidMaterial, kitTexture } from '../../track/kit/index.js';
import { SURF_SIZE } from '../../track/kit/core.js';

const cache = new Map(), c = new THREE.Color();
/** phones and VR: fewer of everything */
export const few = (K) => K.q0.name === 'low' || K.q0.name === 'vr';
export function geo(file, node) {
  const key = file + '|' + node; if (cache.has(key)) return cache.get(key);
  const src = modelParts(`courses/galaxy/${file}.glb`, { node })[0]?.geo; if (!src) throw new Error('galaxy: no model ' + key);
  const P = src.attributes.position, N = src.attributes.normal, C = src.attributes._col, S = src.attributes._surf, n = P.count, g = new THREE.BufferGeometry(), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    c.setRGB(C.getX(i), C.getY(i), C.getZ(i), THREE.SRGBColorSpace); c.toArray(col, i * 3);
    const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)), k = 1 / (SURF_SIZE[Math.round(S.getX(i) * 255)] || 2), x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const [u, v] = ay >= ax && ay >= az ? [x, -z] : ax > az ? [z, y] : [x, y]; uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
  }
  g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSurf', S); g.setIndex(src.index);
  cache.set(key, g); return g;
}
/** a model at some places, with its cheaper versions node_far (and node_mid): to = where each one ends (metres) */
export const put = (K, file, node, spots, { to = [80, Infinity], mid = false, ...o } = {}) => K.place([geo(file, node), ...(mid ? [geo(file, node + '_mid')] : []), geo(file, node + '_far')], spots, { to, name: node, ...o });
let count = 0;
/** the solid material with something of its own in the vertex shader: things that swim, wave, hop */
export function moving(K, key, uniforms, vertex, fragment = [], o = {}) {
  const m = solidMaterial(K, { ...o, detail: (o.detail || 1) + ++count * 1e-4 }), base = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => { base(sh); Object.assign(sh.uniforms, uniforms); for (const [at, code] of vertex) sh.vertexShader = sh.vertexShader.replace(at, at + '\n' + code); for (const [at, code] of fragment) sh.fragmentShader = sh.fragmentShader.replace(at, at + '\n' + code); };
  m.customProgramCacheKey = () => `galaxy-${key}|${K.q0.fine}`; return m;
}
/** rock of space: three scales of relief on every side, dust in the hollows, a cool rim where it turns away into the dark */
export function rockMaterial(K, glow = 1) {
  const key = 'galaxy-rock' + glow; if (K.mats.has(key)) return K.mats.get(key);
  const m = moving(K, key, { rN: { value: kitTexture('tex/kit/noise.webp', { srgb: false }) }, rGlow: { value: glow } }, [], [['#include <common>', 'uniform sampler2D rN; uniform float rGlow; float rH = 0.5;'],
    ['#include <color_fragment>', /* glsl */`{ vec3 w = pow(abs(normalize(vNs)), vec3(4.0)); w /= w.x + w.y + w.z;
      #define ROCK(s) (texture2D(rN, vPs.zy * s) * w.x + texture2D(rN, vPs.xz * s) * w.y + texture2D(rN, vPs.xy * s) * w.z)
      float a = ROCK(0.017).r, b = ROCK(0.045).b, c = ROCK(0.19).g; float lod = smoothstep(150.0, 25.0, length(vViewPosition)); rH = a * 0.50 + mix(0.5, b, 0.35 + 0.65 * lod) * 0.20 + mix(0.5, c, lod) * 0.30; float dust = smoothstep(0.42, 0.62, rH); diffuseColor.rgb *= 0.30 + 1.10 * rH * mix(vec3(0.86, 0.90, 1.12), vec3(1.08, 1.0, 0.94), dust); }`],
    ['#include <normal_fragment_maps>', /* glsl */`{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(rH) * r1 + dFdy(rH) * r2); normal = normalize(abs(det) * normal - g * 2.4 * smoothstep(160.0, 20.0, length(vViewPosition))); }`],
    ['#include <emissivemap_fragment>', '{ float f = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.11, 0.27) + vec3(0.16, 0.24, 0.72) * f * 0.42 * rGlow; }']], { tri: true, detail: 0.7 });
  K.mats.set(key, m); return m;
}
export function mesh(K, file, node, mat = null) { const m = new THREE.Mesh(geo(file, node), mat || solidMaterial(K)); m.castShadow = m.receiveShadow = true; m.name = node; return m; }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** a troupe of single models that all move: one draw call, each with its cheaper version beyond `far` metres.
 *  add(node, far) → id; set(id, x, y, z, ry, rx, rz, s) */
export class Actors {
  constructor(K, file, nodes, count, cast = true) {
    const geos = nodes.flatMap((n) => [geo(file, n), geo(file, n + '_far')]), sum = (f) => geos.reduce((a, g) => a + f(g), 0);
    const b = this.mesh = new THREE.BatchedMesh(count, sum((g) => g.attributes.position.count), sum((g) => g.index.count), solidMaterial(K)); b.name = 'actors'; b.castShadow = cast; b.receiveShadow = true; b.frustumCulled = false; b.sortObjects = false;
    this.ids = new Map(nodes.map((n, i) => [n, [b.addGeometry(geos[i * 2]), b.addGeometry(geos[i * 2 + 1])]])); this.of = []; this.k = few(K) ? 0.5 : 1; this.eye = null; K.every((dt, t, cam) => { this.eye = cam.position; }); K.add(b);
  }
  add(node, far = 60) { const g = this.ids.get(node), id = this.mesh.addInstance(g[1]); this.of[id] = { g, far: far * this.k, now: 1 }; return id; }
  set(id, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
    const o = this.of[id], e = this.eye, d = e ? Math.hypot(e.x - x, e.y - y, e.z - z) : 1e9, now = d < o.far * (o.now ? 0.95 : 1.05) ? 0 : 1; if (now !== o.now) { o.now = now; this.mesh.setGeometryIdAt(id, o.g[now]); }
    this.mesh.setMatrixAt(id, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(s)));
  }
}
