// track/road/surface.js — the shaders of the road, its shoulders and its kerbs: MeshStandardMaterial with the surface worked
// out in road space (d = metres right of the centre line, s = metres along it), so nothing has to be painted onto one big
// texture. Layers, bottom to top: tiling material (two turned samples so that it never repeats visibly) → large soft tone →
// patches and cracks → polished racing line → dirt from the edges → painted lines (analytic, crisp at any distance) →
// tyre marks in the corners → puddles.
import * as THREE from 'three';
import { has, preload, texture } from '../../engine/assets.js';

const DIR = 'tex/road/';
export const surfaceFiles = (tex) => [`${DIR}${tex}_c.webp`, `${DIR}${tex}_n.webp`];
export const MASK_FILES = ['wear', 'marks', 'kit'].map((n) => `${DIR}${n}.webp`);

// Textures normally are there before the world is built (roadAssets() in the loading list). If not, a flat stand-in is
// used and swapped as soon as the file has arrived, so a road never fails to appear.
const flat = new Map();
function standIn(rgb) {
  const key = rgb.join();
  if (!flat.has(key)) { const t = new THREE.DataTexture(new Uint8Array([...rgb, 255]), 1, 1); t.userData.shared = true; t.needsUpdate = true; flat.set(key, t); }
  return flat.get(key);
}
function bind(uniform, path, opts, rgb) {
  if (has(path)) { uniform.value = texture(path, opts); return; }
  uniform.value = standIn(rgb);
  preload([path]).then(() => { uniform.value = texture(path, opts); }).catch(() => {});
}
const color = { srgb: true, aniso: 8 }, data = { srgb: false, aniso: 8 }, mask = { srgb: false, aniso: 4 };
export const bindColor = (u, tex) => bind(u, `${DIR}${tex}_c.webp`, color, [160, 160, 160]);
export const bindNormal = (u, tex) => bind(u, `${DIR}${tex}_n.webp`, data, [128, 128, 220]);
export const bindMask = (u, name, rgb = [0, 0, 128]) => bind(u, `${DIR}${name}.webp`, mask, rgb);

// A course may add its own onBeforeCompile to every material of the road (the light ripples of the coral course): let such
// a patch come on top of ours instead of replacing it.
export function patchable(mat, patch, key) {
  let extra = null, extraKey = null;
  Object.defineProperty(mat, 'onBeforeCompile', { configurable: true, enumerable: true, get: () => run, set: (fn) => { extra = fn; } });
  Object.defineProperty(mat, 'customProgramCacheKey', { configurable: true, enumerable: true, get: () => () => key() + (extraKey ? extraKey() : ''), set: (fn) => { extraKey = fn; } });
  function run(sh, r) { patch(sh, r); extra?.(sh, r); }
  return mat;
}

// box-filtered line, dashes and stripes: right coverage from the bumper to the horizon, so nothing flickers far away
const FILTERED = /* glsl */`
float lineAA(float x, float halfW) { float a = max(fwidth(x), 1e-4); return clamp((x + halfW) / a + 0.5, 0.0, 1.0) - clamp((x - halfW) / a + 0.5, 0.0, 1.0); }
float dashI(float x, float duty) { return floor(x) * duty + min(fract(x), duty); }
float dashAA(float x, float duty) { float a = max(fwidth(x), 1e-4); return clamp((dashI(x + 0.5 * a, duty) - dashI(x - 0.5 * a, duty)) / a, 0.0, 1.0); }
`;

const VERT_HEAD = /* glsl */`
attribute vec4 aRd; attribute vec3 aR; attribute vec2 aRk;
varying vec4 vRd; varying vec3 vRt; varying vec2 vRk;`;
const VERT_BODY = /* glsl */`
vRd = aRd; vRk = aRk; vRt = normalize(normalMatrix * aR);`;

