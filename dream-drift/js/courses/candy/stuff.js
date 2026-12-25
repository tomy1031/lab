// courses/candy/stuff.js — what this world is made of: sponge, biscuit, wafer, icing, chocolate, sugar, jelly. One material on top of
// the kit's `solid`: own surfaces (sweets.webp), light that seeps through cake and jelly, and a wobble when karts drive past.
import * as THREE from 'three';
import { Shape, solidMaterial, modelParts } from '../../track/kit/index.js';
import { arrayTexture, SURF, SURF_SIZE } from '../../track/kit/core.js';
import { makeRng } from '../../engine/util.js';

const D = 'courses/candy/', SWEETS = ['smooth', 'sponge', 'biscuit', 'waffle', 'icing', 'piping', 'choc', 'sugar', 'cookie', 'shingle', 'weave', 'blocks'];
const SIZE = [2, 1.7, 1.5, 1.6, 3.2, 1.0, 2.4, 0.9, 1.7, 3.4, 0.7, 2.6], KIT = Object.keys(SURF);        // metres one repeat covers
export const STUFF_ASSETS = [D + 'sweets.webp', D + 'billow.webp'];
const sweets = () => arrayTexture('sweets', SWEETS.map((_, i) => ({ path: D + 'sweets.webp', x: (i % 4) * 256, y: Math.floor(i / 4) * 256, w: 256, h: 256 })), 256, false);

/** the eight karts, and where they were a moment ago: what stands beside that stretch wobbles or jumps */
export const wake = { value: Array.from({ length: 8 }, () => new THREE.Vector4(1e5, 1e5, 1e5, 1e5)) };
export function watchKarts(ctx, K) {
  let karts = null;
  K.every((dt) => {
    if (!karts?.length) { const g = ctx.scene.children.find((o) => o.name === 'race'); karts = g ? g.children.filter((o) => o.name === 'kart-root' || o.userData.kart || /^kart/.test(o.name) || o.children.some((c) => c.name === 'visual')) : null; if (!karts?.length) return; }
    const k = 1 - Math.exp(-dt * 0.9);
    wake.value.forEach((w, i) => { const o = karts[i]; if (!o) return; const p = o.position; if (Math.hypot(p.x - w.z, p.z - w.w) > 90) { w.z = p.x; w.w = p.z; } w.x = p.x; w.y = p.z; w.z += (p.x - w.z) * k; w.w += (p.z - w.w) * k; });
  });
}
export const WAKE_GLSL = /* glsl */`
uniform vec4 kWake[8];
float kPassed(vec2 at, float r) { // 1 where a kart is passing right now, fading along the way it has come
  float a = 0.0; for (int i = 0; i < 8; i++) { vec2 b = kWake[i].zw - kWake[i].xy, q = at - kWake[i].xy; float t = clamp(dot(q, b) / max(dot(b, b), 1.0), 0.0, 1.0), d = length(q - b * t) / r; a = max(a, exp(-d * d) * (1.0 - t)); }
  return a; }`;

