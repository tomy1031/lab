// js/env/crystal.js — stage world 「水晶洞 CRYSTAL HOLLOW」: the inside of a cathedral-sized geode.
// Giant hexagonal crystal columns (pointed terminations, leaning, in clusters) rise from a still black lake and
// hang from the vault, with smaller clusters crowding their feet. They are dark glass until the music lights
// them: a wave front of light runs down the cave towards the player on every beat, bass lights the big columns
// from within, treble makes the small clusters sparkle, a drop rings the whole cave in a cascade from the far end.
// A glow-worm "sky" covers the vault, pale shafts fall from a crack far ahead-above, motes drift, mist lies on the
// far water, and the lake mirrors everything (a y-flipped, rippled, additive instanced copy — no real reflection).
// All unlit ShaderMaterials; ~9 draw calls. The corridor (§5.6) and the 12° cone straight ahead stay dark.
import * as THREE from 'three';
import { glowTexture, NOISE_GLSL, OUTPUT_GLSL, disposeObject } from '../gfx/common.js';

// ---------------------------------------------------------------------------------------------------------------
// Layout (world space, player at the origin facing −Z)
// ---------------------------------------------------------------------------------------------------------------
const WATER = -1.6;                                   // lake surface (the game's platform floats above it at y = 0)
const SHELL_C = new THREE.Vector3(0, -12, -105);      // cave shell: an ellipsoid, displaced
const SHELL_R = new THREE.Vector3(125, 105, 230);
const FAR = new THREE.Vector3(0, 18, -255);           // the drop cascade starts here
const CRACK_Z0 = -138, CRACK_Z1 = -74;                // the crack in the vault (far ahead-above)
const DEG = Math.PI / 180;
const f3 = (x) => x.toFixed(4);
const v3c = (v) => `vec3(${f3(v.x)}, ${f3(v.y)}, ${f3(v.z)})`;

/** Small seeded PRNG (mulberry32) so the cave is the same every time. */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** x of the crack line at depth z (same formula as in the shell shader, without the noise wobble). */
function crackX(z) { return -15 + 6 * Math.sin(z * 0.06); }

/** Height of the shell's vault above (x, z) (undisplaced ellipsoid), or null outside. */
function shellTop(x, z) {
  const u = 1 - ((x - SHELL_C.x) / SHELL_R.x) ** 2 - ((z - SHELL_C.z) / SHELL_R.z) ** 2;
  return u > 0 ? SHELL_C.y + SHELL_R.y * Math.sqrt(u) : null;
}
/** Ellipsoid "radius" of a point (1 = on the shell). */
function shellK(x, y, z) {
  return Math.hypot((x - SHELL_C.x) / SHELL_R.x, (y - SHELL_C.y) / SHELL_R.y, (z - SHELL_C.z) / SHELL_R.z);
}

/**
 * True if a point (with a margin m in metres) is somewhere it must not be: the note corridor, the HUD panels,
 * the player's spot, or the calm cone straight ahead (coneDeg around −Z from the eye).
 */