// how the fragment shader of a MeshStandardMaterial is opened up; code sets rCol, rNrm (road space), rRough, rMetal, rGlow
function openFragment(sh, head, code) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec4 vRd; varying vec3 vRt; varying vec2 vRk;
      vec3 rCol, rNrm, rGlow; float rRough, rMetal;
      ${FILTERED}
      ${head}`)
    .replace('#include <map_fragment>', `
      { ${code} }
      diffuseColor.rgb = max(rCol, vec3(0.0));`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rRough, 0.04, 1.0);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = rMetal;')
    .replace('#include <normal_fragment_maps>', `{
      vec3 T = normalize(vRt - normal * dot(vRt, normal)), B = cross(normal, T);
      normal = normalize(T * rNrm.x + B * rNrm.y + normal * max(rNrm.z, 0.05)); }`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += rGlow;');
}

const SAMPLE = /* glsl */`
uniform sampler2D tCol, tNrm, tWear, tMarks;
uniform vec3 uTint, uTint2; uniform vec4 uSurf;   // tile, normal strength, roughness, macro
uniform float uSparkle;
// the tiling material at road position p: colour relative to its average, normal, roughness
void material(vec2 p, float dist, float turn, out vec3 c, out vec3 n) {
  vec2 uv = p / uSurf.x;
  c = texture2D(tCol, uv).rgb; n = texture2D(tNrm, uv).rgb;
  #ifdef ROAD_MIX
    vec2 q = mat2(0.7986, 0.6018, -0.6018, 0.7986) * p / (uSurf.x * 1.31) + 0.37;
    vec3 c2 = texture2D(tCol, q).rgb, n2 = texture2D(tNrm, q).rgb;
    vec2 m2 = (n2.xy * 2.0 - 1.0) * mat2(0.7986, 0.6018, -0.6018, 0.7986);   // turned back into road space
    n2.xy = m2 * 0.5 + 0.5;
    c = mix(c, c2, turn); n = mix(n, n2, turn);
  #endif
  c *= ${(1 / 0.35).toFixed(4)};
  n.xy = (n.xy * 2.0 - 1.0) * uSurf.y * mix(1.0, 0.3, smoothstep(25.0, 110.0, dist));
}`;

// ---- the road itself
const ROAD_HEAD = SAMPLE + /* glsl */`
uniform vec4 uWearK;                    // cracks, patches, polish, skids
uniform vec4 uSideA, uCenA, uLaneA;     // half width, inset / half gap of a double line / place (share of the half width), dash period, duty
uniform vec4 uSideC, uCenC, uLaneC;     // colour, glow
uniform vec4 uMisc;                     // paint wear, wetness, puffiness, warm (brown) marks
#ifdef ROAD_PAINT
  uniform sampler2D tPaint; uniform vec2 uPaintK;
