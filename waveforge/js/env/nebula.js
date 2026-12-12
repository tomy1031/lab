// js/env/nebula.js — stage world 「星雲航路 NEBULA DRIFT」: deep space inside a great nebula.
// A many-octave nebula + star field is baked ONCE into a cube map (dark dust cloud straight ahead, luminous
// masses to the sides / above / below); a huge ringed planet hangs to the right, a pulsar sweeps its beams on
// the left; streams of asteroids and ice shards drift past both sides of the corridor; thin star-lane streaks
// run along the corridor's outer edges; on a drop the stars near the edges stretch into streaks.
// Everything is unlit (ShaderMaterials with faked lighting); the per-frame cost is a handful of draw calls.
import * as THREE from 'three';
import { glowTexture, NOISE_GLSL, OUTPUT_GLSL, disposeObject } from '../gfx/common.js';

// ---------------------------------------------------------------------------------------------------------------
// Layout constants (world space, player at the origin facing −Z)
// ---------------------------------------------------------------------------------------------------------------
/** Unit direction from yaw (deg, + = left) and pitch (deg, + = up). */
function dirYP(yaw, pitch) {
  const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180;
  return new THREE.Vector3(-Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b));
}
const SUN = new THREE.Vector3(-0.25, 0.42, -0.87).normalize();      // unseen key light (front-left-up)
const PLANET_DIR = dirYP(-60, 7);                                     // right, slightly above the horizon
const PLANET_DIST = 1900, PLANET_R = 520;
const RING_AXIS = new THREE.Vector3(-0.6, 1, 0.3).normalize();        // planet spin axis = ring normal
const PULSAR_DIR = dirYP(56, 15);                                     // left, above
const PULSAR_DIST = 1400;
const SKY_HALF = 1900;                                                // sky box half size (camera far is 4000)

const v3 = (v) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;

