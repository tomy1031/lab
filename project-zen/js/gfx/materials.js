// js/gfx/materials.js — the materials: physically based surfaces lit by the dawn light and
// reflecting a baked environment, a shared "time tint", and the clear faceted glass the figures are made of.
//
// The time tint (uStill 0 moving … 1 frozen) MULTIPLIES the colour toward moonlit indigo. It never mixes toward
// grey (that is what made the first version muddy): blacks stay black, and the accent colours (朱・金) are
// unlit "glow" materials that skip it, so danger and gold keep their meaning when time stops.
import * as THREE from 'three';
import { COLORS } from '../config.js';

export const shared = {
  uStill: { value: 0 },        // 0 moving … 1 frozen
  uBack: { value: 0 },         // 1 while time runs backwards
  uClock: { value: 0 },        // real seconds (shimmer)
  // the night (gfx/night.js): 0 day … 1 what no light reaches is dark. A lamp (x, y, z, how far it reaches); three sounds on their way (x, y, z, radius) and how strong they are; what is left without any light
  uDark: { value: 0 }, uLamp: { value: new THREE.Vector4(0, 1.4, 0, 1) }, uEcho: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uEchoK: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Color(0.05, 0.066, 0.14) },
};

const TINT_GLSL = `
  gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.88, 0.93, 1.0), uStill) * mix(vec3(1.0), vec3(0.6, 0.68, 0.98), uBack);
  if (uDark > 0.001) {
    float dl = distance(vMv, (viewMatrix * vec4(uLamp.xyz, 1.0)).xyz) / max(0.01, uLamp.w); vec3 k = uAmb + vec3(1.18, 0.98, 0.72) / (1.0 + dl * dl * dl * dl);
    for (int i = 0; i < 3; i++) if (uEcho[i].w > 0.0) { float e = distance(vMv, (viewMatrix * vec4(uEcho[i].xyz, 1.0)).xyz) - uEcho[i].w; k += vec3(0.62, 0.88, 1.3) * uEchoK[i] * (e > 0.0 ? exp(-e * 9.0) : exp(e * 0.75)); }
    gl_FragColor.rgb *= mix(vec3(1.0), k, uDark);
  }
`;
const NIGHT_HEAD = 'uniform float uDark; uniform vec4 uLamp; uniform vec4 uEcho[3]; uniform vec3 uEchoK; uniform vec3 uAmb; varying vec3 vMv;\n';

// add the time tint to a built-in material (after its lighting, before tone mapping)
export function tinted(mat, extra) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    for (const u of ['uStill', 'uBack', 'uDark', 'uLamp', 'uEcho', 'uEchoK', 'uAmb']) sh.uniforms[u] = shared[u];
    sh.vertexShader = 'varying vec3 vMv;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvMv = mvPosition.xyz;');
    sh.fragmentShader = 'uniform float uStill; uniform float uBack;\n' + NIGHT_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + TINT_GLSL);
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

// ---------- the glass body ----------
// one material per figure; every piece of the body is a bone of one mesh (gfx/onedraw.js), and tells its number to the shader
const K_VERT_HEAD = 'varying vec3 vObj;\nvarying float vPart;\n';
const K_FRAG_HEAD = 'uniform float uFlash; uniform float uSeed; uniform float uVeil; uniform vec3 uGlass;\nvarying vec3 vObj;\nvarying float vPart;\n';
// after lighting: turn the lit surface into tinted glass — each facet a slightly different depth of colour,
// see-through where you look straight in, denser and brighter toward the edges (fresnel)
const K_GLASS = `
  {
    vec3 fn = normalize(cross(dFdx(vObj), dFdy(vObj)));                  // the facet (object space: steady as it moves)
    float fr = fract(sin(dot(floor(fn * 6.0 + 0.5), vec3(12.9898, 78.233, 37.719)) + mod(uSeed + floor(vPart + 0.5) * 3.7, 41.0)) * 43758.5453);
    float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);
    gl_FragColor.rgb = uGlass * (0.45 + 0.95 * fr * fr) + gl_FragColor.rgb * 0.1 + vec3(0.75, 1.0, 0.92) * (pow(fres, 2.2) * 0.55) + vec3(uFlash * 0.5);
    gl_FragColor.a = clamp(0.66 + 0.3 * fres + 0.12 * fr, 0.0, 0.97);
    gl_FragColor.a *= 1.0 - uVeil;                                          // 明月に鷺を蔵す: gone into the snow (Figure.veil)
  }
`;
export function glassBody(seed = 0) {
  const m = new THREE.MeshStandardMaterial({ color: COLORS.glass, roughness: 0.11, metalness: 0.0, envMapIntensity: 1.0, flatShading: true, transparent: true });
  m.userData.uniforms = { uFlash: { value: 0 }, uSeed: { value: seed }, uVeil: { value: 0 }, uGlass: { value: new THREE.Color(COLORS.glass) } };
  const extra = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = K_VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\n#ifdef USE_SKINNING\n  vPart = skinIndex.x;\n#else\n  vPart = 0.0;\n#endif');
    sh.fragmentShader = K_FRAG_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + K_GLASS);
  };
  extra.key = 'glass';
  return tinted(m, extra);
}

// a clear pane carried as a shield
const pane = {};
export function glassPane(w, h) {
  const [box, rim] = pane[w + 'x' + h] ||= (() => { const b = new THREE.BoxGeometry(w, h, 0.02); return [b, new THREE.EdgesGeometry(b)]; })();
  const m = new THREE.Mesh(box, tinted(new THREE.MeshStandardMaterial({ color: 0xbfe9f5, roughness: 0.08, transparent: true, opacity: 0.42, envMapIntensity: 1.4, flatShading: true, depthWrite: false })));
  const e = new THREE.LineSegments(rim, new THREE.LineBasicMaterial({ color: 0x3f7fa0 })); m.add(e);
  return m;
}