#endif`;
const ROAD_CODE = /* glsl */`
  float d = vRd.x, s = vRd.y, hw = vRd.z, dist = length(vViewPosition);
  vec2 p = vec2(d, s);
  vec3 wear = texture2D(tWear, p / 12.0).rgb;
  #ifdef ROAD_LITE
    float big = wear.b, mid = wear.b;
  #else
    float big = texture2D(tWear, vec2(d / 60.0 + 0.21, s / 60.0)).b, mid = texture2D(tWear, vec2(d / 30.0 + 0.6, s / 30.0)).b;
  #endif
  vec3 n;
  material(p, dist, smoothstep(0.35, 0.65, mid), rCol, n);
  #ifdef ROAD_PAINT
    vec3 paint = texture2D(tPaint, vec2(d / (2.0 * hw) + 0.5, s * uPaintK.x)).rgb;
    rCol = paint * mix(vec3(1.0), rCol, 0.45); rGlow = paint * uTint2;
  #else
    rGlow = rCol * uTint * smoothstep(1.15, 2.2, max(rCol.r, rCol.b)) * uSparkle;
    rCol *= uTint;
  #endif
  rRough = n.z * uSurf.z; rMetal = 0.0;
  // large soft tone, and a hint of warm / cool with it
  float tone = (big - 0.5) * 0.65 + (mid - 0.5) * 0.35;
  rCol *= 1.0 + tone * uSurf.w * vec3(0.92, 0.88, 0.8);
  // repairs and cracks
  float pat = wear.g * uWearK.y; rCol *= 1.0 - 0.34 * pat; rRough += 0.05 * pat;
  float crack = wear.r * uWearK.x; rCol *= 1.0 - 0.62 * crack; rRough += 0.1 * crack;
  // the line everybody drives is darker and smoother
  float rl = d - vRd.w, corner = vRk.x;
  float groove = exp(-rl * rl * 0.11) * uWearK.z * (0.35 + 0.65 * corner);
  rCol *= 1.0 - 0.26 * groove; rRough -= 0.14 * groove; n.xy *= 1.0 - 0.3 * groove;
  // dust and earth creep in from the edges
  float e = hw - abs(d);
  float dirt = 1.0 - smoothstep(0.0, 0.5 + 1.5 * mid, e + (wear.b - 0.35) * 0.9);
  #ifndef ROAD_PAINT
    rCol = mix(rCol, uTint2 * (0.55 + 0.45 * rCol / max(uTint, vec3(0.02))), dirt * (0.62 - 0.4 * groove));
  #endif
  rRough = mix(rRough, 0.96, dirt * 0.7);
  // painted lines
  float chipped = 1.0 - uMisc.x * clamp(smoothstep(0.5, 0.86, texture2D(tWear, p.yx / 4.0).b) * 0.9 + crack + 0.35 * groove, 0.0, 1.0);
  float puffy = 0.0;
  #define PAINT(cov, C) { float k = (cov) * chipped; vec3 col = C.rgb * (0.86 + 0.14 * mid); rCol = mix(rCol, col, k); rRough = mix(rRough, 0.55 - 0.25 * uMisc.z, k * 0.85); \
    n.xy = mix(n.xy, n.xy * 0.45, k); rGlow = mix(rGlow, C.rgb * C.a, k); puffy = max(puffy, k); }
  #ifdef LINE_SIDE
  { float x = abs(d) - (hw - uSideA.y);
    #ifdef ROAD_PUFFY
      x += 0.05 * sin(s * 4.1888) + 0.02 * sin(s * 11.519);               // piped by hand
    #endif
    float cov = lineAA(x, uSideA.x) * (uSideA.z > 0.0 ? dashAA(s / uSideA.z, uSideA.w) : 1.0); PAINT(cov, uSideC)
    #ifdef ROAD_PUFFY
      n.x += sign(d) * clamp(x / uSideA.x, -1.0, 1.0) * 0.75 * cov;
    #endif
  }
  #endif
  #ifdef LINE_CENTRE
  { float x = uCenA.y > 0.0 ? abs(d) - uCenA.y : d;
    float cov = lineAA(x, uCenA.x) * (uCenA.z > 0.0 ? dashAA(s / uCenA.z, uCenA.w) : 1.0); PAINT(cov, uCenC)
    #ifdef ROAD_PUFFY
      n.x += clamp(x / uCenA.x, -1.0, 1.0) * 0.75 * cov;
    #endif
  }
  #endif
  #ifdef LINE_LANES
  { float cov = lineAA(abs(d) - hw * uLaneA.y, uLaneA.x) * (uLaneA.z > 0.0 ? dashAA(s / uLaneA.z, uLaneA.w) : 1.0); PAINT(cov, uLaneC) }
  #endif
  // rubber: along the racing line in corners and where karts brake for them
  vec3 mk = texture2D(tMarks, vec2(rl / 5.0 + 0.5, s / 20.0)).rgb; float win = 1.0 - smoothstep(2.2, 4.6, abs(rl));
  float rub = mk.r * win * uWearK.w * clamp(0.1 + 0.9 * vRk.y, 0.0, 1.0);
  vec3 rubber = mix(vec3(0.02, 0.02, 0.023), uTint * vec3(0.5, 0.36, 0.28), uMisc.w);
  rCol = mix(rCol, rubber, rub * 0.72); rRough = mix(rRough, 0.62, rub * 0.6); rGlow *= 1.0 - 0.5 * rub;
  rCol *= 1.0 - 0.2 * mk.g * uWearK.x * exp(-d * d * 0.05);
  // water: everything a little darker, a film in the low places
  #ifdef ROAD_WET
    float pool = smoothstep(0.72 - 0.5 * uMisc.y, 1.0 - 0.45 * uMisc.y, mk.b * 0.75 + 0.35 * dirt + 0.12 * (1.0 - n.z)) * (1.0 - 0.6 * groove);
    float wetK = clamp(uMisc.y * 1.2, 0.0, 1.0);
    rCol *= 1.0 - 0.32 * wetK - 0.22 * pool; rRough = mix(rRough, 0.5, wetK * 0.55); rRough = mix(rRough, 0.07, pool); n.xy *= 1.0 - 0.92 * pool;
  #endif
  rRough += 0.12 * smoothstep(30.0, 120.0, dist) * (1.0 - step(0.5, uSparkle));
  // the road falls away slightly to both sides
  rNrm = vec3(n.x + 0.035 * d / hw, n.y, 1.0);
  // contact shade along the kerb
  rCol *= 1.0 - 0.16 * exp(-max(e, 0.0) * 7.0);`;

