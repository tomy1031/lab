// js/models.js — the Polyfork GLB models (models/, CC BY 4.0) and the one material every planet is drawn with.
//
// Every Polyfork model is a single vertex-coloured mesh set with no textures. When a planet is built:
// - each model's colours are pulled toward that planet's palette (hue, saturation, lightness) — the
//   "colour world" of each star — and copied, so the cached original stays untouched;
// - the parts that glow at night (index.json `night`: a colour and the albedo of those vertices) get a
//   per-vertex glow colour; a glow index picks which lamp switch in `uLamps[]` turns them on;
// - everything that never moves is baked into ONE merged mesh per planet (a handful of draw calls on Quest);
//   moving parts (windmill sails, clock hands …) are kept as separate nodes; people and animals are skinned clones.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map(); // name -> Promise<gltf>
let INDEX = null;

export async function loadIndex() {
  if (!INDEX) INDEX = await (await fetch('models/index.json')).json();
  return INDEX;
}
export const modelInfo = (name) => INDEX && INDEX[name];

export function loadModel(name) {
  if (!cache.has(name)) {
    cache.set(name, loader.loadAsync(`models/${name}.glb`).catch((e) => { console.warn('model failed', name, e.message); cache.delete(name); return null; }));
  }
  return cache.get(name);
}
export const loadModels = (names) => Promise.all(names.map(loadModel));

// ---------- the planet material ----------
// Lambert + vertex colours + fog, plus:
//   glow:    emissive = glowColor (per vertex) × uLamps[glowIdx]   (uLamps[0] = all ordinary night lights)
//   desat:   colours fade toward a grey tint (凪 / smoke) except inside up to 4 "revived" circles on the planet
export function starMaterial(opts = {}) {
  const { sway, ...rest } = opts;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...rest });
  const u = {
    uLamps: { value: new Array(16).fill(0) },
    uDesat: { value: 0 },
    uDesatTint: { value: new THREE.Color(1, 1, 1) },
    uRevive: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, -1)) },
    uTime: { value: 0 }, uWind: { value: 0 },
    uWaterR: { value: 0 }, // > 0: nothing is drawn below this radius (the lake of みずかがみ星)
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 glowColor;
attribute float glowIdx;
uniform float uLamps[16];
uniform float uTime, uWind;
varying vec3 vGlow;
varying vec3 vLocalPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGlow = glowColor * uLamps[int(glowIdx + 0.5)];
#ifdef USE_INSTANCING
  vec3 ip = instanceMatrix[3].xyz;
  ${sway ? 'float sw = uWind * position.y; transformed.x += (sin(uTime * 2.3 + ip.x * 0.35 + ip.z * 0.2) * 0.6 + 0.5) * sw * 0.45; transformed.z += sin(uTime * 1.7 + ip.y * 0.3) * sw * 0.15;' : ''}
  vLocalPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vLocalPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uDesat;
