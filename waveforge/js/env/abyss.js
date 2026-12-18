// js/env/abyss.js — stage world 「深海の庭 ABYSSAL GARDEN」: a garden on the sea floor in deep blue water.
// The surface is a dim shimmering ceiling far above (Snell's window + scrolling caustics, in the backdrop dome);
// slanted shafts of light sway down at the sides; bioluminescent jellyfish of every size drift all around and
// contract with the beat; kelp forests and coral spires stand as dark silhouettes with glowing tips / polyps on
// both sides of the corridor, fading into the blue; marine snow drifts everywhere; small glowing fish swirl in
// schools; caustics play on the rippled sand under the platform; and now and then a giant manta or whale
// silhouette glides across the distance (more likely right after a drop). The corridor ahead stays open water.
// All unlit: ShaderMaterials with depth fog computed in the shaders (colour fades to the water backdrop).
// One draw call per layer (instanced / Points) — about 12 calls in total.
import * as THREE from 'three';
import { NOISE_GLSL, OUTPUT_GLSL, disposeObject } from '../gfx/common.js';

// ---------------------------------------------------------------------------------------------------------------
// Layout helpers (world space, player at the origin facing −Z, eyes at 1.6 m)
// ---------------------------------------------------------------------------------------------------------------
const EYE_Y = 1.6;
const DEG = 180 / Math.PI;

/** Small deterministic PRNG (mulberry32). */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const corrHalf = (z) => 2.4 + 0.04 * Math.abs(z);
const corrTop = (z) => 3.4 + 0.05 * Math.abs(z);
/** True when the point (with margin m) stays out of the note corridor and the HUD panel spots. */
function clearOf(x, y, z, m) {
  const inCorr = z < 2 + m && z > -90 - m && Math.abs(x) < corrHalf(z) + m && y > 0.1 - m && y < corrTop(z) + m;
  const inHud = Math.abs(x) > 2.3 - m && Math.abs(x) < 4.6 + m && y > 0.7 - m && y < 2.4 + m && z < -5 + m && z > -8.5 - m;
  return !inCorr && !inHud;
}
/** Angle (deg) between the view straight ahead (−Z from the eye) and the point. */
function offAxis(x, y, z) {
  const l = Math.hypot(x, y - EYE_Y, z) || 1;
  return Math.acos(Math.max(-1, Math.min(1, -z / l))) * DEG;
}
/** Horizontal angle (deg) from −Z. */
const yawOff = (x, z) => Math.abs(Math.atan2(x, -z)) * DEG;

/** Height of the sea floor: a flat bowl under the platform, dunes, hills at the sides, a trench far ahead. */
function floorH(x, z) {
  const r = Math.hypot(x, z);
  const near = smooth(2.5, 14, r);
  let h = -1.8 + near * (0.55 * Math.sin(x * 0.09 + z * 0.04) + 0.35 * Math.sin(z * 0.13 - x * 0.07 + 1.3) + 0.22 * Math.sin((x + z) * 0.21));
  h += smooth(16, 90, Math.abs(x)) * (7 + 3 * Math.sin(z * 0.021 + x * 0.013));
  h += smooth(30, 140, z) * 6;
  h -= smooth(30, 140, -z) * Math.exp(-(x * x) / (45 * 45)) * 18;
  return h;
}

const SHAFT_DIR = new THREE.Vector3(0.25, -1, 0.15).normalize();   // light travels this way
const SUN_UP = SHAFT_DIR.clone().negate();                           // towards Snell's window

// ---------------------------------------------------------------------------------------------------------------
// Shared GLSL: water colour, fog, mood (fail = dim and cold)
// ---------------------------------------------------------------------------------------------------------------
const COMMON_GLSL = /* glsl */ `
uniform vec3 uDeep, uHorizon, uUp, uSurf, uSunUp, uLeft, uRight;
uniform float uFlow, uPulse, uDown, uBass, uLevel, uEnergy, uBloom, uBuild, uDim, uClear, uHitL, uHitR, uFogD;
vec3 waterCol(vec3 d) {
  vec3 c = mix(uHorizon, uDeep, smoothstep(0.0, -0.55, d.y));
  c = mix(c, uUp, smoothstep(0.0, 1.0, d.y));
  c += uUp * 0.35 * pow(max(dot(d, uSunUp), 0.0), 5.0);
  return c * (1.0 + 0.22 * uBloom + 0.18 * uClear);
}
float fogF(float dist, float k) { return exp(-dist * uFogD * k); }
vec3 fogIt(vec3 col, vec3 wp, float k) {
  vec3 dv = wp - cameraPosition; float dist = length(dv);
  return mix(waterCol(dv / max(dist, 1e-3)), col, fogF(dist, k));
}
vec3 mood(vec3 c) {
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c, l * vec3(0.5, 0.72, 1.1), uDim * 0.75);
  return c * (1.0 - 0.5 * uDim);
}
vec3 sideCol(float side, vec3 own) { return side < -0.5 ? uLeft : (side > 0.5 ? uRight : own); }
float glowA(vec2 uv) { float r = length(uv - 0.5) * 2.0; float k = max(1.0 - r, 0.0); return k * k * (0.25 + 0.75 * k * k) + 0.6 * exp(-r * r * 40.0); }
float sideHit(float side) { return side < -0.5 ? uHitL : (side > 0.5 ? uHitR : 0.0); }
vec3 kelpSway(float ph, float v, float h) {
  float a = pow(v, 1.6) * (0.4 + h * 0.09) * (0.8 + 0.35 * uEnergy);
  return vec3(sin(uFlow * 0.45 + ph + v * 1.8) * a, 0.0, cos(uFlow * 0.33 + ph * 1.37 + v * 1.4) * a * 0.6);
}
`;
const HEAD = `${NOISE_GLSL}\n${COMMON_GLSL}`;

