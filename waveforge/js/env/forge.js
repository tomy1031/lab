// js/env/forge.js — 音の鍛冶場 THE FORGE: the lobby world.
// A round, open-air forge workshop floating among the stars. Straight ahead, far behind the menu panels, the
// "wave forge" — a great ring furnace whose molten core is a slow plasma that breathes with the music preview.
// Around the player: a dark forged floor ring with glowing seams, anvils, racks, braziers, a crucible, pillars
// carrying a broken crown beam with hanging chains and lanterns, rising embers. Beyond the edge: a baked star sky
// with a galactic band, crisp twinkling stars and distant floating rock islands.
// Everything is unlit (faked lighting in shaders); the sky is baked once into a cube map at build time.
import * as THREE from 'three';
import { glowTexture, NOISE_GLSL, OUTPUT_GLSL, disposeObject } from '../gfx/common.js';

const DEG = Math.PI / 180;
const FORGE = new THREE.Vector3(0, 4.6, -17);   // centre of the ring furnace
const RING_R = 5.2, TUBE = 0.7;
const FLOOR_R = 9.0;
const NL = 6;                                     // fake point lights: forge, 4 braziers, crucible

// ---------------------------------------------------------------------------------------------------------------
// small helpers
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _t = new THREE.Vector3();
/** Matrix from position, YXZ rotation (radians) and scale. */
function M(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_t.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
}
/** Position on the floor at a yaw (degrees, + = left of the player's forward −Z) and radius. */
function polar(yawDeg, r) { const a = yawDeg * DEG; return [-Math.sin(a) * r, -Math.cos(a) * r]; }
const lin = (hex) => new THREE.Color(hex);

/** Collects many geometries into one indexed BufferGeometry with per-vertex albedo and material flags. */
class Merger {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.count = 0; }
  /** emit > 0: amber glow, emit < 0: cyan glow; crack: lava cracks (rock). flat: faceted normals. */
  add(geo, matrix, color, emit = 0, crack = 0, flat = false) {
    if (flat) { const g2 = geo.index ? geo.toNonIndexed() : geo; if (g2 !== geo) geo.dispose(); geo = g2; geo.computeVertexNormals(); }
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const col = color.isColor ? color : lin(color);
    const v = new THREE.Vector3(), base = this.count;
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(matrix); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col.r, col.g, col.b); this.m.push(emit, crack);
    }
    if (geo.index) { const ia = geo.index.array; for (let k = 0; k < ia.length; k++) this.i.push(base + ia[k]); }
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    this.count += pos.count;
    geo.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** A lumpy floating-island rock: flat top, deep tapering bottom (deterministic per seed). */
function rockGeo(seed, detail = 2, top = 0.3, bottom = 1.8) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, v = new THREE.Vector3();
  const s1 = seed * 1.7, s2 = seed * 2.3, s3 = seed * 0.9;
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k);
    const f = 1 + 0.2 * Math.sin(v.x * 3.1 + s1) * Math.sin(v.y * 2.7 + s2) * Math.sin(v.z * 3.3 + s3) + 0.08 * Math.sin(v.x * 7.3 + v.z * 5.1 + s2);
    v.multiplyScalar(f);
    if (v.y > 0) v.y = v.y * top; else { v.y *= bottom; const taper = 1 + v.y / (bottom * 1.6); v.x *= taper; v.z *= taper; }
    p.setXYZ(k, v.x, v.y, v.z);
  }
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// GLSL chunks
const LIGHT_GLSL = /* glsl */ `
uniform vec4 uLP[${NL}];   // xyz position, w radius
uniform vec3 uLC[${NL}];   // colour * intensity (linear)
uniform vec3 uAmb;
vec3 forgeLight(vec3 p, vec3 n) {
  vec3 c = uAmb * (0.4 + 0.6 * (n.y * 0.5 + 0.5));
  for (int i = 0; i < ${NL}; i++) {
    vec3 L = uLP[i].xyz - p; float d2 = dot(L, L);
    float nl = clamp(dot(n, L * inversesqrt(d2)) * 0.92 + 0.08, 0.0, 1.0);
    float at = 1.0 / (1.0 + d2 / (uLP[i].w * uLP[i].w));
    c += uLC[i] * nl * at * at;
  }
  return c;
}`;
const SWAY_GLSL = /* glsl */ `
// s = (anchorY, length, phase, amplitude): sideways sway that grows with the depth below the anchor
vec3 swayOff(float y, vec4 s, float t) {
  float k = clamp((s.x - y) / max(s.y, 0.01), 0.0, 1.0); k *= k;
  return vec3(sin(t * 0.55 + s.z) + 0.3 * sin(t * 1.13 + s.z * 3.1), 0.0, cos(t * 0.43 + s.z * 1.7)) * s.w * k;
}`;

const SOLID_VS = /* glsl */ `
${LIGHT_GLSL}
${SWAY_GLSL}
uniform float uTime;
#ifdef CHAIN
attribute vec4 iSway;
uniform vec3 uChainCol;
#else
attribute vec3 aCol;
attribute vec2 aMat;
#endif
varying vec3 vCol; varying vec3 vLight; varying vec2 vMat; varying vec3 vW; varying vec3 vN;
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec4 w = m * vec4(position, 1.0);
#ifdef CHAIN
  w.xyz += swayOff(w.y, iSway, uTime);
  vCol = uChainCol; vMat = vec2(0.0);
#else
  vCol = aCol; vMat = aMat;
#endif
  vec3 n = normalize(mat3(m) * normal);
  vLight = forgeLight(w.xyz, n);
  vW = w.xyz; vN = n;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SOLID_FS = /* glsl */ `
