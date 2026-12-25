// courses/coral/reef.js — our models (tools/blender/courses/coral) and the material of all living things and rock: vertex colours
// tinted per copy, twelve surfaces laid on from three sides (skin.webp), plants that sway in the swell and lean away from karts.
import * as THREE from 'three';
import { modelParts, solidMaterial } from '../../track/kit/index.js';
import { arrayTexture, SURF_SIZE } from '../../track/kit/core.js';

const DIR = 'courses/coral/', SKIN = DIR + 'skin.webp';
export const FILES = [SKIN, ...['reef', 'wreck', 'temple', 'life'].map((n) => `${DIR}${n}.glb`)];
// metres one picture covers: flat polyps brain stars pores ribs crust marble hide scales grain patina
const TILE = [2, 1.1, 1.9, 1.3, 1.1, 0.9, 4.5, 4, 6, 0.7, 1, 2];
const near = { value: new THREE.Vector4(1e6, 0, 0, 0) }; // the kart in front of the camera and how fast it goes (0…1)

const cache = new Map(), c = new THREE.Color();
/** a node of one of our files as geometry. reef: for reefMaterial (its movement weight goes into aKit); otherwise for the kit's solid material */
export function geo(file, node, reef = true) {
  const key = file + node; if (cache.has(key)) return cache.get(key);
  const src = modelParts(`${DIR}${file}.glb`, { node })[0].geo, P = src.attributes.position, N = src.attributes.normal, C = src.attributes._col, S = src.attributes._surf, n = P.count, g = new THREE.BufferGeometry(), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c.setRGB(C.getX(i), C.getY(i), C.getZ(i), THREE.SRGBColorSpace); c.toArray(col, i * 3); }
  g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(src.index);
  if (reef) {
    const s = new Uint8Array(n * 4), k = new Uint8Array(n * 4); let moves = false;
    for (let i = 0; i < n; i++) { s.set([Math.round(S.getX(i) * 255), Math.round(S.getY(i) * 255), 0, Math.round(S.getW(i) * 255)], i * 4); const v = Math.round(S.getZ(i) * 255); k[i * 4] = v; moves ||= v > 0; }
    g.setAttribute('aSurf', new THREE.BufferAttribute(s, 4, true)); if (moves) g.setAttribute('aKit', new THREE.BufferAttribute(k, 4, true));
  } else {
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)), k = 1 / (SURF_SIZE[Math.round(S.getX(i) * 255)] || 2), x = P.getX(i), y = P.getY(i), z = P.getZ(i), [u, v] = ay >= ax && ay >= az ? [x, -z] : ax > az ? [z, y] : [x, y]; uv[i * 2] = u * k; uv[i * 2 + 1] = v * k; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSurf', S);
  }
  cache.set(key, g); return g;
}

