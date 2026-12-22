// js/gfx/materials.js — the materials: physically based surfaces lit by the dawn light and
// reflecting a baked environment, a shared "time tint", and the 金継ぎ shader: thin gold seams that grow
// where the body was struck, metallic and glowing, on black raku glaze.
//
// The time tint (uStill 0 moving … 1 frozen) MULTIPLIES the colour toward moonlit indigo. It never mixes toward
// grey (that is what made the first version muddy): blacks stay black, and the accent colours (朱・金) are
// unlit "glow" materials that skip it, so danger and gold keep their meaning when time stops.
import * as THREE from 'three';
import { COLORS } from '../config.js';

export const shared = {
  uStill: { value: 0 },        // 0 moving … 1 frozen
  uClock: { value: 0 },        // real seconds (shimmer)
};

const TINT_GLSL = `
  gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.88, 0.93, 1.0), uStill);
`;

// add the time tint to a built-in material (after its lighting, before tone mapping)
export function tinted(mat, extra) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    sh.uniforms.uStill = shared.uStill;
    sh.fragmentShader = 'uniform float uStill;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + TINT_GLSL);
    if (extra) extra(sh, r);
    if (prev) prev(sh, r);
  };
  mat.customProgramCacheKey = () => 'tint' + (extra ? extra.key || 'x' : '');
  return mat;
}

// a lit surface: wood, cloth, iron, glaze, skin
// facet: true = flat-shaded, low-poly faces show (the things you fight and hold)
export function lit(color, { roughness = 0.7, metalness = 0, env = 1, facet = false, ...opts } = {}) {
  return tinted(new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: env, flatShading: facet, ...opts }));
}

// an unlit, time-tinted surface (paper glow, the scroll)
export function basic(color, opts = {}) {
  return tinted(new THREE.MeshBasicMaterial({ color, ...opts }));
}

// a meaning colour (朱 or 金): unlit, not tinted by time, not fogged, and NOT tone-mapped — tone mapping bends bright
// reds toward orange, so the exact 朱 / 金 is drawn at full strength and is always the brightest, purest colour on screen
export function glow(hex, intensity = 1, opts = {}) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(Math.min(1, intensity)), fog: false, toneMapped: false, ...opts });
}
export const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

// a back-face shell (kept for small things that need a silhouette; the body and the hands do not use it)
export function outlineMaterial(color = 0x050608, thickness = 0.004) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uThick = { value: thickness };
    sh.vertexShader = 'uniform float uThick;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * uThick;');
  };
  m.customProgramCacheKey = () => 'outline' + thickness;
  return m;
}

// ---------- 金継ぎ on 黒楽 ----------
const K_VERT_HEAD = 'varying vec3 vObj;\n';
const K_FRAG_HEAD = `
uniform float uCrack; uniform float uFlash; uniform float uSeed; uniform float uDim; uniform vec3 uGold; uniform vec3 uGoldGlow; uniform vec3 uGlass;
varying vec3 vObj;
float kCrack;
// a well-behaved hash for integer cell coordinates (the fract-only hash collided on the lattice and filled whole cells with gold)
vec3 kh3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}
float kh1(vec3 p) { return kh3(p).x; }
float kNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(kh1(i), kh1(i + vec3(1,0,0)), f.x), mix(kh1(i + vec3(0,1,0)), kh1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(kh1(i + vec3(0,0,1)), kh1(i + vec3(1,0,1)), f.x), mix(kh1(i + vec3(0,1,1)), kh1(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// distance to the nearest Voronoi edge (in cell units)
float kEdge(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = 0.15 + 0.7 * kh3(i + g + vec3(uSeed, uSeed * 0.37, uSeed * 0.71));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return d2 - d1;
}
`;
// after metalnessmap: decide the seam, make it gold metal; vary the glaze's sheen
const K_SURFACE = `
  {
    vec3 q = vObj * 6.5;
    q += 0.35 * vec3(kNoise(vObj * 9.0 + uSeed), kNoise(vObj * 9.0 + uSeed + 7.1), kNoise(vObj * 9.0 + uSeed + 3.3));
    float e = kEdge(q);
    float aa = fwidth(e) * 1.2 + 1e-4;
    float line = 1.0 - smoothstep(0.016 - aa * 0.5, 0.016 + aa, e);
    // cracks spread through the body as it is struck: a slow noise decides where they have reached
    float reach = kNoise(vObj * 3.2 + uSeed * 1.7);
    float grown = smoothstep(reach - 0.08, reach + 0.02, uCrack * 1.15 - 0.05);
    kCrack = 0.0;   // no crack lines, no clouding: the glass stays clear (a blow shows as a flash and flying shards)
    diffuseColor.rgb = mix(diffuseColor.rgb, uGold, kCrack);
    roughnessFactor = mix(roughnessFactor * (0.75 + 0.5 * kNoise(vObj * 14.0 + uSeed)), 0.6, kCrack);
  }
`;
// after lighting: turn the lit surface into tinted glass — each facet a slightly different depth of colour,
// see-through where you look straight in, denser and brighter toward the edges (fresnel); gold seams stay solid
const K_GLASS = `
  {
    vec3 fn = normalize(cross(dFdx(vObj), dFdy(vObj)));                  // the facet (object space: steady as it moves)
    float fr = fract(sin(dot(floor(fn * 6.0 + 0.5), vec3(12.9898, 78.233, 37.719)) + uSeed) * 43758.5453);
    float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);
    vec3 lit = gl_FragColor.rgb;
    vec3 glass = uGlass * (0.45 + 0.95 * fr * fr) + lit * 0.1 + vec3(0.75, 1.0, 0.92) * (pow(fres, 2.2) * 0.55) + vec3(1.0) * uFlash * 0.5;
    glass = mix(glass, vec3(dot(glass, vec3(0.33))) * 1.1, 0.45 * uDim);
    gl_FragColor.rgb = mix(glass, lit, kCrack);
    gl_FragColor.a = mix(clamp(0.66 + 0.3 * fres + 0.12 * fr, 0.0, 0.97), 1.0, kCrack);
  }
`;
const K_EMISSIVE = `
  totalEmissiveRadiance += uGoldGlow * (kCrack * (0.38 + 1.4 * uFlash) * (1.0 - 0.6 * uDim) + uFlash * 0.06);
`;

export function kintsugiMaterial(seed = 0) {
  const m = new THREE.MeshStandardMaterial({ color: COLORS.glass, roughness: 0.12, metalness: 0.0, envMapIntensity: 1.0, flatShading: true, transparent: true });
  m.userData.uniforms = {
    uCrack: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: seed }, uDim: { value: 0 },
    uGold: { value: new THREE.Color(0xffffff) }, uGoldGlow: { value: new THREE.Color(0xeafff7).multiplyScalar(0.55) }, uGlass: { value: new THREE.Color(COLORS.glass) },   // cracks in glass are white, like frost
  };
  const extra = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = K_VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = K_FRAG_HEAD + sh.fragmentShader
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + K_SURFACE)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + K_EMISSIVE)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + K_GLASS);
  };
  extra.key = 'kintsugi';
  return tinted(m, extra);
}

// a clear pane carried as a shield
export function glassPane(w, h) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), new THREE.MeshStandardMaterial({ color: 0xbfe9f5, roughness: 0.08, transparent: true, opacity: 0.42, envMapIntensity: 1.4, flatShading: true, depthWrite: false }));
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x3f7fa0 })); m.add(e);
  return m;
}
