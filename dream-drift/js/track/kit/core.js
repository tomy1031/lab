// track/kit/core.js — what the whole kit stands on: the textures, how much of everything each quality level gets,
// the wind, the two shared materials (leaves, solids) and the pool that draws many copies of a model cheaply:
// it picks a mesh by distance, leaves out what the camera cannot see, and costs one draw call per mesh.
import * as THREE from 'three';
import { has, image, texture } from '../../engine/assets.js';

const T = 'tex/kit/';
export const PATHS = {
  leaves: T + 'leaves.webp', fronds: T + 'fronds.webp', surf: T + 'surf.webp', water: T + 'water_n.webp', noise: T + 'noise.webp',
};
/** per quality: plants = share of grass and small plants, dist = factor on all viewing distances, people = share of a crowd */
export const LEVELS = {
  high: { name: 'high', plants: 1, dist: 1, people: 1, fine: true, soft: 1 },
  mid: { name: 'mid', plants: 0.55, dist: 0.8, people: 0.7, fine: true, soft: 0.7 },
  low: { name: 'low', plants: 0.22, dist: 0.6, people: 0.45, fine: false, soft: 0.4 },
  vr: { name: 'vr', plants: 0.2, dist: 0.6, people: 0.45, fine: false, soft: 0.35 },
};

// ---- textures ------------------------------------------------------------------------------------------------
let blank = null;
const missing = new Set();
export function kitTexture(path, opts) {
  if (has(path)) return texture(path, opts);
  if (!missing.has(path)) { missing.add(path); console.info('kit: not preloaded, using a blank: ' + path); }
  if (!blank) { blank = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.userData.shared = true; blank.needsUpdate = true; }
  return blank;
}