// ---- the shoulder
const EDGE_HEAD = SAMPLE + /* glsl */`uniform vec3 uBare; uniform vec4 uEdgeK;   // bare: near the kerb, near the barrier, blotches; uEdgeK: width, kerb width, glow, apron tint`;
const EDGE_CODE = /* glsl */`
  float d = vRd.x, s = vRd.y, dist = length(vViewPosition);
  vec2 p = vec2(d, s);
  float x = vRd.z, sh = vRd.w;                                     // metres from the kerb, width of the shoulder
  vec3 wear = texture2D(tWear, p / 12.0).rgb;
  #ifdef ROAD_LITE
    float mid = wear.b;
  #else
    float mid = texture2D(tWear, vec2(d / 30.0 + 0.6, s / 30.0)).b;
  #endif
  vec3 n;
  material(p, dist, smoothstep(0.35, 0.65, mid), rCol, n);
  float lum = dot(rCol, vec3(0.3, 0.59, 0.11));
  float bare = uBare.x * (1.0 - smoothstep(0.1, 1.7, x + (wear.b - 0.5) * 1.6)) + uBare.y * smoothstep(sh - 1.5, sh + 0.2, x + (wear.b - 0.5) * 1.4)
    + uBare.z * smoothstep(0.55, 0.9, 0.6 * mid + 0.4 * wear.b);
  bare = clamp(bare * (0.75 + 0.5 * (1.4 - lum)), 0.0, 1.0);
  rGlow = rCol * uTint * smoothstep(1.15, 2.2, max(rCol.r, rCol.b)) * uSparkle;
  rCol = mix(rCol * uTint, uTint2 * mix(vec3(lum), rCol, 0.3), bare);
  rCol *= 1.0 + (mid - 0.5) * uSurf.w * vec3(0.95, 0.85, 0.7);
  rRough = n.z * uSurf.z; rMetal = 0.0;
  // karts that cut the corner leave ruts
  float rut = texture2D(tMarks, vec2(x / 5.0 + 0.2, s / 20.0)).r * vRk.x * (1.0 - smoothstep(1.2, 3.2, x)) * uEdgeK.z;
  rCol *= 1.0 - 0.4 * rut;
  // contact shade at the foot of kerb and barrier
  rCol *= (1.0 - 0.34 * exp(-max(x, 0.0) * 6.0)) * (1.0 - 0.3 * exp(-abs(sh - x) * 3.5));
  rNrm = vec3(n.xy, 1.0);`;