const SWAY = /* glsl */`
uniform vec4 uSway, uKart; // sway: metres at weight 1, speed, waves per metre of height, how far it leans from karts
vec3 seaSway(vec3 at, float y, float k) {
  float ph = dot(at.xz, vec2(0.09, 0.07)), t = kTime * uSway.y, a = sin(t - ph - y * uSway.z), b = sin(t * 0.73 - ph * 1.7 - y * uSway.z * 1.3 + 1.3);
  vec3 w = vec3(kWind.x * a - kWind.y * b * 0.45, 0.0, kWind.y * a + kWind.x * b * 0.45) * uSway.x * k;
  vec2 d = at.xz - uKart.xz; float l = length(d); w.xz += d / max(l, 0.5) * uKart.w * uSway.w * k * (1.0 - smoothstep(2.0, 9.0, l));
  w.y -= dot(w.xz, w.xz) * 0.12; return w;
}`;
/** a giant clam: its upper shell (weight 1) turns about the hinge when a kart comes near */
export const CLAM = {
  name: 'clam', decl: 'float kOpen(vec3 at) { return 0.10 + 0.05 * sin(kTime * 0.9 + at.x) + 0.85 * smoothstep(34.0, 14.0, distance(at.xz, uKart.xz)); }',
  normal: `vec3 kLid = position; { vec3 at = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; float a = kOpen(at) * aKit.x, c = cos(a), s = sin(a); mat2 r = mat2(c, -s, s, c); kLid.yz = r * (kLid.yz - vec2(0.42, -0.55)) + vec2(0.42, -0.55); objectNormal.yz = r * objectNormal.yz; }`,
  pos: 'transformed = kLid;',
};
/** the giant one under the great reef: breathes slowly, whoever comes */
export const OLD_CLAM = { ...CLAM, name: 'oldclam', decl: 'float kOpen(vec3 at) { return 0.62 + 0.30 * sin(kTime * 0.55); }' };
/** sway: metres at the tip; speed; bend: waves along the stem; lean: metres it leans away from a kart; act: a movement of its own (life.js, a clam); through: light shines through */
export function reefMaterial(K, { sway = 0, speed = 0.9, bend = 0.5, lean = 0, act = null, through = 0, glow = 1, side = THREE.FrontSide } = {}) {
  const key = `coral|${sway}|${speed}|${bend}|${lean}|${act?.name}|${through}|${glow}|${side}`; if (K.mats.has(key)) return K.mats.get(key);
  const moves = sway > 0 || !!act, m = solidMaterial(K, { tri: true, sway: moves, cloth: through, side, glow, detail: 1 + (K.mats.size + 1) * 1e-4 }), base = m.onBeforeCompile, name = m.customProgramCacheKey(); // (a detail of its own: a material of its own)
  const cells = Array.from({ length: 12 }, (_, i) => ({ path: SKIN, x: (i % 4) * 256, y: Math.floor(i / 4) * 256, w: 256, h: 256 }));
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    Object.assign(sh.uniforms, { kSurf: { value: arrayTexture('coral-skin', cells, 256, false) }, kTile: { value: TILE }, uSway: { value: new THREE.Vector4(sway, speed, bend, lean) }, uKart: near });
    sh.fragmentShader = sh.fragmentShader.replace('vec3 q = vPs / 3.0;', 'vec3 q = vPs / kTile[int(layer)];').replace('uniform float kGlowS,', 'uniform float kTile[12]; uniform float kGlowS,');
    if (!moves) return;
    if (act) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${act.normal || ''}`);
    sh.vertexShader = sh.vertexShader.replace('vec3 w = kitWind(kAt, aKit.x * sqrt(kS2.y), aKit.z, position); transformed += (w * kIm) / kS2;', act ? act.pos : 'vec3 w = seaSway(kAt, position.y * sqrt(kS2.y), aKit.x * sqrt(kS2.y)); transformed += (w * kIm) / kS2;')
      .replace('void main() {', `${SWAY}\n${act?.decl || ''}\nvoid main() {`);
  };
  m.customProgramCacheKey = () => `${name}|coral|${moves}|${act?.name}`;
  K.mats.set(key, m); return m;
}
/** copies of a coral with their light version from `at` metres on */
export function grow(K, node, spots, { at = 32, far = 130, file = 'reef', cast = true, mat = {}, ...o } = {}) {
  return spots.length ? K.place([geo(file, node), geo(file, node + '_far')], spots, { to: [at, far], mat: mat.isMaterial ? mat : reefMaterial(K, mat), name: 'coral-' + node, cast, ...o }) : null;
}
/** tell the plants where the player's kart is: ahead of the camera (in VR the head sits in the kart) */
export function watchKart(K) {
  const p = new THREE.Vector3(), f = new THREE.Vector3(), old = new THREE.Vector3(1e6, 0, 0);
  K.every((dt, t, cam) => {
    p.copy(cam.position); if (cam.isPerspectiveCamera) { f.set(0, 0, -1).applyQuaternion(cam.quaternion); f.y = 0; if (f.lengthSq() > 1e-6) p.addScaledVector(f.normalize(), 6.5); }
    const v = dt > 1e-4 ? Math.min(1, p.distanceTo(old) / dt / 24) : near.value.w; old.copy(p); near.value.set(p.x, p.y, p.z, near.value.w + (v - near.value.w) * Math.min(1, dt * 3));
  });
  return near.value;
}
grow.geo = geo; grow.mat = reefMaterial;
