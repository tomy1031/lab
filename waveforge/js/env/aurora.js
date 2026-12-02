// js/env/aurora.js — stage world 「極光の社 AURORA SHRINE」: a polar night on a vast frozen lake.
// Two avenues of tall dark shrine gates (pillars, tie beam, upswept lintel, thin inlaid light lines tinted with the
// note colours) recede on both sides of the corridor; snow mountains ring the lake; great curtains of aurora
// (green → teal → violet fringe) ripple across the sky and surge with the music. The black ice mirrors it all:
// a blurred, dimmed mirror of the baked sky + mountains (cube map, sampled with a reflected direction), plus
// geometric mirror copies of the gate lights and the aurora curtains drawn "under" the ice (the ice writes no
// depth, so they show through it as reflections and stay correctly occluded by the real gates).
// Everything is unlit (ShaderMaterials with faked lighting); per frame only uniforms change.
import * as THREE from 'three';
import { glowTexture, NOISE_GLSL, OUTPUT_GLSL, disposeObject } from '../gfx/common.js';

// ---------------------------------------------------------------------------------------------------------------
// Layout (world space: player at the origin, facing −Z)
// ---------------------------------------------------------------------------------------------------------------
const SKY_HALF = 1800;          // sky box half size (camera far = 4000)
const ICE_Y = -0.04;            // the ice surface (the game's platform sits on top at y = 0)
const ICE_R = 1500;
const GATE_CX = 9.3;            // gate centre |x|
const GATE_HALF = 2.3;          // pillar offset from the gate centre → pillars at |x| 7.0 and 11.6
const GATE_H = 10.5;            // pillar height
const GATE_DZ = 13;             // spacing along the avenue
const GATE_Z0 = 28;             // first gate (behind the player)
const GATE_PER_SIDE = 20;       // z = 28 … −219
const WAVE_L = 46;              // metres the beat wave travels per beat (arrives at z = 0 on the beat)