// ---- kerbs: q runs 0…1 across from the road outwards
const KERB_HEAD = /* glsl */`
uniform sampler2D tKit, tWear, tMarks; uniform vec3 uA, uB; uniform vec4 uKerb;   // length of a pair of blocks, wear, gloss, glow`;
const KERB_CODE = /* glsl */`
  float s = vRd.y, q = vRd.z, dist = length(vViewPosition);
  vec3 kt = texture2D(tKit, vec2(s, q * 0.9) / 2.0).rgb; vec3 wear = texture2D(tWear, vec2(s, vRd.x) / 6.0).rgb;
  float cyc = s / uKerb.x;
  #if KERB_TYPE == 1
    cyc += q * 0.42;                                                       // stripes wind round the cane
  #endif
  // share of colour B in this pixel (box-filtered square wave)
  float aw = max(fwidth(cyc), 1e-4);
  float share = clamp((dashI(cyc + 0.5 * aw, 0.5) - dashI(cyc - 0.5 * aw, 0.5)) / aw, 0.0, 1.0);
  float on = step(0.5, vRd.w);                                            // painted here at all?
  vec3 plain = vec3(0.42, 0.4, 0.37);
  rCol = mix(uB, uA, share); rGlow = vec3(0.0); rRough = 0.62; rMetal = 0.0;
  #if KERB_TYPE == 0
    float chip = clamp(smoothstep(0.6, 0.9, wear.b * 0.7 + kt.b * 0.5) * uKerb.y, 0.0, 1.0);
    rCol = mix(rCol, plain, max(chip * 0.75, 1.0 - on)) * (0.82 + 0.36 * kt.r);
    rRough = 0.66 + 0.2 * chip;
  #elif KERB_TYPE == 2
    rCol = mix(uB, uA, share * 0.5 + 0.25) * (0.72 + 0.56 * kt.r); rRough = 0.82;
  #elif KERB_TYPE == 3
    rCol = mix(rCol * 0.55, rCol, 0.5); rRough = 0.35;
    rGlow = mix(uB, uA, share) * uKerb.w;
  #endif
  #if KERB_TYPE != 1 && KERB_TYPE != 3
    // joints between the blocks, rubber on the inner slope, dirt in the outer corner
    float j = lineAA(fract(cyc * 2.0 + 0.5) - 0.5, 0.012 * 4.0 / uKerb.x); rCol *= 1.0 - 0.55 * j;
    float rub = smoothstep(0.62, 0.0, q) * smoothstep(0.25, 0.8, texture2D(tMarks, vec2(q * 0.4, s / 20.0)).r) * (0.35 + 0.65 * vRk.x);
    rCol = mix(rCol, vec3(0.03), rub * 0.5);
    rCol *= 1.0 - 0.3 * smoothstep(0.8, 1.0, q);
  #endif
  rRough = mix(rRough, 0.2, uKerb.z);
  rCol *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.12, q));
  rNrm = vec3(0.0, 0.0, 1.0);`;

const lin = (c) => new THREE.Color(c);
const v4 = (c, a) => { const k = lin(c || '#000000'); return new THREE.Vector4(k.r, k.g, k.b, a); };

function shared(look, tint2) {
  const u = {
    tCol: { value: null }, tNrm: { value: null }, tWear: { value: null }, tMarks: { value: null },
    uTint: { value: lin(look.tint) }, uTint2: { value: lin(tint2) }, uSparkle: { value: look.sparkle || 0 },
    uSurf: { value: new THREE.Vector4(look.tile, look.normal, look.rough, look.macro) },
  };
  bindColor(u.tCol, look.tex); bindNormal(u.tNrm, look.tex); bindMask(u.tWear, 'wear'); bindMask(u.tMarks, 'marks', [0, 0, 0]);
  return u;
}