// ---------------------------------------------------------------------------------------------------------------
// The baked nebula (rendered once into a cube map)
// ---------------------------------------------------------------------------------------------------------------
const BAKE_VERT = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const BAKE_FRAG = /* glsl */ `
varying vec3 vDir;
uniform float uPix;
${NOISE_GLSL}
float fbm5(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * wfNoise3(p); p = p * 2.03 + vec3(13.7, 7.1, 3.3); a *= 0.5; } return s; }
float fbm8(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 8; i++) { s += a * wfNoise3(p); p = p * 2.01 + vec3(5.3, 11.9, 1.7); a *= 0.52; } return s; }
float ridge6(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { float n = 1.0 - abs(2.0 * wfNoise3(p) - 1.0); s += a * n * n; p = p * 2.07 + vec3(3.1, 17.3, 9.2); a *= 0.5; } return s; }
float lobe(vec3 d, vec3 c, float k) { return exp((dot(d, normalize(c)) - 1.0) * k); }

// one layer of stars: the 8 cells around the sample, a star in some of them (no clipping at cell borders)
vec3 starLayer(vec3 d, float scale, float prob, float rad, float bright, float halo, float seed) {
  vec3 p = d * scale;
  vec3 b = floor(p - 0.5);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 c = b + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1));
    float h = wfHash3(c + seed);
    if (h < prob) {
      vec3 o = vec3(wfHash3(c + seed + 11.1), wfHash3(c + seed + 23.7), wfHash3(c + seed + 37.3));
      vec3 sd = normalize(c + o);
      float r = length(d - sd) / rad;
      float t = wfHash3(c + seed + 51.9);
      vec3 tint = t < 0.28 ? vec3(0.62, 0.74, 1.0) : t < 0.62 ? vec3(0.95, 0.95, 1.0) : t < 0.86 ? vec3(1.0, 0.88, 0.68) : vec3(1.0, 0.62, 0.42);
      float m = bright * (0.25 + 0.75 * pow(wfHash3(c + seed + 71.3), 2.5));
      acc += tint * m * (exp(-r * r) + halo * exp(-r * 0.9));
    }
  }
  return acc;
}

void main() {
  vec3 d = normalize(vDir);
  vec3 p = d * 2.1;
  // domain warp
  vec3 w = vec3(fbm5(p + vec3(1.3, 4.1, 7.7)), fbm5(p + vec3(8.2, 1.9, 3.4)), fbm5(p + vec3(5.5, 9.3, 2.2)));
  vec3 q = p + 2.4 * (w - 0.5);
  float f = fbm8(q * 1.35);
  float fine = fbm5(q * 4.6 + w * 2.5);

  // large-scale structure: a tilted band around the player (never through −Z) and a few lobes
  vec3 bandN = normalize(vec3(0.12, 0.3, 0.95));
  float band = exp(-pow(dot(d, bandN), 2.0) / 0.10);
  float mA = lobe(d, vec3(-0.85, 0.30, -0.35), 3.2);   // magenta, left (around the pulsar)
  float mB = lobe(d, vec3(0.85, -0.20, -0.25), 3.0);   // warm, right (behind / below the planet)
  float mC = lobe(d, vec3(0.15, 0.55, 0.85), 2.6);     // warm + magenta, behind and above
  float mD = lobe(d, vec3(-0.35, -0.80, 0.30), 3.5);   // cool reflection nebula, below
  float mE = lobe(d, vec3(0.30, 0.95, -0.10), 4.0);    // overhead veil
  float mask = clamp(0.4 * band + mA + 0.9 * mB + 0.8 * mC + 0.45 * mD + 0.6 * mE, 0.0, 1.4);

  float dens = smoothstep(0.38, 0.88, f + 0.22 * (mask - 0.6));
  dens = dens * dens * mask;
  float fil = smoothstep(0.42, 0.82, fine);
  fil *= fil;
  float em = dens * (0.35 + 1.4 * fil);

  float warm = clamp(1.1 * mB + 0.8 * mC + 0.7 * smoothstep(0.55, 0.9, f) - 0.6 * mA, 0.0, 1.0);
  vec3 magenta = vec3(0.78, 0.10, 0.52), orange = vec3(1.0, 0.42, 0.08), hot = vec3(1.0, 0.82, 0.62);
  vec3 violet = vec3(0.20, 0.05, 0.50), azure = vec3(0.12, 0.34, 0.95);
  // thin gas glows magenta / violet; dense warm regions turn orange, the densest knots pale gold
  vec3 thin = mix(violet * 1.4, magenta, smoothstep(0.05, 0.35, em));
  vec3 ec = mix(thin, orange, warm * smoothstep(0.15, 0.7, em));
  ec = mix(ec, hot, 0.7 * smoothstep(0.75, 1.4, em));
  vec3 col = ec * em * 0.7;
  col += violet * 0.07 * smoothstep(0.3, 0.9, f) * (0.2 + mask);                 // violet haze, wider
  col += azure * 0.6 * mD * smoothstep(0.4, 0.85, fine) * smoothstep(0.3, 0.75, f); // cool reflection wisps

  // pulsar wind nebula: a thin azure shell of filaments around the pulsar
  float pa = acos(clamp(dot(d, ${v3(PULSAR_DIR)}), -1.0, 1.0));
  float shell = exp(-pow((pa - 0.085 - 0.025 * (fine - 0.5)) / 0.018, 2.0));
  col += vec3(0.25, 0.55, 1.0) * shell * (0.15 + 0.55 * fil);
  col += vec3(0.35, 0.45, 1.0) * 0.06 * exp(-pa * 14.0);

  // dust lanes: ridged filaments and broad dark patches that eat the light
  float r = ridge6(q * 2.2 + 3.1);
  float dust = smoothstep(0.50, 0.80, r) * smoothstep(0.15, 0.55, mask);
  float dust2 = smoothstep(0.48, 0.72, fbm5(q * 2.8 + 11.0));
  col *= (1.0 - 0.88 * dust) * (1.0 - 0.55 * dust2);

  // deep background: violet / indigo black, never pure grey
  col += vec3(0.0045, 0.0022, 0.011) * (0.6 + f);

  // the dark dust cloud straight ahead (−Z): a noisy edge with a faint silver lining
  float fr = -d.z;
  float edge = fr + 0.30 * (fbm5(d * 3.2 + 2.0) - 0.5) + 0.05 * (fine - 0.5);
  float voidM = smoothstep(0.78, 0.92, edge);
  float rim = exp(-pow((edge - 0.76) / 0.035, 2.0)) * (1.0 - voidM);
  col *= mix(1.0, 0.035, voidM);
  col += rim * mix(vec3(0.5, 0.12, 0.4), vec3(0.9, 0.45, 0.2), warm) * 0.035 * fil * smoothstep(0.1, 0.6, mask);

  // stars: dense faint field (more in the band and in two clusters), mid stars, a few bright ones with halos
  float cl = exp((dot(d, normalize(vec3(-0.45, 0.62, 0.2))) - 1.0) * 60.0) + exp((dot(d, normalize(vec3(0.55, -0.55, 0.35))) - 1.0) * 80.0);
  float field = clamp(0.25 + 0.5 * band + 0.4 * mask + 2.5 * cl, 0.0, 2.0) * smoothstep(0.2, 0.7, wfNoise3(d * 9.0) + 0.3);
  float starVis = mix(1.0, 0.2, voidM) * (1.0 - 0.75 * dust);
  vec3 st = starLayer(d, 220.0, 0.022 * field, 0.75 * uPix, 0.35, 0.0, 0.0);
  st += starLayer(d, 80.0, 0.022 * (0.5 + 0.5 * field), 1.0 * uPix, 0.75, 0.0, 17.0);
  st += starLayer(d, 26.0, 0.035, 1.35 * uPix, 1.6, 0.05, 41.0);
  st += starLayer(d, 9.0, 0.08, 1.8 * uPix, 2.5, 0.08, 73.0);
  col += st * starVis;

  // alpha = a slow low-frequency "region" coordinate; the sky shader lets regions brighten with the music
  float region = fbm5(d * 1.3 + 4.0);
  gl_FragColor = vec4(sqrt(clamp(col, 0.0, 1.0)), clamp((region - 0.25) * 2.0, 0.0, 1.0));
}`;

const SKY_VERT = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const SKY_FRAG = /* glsl */ `
varying vec3 vW;
uniform samplerCube uSky;
uniform float uGain, uPulse, uWave, uFlare, uCold, uGold;
uniform vec3 uTint;
void main() {
  vec3 d = normalize(vW - cameraPosition);
  vec4 s = textureCube(uSky, d);
  vec3 c = s.rgb * s.rgb;
  float side = smoothstep(0.90, 0.72, -d.z);                       // 0 inside the dark cone ahead
  float wave = 0.5 + 0.5 * cos(6.2832 * (s.a * 1.6 - uWave));
  float boost = side * (uPulse * wave + uFlare);
  c *= uGain * (1.0 + boost);
  c += c * uTint * side * uFlare * 0.6;
  float l = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(c, vec3(0.42, 0.52, 0.72) * l * 0.7, uCold);
  c += vec3(1.0, 0.72, 0.32) * l * uGold * 0.7 * side;
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT_GLSL}
}`;

/** Render the nebula into a cube render target once. */
function bakeSky(renderer, size) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ vertexShader: BAKE_VERT, fragmentShader: BAKE_FRAG, side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uPix: { value: (Math.PI / 2) / size } } });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  scene.add(box);
  const cam = new THREE.CubeCamera(0.1, 10, rt);
  const prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
  cam.update(renderer, scene);
  renderer.setClearColor(prevClear, prevAlpha);
  box.geometry.dispose();
  mat.dispose();
  return rt;
}