function forbidden(x, y, z, m, coneDeg) {
  const az = Math.abs(z);
  if (z < 2 + m && z > -90 - m && Math.abs(x) < 2.4 + 0.04 * az + m && y > 0.1 - m && y < 3.4 + 0.05 * az + m) return true;
  const ax = Math.abs(x);
  if (ax > 2.3 - m && ax < 4.6 + m && y > 0.7 - m && y < 2.4 + m && z > -8.5 - m && z < -5 + m) return true;
  if (x * x + z * z < (2.8 + m) ** 2 && y < 4 + m) return true;
  if (z < 0 && Math.atan2(Math.max(0, Math.hypot(x, y - 1.6) - m), -z) < coneDeg * DEG) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------------------------
// Crystal geometry: a hexagonal prism (slightly tapered) with a pointed termination. Base at y = 0, apex at y = 1,
// radius 1. Non-indexed with flat facet normals; aEdge gives the distance to the facet's real edges (for sheen),
// aFacet the facet index (for fake refraction banding). 18 triangles.
// ---------------------------------------------------------------------------------------------------------------
function crystalGeometry() {
  const S = 6, Y1 = 0.74, R0 = 1, R1 = 0.88;
  const apex = [0.07, 1, -0.04];
  const pos = [], nor = [], edge = [], facet = [];
  const ring = (r, y, i) => { const a = (i / S) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (p0, p1, p2, e0, e1, e2, f) => {
    a.fromArray(p0); b.fromArray(p1); c.fromArray(p2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    // make the normal point outwards (away from the axis)
    const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    if (n.x * mid.x + n.z * mid.z < 0) n.negate();
    for (const [p, e] of [[p0, e0], [p1, e1], [p2, e2]]) { pos.push(...p); nor.push(n.x, n.y, n.z); edge.push(...e); facet.push(f); }
  };
  for (let i = 0; i < S; i++) {
    const b0 = ring(R0, 0, i), b1 = ring(R0, 0, i + 1), t0 = ring(R1, Y1, i), t1 = ring(R1, Y1, i + 1);
    // body quad (left edge = i, right edge = i + 1); the diagonal is not an edge
    tri(b0, b1, t1, [0, 1], [1, 0], [1, 0], i);
    tri(b0, t1, t0, [0, 1], [1, 0], [0, 1], i);
    // termination facet
    tri(t0, t1, apex, [0, 1], [1, 0], [0, 0], i + 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 2));
  g.setAttribute('aFacet', new THREE.Float32BufferAttribute(facet, 1));
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// Shared GLSL: how much light a point of the cave emits right now (bands, the travelling beat wave, the drop
// cascade, hand glints, clear / fail moods) and the calm-cone / fog terms.
// ---------------------------------------------------------------------------------------------------------------
const LIGHT_GLSL = /* glsl */ `
uniform float uTime, uBeat, uDown, uWave, uBase, uDropT, uDropAmp, uMaster, uClear, uCold, uSwell;
uniform vec3 uBands;
uniform vec4 uHit0, uHit1;
uniform vec3 uHitC0, uHitC1, uWarm;
const float WATER = ${f3(WATER)};
const vec3 EYE = vec3(0.0, 1.6, 0.0);

// a wave front per beat running towards the player (reaches z = 0 on the beat); downbeats stronger
float caveWave(vec3 p) {
  float s = uBeat + (-p.z) / 95.0;
  float x = fract(s);
  float acc = mod(floor(s) - uDown + 0.5, 4.0) < 1.0 ? 1.0 : 0.55;
  return acc * max(exp(-x * 3.5), smoothstep(0.86, 1.0, x));
}
// the drop: a cascade spreading from the far end (~1.5 s to reach the player), then a slow decay
float caveDrop(vec3 p) {
  float t = uDropT - length(p - vec3(${f3(FAR.x)}, ${f3(FAR.y)}, ${f3(FAR.z)})) / 170.0;
  return uDropAmp * smoothstep(0.0, 0.35, t) * exp(-max(t, 0.0) * 0.42);
}
// info: x band (0 bass, 1 mid, 2 treble), y random 0..1, z 1 = rose-gold vein crystal, w size class 0..1
vec3 caveEmit(vec3 p, vec4 info, vec3 col) {
  float band = info.x < 0.5 ? uBands.x : (info.x < 1.5 ? uBands.y : uBands.z);
  float sp = info.x > 1.5 ? 0.55 + 0.45 * sin(uTime * (1.3 + info.y * 1.4) + info.y * 37.0) : 1.0;
  float L = uBase * (0.6 + 0.8 * info.y) * (1.0 + uSwell)
          + band * sp * (0.15 + 0.75 * info.w)
          + uWave * caveWave(p) * (0.45 + 0.55 * info.w)
          + caveDrop(p) * 3.0;
  vec3 c = col * L;
  vec3 d0 = p - uHit0.xyz, d1 = p - uHit1.xyz;
  c += uHitC0 * (uHit0.w * 2.2 * exp(-dot(d0, d0) / 10.0));
  c += uHitC1 * (uHit1.w * 2.2 * exp(-dot(d1, d1) / 10.0));
  c += uWarm * (uClear * (0.35 + 0.4 * info.y));
  float g = dot(c, vec3(0.25, 0.45, 0.3));
  c = mix(c, vec3(0.25, 0.45, 1.0) * g * 0.6, uCold);
  return c * uMaster;
}
// 1 outside, ~0.3 inside the calm cone straight ahead
float caveCone(vec3 p) {
  float c = dot(normalize(p - EYE), vec3(0.0, 0.0, -1.0));
  return mix(1.0, 0.28, smoothstep(${f3(Math.cos(26 * DEG))}, ${f3(Math.cos(15 * DEG))}, c));
}
float caveFog(vec3 p) { return 1.0 - exp(-length(p - EYE) / 230.0); }
vec3 caveFogCol(vec3 p) {
  float m = exp(-max(p.y - WATER, 0.0) / 9.0) * smoothstep(60.0, 200.0, length(p.xz));
  return (vec3(0.001, 0.002, 0.004) + vec3(0.006, 0.012, 0.016) * m) * uMaster;
}
`;

// ---- crystals (and their mirror images in the lake: same shader, uMirror = 1, additive) ------------------------
const CRYSTAL_VERT = /* glsl */ `
attribute vec2 aEdge;
attribute float aFacet;
attribute vec3 aCol;
attribute vec4 aInfo;
uniform float uMirror, uTime;
varying vec3 vWP, vN, vCol;
varying vec4 vInfo;
varying vec2 vEdge;
varying float vAx, vFacet;
varying vec3 vObj;
void main() {
  mat4 M = modelMatrix * instanceMatrix;
  vec4 wp = M * vec4(position, 1.0);
  vec3 s2 = vec3(dot(M[0].xyz, M[0].xyz), dot(M[1].xyz, M[1].xyz), dot(M[2].xyz, M[2].xyz));
  vN = normalize(mat3(M) * (normal / s2));
  if (uMirror > 0.5) {
    float dd = max(0.0, ${f3(WATER)} - wp.y);
    wp.x += (sin(wp.z * 0.33 + uTime * 0.6) * 0.04 + sin(wp.z * 1.7 - uTime * 0.9) * 0.012) * dd;
  }
  vWP = wp.xyz; vCol = aCol; vInfo = aInfo; vEdge = aEdge; vAx = position.y; vObj = position;
  vFacet = fract(sin(aFacet * 12.9898 + aInfo.y * 78.233) * 43758.5453);   // per-facet hash (constant over the facet)
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const CRYSTAL_FRAG = /* glsl */ `
uniform float uMirror;
varying vec3 vWP, vN, vCol;
varying vec4 vInfo;
varying vec2 vEdge;
varying float vAx, vFacet;
varying vec3 vObj;
${LIGHT_GLSL}
void main() {
  if (uMirror < 0.5 ? vWP.y < WATER : vWP.y > WATER) discard;
  vec3 V = normalize(cameraPosition - vWP);
  vec3 N = normalize(vN);
  if (dot(N, V) < 0.0) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.0);
  vec3 em = caveEmit(vWP, vInfo, vCol);
  // fake internal refraction: thin bright bands along the axis, shifted per facet and by the view angle
  float fh = vFacet;
  float tip = smoothstep(0.5, 1.0, vAx);
  float facetLum = 0.2 + 1.2 * fh;                  // every facet catches the inner light differently
  float baseF = smoothstep(0.0, 0.45, vAx);
  // internal fracture veils: a few thin planes through the crystal, seen as sharp bright lines across the facets
  vec3 o = vObj * vec3(4.0, 7.0 + 6.0 * vInfo.y, 4.0);
  float v1 = abs(sin(dot(o, vec3(0.62, 0.55, 0.3)) + vInfo.y * 31.0));
  float v2 = abs(sin(dot(o, vec3(-0.35, 0.8, 0.5)) * 0.7 + vInfo.y * 17.0));
  float veil = pow(1.0 - v1, 14.0) + 0.6 * pow(1.0 - v2, 18.0);
  // light gathers in the core and runs up to the termination; seen face-on, the core shows through
  float core = 0.08 + 0.92 * ndv * ndv * ndv;
  float along = 0.18 + 0.82 * pow(vAx, 1.6);
  vec3 inner = em * facetLum * core * along * (0.55 + 1.6 * veil) * (0.3 + 0.7 * baseF) * 1.1;
  inner *= mix(1.0, 0.12 + 2.2 * veil, vInfo.z);     // rose-gold: dark glass with glowing veins
  // dark glass body, faintly lit from above, with a sharp sheen of the vault's light
  vec3 body = vec3(0.0015, 0.003, 0.007) + vCol * 0.004 * fh + vec3(0.003, 0.006, 0.01) * max(N.y, 0.0);
  vec3 R = reflect(-V, N);
  float spec = pow(max(dot(R, normalize(vec3(-0.05, 0.85, -0.5))), 0.0), 24.0) * (0.4 + 0.6 * fh);
  vec3 specC = vec3(0.35, 0.5, 0.6) * spec * 0.12 * uMaster;
  // bright facet edges and a fresnel sheen
  float m = min(vEdge.x, vEdge.y);
  float e = 1.0 - smoothstep(0.0, fwidth(m) * 1.4 + 0.008, m);
  vec3 edgeC = e * (vec3(0.012, 0.022, 0.032) * uMaster + em * (0.5 + 0.6 * tip)) * (0.4 + 0.6 * baseF);
  vec3 rim = fres * (vec3(0.006, 0.012, 0.02) * uMaster + em * 0.25);
  vec3 col = (body * uMaster + inner + edgeC + rim + specC) * caveCone(vWP);
  float fog = caveFog(vWP);
  if (uMirror > 0.5) {
    col -= edgeC * 0.7;
    col *= 0.1 * exp(-(WATER - vWP.y) / 14.0) * (1.0 - fog);
  } else {
    col = mix(col, caveFogCol(vWP), fog);
  }
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---- additive glows at bright tips (camera-facing quads, instanced) -------------------------------------------
const GLOW_VERT = /* glsl */ `
attribute vec3 iPos;
attribute vec3 iCol;
attribute vec4 iInfo;
attribute vec2 iSize;          // x: size (m), y: 1 = mirror image
varying vec2 vUv;
varying vec3 vColor;
varying float vY, vMir;
${LIGHT_GLSL}
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = iPos + (right * position.x + up * position.y) * iSize.x;
  vUv = uv; vY = wp.y; vMir = iSize.y;
  vec3 c;
  if (iInfo.x > 2.5) {
    c = iCol * (0.85 + 0.15 * sin(uTime * 0.4 + iInfo.y * 9.0)) * uMaster * (1.0 + 0.6 * caveDrop(iPos)) * (1.0 - 0.7 * uCold);
  } else {
    c = caveEmit(iPos, iInfo, iCol) * 0.3;
  }
  c *= caveCone(iPos) * (1.0 - caveFog(iPos) * 0.85);
  if (iSize.y > 0.5) c *= 0.14;
  vColor = c;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const GLOW_FRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
varying vec3 vColor;
varying float vY, vMir;
void main() {
  if (vMir > 0.5 ? vY > ${f3(WATER)} : vY < ${f3(WATER)}) discard;
  float a = texture2D(uMap, vUv).a;
  gl_FragColor = vec4(vColor * a, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---- cave shell: dark rock, crystal-lit near the water, the crack far above -----------------------------------
const SHELL_VERT = /* glsl */ `
varying vec3 vWP;
void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const SHELL_FRAG = /* glsl */ `
varying vec3 vWP;
uniform vec3 uCrackC;
${NOISE_GLSL}
${LIGHT_GLSL}
void main() {
  vec3 p = vWP;
  float n1 = wfNoise3(p * 0.028);
  float n2 = wfNoise3(p * vec3(0.05, 0.19, 0.05) + 3.7);           // strata / flowstone
  float ridge = 1.0 - abs(2.0 * n1 - 1.0);
  float rock = 0.25 + 0.75 * (0.55 * ridge * ridge + 0.45 * n2 * n2) * 1.6;
  float lw = exp(-max(p.y - WATER, 0.0) / 26.0);
  float side = smoothstep(10.0, 60.0, abs(p.x));
  vec3 lit = vec3(0.009, 0.034, 0.042) * lw * (0.5 + 0.5 * side) * (1.0 + 0.9 * uBands.x + 1.5 * caveDrop(p) + uSwell);
  float vault = smoothstep(20.0, 90.0, p.y);
  lit += mix(vec3(0.0035, 0.0045, 0.009), vec3(0.004, 0.009, 0.012), vault);    // glow-worm light on the vault
  lit += uWarm * uClear * 0.05 * lw;
  vec3 col = rock * lit;
  // faint rock relief so the cave reads as an enclosed geode: the ellipsoid normal, bumped by a third noise tap
  // (screen-space derivatives, no extra taps), lit by a dim blue-grey ambient, the crystals below and the crack above
  vec3 N = -normalize((p - ${v3c(SHELL_C)}) / ${v3c(SHELL_R.clone().multiply(SHELL_R))});
  float n3 = wfNoise3(p * vec3(0.16, 0.24, 0.16) + 9.1);
  float h = 0.5 * ridge + 0.3 * n2 + 0.45 * (1.0 - abs(2.0 * n3 - 1.0));   // ridged: crags and ledges, not clouds
  vec3 dpx = dFdx(p), dpy = dFdy(p);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  N = normalize(abs(det) * N - 8.0 * grad);
  vec3 toCrack = vec3(-15.0, 92.0, -105.0) - p;
  float dc = length(toCrack);
  float crackL = max(dot(N, toCrack / dc), 0.0) * exp(-dc / 70.0) * (1.0 + 0.6 * uBands.z);
  vec3 toLake = vec3(0.0, WATER + 4.0, clamp(p.z, -170.0, -10.0)) - p;
  float crysL = max(dot(N, normalize(toLake)), 0.0) * lw * (1.0 + 0.9 * uBands.x + 1.5 * caveDrop(p) + uSwell);
  float relief = 0.35 + 0.65 * max(dot(N, normalize(EYE + vec3(0.0, 40.0, -60.0) - p)), 0.0);
  vec3 rockC = vec3(0.0032, 0.0042, 0.0068) * relief * (0.55 + 0.6 * h)
             + vec3(0.008, 0.024, 0.03) * crysL
             + vec3(0.07, 0.085, 0.11) * crackL;
  col += rockC * (0.7 + 0.5 * rock);
  // the crack in the vault
  float cx = -15.0 + 6.0 * sin(p.z * 0.06) + (n2 - 0.5) * 6.0 + (n1 - 0.5) * 3.0;
  float zw = smoothstep(${f3(CRACK_Z0)}, ${f3(CRACK_Z0 + 18)}, p.z) * (1.0 - smoothstep(${f3(CRACK_Z1 - 18)}, ${f3(CRACK_Z1)}, p.z));
  float hi = smoothstep(55.0, 85.0, p.y);
  float dx = abs(p.x - cx);
  float w = 0.25 + 1.3 * n1 * n1;
  float crack = exp(-dx * dx / w) * zw * hi * (0.5 + 0.8 * n2);
  float halo = exp(-dx / 22.0) * zw * hi;
  vec3 crackC = vec3(0.75, 0.88, 1.0);
  col += crackC * (crack * 2.0 + halo * 0.11 * (0.3 + rock));
  col *= uMaster * mix(1.0, 0.5, uCold) * caveCone(p);
  col *= exp(-length(p - EYE) / 420.0);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---- the lake ----------------------------------------------------------------------------------------------------
const WATER_VERT = SHELL_VERT;
const WATER_FRAG = /* glsl */ `
varying vec3 vWP;
${NOISE_GLSL}
${LIGHT_GLSL}
void main() {
  vec3 p = vWP;
  vec3 V = normalize(cameraPosition - p);
  float graze = pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
  float n = wfNoise(p.xz * 0.05 + vec2(uTime * 0.02, -uTime * 0.013));
  float r = wfNoise(p.xz * 0.35 + vec2(-uTime * 0.05, uTime * 0.04));
  float dist = length(p.xz - vec2(0.0, -20.0));
  vec3 col = vec3(0.0015, 0.003, 0.007);
  col += vec3(0.002, 0.008, 0.011) * graze * (0.6 + 0.8 * n * r) * (1.0 + 0.6 * uBands.x + caveDrop(p));
  // mist hugging the far water
  float mist = smoothstep(60.0, 230.0, dist) * (0.55 + 0.45 * n);
  col += vec3(0.005, 0.01, 0.014) * mist * (1.0 + 0.4 * caveDrop(p) + uSwell);
  col += uWarm * uClear * 0.012 * mist;
  // a faint dark ring of calm water around the platform
  col *= mix(1.0, 0.6, exp(-dot(p.xz, p.xz) / 20.0));
  col *= uMaster * mix(1.0, 0.6, uCold);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---- glow-worms (vault) and drifting motes: Points ----------------------------------------------------------------
const WORM_VERT = /* glsl */ `
attribute vec4 aW;             // x phase, y size (m), z mirror, w tint 0..1
uniform float uHalfH;
varying vec3 vColor;
varying float vY, vMir;
${LIGHT_GLSL}
void main() {
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  float tw = 0.55 + 0.45 * sin(uTime * (0.25 + aW.x * 0.5) + aW.x * 60.0);
  vec3 c = mix(vec3(0.2, 1.0, 0.8), vec3(0.45, 0.8, 1.0), aW.w * aW.w) * tw * (0.6 + 0.25 * uBands.z + 0.6 * caveDrop(position) + 0.3 * uSwell);
  c = mix(c, vec3(1.0, 0.75, 0.5), uClear * 0.4);
  c *= uMaster * (1.0 - 0.6 * uCold) * caveCone(position);
  if (aW.z > 0.5) c *= 0.22;
  vColor = c; vY = position.y; vMir = aW.z;
  gl_PointSize = max(1.0, aW.y * projectionMatrix[1][1] * uHalfH / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const POINT_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vY, vMir;
void main() {
  if (vMir > 0.5 ? vY > ${f3(WATER)} : vY < ${f3(WATER)}) discard;
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d) * 4.0;
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 3.5) * (1.0 - r2);
  gl_FragColor = vec4(vColor * a, 1.0);
  ${OUTPUT_GLSL}
}`;
const MOTE_VERT = /* glsl */ `
attribute vec4 aM;             // x phase, y size (m), z rise range (m), w colour pick
uniform float uHalfH;
uniform vec3 uMoteA, uMoteB, uMoteC;
varying vec3 vColor;
varying float vY, vMir;
${LIGHT_GLSL}
void main() {
  float ph = aM.x * 6.2832;
  float t = uTime * (0.6 + aM.x * 0.5);
  float rise = mod(uTime * (0.12 + 0.1 * aM.x) + aM.x * 40.0, aM.z);
  vec3 p = position + vec3(sin(t * 0.21 + ph) * 0.7, rise, cos(t * 0.17 + ph * 1.7) * 0.7);
  float fade = smoothstep(0.0, 1.5, rise) * (1.0 - smoothstep(aM.z - 2.0, aM.z, rise));
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  vec3 c = aM.w < 0.7 ? uMoteA : (aM.w < 0.85 ? uMoteB : uMoteC);
  c *= fade * (0.35 + 0.25 * uBands.z + 0.25 * uBands.y + 0.8 * caveDrop(p) + 0.3 * uSwell + 0.4 * uClear);
  c *= uMaster * (1.0 - 0.6 * uCold) * caveCone(p);
  vColor = c; vY = 1.0; vMir = 0.0;
  gl_PointSize = max(1.0, aM.y * projectionMatrix[1][1] * uHalfH / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

// ---- light shafts from the crack (open cones, additive) -----------------------------------------------------------
const SHAFT_VERT = /* glsl */ `
varying vec3 vWP, vN;
varying float vV;
void main() {
  mat4 M = modelMatrix * instanceMatrix;
  vec4 wp = M * vec4(position, 1.0);
  vWP = wp.xyz; vN = normalize(mat3(M) * normal); vV = -position.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const SHAFT_FRAG = /* glsl */ `
varying vec3 vWP, vN;
varying float vV;
${LIGHT_GLSL}
void main() {
  vec3 V = normalize(cameraPosition - vWP);
  float ndv = abs(dot(normalize(vN), V));
  float a = pow(ndv, 4.0) * smoothstep(0.0, 0.2, vV) * (1.0 - smoothstep(0.3, 1.0, vV));
  float drift = 0.75 + 0.25 * sin(vV * 9.0 - uTime * 0.35 + vWP.x * 0.05);
  vec3 col = vec3(0.55, 0.72, 0.9) * a * drift * 0.07 * (1.0 + 0.8 * caveDrop(vWP) + 0.6 * uSwell + uClear * 0.5);
  col *= uMaster * (1.0 - 0.8 * uCold) * caveCone(vWP);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Palette of the cave's own crystals (sRGB hex → linear)
// ---------------------------------------------------------------------------------------------------------------
const TINTS = [
  [0.40, 0x19d9c4],   // teal
  [0.30, 0x86dcff],   // ice
  [0.13, 0x3f86ff],   // deep blue
  [0.14, 0x8f63ff],   // violet
  [0.03, 0xff9f7c],   // rose-gold vein (light only in the fracture veils: info.z = 1)
];
function pickTint(r) {
  let acc = 0;
  for (const [w, hex] of TINTS) { acc += w; if (r < acc) return new THREE.Color(hex); }
  return new THREE.Color(TINTS[0][1]);
}

/**
 * Build the crystal cave.
 * @param {{renderer: THREE.WebGLRenderer, quality?: 'high'|'low', palette: {left:number, right:number, accent:number}}} ctx
 * @returns {import('../core/types.js').Environment}
 */
export function create({ renderer, quality = 'high', palette }) {
  const low = quality === 'low';
  const rand = rng(0xC7157A1);
  const R = (a, b) => a + (b - a) * rand();
  const group = new THREE.Group();
  group.name = 'env-crystal';

  // ---- shared uniforms ---------------------------------------------------------------------------------------
  const U = {
    uTime: { value: 0 }, uBeat: { value: 0 }, uDown: { value: 0 }, uWave: { value: 0.3 }, uBase: { value: 0.2 },
    uDropT: { value: 99 }, uDropAmp: { value: 0 }, uMaster: { value: 1 }, uClear: { value: 0 }, uCold: { value: 0 },
    uSwell: { value: 0 }, uBands: { value: new THREE.Vector3() },
    uHit0: { value: new THREE.Vector4(0, -999, 0, 0) }, uHit1: { value: new THREE.Vector4(0, -999, 0, 0) },
    uHitC0: { value: new THREE.Color() }, uHitC1: { value: new THREE.Color() }, uWarm: { value: new THREE.Color(0xffb27a) },
    uHalfH: { value: 540 },
  };

  // ---- crystals: generate clusters ---------------------------------------------------------------------------
  const crystals = [];   // { pos, quat, scale, col, info, tip, len, r, cls }
  const up = new THREE.Vector3(0, 1, 0);
  const tmpV = new THREE.Vector3(), tmpA = new THREE.Vector3();
  const twist = new THREE.Quaternion();

  /** Try to place one crystal; returns true if it fits. */
  function place(base, axis, len, r, cls, band) {
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const rad = r * 1.18 * (t < 0.74 ? 1 : 1 - (t - 0.74) / 0.26) + 0.25;   // 1.18: the instance's squash
      tmpV.copy(base).addScaledVector(axis, len * t);
      if (tmpV.y < WATER - 0.5 && i > 0 && axis.y < 0) break;           // ceiling crystal dipping into the lake: ignore the rest
      if (forbidden(tmpV.x, tmpV.y, tmpV.z, rad, 17)) return false;
      if (tmpV.y > WATER && forbidden(tmpV.x, 2 * WATER - tmpV.y, tmpV.z, rad, 13)) return false;
      if (i === 10 && shellK(tmpV.x, tmpV.y, tmpV.z) > 0.985) return false;
    }
    const quat = new THREE.Quaternion().setFromUnitVectors(up, axis);
    twist.setFromAxisAngle(up, rand() * Math.PI);
    quat.multiply(twist);
    const sq = R(0.75, 1.15);
    const tr = rand(), col = pickTint(tr);
    crystals.push({
      pos: base.clone(), quat, scale: new THREE.Vector3(r * sq, len, r / sq),
      col, info: new THREE.Vector4(band, rand(), tr >= 0.97 ? 1 : 0, cls),
      tip: base.clone().addScaledVector(axis, len * 0.97), len, r, cls,
    });
    return true;
  }
  /** A direction within maxDeg of `around`, biased by `lean`. */
  function jitterDir(around, maxDeg) {
    const a = rand() * Math.PI * 2, b = Math.sqrt(rand()) * maxDeg * DEG;
    tmpA.set(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b));
    return new THREE.Vector3().copy(tmpA).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, around)).normalize();
  }
  const smallMul = low ? 0.5 : 1;

  /**
   * A cluster at `site` growing along `axis`. size: 'giant' | 'big' | 'mid' | 'small'.
   * ceiling: crystals hang (axis points down).
   */
  function cluster(site, axis, size, mode = 'floor') {
    const ceiling = mode === 'ceil';
    /** Put a base point back onto the surface the cluster grows from (vault / wall), offsets taken in its plane. */
    const anchor = (b) => {
      if (ceiling) { const top = shellTop(b.x, b.z); if (top === null) return false; b.y = top * 0.995 + 1; }
      else if (mode === 'wall') {
        b.y = site.y + (b.x - site.x);                     // horizontal x offset reused as a vertical one
        const u = 1 - ((b.y - SHELL_C.y) / SHELL_R.y) ** 2 - ((b.z - SHELL_C.z) / SHELL_R.z) ** 2;
        if (u <= 0.02) return false;
        b.x = Math.sign(site.x) * (SHELL_R.x * Math.sqrt(u) * 0.985 - 0.5);
      }
      return true;
    };
    const spec = {
      giant: { n: [1, 3], r: [2.6, 6.5], l: [34, 92], med: [4, 8], sm: [8, 16], spread: 7 },
      big: { n: [1, 2], r: [1.2, 2.6], l: [12, 30], med: [3, 6], sm: [6, 12], spread: 5 },
      mid: { n: [0, 1], r: [0.7, 1.3], l: [5, 11], med: [2, 5], sm: [6, 12], spread: 3.5 },
      small: { n: [0, 0], r: [0, 0], l: [0, 0], med: [0, 2], sm: [5, 10], spread: 2.2 },
    }[size];
    const sideBand = rand() < 0.5 ? 1 : 2;
    const nBig = Math.round(R(spec.n[0], spec.n[1] + 0.49));
    const base = new THREE.Vector3();
    for (let i = 0; i < nBig; i++) {
      for (let k = 0; k < 8; k++) {
        base.copy(site).add(tmpV.set(R(-1, 1) * spec.spread * 0.4, 0, R(-1, 1) * spec.spread * 0.4));
        if (!anchor(base)) continue;
        if (place(base, jitterDir(axis, 14), R(spec.l[0], spec.l[1]), R(spec.r[0], spec.r[1]), size === 'giant' ? 1 : 0.8, 0)) break;
      }
    }
    const nMed = Math.round(R(spec.med[0], spec.med[1]) * 0.7);
    for (let i = 0; i < nMed; i++) {
      for (let k = 0; k < 6; k++) {
        base.copy(site).add(tmpV.set(R(-1, 1) * spec.spread, 0, R(-1, 1) * spec.spread));
        if (!anchor(base)) continue;
        const s = size === 'giant' ? 1 : size === 'big' ? 0.7 : 0.45;
        if (place(base, jitterDir(axis, 38), R(4, 14) * s, R(0.45, 1.3) * s, 0.5, rand() < 0.7 ? 1 : 0)) break;
      }
    }
    const nSm = Math.round(R(spec.sm[0], spec.sm[1]) * smallMul);
    for (let i = 0; i < nSm; i++) {
      for (let k = 0; k < 5; k++) {
        const a = rand() * Math.PI * 2, d = spec.spread * (0.4 + 1.1 * Math.sqrt(rand()));
        base.copy(site).add(tmpV.set(Math.cos(a) * d, 0, Math.sin(a) * d));
        if (!anchor(base)) continue;
        // small ones lean away from the cluster centre, like a druse
        const out = (mode === 'wall' ? tmpA.set(0, Math.cos(a), Math.sin(a)) : tmpA.set(Math.cos(a), 0, Math.sin(a))).multiplyScalar(0.6).add(axis).normalize().clone();
        if (place(base, jitterDir(out, 30), R(0.7, 3.6), R(0.1, 0.42), 0.15, rand() < 0.75 ? 2 : sideBand)) break;
      }
    }
  }

  const site = new THREE.Vector3();
  // (1) framing giants along both sides of the corridor, receding into the dark
  const frameZ = [-16, -28, -40, -56, -74, -96, -122, -152, -185, -215, 8, 26, 48];
  for (const z of frameZ) {
    for (const s of [-1, 1]) {
      const minX = Math.max(7, Math.abs(z) * Math.tan(19 * DEG) + 4);
      site.set(s * R(minX, minX + 16), WATER - 1.2, z + R(-5, 5));
      const lean = new THREE.Vector3(-s * R(0.05, 0.45), 1, R(-0.2, 0.2)).normalize();   // mostly leaning in over the corridor
      cluster(site, lean, z > 0 ? 'big' : (Math.abs(z) < 20 ? 'mid' : Math.abs(z) < 35 ? 'big' : 'giant'));
    }
  }
  // (2) clusters scattered over the lake, further out
  for (let i = 0; i < 34; i++) {
    const s = rand() < 0.5 ? -1 : 1;
    site.set(s * R(20, 108), WATER - 1.2, R(-300, 90));
    if (shellK(site.x, 0, site.z) > 0.9) { i--; continue; }
    cluster(site, new THREE.Vector3(R(-0.5, 0.5), 1, R(-0.4, 0.4)).normalize(), rand() < 0.4 ? 'giant' : rand() < 0.6 ? 'big' : 'mid');
  }
  // (3) foreground druses near the player at the sides (scale reference, hit glints)
  const glintSites = [[], []];
  const fg = [[-4.2, 0.5], [4.4, 0.8], [-6.5, -3], [6.8, -2.5], [-5.6, -11], [6, -12.5], [-4.6, 4], [4.8, 4.5], [-9, -18], [9.5, -19]];
  for (const [x, z] of fg) {
    site.set(x, WATER - 0.6, z);
    const before = crystals.length;
    cluster(site, new THREE.Vector3(Math.sign(x) * 0.35, 1, 0).normalize(), Math.abs(z) > 10 ? 'mid' : 'small');
    for (let i = before; i < crystals.length; i++) glintSites[x < 0 ? 0 : 1].push(crystals[i].tip.clone());
  }
  // (4) hanging from the vault
  for (let i = 0; i < 22; i++) {
    const x = R(-95, 95), z = R(-260, 60);
    const top = shellTop(x, z);
    if (top === null || top < 40) { i--; continue; }
    site.set(x, top * 0.995 + 2, z);
    cluster(site, new THREE.Vector3(R(-0.3, 0.3), -1, R(-0.3, 0.3)).normalize(), rand() < 0.35 ? 'giant' : 'big', 'ceil');
  }
  // (5) growing out of the side walls, pointing inwards (the geode lining)
  for (let i = 0; i < 0; i++) {   // (disabled: wall clusters read as floating debris against the dark shell)
    const a = R(0.15, 0.85) * Math.PI * (rand() < 0.5 ? 1 : -1);   // around the cave (not straight ahead / behind)
    const z = R(-270, 70), y = R(8, 70);
    const s = Math.sign(a);
    // find the wall at this (y, z) on side s
    const u = 1 - ((y - SHELL_C.y) / SHELL_R.y) ** 2 - ((z - SHELL_C.z) / SHELL_R.z) ** 2;
    if (u <= 0.05) continue;
    const x = s * SHELL_R.x * Math.sqrt(u) * 0.985;
    site.set(x, y, z);
    const inward = new THREE.Vector3(-s, R(0.7, 1.6), R(-0.3, 0.3)).normalize();
    cluster(site, inward, rand() < 0.6 ? 'giant' : 'big', 'wall');
  }

  // ---- crystals: instanced meshes ----------------------------------------------------------------------------
  const geo = crystalGeometry();
  const N = crystals.length;
  const mkMesh = (list, mirror) => {
    const g = geo.clone();
    const col = new Float32Array(list.length * 3), info = new Float32Array(list.length * 4);
    list.forEach((c, i) => { col.set([c.col.r, c.col.g, c.col.b], i * 3); info.set([c.info.x, c.info.y, c.info.z, c.info.w], i * 4); });
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
    const mat = new THREE.ShaderMaterial({
      vertexShader: CRYSTAL_VERT, fragmentShader: CRYSTAL_FRAG,
      uniforms: { ...U, uMirror: { value: mirror ? 1 : 0 } },
      side: mirror ? THREE.BackSide : THREE.FrontSide,   // the mirror matrix flips the winding
      ...(mirror ? { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false } : {}),
    });
    const mesh = new THREE.InstancedMesh(g, mat, list.length);
    const m = new THREE.Matrix4(), flip = new THREE.Matrix4().makeTranslation(0, 2 * WATER, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    list.forEach((c, i) => { m.compose(c.pos, c.quat, c.scale); if (mirror) m.premultiply(flip); mesh.setMatrixAt(i, m); });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  };
  const crystalMesh = mkMesh(crystals, false);
  crystalMesh.renderOrder = 0;
  group.add(crystalMesh);
  // reflections (the costliest layer: additive overdraw): on low only the giant columns are mirrored
  const mirrored = crystals.filter((c) => (low ? c.cls >= 0.8 : c.cls > 0.1) && c.pos.y < 10);
  const mirrorMesh = mkMesh(mirrored, true);
  mirrorMesh.renderOrder = -50;
  group.add(mirrorMesh);

  // ---- tip glows -----------------------------------------------------------------------------------------------
  const glows = [];
  for (const c of crystals) {
    const p = c.cls >= 0.8 ? 1 : c.cls >= 0.5 ? 0.45 : 0.12;
    if (rand() > p) continue;
    const size = c.cls >= 0.8 ? c.r * 2.6 : c.cls >= 0.5 ? c.r * 3 : c.r * 5;
    glows.push({ pos: c.tip, size, col: c.col, info: c.info, mir: 0 });
    if (!low && c.pos.y < 10 && c.tip.y > WATER) glows.push({ pos: new THREE.Vector3(c.tip.x, 2 * WATER - c.tip.y, c.tip.z), size, col: c.col, info: c.info, mir: 1 });
  }
  // the crack's own glow (band 3 = steady)
  for (let i = 0; i < 4; i++) {
    const z = THREE.MathUtils.lerp(CRACK_Z0 + 12, CRACK_Z1 - 12, i / 3);
    const top = shellTop(crackX(z), z);
    glows.push({ pos: new THREE.Vector3(crackX(z), top - 3, z), size: 22, col: new THREE.Color(0.06, 0.085, 0.11), info: new THREE.Vector4(3, i / 4, 0, 1), mir: 0 });
  }
  const gGeo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  gGeo.index = quad.index;
  gGeo.setAttribute('position', quad.getAttribute('position'));
  gGeo.setAttribute('uv', quad.getAttribute('uv'));
  {
    const n = glows.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), info = new Float32Array(n * 4), sz = new Float32Array(n * 2);
    glows.forEach((g, i) => { pos.set([g.pos.x, g.pos.y, g.pos.z], i * 3); col.set([g.col.r, g.col.g, g.col.b], i * 3); info.set([g.info.x, g.info.y, g.info.z, g.info.w], i * 4); sz.set([g.size, g.mir], i * 2); });
    gGeo.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
    gGeo.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 3));
    gGeo.setAttribute('iInfo', new THREE.InstancedBufferAttribute(info, 4));
    gGeo.setAttribute('iSize', new THREE.InstancedBufferAttribute(sz, 2));
    gGeo.instanceCount = n;
  }
  quad.dispose();
  const glowMesh = new THREE.Mesh(gGeo, new THREE.ShaderMaterial({
    vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: { ...U, uMap: { value: glowTexture() } },
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  glowMesh.frustumCulled = false;
  glowMesh.renderOrder = 2;
  group.add(glowMesh);

  // ---- shell ---------------------------------------------------------------------------------------------------
  const sGeo = new THREE.SphereGeometry(1, 72, 44);
  {
    const p = sGeo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const d = 1 + 0.045 * Math.sin(x * 7.1 + z * 3.3) * Math.sin(y * 5.7 + 1.3) + 0.03 * Math.sin(z * 13.1 + y * 9.4) + 0.015 * Math.sin(x * 23 + y * 17);
      p.setXYZ(i, x * d * SHELL_R.x + SHELL_C.x, y * d * SHELL_R.y + SHELL_C.y, z * d * SHELL_R.z + SHELL_C.z);
    }
    sGeo.computeBoundingSphere();
  }
  const shell = new THREE.Mesh(sGeo, new THREE.ShaderMaterial({
    vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, uniforms: { ...U, uCrackC: { value: new THREE.Vector3() } }, side: THREE.BackSide, depthWrite: false,
  }));
  shell.renderOrder = -100;
  shell.frustumCulled = false;
  group.add(shell);

  // ---- lake ------------------------------------------------------------------------------------------------------
  const lake = new THREE.Mesh(new THREE.CircleGeometry(420, 48).rotateX(-Math.PI / 2).translate(0, WATER, -100),
    new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms: U, depthWrite: false }));
  lake.renderOrder = -60;
  lake.frustumCulled = false;
  group.add(lake);

  // ---- glow-worms -------------------------------------------------------------------------------------------------
  {
    const n = low ? 2600 : 5200;
    const pos = [], aw = [];
    let tries = 0;
    while (pos.length / 3 < n * 2 && tries++ < n * 6) {
      // a direction on the upper shell (clumped a little)
      const u = rand() * 2 - 1, a = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const dx = Math.cos(a) * s, dy = Math.abs(u) * 0.95 + 0.05, dz = Math.sin(a) * s;
      const k = 0.965 + rand() * 0.02;
      const x = SHELL_C.x + dx * SHELL_R.x * k, y = SHELL_C.y + dy * SHELL_R.y * k, z = SHELL_C.z + dz * SHELL_R.z * k;
      if (y < 22) continue;
      if (forbidden(x, y, z, 2, 15)) continue;
      // clumping: keep fewer where a slow pattern is low
      if (Math.sin(x * 0.05) * Math.sin(z * 0.04 + 1.1) + 0.4 < rand() * 1.2 - 0.4) continue;
      const ph = rand(), sz = R(0.35, 0.9) * (rand() < 0.06 ? 2.0 : 1), tint = rand();
      pos.push(x, y, z); aw.push(ph, sz, 0, tint);
      if (rand() < 0.6) { pos.push(x, 2 * WATER - y, z); aw.push(ph, sz, 1, tint); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 4));
    var worms = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: WORM_VERT, fragmentShader: POINT_FRAG, uniforms: U, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    worms.frustumCulled = false;
    worms.renderOrder = -55;
    group.add(worms);
  }

  // ---- motes --------------------------------------------------------------------------------------------------
  const moteU = { uMoteA: { value: new THREE.Color(0x9fefff) }, uMoteB: { value: new THREE.Color() }, uMoteC: { value: new THREE.Color() } };
  {
    const n = low ? 700 : 1400;
    const pos = [], am = [];
    let tries = 0;
    while (pos.length / 3 < n && tries++ < n * 20) {
      const x = R(-70, 70), z = R(-160, 50), y = R(WATER + 0.2, 14), range = R(4, 16);
      // the whole rising column (± wobble) must stay out of the corridor and the calm cone
      if (forbidden(x, y, z, 1.2, 16) || forbidden(x, y + range * 0.5, z, 1.2, 16) || forbidden(x, y + range, z, 1.2, 16)) continue;
      if (Math.hypot(x, z) > 25 && rand() < 0.5) continue;   // denser near the player
      pos.push(x, y, z); am.push(rand(), R(0.05, 0.14), range, rand());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(am, 4));
    var motes = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: MOTE_VERT, fragmentShader: POINT_FRAG, uniforms: { ...U, ...moteU }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    motes.frustumCulled = false;
    motes.renderOrder = 3;
    group.add(motes);
  }

  // ---- shafts ----------------------------------------------------------------------------------------------------
  {
    const shafts = low
      ? [[-122, -1, 46, -62], [-96, -1, 62, -96]]
      : [[-128, -1, 50, -78], [-112, -1, 40, -46], [-96, -1, 66, -100], [-86, 1, 34, -58]];
    const sg = new THREE.CylinderGeometry(0.45, 1, 1, 18, 1, true).translate(0, -0.5, 0);
    const mesh = new THREE.InstancedMesh(sg, new THREE.ShaderMaterial({
      vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG, uniforms: U, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }), shafts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    shafts.forEach(([z0, s, x1, z1], i) => {
      const top = new THREE.Vector3(crackX(z0), shellTop(crackX(z0), z0) - 2, z0);
      const bot = new THREE.Vector3(s * x1, WATER, z1);
      const dir = bot.clone().sub(top);
      const len = dir.length();
      q.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
      m.compose(top, q, new THREE.Vector3(7, len, 7));
      mesh.setMatrixAt(i, m);
    });
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    group.add(mesh);
  }

  // ---- state --------------------------------------------------------------------------------------------------
  const st = {
    bass: 0, mid: 0, treble: 0, energy: 0.3, energyT: 0.5, act: 0, dropAge: 99, build: 0, buildTimer: 0,
    swell: 0, sectionSwell: 0, dip: 0, cold: 0, coldT: 0, clear: 0, clearT: 0, hit: [0, 0], lastBeat: 0,
  };
  const approach = (v, t, rate, dt) => v + (t - v) * (1 - Math.exp(-rate * dt));
  const v2 = new THREE.Vector2();

  function setPalette(p) {
    if (!p) return;
    U.uHitC0.value.set(p.left); U.uHitC1.value.set(p.right);
    moteU.uMoteB.value.set(p.left).multiplyScalar(0.8);
    moteU.uMoteC.value.set(p.right).multiplyScalar(0.8);
  }
  setPalette(palette);

  function update(dt, frame) {
    dt = Math.min(dt, 0.05);
    const playing = !!frame.playing;
    const time = frame.time;
    st.lastBeat = frame.beat;
    st.act = approach(st.act, playing ? 1 : 0, 0.8, dt);
    st.energy = approach(st.energy, playing ? (frame.energy ?? st.energyT) : 0.25, 0.5, dt);
    st.bass = approach(st.bass, (frame.bass || 0) * (0.3 + 0.7 * st.act), 10, dt);
    st.mid = approach(st.mid, (frame.mid || 0) * (0.3 + 0.7 * st.act), 8, dt);
    st.treble = approach(st.treble, (frame.treble || 0) * (0.3 + 0.7 * st.act), 8, dt);
    if (st.buildTimer > 0) st.buildTimer -= dt;
    st.build = approach(st.build, st.buildTimer > 0 ? 1 : 0, st.buildTimer > 0 ? 0.35 : 1.5, dt);
    st.dropAge += dt;
    st.sectionSwell = approach(st.sectionSwell, 0, 0.5, dt);
    st.cold = approach(st.cold, st.coldT, 0.6, dt);
    st.clear = approach(st.clear, st.clearT, 0.5, dt);
    st.dip = approach(st.dip, 0, 1.2, dt);
    st.hit[0] = approach(st.hit[0], 0, 2.5, dt); st.hit[1] = approach(st.hit[1], 0, 2.5, dt);

    const breath = 0.5 + 0.5 * Math.sin(time * 0.55);
    U.uTime.value = time;
    U.uBeat.value = frame.beat || 0;
    U.uBands.value.set(st.bass * 0.9, st.mid * 0.7, st.treble * 0.8);
    U.uBase.value = THREE.MathUtils.lerp(0.05 + 0.04 * breath, 0.04 + 0.08 * st.energy, st.act) + 0.08 * st.build;
    U.uWave.value = THREE.MathUtils.lerp(0.16, 0.3 + 0.6 * st.energy, st.act) * (1 + 0.6 * st.build);
    U.uDropT.value = st.dropAge;
    U.uDropAmp.value = st.dropAge < 20 ? 1 : 0;
    U.uSwell.value = 0.25 * st.build + 0.35 * st.sectionSwell + 0.12 * (frame.beatPulse || 0) * st.act;
    U.uMaster.value = (1 - 0.82 * st.cold) * (1 - 0.25 * st.dip);
    U.uCold.value = st.cold;
    U.uClear.value = st.clear;
    U.uHit0.value.w = st.hit[0]; U.uHit1.value.w = st.hit[1];
    const xr = renderer.xr && renderer.xr.isPresenting;
    U.uHalfH.value = xr ? 880 : renderer.getDrawingBufferSize(v2).y * 0.5;
  }

  function onEvent(e) {
    switch (e.type) {
      case 'beat': if (e.downbeat) U.uDown.value = Math.round(st.lastBeat) % 4; break;
      case 'section': st.energyT = e.energy ?? 0.5; st.sectionSwell = 0.6 + 0.4 * (e.energy ?? 0.5); break;
      case 'build': st.buildTimer = 12; break;
      case 'drop': st.dropAge = 0; st.buildTimer = 0; st.energyT = Math.max(st.energyT, e.energy ?? 1); break;
      case 'accent': st.sectionSwell = Math.max(st.sectionSwell, 0.3 * (e.strength ?? 1)); break;
      case 'hit': {
        const h = e.hand === 0 ? 0 : 1;
        const list = glintSites[h];
        if (list.length) { const p = list[Math.floor(rand() * list.length)]; (h ? U.uHit1 : U.uHit0).value.set(p.x, p.y, p.z, 0); }
        st.hit[h] = 1;
        break;
      }
      case 'miss': st.dip = 1; break;
      case 'combo': st.sectionSwell = Math.max(st.sectionSwell, Math.min(0.6, 0.2 + 0.05 * (e.value ?? 2))); break;
      case 'fail': st.coldT = 1; st.clearT = 0; break;
      case 'clear': st.clearT = 1; st.coldT = 0; break;
      case 'start': st.coldT = 0; st.clearT = 0; st.dropAge = 99; st.buildTimer = 0; break;
      default: break;
    }
  }

  function dispose() { disposeObject(group); }

  group.userData.stats = { crystals: N, mirrored: mirrored.length, glows: glows.length };
  return { group, update, onEvent, setPalette, dispose };
}
