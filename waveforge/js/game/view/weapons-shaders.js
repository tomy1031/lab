// js/game/view/weapons-shaders.js — the materials of the weapons (browser). All unlit: lighting is faked from the
// view-space normal (key light from above, cool fill, fresnel rim, a sky / ground reflection gradient) so that the
// gun-metal reads as metal without any THREE.Light.
//
//   forge   the solid models (Kit geometry: aN / aCol / aFx / aEdge attributes) — one draw call per model
//   glow    camera-facing additive glow cards (GlowKit geometry), also used for beams / flashes
//   trail   additive ribbons (Trail in weapons-fx.js)
//   face    the shield's translucent hexagon energy face, with a ripple
import * as THREE from 'three';
import { OUTPUT_GLSL, glowTexture } from '../../gfx/common.js';
import { EDGE_RANGE } from './weapons-geom.js';

const FORGE_VS = /* glsl */ `
attribute vec4 aN;
attribute vec4 aCol;
attribute vec4 aFx;
attribute vec4 aEdge;
varying vec3 vN;
varying vec3 vV;
varying vec4 vCol;
varying vec4 vFx;
varying vec4 vEdge;
varying float vZ;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = mv.xyz;
  vN = normalize(normalMatrix * aN.xyz);
  vCol = aCol; vFx = aFx; vEdge = aEdge; vZ = position.z;
  gl_Position = projectionMatrix * mv;
}`;