const col = (hex) => new THREE.Color(hex);
const C = {
  zenith: col(0x03081a), mid: col(0x081a38), horizon: col(0x123456), hglow: col(0x1f5a66),
  haze: col(0x0c2238), ice: col(0x040b16), crack: col(0x9fd8e8),
  rock: col(0x04070d), snow: col(0x5d7898),
  stone: col(0x0e121b), cap: col(0x6f88a6),
  aurLow: col(0xc8ffd8), aurMid: col(0x2dff8a), aurHigh: col(0x14c8b4), aurTop: col(0x8a3cff), aurFringe: col(0xff4fa8),
  glow: col(0x2fe0a0), warm: col(0xffb066), cold: col(0x6f8fd0),
};
const v3 = (c) => `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;

// ---------------------------------------------------------------------------------------------------------------
// Shared GLSL
// ---------------------------------------------------------------------------------------------------------------
/** frontMask: 0 in the calm cone straight ahead near the horizon, 1 to the sides and high up (elevation > ~28°). */
const COMMON_GLSL = /* glsl */ `
float frontMask(vec3 d) {
  // round, soft-edged calm zone around the horizon straight ahead (no boxy corners): 0 inside ~16°, 1 beyond ~40°
  float c = dot(d, vec3(0.0, 0.0, -1.0));
  return 1.0 - smoothstep(0.76, 0.96, c);
}
// broad skylight of the aurora (where the curtains are): elevation band with slow azimuthal variation
float skyGlow(vec3 d, float t) {
  float az = atan(d.x, -d.z);
  float band = smoothstep(0.12, 0.55, d.y) * (1.0 - 0.45 * smoothstep(0.8, 1.0, d.y));
  float v = 0.55 + 0.45 * sin(az * 2.0 + t * 0.05 + 0.7) * sin(az * 3.0 - t * 0.037 + 1.9);
  return band * v;
}
`;

// ---------------------------------------------------------------------------------------------------------------
// The baked sky (rendered once into a cube map; colours stored as sqrt for 8-bit precision in the darks)
// ---------------------------------------------------------------------------------------------------------------
const BAKE_VERT = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const BAKE_FRAG = /* glsl */ `
varying vec3 vDir;
${NOISE_GLSL}
float fbm5(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * wfNoise3(p); p = p * 2.03 + vec3(13.7, 7.1, 3.3); a *= 0.5; } return s; }
vec3 starLayer(vec3 d, float scale, float prob, float rad, float bright, float seed) {
  vec3 p = d * scale;
  vec3 b = floor(p - 0.5);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 c = b + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1));
    float h = wfHash3(c + seed);
    if (h < prob) {
      vec3 o = vec3(wfHash3(c + seed + 11.1), wfHash3(c + seed + 23.7), wfHash3(c + seed + 37.3));
      vec3 sd = normalize(c + o);
      float r = length(d - sd) * scale / rad;
      float t = wfHash3(c + seed + 51.9);
      vec3 tint = t < 0.3 ? vec3(0.65, 0.78, 1.0) : t < 0.75 ? vec3(0.92, 0.95, 1.0) : vec3(1.0, 0.85, 0.7);
      acc += tint * bright * (0.2 + 0.8 * pow(wfHash3(c + seed + 71.3), 3.0)) * exp(-r * r);
    }
  }
  return acc;
}
void main() {
  vec3 d = normalize(vDir);
  float e = max(d.y, 0.0);
  vec3 c = mix(${v3(C.horizon)}, ${v3(C.mid)}, smoothstep(0.0, 0.22, e));
  c = mix(c, ${v3(C.zenith)}, smoothstep(0.18, 0.85, e));
  // a dim glow hugging the horizon, a little stronger to the sides and behind than straight ahead
  float ahead = smoothstep(0.6, 1.0, -d.z);
  c += ${v3(C.hglow)} * exp(-e * 22.0) * (0.55 - 0.3 * ahead);
  // Milky Way: a soft band crossing from the left horizon over the sky behind, with dark dust lanes
  vec3 n = normalize(vec3(0.3, 0.45, -0.84));
  float b = dot(d, n);
  float band = exp(-b * b * 22.0);
  float clouds = fbm5(d * 3.5) * fbm5(d * 11.0 + 3.0) * 2.2;
  float dust = smoothstep(0.42, 0.7, fbm5(d * 6.0 + 11.0)) * exp(-b * b * 90.0);
  float mw = band * (0.25 + clouds) * (1.0 - 0.85 * dust);
  float above = smoothstep(0.0, 0.25, e);
  c += vec3(0.5, 0.58, 0.78) * mw * 0.045 * above;
  // dense faint stars (the bright ones are a separate Points layer)
  vec3 s = starLayer(d, 150.0, 0.12, 0.45, 0.035, 1.0) + starLayer(d, 110.0, 0.1, 0.3, 0.05, 7.0);
  c += s * above * (1.0 + 1.5 * band);
  if (d.y < 0.0) c = mix(${v3(C.horizon)} * 0.6, ${v3(C.ice)}, smoothstep(0.0, 0.2, -d.y));
  gl_FragColor = vec4(sqrt(max(c, 0.0)), 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Sky dome (runtime): baked cube + aurora skylight wash + drop flood + clear crown + fail chill
// ---------------------------------------------------------------------------------------------------------------
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_FRAG = /* glsl */ `
varying vec3 vDir;
uniform samplerCube uSky;
uniform sampler2D uRays;
uniform float uTime, uAur, uDrop, uClear, uFail;
${COMMON_GLSL}
void main() {
  vec3 d = normalize(vDir);
  vec4 s = textureCube(uSky, d);
  vec3 c = s.rgb * s.rgb;
  float fm = frontMask(d);
  float g = skyGlow(d, uTime) * fm;
  c += ${v3(C.glow)} * g * (0.018 * uAur + 0.05 * uDrop);
  c += ${v3(C.aurHigh)} * fm * smoothstep(0.15, 0.6, d.y) * uDrop * 0.02;
  if (uClear > 0.002) {
    float az = atan(d.x, d.z) / 6.28318 + 0.5;
    vec3 r = texture2D(uRays, vec2(az * 3.0 + uTime * 0.002, 0.5)).rgb;
    float crown = smoothstep(0.6, 0.97, d.y) * (1.0 - smoothstep(0.985, 1.0, d.y) * 0.6);
    vec3 cc = mix(${v3(C.aurMid)}, ${v3(C.aurTop)}, smoothstep(0.8, 0.99, d.y));
    c += cc * crown * (0.25 + r.r * r.g * 1.5) * uClear * 0.09;
  }
  float l = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(c, ${v3(C.cold)} * l * 0.8, uFail * 0.7);
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT_GLSL}
  gl_FragColor.rgb += (wfDither(gl_FragCoord.xy) - 0.5) / 255.0;
}`;
const DITHER_GLSL = /* glsl */ `float wfDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

// ---------------------------------------------------------------------------------------------------------------
// Mountains: a ring of jagged silhouettes; snow on the lit flanks catches the aurora
// ---------------------------------------------------------------------------------------------------------------
const MTN_VERT = /* glsl */ `
attribute float aV;
attribute float aShade;
varying float vV, vShade;
varying vec3 vWorld;
void main() {
  vV = aV; vShade = aShade;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const MTN_FRAG = /* glsl */ `
varying float vV, vShade;
varying vec3 vWorld;
uniform float uAur, uFar, uFail, uBake;
${NOISE_GLSL}
void main() {
  float az = atan(vWorld.x, vWorld.z);
  float n = wfNoise(vec2(az * 70.0, vWorld.y * 0.02)) * 0.65 + wfNoise(vec2(az * 240.0, vWorld.y * 0.06)) * 0.35;
  float snow = smoothstep(0.35, 0.8, vV + (n - 0.5) * 0.5) * (0.3 + 0.7 * vShade);
  snow *= 0.7 + 0.3 * vV;
  vec3 c = mix(${v3(C.rock)}, ${v3(C.snow)} * 0.5, snow);
  c += ${v3(C.glow)} * snow * vShade * 0.06 * uAur;               // aurora light on the snow
  c = mix(c, ${v3(C.haze)}, pow(1.0 - vV, 3.0) * 0.7);            // mist at the foot
  c = mix(c, ${v3(C.horizon)} * 0.7, uFar);                         // aerial perspective (far range)
  float l = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(c, ${v3(C.cold)} * l, uFail * 0.6);
  gl_FragColor = vec4(uBake > 0.5 ? sqrt(c) : c, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Ice: black lake ice, blurred mirror of the baked sky, cracks, frost, sheen
// ---------------------------------------------------------------------------------------------------------------
const ICE_VERT = /* glsl */ `
varying vec3 vWorld;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const ICE_FRAG = /* glsl */ `
varying vec3 vWorld;
uniform samplerCube uSky;
uniform sampler2D uIce;
uniform float uTime, uAur, uDrop, uFail, uPulse;
uniform vec3 uLeft, uRight;
${COMMON_GLSL}
${DITHER_GLSL}
void main() {
  vec3 v = vWorld - cameraPosition;
  float dist = length(v);
  vec3 d = v / dist;
  vec4 t1 = texture2D(uIce, vWorld.xz * 0.034);
  vec4 t2 = texture2D(uIce, vWorld.xz * 0.0041 + vec2(0.37, 0.71));
  vec3 rd = vec3(d.x, -d.y, d.z);
  rd.xz += (t1.gb - 0.5) * 0.04 * (1.0 - smoothstep(20.0, 200.0, dist));
  rd = normalize(rd);
  float lod = mix(2.2, 4.0, t2.g);
  vec4 s = textureLod(uSky, rd, lod);
  vec3 refl = s.rgb * s.rgb;
  float fres = 0.1 + 0.9 * pow(1.0 - abs(d.y), 6.0);
  float patchy = 0.55 + 0.45 * smoothstep(0.25, 0.75, t2.b);       // clear black ice vs. frosted patches
  vec3 c = ${v3(C.ice)} * (0.6 + 0.6 * t2.r) + refl * fres * patchy * 0.8;
  // aurora sheen: the bright sky high above reflects in the ice near the player
  float g = skyGlow(rd, uTime) * frontMask(rd);
  c += ${v3(C.glow)} * g * (0.012 * uAur + 0.03 * uDrop) * (0.4 + 0.6 * patchy);
  // cracks catch the light (fade with distance to avoid shimmering)
  float near = 1.0 - smoothstep(8.0, 70.0, dist);
  c += ${v3(C.crack)} * t1.r * near * (0.01 + 0.02 * uAur);
  // frost sparkle near the gates' light
  float side = smoothstep(4.5, 7.5, abs(vWorld.x));
  vec3 lc = vWorld.x < 0.0 ? uLeft : uRight;
  c += lc * side * t1.g * t1.g * near * 0.012 * (0.4 + uPulse);
  c = mix(c, ${v3(C.haze)} * 0.5, smoothstep(300.0, 1400.0, dist) * 0.5);
  float l = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(c, ${v3(C.cold)} * l, uFail * 0.6);
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT_GLSL}
  gl_FragColor.rgb += (wfDither(gl_FragCoord.xy) - 0.5) / 255.0;
}`;

// ---------------------------------------------------------------------------------------------------------------
// Aurora curtains (vertex-animated ribbons, two texture taps per pixel, additive). uMirror = 1: the reflection.
// ---------------------------------------------------------------------------------------------------------------
const AUR_VERT = /* glsl */ `
attribute vec3 aTan;
uniform float uTime, uSeed, uHeight, uDrop, uSway;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  float u = uv.x, v = uv.y, t = uTime;
  vec3 p = position;
  float sway = sin(u * 7.0 + t * 0.17 + uSeed) * 26.0
             + sin(u * 19.0 - t * 0.29 + uSeed * 2.3 + v * 1.4) * 9.0 * uSway
             + sin(u * 41.0 + t * 0.5 + uSeed * 3.1) * 2.5 * uSway;
  p += aTan * sway * (0.7 + 0.5 * v);
  p += aTan * v * v * 40.0 * sin(u * 3.0 + t * 0.07 + uSeed);   // curtains lean and fold higher up
  p.y += v * uHeight * (1.0 + 0.3 * uDrop);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const AUR_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
uniform sampler2D uRays;
uniform float uTime, uSeed, uAur, uRayScale, uMirror, uFail, uViolet, uEdge;
${COMMON_GLSL}
void main() {
  float u = vUv.x, v = vUv.y;
  vec3 r1 = texture2D(uRays, vec2(u * uRayScale + uTime * 0.0035 + uSeed, 0.5), uMirror * 2.0).rgb;
  vec3 r2 = texture2D(uRays, vec2(u * uRayScale * 0.21 - uTime * 0.005 + uSeed * 0.3, 0.5)).rgb;
  float rays = (0.12 + 1.1 * r1.r) * (0.15 + 1.25 * r2.g * r2.g);
  // vertical profile: a sharp bright lower edge, rays fading upwards (ragged top where rays are strong)
  float top = 0.45 + 0.55 * r1.b;
  float prof = smoothstep(0.0, 0.03 + 0.25 * uMirror, v) * (1.15 * exp(-v * 5.0) + 0.22) * (1.0 - smoothstep(top * 0.6, top, v));
  rays = mix(0.55 + 0.45 * rays, rays, smoothstep(0.0, 0.12, v));   // a continuous luminous lower hem, rays above it
  vec3 c = mix(${v3(C.aurLow)}, ${v3(C.aurMid)}, smoothstep(0.0, 0.1, v));
  c = mix(c, ${v3(C.aurHigh)}, smoothstep(0.18, 0.5, v));
  float vio = smoothstep(0.3, 0.7, v) * uViolet;
  c = mix(c, ${v3(C.aurTop)} * 1.8, vio);
  c += ${v3(C.aurFringe)} * (1.0 - smoothstep(0.0, 0.025, v)) * 0.35 * uViolet;
  float ends = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.86, 1.0, u));
  float surge = 0.55 + 0.45 * sin(u * 11.0 - uTime * 0.45 + uSeed * 5.0);
  surge *= 0.25 + 0.75 * smoothstep(-0.4, 0.7, sin(u * 4.3 + uTime * 0.06 + uSeed * 2.0));   // the curtain thins and thickens along its length
  surge *= 1.0 + uEdge * exp(-v * 12.0);
  vec3 d = normalize(vWorld - cameraPosition);
  if (uMirror > 0.5) d.y = -d.y;
  float I = 0.6 * uAur * prof * rays * ends * surge * frontMask(d);
  if (uMirror > 0.5) I *= 0.06 * (0.5 + 0.5 * r2.g);
  c *= I;
  float l = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(c, ${v3(C.cold)} * l, uFail * 0.8);
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Gates: dark stone (instanced), light lines (instanced, emissive), glows (Points)
// ---------------------------------------------------------------------------------------------------------------
const GATE_GLSL = /* glsl */ `
uniform float uBeat, uBeatAmp, uBase, uDrop, uHitL, uHitR, uFail, uClear;
uniform vec3 uLeft, uRight;
float gateWave(float z) { float w = fract(uBeat + (-z) / ${WAVE_L.toFixed(1)}); return exp(-w * 4.0) + 0.5 * exp(-(1.0 - w) * 16.0); }
float gatePhase(float z) { return fract(uBeat + (-z) / ${WAVE_L.toFixed(1)}); }
float gateFade(float z) { return 1.0 - smoothstep(26.0, 80.0, abs(z)); }
vec3 gateColor(float side) { return side < 0.0 ? uLeft : uRight; }
float gateLight(float z, float side) {
  float hit = (side < 0.0 ? uHitL : uHitR) * (1.0 - smoothstep(10.0, 45.0, abs(z)));
  return (uBase + gateWave(z) * uBeatAmp + uDrop * 0.9 + hit + uClear * 0.4) * (1.0 - 0.75 * uFail);
}
`;
const STONE_VERT = /* glsl */ `
varying vec3 vN, vWorld;
varying float vSide, vZ;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = w.xyz; vN = normal; vSide = sign(instanceMatrix[3].x); vZ = instanceMatrix[3].z;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const STONE_FRAG = /* glsl */ `
varying vec3 vN, vWorld;
varying float vSide, vZ;
uniform float uAur;
${GATE_GLSL}
void main() {
  vec3 n = normalize(vN);
  float h = clamp(vWorld.y / ${GATE_H.toFixed(1)}, 0.0, 1.2);
  vec3 c = ${v3(C.stone)} * (0.55 + 0.6 * h);
  // sky light from above (aurora green) on the upper parts, a cool rim on the faces turned to the corridor
  c += ${v3(C.glow)} * 0.012 * uAur * (0.3 + 0.7 * h) * (0.5 + 0.5 * n.y);
  float inward = max(0.0, -n.x * vSide);
  c += ${v3(C.mid)} * 0.5 * inward;
  // snow on the top faces
  c = mix(c, ${v3(C.cap)} * (0.16 + 0.05 * uAur), smoothstep(0.6, 0.9, n.y));
  // spill of the gate's own light lines
  float fade = gateFade(vZ);
  c += gateColor(vSide) * gateLight(vZ, vSide) * fade * 0.03 * (1.0 - abs(n.y)) * (0.4 + 0.6 * h);
  float dist = length(vWorld - cameraPosition);
  c = mix(c, ${v3(C.haze)} * 0.55, smoothstep(50.0, 240.0, dist));
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT_GLSL}
}`;
const LINE_VERT = /* glsl */ `
attribute float aH;
varying float vH, vSide, vZ, vY;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vH = aH; vSide = sign(instanceMatrix[3].x); vZ = instanceMatrix[3].z; vY = w.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LINE_FRAG = /* glsl */ `
varying float vH, vSide, vZ, vY;
uniform float uMirror;
${GATE_GLSL}
void main() {
  float ph = gatePhase(vZ);
  float climb = exp(-pow(vH - ph * 1.6, 2.0) * 40.0) * exp(-ph * 2.0) * uBeatAmp;   // light runs up after the beat
  float I = gateLight(vZ, vSide) * (0.75 + 0.25 * vH) + climb * 1.2;
  vec3 c = gateColor(vSide);
  c = mix(c, vec3(1.0), clamp(I - 1.0, 0.0, 0.35));
  c *= I * gateFade(vZ);
  if (uMirror > 0.5) c *= 0.22 * exp(vY * 0.35);
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT_GLSL}
}`;
const GLOW_VERT = /* glsl */ `
attribute float aSize, aType;
uniform float uHalfH, uMirror;
varying vec3 vCol;
varying float vA;
${GATE_GLSL}
void main() {
  float side = sign(position.x);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float gz = (modelMatrix * vec4(position, 1.0)).z;
  float I = gateLight(gz, side);
  vec3 c = gateColor(side);
  if (aType > 0.5 && aType < 1.5) c = mix(c, ${v3(C.warm)}, 0.45);          // plaque lantern: a warmer core
  vCol = c;
  vA = I * gateFade(gz) * (aType > 1.5 ? 0.22 : 0.5) * (uMirror > 0.5 ? 0.35 : 1.0);
  gl_PointSize = clamp(aSize * projectionMatrix[1][1] * uHalfH / max(-mv.z, 0.1), 0.0, 256.0);
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_FRAG = /* glsl */ `
uniform sampler2D uTex;
varying vec3 vCol;
varying float vA;
void main() {
  float a = texture2D(uTex, gl_PointCoord).a;
  gl_FragColor = vec4(vCol * a * vA, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Stars (bright ones, crisp, gently twinkling) and snow (slow crystals, never in the corridor or the face)
// ---------------------------------------------------------------------------------------------------------------
const STAR_VERT = /* glsl */ `
attribute float aMag, aSeed;
attribute vec3 aCol;
uniform float uTime, uTwinkle, uPxScale, uFail;
varying vec3 vCol;
${COMMON_GLSL}
void main() {
  vec3 d = normalize(position);
  float calm = frontMask(d);
  float tw = 1.0 + uTwinkle * calm * 0.35 * sin(uTime * (1.3 + 2.5 * aSeed) + aSeed * 40.0);
  float ext = smoothstep(0.0, 0.2, d.y);
  vCol = aCol * (0.25 + 0.75 * aMag) * tw * ext * (0.45 + 0.55 * calm) * (1.0 - 0.4 * uFail);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = (1.2 + 2.4 * aMag) * uPxScale;
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w * 0.99999;
}`;
const STAR_FRAG = /* glsl */ `
varying vec3 vCol;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a = exp(-dot(q, q) * 14.0);
  gl_FragColor = vec4(vCol * a, 1.0);
  ${OUTPUT_GLSL}
}`;
const SNOW_VERT = /* glsl */ `
attribute float aSeed;
uniform float uTime, uHalfH, uBright;
varying float vA;
void main() {
  vec3 p = position;
  float fall = 0.28 + 0.3 * aSeed;
  p.y = mod(position.y - uTime * fall, 14.0) - 0.3;
  p.x += sin(uTime * 0.31 + aSeed * 23.0) * 0.9 + sin(uTime * 0.11 + aSeed * 7.0) * 1.5;
  p.z += cos(uTime * 0.27 + aSeed * 13.0) * 0.9;
  float az = abs(p.z);
  float out1 = max(abs(p.x) - (2.4 + 0.04 * az), p.y - (3.4 + 0.05 * az));
  out1 = max(out1, max(p.z - 2.0, -90.0 - p.z));
  float a = smoothstep(0.3, 1.4, out1);
  a *= smoothstep(2.6, 4.0, length(p - vec3(0.0, 1.6, 0.0)));
  a *= smoothstep(-0.3, 0.6, p.y) * (1.0 - smoothstep(12.0, 13.7, p.y));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = -mv.z;
  a *= 1.0 - smoothstep(16.0, 30.0, dist);
  vA = a * uBright * (0.5 + 0.5 * fract(aSeed * 91.7));
  gl_PointSize = clamp(0.06 * projectionMatrix[1][1] * uHalfH / max(dist, 0.1), 1.0, 10.0);
  gl_Position = projectionMatrix * mv;
}`;
const SNOW_FRAG = /* glsl */ `
varying float vA;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float r = length(q);
  float a = exp(-r * r * 30.0) + 0.35 * exp(-abs(q.x * q.y) * 400.0) * (1.0 - smoothstep(0.2, 0.5, r));
  gl_FragColor = vec4(vec3(0.75, 0.88, 1.0) * a * vA, 1.0);
  ${OUTPUT_GLSL}
}`;
const MIST_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vWorld;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const MIST_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vWorld;
uniform float uAur, uFail, uTime;
void main() {
  vec3 d = normalize(vWorld - cameraPosition);
  float ahead = smoothstep(0.7, 1.0, -d.z);
  float a = pow(1.0 - vUv.y, 2.5) * (0.75 + 0.25 * sin(vUv.x * 37.7 + uTime * 0.03));
  vec3 c = mix(${v3(C.hglow)}, ${v3(C.glow)}, 0.25 * uAur) * a * (0.05 - 0.025 * ahead) * (1.0 - 0.6 * uFail);
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------------------------------------------
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Render the sky (and the mountains, for the ice mirror) into a cube map once. */
function bakeSky(renderer, size, extra) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ vertexShader: BAKE_VERT, fragmentShader: BAKE_FRAG, side: THREE.BackSide, depthTest: false, depthWrite: false });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2 * SKY_HALF, 2 * SKY_HALF, 2 * SKY_HALF), mat);
  box.renderOrder = -100;
  scene.add(box);
  for (const m of extra) scene.add(m);
  const cam = new THREE.CubeCamera(1, 4000, rt);
  cam.position.set(0, 1.6, 0);
  const prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
  cam.update(renderer, scene);
  renderer.setClearColor(prevClear, prevAlpha);
  for (const m of extra) scene.remove(m);
  box.geometry.dispose();
  mat.dispose();
  return rt;
}

/** Seamless 1-D ray texture: R fine rays, G coarse brightness, B ray length. Sums of sines with integer frequencies. */
function makeRayTexture() {
  const W = 1024, data = new Uint8Array(W * 4), r = rng(7);
  const chans = [[10, 52, 18], [2, 14, 7], [6, 34, 12]];
  const comps = chans.map(([lo, hi, n]) => Array.from({ length: n }, () => [lo + Math.floor(r() * (hi - lo)), r() * 6.283, 0.3 + r()]));
  for (let x = 0; x < W; x++) {
    for (let c = 0; c < 3; c++) {
      let s = 0, norm = 0;
      for (const [f, ph, a] of comps[c]) { s += a * Math.sin(6.283185 * f * x / W + ph); norm += a; }
      let v = 0.5 + 0.5 * s / (norm * 0.45);
      v = Math.min(1, Math.max(0, v));
      if (c === 0) v = Math.pow(v, 1.6);
      data[x * 4 + c] = Math.round(v * 255);
    }
    data[x * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, W, 1, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Tileable ice texture: R cracks, G frost grain, B / A large mottling. */
function makeIceTexture(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
  const r = rng(11);
  g.lineCap = 'round';
  for (let k = 0; k < 26; k++) {
    let x = r() * size, y = r() * size, a = r() * 6.283;
    const pts = [[x, y]];
    const n = 8 + Math.floor(r() * 26);
    for (let i = 0; i < n; i++) { a += (r() - 0.5) * 0.9; const s = 4 + r() * 14 * size / 512; x += Math.cos(a) * s; y += Math.sin(a) * s; pts.push([x, y]); }
    const w = 0.5 + r() * 1.4, alpha = 0.25 + r() * 0.6;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      g.strokeStyle = `rgba(255,255,255,${alpha})`; g.lineWidth = w;
      g.beginPath();
      pts.forEach(([px, py], i) => (i ? g.lineTo(px + ox * size, py + oy * size) : g.moveTo(px + ox * size, py + oy * size)));
      g.stroke();
    }
  }
  const img = g.getImageData(0, 0, size, size), d = img.data;
  // tileable value noise
  const lat = (n, seed) => { const rr = rng(seed); return Float32Array.from({ length: n * n }, rr); };
  const L1 = lat(64, 3), L2 = lat(8, 5), L3 = lat(16, 9);
  const vn = (L, n, x, y) => {
    const fx = x * n, fy = y * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = L[(iy % n) * n + (ix % n)], b = L[(iy % n) * n + ((ix + 1) % n)], cc = L[((iy + 1) % n) * n + (ix % n)], dd = L[((iy + 1) % n) * n + ((ix + 1) % n)];
    return (a + (b - a) * sx) + ((cc + (dd - cc) * sx) - (a + (b - a) * sx)) * sy;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    d[i + 1] = Math.round(255 * vn(L1, 64, u, v));
    d[i + 2] = Math.round(255 * (0.6 * vn(L2, 8, u, v) + 0.4 * vn(L3, 16, u, v)));
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** A ring of mountains. heightAt(az) in metres (az: 0 = −Z, + = left). */
function mountainGeometry(radius, segs, heightAt) {
  const rows = [0, 0.45, 0.75, 1];
  const pos = [], aV = [], shade = [], idx = [];
  const hs = [];
  for (let i = 0; i <= segs; i++) hs.push(heightAt((i / segs) * Math.PI * 2));
  for (let i = 0; i <= segs; i++) {
    const az = (i / segs) * Math.PI * 2;
    const h = hs[i];
    const dh = (hs[Math.min(segs, i + 1)] - hs[Math.max(0, i - 1)]);
    const s = 0.5 + 0.5 * Math.tanh(dh * 0.25);
    const R = radius * (1 + 0.04 * Math.sin(az * 5.0 + 1.0));
    for (const v of rows) {
      const rr = R + (1 - v) * h * 0.6;
      pos.push(-Math.sin(az) * rr, ICE_Y - 1 + v * (h + 1), -Math.cos(az) * rr);
      aV.push(v); shade.push(s);
    }
  }
  const nr = rows.length;
  for (let i = 0; i < segs; i++) for (let j = 0; j < nr - 1; j++) {
    const a = i * nr + j, b = (i + 1) * nr + j;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aV', new THREE.Float32BufferAttribute(aV, 1));
  geo.setAttribute('aShade', new THREE.Float32BufferAttribute(shade, 1));
  geo.setIndex(idx);
  return geo;
}

/** 1-D ridged noise profile (periodic over 2π). */
function ridgeProfile(seed, octaves) {
  const r = rng(seed);
  const tables = octaves.map(([n]) => Float32Array.from({ length: n }, r));
  return (az) => {
    let s = 0;
    octaves.forEach(([n, amp], k) => {
      const x = (az / (Math.PI * 2)) * n, i = Math.floor(x), t = x - i, T = tables[k];
      const a = T[((i % n) + n) % n], b = T[(((i + 1) % n) + n) % n];
      const v = a + (b - a) * (t * t * (3 - 2 * t));
      const rd = 1 - Math.abs(2 * v - 1);
      s += amp * rd * rd;
    });
    return s;
  };
}

/** Merge non-indexed geometries (position, normal, optional aH). */
function merge(parts, withH) {
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), h = withH ? new Float32Array(n) : null;
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    if (h) for (let i = 0; i < p.attributes.position.count; i++) h[o + i] = Math.max(0, p.attributes.position.array[i * 3 + 1]) / GATE_H;
    o += p.attributes.position.count;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (h) g.setAttribute('aH', new THREE.BufferAttribute(h, 1));
  return g;
}
function box(w, h, d, x, y, z, segX = 1, bend = null) {
  const g = new THREE.BoxGeometry(w, h, d, segX, 1, 1);
  if (bend) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + bend(p.getX(i) / (w / 2)));
    g.computeVertexNormals();
  }
  g.translate(x, y, z);
  return g.toNonIndexed();
}

/** One gate (centre at x = 0, z = 0): stone body and light lines. */
function gateGeometries() {
  const H = GATE_H, X = GATE_HALF;
  const stone = [];
  for (const s of [-1, 1]) {
    stone.push(box(1.5, 0.8, 1.5, s * X, ICE_Y + 0.4, 0));             // plinth
    stone.push(box(0.86, H, 0.86, s * X, H / 2, 0));                   // pillar
    stone.push(box(1.02, 0.35, 1.02, s * X, H - 2.6, 0));              // collar at the tie beam
  }
  stone.push(box(2 * X + 1.7, 0.42, 0.52, 0, H - 2.6, 0));              // tie beam (nuki)
  stone.push(box(0.55, 2.2, 0.4, 0, H - 1.3, 0));                       // central plaque
  stone.push(box(2 * X + 2.4, 0.42, 0.98, 0, H + 0.02, 0));             // lower lintel
  const kw = 2 * X + 3.6;
  stone.push(box(kw, 0.55, 1.3, 0, H + 0.5, 0, 18, (t) => 0.75 * Math.pow(Math.abs(t), 3.2)));   // upswept top lintel
  const lines = [];
  const L = H - 1.9, y0 = 0.9 + L / 2;
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) lines.push(box(0.07, L, 0.03, s * X, y0, f * 0.44));      // front / back faces
    lines.push(box(0.03, L, 0.07, s * (X + 0.44), y0, 0));                              // outward side
    lines.push(box(0.03, L, 0.07, s * (X - 0.44), y0, 0));                              // inward side
  }
  for (const f of [-1, 1]) {
    lines.push(box(2 * X - 0.9, 0.05, 0.03, 0, H - 2.6, f * 0.27));                     // tie beam line
    lines.push(box(2 * X + 2.2, 0.05, 0.03, 0, H - 0.2, f * 0.5));                      // lintel underside line
    lines.push(box(0.06, 1.5, 0.03, 0, H - 1.3, f * 0.21));                             // plaque sigil
    lines.push(box(0.36, 0.05, 0.03, 0, H - 1.3, f * 0.21));
  }
  return { stone: merge(stone, false), lines: merge(lines, true) };
}

/** An aurora curtain along a horizontal path (Catmull-Rom through pts [x, z]) with base altitude `base`. */
function curtainGeometry(pts, base, segs, rows) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, base, z)));
  const pos = [], uv = [], tan = [], idx = [];
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    const nx = -t.z, nz = t.x, nl = Math.hypot(nx, nz) || 1;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      pos.push(p.x, p.y, p.z); uv.push(u, v); tan.push(nx / nl, 0, nz / nl);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3));
  g.setIndex(idx);
  return g;
}

const CURTAINS = [
  // path points [x, z] (metres), base altitude, height, ray scale, seed
  { pts: [[-950, -150], [-520, -420], [-60, -470], [420, -380], [900, -120]], base: 230, height: 420, rays: 9, seed: 0.0 },
  { pts: [[-760, 620], [-380, 180], [-60, -120], [380, -300], [720, -260]], base: 260, height: 380, rays: 7, seed: 1.7 },
  { pts: [[-520, -620], [-640, -160], [-600, 260], [-420, 640]], base: 120, height: 380, rays: 6, seed: 3.1 },
  { pts: [[560, -560], [660, -80], [600, 380], [380, 700]], base: 130, height: 360, rays: 6, seed: 4.4 },
];

// ---------------------------------------------------------------------------------------------------------------
// create
// ---------------------------------------------------------------------------------------------------------------
/**
 * Build the Aurora Shrine world.
 * @param {{renderer: THREE.WebGLRenderer, quality?: 'high'|'low', palette: {left:number, right:number, accent:number}}} ctx
 * @returns {import('../core/types.js').Environment}
 */
export function create({ renderer, quality = 'high', palette }) {
  const low = quality === 'low';
  const group = new THREE.Group();
  group.name = 'env-aurora';
  const owned = [];
  const DBG_DROP = Number((globalThis.location && new URLSearchParams(location.search).get('dbgdrop')) || 0);   // render targets / shared textures to dispose

  // shared uniforms
  const U = {
    uTime: { value: 0 }, uAur: { value: 0.6 }, uDrop: { value: 0 }, uFail: { value: 0 }, uClear: { value: 0 },
    uBeat: { value: 0 }, uBeatAmp: { value: 0.5 }, uBase: { value: 0.5 }, uHitL: { value: 0 }, uHitR: { value: 0 },
    uLeft: { value: new THREE.Color() }, uRight: { value: new THREE.Color() }, uHalfH: { value: 540 }, uPulse: { value: 0 },
  };
  const rays = makeRayTexture();
  owned.push(rays);

  // ---- mountains (built first: they are baked into the sky cube for the ice mirror) ----------------------------
  const nearH = ridgeProfile(21, [[9, 0.55], [23, 0.3], [61, 0.1]]);
  const farH = ridgeProfile(37, [[7, 0.5], [17, 0.35], [47, 0.12]]);
  const frontDip = (az) => { const a = Math.atan2(Math.sin(az), Math.cos(az)); return 0.28 + 0.72 * THREE.MathUtils.smoothstep(Math.abs(a), 0.25, 0.9); };
  const mtnU = (far) => ({ uAur: U.uAur, uFail: U.uFail, uFar: { value: far }, uBake: { value: 0 } });
  const mtnGeoN = mountainGeometry(900, low ? 360 : 600, (az) => 12 + 190 * nearH(az) * frontDip(az));
  const mtnGeoF = mountainGeometry(1300, low ? 360 : 600, (az) => 40 + 380 * farH(az) * frontDip(az));
  const mkMtn = (geo, far, bake) => {
    const u = mtnU(far); u.uBake.value = bake ? 1 : 0; if (bake) { u.uAur = { value: 0.7 }; u.uFail = { value: 0 }; }
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: MTN_VERT, fragmentShader: MTN_FRAG, uniforms: u }));
    m.frustumCulled = false;
    return m;
  };
  const bakeN = mkMtn(mtnGeoN, 0.0, true), bakeF = mkMtn(mtnGeoF, 0.45, true);
  const rt = bakeSky(renderer, low ? 256 : 384, [bakeN, bakeF]);
  bakeN.material.dispose(); bakeF.material.dispose();
  owned.push(rt);
  const mtnN = mkMtn(mtnGeoN, 0.0, false), mtnF = mkMtn(mtnGeoF, 0.45, false);
  mtnN.renderOrder = -60; mtnF.renderOrder = -61;
  group.add(mtnF, mtnN);

  // ---- sky dome ----------------------------------------------------------------------------------------------------
  const sky = new THREE.Mesh(new THREE.BoxGeometry(2 * SKY_HALF, 2 * SKY_HALF, 2 * SKY_HALF), new THREE.ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: DITHER_GLSL + SKY_FRAG,
    uniforms: { uSky: { value: rt.texture }, uRays: { value: rays }, uTime: U.uTime, uAur: U.uAur, uDrop: U.uDrop, uClear: U.uClear, uFail: U.uFail },
    side: THREE.BackSide, depthWrite: false, depthTest: false,
  }));
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  group.add(sky);

  // ---- stars ---------------------------------------------------------------------------------------------------------
  {
    const n = low ? 1300 : 2600, r = rng(5);
    const pos = new Float32Array(n * 3), mag = new Float32Array(n), seed = new Float32Array(n), cl = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x, y, z;
      do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1 || y < 0.03 * Math.sqrt(x * x + y * y + z * z));
      const l = Math.hypot(x, y, z);
      pos.set([x / l * 1700, y / l * 1700, z / l * 1700], i * 3);
      mag[i] = Math.pow(r(), 3.2); seed[i] = r();
      const t = r();
      const c = t < 0.3 ? [0.7, 0.82, 1] : t < 0.8 ? [0.95, 0.97, 1] : [1, 0.86, 0.68];
      cl.set(c, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aCol', new THREE.BufferAttribute(cl, 3));
    var starU = { uTime: U.uTime, uTwinkle: { value: 0.5 }, uPxScale: { value: 1 }, uFail: U.uFail };
    const stars = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: starU, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    stars.renderOrder = -99;
    stars.frustumCulled = false;
    group.add(stars);
  }

  // ---- ice -------------------------------------------------------------------------------------------------------------
  const iceTex = makeIceTexture(512);
  const ice = new THREE.Mesh(new THREE.CircleGeometry(ICE_R, 96), new THREE.ShaderMaterial({
    vertexShader: ICE_VERT, fragmentShader: ICE_FRAG,
    uniforms: { uSky: { value: rt.texture }, uIce: { value: iceTex }, uTime: U.uTime, uAur: U.uAur, uDrop: U.uDrop, uFail: U.uFail, uPulse: U.uPulse, uLeft: U.uLeft, uRight: U.uRight },
    depthWrite: false,
  }));
  ice.rotation.x = -Math.PI / 2;
  ice.position.y = ICE_Y;
  ice.renderOrder = -50;
  group.add(ice);

  // ---- horizon mist ------------------------------------------------------------------------------------------------
  const mist = new THREE.Mesh(new THREE.CylinderGeometry(760, 760, 70, 96, 1, true), new THREE.ShaderMaterial({
    vertexShader: MIST_VERT, fragmentShader: MIST_FRAG, uniforms: { uAur: U.uAur, uFail: U.uFail, uTime: U.uTime },
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.BackSide,
  }));
  mist.position.y = 35 + ICE_Y;
  mist.renderOrder = -40;
  mist.frustumCulled = false;
  group.add(mist);

  // ---- gates ---------------------------------------------------------------------------------------------------------
  const { stone, lines } = gateGeometries();
  const nG = GATE_PER_SIDE * 2;
  const gateU = { uBeat: U.uBeat, uBeatAmp: U.uBeatAmp, uBase: U.uBase, uDrop: U.uDrop, uHitL: U.uHitL, uHitR: U.uHitR, uFail: U.uFail, uClear: U.uClear, uLeft: U.uLeft, uRight: U.uRight };
  const stones = new THREE.InstancedMesh(stone, new THREE.ShaderMaterial({ vertexShader: STONE_VERT, fragmentShader: STONE_FRAG, uniforms: { ...gateU, uAur: U.uAur } }), nG);
  const lineMesh = new THREE.InstancedMesh(lines, new THREE.ShaderMaterial({ vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, uniforms: { ...gateU, uMirror: { value: 0 } } }), nG);
  const m4 = new THREE.Matrix4();
  const glowPos = [], glowSize = [], glowType = [];
  for (let i = 0; i < GATE_PER_SIDE; i++) {
    const z = GATE_Z0 - i * GATE_DZ;
    for (const s of [-1, 1]) {
      const k = i * 2 + (s > 0 ? 1 : 0);
      m4.makeTranslation(s * GATE_CX, 0, z);
      stones.setMatrixAt(k, m4); lineMesh.setMatrixAt(k, m4);
      const cx = s * GATE_CX;
      for (const f of [-1, 1]) glowPos.push(cx, GATE_H - 1.3, z + f * 0.4), glowSize.push(1.4), glowType.push(1);           // plaque lantern
      for (const e of [-1, 1]) glowPos.push(cx + e * (GATE_HALF + 1.7), GATE_H + 1.25, z), glowSize.push(0.9), glowType.push(0); // lintel tips
      for (const e of [-1, 1]) glowPos.push(cx + e * GATE_HALF, 0.25, z + 0.9), glowSize.push(2.6), glowType.push(2);            // pools on the ice
    }
  }
  for (const m of [stones, lineMesh]) { m.frustumCulled = false; m.instanceMatrix.needsUpdate = true; group.add(m); }
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  glowGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(glowSize, 1));
  glowGeo.setAttribute('aType', new THREE.Float32BufferAttribute(glowType, 1));
  const glowMat = (mirror) => new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
    uniforms: { ...gateU, uHalfH: U.uHalfH, uMirror: { value: mirror }, uTex: { value: glowTexture() } },
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const glows = new THREE.Points(glowGeo, glowMat(0));
  glows.frustumCulled = false; glows.renderOrder = 2;
  group.add(glows);

  // reflections of the gate lights (drawn under the ice; the ice writes no depth)
  const mirror = new THREE.Group();
  mirror.scale.y = -1;
  mirror.position.y = 2 * ICE_Y;
  group.add(mirror);
  const lineRefl = new THREE.InstancedMesh(lines, new THREE.ShaderMaterial({ vertexShader: LINE_VERT, fragmentShader: LINE_FRAG,
    uniforms: { ...gateU, uMirror: { value: 1 } }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }), nG);
  lineRefl.instanceMatrix = lineMesh.instanceMatrix;
  lineRefl.frustumCulled = false; lineRefl.renderOrder = 1;
  const glowRefl = new THREE.Points(glowGeo, glowMat(1));
  glowRefl.frustumCulled = false; glowRefl.renderOrder = 1;
  mirror.add(lineRefl, glowRefl);

  // ---- aurora curtains ----------------------------------------------------------------------------------------------
  const curtains = [];
  const curtainDefs = low ? CURTAINS.slice(0, 3) : CURTAINS;
  for (const def of curtainDefs) {
    const geo = curtainGeometry(def.pts, def.base, low ? 120 : 200, low ? 4 : 6);
    const mk = (m) => new THREE.ShaderMaterial({
      vertexShader: AUR_VERT, fragmentShader: AUR_FRAG,
      uniforms: { uTime: U.uTime, uAur: U.uAur, uDrop: U.uDrop, uFail: U.uFail, uRays: { value: rays }, uSeed: { value: def.seed },
        uHeight: { value: def.height }, uRayScale: { value: def.rays }, uMirror: { value: m }, uViolet: { value: 0.6 }, uSway: { value: 1 }, uEdge: { value: 0 } },
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mk(0));
    mesh.frustumCulled = false; mesh.renderOrder = -90;
    group.add(mesh);
    curtains.push(mesh);
    if (!low) {
      const r = new THREE.Mesh(geo, mk(1));
      r.frustumCulled = false; r.renderOrder = -45;
      mirror.add(r);
      curtains.push(r);
    }
  }

  // ---- snow ------------------------------------------------------------------------------------------------------------
  const snowN = low ? 500 : 1000;
  const snowU = { uTime: { value: 0 }, uHalfH: U.uHalfH, uBright: { value: 0.6 } };
  {
    const r = rng(77), pos = new Float32Array(snowN * 3), sd = new Float32Array(snowN);
    for (let i = 0; i < snowN; i++) { pos.set([(r() * 2 - 1) * 32, r() * 14, -45 + r() * 70], i * 3); sd[i] = r(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const snow = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: SNOW_VERT, fragmentShader: SNOW_FRAG, uniforms: snowU, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    snow.frustumCulled = false; snow.renderOrder = 3;
    group.add(snow);
  }

  // ---- palette -----------------------------------------------------------------------------------------------------------
  function setPalette(p) {
    if (!p) return;
    U.uLeft.value.setHex(p.left);
    U.uRight.value.setHex(p.right);
  }
  setPalette(palette || { left: 0xff7a59, right: 0x7af0ff, accent: 0xe8fbff });

  // ---- state ----------------------------------------------------------------------------------------------------------------
  const st = {
    act: 0, energy: 0.3, energyT: 0.5, bass: 0, kick: 0, beatAmp: 0.5, beatT: 0.5,
    build: 0, buildT: 0, buildTimer: 0, dropAge: 99, drop: 0, fail: 0, failT: 0, clear: 0, clearT: 0,
    hitL: 0, hitR: 0, shimmer: 0, t: 0, snowT: 0,
  };
  const approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));
  const sz = new THREE.Vector2();

  function update(dt, frame) {
    if (DBG_DROP && !st.dbg && frame.time >= DBG_DROP) { st.dbg = 1; onEvent({ type: 'drop', energy: 1 }); }
    dt = Math.min(dt || 0, 0.05);
    const playing = !!frame.playing;
    st.act = approach(st.act, playing ? 1 : 0.3, 0.8, dt);
    st.energy = approach(st.energy, playing ? (frame.energy ?? st.energyT) : 0.3, 0.6, dt);
    st.bass = approach(st.bass, (frame.bass || 0) * st.act, 8, dt);
    st.kick = approach(st.kick, 0, 1.6, dt);
    st.shimmer = approach(st.shimmer, 0, 1.0, dt);
    st.beatAmp = approach(st.beatAmp, st.beatT, 3, dt);
    if (st.buildTimer > 0) st.buildTimer -= dt;
    st.build = approach(st.build, st.buildTimer > 0 ? st.buildT : 0, st.buildTimer > 0 ? 0.35 : 1.2, dt);
    st.dropAge += dt;
    const a = st.dropAge;
    const dropT = a < 2.2 ? THREE.MathUtils.smoothstep(a, 0, 1.1) : Math.exp(-(a - 2.2) / 2.6);
    st.drop = approach(st.drop, dropT, 5, dt);
    st.fail = approach(st.fail, st.failT, 0.8, dt);
    st.clear = approach(st.clear, st.clearT, 0.5, dt);
    st.hitL = approach(st.hitL, 0, 3, dt); st.hitR = approach(st.hitR, 0, 3, dt);
    const intensity = (frame.intensity || 0) * st.act;

    // the sky clock runs faster with energy, builds and drops (accumulated: never jumps)
    st.t += dt * (0.6 + 0.5 * st.energy * st.act + 0.9 * st.build + 1.3 * st.drop) * (1 - 0.5 * st.fail);
    U.uTime.value = st.t;
    const aur = (0.45 + 0.45 * st.energy * st.act + 0.2 * st.bass + 0.12 * st.kick + 0.25 * st.shimmer + 0.45 * st.build + 1.2 * st.drop + 0.5 * st.clear) * (1 - 0.8 * st.fail);
    U.uAur.value = aur;
    U.uDrop.value = st.drop * (1 - st.fail);
    U.uFail.value = st.fail;
    U.uClear.value = st.clear;
    for (const m of curtains) {
      const u = m.material.uniforms;
      u.uViolet.value = 0.45 + 0.35 * intensity + 0.4 * st.drop + 0.4 * st.clear;
      u.uSway.value = 0.7 + 0.5 * st.energy * st.act + 0.6 * st.drop;
      u.uEdge.value = 0.6 * st.bass + 0.5 * st.kick;
    }

    // gates: the beat wave (idle: a slow breathing clock)
    U.uBeat.value = playing ? (frame.beat || 0) : (frame.time || 0) * 0.25;
    U.uBeatAmp.value = st.beatAmp * (0.35 + 0.65 * st.act) * (0.7 + 0.5 * st.bass);
    U.uBase.value = 0.35 + 0.25 * st.energy * st.act + 0.2 * intensity + 0.35 * st.build;
    U.uHitL.value = st.hitL; U.uHitR.value = st.hitR;
    U.uPulse.value = (frame.beatPulse || 0) * st.act;

    // stars / snow
    starU.uTwinkle.value = 0.4 + 0.6 * (frame.treble || 0);
    st.snowT += dt * (1 + 0.4 * st.drop);
    snowU.uTime.value = st.snowT;
    snowU.uBright.value = (0.5 + 0.25 * (frame.treble || 0) * st.act + 0.3 * st.drop) * (1 - 0.5 * st.fail);

    // pixel scale for points (per-eye framebuffer height in XR)
    let h = 0;
    if (renderer.xr && renderer.xr.isPresenting) {
      const l = renderer.xr.getBaseLayer && renderer.xr.getBaseLayer();
      h = (l && (l.framebufferHeight || l.textureHeight)) || 1700;
    } else { renderer.getDrawingBufferSize(sz); h = sz.y; }
    U.uHalfH.value = h * 0.5;
    starU.uPxScale.value = Math.max(1, h / 900);
  }

  function onEvent(e) {
    switch (e.type) {
      case 'beat': st.beatT = e.downbeat ? 1 : 0.6; st.kick = Math.max(st.kick, e.downbeat ? 1 : 0.4); break;
      case 'section': st.energyT = e.energy ?? 0.5; st.shimmer = Math.max(st.shimmer, 0.5); break;
      case 'build': st.buildT = 0.6 + 0.4 * (e.energy ?? 1); st.buildTimer = 10; break;
      case 'drop': st.dropAge = 0; st.buildTimer = 0; st.energyT = Math.max(st.energyT, e.energy ?? 1); break;
      case 'accent': st.shimmer = Math.max(st.shimmer, 0.4 * (e.strength ?? 1)); break;
      case 'hit': if (e.hand === 0) st.hitL = Math.min(0.8, st.hitL + 0.3); else st.hitR = Math.min(0.8, st.hitR + 0.3); break;
      case 'combo': st.shimmer = Math.max(st.shimmer, 0.6); break;
      case 'fail': st.failT = 1; st.clearT = 0; break;
      case 'clear': st.clearT = 1; st.failT = 0; break;
      case 'start': st.failT = 0; st.clearT = 0; st.dropAge = 99; st.buildTimer = 0; break;
      default: break;
    }
  }

  function dispose() {
    disposeObject(group);
    for (const o of owned) o.dispose();
  }

  // DEBUGHIDE
  { const h = (globalThis.location && new URLSearchParams(location.search).get('hide')) || '';
    const map = { ice, mist, sky, mtn: mtnN, mtnf: mtnF, mirror, stones, lines: lineMesh, glows };
    for (const k of h.split(',')) if (map[k]) map[k].visible = false;
    if (h.includes('cur')) for (const c of curtains) c.visible = false; }
  return { group, update, onEvent, setPalette, dispose };
}
