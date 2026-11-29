// js/gfx/materials.js — toon materials that all share uStill (the cold of stillness), the outline shell,
// and the 金継ぎ (kintsugi) shader: Voronoi cracks that spread with uCrack and glow gold.
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { toonRamp } from './textures.js';

export const shared = {
  uStill: { value: 0 },        // 0 moving … 1 frozen
  uClock: { value: 0 },        // real seconds (shimmer)
};
const ramp = toonRamp();
const geppaku = new THREE.Color(COLORS.geppaku);

const STILL_GLSL = `
  {
    vec3 c = gl_FragColor.rgb;
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, vec3(l), 0.40 * uStill);
    c = mix(c, uGeppaku * (0.35 + l), 0.35 * uStill);
    gl_FragColor.rgb = c;
  }
`;

// add the stillness tint to any built-in material
export function stillify(mat, extra) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    sh.uniforms.uStill = shared.uStill;
    sh.uniforms.uGeppaku = { value: geppaku };
    sh.fragmentShader = 'uniform float uStill;\nuniform vec3 uGeppaku;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + STILL_GLSL);
    if (extra) extra(sh, r);
    if (prev) prev(sh, r);
  };
  mat.customProgramCacheKey = () => 'still' + (extra ? extra.key || 'x' : '');
  return mat;
}

export function toon(color, opts = {}) {
  return stillify(new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...opts }));
}

export function basic(color, opts = {}) {
  return stillify(new THREE.MeshBasicMaterial({ color, ...opts }));
}

// a back-face shell 6 mm larger, in washi light: dark bodies stand out on the dark room
export function outlineMaterial(color = COLORS.washi, thickness = 0.006) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uThick = { value: thickness };
    sh.vertexShader = 'uniform float uThick;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * uThick;');
  };
  m.customProgramCacheKey = () => 'outline' + thickness;
  return m;
}

const KINTSUGI_VERT_HEAD = 'varying vec3 vObj;\n';
const KINTSUGI_FRAG_HEAD = `
uniform float uCrack; uniform float uFlash; uniform float uSeed; uniform float uDim; uniform vec3 uGold;
varying vec3 vObj;
vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float voroEdge(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = h33(i + g + uSeed);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return d2 - d1;
}
`;
const KINTSUGI_FRAG = `
  {
    float e = voroEdge(vObj * 14.0);
    float e2 = voroEdge(vObj * 31.0 + 7.0);
    float w = uCrack * 0.10;
    float crack = (1.0 - smoothstep(w * 0.55, w, e)) * step(0.001, uCrack);
    crack = max(crack, (1.0 - smoothstep(w * 0.35, w * 0.6, e2)) * step(0.45, uCrack));
    gl_FragColor.rgb = mix(gl_FragColor.rgb * (1.0 - 0.45 * uDim), uGold * 1.35, crack);
    gl_FragColor.rgb += uGold * uFlash * 0.6;
  }
`;

// 黒陶 with kintsugi: one material per part so each part cracks on its own
export function kintsugiMaterial(seed = 0) {
  const m = new THREE.MeshToonMaterial({ color: COLORS.koku, gradientMap: ramp });
  m.userData.uniforms = { uCrack: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: seed }, uDim: { value: 0 }, uGold: { value: new THREE.Color(COLORS.gold) } };
  const extra = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = KINTSUGI_VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = KINTSUGI_FRAG_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + KINTSUGI_FRAG);
  };
  extra.key = 'kintsugi';
  return stillify(m, extra);
}