const FORGE_FS = /* glsl */ `
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uTime;
uniform float uFlash;
uniform float uGrey;
varying vec3 vN;
varying vec3 vV;
varying vec4 vCol;
varying vec4 vFx;
varying vec4 vEdge;
varying float vZ;
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(-vV);
  vec3 alb = vCol.rgb * vCol.rgb;
  float gloss = vCol.a;
  vec3 L = normalize((viewMatrix * vec4(0.35, 1.0, 0.45, 0.0)).xyz);
  vec3 F = normalize((viewMatrix * vec4(-0.6, -0.4, 0.35, 0.0)).xyz);
  float ndl = dot(n, L);
  float diff = max(ndl * 0.6 + 0.4, 0.0);
  float fill = max(dot(n, F), 0.0);
  vec3 r = reflect(-v, n);
  vec3 rw = (vec4(r, 0.0) * viewMatrix).xyz;               // reflection in world space
  float sky = smoothstep(-0.35, 0.75, rw.y);
  vec3 env = mix(vec3(0.035, 0.03, 0.035), vec3(0.30, 0.36, 0.46), sky);
  env += vec3(0.55, 0.5, 0.45) * exp(-rw.y * rw.y * 30.0) * 0.6;   // bright horizon band: the "chrome" line
  float spec = pow(max(dot(r, L), 0.0), mix(12.0, 80.0, gloss));
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 tint = mix(uColA, uColB, vFx.w);
  vec3 metal = alb * (0.05 + 0.45 * diff)
             + alb * env * (0.5 + 1.6 * gloss)
             + mix(alb * 3.0, vec3(1.0), 0.45) * spec * (0.04 + 0.55 * gloss)
             + fill * vec3(0.03, 0.05, 0.09)
             + fres * (tint * 0.22 + vec3(0.04));
  float e = min(min(vEdge.x, vEdge.y), min(vEdge.z, vEdge.w)) * ${EDGE_RANGE.toFixed(4)};
  float bev = 1.0 - smoothstep(0.0006, 0.0028, e);
  metal += bev * (0.03 + 0.22 * max(ndl, 0.0) + 0.12 * fres) * mix(vec3(0.85, 0.88, 0.95), tint, 0.35);
  float em = vFx.x;
  float breathe = 0.84 + 0.16 * sin(uTime * 1.6 + vZ * 5.0);
  float beat = 0.72 + 0.28 * sin(uTime * 5.0);
  float lv = mix(breathe, beat, vFx.z) * (1.0 + 2.0 * uFlash);
  vec3 hot = mix(tint, vec3(1.0), clamp(vFx.y * em * em * 0.8 + uFlash * 0.45, 0.0, 1.0));
  vec3 emc = hot * em * lv * (1.25 + vFx.y * 0.9 * fres);
  vec3 col = metal * (1.0 - min(em * 1.3, 1.0) * 0.8) + emc + vFx.y * em * env * 0.5;
  float g = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, vec3(g * 0.6), uGrey);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

/**
 * The solid weapon material. colA = the hand's colour (side 0), colB = the other colour (side 1, staff only).
 * @returns {THREE.ShaderMaterial}
 */
export function makeForgeMaterial(colA, colB) {
  return new THREE.ShaderMaterial({
    name: 'wf-forge',
    uniforms: {
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) },
      uTime: { value: 0 }, uFlash: { value: 0 }, uGrey: { value: 0 },
    },
    vertexShader: FORGE_VS, fragmentShader: FORGE_FS,
  });
}

const GLOW_VS = /* glsl */ `
attribute vec3 aAxis;
attribute vec2 aCorner;
attribute vec4 aGlow;     // size, intensity, side, pulse
attribute vec2 aGlow2;    // bias towards the eye, white core
uniform float uTime;
uniform float uFlash;
uniform vec3 uColA;
uniform vec3 uColB;
varying vec2 vUv;
varying vec3 vCol;
varying float vWhite;
void main() {
  vec4 c = modelViewMatrix * vec4(position, 1.0);
  float sc = length(modelViewMatrix[0].xyz);
  vec3 ax = (modelViewMatrix * vec4(aAxis, 0.0)).xyz;
  float size = aGlow.x * sc;
  vec3 toEye = normalize(-c.xyz);
  float al = length(ax);
  vec3 dir = al > 1e-6 ? ax / al : vec3(0.0, 1.0, 0.0);
  vec3 dirP = dir - toEye * dot(dir, toEye);
  float dl = length(dirP);
  dirP = dl > 1e-4 ? dirP / dl : vec3(0.0, 1.0, 0.0);
  vec3 perp = normalize(cross(dirP, toEye));
  float s = aCorner.y < 0.0 ? -1.0 : 1.0;
  bool cap = abs(aCorner.y) > 1.5;
  vec3 p = c.xyz + ax * s + (cap ? dirP * size * s : vec3(0.0)) + perp * size * aCorner.x;
  p += toEye * aGlow2.x * sc;
  vUv = vec2(aCorner.x, cap ? s : 0.0);
  float breathe = 0.85 + 0.15 * sin(uTime * 1.6 + position.z * 5.0);
  float beat = 0.7 + 0.3 * sin(uTime * 5.0);
  float lv = mix(breathe, beat, aGlow.w) * (1.0 + 2.5 * uFlash);
  vCol = mix(uColA, uColB, aGlow.z) * aGlow.y * lv;
  vWhite = min(1.0, aGlow2.y + uFlash * 0.5);
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;

const GLOW_FS = /* glsl */ `
uniform sampler2D uMap;
uniform float uGrey;
uniform float uGain;
varying vec2 vUv;
varying vec3 vCol;
varying float vWhite;
void main() {
  float d = length(vUv);
  if (d >= 1.0) discard;
  float a = texture2D(uMap, vec2(0.5 + 0.5 * d, 0.5)).a;
  float core = exp(-d * d * 22.0);
  vec3 col = (vCol * a + max(vCol.r, max(vCol.g, vCol.b)) * vec3(1.0) * core * vWhite) * uGain;
  float g = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, vec3(g * 0.4), uGrey);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

/** Additive glow-card material (GlowKit geometry). @returns {THREE.ShaderMaterial} */
export function makeGlowMaterial(colA, colB) {
  return new THREE.ShaderMaterial({
    name: 'wf-glow',
    uniforms: {
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) },
      uTime: { value: 0 }, uFlash: { value: 0 }, uGrey: { value: 0 }, uGain: { value: 1 },
      uMap: { value: glowTexture() },
    },
    vertexShader: GLOW_VS, fragmentShader: GLOW_FS,
    // double-sided: the cards are wound in view space, and the left hand's mirrored models would cull them
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

const TRAIL_VS = /* glsl */ `
attribute vec2 aT;      // u: 0 newest … 1 oldest · v: 0 base … 1 tip
attribute float aI;     // intensity of the sample
varying vec2 vT;
varying float vI;
void main() {
  vT = aT; vI = aI;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const TRAIL_FS = /* glsl */ `
uniform vec3 uCol;
uniform float uMode;    // 0 blade (bright at the tip edge) · 1 streak (bright in the middle)
uniform float uGain;
varying vec2 vT;
varying float vI;
void main() {
  float u = vT.x, v = vT.y;
  float edge = exp(-pow((1.0 - v) * 16.0, 2.0));
  float across = uMode < 0.5
    ? pow(v, 5.0) * 0.35 + edge * 0.9
    : pow(max(1.0 - abs(v * 2.0 - 1.0), 0.0), 2.0) * 0.8;
  float lead = exp(-u * 7.0);
  float a = vI * across * (0.35 + 0.65 * lead);
  vec3 col = mix(uCol, vec3(1.0), clamp(lead * 0.7 * (uMode < 0.5 ? edge : across), 0.0, 1.0)) * a * uGain;
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

/** Additive trail ribbon material. @returns {THREE.ShaderMaterial} */
export function makeTrailMaterial(col) {
  return new THREE.ShaderMaterial({
    name: 'wf-trail',
    uniforms: { uCol: { value: new THREE.Color(col) }, uMode: { value: 0 }, uGain: { value: 1 } },
    vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

const FACE_VS = /* glsl */ `
varying vec2 vP;
varying vec3 vV;
varying vec3 vN;
void main() {
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = mv.xyz;
  vN = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
  gl_Position = projectionMatrix * mv;
}`;

const FACE_FS = /* glsl */ `
uniform vec3 uCol;
uniform float uTime;
uniform float uFlash;
uniform float uGrey;
uniform float uRadius;
uniform vec4 uRip;      // xy contact (face space), z age (s), w strength
varying vec2 vP;
varying vec3 vV;
varying vec3 vN;
void main() {
  vec2 p = vP / 0.042;
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 hc = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - hc.xy * s, p - (hc.zw + 0.5) * s);
  vec2 gv = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
  vec2 ga = abs(gv);
  float edge = 0.5 - max(dot(ga, s * 0.5), ga.x);
  float lines = 1.0 - smoothstep(0.015, 0.07, edge);
  float r = length(vP) / uRadius;
  float rim = smoothstep(0.8, 1.0, r);
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(-vV))), 2.0);
  float shimmer = 0.75 + 0.25 * sin(uTime * 1.3 - r * 7.0);
  float d = length(vP - uRip.xy);
  float front = uRip.z * 0.85;
  float ring = exp(-pow((d - front) / 0.035, 2.0)) * uRip.w * max(0.0, 1.0 - uRip.z / 0.55);
  float inten = 0.002 + lines * (0.016 + 0.12 * rim * rim + 0.9 * ring) * shimmer + pow(rim, 4.0) * 0.16 + fres * 0.012
              + ring * 0.35 + uFlash * (0.03 + 0.25 * lines);
  vec3 col = mix(uCol, vec3(1.0), clamp(ring * 0.6 + uFlash * 0.3, 0.0, 1.0)) * inten;
  float g = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, vec3(g * 0.5), uGrey);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

/** The shield's energy face (additive, double-sided). @returns {THREE.ShaderMaterial} */
export function makeFaceMaterial(col, radius) {
  return new THREE.ShaderMaterial({
    name: 'wf-shield-face',
    uniforms: {
      uCol: { value: new THREE.Color(col) }, uTime: { value: 0 }, uFlash: { value: 0 }, uGrey: { value: 0 },
      uRadius: { value: radius }, uRip: { value: new THREE.Vector4(0, 0, 9, 0) },
    },
    vertexShader: FACE_VS, fragmentShader: FACE_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