uniform vec3 uDesatTint;
uniform vec4 uRevive[4];
uniform mat4 uPlanetInv;
uniform float uWaterR;
varying vec3 vGlow;
varying vec3 vLocalPos;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uWaterR > 0.0) { if (length((uPlanetInv * vec4(vLocalPos, 1.0)).xyz) < uWaterR) discard; }
if (uDesat > 0.001) {
  vec3 lp = (uPlanetInv * vec4(vLocalPos, 1.0)).xyz;
  float keep = 0.0;
  for (int i = 0; i < 4; i++) {
    if (uRevive[i].w > 0.0) keep = max(keep, 1.0 - smoothstep(uRevive[i].w * 0.75, uRevive[i].w, distance(lp, uRevive[i].xyz)));
  }
  float g = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
  diffuseColor.rgb = mix(diffuseColor.rgb, g * uDesatTint, uDesat * (1.0 - keep));
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vGlow;`);
  };
  u.uPlanetInv = { value: new THREE.Matrix4() };
  m.customProgramCacheKey = () => 'star-mat' + (sway ? '-sway' : '');
  return m;
}

// ---------- colour grading ----------
const _c = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
// grade = { hue: 0..1 target, pull: 0..1, sat: ×, light: ×, tint: THREE.Color mixed in, tintAmt }
export function gradeColor(c, g) {
  if (!g) return c;
  c.getHSL(_hsl);
  if (g.pull) {
    let d = g.hue - _hsl.h;
    d -= Math.round(d);
    _hsl.h = (_hsl.h + d * g.pull * Math.min(1, _hsl.s * 2) + 1) % 1;
  }
  _hsl.s = Math.min(1, _hsl.s * (g.sat ?? 1));
  _hsl.l = Math.min(1, _hsl.l * (g.light ?? 1));
  c.setHSL(_hsl.h, _hsl.s, _hsl.l);
  if (g.tint) c.lerp(g.tint, g.tintAmt ?? 0.15);
  return c;
}

const _albedo = new THREE.Color();
// a geometry with float rgb colour, glowColor, glowIdx — graded and with the night parts marked
function prepGeometry(src, grade, night, glowIdx, extraGlow) {
  const g = src.clone();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const glow = new Float32Array(n * 3);
  const idx = new Float32Array(n).fill(glowIdx);
  const ca = g.attributes.color;
  const nights = night ? Object.values(night).map((p) => ({ albedo: _albedo.set(p.albedo).clone(), color: new THREE.Color(p.color).multiplyScalar(p.intensity ?? 0.6) })) : [];
  for (let i = 0; i < n; i++) {
    if (ca) _c.setRGB(ca.getX(i), ca.getY(i), ca.getZ(i)); else _c.setRGB(0.8, 0.8, 0.8);
    for (const p of nights) {
      const dr = _c.r - p.albedo.r, dg = _c.g - p.albedo.g, db = _c.b - p.albedo.b;
      if (dr * dr + dg * dg + db * db < 0.0025) { glow[i * 3] = p.color.r; glow[i * 3 + 1] = p.color.g; glow[i * 3 + 2] = p.color.b; }
    }
    if (extraGlow) { const e = extraGlow(_c); if (e) { glow[i * 3] = e.r; glow[i * 3 + 1] = e.g; glow[i * 3 + 2] = e.b; } }
    gradeColor(_c, grade);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('glowColor', new THREE.BufferAttribute(glow, 3));
  g.setAttribute('glowIdx', new THREE.BufferAttribute(idx, 1));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'glowColor', 'glowIdx', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k);
  if (!g.index) {
    const ix = new Uint32Array(n);
    for (let i = 0; i < n; i++) ix[i] = i;
    g.setIndex(new THREE.BufferAttribute(ix, 1));
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

// ---------- merging the static parts of a planet ----------
export class MergeBuilder {
  constructor(material) { this.mat = material; this.geos = []; this.prep = new Map(); }
  // the prepared (graded) geometries of a model's meshes, cached per (model, glowIdx)
  _parts(name, grade, glowIdx, keep, extraGlow) {
    const key = name + '|' + glowIdx + '|' + (keep || []).join(',');
    if (this.prep.has(key)) return this.prep.get(key);
    const gltf = cache.get(name)?._v;
    if (!gltf) return null;
    const info = modelInfo(name) || {};
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const base = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    const out = { merged: [], kept: [], base };
    const keepNodes = [];
    for (const k of keep || []) { const nd = scene.getObjectByName(k); if (nd) keepNodes.push(nd); }
    scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh) return;
      let p = o, kept = null;
      while (p) { if (keepNodes.includes(p)) { kept = p; break; } p = p.parent; }
      const geo = prepGeometry(o.geometry, grade, info.night, glowIdx, extraGlow);
      if (kept) out.kept.push({ node: kept, mesh: o, geo });
      else out.merged.push(geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld)));
    });
    this.prep.set(key, out);
    return out;
  }
  // add a model at a placement matrix; returns { kept: { nodeName: Object3D } } for the moving parts
  add(name, matrix, { grade, glowIdx = 0, keep, parent, extraGlow } = {}) {
    const parts = this._parts(name, grade, glowIdx, keep, extraGlow);
    if (!parts) return { kept: {} };
    for (const g of parts.merged) this.geos.push(g.clone().applyMatrix4(matrix));
    const kept = {};
    if (parts.kept.length && parent) {
      // rebuild each kept node as a pivot group placed where it sits in the model
      const byNode = new Map();
      for (const k of parts.kept) {
        if (!byNode.has(k.node)) byNode.set(k.node, []);
        byNode.get(k.node).push(k);
      }
      for (const [node, list] of byNode) {
        const pivot = new THREE.Group();
        pivot.name = node.name;
        const nodeWorld = new THREE.Matrix4().multiplyMatrices(matrix, new THREE.Matrix4().multiplyMatrices(parts.base, node.matrixWorld));
        nodeWorld.decompose(pivot.position, pivot.quaternion, pivot.scale);
        const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
        for (const k of list) {
          const mesh = new THREE.Mesh(k.geo, this.mat);
          new THREE.Matrix4().multiplyMatrices(inv, k.mesh.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale);
          pivot.add(mesh);
        }
        parent.add(pivot);
        kept[node.name] = pivot;
      }
    }
    return { kept };
  }
  addGeometry(geo, matrix) { this.geos.push(matrix ? geo.clone().applyMatrix4(matrix) : geo); }
  build() {
    if (!this.geos.length) return new THREE.Group();
    const g = mergeGeometries(this.geos, false);
    this.geos.length = 0;
    const mesh = new THREE.Mesh(g, this.mat);
    mesh.frustumCulled = false;
    return mesh;
  }
}

// models must be loaded (await loadModels) before MergeBuilder.add; this marks the resolved value
export async function ready(names) {
  const list = await loadModels(names);
  names.forEach((n, i) => { const p = cache.get(n); if (p) p._v = list[i]; });
  return list;
}

// ---------- people and animals ----------
const prepSkinned = new Map();
export function actor(name, { grade, material, key = '' } = {}) {
  const gltf = cache.get(name)?._v;
  if (!gltf) return null;
  const model = skeletonClone(gltf.scene);
  const ck = name + '|' + key;
  if (!prepSkinned.has(ck)) prepSkinned.set(ck, new Map());
  const geos = prepSkinned.get(ck);
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (!geos.has(o.geometry.uuid)) geos.set(o.geometry.uuid, prepGeometry(o.geometry, grade, null, 0));
    o.geometry = geos.get(o.geometry.uuid);
    o.material = material;
  });
  const box = new THREE.Box3().setFromObject(model);
  const root = new THREE.Group();
  model.position.y = -box.min.y;
  root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const clips = gltf.animations || [];
  let current = null;
  const play = (clip, fade = 0.3) => {
    const c = clips.find((x) => x.name === clip) || clips.find((x) => /idle/i.test(x.name)) || clips[0];
    if (!c) return;
    const a = mixer.clipAction(c);
    if (current === a) return;
    a.reset().play();
    if (current) a.crossFadeFrom(current, fade, false);
    current = a;
  };
  play('Idle');
  mixer.setTime(Math.random() * 3);
  return { root, mixer, play, height: box.max.y - box.min.y, name };
}