// pictures → one array texture. cells: [{ path, x, y, w, h }] parts of pictures, all resampled to size²
const arrays = new Map();
export function arrayTexture(key, cells, size, srgb) {
  if (arrays.has(key)) return arrays.get(key);
  const data = new Uint8Array(size * size * 4 * cells.length);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d', { willReadFrequently: true });
  cells.forEach((q, i) => {
    if (has(q.path)) { const im = image(q.path); c.drawImage(im, q.x || 0, q.y || 0, q.w || im.width, q.h || im.height, 0, 0, size, size); }
    else { c.fillStyle = srgb ? '#808080' : '#808080'; c.fillRect(0, 0, size, size); }
    data.set(c.getImageData(0, 0, size, size).data, i * size * size * 4);
  });
  const t = new THREE.DataArrayTexture(data, size, size, cells.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.userData.shared = true; t.needsUpdate = true;
  if (cells.every((q) => has(q.path))) arrays.set(key, t); // a stand-in is not kept
  return t;
}

/** surfaces a solid part can have (cells of surf.webp, 4 across): fine relief and stains on top of its own colour */
export const SURF = { smooth: 0, plaster: 1, bark: 2, wood: 3, rock: 4, tiles: 5, brick: 6, concrete: 7, cloth: 8, thatch: 9, sheet: 10, blocks: 11 };
/** metres one repeat of a surface covers */
export const SURF_SIZE = [2, 2.4, 1.2, 1.6, 3, 1.6, 1.6, 3, 0.5, 1.4, 1.2, 2.4];
export const surfTexture = () => arrayTexture('surf', Array.from({ length: 12 }, (_, i) => ({ path: PATHS.surf, x: (i % 4) * 256, y: Math.floor(i / 4) * 256, w: 256, h: 256 })), 256, false);

// ---- shader patches ------------------------------------------------------------------------------------------
const add = (src, at, code) => { if (!src.includes(at)) console.warn('kit: shader chunk missing ' + at); return src.replace(at, at + '\n' + code); };
const swap = (src, at, code) => { if (!src.includes(at)) console.warn('kit: shader chunk missing ' + at); return src.replace(at, code); };

/** wind for anything instanced: moves `transformed` by a world-space push that grows with `amount` */
export const WIND_GLSL = /* glsl */`
uniform float kTime; uniform vec4 kWind; // xy direction, z strength, w how restless
vec3 kitWind(vec3 at, float sway, float flutter, vec3 p) {
  float ph = dot(at.xz, vec2(0.173, 0.119));
  float wave = 0.5 + 0.5 * sin(kTime * 1.1 - dot(at.xz, kWind.xy) * 0.06);
  float g = 0.30 + 0.55 * wave * wave + 0.22 * sin(kTime * 2.1 + ph * 3.0) * kWind.w;
  vec3 w = vec3(kWind.x, 0.0, kWind.y) * (sway * g * kWind.z);
  w.xz += vec2(-kWind.y, kWind.x) * (sway * 0.28 * sin(kTime * 1.7 + ph * 5.0) * kWind.z);
  w += flutter * kWind.z * 0.05 * vec3(sin(kTime * 5.3 + p.y * 2.7 + ph * 9.0), sin(kTime * 6.1 + p.x * 2.9 + ph * 7.0), cos(kTime * 4.7 + p.z * 3.1 + ph * 5.0));
  return w;
}`;
const INST_POS = /* glsl */`
#ifdef USE_INSTANCING
  vec3 kAt = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; mat3 kIm = mat3(instanceMatrix);
#else
  vec3 kAt = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; mat3 kIm = mat3(1.0);
#endif
  vec3 kS2 = vec3(dot(kIm[0], kIm[0]), dot(kIm[1], kIm[1]), dot(kIm[2], kIm[2]));`;

/** onBeforeCompile helper: vertex/fragment edits as [chunk, code, 'swap'?] lists */
export function patch(mat, key, { uniforms = {}, vertex = [], fragment = [] }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    for (const [at, code, how] of vertex) sh.vertexShader = (how ? swap : add)(sh.vertexShader, at, code);
    for (const [at, code, how] of fragment) sh.fragmentShader = (how ? swap : add)(sh.fragmentShader, at, code);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// light that comes through a thin leaf or cloth: from behind, strongest when you look towards the sun
const THROUGH = /* glsl */`
#if NUM_DIR_LIGHTS > 0 || NUM_SUN_LIGHTS > 0
  { float th = kThru * vKit.y;
    float behind = clamp(0.45 - 0.55 * dot(geometryNormal, directLight.direction), 0.0, 1.0);
    float into = pow(clamp(dot(geometryViewDir, -directLight.direction), 0.0, 1.0), 4.0);
    float mx = max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 0.04));
    vec3 thru = diffuseColor.rgb * diffuseColor.rgb / mx * 1.5 + diffuseColor.rgb * 0.25;
    reflectedLight.directDiffuse += directLight.color * thru * RECIPROCAL_PI * th * (0.75 * behind + 1.6 * into); }
#endif`;

/** the leaf material: cut-out cards whose shading follows the crown and not the single card */
export function leafMaterial(K, { atlas = 'leaves', rough = 0.62, through = 0.9, glow = 0, lod = true } = {}) {
  const key = `leaf|${atlas}|${rough}|${through}|${glow}`;
  if (K.mats.has(key)) return K.mats.get(key);
  const m = new THREE.MeshStandardMaterial({ map: kitTexture(PATHS[atlas], { repeat: false, aniso: 4 }), vertexColors: true, roughness: rough, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
  patch(m, 'kit-leaf', {
    uniforms: { kTime: K.U.time, kWind: K.U.wind, kThru: { value: through }, kGlow: { value: glow } },
    vertex: [
      ['#include <common>', 'attribute vec4 aKit; varying vec4 vKit;' + WIND_GLSL],
      ['#include <begin_vertex>', INST_POS + /* glsl */`
        vKit = aKit;
        { vec3 w = kitWind(kAt, aKit.x * sqrt(kS2.y), aKit.z, position); transformed += (w * kIm) / kS2; }`],
    ],
    fragment: [
      ['#include <common>', 'varying vec4 vKit; uniform float kThru, kGlow;'],
      // thin leaves would melt away in the small mip levels: give them their weight back
      ['#include <map_fragment>', /* glsl */`
        { vec4 tx = texture2D(map, vMapUv);
          vec2 dx = dFdx(vMapUv) * 1024.0, dy = dFdy(vMapUv) * 1024.0;
          float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
          tx.a = vKit.y > 0.02 ? clamp(tx.a * (1.0 + lod * 0.17), 0.0, 1.0) : 1.0;
          vec3 v = tx.rgb * 2.2; // the picture is neutral, its middle is 1: more bite between lit leaves and the gaps
          diffuseColor.rgb *= mix(v, v * v, 0.75 / (1.0 + lod * 0.35)); diffuseColor.a *= tx.a; }`, true],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, roughness, step(0.02, vKit.y));', true],
      ['#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;', true],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vKit.w * kGlow;'],
      ['#include <lights_fragment_end>', THROUGH],
    ],
  });
  K.mats.set(key, m);
  return m;
}

/** the material of everything solid the kit builds: vertex colours, a surface out of SURF, gloss, metal and glow per vertex.
 *  Works on any geometry with vertex colours: without aSurf (surface, gloss, metal, 1 - glow) a part is plain and matt. */
export function solidMaterial(K, { tri = false, glow = 1, sway = false, side = THREE.FrontSide, detail = 1, cloth = 0 } = {}) {
  const fine = K.q0.fine;
  const key = `solid|${tri}|${glow}|${sway}|${side}|${detail}|${cloth}|${fine}`;
  if (K.mats.has(key)) return K.mats.get(key);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side });
  m.defines = { ...m.defines, ...(tri ? { KIT_TRI: '' } : {}), ...(fine ? { KIT_FINE: '' } : {}), ...(sway ? { KIT_SWAY: '' } : {}) };
  patch(m, `kit-solid|${tri}|${fine}|${sway}|${!!cloth}`, {
    uniforms: { kTime: K.U.time, kWind: K.U.wind, kSurf: { value: surfTexture() }, kGlowS: { value: glow }, kDetail: { value: detail }, kThru: { value: cloth } },
    vertex: [
      ['#include <common>', 'attribute vec4 aSurf; attribute vec2 uv; varying vec4 vSurf; varying vec3 vPs; varying vec3 vNs;\n#ifdef KIT_SWAY\nattribute vec4 aKit;' + WIND_GLSL + '\n#endif'],
      ['#include <begin_vertex>', /* glsl */`
        vSurf = aSurf;
        #ifdef KIT_TRI
          { mat3 k3 = mat3(1.0);
          #ifdef USE_INSTANCING
            k3 = mat3(instanceMatrix);
          #endif
          vPs = vec3(length(k3[0]), length(k3[1]), length(k3[2])) * position; vNs = normal; }
        #else
          vPs = vec3(uv, 0.0); vNs = vec3(0.0, 0.0, 1.0);
        #endif
        #ifdef KIT_SWAY
          ` + INST_POS + /* glsl */`
          { vec3 w = kitWind(kAt, aKit.x * sqrt(kS2.y), aKit.z, position); transformed += (w * kIm) / kS2; }
        #endif`],
    ],
    fragment: [
      ['#include <common>', /* glsl */`
        precision highp sampler2DArray;
        varying vec4 vSurf; varying vec3 vPs; varying vec3 vNs; uniform sampler2DArray kSurf; uniform float kGlowS, kDetail, kThru;
        vec4 vKit = vec4(0.0, 1.0, 0.0, 0.0); vec3 kDet = vec3(0.5);
        mat3 kitFrame(vec3 eye, vec3 n, vec2 uv) { // tangent frame from the screen derivatives (as three does for normal maps)
          vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
          vec3 a = cross(q1, n), b = cross(n, q0); vec3 t = a * s0.x + b * s1.x, bt = a * s0.y + b * s1.y;
          float d = max(dot(t, t), dot(bt, bt)); float k = d == 0.0 ? 0.0 : inversesqrt(d); return mat3(t * k, bt * k, n); }`],
      ['#include <color_fragment>', /* glsl */`
        { float layer = floor(vSurf.x * 255.0 + 0.5);
          #ifdef KIT_TRI
            vec3 bw = pow(abs(normalize(vNs)), vec3(5.0)); bw /= bw.x + bw.y + bw.z; vec3 q = vPs / 3.0;
            kDet = texture(kSurf, vec3(q.zy, layer)).xyz * bw.x + texture(kSurf, vec3(q.xz, layer)).xyz * bw.y + texture(kSurf, vec3(q.xy, layer)).xyz * bw.z;
          #else
            if (layer > 0.5) kDet = texture(kSurf, vec3(vPs.xy, layer)).xyz;
          #endif
          diffuseColor.rgb *= mix(1.0, 0.42 + kDet.z * 1.16, kDetail); }`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(0.9 - 0.86 * vSurf.y + (0.5 - kDet.z) * 0.25, 0.05, 1.0);', true],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;', true],
      ['#include <normal_fragment_maps>', /* glsl */`
        #ifdef KIT_FINE
          { vec2 dn = (kDet.xy * 2.0 - 1.0) * kDetail;
          #ifdef KIT_TRI
            normal = normalize(normal + (viewMatrix * vec4(dn.x, 0.0, dn.y, 0.0)).xyz * 0.6);
          #else
            if (dot(dn, dn) > 1e-4) normal = normalize(kitFrame(-vViewPosition, normal, vPs.xy) * vec3(dn, sqrt(max(0.05, 1.0 - dot(dn, dn)))));
          #endif
          }
        #endif`],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * (1.0 - vSurf.w) * 3.0 * kGlowS;'],
      ...(cloth ? [['#include <lights_fragment_end>', THROUGH]] : []),
    ],
  });
  K.mats.set(key, m);
  return m;
}

// ---- the pool ------------------------------------------------------------------------------------------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();

/** many copies of one model. lods: [{ to: metres, parts: [{ geo, mat, cast, receive, tint }] }], nearest first; the last
 *  one may go on for ever (to: Infinity). items: { x, y, z, s?, ry?, rx?, rz?, c?, data? }. radius: of the model at s = 1. */
export class Pool {
  constructor(K, { name = 'pool', lods, items, radius = 5, height = 0, thin = false, keep = 38, attrs = null }) {
    this.K = K; this.name = name; this.keep = keep; this.thin = thin;
    const n = this.n = items.length;
    this.mats = new Float32Array(n * 16); this.cols = new Float32Array(n * 3); this.pos = new Float32Array(n * 4);
    this.attrs = attrs && Object.entries(attrs).map(([k, { size, get }]) => ({ k, size, src: new Float32Array(n * size), get }));
    items.forEach((it, i) => {
      const s = it.s ?? 1; if (Array.isArray(s)) _s.fromArray(s); else _s.setScalar(s);
      _m.compose(_p.set(it.x, it.y, it.z), _q.setFromEuler(_e.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ')), _s).toArray(this.mats, i * 16);
      if (it.c === undefined) _c.setRGB(1, 1, 1); else if (it.c.isColor) _c.copy(it.c); else _c.set(it.c);
      _c.toArray(this.cols, i * 3);
      const big = Math.max(_s.x, _s.y, _s.z);
      this.pos.set([it.x, it.y + height * _s.y * 0.5, it.z, radius * big], i * 4);
      if (this.attrs) for (const a of this.attrs) a.src.set(a.get(it, i), i * a.size);
    });
    this.lods = lods.map((L, li) => {
      const cap = Math.max(1, n), mat = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16), col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      mat.setUsage(THREE.DynamicDrawUsage); col.setUsage(THREE.DynamicDrawUsage);
      const extra = this.attrs ? this.attrs.map((a) => { const at = new THREE.InstancedBufferAttribute(new Float32Array(cap * a.size), a.size); at.setUsage(THREE.DynamicDrawUsage); return at; }) : null;
      const meshes = L.parts.map((p) => {
        let geo = p.geo;
        if (extra) { geo = p.geo.clone(); this.attrs.forEach((a, i) => geo.setAttribute(a.k, extra[i])); }
        const m = new THREE.InstancedMesh(geo, p.mat, 1);
        m.instanceMatrix = mat; if (p.tint !== false) m.instanceColor = col;
        m.count = 0; m.frustumCulled = false; m.castShadow = p.cast ?? L.cast ?? false; m.receiveShadow = p.receive ?? L.receive ?? true;
        if (p.depth) m.customDepthMaterial = p.depth;
        m.name = `kit-${name}-${li}`; m.matrixAutoUpdate = false;
        K.group.add(m);
        return m;
      });
      return { to: L.to ?? Infinity, meshes, mat, col, extra, list: new Int32Array(cap), count: 0, old: new Int32Array(cap).fill(-1), oldCount: 0 };
    });
    this.lodOf = new Int8Array(n).fill(-1);
    K.pools.push(this);
  }

  /** choose what is drawn, for a view { x, y, z, fx, fy, fz, cos } (cos < -1: every direction) */
  update(v) {
    const { pos, lods, lodOf } = this, L = lods.length, near2 = this.keep * this.keep, k = this.K.q.dist;
    const share = this.thin === true ? this.K.q.plants : this.thin === 'people' ? this.K.q.people : 1;
    const lim = lods.map((l) => l.to * k);
    for (const l of lods) l.count = 0;
    for (let i = 0; i < this.n; i++) {
      if (share < 1 && ((i * 0.618034) % 1) > share) continue;
      const o = i * 4, dx = pos[o] - v.x, dy = pos[o + 1] - v.y, dz = pos[o + 2] - v.z, r = pos[o + 3], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > near2) { const f = dx * v.fx + dy * v.fy + dz * v.fz + r * 1.35; if (f < 0 ? v.cos >= -1 : f * f < d2 * v.cos * v.cos && v.cos > 0) continue; }
      const d = Math.sqrt(d2), was = lodOf[i];
      let j = 0;
      while (j < L && d > lim[j] * (was === j ? 1.06 : 1)) j++; // a little stickiness, so nothing flips back and forth
      lodOf[i] = j;
      if (j < L) { const l = lods[j]; l.list[l.count++] = i; }
    }
    for (const l of lods) {
      let same = l.count === l.oldCount;
      for (let i = 0; same && i < l.count; i++) same = l.list[i] === l.old[i];
      if (same) continue;
      const M = l.mat.array, C = l.col.array;
      for (let i = 0; i < l.count; i++) {
        const j = l.list[i];
        for (let q = 0, a = i * 16, b = j * 16; q < 16; q++) M[a + q] = this.mats[b + q];
        C[i * 3] = this.cols[j * 3]; C[i * 3 + 1] = this.cols[j * 3 + 1]; C[i * 3 + 2] = this.cols[j * 3 + 2];
        if (l.extra) l.extra.forEach((at, x) => { const { size, src } = this.attrs[x]; for (let q = 0; q < size; q++) at.array[i * size + q] = src[j * size + q]; });
      }
      const up = (at, size) => { at.clearUpdateRanges(); at.addUpdateRange(0, l.count * size); at.needsUpdate = true; };
      up(l.mat, 16); up(l.col, 3); if (l.extra) l.extra.forEach((at, x) => up(at, this.attrs[x].size));
      l.old.set(l.list.subarray(0, l.count)); l.oldCount = l.count;
      for (const m of l.meshes) { m.count = l.count; m.visible = l.count > 0; }
    }
  }
}

// ---- one kit per course --------------------------------------------------------------------------------------
export class Kit {
  constructor(ctx) {
    this.ctx = ctx; this.q0 = this.q = LEVELS[ctx.quality] || LEVELS.high;
    this.U = { time: { value: 0 }, wind: { value: new THREE.Vector4(0.8, 0.6, 1, 1) } };
    this.mats = new Map(); this.pools = []; this.tick = []; this.keeps = []; this.rng = ctx.rng;
    this.group = new THREE.Group(); this.group.name = 'kit'; ctx.add(this.group);
    this.view = { x: 1e9, y: 0, z: 0, fx: 0, fy: 0, fz: -1, cos: -2 }; this._f = new THREE.Vector3(); this.dirty = true;
    this.ground = null; // height(x, z), set by terrain() or setGround()
    ctx.onUpdate((dt, t, cam) => this.update(dt, t, cam));
    ctx.onQuality((q) => { this.q = LEVELS[q] || LEVELS.high; this.dirty = true; for (const f of this.tick) f.quality?.(this.q); });
  }

  /** fn(dt, t, camera) every frame; fn.quality(level) when the quality changes */
  every(fn) { this.tick.push(fn); return fn; }
  add(o) { this.group.add(o); return o; }
  setWind({ dir = null, strength = 1, gusts = 1 } = {}) { const w = this.U.wind.value; if (dir) { const l = Math.hypot(...dir) || 1; w.x = dir[0] / l; w.y = dir[1] / l; } w.z = strength; w.w = gusts; return this; }

  update(dt, t, cam) {
    this.U.time.value = t % 3600;
    const v = this.view, p = cam.position;
    let fx = 0, fy = 0, fz = 0, cos = -2;
    if (cam.quaternion && cam.isPerspectiveCamera) { // in VR only the head's place is known: draw all round
      const f = this._f.set(0, 0, -1).applyQuaternion(cam.quaternion); fx = f.x; fy = f.y; fz = f.z;
      const tv = Math.tan((cam.fov * Math.PI) / 360); cos = Math.cos(Math.atan(tv * Math.hypot(1, cam.aspect)) + 0.13);
    }
    const moved = (p.x - v.x) ** 2 + (p.y - v.y) ** 2 + (p.z - v.z) ** 2;
    if (this.dirty || moved > 0.8 || fx * v.fx + fy * v.fy + fz * v.fz < 0.9994 || Math.abs(cos - v.cos) > 0.02) {
      v.x = p.x; v.y = p.y; v.z = p.z; v.fx = fx; v.fy = fy; v.fz = fz; v.cos = cos; this.dirty = false;
      for (const q of this.pools) q.update(v);
    }
    for (const f of this.tick) f(dt, t, cam, v);
  }
}