// ---------------------------------------------------------------------------------------------------------------
// Backdrop dome: water gradient, shimmering surface, Snell's window
// ---------------------------------------------------------------------------------------------------------------
const DOME_VERT = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const DOME_FRAG = /* glsl */ `
varying vec3 vW;
uniform sampler2D uCaus;
${HEAD}
void main() {
  vec3 d = normalize(vW - cameraPosition);
  vec3 col = waterCol(d);
  if (d.y > 0.06) {
    vec2 uv = d.xz / d.y * 0.05;
    float c1 = texture2D(uCaus, uv + vec2(uFlow * 0.006, uFlow * 0.002)).r;
    float c2 = texture2D(uCaus, uv * 1.37 + vec2(-uFlow * 0.003, -uFlow * 0.007)).r;
    float k = smoothstep(0.15, 0.85, d.y);
    col += uSurf * pow(c1 * 0.55 + c2 * 0.45, 1.6) * k * (0.5 + 0.15 * uLevel + 0.25 * uClear + 0.12 * uBloom);
    float sw = smoothstep(0.86, 0.995, dot(d, uSunUp));
    col += uSurf * sw * (0.32 + 0.35 * uClear + 0.15 * uBloom) * (0.85 + 0.15 * c1);
  }
  col = mood(col);
  col += (wfHash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Far ridges: two rings of soft silhouettes, a valley straight ahead
// ---------------------------------------------------------------------------------------------------------------
const RIDGE_VERT = /* glsl */ `
attribute float aV;
attribute float aLayer;
varying vec3 vW; varying float vV; varying float vL;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vV = aV; vL = aLayer; gl_Position = projectionMatrix * viewMatrix * w; }`;
const RIDGE_FRAG = /* glsl */ `
varying vec3 vW; varying float vV; varying float vL;
${HEAD}
void main() {
  vec3 d = normalize(vW - cameraPosition);
  vec3 w = waterCol(d);
  float dark = mix(0.55, 0.32, vL) * (1.0 - smoothstep(0.55, 1.0, vV));
  vec3 col = mix(w, uDeep * 0.6, dark);
  gl_FragColor = vec4(mood(col), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Sea floor: rippled sand, caustics, anemone-dark patches
// ---------------------------------------------------------------------------------------------------------------
const FLOOR_VERT = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLOOR_FRAG = /* glsl */ `
varying vec3 vW;
uniform sampler2D uCaus;
uniform vec3 uSand, uCausCol;
${HEAD}
void main() {
  vec3 p = vW;
  vec3 dv = p - cameraPosition; float dist = length(dv);
  float n = wfNoise(p.xz * 0.3);
  float rip = 0.5 + 0.5 * sin(dot(p.xz, vec2(0.83, 0.55)) * 4.2 + n * 5.0);
  vec3 col = uSand * (0.5 + 0.5 * rip) * (0.55 + 0.8 * wfNoise(p.xz * 0.045 + 3.0));
  vec2 cu = p.xz * 0.12;
  float c1 = texture2D(uCaus, cu + vec2(uFlow * 0.021, uFlow * 0.009)).r;
  float c2 = texture2D(uCaus, cu * 1.29 + vec2(-uFlow * 0.012, uFlow * 0.017)).r;
  float ca = min(c1, c2) * 1.6 + c1 * c2 * 0.6;
  float fwd = p.z < 0.0 ? smoothstep(0.16, 0.5, abs(p.x) / (-p.z + 0.01)) : 1.0;
  fwd = mix(1.0, fwd, smoothstep(4.0, 10.0, dist));
  float fade = exp(-dist / 11.0) * fwd;
  col += uCausCol * ca * fade * (0.24 + 0.2 * uBass + 0.6 * uBloom + 0.5 * uClear);
  col = fogIt(col, p, 1.0);
  gl_FragColor = vec4(mood(col), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Kelp: instanced twisting ribbons that sway with the current
// ---------------------------------------------------------------------------------------------------------------
const KELP_VERT = /* glsl */ `
attribute vec3 iBase;
attribute vec4 iPar;     // height, width, phase, twist
attribute float iRot;
varying vec3 vW; varying vec2 vUv;
${HEAD}
void main() {
  float v = position.y, side = position.x;
  float h = iPar.x;
  float ang = iRot + v * iPar.w;
  float w = iPar.y * (0.3 + 0.7 * pow(sin(min(v * 1.08, 1.0) * 3.14159), 0.45)) * (1.0 + 0.2 * sin(v * h * 1.6 + iPar.z * 5.0));
  vec3 lp = vec3(cos(ang) * side * w, v * h, sin(ang) * side * w);
  vec3 wp = iBase + lp + kelpSway(iPar.z, v, h);
  vW = (modelMatrix * vec4(wp, 1.0)).xyz;
  vUv = vec2(side * 2.0, v);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const KELP_FRAG = /* glsl */ `
varying vec3 vW; varying vec2 vUv;
uniform vec3 uKelpDark, uKelpLit;
${HEAD}
void main() {
  float e = abs(vUv.x);
  float rib = 1.0 - smoothstep(0.0, 0.12, e);
  vec3 col = mix(uKelpDark, uKelpLit, clamp(vUv.y * 0.55 + e * 0.45, 0.0, 1.0));
  col *= 0.75 + 0.35 * rib;
  col += uKelpLit * 0.25 * smoothstep(0.75, 1.0, e) * vUv.y;
  col = fogIt(col, vW, 1.0);
  gl_FragColor = vec4(mood(col), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Coral / rock spires: dark tapering towers with glowing polyps and tips
// ---------------------------------------------------------------------------------------------------------------
const SPIRE_VERT = /* glsl */ `
attribute vec3 iBase;
attribute vec4 iPar;     // height, radius, phase, lean
attribute vec4 iCol;     // polyp colour, side
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vV; varying vec4 vCol; varying float vPh;
void main() {
  float v = position.y;
  float a = iPar.z * 6.2831;
  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec3 lp = vec3(position.x * iPar.y, v * iPar.x, position.z * iPar.y);
  lp.xz = R * lp.xz;
  vec3 nn = normal; nn.xz = R * nn.xz;
  lp.x += iPar.w * iPar.x * v * v;
  vO = lp;
  vec3 wp = iBase + lp;
  vW = (modelMatrix * vec4(wp, 1.0)).xyz;
  vN = nn; vV = v; vCol = iCol; vPh = iPar.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const SPIRE_FRAG = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vV; varying vec4 vCol; varying float vPh;
uniform vec3 uRock;
${HEAD}
void main() {
  vec3 n = normalize(vN);
  vec3 dv = vW - cameraPosition; float dist = length(dv);
  vec3 rock = uRock * (0.45 + 0.55 * (n.y * 0.5 + 0.5)) * (0.55 + 0.7 * vV);
  rock += uUp * 0.5 * pow(clamp(dot(n, uSunUp), 0.0, 1.0), 2.0) * (0.3 + 0.7 * vV);
  float nz = wfNoise3(vO * vec3(6.0, 3.0, 6.0) + vPh * 40.0);
  float spot = smoothstep(0.83, 0.86, nz) * smoothstep(0.12, 0.35, vV) * fogF(dist, 2.2);
  float tip = smoothstep(0.86, 1.0, vV);
  vec3 pc = sideCol(vCol.w, vCol.rgb);
  float g = (spot * 0.6 + tip * 1.5) * (0.4 + 0.45 * uPulse + 0.25 * uDown + 0.3 * uEnergy + 1.3 * uBloom + 0.5 * uBuild + 0.9 * sideHit(vCol.w) + 0.5 * uClear);
  float f = fogF(dist, 1.0);
  vec3 col = mix(waterCol(dv / dist), rock, f) + pc * g * fogF(dist, 0.75);
  gl_FragColor = vec4(mood(col), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Anemones: tufts of tentacles on the sand around the platform
// ---------------------------------------------------------------------------------------------------------------
const ANEM_VERT = /* glsl */ `
attribute vec3 iBase;
attribute vec4 iPar;     // size, phase, spread, side
attribute vec3 iCol;
varying vec3 vW; varying float vS; varying float vX; varying vec3 vCol; varying float vSide;
${HEAD}
void main() {
  float s = position.y;                       // 0 root .. 1 tip
  vec2 rd = position.xz;                      // radial direction of this tentacle
  float size = iPar.x;
  float curl = 0.25 + 0.2 * uPulse + 0.15 * uBass;
  vec3 dir = normalize(vec3(rd * iPar.z, 1.0));
  vec3 p = vec3(rd.x, 0.0, rd.y) * 0.14 * size;
  float len = 0.75 * size * (1.0 - 0.12 * uPulse);
  p += vec3(dir.x, dir.z, dir.y) * s * len;
  p += vec3(rd.x, -0.6, rd.y) * s * s * curl * size * 0.5;
  p.x += sin(uFlow * 0.9 + iPar.y + s * 2.0) * s * s * 0.12 * size;
  p.z += cos(uFlow * 0.7 + iPar.y * 1.3 + s * 1.7) * s * s * 0.1 * size;
  vec3 wp = iBase + p;
  vec3 V = normalize(cameraPosition - wp);
  vec3 sd = normalize(cross(vec3(dir.x, dir.z, dir.y), V));
  wp += sd * uv.x * 0.04 * size * (1.0 - 0.7 * s);
  vW = (modelMatrix * vec4(wp, 1.0)).xyz;
  vS = s; vX = uv.x; vCol = iCol; vSide = iPar.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const ANEM_FRAG = /* glsl */ `
varying vec3 vW; varying float vS; varying float vX; varying vec3 vCol; varying float vSide;
${HEAD}
void main() {
  vec3 base = vec3(0.025, 0.012, 0.04) * (0.6 + 0.8 * vS);
  vec3 gc = sideCol(vSide, vCol);
  float g = smoothstep(0.55, 1.0, vS) * (0.45 + 0.5 * uPulse + 0.25 * uBass + 1.2 * uBloom + 0.8 * sideHit(vSide) + 0.4 * uClear);
  vec3 col = base + gc * g * (1.0 - 0.4 * abs(vX));
  col = fogIt(col, vW, 1.0);
  gl_FragColor = vec4(mood(col), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Jellyfish: bell + tentacles + halo in ONE instanced geometry (aPart), additive
// ---------------------------------------------------------------------------------------------------------------
const JELLY_VERT = /* glsl */ `
attribute float aPart;
attribute float aW;
attribute vec3 iPos;
attribute vec4 iPar;     // size, phase, tentacle length factor, downbeat group (0..1)
attribute vec3 iCol;
varying vec2 vUv; varying float vPart; varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vB;
${HEAD}
void main() {
  float size = iPar.x, ph = iPar.y;
  float c = clamp(mix(uPulse, uDown, iPar.w) * 0.85 + 0.18 * (0.5 + 0.5 * sin(uFlow * 1.1 + ph)), 0.0, 1.0);
  vec3 centre = iPos + vec3(sin(uFlow * 0.07 + ph) * 1.1, sin(uFlow * 0.11 + ph * 1.7) * 0.7 + c * 0.08 * size, cos(uFlow * 0.05 + ph * 0.6) * 1.1);
  vec3 wp;
  vN = vec3(0.0, 1.0, 0.0);
  if (aPart < 0.5) {
    float rad = 1.0 - 0.22 * c * smoothstep(0.25, 1.0, uv.y);
    vec3 lp = vec3(position.x * rad, position.y * (1.0 + 0.1 * c), position.z * rad);
    wp = centre + lp * size;
    vN = normalize(position * vec3(1.0, 1.5, 1.0));
  } else if (aPart < 1.5) {
    float s = uv.y;
    float len = size * iPar.z * (aW > 0.08 ? 0.45 : 1.0);
    vec3 root = vec3(position.x * (1.0 - 0.22 * c), position.y, position.z * (1.0 - 0.22 * c)) * size;
    float t = uFlow * 0.9 + ph + position.x * 3.0 + position.z * 2.0;
    vec3 off = vec3(sin(t + s * 4.5) * 0.18 * s, -s * (1.0 - 0.1 * c), cos(t * 0.8 + s * 3.6) * 0.18 * s) * len;
    wp = centre + root + off;
    vec3 V = normalize(cameraPosition - wp);
    vec3 sd = normalize(cross(vec3(0.0, 1.0, 0.0), V));
    wp += sd * uv.x * aW * size * (1.0 - 0.6 * s);
  } else {
    vec3 cr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 cu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    wp = centre + vec3(0.0, 0.25 * size, 0.0) + (cr * position.x + cu * position.y) * size * 2.6;
  }
  vW = (modelMatrix * vec4(wp, 1.0)).xyz;
  vUv = uv; vPart = aPart; vCol = iCol;
  vB = (0.5 + 0.22 * uEnergy + 0.55 * c + 1.3 * uBloom + 0.45 * uBuild + 0.5 * uClear) * fogF(length(vW - cameraPosition), 0.8);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const JELLY_FRAG = /* glsl */ `
varying vec2 vUv; varying float vPart; varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vB;
${HEAD}
void main() {
  vec3 col;
  if (vPart < 0.5) {
    vec3 V = normalize(cameraPosition - vW);
    float fr = 1.0 - abs(dot(normalize(vN), V));
    float canal = pow(0.5 + 0.5 * cos(vUv.x * 6.2832 * 8.0), 6.0) * smoothstep(0.1, 0.8, vUv.y);
    float rim = smoothstep(0.78, 1.0, vUv.y);
    float core = (1.0 - smoothstep(0.0, 0.45, vUv.y)) * 0.5;
    col = vCol * (0.07 + 0.55 * pow(fr, 2.5) + 0.3 * canal + 0.7 * rim) + mix(vCol, vec3(1.0), 0.6) * core * 0.35;
  } else if (vPart < 1.5) {
    col = vCol * 0.38 * pow(1.0 - vUv.y, 1.4) * (1.0 - abs(vUv.x) * 0.6);
  } else {
    col = vCol * glowA(vUv) * 0.13;
  }
  gl_FragColor = vec4(mood(col * vB), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Light shafts: a few long additive ribbons, billboarded around their axis, swaying slowly
// ---------------------------------------------------------------------------------------------------------------
const SHAFT_VERT = /* glsl */ `
attribute vec3 iTop;
attribute vec4 iPar;     // length, width, phase, strength
varying float vS; varying float vX; varying float vI; varying float vPh;
${HEAD}
void main() {
  float s = position.y;
  vec3 dir = uSunUp * -1.0;
  vec3 p = iTop + dir * s * iPar.x;
  p.xz += vec2(sin(uFlow * 0.13 + iPar.z), cos(uFlow * 0.1 + iPar.z * 1.3)) * s * s * iPar.x * 0.07;
  vec3 V = normalize(cameraPosition - p);
  vec3 sd = normalize(cross(dir, V));
  p += sd * position.x * iPar.y * (0.55 + 0.9 * s);
  vec3 w = (modelMatrix * vec4(p, 1.0)).xyz;
  vS = s; vX = position.x; vPh = iPar.z;
  vI = iPar.w * fogF(length(w - cameraPosition), 0.45);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const SHAFT_FRAG = /* glsl */ `
varying float vS; varying float vX; varying float vI; varying float vPh;
uniform vec3 uShaftCol;
${HEAD}
void main() {
  float a = pow(max(1.0 - vX * vX, 0.0), 1.6);
  a *= smoothstep(0.0, 0.12, vS) * pow(1.0 - vS, 1.3);
  float streak = 0.72 + 0.28 * sin(vX * 5.0 + vPh * 3.0 + uFlow * 0.25) * sin(vX * 11.0 - vPh + uFlow * 0.17);
  float gain = 0.75 + 0.25 * uLevel + 0.9 * uBloom + 0.6 * uClear + 0.3 * uBuild;
  vec3 col = uShaftCol * a * streak * vI * gain;
  gl_FragColor = vec4(mood(col), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Points: marine snow (drifting, wrapped in a box) and glow lights (kelp tips, polyps)
// ---------------------------------------------------------------------------------------------------------------
const SNOW_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uPx;
varying vec3 vCol; varying float vA;
${HEAD}
void main() {
  vec3 box = vec3(72.0, 34.0, 72.0);
  vec3 q = fract(aSeed.xyz + vec3(sin(uFlow * 0.05 + aSeed.w * 20.0) * 0.004, -uFlow * 0.0016, uFlow * 0.0011));
  vec3 p = (q - 0.5) * box + vec3(0.0, 14.0, -6.0);
  float hw = 2.6 + 0.04 * abs(p.z), top = 3.6 + 0.05 * abs(p.z);
  bool inC = abs(p.x) < hw && p.y > -0.1 && p.y < top && p.z < 2.2 && p.z > -90.0;
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  float dist = length(p - cameraPosition);
  float sz = (0.035 + 0.06 * fract(aSeed.w * 7.3)) * projectionMatrix[1][1] * uPx / max(-mv.z, 0.1);
  gl_PointSize = inC ? 0.0 : clamp(sz, 0.0, 6.0);
  float sparkle = step(0.82, fract(aSeed.w * 13.7)) * (uBloom * 1.4 + uBuild * 0.4 + uPulse * 0.25);
  vCol = mix(vec3(0.55, 0.7, 0.85), vec3(0.3, 1.0, 0.95), min(sparkle, 1.0)) * (0.32 + sparkle);
  vA = fogF(dist, 1.4) * smoothstep(0.8, 2.5, dist);
  gl_Position = projectionMatrix * mv;
}`;
const SNOW_FRAG = /* glsl */ `
varying vec3 vCol; varying float vA;
${HEAD}
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(1.0 - r, 0.0), 1.5) * vA;
  gl_FragColor = vec4(mood(vCol * a), 1.0);
  ${OUTPUT_GLSL}
}`;
const GLOWP_VERT = /* glsl */ `
attribute vec3 aCol;
attribute vec4 aPar;     // size (m), phase, kelp height (0 = static), v along the kelp
attribute float aSide;
uniform float uPx;
varying vec3 vCol;
${HEAD}
void main() {
  vec3 p = position;
  if (aPar.z > 0.0) p += kelpSway(aPar.y, aPar.w, aPar.z);
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  float dist = length(p - cameraPosition);
  float tw = 0.7 + 0.3 * sin(uFlow * 1.3 + aPar.y * 9.0);
  float b = tw * (0.4 + 0.4 * uPulse + 0.25 * uDown + 0.25 * uEnergy + 1.4 * uBloom + 0.5 * uBuild + 0.9 * sideHit(aSide) + 0.5 * uClear);
  vCol = sideCol(aSide, aCol) * b * fogF(dist, 0.8);
  gl_PointSize = clamp(aPar.x * (1.0 + 0.2 * uPulse + 0.3 * uBloom) * projectionMatrix[1][1] * uPx / max(-mv.z, 0.1), 0.0, 96.0);
  gl_Position = projectionMatrix * mv;
}`;
const GLOWP_FRAG = /* glsl */ `
varying vec3 vCol;
${HEAD}
void main() {
  float g = glowA(gl_PointCoord);
  gl_FragColor = vec4(mood(vCol * g * 0.8), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Fish schools: tiny glowing fish swirling around moving centres, scattering on accents
// ---------------------------------------------------------------------------------------------------------------
const FISH_VERT = /* glsl */ `
attribute vec4 iSch;     // school centre xyz, radius
attribute vec4 iPar;     // phase, speed, y offset, size
uniform float uSwirl, uScatter, uTime;
varying float vZ; varying float vB;
${HEAD}
void main() {
  float ph = iPar.x;
  float a = uSwirl * iPar.y + ph;
  float r = iSch.w * (0.55 + 0.45 * sin(ph * 3.7)) * (1.0 + uScatter * 0.6);
  float hy = iSch.w * 0.32;
  vec3 c = iSch.xyz + vec3(sin(uFlow * 0.03 + iSch.w) * 1.5, sin(uFlow * 0.05 + iSch.x) * 1.0, cos(uFlow * 0.025 + iSch.z) * 1.5);
  c += vec3(cos(a) * r, sin(a * 2.0 + ph) * hy + iPar.z * (1.0 + uScatter), sin(a) * r);
  vec3 T = normalize(vec3(-sin(a) * r, 2.0 * cos(a * 2.0 + ph) * hy, cos(a) * r) * sign(iPar.y));
  vec3 Rt = normalize(cross(T, vec3(0.0, 1.0, 0.0)));
  vec3 U = cross(Rt, T);
  vec3 lp = position;
  lp.x += sin(uTime * 11.0 + ph * 5.0) * 0.18 * max(-lp.z, 0.0);
  vec3 wp = c + (Rt * lp.x + U * lp.y + T * lp.z) * iPar.w;
  vec3 w = (modelMatrix * vec4(wp, 1.0)).xyz;
  vZ = position.z;
  vB = 0.4 * (0.55 + 0.3 * uPulse + 0.9 * uBloom + 0.6 * uScatter + 0.4 * uClear) * fogF(length(w - cameraPosition), 0.9);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const FISH_FRAG = /* glsl */ `
varying float vZ; varying float vB;
uniform vec3 uFishCol;
${HEAD}
void main() {
  vec3 col = uFishCol * (0.45 + 0.75 * smoothstep(-0.6, 0.4, vZ)) * vB;
  gl_FragColor = vec4(mood(col), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// The giant: a manta or whale silhouette (alpha-masked grid), gliding far away
// ---------------------------------------------------------------------------------------------------------------
const GIANT_VERT = /* glsl */ `
uniform float uKind, uBeat, uTime;
varying vec2 vP; varying vec3 vW;
void main() {
  vec3 p = position;                  // x: span −1..1, z: length −1 (tail) .. 1 (head)
  if (uKind < 0.5) p.y += sin(uTime * 0.55 - abs(p.x) * 1.8) * pow(abs(p.x), 1.5) * 0.28;
  else p.y += sin(uTime * 0.45 - p.z * 2.2) * pow(max(0.35 - p.z, 0.0), 1.6) * 0.18;
  vP = position.xz;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const GIANT_FRAG = /* glsl */ `
varying vec2 vP; varying vec3 vW;
uniform float uKind, uAlpha, uTime;
${HEAD}
float mantaMask(vec2 p) {
  float z = p.y, x = abs(p.x);
  float wz = pow(max(1.0 - pow(abs(z - 0.05) / 0.62, 2.0), 0.0), 1.3) * (0.95 + 0.05 * z);
  float body = 1.0 - smoothstep(wz - 0.03, wz + 0.01, x);
  float tail = (1.0 - smoothstep(0.008, 0.02, x)) * step(-1.0, z) * step(z, -0.4);
  float horn = (1.0 - smoothstep(0.03, 0.05, abs(x - 0.13))) * step(0.55, z) * step(z, 0.78);
  return max(max(body, tail), horn);
}
float whaleMask(vec2 p) {
  float z = p.y, x = abs(p.x);
  float bw = 0.13 * sqrt(max(1.0 - pow((z - 0.1) / 0.85, 2.0), 0.0));
  float body = 1.0 - smoothstep(bw - 0.01, bw + 0.005, x);
  float fin = (1.0 - smoothstep(0.0, 0.02, x - (0.42 - (z - 0.3) * 1.6))) * step(0.1, z) * step(z, 0.35) * step(x, 0.42);
  float fl = (1.0 - smoothstep(0.0, 0.02, x - 0.32 * (1.0 - (z + 1.0) / 0.2))) * step(-1.0, z) * step(z, -0.8);
  float stalk = (1.0 - smoothstep(0.02, 0.035, x)) * step(-0.86, z) * step(z, -0.7);
  return max(max(body, fin), max(fl, stalk));
}
void main() {
  float m = uKind < 0.5 ? mantaMask(vP) : whaleMask(vP);
  if (m < 0.01) discard;
  vec3 dv = vW - cameraPosition; float dist = length(dv);
  vec3 w = waterCol(dv / dist);
  vec3 col = mix(w, uDeep * 0.3, 0.3 + 0.45 * fogF(dist, 0.15));
  float dots = step(0.9, wfHash(floor(vP * vec2(40.0, 22.0)))) * (0.5 + 0.5 * sin(uTime * 0.8 + vP.x * 9.0));
  col += vec3(0.2, 0.8, 1.0) * dots * 0.18 * fogF(dist, 0.3);
  gl_FragColor = vec4(mood(col), m * uAlpha);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Baked textures and geometries
// ---------------------------------------------------------------------------------------------------------------
/** A tileable caustics pattern (Voronoi cell edges), made once. */
function makeCaustics(size = 256) {
  const R = rng(91);
  const n = 26, P = [];
  for (let i = 0; i < n; i++) P.push(R(), R());
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      let f1 = 9, f2 = 9;
      for (let i = 0; i < n; i++) {
        let dx = u - P[2 * i], dy = v - P[2 * i + 1];
        dx -= Math.round(dx); dy -= Math.round(dy);
        const d = dx * dx + dy * dy;
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      const e = Math.sqrt(f2) - Math.sqrt(f1);
      const val = Math.pow(Math.max(0, 1 - e / 0.075), 3) * 0.9 + 0.1 * Math.sqrt(f1) * 3;
      const o = (y * size + x) * 4;
      const b = Math.min(255, Math.round(val * 255));
      data[o] = data[o + 1] = data[o + 2] = b; data[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** One jellyfish: bell (part 0), tentacles + oral arms (part 1), halo quad (part 2). */
function jellyGeometry(low) {
  const pos = [], uv = [], part = [], wid = [], idx = [];
  const RS = low ? 12 : 16, RR = 7;
  for (let i = 0; i <= RR; i++) {
    const t = i / RR, th = t * Math.PI * 0.5 * 1.1;
    const r = Math.sin(th) * (1 + 0.1 * t * t), y = Math.cos(th) * 0.72 - 0.08 * t * t;
    for (let j = 0; j <= RS; j++) {
      const a = (j / RS) * Math.PI * 2;
      pos.push(r * Math.cos(a), y, r * Math.sin(a)); uv.push(j / RS, t); part.push(0); wid.push(0);
    }
  }
  for (let i = 0; i < RR; i++) for (let j = 0; j < RS; j++) {
    const a = i * (RS + 1) + j, b = a + RS + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const strip = (x, y, z, w, segs) => {
    const base = pos.length / 3;
    for (let s = 0; s <= segs; s++) for (const sd of [-1, 1]) { pos.push(x, y, z); uv.push(sd, s / segs); part.push(1); wid.push(w); }
    for (let s = 0; s < segs; s++) { const a = base + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  };
  const T = low ? 6 : 10;
  for (let k = 0; k < T; k++) { const a = (k / T) * Math.PI * 2; strip(Math.cos(a) * 0.92, -0.06, Math.sin(a) * 0.92, 0.025, low ? 7 : 10); }
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; strip(Math.cos(a) * 0.18, 0.1, Math.sin(a) * 0.18, 0.11, low ? 5 : 8); }
  const hb = pos.length / 3;
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); uv.push((x + 1) / 2, (y + 1) / 2); part.push(2); wid.push(0); }
  idx.push(hb, hb + 1, hb + 2, hb, hb + 2, hb + 3);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(wid, 1));
  g.setIndex(idx);
  return g;
}

/** A vertical ribbon (x −0.5..0.5, y 0..1) with segs rows. */
function ribbonGeometry(segs) {
  const pos = [], idx = [];
  for (let s = 0; s <= segs; s++) { const v = s / segs; pos.push(-0.5, v, 0, 0.5, v, 0); }
  for (let s = 0; s < segs; s++) { const a = s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** A knobbly tapering tower (y 0..1, radius 1 at the base). */
function spireGeometry(low) {
  const src = new THREE.CylinderGeometry(0.07, 1, 1, low ? 7 : 9, low ? 10 : 14, true);
  src.translate(0, 0.5, 0);
  const p = src.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.22 * Math.sin(y * 17 + a * 3) + 0.12 * Math.sin(y * 41 - a * 5) + 0.25 * Math.sin(y * 6.0 + 1.0) * (1 - y);
    p.setXYZ(i, x * k, y, z * k);
  }
  src.computeVertexNormals();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', src.attributes.position);
  g.setAttribute('normal', src.attributes.normal);
  g.setIndex(src.index);
  return g;
}

/** Anemone tuft: K tentacles (position.xz = radial dir, position.y = s, uv.x = side). */
function anemoneGeometry(K, segs) {
  const pos = [], uv = [], idx = [];
  for (let k = 0; k < K; k++) {
    const a = (k / K) * Math.PI * 2 + (k % 2) * 0.3;
    const base = pos.length / 3;
    for (let s = 0; s <= segs; s++) for (const sd of [-1, 1]) { pos.push(Math.cos(a), s / segs, Math.sin(a)); uv.push(sd, s / segs); }
    for (let s = 0; s < segs; s++) { const b = base + s * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Tiny fish: two crossed diamond-and-tail shapes (6 triangles). */
function fishGeometry() {
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (const ax of [1, 0]) {
    const P = (h, z) => (ax ? [0, h, z] : [h * 0.7, 0, z]);
    tri(P(0, 0.5), P(0.12, 0), P(0, -0.35));
    tri(P(0, 0.5), P(0, -0.35), P(-0.12, 0));
    tri(P(0, -0.3), P(0.16, -0.62), P(-0.16, -0.62));
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const inst = (arr, n) => new THREE.InstancedBufferAttribute(new Float32Array(arr), n);

/** A mesh that draws `count` instances of an InstancedBufferGeometry (never frustum-culled). */
function instanced(geo, mat, count, order = 0) {
  geo.instanceCount = count;
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = order;
  return m;
}

// ---------------------------------------------------------------------------------------------------------------
// create()
// ---------------------------------------------------------------------------------------------------------------
/**
 * Build the Abyssal Garden.
 * @param {{renderer: THREE.WebGLRenderer, quality?: 'high'|'low', palette: {left:number, right:number, accent:number}}} ctx
 * @returns {import('../core/types.js').Environment}
 */
export function create({ renderer, quality = 'high', palette }) {
  const low = quality === 'low';
  const R = rng(20261202);
  const group = new THREE.Group();
  group.name = 'env-abyss';
  const caus = makeCaustics(256);
  const col = (hex) => new THREE.Color(hex);

  // shared uniforms (the same {value} objects in every material)
  const S = {
    uDeep: { value: col(0x010309) }, uHorizon: { value: col(0x041a3c) }, uUp: { value: col(0x0c4f86) },
    uSurf: { value: col(0x7fe3ff) }, uSunUp: { value: SUN_UP.clone() },
    uLeft: { value: col(palette.left) }, uRight: { value: col(palette.right) },
    uFlow: { value: 0 }, uPulse: { value: 0 }, uDown: { value: 0 }, uBass: { value: 0 }, uLevel: { value: 0 },
    uEnergy: { value: 0.3 }, uBloom: { value: 0 }, uBuild: { value: 0 }, uDim: { value: 0 }, uClear: { value: 0 },
    uHitL: { value: 0 }, uHitR: { value: 0 }, uFogD: { value: 0.024 }, uPx: { value: 270 },
  };
  const mat = (vs, fs, own = {}, extra = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...S, ...own }, ...extra });
  const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

  // ---- backdrop dome ----------------------------------------------------------------------------------------------
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24),
    mat(DOME_VERT, DOME_FRAG, { uCaus: { value: caus } }, { side: THREE.BackSide, depthWrite: false }));
  dome.renderOrder = -100; dome.frustumCulled = false;
  group.add(dome);

  // ---- far ridges ----------------------------------------------------------------------------------------------------
  {
    const pos = [], av = [], al = [], idx = [];
    const layers = low ? [[330, 0]] : [[330, 0], [700, 1]];
    for (const [rad, layer] of layers) {
      const M = 160, ph = [R() * 6, R() * 6, R() * 6, R() * 6];
      const base = pos.length / 3;
      for (let j = 0; j <= M; j++) {
        const th = (j / M) * Math.PI * 2;
        let a = th; if (a > Math.PI) a -= Math.PI * 2;
        const valley = 1 - 0.85 * Math.exp(-Math.pow(a / 0.42, 2));
        const n = 0.5 + 0.25 * Math.sin(th * 3 + ph[0]) + 0.15 * Math.sin(th * 7 + ph[1]) + 0.08 * Math.sin(th * 17 + ph[2]) + 0.04 * Math.sin(th * 37 + ph[3]);
        const h = (layer ? 60 : 35) + (layer ? 160 : 70) * n * valley;
        const x = -Math.sin(th) * rad, z = -Math.cos(th) * rad;
        for (const [y, v] of [[-80, 0], [h * 0.82, 0.8], [h, 1]]) { pos.push(x, y, z); av.push(v); al.push(layer); }
      }
      for (let j = 0; j < M; j++) for (let r = 0; r < 2; r++) {
        const a = base + j * 3 + r, b = a + 3;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aV', new THREE.Float32BufferAttribute(av, 1));
    g.setAttribute('aLayer', new THREE.Float32BufferAttribute(al, 1));
    g.setIndex(idx);
    const ridges = new THREE.Mesh(g, mat(RIDGE_VERT, RIDGE_FRAG, {}, { side: THREE.DoubleSide, depthWrite: false }));
    ridges.renderOrder = -90; ridges.frustumCulled = false;
    group.add(ridges);
  }

  // ---- sea floor ---------------------------------------------------------------------------------------------------
  {
    const N = low ? 90 : 140;
    const g = new THREE.PlaneGeometry(2, 2, N, N);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getZ(i);
      const X = 650 * Math.sign(u) * Math.pow(Math.abs(u), 1.7), Z = 650 * Math.sign(v) * Math.pow(Math.abs(v), 1.7);
      p.setXYZ(i, X, floorH(X, Z), Z);
    }
    g.computeBoundingSphere();
    const floor = new THREE.Mesh(g, mat(FLOOR_VERT, FLOOR_FRAG, {
      uCaus: { value: caus }, uSand: { value: col(0x0b2036) }, uCausCol: { value: col(0x5fd0e6) },
    }));
    floor.frustumCulled = false;
    group.add(floor);
  }

  // glow-light points collected while placing kelp / spires / everything
  const gp = { pos: [], col: [], par: [], side: [] };
  const addGlow = (x, y, z, c, size, phase, kh, v, side) => {
    gp.pos.push(x, y, z); gp.col.push(c.r, c.g, c.b); gp.par.push(size, phase, kh, v); gp.side.push(side);
  };
  const BIO = [col(0x35e0ff), col(0x4a86ff), col(0x9a6bff), col(0xff52d0), col(0xb8fff0)];
  const bioPick = () => { const r = R(); return BIO[r < 0.4 ? 0 : r < 0.65 ? 1 : r < 0.85 ? 2 : r < 0.95 ? 3 : 4]; };

  // ---- kelp forests ---------------------------------------------------------------------------------------------
  {
    const NK = low ? 120 : 240;
    const base = [], par = [], rot = [];
    const clusters = [];
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1;
      const z = 30 - R() * 170;
      const x = side * (corrHalf(z) + 6 + R() * 40);
      clusters.push([x, z, 4 + R() * 9]);
    }
    let tries = 0;
    while (base.length / 3 < NK && tries++ < 20000) {
      const c = clusters[Math.floor(R() * clusters.length)];
      const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * c[2];
      const x = c[0] + Math.cos(a) * rr, z = c[1] + Math.sin(a) * rr;
      const dist = Math.hypot(x, z);
      const h = Math.min(6 + R() * 24, 4 + dist * 0.7);
      const sway = 0.4 + h * 0.09 * 1.15;
      if (Math.abs(x) < corrHalf(z) + 2.2 + sway) continue;
      if (z < 2 && yawOff(x, z) < 17) continue;
      if (dist < 5) continue;
      if (!clearOf(x, 1.5, z, 1.2 + sway)) continue;
      const y = floorH(x, z) - 0.3;
      const ph = R() * 6.28;
      base.push(x, y, z);
      par.push(h, 0.8 + R() * 1.0, ph, (R() - 0.5) * 1.6);
      rot.push(R() * 6.28);
      // glowing bulbs at the tip and along the stem (only well off the forward view)
      const sideF = R() < 0.55 ? (x < 0 ? -1 : 1) : 0;
      const gc = sideF ? BIO[0] : bioPick();
      for (const v of [1.0, 0.72, 0.45]) {
        if (v < 0.9 && R() < 0.5) continue;
        const ty = y + h * v;
        if (offAxis(x, ty, z) < 22) continue;
        addGlow(x, ty, z, gc, (v === 1 ? 0.55 : 0.32) * (0.7 + R() * 0.6), ph, h, v, sideF);
      }
    }
    const g = ribbonGeometry(low ? 14 : 22);
    const n = base.length / 3;
    g.setAttribute('iBase', inst(base, 3)); g.setAttribute('iPar', inst(par, 4)); g.setAttribute('iRot', inst(rot, 1));
    group.add(instanced(g, mat(KELP_VERT, KELP_FRAG, { uKelpDark: { value: col(0x030d16) }, uKelpLit: { value: col(0x1d6a62) } }, { side: THREE.DoubleSide }), n));
  }

  // ---- coral / rock spires -----------------------------------------------------------------------------------
  {
    const NS = low ? 40 : 70;
    const base = [], par = [], cc = [];
    let tries = 0;
    while (base.length / 3 < NS && tries++ < 20000) {
      const far = R() < 0.45;
      const dist = far ? 45 + R() * 140 : 9 + R() * 40;
      const a = R() * Math.PI * 2;
      const x = -Math.sin(a) * dist, z = -Math.cos(a) * dist;
      const h = far ? 18 + R() * 45 : 3 + R() * 14;
      const rad = h * (0.08 + R() * 0.07);
      const lean = (R() - 0.5) * 0.25;
      if (z < 2 && yawOff(x, z) < 20) continue;
      if (Math.abs(x) < corrHalf(z) + rad * 1.3 + Math.abs(lean * h) + 2) continue;
      if (!clearOf(x, 1.5, z, rad + 2)) continue;
      const y = floorH(x, z) - 0.6;
      base.push(x, y, z);
      par.push(h, rad, R(), lean);
      const side = R() < 0.6 ? (x < 0 ? -1 : 1) : 0;
      const c = side ? BIO[0] : bioPick();
      cc.push(c.r, c.g, c.b, side);
      if (offAxis(x + lean * h, y + h, z) > 22) addGlow(x + lean * h, y + h * 1.01, z, c, Math.max(0.6, rad * 0.9), R() * 6.28, 0, 0, side);
    }
    const g = spireGeometry(low);
    g.setAttribute('iBase', inst(base, 3)); g.setAttribute('iPar', inst(par, 4)); g.setAttribute('iCol', inst(cc, 4));
    group.add(instanced(g, mat(SPIRE_VERT, SPIRE_FRAG, { uRock: { value: col(0x08142a) } }), base.length / 3));
  }

  // ---- anemones around the platform ----------------------------------------------------------------------------
  {
    const NA = low ? 22 : 44;
    const base = [], par = [], cc = [];
    let tries = 0;
    while (base.length / 3 < NA && tries++ < 5000) {
      const a = R() * Math.PI * 2, r = 2.0 + Math.pow(R(), 0.8) * 11;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (z < 0 && Math.abs(x) < 1.8) continue;
      const size = 0.5 + R() * 0.8;
      base.push(x, floorH(x, z) - 0.05, z);
      const side = R() < 0.5 ? (x < 0 ? -1 : 1) : 0;
      par.push(size, R() * 6.28, 0.5 + R() * 0.7, side);
      const c = side ? BIO[0] : (R() < 0.5 ? BIO[3] : BIO[2]);
      cc.push(c.r, c.g, c.b);
    }
    const g = anemoneGeometry(low ? 8 : 12, low ? 4 : 5);
    g.setAttribute('iBase', inst(base, 3)); g.setAttribute('iPar', inst(par, 4)); g.setAttribute('iCol', inst(cc, 3));
    group.add(instanced(g, mat(ANEM_VERT, ANEM_FRAG, {}, { side: THREE.DoubleSide }), base.length / 3));
  }

  // ---- jellyfish -----------------------------------------------------------------------------------------------
  {
    const NJ = low ? 32 : 64;
    const pos = [], par = [], cc = [];
    let tries = 0;
    while (pos.length / 3 < NJ && tries++ < 40000) {
      const tier = R();
      let dist, size;
      if (tier < 0.3) { dist = 5 + R() * 9; size = 0.22 + R() * 0.3; }
      else if (tier < 0.75) { dist = 14 + R() * 30; size = 0.6 + R() * 0.9; }
      else { dist = 45 + R() * 60; size = 1.6 + R() * 2.4; }
      const yaw = R() * Math.PI * 2, pitch = -0.12 + R() * 1.0;
      const x = -Math.sin(yaw) * Math.cos(pitch) * dist, y = EYE_Y + Math.sin(pitch) * dist, z = -Math.cos(yaw) * Math.cos(pitch) * dist;
      const lenK = 2 + R() * 2.5, len = size * lenK;
      if (y > 50) continue;
      if (y - len < floorH(x, z) + 0.8) continue;
      if (offAxis(x, y, z) < 22 + Math.atan(size * 3 / dist) * DEG) continue;
      if (!clearOf(x, y, z, size * 1.6 + 2.6) || !clearOf(x, y - len, z, 1.8) || !clearOf(x, y - len * 0.5, z, 1.8)) continue;
      pos.push(x, y, z);
      par.push(size, R() * 6.28, lenK, R() < 0.5 ? 1 : 0);
      const c = bioPick();
      cc.push(c.r, c.g, c.b);
    }
    const g = jellyGeometry(low);
    g.setAttribute('iPos', inst(pos, 3)); g.setAttribute('iPar', inst(par, 4)); g.setAttribute('iCol', inst(cc, 3));
    group.add(instanced(g, mat(JELLY_VERT, JELLY_FRAG, {}, ADD), pos.length / 3, 2));
  }

  // ---- light shafts -------------------------------------------------------------------------------------------
  {
    const NSH = low ? 4 : 7;
    const top = [], par = [];
    const tops = [];
    let tries = 0;
    while (tops.length < NSH && tries++ < 5000) {
      const tx = (R() * 2 - 1) * 110, tz = (R() * 2 - 1) * 110, ty = 62;
      const len = 70 + R() * 18, w = 3 + R() * 5;
      let ok = Math.hypot(tx, tz) > 18;
      for (const [ox, oz] of tops) if (Math.hypot(tx - ox, tz - oz) < 38) ok = false;
      for (let s = 0.08; ok && s <= 0.9; s += 0.08) {
        const x = tx + SHAFT_DIR.x * len * s, y = ty + SHAFT_DIR.y * len * s, z = tz + SHAFT_DIR.z * len * s;
        if (offAxis(x, y, z) < 26 || Math.hypot(x, y - EYE_Y, z) < 16 || !clearOf(x, y, z, w * 1.5 + 3)) ok = false;
      }
      if (!ok) continue;
      tops.push([tx, tz]);
      top.push(tx, ty, tz);
      par.push(len, w, R() * 6.28, 0.6 + R() * 0.5);
    }
    const g = new THREE.InstancedBufferGeometry();
    const sp = [], si = [], SEG = 8;
    for (let s = 0; s <= SEG; s++) sp.push(-1, s / SEG, 0, 1, s / SEG, 0);
    for (let s = 0; s < SEG; s++) { const a = s * 2; si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    g.setIndex(si);
    g.setAttribute('iTop', inst(top, 3)); g.setAttribute('iPar', inst(par, 4));
    group.add(instanced(g, mat(SHAFT_VERT, SHAFT_FRAG, { uShaftCol: { value: col(0x3f9fc8) } }, ADD), tops.length, 3));
  }

  // ---- fish schools (high quality only) ------------------------------------------------------------------------
  const fishU = { uSwirl: { value: 0 }, uScatter: { value: 0 }, uTime: { value: 0 }, uFishCol: { value: col(0x9fefff) } };
  if (!low) {
    const schools = [[-17, 4.5, -16, 3.6], [20, 7, -28, 4.2], [8, 12, 9, 3.2], [-11, 2.5, 10, 2.8]];
    const sch = [], par = [];
    for (const s of schools) {
      const dirSign = R() < 0.5 ? 1 : -1;
      for (let i = 0; i < 90; i++) {
        sch.push(...s);
        par.push(R() * 6.28, dirSign * (0.8 + R() * 0.4), (R() - 0.5) * 1.2, 0.08 + R() * 0.06);
      }
    }
    const g = fishGeometry();
    g.setAttribute('iSch', inst(sch, 4)); g.setAttribute('iPar', inst(par, 4));
    group.add(instanced(g, mat(FISH_VERT, FISH_FRAG, fishU, ADD), sch.length / 4, 2));
  }

  // ---- glow lights (points) --------------------------------------------------------------------------------------
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(gp.pos, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(gp.col, 3));
    g.setAttribute('aPar', new THREE.Float32BufferAttribute(gp.par, 4));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(gp.side, 1));
    const pts = new THREE.Points(g, mat(GLOWP_VERT, GLOWP_FRAG, {}, ADD));
    pts.frustumCulled = false; pts.renderOrder = 2;
    group.add(pts);
  }

  // ---- marine snow -------------------------------------------------------------------------------------------------
  {
    const N = low ? 1800 : 3600;
    const seed = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) seed[i] = R();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const pts = new THREE.Points(g, mat(SNOW_VERT, SNOW_FRAG, {}, ADD));
    pts.frustumCulled = false; pts.renderOrder = 1;
    group.add(pts);
  }

  // ---- the giant -----------------------------------------------------------------------------------------------------
  const giantU = { uKind: { value: 0 }, uAlpha: { value: 0 }, uBeat: { value: 0 }, uTime: { value: 0 } };
  const giantGeo = new THREE.PlaneGeometry(2, 2, low ? 20 : 32, low ? 12 : 20);
  giantGeo.rotateX(-Math.PI / 2);   // x span, z length (−z after rotation is the head... flip below)
  giantGeo.scale(1, 1, -1);
  const giant = new THREE.Mesh(giantGeo, mat(GIANT_VERT, GIANT_FRAG, giantU, { transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  giant.renderOrder = -80; giant.frustumCulled = false; giant.visible = false;
  group.add(giant);
  const PATHS = [
    { a: [-300, 58, -175], b: [300, 50, -150] },   // across the far sky ahead (high above the corridor)
    { a: [-80, 72, 220], b: [70, 66, -230] },       // overhead, against the surface
    { a: [-170, 30, -200], b: [-190, 42, 190] },   // along the left
    { a: [190, 36, 200], b: [170, 28, -210] },      // along the right
  ];
  const gs = { active: false, t: 0, dur: 26, path: 0, next: 1.0, count: 0, size: 26 };
  const gA = new THREE.Vector3(), gB = new THREE.Vector3(), gT = new THREE.Vector3();

  // ---- state + update ------------------------------------------------------------------------------------------------
  const st = {
    clock: 0, beatEnv: 0, downEnv: 0, energy: 0.3, energyT: 0.6,
    dropAge: 99, bloom: 0, buildTimer: 0, build: 0, dimT: 0, dim: 0, clearT: 0, clear: 0,
    hitL: 0, hitR: 0, scatter: 0, flow: 0, swirl: 0, act: 0.4,
  };
  const approach = (v, t, rate, dt) => v + (t - v) * (1 - Math.exp(-rate * dt));
  const bufSize = new THREE.Vector2();

  function startGiant() {
    gs.active = true; gs.t = 0;
    gs.path = gs.count === 0 ? 0 : Math.floor(R() * PATHS.length);
    gs.count++;
    const kind = R() < 0.7 ? 0 : 1;
    giantU.uKind.value = kind;
    gs.size = kind ? 52 + R() * 14 : 40 + R() * 10;
    gs.dur = 24 + R() * 6;
    const P = PATHS[gs.path];
    gA.fromArray(P.a); gB.fromArray(P.b);
    if (R() < 0.5) { gT.copy(gA); gA.copy(gB); gB.copy(gT); }
    giant.scale.set(gs.size * (kind ? 1 : 1.0), gs.size, gs.size);
    giant.visible = true;
  }

  function update(dt, frame) {
    dt = Math.min(dt, 0.05);
    const playing = !!frame.playing;
    st.clock += dt;
    st.act = approach(st.act, playing ? 1 : 0.4, 0.8, dt);
    st.beatEnv *= Math.exp(-4.5 * dt);
    st.downEnv *= Math.exp(-3.0 * dt);
    S.uPulse.value = Math.min(1, Math.max(st.beatEnv, (frame.beatPulse || 0) * 0.6)) * st.act;
    S.uDown.value = st.downEnv * st.act;
    S.uBass.value = approach(S.uBass.value, (frame.bass || 0) * st.act, 10, dt);
    S.uLevel.value = approach(S.uLevel.value, (frame.level || 0) * st.act, 4, dt);
    st.energy = approach(st.energy, playing ? (frame.energy ?? st.energyT) : 0.25, 0.6, dt);
    S.uEnergy.value = st.energy;

    // drop: a swell over ~1 s, held briefly, then a slow decay
    st.dropAge += dt;
    const a = st.dropAge;
    const dropT = a < 2.2 ? THREE.MathUtils.smoothstep(a, 0, 1.0) : Math.exp(-(a - 2.2) / 3.0);
    st.bloom = approach(st.bloom, dropT, 5, dt);
    S.uBloom.value = st.bloom * (1 - 0.7 * st.dim);
    if (st.buildTimer > 0) st.buildTimer -= dt;
    st.build = approach(st.build, st.buildTimer > 0 ? 1 : 0, st.buildTimer > 0 ? 0.35 : 1.5, dt);
    S.uBuild.value = st.build;
    st.dim = approach(st.dim, st.dimT, 0.7, dt); S.uDim.value = st.dim;
    st.clear = approach(st.clear, st.clearT, 0.5, dt); S.uClear.value = st.clear;
    st.hitL = approach(st.hitL, 0, 4, dt); st.hitR = approach(st.hitR, 0, 4, dt);
    S.uHitL.value = st.hitL; S.uHitR.value = st.hitR;
    st.scatter = approach(st.scatter, 0, 0.7, dt);

    st.flow += dt * (0.55 + 0.4 * st.energy + 0.45 * st.bloom + 0.2 * st.build) * (0.7 + 0.3 * st.act) * (1 - 0.5 * st.dim);
    S.uFlow.value = st.flow;
    st.swirl += dt * (0.3 + 0.35 * st.energy * st.act + 0.9 * st.bloom + 0.7 * st.scatter + 0.3 * st.build);
    fishU.uSwirl.value = st.swirl; fishU.uScatter.value = st.scatter; fishU.uTime.value = st.clock;

    renderer.getDrawingBufferSize(bufSize);
    S.uPx.value = renderer.xr && renderer.xr.isPresenting ? 900 : bufSize.y * 0.5;

    // the giant
    if (!gs.active && st.clock >= gs.next) startGiant();
    if (gs.active) {
      gs.t += dt;
      const p = gs.t / gs.dur;
      if (p >= 1) { gs.active = false; giant.visible = false; gs.next = st.clock + 35 + R() * 40; }
      else {
        giant.position.lerpVectors(gA, gB, p);
        giant.position.y += Math.sin(gs.t * 0.25) * 2;
        gT.subVectors(gB, gA).add(giant.position);
        giant.lookAt(gT);
        giantU.uAlpha.value = THREE.MathUtils.smoothstep(p, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(p, 0.88, 1)) * (1 - 0.5 * st.dim);
        giantU.uTime.value = st.clock;
      }
    }
  }

  function onEvent(e) {
    switch (e.type) {
      case 'beat':
        st.beatEnv = Math.max(st.beatEnv, e.downbeat ? 1 : 0.6);
        if (e.downbeat) st.downEnv = 1;
        break;
      case 'section': st.energyT = e.energy ?? 0.5; break;
      case 'build': st.buildTimer = 12; break;
      case 'drop':
        st.dropAge = 0; st.buildTimer = 0; st.scatter = 1;
        if (!gs.active) gs.next = Math.min(gs.next, st.clock + 2 + R() * 3);
        break;
      case 'accent': st.scatter = Math.max(st.scatter, 0.5 * (e.strength ?? 1)); break;
      case 'hit': if (e.hand === 0) st.hitL = Math.min(1, st.hitL + 0.5); else st.hitR = Math.min(1, st.hitR + 0.5); break;
      case 'combo': st.scatter = Math.max(st.scatter, 0.4); break;
      case 'fail': st.dimT = 1; st.clearT = 0; break;
      case 'clear': st.clearT = 1; st.dimT = 0; break;
      case 'start': st.dimT = 0; st.clearT = 0; st.dropAge = 99; st.buildTimer = 0; break;
      default: break;
    }
  }

  function setPalette(p) {
    S.uLeft.value.setHex(p.left);
    S.uRight.value.setHex(p.right);
  }
  setPalette(palette);

  function dispose() {
    disposeObject(group);
    caus.dispose();
  }

  return { group, update, onEvent, setPalette, dispose };
}