// ---------------------------------------------------------------------------------------------------------------
// Planet and rings
// ---------------------------------------------------------------------------------------------------------------
const RING_GLSL = /* glsl */ `
float ringDensity(float r) {
  if (r < 1.30 || r > 2.40) return 0.0;
  float d = smoothstep(1.30, 1.42, r) * (1.0 - smoothstep(2.26, 2.40, r));
  d *= mix(0.30, 1.0, smoothstep(1.52, 1.62, r));                        // faint inner ring
  d *= 1.0 - 0.94 * exp(-pow((r - 1.95) / 0.028, 2.0));                  // the great gap
  d *= 1.0 - 0.70 * exp(-pow((r - 2.19) / 0.010, 2.0));                  // a thin gap
  d *= 0.72 + 0.28 * sin(r * 61.0 + 1.3) * sin(r * 23.0);
  d *= 0.55 + 0.65 * wfNoise(vec2(r * 230.0, 0.5));
  return clamp(d, 0.0, 1.0);
}`;

const PLANET_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vO; varying vec3 vW;
void main() {
  vO = normal;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PLANET_FRAG = /* glsl */ `
varying vec3 vN; varying vec3 vO; varying vec3 vW;
uniform vec3 uL, uC, uA, uRim; uniform float uR, uGold, uCold, uGlow;
${NOISE_GLSL}
${RING_GLSL}
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float ndl = dot(N, uL);
  float lat = vO.y;
  float lon = atan(vO.z, vO.x);
  float n1 = wfNoise(vec2(lon * 5.0, lat * 34.0));
  float n2 = wfNoise(vec2(lon * 17.0 + n1 * 3.0, lat * 110.0));
  float bl = lat + 0.035 * (n1 - 0.5) + 0.01 * (n2 - 0.5);
  float b1 = 0.5 + 0.5 * sin(bl * 21.0 + 0.7);
  float b2 = 0.5 + 0.5 * sin(bl * 67.0 + 2.0 * n1);
  vec3 cream = vec3(0.82, 0.60, 0.40), rust = vec3(0.48, 0.20, 0.12), mauve = vec3(0.40, 0.24, 0.40);
  vec3 alb = mix(rust, cream, b1);
  alb = mix(alb, mauve, 0.45 * b2 * smoothstep(0.2, 0.7, abs(lat)));
  alb *= 0.85 + 0.3 * n2;
  // a great storm in the southern belt
  float sp = length(vec2((lon - 0.9) * 2.2, (lat + 0.32) * 9.0));
  alb = mix(alb, vec3(0.95, 0.55, 0.32), 0.6 * smoothstep(0.9, 0.2, sp));
  // soft terminator with a warm twilight band
  float day = smoothstep(-0.04, 0.6, ndl);
  float twi = exp(-pow(ndl / 0.1, 2.0));
  // ring shadow on the globe
  float t = dot(uC - vW, uA) / dot(uL, uA);
  float rs = 1.0;
  if (t > 0.0) rs = 1.0 - 0.85 * ringDensity(length(vW + uL * t - uC) / uR);
  vec3 col = alb * day * rs * 0.72 + vec3(0.55, 0.20, 0.08) * twi * 0.35 * rs;
  col += alb * vec3(0.05, 0.02, 0.07) * (1.0 - day);                 // nebula light on the night side
  // atmosphere rim: azure on the lit limb, faint violet on the dark one
  float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  col += fres * (uRim * smoothstep(-0.2, 0.5, ndl) * 0.75 + vec3(0.12, 0.04, 0.20) * 0.4) * (1.0 + uGlow);
  col *= 1.0 + 0.5 * uGold;
  float l = dot(col, vec3(0.3, 0.5, 0.2));
  col = mix(col, vec3(0.42, 0.52, 0.72) * l * 0.7, uCold);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

const RING_VERT = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const RING_FRAG = /* glsl */ `
varying vec3 vW;
uniform vec3 uL, uC, uA; uniform float uR, uGold, uCold;
${NOISE_GLSL}
${RING_GLSL}
void main() {
  vec3 rel = vW - uC;
  float r = length(rel) / uR;
  float dens = ringDensity(r);
  // planet shadow: does the ray towards the light hit the globe?
  float b = dot(rel, uL);
  float c = dot(rel, rel) - uR * uR;
  float disc = b * b - c;
  float sh = (b < 0.0) ? smoothstep(-0.02, 0.02, -disc / (uR * uR)) : 1.0;
  sh = max(sh, 0.0);
  vec3 tint = mix(vec3(0.80, 0.68, 0.56), vec3(0.62, 0.56, 0.68), wfNoise(vec2(r * 37.0, 3.0)));
  tint = mix(tint, vec3(0.95, 0.80, 0.62), smoothstep(1.98, 2.1, r) * 0.4);
  float lit = 0.25 + 0.75 * abs(dot(uL, uA));
  vec3 col = tint * (0.07 + 0.9 * lit * sh) * (0.7 + 0.3 * dens);
  col *= 1.0 + 0.5 * uGold;
  float l = dot(col, vec3(0.3, 0.5, 0.2));
  col = mix(col, vec3(0.42, 0.52, 0.72) * l * 0.7, uCold);
  gl_FragColor = vec4(col, dens * 0.92);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Asteroid / ice-shard streams (instanced; all motion in the vertex shader)
// ---------------------------------------------------------------------------------------------------------------
const ROCK_VERT = /* glsl */ `
attribute vec4 aPos;    // side, offset from the corridor edge, y, z phase
attribute vec4 aRot;    // tumble axis xyz, spin speed
attribute vec4 aScl;    // scale xyz, speed multiplier
uniform float uTravel, uTime, uLen, uZNear, uExt;
varying vec3 vN; varying vec3 vW; varying float vSeed; varying vec3 vP;
vec3 rot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void main() {
  float z = uZNear - mod(aPos.w - uTravel * aScl.w, uLen);
  float az = abs(min(z, 0.0));
  float edge = max(2.4 + 0.04 * min(az, 90.0), 0.21 * az);  // far rocks stay out of the 12° cone ahead
  float rad = max(aScl.x, max(aScl.y, aScl.z));
  vec3 c = vec3(aPos.x * (edge + aPos.y + rad), aPos.z + 1.6 * sin(z * 0.021 + aPos.x * 1.7 + aPos.y * 0.15), z);
  // keep the two HUD panel spots clear (|x| 2.2–4.7, y 0.6–2.5, z −4.5…−9): rocks passing there slide outward,
  // up or down — whichever is nearest, chosen once per rock so the path stays smooth — and slide back after
  float r = rad * uExt;
  float zw = smoothstep(-14.0, -9.5, z) * (1.0 - smoothstep(-4.0, -1.0, z));
  if (zw > 0.0) {
    float x0 = 2.67 + aPos.y + rad;                        // the rock's |x| at the panels (edge at z ≈ −6.75)
    float dOut = 4.75 + r - x0, dUp = 2.55 + r - aPos.z, dDn = aPos.z - 0.55 + r;
    float ax = abs(c.x);
    float mx = smoothstep(2.15 - r - 0.8, 2.15 - r, ax) * (1.0 - smoothstep(4.75 + r, 4.75 + r + 0.8, ax));
    float my = smoothstep(0.55 - r - 0.8, 0.55 - r, c.y) * (1.0 - smoothstep(2.55 + r, 2.55 + r + 0.8, c.y));
    if (dOut <= dUp && dOut <= dDn) c.x += aPos.x * max(0.0, 4.75 + r - ax) * zw * my;
    else if (dUp <= dDn) c.y += max(0.0, 2.55 + r - c.y) * zw * mx;
    else c.y -= max(0.0, c.y - 0.55 + r) * zw * mx;
  }
  float ang = uTime * aRot.w + aPos.w;
  vec3 k = normalize(aRot.xyz);
  // grow in at the far end of the stream so nothing pops
  float g = smoothstep(uZNear - uLen, uZNear - uLen + 40.0, z);
  vec3 p = rot(position * aScl.xyz * g, k, ang);
  vN = rot(normalize(normal / aScl.xyz), k, ang);
  vW = c + p;
  vSeed = fract(aPos.w * 0.137);
  vP = position * 2.5 + aPos.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;

const ROCK_FRAG = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying float vSeed; varying vec3 vP;
${NOISE_GLSL}
uniform vec3 uL, uBase, uRimC, uAmbL, uAmbR, uFog, uPulsarDir, uPulsarC;
uniform float uBass, uFogNear, uFogFar, uCold, uGold, uIce;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float ndl = max(dot(N, uL), 0.0);
  float rim = pow(1.0 - abs(dot(N, V)), 2.2);
  float mot = wfNoise3(vP) * 0.6 + wfNoise3(vP * 3.7) * 0.4;
  vec3 base = uBase * (0.75 + 0.5 * vSeed) * (0.45 + 0.9 * mot);
  vec3 amb = mix(uAmbL, uAmbR, N.x * 0.5 + 0.5) * (0.6 + 0.4 * N.y);
  vec3 col = base * (amb + vec3(1.0, 0.9, 0.82) * ndl * 0.75);
  col += uRimC * rim * (0.15 + 0.6 * ndl) * (0.6 + uIce);
  col += uPulsarC * base * max(dot(N, uPulsarDir), 0.0) * (0.3 + 1.5 * uBass) + uPulsarC * rim * max(dot(N, uPulsarDir), 0.0) * uBass * 0.15;
  col *= 1.0 + 0.6 * uGold;
  float l = dot(col, vec3(0.3, 0.5, 0.2));
  col = mix(col, vec3(0.42, 0.52, 0.72) * l * 0.7, uCold);
  float f = smoothstep(uFogNear, uFogFar, length(vW - cameraPosition));
  col = mix(col, uFog, f);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Star lanes (thin streaks along the corridor edges), warp streaks (drop), pulsar beams
// ---------------------------------------------------------------------------------------------------------------
const LANE_VERT = /* glsl */ `
attribute vec4 aLane;   // side, offset, y, z phase
attribute vec4 aLane2;  // length, speed multiplier, brightness, width
uniform float uT;
varying float vA; varying float vB; varying float vI; varying float vSide;
void main() {
  float zHead = -110.0 + mod(aLane.w + uT * aLane2.y, 125.0);
  float z = zHead - aLane2.x * (1.0 - position.x);
  float ax = 2.4 + 0.04 * abs(min(z, 0.0)) + aLane.y;
  vec3 c = vec3(aLane.x * ax, aLane.z, z);
  vec3 ldir = normalize(vec3(-aLane.x * 0.04, 0.0, 1.0));
  vec3 sd = normalize(cross(ldir, cameraPosition - c));
  c += sd * position.y * aLane2.w;
  vA = position.x; vB = position.y; vSide = aLane.x;
  vI = aLane2.z * smoothstep(-110.0, -75.0, zHead) * smoothstep(8.0, -4.0, z);
  gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0);
}`;

const LANE_FRAG = /* glsl */ `
varying float vA; varying float vB; varying float vI; varying float vSide;
uniform vec3 uColL, uColR; uniform float uGlowL, uGlowR;
void main() {
  float a = pow(vA, 2.0) * (1.0 - vB * vB);
  vec3 col = vSide < 0.0 ? uColL * uGlowL : uColR * uGlowR;
  gl_FragColor = vec4(col * a * vI, 1.0);
}`;

const WARP_VERT = /* glsl */ `
attribute vec3 aStar;   // azimuth, phase, seed
uniform float uStreak, uFlow, uR;
varying float vA; varying float vB; varying float vI;
void main() {
  float ph = aStar.x;
  float th = 0.40 + mod(aStar.y + uFlow * (0.6 + 0.8 * aStar.z), 1.05);
  float len = uStreak * (0.015 + 0.11 * (th - 0.4)) * (0.5 + aStar.z);
  float t = th - len * (1.0 - position.x);
  vec3 dir = vec3(sin(t) * cos(ph), sin(t) * sin(ph), -cos(t));
  vec3 tang = vec3(cos(t) * cos(ph), cos(t) * sin(ph), sin(t));
  vec3 sd = normalize(cross(dir, tang));
  vec3 p = dir * uR + sd * position.y * uR * 0.0013 * (0.6 + aStar.z);
  vA = position.x; vB = position.y;
  vI = smoothstep(0.40, 0.52, th) * smoothstep(1.45, 1.25, th) * (0.4 + 0.6 * aStar.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const WARP_FRAG = /* glsl */ `
varying float vA; varying float vB; varying float vI;
uniform float uStreak; uniform vec3 uCol;
void main() {
  float a = pow(vA, 1.5) * (1.0 - vB * vB) * vI * uStreak;
  gl_FragColor = vec4(mix(uCol, vec3(1.0), vA * vA) * a, 1.0);
}`;

const BEAM_VERT = /* glsl */ `
uniform vec3 uCenter, uAxis; uniform float uLen, uW;
varying float vT; varying float vS;
void main() {
  float t = position.x;
  vec3 p = uCenter + uAxis * t * uLen;
  vec3 sd = normalize(cross(uAxis, cameraPosition - p));
  p += sd * position.y * uW * (0.12 + abs(t));
  vT = t; vS = position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const BEAM_FRAG = /* glsl */ `
varying float vT; varying float vS;
uniform vec3 uCol; uniform float uI;
void main() {
  float at = abs(vT);
  float a = pow(1.0 - at, 1.8) * exp(-vS * vS * 2.5) * smoothstep(0.0, 0.04, at + 0.01);
  gl_FragColor = vec4(mix(uCol, vec3(1.0), exp(-vS * vS * 20.0) * (1.0 - at)) * a * uI, 1.0);
}`;

// ---------------------------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------------------------
/** Deterministic random numbers. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A craggy rock: an icosphere with its vertices pushed by a smooth 3-D function (flat-shaded, watertight). */
function rockGeometry(detail, amount, seed, smooth = false) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const a = seed * 1.7, b = seed * 0.9;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const n = Math.sin(3.1 * v.x + a) * Math.sin(2.7 * v.y + b) * Math.sin(3.3 * v.z + 1.1)
      + 0.5 * Math.sin(6.3 * v.x + 2.1 * v.z + b) * Math.sin(5.9 * v.y + a)
      + 0.25 * Math.sin(12.1 * v.y + 7.3 * v.x) * Math.sin(11.7 * v.z + a);
    v.multiplyScalar(1 + amount * n);
    pos.setXYZ(i, v.x * 1.15, v.y * 0.9, v.z);
  }
  g.computeVertexNormals();
  if (smooth) {
    // average the flat normals of vertices that share a position (the icosphere is non-indexed)
    const nrm = g.attributes.normal, acc = new Map();
    const key = (i) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    for (let i = 0; i < pos.count; i++) {
      const k = key(i); const a = acc.get(k) || [0, 0, 0];
      a[0] += nrm.getX(i); a[1] += nrm.getY(i); a[2] += nrm.getZ(i); acc.set(k, a);
    }
    for (let i = 0; i < pos.count; i++) {
      const a = acc.get(key(i)); v.set(a[0], a[1], a[2]).normalize(); nrm.setXYZ(i, v.x, v.y, v.z);
    }
  }
  return g;
}

/** A quad strip in the XY plane: x from x0 to x1 in `cols` steps, y −1..1. */
function stripGeometry(xs) {
  const g = new THREE.BufferGeometry();
  const p = [], idx = [];
  xs.forEach((x, i) => { p.push(x, -1, 0, x, 1, 0); if (i) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } });
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
}

/** An InstancedMesh with custom per-instance attributes (matrices stay identity; motion lives in the shader). */
function instanced(geo, mat, count, attrs) {
  for (const [name, size, data] of attrs) geo.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.frustumCulled = false;
  return m;
}

const col3 = (hex) => new THREE.Color(hex);

// ---------------------------------------------------------------------------------------------------------------
// The world
// ---------------------------------------------------------------------------------------------------------------
/**
 * Build NEBULA DRIFT.
 * @param {{renderer: THREE.WebGLRenderer, quality: 'high'|'low', palette: {left:number, right:number, accent:number}}} ctx
 * @returns {import('../core/types.js').Environment}
 */
export function create({ renderer, quality = 'high', palette }) {
  const low = quality === 'low';
  const group = new THREE.Group();
  group.name = 'env-nebula';

  // ---- sky -----------------------------------------------------------------------------------------------------
  const rt = bakeSky(renderer, low ? 512 : 704);
  const skyU = {
    uSky: { value: rt.texture }, uGain: { value: 1 }, uPulse: { value: 0 }, uWave: { value: 0 }, uFlare: { value: 0 },
    uCold: { value: 0 }, uGold: { value: 0 }, uTint: { value: new THREE.Color(1, 0.6, 0.8) },
  };
  const sky = new THREE.Mesh(new THREE.BoxGeometry(SKY_HALF * 2, SKY_HALF * 2, SKY_HALF * 2),
    new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false }));
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  group.add(sky);

  // ---- planet + ring ---------------------------------------------------------------------------------------------
  const planetPos = PLANET_DIR.clone().multiplyScalar(PLANET_DIST);
  const planetGroup = new THREE.Group();
  planetGroup.position.copy(planetPos);
  planetGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), RING_AXIS);
  planetGroup.rotateY(1.2);
  group.add(planetGroup);
  const pU = {
    uL: { value: SUN.clone() }, uC: { value: planetPos.clone() }, uA: { value: RING_AXIS.clone() }, uR: { value: PLANET_R },
    uRim: { value: new THREE.Color(0.35, 0.55, 1.0) }, uGold: { value: 0 }, uCold: { value: 0 }, uGlow: { value: 0 },
  };
  const planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R, low ? 64 : 96, low ? 40 : 64),
    new THREE.ShaderMaterial({ vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG, uniforms: pU }));
  planet.renderOrder = -95;
  planetGroup.add(planet);
  const rU = { uL: pU.uL, uC: pU.uC, uA: pU.uA, uR: pU.uR, uGold: pU.uGold, uCold: pU.uCold };
  const ring = new THREE.Mesh(new THREE.RingGeometry(PLANET_R * 1.3, PLANET_R * 2.4, low ? 128 : 192, 1),
    new THREE.ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, uniforms: rU, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = -94;
  planetGroup.add(ring);
  let halo = null;
  if (!low) {
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x6a5cff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(PLANET_R * 3.0);
    halo.position.copy(planetPos);
    halo.renderOrder = -93;
    group.add(halo);
  }

  // ---- pulsar ---------------------------------------------------------------------------------------------------
  const pulsarPos = PULSAR_DIR.clone().multiplyScalar(PULSAR_DIST);
  const spriteMat = (color, opacity) => new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const pCore = new THREE.Sprite(spriteMat(0xffffff, 1));
  pCore.scale.setScalar(38);
  const pGlow = new THREE.Sprite(spriteMat(0x7fb8ff, 0.5));
  pGlow.scale.setScalar(260);
  for (const s of [pCore, pGlow]) { s.position.copy(pulsarPos); s.renderOrder = -90; group.add(s); }
  const bU = { uCenter: { value: pulsarPos.clone() }, uAxis: { value: new THREE.Vector3(0, 1, 0) }, uLen: { value: 680 }, uW: { value: 130 }, uCol: { value: new THREE.Color(0.4, 0.7, 1) }, uI: { value: 0.8 } };
  const beams = new THREE.Mesh(stripGeometry([-1, 0, 1]), new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: bU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beams.frustumCulled = false;
  beams.renderOrder = -89;
  group.add(beams);
  // spin axis: tilted away from the line of sight; magnetic axis 58° from it
  const spin = PULSAR_DIR.clone().negate().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.5).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.35).normalize();
  const e1 = new THREE.Vector3().crossVectors(spin, new THREE.Vector3(0, 1, 0)).normalize();
  const e2 = new THREE.Vector3().crossVectors(spin, e1).normalize();
  const MAG = 58 * Math.PI / 180;

  // ---- rocks, shards, big rocks ------------------------------------------------------------------------------------
  const rockU = (base, rimC, ice, fogNear, fogFar) => ({
    uTravel: { value: 0 }, uTime: { value: 0 }, uLen: { value: 300 }, uZNear: { value: 30 }, uExt: { value: 1.3 },
    uL: { value: SUN.clone() }, uBase: { value: col3(base) }, uRimC: { value: col3(rimC) },
    uAmbL: { value: new THREE.Color(0.07, 0.02, 0.08) }, uAmbR: { value: new THREE.Color(0.08, 0.035, 0.02) },
    uFog: { value: new THREE.Color(0.006, 0.003, 0.014) }, uPulsarDir: { value: PULSAR_DIR.clone() }, uPulsarC: { value: new THREE.Color(0.4, 0.7, 1) },
    uBass: { value: 0 }, uFogNear: { value: fogNear }, uFogFar: { value: fogFar }, uCold: { value: 0 }, uGold: { value: 0 }, uIce: { value: ice },
  });
  const rockMat = (u) => new THREE.ShaderMaterial({ vertexShader: ROCK_VERT, fragmentShader: ROCK_FRAG, uniforms: u });

  /** Fill the per-instance arrays of one stream. */
  function streamAttrs(n, seed, o) {
    const R = rng(seed);
    const aPos = new Float32Array(n * 4), aRot = new Float32Array(n * 4), aScl = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const off = o.off0 + o.offW * Math.pow(R(), o.offPow);
      aPos.set([side, off, o.y0 + (R() - 0.5) * (o.yW + o.yGrow * off), R() * o.len], i * 4);
      aRot.set([R() - 0.5, R() - 0.5, R() - 0.5, (R() - 0.5) * o.spin], i * 4);
      const s = o.s0 + o.sW * Math.pow(R(), o.sPow);
      aScl.set([s * (0.7 + 0.6 * R()), s * (0.6 + 0.5 * R()), s * (0.7 + 0.6 * R()), o.v0 + o.vW * R()], i * 4);
    }
    return [['aPos', 4, aPos], ['aRot', 4, aRot], ['aScl', 4, aScl]];
  }

  const nRocks = low ? 300 : 620;
  const rocksU = rockU(0x3a3240, 0xd0705a, 0, 30, 200);
  const rocks = instanced(rockGeometry(1, 0.22, 1), rockMat(rocksU), nRocks,
    streamAttrs(nRocks, 11, { off0: 0.9, offW: 26, offPow: 2.0, y0: 1.2, yW: 7, yGrow: 0.5, len: 300, spin: 1.2, s0: 0.12, sW: 1.1, sPow: 3.0, v0: 0.8, vW: 0.5 }));
  group.add(rocks);

  const nShards = low ? 220 : 460;
  const shardsU = rockU(0x8fb4e0, 0xbfe0ff, 1, 30, 160);
  shardsU.uExt.value = 1.7; // the octahedron is 1.6× taller than its scale
  shardsU.uAmbL.value.setRGB(0.25, 0.15, 0.35); shardsU.uAmbR.value.setRGB(0.2, 0.25, 0.4);
  const shardGeo = new THREE.OctahedronGeometry(1, 0); shardGeo.scale(0.35, 1.6, 0.35);
  const shards = instanced(shardGeo, rockMat(shardsU), nShards,
    streamAttrs(nShards, 23, { off0: 0.6, offW: 14, offPow: 1.6, y0: 1.5, yW: 6, yGrow: 0.6, len: 300, spin: 2.0, s0: 0.05, sW: 0.16, sPow: 1.5, v0: 1.0, vW: 0.6 }));
  group.add(shards);

  const nBig = low ? 8 : 14;
  const bigU = rockU(0x2e2834, 0xb05848, 0, 80, 420);
  bigU.uLen.value = 480; bigU.uZNear.value = 60;
  const bigRocks = instanced(rockGeometry(low ? 2 : 3, 0.3, 2, true), rockMat(bigU), nBig,
    streamAttrs(nBig, 37, { off0: 40, offW: 60, offPow: 1.0, y0: 4, yW: 60, yGrow: 0, len: 480, spin: 0.25, s0: 2.5, sW: 4, sPow: 1.5, v0: 0.25, vW: 0.2 }));
  group.add(bigRocks);

  // ---- star lanes -------------------------------------------------------------------------------------------------
  const nLanes = low ? 40 : 72;
  const laneU = { uT: { value: 0 }, uColL: { value: col3(palette.left) }, uColR: { value: col3(palette.right) }, uGlowL: { value: 0.5 }, uGlowR: { value: 0.5 } };
  {
    const R = rng(5);
    const a1 = new Float32Array(nLanes * 4), a2 = new Float32Array(nLanes * 4);
    for (let i = 0; i < nLanes; i++) {
      const side = i % 2 ? 1 : -1;
      const lvl = R();
      const y = lvl < 0.4 ? -0.6 - R() * 2.5 : lvl < 0.75 ? 3.6 + R() * 3 : 0.3 + R() * 3.2;
      a1.set([side, 0.5 + Math.pow(R(), 1.5) * 4.5, y, R() * 125], i * 4);
      a2.set([5 + R() * 14, 6 + R() * 8, 0.35 + 0.65 * R(), 0.025 + 0.03 * R()], i * 4);
    }
    var lanes = instanced(stripGeometry([0, 0.5, 1]), new THREE.ShaderMaterial({ vertexShader: LANE_VERT, fragmentShader: LANE_FRAG, uniforms: laneU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), nLanes,
      [['aLane', 4, a1], ['aLane2', 4, a2]]);
    group.add(lanes);
  }

  // ---- warp streaks (drop) ------------------------------------------------------------------------------------------
  const nWarp = low ? 260 : 520;
  const warpU = { uStreak: { value: 0 }, uFlow: { value: 0 }, uR: { value: 1500 }, uCol: { value: new THREE.Color(0.8, 0.85, 1) } };
  {
    const R = rng(9);
    const a = new Float32Array(nWarp * 3);
    for (let i = 0; i < nWarp; i++) a.set([R() * Math.PI * 2, R() * 1.05, R()], i * 3);
    var warp = instanced(stripGeometry([0, 1]), new THREE.ShaderMaterial({ vertexShader: WARP_VERT, fragmentShader: WARP_FRAG, uniforms: warpU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), nWarp,
      [['aStar', 3, a]]);
    warp.renderOrder = -80;
    warp.visible = false;
    group.add(warp);
  }

  // ---- state ------------------------------------------------------------------------------------------------------
  const st = {
    act: 0.4, bEnv: 0, bTarget: 0, energy: 0.5, energyT: 0.5, build: 0, buildT: 0, buildTimer: 0, dropAge: 99, drop: 0,
    accent: 0, cold: 0, coldT: 0, gold: 0, goldT: 0, travel: 0, speed: 1.5, laneT: 0, flow: 0, wave: 0, phase: 0,
    lastBeat: null, hitL: 0, hitR: 0, combo: 0, bass: 0,
  };
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const leftC = new THREE.Color(), rightC = new THREE.Color();

  function setPalette(p) {
    if (!p) return;
    leftC.setHex(p.left); rightC.setHex(p.right);
    laneU.uColL.value.copy(leftC); laneU.uColR.value.copy(rightC);
    // pulsar and its light: azure counter-accent leaning to the right-hand colour
    bU.uCol.value.setRGB(0.55, 0.75, 1).lerp(rightC, 0.45);
    pGlow.material.color.copy(bU.uCol.value);
    for (const u of [rocksU, shardsU, bigU]) u.uPulsarC.value.copy(bU.uCol.value);
    warpU.uCol.value.setRGB(0.85, 0.88, 1).lerp(rightC, 0.25);
    skyU.uTint.value.setRGB(1, 0.55, 0.7).lerp(leftC, 0.5);
  }
  setPalette(palette);

  const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  function update(dt, frame) {
    dt = Math.min(dt, 0.05);
    const playing = !!frame.playing;
    const time = frame.time;
    st.act = approach(st.act, playing ? 1 : 0.35, 0.8, dt);
    st.energy = approach(st.energy, playing ? (frame.energy ?? st.energyT) : 0.25, 0.5, dt);
    st.bass = approach(st.bass, (frame.bass || 0) * st.act, 10, dt);

    // beat swell (attack ~80 ms, decay ~0.3 s): never a blink
    st.bTarget *= Math.exp(-3.5 * dt);
    st.bEnv = approach(st.bEnv, st.bTarget, 12, dt);
    const pulse = Math.max(st.bEnv, (frame.beatPulse || 0) * 0.4) * st.act;

    // build / drop envelopes
    if (st.buildTimer > 0) st.buildTimer -= dt;
    st.build = approach(st.build, st.buildTimer > 0 ? st.buildT : 0, st.buildTimer > 0 ? 0.6 : 1.5, dt);
    st.dropAge += dt;
    const a = st.dropAge;
    const dropTarget = a < 2.6 ? THREE.MathUtils.smoothstep(a, 0, 1.1) : Math.exp(-(a - 2.6) / 2.2);
    st.drop = approach(st.drop, dropTarget, 6, dt);
    st.accent = approach(st.accent, 0, 1.5, dt);
    st.cold = approach(st.cold, st.coldT, 0.7, dt);
    st.gold = approach(st.gold, st.goldT * (0.85 + 0.15 * Math.sin(time * 0.8)), 0.6, dt);
    st.hitL = approach(st.hitL, 0, 4, dt); st.hitR = approach(st.hitR, 0, 4, dt);
    st.combo = approach(st.combo, 0, 0.8, dt);
    const intensity = (frame.intensity || 0) * st.act;

    // sky
    skyU.uGain.value = (0.82 + 0.3 * st.energy) * (1 - 0.3 * st.cold);
    skyU.uPulse.value = (0.18 * st.bass + 0.32 * pulse) * (1 - st.cold);
    st.wave += dt * (0.025 + 0.06 * st.drop + 0.02 * st.build);
    skyU.uWave.value = st.wave % 1000;
    skyU.uFlare.value = (0.75 * st.drop + 0.25 * st.accent + 0.12 * st.build) * (1 - st.cold);
    skyU.uCold.value = st.cold * 0.85;
    skyU.uGold.value = st.gold;

    // planet
    pU.uGold.value = st.gold * 0.6; pU.uCold.value = st.cold * 0.8; pU.uGlow.value = 0.25 * pulse + 0.5 * st.drop;
    if (halo) halo.material.opacity = (0.16 + 0.08 * pulse + 0.12 * st.drop) * (1 - 0.6 * st.cold);

    // pulsar: one turn per two bars, glow throbs with the bass
    let db = st.lastBeat === null ? 0 : frame.beat - st.lastBeat;
    if (!(db >= 0 && db < 1)) db = dt * 100 / 60;
    st.lastBeat = frame.beat;
    st.phase += db / 8 * Math.PI * 2;
    tmpA.copy(e1).multiplyScalar(Math.cos(st.phase)).addScaledVector(e2, Math.sin(st.phase));
    bU.uAxis.value.copy(spin).multiplyScalar(Math.cos(MAG)).addScaledVector(tmpA, Math.sin(MAG)).normalize();
    const throb = 0.5 + 0.5 * st.bass + 0.35 * pulse;
    bU.uI.value = (0.9 + 0.6 * throb + 0.9 * st.drop) * (1 - 0.6 * st.cold);
    pGlow.scale.setScalar(260 + 120 * throb + 140 * st.drop);
    pGlow.material.opacity = (0.32 + 0.3 * throb + 0.2 * st.drop) * (1 - 0.5 * st.cold);
    pCore.scale.setScalar(34 + 10 * throb);

    // streams: a gentle drift towards and past the player; build speeds it up, a drop surges
    const target = (playing ? 2.6 : 1.1) * (0.8 + 0.5 * st.energy) * (1 + 1.6 * st.build + 1.2 * st.drop);
    st.speed = approach(st.speed, target, 1.2, dt);
    st.travel += st.speed * dt;
    for (const u of [rocksU, shardsU, bigU]) {
      u.uTravel.value = st.travel; u.uTime.value = time; u.uBass.value = st.bass;
      u.uCold.value = st.cold * 0.8; u.uGold.value = st.gold * 0.5;
    }

    // star lanes
    st.laneT += dt * (0.6 + 0.6 * st.act + 1.5 * st.build + 1.2 * st.drop);
    laneU.uT.value = st.laneT;
    const laneBase = (0.22 + 0.25 * st.energy * st.act + 0.35 * pulse + 0.15 * st.drop + 0.15 * intensity + 0.2 * st.combo) * (1 - 0.6 * st.cold);
    laneU.uGlowL.value = laneBase + 0.5 * st.hitL;
    laneU.uGlowR.value = laneBase + 0.5 * st.hitR;

    // warp streaks
    st.flow += dt * (0.004 + 0.05 * st.drop);
    warpU.uFlow.value = st.flow;
    warpU.uStreak.value = st.drop * (1 - st.cold);
    warp.visible = warpU.uStreak.value > 0.01;
  }

  function onEvent(e) {
    switch (e.type) {
      case 'beat': st.bTarget = Math.max(st.bTarget, e.downbeat ? 1 : 0.5); break;
      case 'section': st.energyT = e.energy ?? 0.5; break;
      case 'build': st.buildT = 0.6 + 0.4 * (e.energy ?? 1); st.buildTimer = 10; break;
      case 'drop': st.dropAge = 0; st.buildTimer = 0; st.energyT = Math.max(st.energyT, e.energy ?? 1); break;
      case 'accent': st.accent = Math.max(st.accent, 0.5 * (e.strength ?? 1)); break;
      case 'hit': if (e.hand === 0) st.hitL = Math.min(1, st.hitL + 0.4); else st.hitR = Math.min(1, st.hitR + 0.4); break;
      case 'combo': st.combo = 1; break;
      case 'fail': st.coldT = 1; st.goldT = 0; break;
      case 'clear': st.goldT = 1; st.coldT = 0; break;
      case 'start': st.coldT = 0; st.goldT = 0; st.dropAge = 99; st.buildTimer = 0; break;
      default: break;
    }
  }

  function dispose() {
    disposeObject(group);
    rt.dispose();
  }

  return { group, update, onEvent, setPalette, dispose };
}