const FLESH = /* glsl */`
#if NUM_DIR_LIGHTS > 0 || NUM_SUN_LIGHTS > 0
  { float jl = clamp(vSurf.z * 2.0, 0.0, 1.0) * step(vSurf.z, 0.51), nl = dot(geometryNormal, directLight.direction), into = pow(clamp(0.5 - 0.5 * dot(geometryViewDir, directLight.direction), 0.0, 1.0), 2.0);
    float soft = max(0.0, (nl + 0.45) / 1.45) - max(0.0, nl); vec3 C = diffuseColor.rgb, warm = C * C / max(max(C.r, max(C.g, C.b)), 0.05);
    reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * warm * (soft * 0.55 * (1.0 - vSurf.y * 0.5) + jl * (0.35 + 1.5 * into));      // the sun seeps in
    float fr = pow(1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), 2.5);
    reflectedLight.indirectDiffuse *= 1.0 + jl * 0.5; reflectedLight.indirectDiffuse += ambientLightColor * C * jl * fr * 0.8; }
#endif`;
/** wobble: metres round a kart in which things shake (0: never) */
export function sweet(K, { wobble = 0, side = THREE.FrontSide, glow = 1, tri = false, sway = false } = {}) {
  const key = `sweet|${wobble}|${side}|${glow}|${tri}|${sway}`; if (K.mats.has(key)) return K.mats.get(key);
  const m = solidMaterial(K, { side, glow, tri, sway, detail: 1.0001 + wobble * 1e-5 }), was = m.onBeforeCompile, name = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r); sh.uniforms.kSurf = { value: sweets() }; sh.uniforms.kWake = wake; sh.uniforms.kWob = { value: wobble };
    sh.fragmentShader = sh.fragmentShader.replace('float metalnessFactor = vSurf.z;', 'float metalnessFactor = max(0.0, vSurf.z * 2.0 - 1.0);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FLESH);
    if (wobble) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float kWob, kTime;' + WAKE_GLSL).replace('vSurf = aSurf;', /* glsl */`vSurf = aSurf;
      { vec3 o = vec3(0.0);
        #ifdef USE_INSTANCING
          o = instanceMatrix[3].xyz;
        #endif
        float a = kPassed((modelMatrix * vec4(o, 1.0)).xz, kWob), h = max(position.y, 0.0), t = kTime * 11.0 + o.x; // h: higher parts swing farther
        transformed.x += h * (a * 0.13 * sin(t - h * 0.5) + 0.010 * sin(kTime * 1.9 + o.z)); transformed.z += h * (a * 0.10 * cos(t * 0.93 - h * 0.6) + 0.008 * cos(kTime * 1.6 + o.x));
        transformed.y *= 1.0 + a * 0.10 * sin(t * 1.21); transformed.xz *= 1.0 - a * 0.05 * sin(t * 1.21); }`);
  };
  m.customProgramCacheKey = () => name + `|sweet|${wobble > 0}`; K.mats.set(key, m); return m;
}

/** the kit's Shape with our surfaces; jelly 0…1: light goes through it */
export class Form extends Shape {
  add(geo, { surf = 'smooth', uvScale = 1, jelly = 0, metal = 0, ...o } = {}) { const i = Math.max(0, SWEETS.indexOf(surf)); return super.add(geo, { ...o, surf: KIT[i], uvScale: (uvScale * SURF_SIZE[i]) / SIZE[i], metal: metal ? 0.5 + metal * 0.5 : jelly * 0.5 }); }
}

// ---- our own models (tools/blender/courses/candy/*.py): colour with baked shade in _COL, surface in _SURF
const cache = new Map(), c = new THREE.Color();
export function geo(file, node) {
  const key = file + '|' + node; if (cache.has(key)) return cache.get(key);
  const src = modelParts(`${D}${file}.glb`, { node })[0].geo, P = src.attributes.position, N = src.attributes.normal, C = src.attributes._col, S = src.attributes._surf, n = P.count, g = new THREE.BufferGeometry(), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), part = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    c.setRGB(C.getX(i), C.getY(i), C.getZ(i), THREE.SRGBColorSpace); c.toArray(col, i * 3); part[i] = Math.round((1 - C.getW(i)) * 255);
    const nx = N.getX(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(N.getY(i)), az = Math.abs(nz), k = 1 / SIZE[Math.round(S.getX(i) * 255)], x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const [u, v] = ay >= ax && ay >= az ? (ax > az + 0.05 ? [z, -Math.sign(nx) * x * 1.15] : az > 0.05 ? [x, -Math.sign(nz) * z * 1.15] : [x, -z]) : ax > az ? [z, y] : [x, y]; uv[i * 2] = u * k; uv[i * 2 + 1] = -v * k;
  }
  g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSurf', S); g.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); g.setIndex(src.index);
  cache.set(key, g); return g;
}
export const joined = (file, nodes) => nodes.map((n) => geo(file, n));
/** a model with its far version (<node>_far) at some places */
export function put(K, file, node, spots, { near = 70, far = Infinity, wobble = 0, ...o } = {}) { return spots.length ? K.place([geo(file, node), geo(file, node + '_far')], spots, { to: [near, far], name: node, mat: sweet(K, { wobble }), ...o }) : null; }
/** one that moves by itself */
export function mesh(K, file, node, o) { const m = new THREE.Mesh(typeof file === 'string' ? geo(file, node) : file.geometry(), sweet(K, o)); m.castShadow = m.receiveShadow = true; m.name = 'candy-' + (node || 'form'); return m; }
export const rngOf = makeRng;