${NOISE_GLSL}
uniform vec3 uWarm, uCyan, uLava, uHaze, uRim;
uniform float uEmit, uTime, uDim, uHazeK;
varying vec3 vCol; varying vec3 vLight; varying vec2 vMat; varying vec3 vW; varying vec3 vN;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float fr = pow(1.0 - abs(dot(N, V)), 3.0);
  vec3 col = vCol * vLight + uRim * fr * (0.35 + 0.65 * clamp(N.y * 0.5 + 0.6, 0.0, 1.0));
  col += mix(uCyan, uWarm, step(0.0, vMat.x)) * abs(vMat.x) * uEmit;
  if (vMat.y > 0.0) {
    float nz = wfNoise3(vW * 0.6);
    float cr = smoothstep(0.022, 0.0, abs(nz - 0.5)) * smoothstep(0.0, -0.7, N.y);
    col += uLava * cr * vMat.y * (0.7 + 0.3 * sin(uTime * 0.5 + vW.x * 0.3 + vW.y * 0.5));
  }
  float d = length(vW - cameraPosition);
  col = mix(col, uHaze, 1.0 - exp(-d * uHazeK));
  gl_FragColor = vec4(col * uDim, 1.0);
  ${OUTPUT_GLSL}
}`;

const FLOOR_VS = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLOOR_FS = /* glsl */ `
${NOISE_GLSL}
uniform vec4 uLP[${NL}];
uniform vec3 uLC[${NL}];
uniform vec3 uAmb, uWarm, uCyan, uHaze;
uniform float uTime, uSeam, uDim, uHazeK;
uniform vec4 uWaves;
varying vec3 vW;
void main() {
  vec2 p = vW.xz; float r = length(p); float a = atan(p.x, p.y);
  float L = log(${FLOOR_R.toFixed(1)} / 1.4) / 5.0;
  float rr = log(r / 1.4) / L;
  float band = floor(rr), fb = fract(rr);
  float dR = min(fb, 1.0 - fb) * L * r;
  float N = 8.0 + band * 8.0;
  float sa = a / 6.28318 * N + band * 0.37, fa = fract(sa);
  float dA = min(fa, 1.0 - fa) * 6.28318 / N * r;
  float seam = min(dR, dA);
  float h = wfHash(vec2(band, floor(sa)) * 7.13 + 1.3);
  float hn = wfNoise(p * 3.0);
  vec3 base = vec3(0.03, 0.032, 0.04) * (0.9 + 0.2 * h) * (0.8 + 0.4 * hn);
  vec3 lit = uAmb * 0.7;
  for (int i = 0; i < ${NL}; i++) {
    vec3 Lv = uLP[i].xyz - vW; float d2 = dot(Lv, Lv);
    float nl = clamp(Lv.y * inversesqrt(d2), 0.0, 1.0) * 0.9 + 0.1;
    float at = 1.0 / (1.0 + d2 / (uLP[i].w * uLP[i].w));
    lit += uLC[i] * nl * at * at;
  }
  vec3 col = base * lit;
  // polished plates mirror the furnace a little
  vec3 V = normalize(vW - cameraPosition); vec3 R = vec3(V.x, -V.y, V.z);
  vec3 F = normalize(uLP[0].xyz - vW);
  float gl = max(dot(R, F), 0.0);
  col += uLC[0] * (0.012 * pow(gl, 12.0) + 0.05 * pow(gl, 90.0)) * (0.6 + 0.4 * hn) * (0.7 + 0.6 * h);
  col += uAmb * 0.35 * pow(1.0 - abs(V.y), 4.0);
  // grooves and glowing seams
  col *= 0.55 + 0.45 * smoothstep(0.0, 0.05, seam);
  float sg = exp(-seam * 70.0);
  float sid = dR < dA ? floor(rr + 0.5) * 17.0 : floor(sa + 0.5) + band * 31.0;
  float hs = wfHash(vec2(sid, 4.7));
  float slow = (0.15 + 0.85 * hs * hs) * (0.55 + 0.45 * sin(uTime * 0.35 + hs * 6.28)) * (0.6 + 0.4 * sin(r * 0.8 - uTime * 0.5));
  float wv = uWaves.y * exp(-abs(r - uWaves.x) * 2.2) + uWaves.w * exp(-abs(r - uWaves.z) * 2.2);
  col += uWarm * sg * (0.015 + 0.2 * slow * uSeam + wv) * smoothstep(${FLOOR_R.toFixed(1)}, 7.6, r);
  // a channel of molten metal circling the workshop, fed from the crucible behind
  float chd = abs(r - 4.05);
  float flow = wfNoise(vec2(a * 30.0 + uTime * 0.6, r * 6.0 - uTime * 0.2));
  col *= 1.0 - 0.7 * smoothstep(0.16, 0.1, chd);
  col += mix(vec3(0.5, 0.07, 0.01), vec3(1.0, 0.45, 0.1), flow) * smoothstep(0.075, 0.03, chd) * (0.22 + 0.25 * flow) * (uSeam * 0.6 + 0.4);
  col += uWarm * exp(-chd * 18.0) * 0.012;
  // engraved rune circle around the game's platform (cool)
  float ring = exp(-abs(r - 1.62) * 90.0) + exp(-abs(r - 2.05) * 90.0);
  float dots = smoothstep(0.035, 0.0, abs(fract(a / 6.28318 * 36.0 + uTime * 0.01) - 0.5) * 0.17 + abs(r - 1.83) * 0.5);
  col += uCyan * (0.05 * ring + 0.12 * dots) * (0.8 + 0.2 * sin(uTime * 0.7));
  float d = length(vW - cameraPosition);
  col = mix(col, uHaze, 1.0 - exp(-d * uHazeK));
  gl_FragColor = vec4(col * uDim, 1.0);
  ${OUTPUT_GLSL}
}`;

const CORE_VS = /* glsl */ `varying vec2 vP; void main() { vP = position.xy / ${(RING_R - TUBE * 0.6).toFixed(3)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CORE_FS = /* glsl */ `
${NOISE_GLSL}
uniform float uTime, uGain, uWave, uLevel;
uniform vec3 uCyan;
varying vec2 vP;
vec3 ramp(float x) {
  vec3 a = vec3(0.10, 0.012, 0.004), b = vec3(0.75, 0.20, 0.03), c = vec3(1.0, 0.62, 0.25);
  return x < 0.5 ? mix(a, b, x * 2.0) : mix(b, c, x * 2.0 - 1.0);
}
void main() {
  float r = length(vP);
  float ang = uTime * 0.05 + (1.0 - r) * 1.1;
  float cs = cos(ang), sn = sin(ang);
  vec2 q = mat2(cs, -sn, sn, cs) * vP;
  float n1 = wfNoise(q * 3.4 + vec2(uTime * 0.06, -uTime * 0.09));
#ifdef LOW
  float n2 = 0.5 + 0.5 * sin(n1 * 9.0 + uTime * 0.4 + r * 6.0);
#else
  float n2 = wfNoise(q * 5.5 + n1 * 1.6 - uTime * 0.09);
#endif
  float heat = n1 * 0.62 + n2 * 0.38;
  float ripple = 0.5 + 0.5 * sin(r * 15.0 - uTime * 0.9 - uWave);
  heat *= 0.8 + 0.35 * ripple * (0.3 + uLevel);
  float prof = smoothstep(1.0, 0.86, r) * (0.28 + 0.72 * smoothstep(0.15, 0.97, r));
  float heart = exp(-r * r * 22.0);
  float hh = smoothstep(0.32, 0.95, heat) * prof;
  vec3 col = ramp(hh) * (0.25 + 0.75 * prof) * (0.35 + 1.1 * hh) + vec3(1.0, 0.55, 0.2) * heart * 0.3;
  float fil = smoothstep(0.03, 0.0, abs(n2 - 0.5)) * smoothstep(1.0, 0.35, r) * smoothstep(0.08, 0.3, r);
  col += uCyan * fil * 0.22;
  gl_FragColor = vec4(col * uGain, 1.0);
  ${OUTPUT_GLSL}
}`;

const RUNE_VS = /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RUNE_FS = /* glsl */ `
${NOISE_GLSL}
uniform float uTime, uGain, uBass, uMid, uTreble, uWaveGain;
uniform vec3 uCyan, uWarm, uColL, uColR;
uniform vec2 uGlint;
varying vec2 vP;
float lineAA(float x, float w) { return smoothstep(w, 0.0, abs(x)); }
void main() {
  float r = length(vP); float u = atan(vP.y, vP.x) / 6.28318;
  // inner tick ring, slowly turning
  float x1 = (u + uTime * 0.004) * 144.0;
  float tick = smoothstep(0.38, 0.47, abs(fract(x1) - 0.5)) * step(6.28, r) * step(r, 6.46);
  float maj = smoothstep(0.43, 0.49, abs(fract(x1 / 6.0) - 0.5)) * step(6.2, r) * step(r, 6.62);
  // glyph band, turning the other way
  float x2 = (u - uTime * 0.003) * 72.0;
  float seg = floor(x2), fx = fract(x2);
  float rowf = (r - 7.02) / 0.33; float row = floor(rowf * 3.0); float col = floor(fx * 4.0);
  float on = step(0.52, wfHash(vec2(seg * 3.0 + col, row + 11.0))) * step(0.25, wfHash(vec2(seg, 3.0)));
  float inCell = smoothstep(0.0, 0.08, fract(fx * 4.0)) * smoothstep(1.0, 0.92, fract(fx * 4.0))
               * smoothstep(0.0, 0.1, fract(rowf * 3.0)) * smoothstep(1.0, 0.9, fract(rowf * 3.0));
  float glyph = on * inCell * step(0.0, rowf) * step(rowf, 1.0);
  float frame = lineAA(r - 6.94, 0.02) + lineAA(r - 7.42, 0.02);
  // the audio waveform drawn around the forge
  float a = u * 6.28318;
  float wave = (sin(a * 6.0 + uTime * 0.7) * 0.5 + sin(a * 11.0 - uTime * 1.1) * 0.3 + sin(a * 23.0 + uTime * 1.9) * 0.2)
             * (0.05 + uBass * 0.22 + uMid * 0.1) + sin(a * 37.0 - uTime * 3.0) * uTreble * 0.04;
  float wl = lineAA(r - 6.76 - wave, 0.035);
  float glow = exp(-abs(r - 6.76 - wave) * 18.0) * 0.25;
  float side = vP.x / max(r, 0.001);
  vec3 c = uCyan * ((tick * 0.55 + maj * 0.8 + glyph * 0.6 + frame * 0.35) * uGain)
         + mix(uWarm, vec3(1.0, 0.85, 0.6), 0.4) * (wl + glow) * uWaveGain
         + uColL * uGlint.x * smoothstep(0.0, -0.8, side) * (frame + glyph + tick) * 0.8
         + uColR * uGlint.y * smoothstep(0.0, 0.8, side) * (frame + glyph + tick) * 0.8;
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT_GLSL}
}`;

const GLOW_VS = /* glsl */ `
${SWAY_GLSL}
attribute vec3 iPos; attribute vec3 iCol; attribute vec4 iP; attribute vec4 iSway;
uniform float uTime; uniform vec4 uGain;
varying vec2 vUv; varying vec3 vC;
void main() {
  vec3 c = iPos + swayOff(iPos.y, iSway, uTime);
  vec4 mv = modelViewMatrix * vec4(c, 1.0);
  float fl = 1.0 + iP.w * (0.6 * sin(uTime * 2.1 + iP.z) + 0.4 * sin(uTime * 3.3 + iP.z * 2.1));
  float g = iP.y < 0.5 ? uGain.x : iP.y < 1.5 ? uGain.y : iP.y < 2.5 ? uGain.z : uGain.w;
  mv.xy += position.xy * iP.x;
  vUv = uv; vC = iCol * g * fl;
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_FS = /* glsl */ `
uniform sampler2D uTex; varying vec2 vUv; varying vec3 vC;
void main() { float a = texture2D(uTex, vUv).a; gl_FragColor = vec4(vC * a, 1.0); ${OUTPUT_GLSL} }`;

const FLAME_VS = /* glsl */ `
attribute vec3 iPos; attribute vec4 iP;
varying vec2 vUv; varying float vPh; varying float vI;
void main() {
  vec3 base = (modelMatrix * vec4(iPos, 1.0)).xyz;
  vec3 toC = cameraPosition - base; toC.y = 0.0;
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toC + vec3(1e-4, 0.0, 0.0)));
  vec3 wp = base + right * position.x * iP.x + vec3(0.0, (position.y + 0.5) * iP.y, 0.0);
  vUv = position.xy + 0.5; vPh = iP.z; vI = iP.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const FLAME_FS = /* glsl */ `
${NOISE_GLSL}
uniform float uTime, uGain;
varying vec2 vUv; varying float vPh; varying float vI;
void main() {
  float y = vUv.y, x = vUv.x - 0.5;
  float n = wfNoise(vec2(vUv.x * 3.0 + vPh, y * 3.0 - uTime * 1.5));
  float n2 = wfNoise(vec2(vUv.x * 7.0 + vPh * 2.0, y * 6.0 - uTime * 2.4));
  x += (n - 0.5) * 0.26 * y + (n2 - 0.5) * 0.07;
  float w = 0.34 * pow(1.0 - y, 0.75) * smoothstep(0.0, 0.1, y) + 0.001;
  float d = abs(x) / w;
  float body = smoothstep(1.0, 0.25, d) * smoothstep(1.0, 0.45, y + (n2 - 0.5) * 0.35);
  float core = smoothstep(0.55, 0.0, d) * smoothstep(0.55, 0.05, y);
  vec3 col = mix(vec3(0.5, 0.06, 0.01), vec3(1.0, 0.42, 0.07), body) * body + vec3(1.0, 0.78, 0.42) * core * 0.7;
  gl_FragColor = vec4(col * vI * uGain, 1.0);
  ${OUTPUT_GLSL}
}`;

const EMBER_VS = /* glsl */ `
uniform float uT, uPx;
attribute vec4 aR; attribute vec4 aE;
varying vec3 vC; varying float vA;
void main() {
  float ph = fract(uT * aE.z / aE.y + aR.x);
  float ang = aR.y * 6.28318; float rad = sqrt(aR.z) * aE.x * (1.0 + ph * 0.7);
  vec3 p = position + vec3(cos(ang) * rad, ph * aE.y, sin(ang) * rad);
  p.x += sin(uT * 0.9 + aR.w * 20.0) * 0.4 * ph; p.z += cos(uT * 0.7 + aR.w * 13.0) * 0.4 * ph;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float sz = aE.w * uPx * projectionMatrix[1][1] / -mv.z;
  gl_PointSize = max(sz, 1.5);
  vA = smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.45, 1.0, ph)) * (0.65 + 0.35 * sin(uT * 2.0 + aR.w * 50.0)) * min(1.0, sz / 1.5);
  vC = mix(vec3(1.0, 0.6, 0.2), vec3(0.75, 0.13, 0.02), ph);
}`;
const EMBER_FS = /* glsl */ `
uniform float uGain; varying vec3 vC; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d); gl_FragColor = vec4(vC * a * vA * uGain, 1.0); ${OUTPUT_GLSL} }`;

const STAR_VS = /* glsl */ `
uniform float uTime, uPx;
attribute vec3 aC; attribute vec2 aS;
varying vec3 vC;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aS.x * uPx / 540.0;
  float tw = 0.72 + 0.28 * sin(uTime * (0.6 + aS.y * 1.8) + aS.y * 40.0);
  vec3 d = normalize(position);
  float calm = mix(1.0, 0.45, smoothstep(0.93, 0.99, -d.z) * smoothstep(0.35, 0.0, abs(d.y)));
  vC = aC * tw * calm;
}`;
const STAR_FS = /* glsl */ `
uniform float uGain; varying vec3 vC;
void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a *= a; gl_FragColor = vec4(vC * a * uGain, 1.0); ${OUTPUT_GLSL} }`;

const SKY_BAKE_VS = /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_BAKE_FS = /* glsl */ `
${NOISE_GLSL}
varying vec3 vDir;
uniform vec3 uBandN;
float stars(vec3 d, float scale, float thresh, float size) {
  vec3 p = d * scale; vec3 c = floor(p); vec3 f = p - c;
  float h = wfHash3(c + 0.5);
  if (h < thresh) return 0.0;
  vec3 o = vec3(wfHash3(c + 1.3), wfHash3(c + 7.1), wfHash3(c + 3.7)) * 0.6 + 0.2;
  return smoothstep(size, 0.0, length(f - o)) * (0.3 + 0.7 * (h - thresh) / (1.0 - thresh));
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 zen = vec3(0.003, 0.004, 0.012), hor = vec3(0.008, 0.013, 0.032), nad = vec3(0.0015, 0.002, 0.006);
  vec3 col = h > 0.0 ? mix(hor, zen, smoothstep(0.0, 0.65, h)) : mix(hor, nad, smoothstep(0.0, -0.45, h));
  col += vec3(0.006, 0.018, 0.032) * exp(-abs(h + 0.02) * 18.0);           // cold horizon haze
  // galactic band
  float bd = dot(d, uBandN);
  float band = exp(-bd * bd * 14.0);
  float dust = wfFbm3(d * 3.5 + 2.0);
  float lanes = wfFbm3(d * 9.0 + 5.0);
  float core = exp(-pow(length(d - normalize(vec3(-0.75, 0.45, 0.45))), 2.0) * 2.2);
  vec3 bandCol = mix(vec3(0.016, 0.030, 0.065), vec3(0.050, 0.036, 0.050), core);
  float bandI = band * (0.35 + 0.95 * dust) * (1.0 - 0.75 * smoothstep(0.48, 0.68, lanes) * band);
  col += bandCol * bandI * (1.0 + 1.6 * core);
  // a cold nebula high on the right-behind, a faint warm one low on the left-behind
  float neb1 = wfFbm3(d * 2.2 + 11.0);
  col += vec3(0.010, 0.045, 0.070) * smoothstep(0.45, 0.85, neb1) * exp(-pow(length(d - normalize(vec3(0.7, 0.5, 0.5))), 2.0) * 3.0) * 1.6;
  float neb2 = wfFbm3(d * 2.8 + 23.0);
  col += vec3(0.080, 0.030, 0.012) * smoothstep(0.42, 0.8, neb2) * exp(-pow(length(d - normalize(vec3(-0.6, -0.05, 0.8))), 2.0) * 3.0);
  // keep the backdrop straight ahead calm (behind the menus)
  float front = smoothstep(0.75, 0.97, -d.z) * smoothstep(0.45, 0.0, abs(h - 0.08));
  col *= 1.0 - 0.35 * front;
  // star dust: two layers, denser in the band
  float sd = stars(d, 170.0, 0.90 - 0.08 * band, 0.30) * 0.3 + stars(d, 70.0, 0.95, 0.22) * 0.6;
  col += vec3(0.75, 0.82, 1.0) * sd * (1.0 - 0.5 * front);
  gl_FragColor = vec4(sqrt(max(col, 0.0)), 1.0);   // stored with a square-root curve (8-bit precision in the darks)
}`;
const SKY_VS = /* glsl */ `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p; }`;
const SKY_FS = /* glsl */ `uniform samplerCube uSky; uniform float uGain; varying vec3 vDir;
void main() { vec3 c = textureCube(uSky, normalize(vDir)).rgb; c *= c; gl_FragColor = vec4(c * uGain, 1.0); ${OUTPUT_GLSL} }`;

// ---------------------------------------------------------------------------------------------------------------
/**
 * Build THE FORGE.
 * @param {{renderer: THREE.WebGLRenderer, quality: 'high'|'low', palette: {left:number, right:number, accent:number}}} ctx
 * @returns {import('../core/types.js').Environment}
 */
export function create({ renderer, quality = 'high', palette }) {
  const low = quality === 'low';
  const group = new THREE.Group();
  group.name = 'env-forge';
  const R = rng(1337);

  const WARM = lin(0xff8a2a), CYAN = lin(palette ? palette.right : 0x33ccff);
  const shared = {
    uTime: { value: 0 },
    uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4()) },
    uLC: { value: Array.from({ length: NL }, () => new THREE.Color()) },
    uAmb: { value: lin(0x1a2440) },
    uWarm: { value: WARM.clone() },
    uCyan: { value: CYAN.clone() },
    uHaze: { value: lin(0x070b18) },
    uDim: { value: 1 },
    uHazeK: { value: 0.004 },
  };

  // ---- lights (positions fixed, intensities animated) -----------------------------------------------------------
  const braziers = [66, -66, 122, -122].map((yaw) => { const [x, z] = polar(yaw, 5.4); return new THREE.Vector3(x, 0, z); });
  const [cx, cz] = polar(180, 5.6);
  const crucible = new THREE.Vector3(cx, 0, cz);
  const lightBase = [
    { p: FORGE, r: 9, c: lin(0xff6a1c), k: 1.0 },
    ...braziers.map((b) => ({ p: new THREE.Vector3(b.x, 1.5, b.z), r: 2.3, c: lin(0xff8030), k: 2.6 })),
    { p: new THREE.Vector3(crucible.x, 1.6, crucible.z), r: 2.6, c: lin(0xff7020), k: 2.8 },
  ];
  lightBase.forEach((l, i) => { shared.uLP.value[i].set(l.p.x, l.p.y, l.p.z, l.r); shared.uLC.value[i].copy(l.c).multiplyScalar(l.k); });

  // ---- sky: baked once into a cube map ---------------------------------------------------------------------------
  const skySize = low ? 256 : 512;
  const rt = new THREE.WebGLCubeRenderTarget(skySize, { generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  {
    const bakeScene = new THREE.Scene();
    const bakeGeo = new THREE.SphereGeometry(50, 32, 16);
    const bakeMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BAKE_VS, fragmentShader: SKY_BAKE_FS, side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: { uBandN: { value: new THREE.Vector3(0.35, 0.42, 1).normalize() } },
    });
    bakeScene.add(new THREE.Mesh(bakeGeo, bakeMat));
    const cam = new THREE.CubeCamera(1, 100, rt);
    const prevTarget = renderer.getRenderTarget();
    cam.update(renderer, bakeScene);
    renderer.setRenderTarget(prevTarget);
    bakeGeo.dispose(); bakeMat.dispose();
  }
  const skyGroup = new THREE.Group();
  group.add(skyGroup);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false,
    uniforms: { uSky: { value: rt.texture }, uGain: { value: 1 } },
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat);
  sky.renderOrder = -100; sky.frustumCulled = false;
  skyGroup.add(sky);

  // crisp twinkling stars
  let starMat;
  {
    const n = low ? 900 : 1800;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n * 2);
    const bandN = new THREE.Vector3(0.35, 0.42, 1).normalize(), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      for (;;) {
        v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); const l = v.length(); if (l > 1 || l < 0.1) continue;
        v.divideScalar(l);
        const inBand = Math.exp(-((v.dot(bandN)) ** 2) * 14);
        if (R() < 0.45 + 0.55 * inBand) break;
      }
      v.multiplyScalar(1200); pos.set([v.x, v.y, v.z], i * 3);
      const m = R(), b = 0.25 + 0.75 * R() ** 3;
      const c = m < 0.12 ? [1.0, 0.8, 0.6] : m < 0.5 ? [0.75, 0.85, 1.0] : [0.9, 0.93, 1.0];
      col.set(c.map((x) => x * b), i * 3);
      sz.set([1.2 + 2.3 * R() ** 4 + b * 0.8, R()], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aC', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(sz, 2));
    const m = new THREE.ShaderMaterial({ vertexShader: STAR_VS, fragmentShader: STAR_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: shared.uTime, uPx: { value: 270 }, uGain: { value: 1 } } });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = -99;
    skyGroup.add(pts);
    starMat = m;
  }

  // ---- solid structure: one merged mesh --------------------------------------------------------------------------
  const S = new Merger();
  const IRON = lin(0x3c414c), DARK = lin(0x24272f), ROCK = lin(0x2e2b2a), BRASS = lin(0x5a4430);

  // floor rim, lip and underside
  S.add(new THREE.CylinderGeometry(FLOOR_R + 0.05, FLOOR_R + 0.05, 0.45, 96, 1, true), M(0, -0.22, 0), DARK);
  S.add(new THREE.TorusGeometry(FLOOR_R + 0.02, 0.035, 4, 128), M(0, 0.0, 0, Math.PI / 2), DARK, 1.1);
  S.add(new THREE.TorusGeometry(FLOOR_R + 0.08, 0.06, 4, 128), M(0, -0.42, 0, Math.PI / 2), DARK, 0.25);
  {
    const g = new THREE.CylinderGeometry(FLOOR_R + 0.05, 0.6, 11, 28, 5, true);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      if (y > 5.4) continue;
      const a = Math.atan2(z, x), f = 1 + 0.12 * Math.sin(a * 7 + y) + 0.06 * Math.sin(a * 17 - y * 2);
      p.setXYZ(k, x * f, y + 0.4 * Math.sin(a * 5), z * f);
    }
    S.add(g, M(0, -5.95, 0), ROCK, 0, 1, true);
  }

  // the wave forge: ring, clamps, struts, its island and a broken bridge towards it
  const FM = new THREE.Matrix4().makeTranslation(FORGE.x, FORGE.y, FORGE.z);
  const F = (m) => new THREE.Matrix4().multiplyMatrices(FM, m);
  S.add(new THREE.TorusGeometry(RING_R, TUBE, 18, 120), F(M(0, 0, 0)), IRON);
  S.add(new THREE.TorusGeometry(RING_R - TUBE * 0.92, 0.05, 4, 120), F(M(0, 0, 0.32)), DARK, 0.9);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const x = Math.cos(a) * RING_R, y = Math.sin(a) * RING_R;
    S.add(new THREE.BoxGeometry(2.0, 0.62, 1.9), F(M(x, y, 0, 0, 0, a)), DARK);
    S.add(new THREE.BoxGeometry(1.3, 0.1, 0.03), F(M(x * 1.02, y * 1.02, 0.96, 0, 0, a)), DARK, 0.9);
    S.add(new THREE.BoxGeometry(0.5, 0.25, 0.3), F(M(Math.cos(a) * (RING_R + 1.15), Math.sin(a) * (RING_R + 1.15), 0, 0, 0, a)), IRON);
  }
  for (const s of [-1, 1]) {
    const a = -Math.PI / 2 + s * 0.62;
    const x = Math.cos(a) * (RING_R + 0.6), y = Math.sin(a) * (RING_R + 0.6);
    const bx = s * 2.4, by = -FORGE.y - 1.2;
    const len = Math.hypot(x - bx, y - by);
    S.add(new THREE.BoxGeometry(0.55, len, 0.8), F(M((x + bx) / 2, (y + by) / 2, 0, 0, 0, Math.atan2(y - by, x - bx) - Math.PI / 2)), DARK);
  }
  S.add(new THREE.BoxGeometry(0.8, 1.5, 1.1), F(M(0, -RING_R - 1.2, 0)), DARK, 0);
  S.add(rockGeo(3.1, 2, 0.22, 1.9), M(FORGE.x, -1.6, FORGE.z, 0, 0.4, 0, 6.5, 4.5, 5.5), ROCK, 0, 1, true);
  for (let k = 0; k < 7; k++) {
    const z = -9.6 - k * 0.78 - k * k * 0.07, y = -0.08 - k * k * 0.03;
    S.add(new THREE.BoxGeometry(1.5, 0.16, 0.62), M(Math.sin(k * 1.7) * 0.06 * k, y, z, k * 0.02 * (k % 2 ? 1 : -1), k * 0.03, k * 0.025), DARK);
    for (const s of [-1, 1]) S.add(new THREE.BoxGeometry(0.03, 0.03, 0.56), M(s * 0.73 + Math.sin(k * 1.7) * 0.06 * k, y + 0.085, z, 0, k * 0.03, k * 0.025), DARK, 0.5);
  }

  // pillars around the edge carrying a broken crown beam
  const pillars = [
    { yaw: 56, h: 11.5, tall: true }, { yaw: -56, h: 11.5, tall: true },
    { yaw: 95, h: 9.2 }, { yaw: -95, h: 9.2 }, { yaw: 132, h: 9.2 }, { yaw: -132, h: 6.1, broken: true },
    { yaw: 165, h: 9.2 }, { yaw: -165, h: 9.2 },
  ];
  const PR = 8.35;
  for (const p of pillars) {
    const [x, z] = polar(p.yaw, PR), ry = p.yaw * DEG;
    S.add(new THREE.BoxGeometry(1.5, 0.5, 1.5), M(x, 0.25, z, 0, ry), DARK);
    S.add(new THREE.BoxGeometry(1.25, 0.25, 1.25), M(x, 0.62, z, 0, ry), IRON);
    const sh = p.h - 1.2;
    S.add(new THREE.CylinderGeometry(0.42, 0.5, sh, 6), M(x, 0.75 + sh / 2, z, 0, ry), IRON, 0, 0, true);
    const [ix, iz] = polar(p.yaw, PR - 0.43);
    S.add(new THREE.BoxGeometry(0.07, sh - 1.2, 0.04), M(ix, 0.75 + sh / 2, iz, 0, ry), DARK, p.tall ? -0.55 : 0.6);
    if (p.broken) {
      S.add(new THREE.BoxGeometry(0.7, 0.9, 0.6), M(x + 0.1, p.h - 0.2, z, 0.3, ry, 0.5), IRON, 0, 0, true);
      const [fx, fz] = polar(p.yaw + 9, PR - 1.1);
      S.add(new THREE.CylinderGeometry(0.42, 0.42, 2.2, 6), M(fx, 0.38, fz, 0, ry + 0.8, Math.PI / 2 - 0.08), IRON, 0, 0, true);
    } else {
      S.add(new THREE.BoxGeometry(1.2, 0.45, 1.2), M(x, p.h - 0.22, z, 0, ry), DARK);
      if (p.tall) {
        S.add(new THREE.OctahedronGeometry(0.45, 0), M(x, p.h + 0.55, z, 0, ry, 0, 0.8, 1.6, 0.8), DARK, -1.2, 0, true);
      }
    }
  }
  // crown beam: arcs over the sides and the back (open to the stars in front)
  const crownY = 9.1;
  const arcs = [[95, 132], [132, 165], [165, 195], [-165, -132], [-95, -120]];
  for (const [a0, a1] of arcs) {
    const span = (a1 - a0) * DEG;
    const g = new THREE.TorusGeometry(PR, 0.2, 5, Math.max(6, Math.round(Math.abs(a1 - a0) / 3)), Math.abs(span));
    // torus arc starts at +X going counter-clockwise (seen from +Z); map yaw a0 → angle
    const start = Math.min(a0, a1);
    S.add(g, M(0, crownY, 0, -Math.PI / 2, 0, (90 + start) * DEG), DARK, 0, 0);
    const g2 = new THREE.TorusGeometry(PR, 0.03, 3, Math.max(6, Math.round(Math.abs(a1 - a0) / 3)), Math.abs(span));
    S.add(g2, M(0, crownY - 0.22, 0, -Math.PI / 2, 0, (90 + start) * DEG), DARK, 0.6);
  }

  // anvils (with a hot ingot), racks with tools, the crucible behind, braziers
  const anvil = (yaw, r, turn) => {
    const [x, z] = polar(yaw, r), ry = yaw * DEG + turn;
    S.add(new THREE.CylinderGeometry(0.34, 0.4, 0.42, 9), M(x, 0.21, z, 0, ry), lin(0x3a2c24), 0, 0, true);
    const A = (geo, lx, ly, lz, rx = 0, rz = 0, emit = 0, c = IRON) => {
      const m = M(x, 0, z, 0, ry).multiply(M(lx, ly, lz, rx, 0, rz));
      S.add(geo, m, c, emit, 0, true);
    };
    A(new THREE.BoxGeometry(0.46, 0.12, 0.3), 0, 0.48, 0);
    A(new THREE.BoxGeometry(0.24, 0.22, 0.18), 0, 0.64, 0);
    A(new THREE.BoxGeometry(0.62, 0.14, 0.26), 0, 0.82, 0);
    A(new THREE.CylinderGeometry(0.12, 0.005, 0.38, 7), -0.49, 0.84, 0, 0, Math.PI / 2);
    A(new THREE.BoxGeometry(0.34, 0.035, 0.05), 0.05, 0.91, 0.02, 0, 0.1, 1.4, lin(0x803010));
    A(new THREE.BoxGeometry(0.05, 0.03, 0.5), 0.18, 0.905, 0.28, 0, 0, 0, DARK);
  };
  anvil(84, 3.3, 0.4); anvil(-100, 3.6, -0.3);

  const rack = (yaw, r) => {
    const [x, z] = polar(yaw, r), ry = yaw * DEG;
    const A = (geo, lx, ly, lz, rz = 0, c = DARK, emit = 0) => S.add(geo, M(x, 0, z, 0, ry).multiply(M(lx, ly, lz, 0, 0, rz)), c, emit, 0, true);
    A(new THREE.BoxGeometry(0.1, 2.3, 0.1), -0.9, 1.15, 0); A(new THREE.BoxGeometry(0.1, 2.3, 0.1), 0.9, 1.15, 0);
    A(new THREE.BoxGeometry(2.0, 0.1, 0.12), 0, 2.2, 0); A(new THREE.BoxGeometry(1.9, 0.06, 0.06), 0, 0.5, 0);
    for (let i = 0; i < 6; i++) {
      const lx = -0.7 + i * 0.28;
      if (i % 3 === 1) { // tongs
        A(new THREE.BoxGeometry(0.025, 0.85, 0.025), lx - 0.03, 1.72, 0.06, 0.06, IRON);
        A(new THREE.BoxGeometry(0.025, 0.85, 0.025), lx + 0.03, 1.72, 0.06, -0.06, IRON);
      } else { // hammers
        const len = 0.55 + (i % 2) * 0.2;
        A(new THREE.BoxGeometry(0.035, len, 0.035), lx, 2.15 - len / 2 - 0.05, 0.06, 0, lin(0x3a2c24));
        A(new THREE.BoxGeometry(0.2 + (i % 2) * 0.06, 0.09, 0.09), lx, 2.15 - len - 0.06, 0.06, 0, IRON);
      }
    }
  };
  rack(-136, 5.6); rack(146, 5.7);

  {
    const ry = Math.PI;
    const C = (geo, lx, ly, lz, rx = 0, rz = 0, c = IRON, emit = 0) => S.add(geo, M(crucible.x, 0, crucible.z, 0, ry).multiply(M(lx, ly, lz, rx, 0, rz)), c, emit);
    C(new THREE.CylinderGeometry(0.75, 0.48, 0.85, 16, 1, true), 0, 1.25, 0, 0, 0, BRASS);
    C(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 16), 0, 0.84, 0, 0, 0, BRASS);
    C(new THREE.TorusGeometry(0.75, 0.05, 4, 24), 0, 1.66, 0, Math.PI / 2, 0, BRASS);
    C(new THREE.CircleGeometry(0.72, 20), 0, 1.6, 0, -Math.PI / 2, 0, lin(0x000000), 1.6);
    for (const s of [-1, 1]) {
      C(new THREE.BoxGeometry(0.12, 2.4, 0.12), s * 1.05, 1.2, 0, 0, 0, DARK);
      C(new THREE.BoxGeometry(0.3, 0.12, 0.12), s * 0.85, 1.35, 0, 0, 0, DARK);
    }
    C(new THREE.BoxGeometry(2.3, 0.12, 0.14), 0, 2.4, 0, 0, 0, DARK);
    C(new THREE.BoxGeometry(1.6, 0.2, 0.7), 0, 0.1, -1.0, 0, 0, DARK);
    C(new THREE.BoxGeometry(1.2, 0.02, 0.4), 0, 0.21, -1.0, 0, 0, DARK, 0.7);
  }
  for (const b of braziers) {
    const ry = Math.atan2(b.x, b.z);
    const A = (geo, lx, ly, lz, rx = 0, rz = 0, c = DARK, emit = 0) => S.add(geo, M(b.x, 0, b.z, 0, ry).multiply(M(lx, ly, lz, rx, 0, rz)), c, emit, 0, true);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      S.add(new THREE.BoxGeometry(0.06, 1.05, 0.06), M(b.x + Math.cos(a) * 0.22, 0.5, b.z + Math.sin(a) * 0.22, 0, -a, 0.22), DARK);
    }
    A(new THREE.CylinderGeometry(0.46, 0.2, 0.32, 10, 1, true), 0, 1.02, 0, 0, 0, IRON);
    A(new THREE.TorusGeometry(0.46, 0.035, 4, 16), 0, 1.18, 0, Math.PI / 2, 0, IRON);
    A(new THREE.CircleGeometry(0.42, 10), 0, 1.1, 0, -Math.PI / 2, 0, lin(0x000000), 1.5);
  }

  // distant floating islands (with a few forge glows of their own)
  const islands = [
    { yaw: 38, d: 95, y: -12, s: 9, seed: 5 }, { yaw: -44, d: 150, y: 10, s: 13, seed: 9 },
    { yaw: 108, d: 230, y: -30, s: 22, seed: 13 }, { yaw: -150, d: 75, y: -16, s: 6, seed: 17 },
    { yaw: 165, d: 320, y: 40, s: 30, seed: 21 }, { yaw: -98, d: 48, y: -7, s: 3.2, seed: 25 },
    { yaw: 70, d: 60, y: 6, s: 2.6, seed: 29 },
  ];
  const islandGlows = [];
  for (const is of islands) {
    const [x, z] = polar(is.yaw, is.d);
    S.add(rockGeo(is.seed, is.s > 10 ? 2 : 1, 0.25, 2.0), M(x, is.y, z, 0, is.seed, 0, is.s, is.s, is.s * 0.85), ROCK, 0, 0.5, true);
    if (is.s < 15) {
      const n = 1 + (is.seed % 3);
      for (let k = 0; k < n; k++) {
        const ox = (k - (n - 1) / 2) * is.s * 0.35, h = is.s * (0.35 + 0.25 * ((k + is.seed) % 3));
        S.add(new THREE.BoxGeometry(is.s * 0.12, h, is.s * 0.12), M(x + ox, is.y + is.s * 0.2 + h / 2, z, 0, is.seed + k), DARK, 0, 0, true);
      }
      islandGlows.push([x, is.y + is.s * 0.35, z, is.s * 1.6]);
    }
  }

  // colossal broken rings far away: scale and silhouettes against the galactic band
  for (const c of [
    { yaw: 150, d: 260, y: 70, R: 70, tube: 2.4, rx: 1.1, rz: 0.4, arc: 2.6, rot: 0.3 },
    { yaw: -72, d: 420, y: -30, R: 110, tube: 3.5, rx: 0.3, rz: -0.5, arc: 2.0, rot: 2.2 },
  ]) {
    const [x, z] = polar(c.yaw, c.d);
    const m = M(x, c.y, z, c.rx, c.yaw * DEG, c.rz).multiply(M(0, 0, 0, 0, 0, c.rot));
    S.add(new THREE.TorusGeometry(c.R, c.tube, 6, 40, c.arc), m, DARK, 0, 0, true);
    S.add(new THREE.TorusGeometry(c.R - c.tube * 0.9, c.tube * 0.12, 3, 40, c.arc * 0.92), m, DARK, -2.2);
  }

  const solidMat = new THREE.ShaderMaterial({
    vertexShader: SOLID_VS, fragmentShader: SOLID_FS,
    uniforms: {
      ...shared,
      uLava: { value: lin(0xc8400c) }, uRim: { value: lin(0x1c3452) }, uEmit: { value: 1 },
    },
  });
  const solid = new THREE.Mesh(S.build(), solidMat);
  solid.frustumCulled = false;
  group.add(solid);

  // debris slowly orbiting the furnace
  const debrisPivot = new THREE.Group();
  debrisPivot.position.copy(FORGE);
  {
    const D = new Merger(), r = rng(77);
    const n = low ? 14 : 26;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.2, rad = RING_R + 2.6 + r() * 2.8, s = 0.12 + r() ** 2 * 0.45;
      D.add(rockGeo(i + 3, 0, 0.7, 1.2), M(Math.cos(a) * rad, Math.sin(a) * rad, (r() - 0.5) * 2.5, r() * 6, r() * 6, 0, s), ROCK, 0, 0, true);
    }
    const debris = new THREE.Mesh(D.build(), solidMat);
    debris.frustumCulled = false;
    debrisPivot.add(debris);
  }
  group.add(debrisPivot);

  // ---- floor ring -------------------------------------------------------------------------------------------------
  const floorGeo = new THREE.RingGeometry(1.38, FLOOR_R + 0.02, 160, 8);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS,
    uniforms: { ...shared, uSeam: { value: 1 }, uWaves: { value: new THREE.Vector4(0, 0, 0, 0) } },
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.005;
  group.add(floor);

  // ---- furnace core plasma and the rune / waveform ring ----------------------------------------------------------
  const coreMat = new THREE.ShaderMaterial({
    vertexShader: CORE_VS, fragmentShader: CORE_FS, defines: low ? { LOW: 1 } : {},
    uniforms: { uTime: shared.uTime, uGain: { value: 0.6 }, uWave: { value: 0 }, uLevel: { value: 0 }, uCyan: shared.uCyan },
  });
  const core = new THREE.Mesh(new THREE.CircleGeometry(RING_R - TUBE * 0.6, 72), coreMat);
  core.position.copy(FORGE); core.position.z -= 0.05;
  group.add(core);

  const runeMat = new THREE.ShaderMaterial({
    vertexShader: RUNE_VS, fragmentShader: RUNE_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: shared.uTime, uGain: { value: 0.3 }, uWaveGain: { value: 0.35 }, uBass: { value: 0 }, uMid: { value: 0 }, uTreble: { value: 0 },
      uCyan: shared.uCyan, uWarm: shared.uWarm, uColL: { value: lin(palette ? palette.left : 0xffa033) }, uColR: { value: CYAN.clone() }, uGlint: { value: new THREE.Vector2() },
    },
  });
  const rune = new THREE.Mesh(new THREE.RingGeometry(6.1, 7.5, 160, 1), runeMat);
  rune.position.copy(FORGE); rune.position.z += 0.1;
  group.add(rune);

  // ---- hanging chains (instanced links that sway in the shader) --------------------------------------------------
  const chainDefs = [];
  const lanterns = [];
  {
    const yaws = low ? [78, -78, 112, -112, 150, -150] : [72, -72, 88, -88, 112, -112, 140, -142, 158, -158, 176];
    yaws.forEach((yaw, i) => {
      const r = PR - 0.05 - (i % 3) * 0.12;
      const [x, z] = polar(yaw, r);
      const top = Math.abs(yaw) > 90 || Math.abs(yaw) < 60 ? crownY - 0.2 : crownY + 1.5;
      const len = 3.2 + ((i * 7) % 5) * 0.9;
      chainDefs.push({ x, z, top, len, phase: i * 1.37, amp: 0.12 + 0.04 * (i % 3), lantern: i % 2 === 0 });
    });
  }
  const LINK = 0.105;
  let linkCount = 0;
  for (const c of chainDefs) linkCount += Math.floor(c.len / LINK);
  const linkGeo = new THREE.TorusGeometry(0.06, 0.017, 4, 8);
  linkGeo.scale(1, 1.35, 1);
  linkGeo.setAttribute('iSway', new THREE.InstancedBufferAttribute(new Float32Array(linkCount * 4), 4));
  const chainMat = new THREE.ShaderMaterial({
    vertexShader: SOLID_VS, fragmentShader: SOLID_FS, defines: { CHAIN: 1 },
    uniforms: { ...shared, uChainCol: { value: lin(0x50535e) }, uLava: { value: lin(0x000000) }, uRim: { value: lin(0x3a5a80) }, uEmit: { value: 0 } },
  });
  const chains = new THREE.InstancedMesh(linkGeo, chainMat, linkCount);
  chains.frustumCulled = false;
  {
    let k = 0; const sw = linkGeo.attributes.iSway;
    for (const c of chainDefs) {
      const n = Math.floor(c.len / LINK);
      for (let j = 0; j < n; j++) {
        chains.setMatrixAt(k, M(c.x, c.top - j * LINK, c.z, 0, (j % 2) * Math.PI / 2 + c.phase, 0));
        sw.setXYZW(k, c.top, c.len, c.phase, c.amp);
        k++;
      }
      if (c.lantern) lanterns.push(c);
    }
    chains.instanceMatrix.needsUpdate = true;
  }
  group.add(chains);
  // lantern cages: a small instanced set sharing the chain shader
  const cageGeo = new THREE.OctahedronGeometry(0.2, 0); cageGeo.scale(1, 1.5, 1);
  cageGeo.setAttribute('iSway', new THREE.InstancedBufferAttribute(new Float32Array(lanterns.length * 4), 4));
  const cages = new THREE.InstancedMesh(cageGeo, chainMat, lanterns.length);
  cages.frustumCulled = false;
  lanterns.forEach((c, i) => {
    cages.setMatrixAt(i, M(c.x, c.top - c.len - 0.2, c.z));
    cageGeo.attributes.iSway.setXYZW(i, c.top, c.len, c.phase, c.amp);
  });
  group.add(cages);

  // ---- glows: one instanced billboard set ------------------------------------------------------------------------
  // group: 0 static, 1 forge (audio), 2 fire (braziers, crucible, flicker), 3 cool accents
  const glowList = [];
  const G = (p, size, color, k, grp, flick = 0, sway = [0, 1, 0, 0]) => glowList.push({ p, size, c: lin(color).multiplyScalar(k), grp, flick, sway });
  if (!low) G([FORGE.x, FORGE.y, FORGE.z - 0.3], 24, 0xff5a18, 0.045, 1);
  G([FORGE.x, FORGE.y, FORGE.z + 0.2], 3.0, 0xffa050, 0.08, 1);
  for (const b of braziers) { G([b.x, 1.4, b.z], 2.4, 0xff7a28, 0.22, 2, 0.12); G([b.x, 1.18, b.z], 0.8, 0xffb060, 0.45, 2, 0.15); }
  G([crucible.x, 1.75, crucible.z], 2.8, 0xff7a25, 0.3, 2, 0.08);
  for (const c of lanterns) G([c.x, c.top - c.len - 0.2, c.z], 1.3, 0xffa045, 0.55, 2, 0.06, [c.top, c.len, c.phase, c.amp]);
  for (const p of pillars) if (p.tall) { const [x, z] = polar(p.yaw, PR); G([x, p.h + 0.55, z], 2.2, palette ? palette.right : 0x33ccff, 0.35, 3, 0.0); }
  for (const yaw of [84, -100]) { const [x, z] = polar(yaw, yaw > 0 ? 3.3 : 3.6); G([x, 0.95, z], 0.6, 0xff6a20, 0.5, 2, 0.05); }
  for (const [x, y, z, s] of islandGlows) G([x, y, z], s, 0xff8a40, 0.3, 0);
  const glowGeo = new THREE.InstancedBufferGeometry();
  {
    const pl = new THREE.PlaneGeometry(1, 1);
    glowGeo.index = pl.index; glowGeo.setAttribute('position', pl.attributes.position); glowGeo.setAttribute('uv', pl.attributes.uv);
    const n = glowList.length;
    const iPos = new Float32Array(n * 3), iCol = new Float32Array(n * 3), iP = new Float32Array(n * 4), iSw = new Float32Array(n * 4);
    glowList.forEach((g, i) => { iPos.set(g.p, i * 3); iCol.set([g.c.r, g.c.g, g.c.b], i * 3); iP.set([g.size, g.grp, i * 2.3, g.flick], i * 4); iSw.set(g.sway, i * 4); });
    glowGeo.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 3));
    glowGeo.setAttribute('iCol', new THREE.InstancedBufferAttribute(iCol, 3));
    glowGeo.setAttribute('iP', new THREE.InstancedBufferAttribute(iP, 4));
    glowGeo.setAttribute('iSway', new THREE.InstancedBufferAttribute(iSw, 4));
    glowGeo.instanceCount = n;
  }
  const glowMat = new THREE.ShaderMaterial({
    vertexShader: GLOW_VS, fragmentShader: GLOW_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: shared.uTime, uTex: { value: glowTexture() }, uGain: { value: new THREE.Vector4(1, 1, 1, 1) } },
  });
  const glows = new THREE.Mesh(glowGeo, glowMat);
  glows.frustumCulled = false; glows.renderOrder = 2;
  group.add(glows);

  // ---- flames ----------------------------------------------------------------------------------------------------
  const flameList = [];
  braziers.forEach((b, i) => { flameList.push([b.x, 1.08, b.z, 0.85, 1.25, i * 3.1, 1.0]); flameList.push([b.x + 0.08, 1.08, b.z - 0.05, 0.55, 0.8, i * 5.7 + 1, 0.8]); });
  flameList.push([crucible.x, 1.6, crucible.z, 1.1, 0.7, 9.3, 0.6]);
  const flameGeo = new THREE.InstancedBufferGeometry();
  {
    const pl = new THREE.PlaneGeometry(1, 1);
    flameGeo.index = pl.index; flameGeo.setAttribute('position', pl.attributes.position);
    const n = flameList.length;
    const iPos = new Float32Array(n * 3), iP = new Float32Array(n * 4);
    flameList.forEach((f, i) => { iPos.set(f.slice(0, 3), i * 3); iP.set(f.slice(3), i * 4); });
    flameGeo.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 3));
    flameGeo.setAttribute('iP', new THREE.InstancedBufferAttribute(iP, 4));
    flameGeo.instanceCount = n;
  }
  const flameMat = new THREE.ShaderMaterial({
    vertexShader: FLAME_VS, fragmentShader: FLAME_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: shared.uTime, uGain: { value: 1 } },
  });
  const flames = new THREE.Mesh(flameGeo, flameMat);
  flames.frustumCulled = false; flames.renderOrder = 3;
  group.add(flames);

  // ---- embers ----------------------------------------------------------------------------------------------------
  const emitters = [];
  const E = (x, y, z, rad, h, speed, size, n) => emitters.push({ x, y, z, rad, h, speed, size, n: low ? Math.ceil(n / 2) : n });
  for (const b of braziers) E(b.x, 1.15, b.z, 0.25, 5.5, 0.7, 0.035, 60);
  E(crucible.x, 1.6, crucible.z, 0.45, 6, 0.6, 0.038, 60);
  E(FORGE.x, FORGE.y - RING_R - 0.5, FORGE.z, 4.5, 16, 0.9, 0.1, 240);
  for (const yaw of [100, 140, 180, -140, -100]) { const [x, z] = polar(yaw, 7.5); E(x, -1.5, z, 2.5, 12, 0.45, 0.04, 30); }
  const emberN = emitters.reduce((s, e) => s + e.n, 0);
  const ePos = new Float32Array(emberN * 3), eR = new Float32Array(emberN * 4), eE = new Float32Array(emberN * 4);
  {
    let i = 0;
    for (const e of emitters) for (let k = 0; k < e.n; k++, i++) {
      ePos.set([e.x, e.y, e.z], i * 3); eR.set([R(), R(), R(), R()], i * 4);
      eE.set([e.rad, e.h * (0.6 + 0.4 * R()), e.speed * (0.7 + 0.6 * R()), e.size * (0.6 + 0.8 * R())], i * 4);
    }
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  emberGeo.setAttribute('aR', new THREE.BufferAttribute(eR, 4));
  emberGeo.setAttribute('aE', new THREE.BufferAttribute(eE, 4));
  const emberMat = new THREE.ShaderMaterial({
    vertexShader: EMBER_VS, fragmentShader: EMBER_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uPx: { value: 270 }, uGain: { value: 1 } },
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.frustumCulled = false; embers.renderOrder = 4;
  group.add(embers);

  // ---- state and animation ---------------------------------------------------------------------------------------
  const st = {
    t: 0, bass: 0, mid: 0, treble: 0, level: 0, live: 0, mood: 0.3, moodT: 0.3,
    bloom: 0, celebrate: 0, dim: 1, dimT: 1, emberT: 0, wave: 0, glintL: 0, glintR: 0,
    waves: [{ r: 0, a: 0 }, { r: 0, a: 0 }], wi: 0,
  };
  const _v2 = new THREE.Vector2();
  const ease = (cur, tgt, rate, dt) => cur + (tgt - cur) * Math.min(1, dt * rate);

  function update(dt, f) {
    dt = Math.min(dt, 0.05);
    st.t += dt;
    shared.uTime.value = st.t;
    st.bass = ease(st.bass, f.bass || 0, 5, dt); st.mid = ease(st.mid, f.mid || 0, 5, dt);
    st.treble = ease(st.treble, f.treble || 0, 6, dt); st.level = ease(st.level, f.level || 0, 3, dt);
    // live: how much music is actually heard (preview or song); idle → 0
    st.live = ease(st.live, Math.min(1, Math.max(0, (f.level || 0) - 0.03) * 3.5), 2, dt);
    if (f.playing) st.moodT = Math.max(st.moodT, 0.25 + 0.6 * (f.energy || 0));
    st.mood = ease(st.mood, st.moodT, 0.5, dt);
    st.bloom = Math.max(0, st.bloom - dt / 4);
    st.celebrate = Math.max(0, st.celebrate - dt / 6);
    st.dim = ease(st.dim, st.dimT, 0.8, dt);
    st.glintL = Math.max(0, st.glintL - dt * 2.5); st.glintR = Math.max(0, st.glintR - dt * 2.5);
    const pulse = (f.beatPulse || 0) * st.live;
    const breath = 0.5 + 0.5 * Math.sin(st.t * 0.45);
    const heat = 1 + 0.35 * st.bloom + 0.3 * st.celebrate;

    // furnace
    coreMat.uniforms.uGain.value = (0.42 + 0.06 * breath + 0.3 * st.bass * st.live + 0.1 * pulse + 0.06 * st.mood * st.live) * heat * st.dim;
    st.wave += dt * (0.3 + 2.0 * st.bass * st.live);
    coreMat.uniforms.uWave.value = st.wave;
    coreMat.uniforms.uLevel.value = st.level * st.live;
    runeMat.uniforms.uBass.value = st.bass * st.live; runeMat.uniforms.uMid.value = st.mid * st.live; runeMat.uniforms.uTreble.value = st.treble * st.live;
    runeMat.uniforms.uGain.value = (0.26 + 0.05 * breath + 0.12 * st.live + 0.2 * st.bloom) * st.dim;
    runeMat.uniforms.uWaveGain.value = (0.18 + 0.4 * st.live + 0.3 * st.bloom) * st.dim;
    runeMat.uniforms.uGlint.value.set(st.glintL, st.glintR);

    // lights: forge breathes with the bass, fires flicker smoothly
    const forgeK = (0.85 + 0.15 * breath + 0.7 * st.bass * st.live + 0.25 * pulse) * heat;
    shared.uLC.value[0].copy(lightBase[0].c).multiplyScalar(forgeK);
    for (let i = 1; i < NL; i++) {
      const fl = 1 + 0.08 * Math.sin(st.t * 2.3 + i * 1.7) + 0.05 * Math.sin(st.t * 3.7 + i * 4.1);
      shared.uLC.value[i].copy(lightBase[i].c).multiplyScalar(lightBase[i].k * fl * (1 + 0.15 * st.celebrate));
    }
    shared.uDim.value = st.dim;
    solidMat.uniforms.uEmit.value = (0.85 + 0.15 * breath + 0.35 * pulse + 0.4 * st.bloom) * st.dim;
    floorMat.uniforms.uSeam.value = 0.7 + 0.5 * st.live + 0.6 * st.bloom;
    for (const w of st.waves) { w.r += dt * 3.2; w.a = Math.max(0, w.a - dt * 0.45); }
    floorMat.uniforms.uWaves.value.set(st.waves[0].r, st.waves[0].a, st.waves[1].r, st.waves[1].a);

    glowMat.uniforms.uGain.value.set(st.dim, (0.75 + 0.15 * breath + 0.5 * st.bass * st.live + 0.15 * pulse) * heat * st.dim, (1 + 0.2 * st.celebrate) * st.dim, (0.8 + 0.2 * breath + 0.3 * st.bloom) * st.dim);
    flameMat.uniforms.uGain.value = (1 + 0.15 * st.celebrate) * st.dim;
    st.emberT += dt * (1 + 0.8 * st.bloom + 1.0 * st.celebrate + 0.25 * st.live * st.bass);
    emberMat.uniforms.uT.value = st.emberT;
    emberMat.uniforms.uGain.value = (0.9 + 0.5 * st.celebrate + 0.3 * st.bloom) * st.dim;
    renderer.getDrawingBufferSize(_v2);
    emberMat.uniforms.uPx.value = _v2.y * 0.5; starMat.uniforms.uPx.value = _v2.y * 0.5;
    starMat.uniforms.uGain.value = 0.85 + 0.15 * st.dim;
    skyMat.uniforms.uGain.value = 0.85 + 0.15 * st.dim;
    skyGroup.rotation.y = st.t * 0.0006;
    debrisPivot.rotation.z = st.t * 0.012;
  }

  function spawnWave(a) {
    const w = st.waves[st.wi]; st.wi = (st.wi + 1) % 2;
    w.r = 1.4; w.a = Math.min(1, a);
  }

  function onEvent(ev) {
    if (!ev) return;
    switch (ev.type) {
      case 'beat': if (ev.downbeat && st.live > 0.15) spawnWave(0.35 * st.live + 0.25 * st.bloom); break;
      case 'section': st.moodT = 0.25 + 0.6 * (ev.energy ?? 0.5); break;
      case 'build': st.moodT = Math.max(st.moodT, 0.6); break;
      case 'drop': st.bloom = 1; spawnWave(0.8); break;
      case 'accent': st.bloom = Math.max(st.bloom, 0.25 * (ev.strength ?? 1)); break;
      case 'hit': if (ev.hand === 0) st.glintL = 1; else st.glintR = 1; break;
      case 'combo': st.celebrate = Math.max(st.celebrate, 0.25); break;
      case 'fail': st.dimT = 0.4; st.bloom = 0; break;
      case 'clear': st.celebrate = 1; st.dimT = 1; spawnWave(0.7); break;
      case 'start': st.dimT = 1; st.celebrate = 0; st.bloom = 0; st.moodT = 0.3; break;
      default: break;
    }
  }

  function setPalette(p) {
    if (!p) return;
    shared.uCyan.value.setHex(p.right);
    runeMat.uniforms.uColL.value.setHex(p.left);
    runeMat.uniforms.uColR.value.setHex(p.right);
  }

  function dispose() {
    disposeObject(group);
    rt.dispose();
  }

  return { group, update, onEvent, setPalette, dispose };
}