// look: a resolved surface (SURFACES entry + overrides); marks: resolved markings; lite: phones and VR
export function roadMaterial(look, marks, { dirt = '#7a6a52', wet = 0, paint = null, paintLength = 17, emissive = null, opacity = 1, lite = false, metalness = 0 } = {}) {
  const u = shared(look, paint ? (emissive || '#000000') : dirt);
  const line = (m) => m ? new THREE.Vector4(m.width / 2, m.a, m.dash ? m.dash + m.gap : 0, m.dash ? m.dash / (m.dash + m.gap) : 1) : new THREE.Vector4();
  const M = marks || {};
  Object.assign(u, {
    uWearK: { value: new THREE.Vector4(look.cracks, look.patches, look.polish, look.skids) },
    uSideA: { value: line(M.side && { ...M.side, a: M.side.inset ?? 0.5 }) }, uSideC: { value: v4(M.side?.color, M.side?.glow || 0) },
    uCenA: { value: line(M.centre && { ...M.centre, a: M.centre.double || 0 }) }, uCenC: { value: v4(M.centre?.color, M.centre?.glow || 0) },
    uLaneA: { value: line(M.lanes && { ...M.lanes, a: M.lanes.at ?? 0.5 }) }, uLaneC: { value: v4(M.lanes?.color, M.lanes?.glow || 0) },
    uMisc: { value: new THREE.Vector4(M.wear ?? 0.6, wet, M.side?.puffy ? 1 : 0, look.warmMarks || 0) },
  });
  if (paint) { u.tPaint = { value: paint }; u.uPaintK = { value: new THREE.Vector2(1 / paintLength, 0) }; }
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness, ...(opacity < 1 ? { transparent: true, opacity } : {}) });
  const def = [look.mix && !lite && 'ROAD_MIX', lite && 'ROAD_LITE', wet > 0 && 'ROAD_WET', paint && 'ROAD_PAINT', M.side && 'LINE_SIDE', M.centre && 'LINE_CENTRE', M.lanes && 'LINE_LANES', M.side?.puffy && 'ROAD_PUFFY'].filter(Boolean);
  m.defines = { ...m.defines, ...Object.fromEntries(def.map((d) => [d, ''])) };
  if (paint) m.map2 = paint; // so that disposeTree() frees the canvas
  m.userData.road = u;
  return patchable(m, (sh) => { Object.assign(sh.uniforms, u); openFragment(sh, ROAD_HEAD, ROAD_CODE); }, () => 'road:' + def.join());
}

export function edgeMaterial(look, { tint2 = look.tint2, bare = look.bare, ruts = 1, emissive = null, lite = false } = {}) {
  const u = shared(look, tint2 || look.tint);
  u.uBare = { value: new THREE.Vector3(...(bare || [0, 0, 0])) };
  u.uEdgeK = { value: new THREE.Vector4(0, 0, ruts, 0) };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...(emissive ? { emissive: lin(emissive) } : {}) });
  const def = [look.mix && !lite && 'ROAD_MIX', lite && 'ROAD_LITE'].filter(Boolean);
  m.defines = { ...m.defines, ...Object.fromEntries(def.map((d) => [d, ''])) };
  m.userData.road = u;
  return patchable(m, (sh) => { Object.assign(sh.uniforms, u); openFragment(sh, EDGE_HEAD, EDGE_CODE); }, () => 'edge:' + def.join());
}

const KERB_TYPES = { race: 0, twist: 1, stone: 2, neon: 3 };
export function kerbMaterial(kerb, colors, period) {
  const type = KERB_TYPES[kerb.type] ?? 0;
  const u = {
    tKit: { value: null }, tWear: { value: null }, tMarks: { value: null }, uA: { value: lin(colors[0]) }, uB: { value: lin(colors[1]) },
    uKerb: { value: new THREE.Vector4(period, kerb.wear ?? 0.5, kerb.gloss ?? 0, kerb.glow ?? 0) },
  };
  bindMask(u.tKit, 'kit', [128, 128, 0]); bindMask(u.tWear, 'wear'); bindMask(u.tMarks, 'marks', [0, 0, 0]);
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.defines = { ...m.defines, KERB_TYPE: type };
  m.userData.road = u;
  return patchable(m, (sh) => { Object.assign(sh.uniforms, u); openFragment(sh, KERB_HEAD, KERB_CODE); }, () => 'kerb:' + type);
}
