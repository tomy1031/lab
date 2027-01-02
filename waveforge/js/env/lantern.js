// js/env/lantern.js — stage world 「天灯の空 LANTERN SKY」: the blue hour above a sea of clouds.
// A deep dusk sky (indigo zenith → violet → rose → an ember band at the horizon, strongest at the left rear where
// the sun went down; the Earth's shadow and a pink "belt" opposite it, with a huge soft moon on the right), the
// first stars, an endless opaque cloud sea displaced and shaded from one baked tileable noise texture (two
// scrolling layers), distant peaks and floating rock islands with pagodas, towers, a torii and pines (one merged
// mesh) with tiny warm windows, and thousands of paper sky lanterns rising slowly: far ones and mid ones as one
// Points batch, a dozen large detailed ones near the player (InstancedMesh + one instanced glow batch), and a
// great wave that rises out of the clouds on both sides on a drop. Straight ahead (−Z) stays the darkest part.
// Everything is unlit; about ten draw calls.
import * as THREE from 'three';
import { glowTexture, NOISE_GLSL, OUTPUT_GLSL, disposeObject } from '../gfx/common.js';

// ---------------------------------------------------------------------------------------------------------------
// Layout (player at the origin facing −Z; yaw + = left)
// ---------------------------------------------------------------------------------------------------------------
/** Unit direction from yaw (deg, + = left) and pitch (deg, + = up). */
function dirYP(yaw, pitch) {
  const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180;
  return new THREE.Vector3(-Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b));
}
const SUN_D = dirYP(132, -4);          // the sun just went down at the left rear
const MOON_D = dirYP(-47, 12.5);        // huge pale moon, right of the corridor, low
const MOON_R = 0.068;                   // angular radius (rad) — about 8× the real moon
const SKY_R = 1900;
const CLOUD_BASE = -34, CLOUD_AMP = 20, CLOUD_RC = 30000, CLOUD_FAR = 3700;

const v3 = (v) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;

// deterministic random
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------------------------------------------------------
// Shared GLSL: the sky colour in any direction (also used as the haze colour of clouds, peaks and islands)
// ---------------------------------------------------------------------------------------------------------------
const SKY_GLSL = /* glsl */ `
uniform float uFail, uClear, uHorizon;
const vec3 SUN_D = ${v3(SUN_D)};
const vec3 MOON_D = ${v3(MOON_D)};
float fwdMask(vec2 hz) { return smoothstep(0.80, 0.985, -hz.y); }
vec3 skyColor(vec3 d) {
  float h = d.y;
  vec2 hz = normalize(d.xz + vec2(1e-5, 0.0));
  float cs = dot(hz, normalize(SUN_D.xz));
  float sunW = pow(0.5 + 0.5 * cs, 4.0);
  float fwd = fwdMask(hz);
  float hp = max(h, 0.0);
  vec3 indigo = vec3(0.004, 0.006, 0.030);
  vec3 violet = vec3(0.030, 0.014, 0.075);
  vec3 col = mix(violet, indigo, smoothstep(0.04, 0.70, hp));
  col += vec3(0.07, 0.016, 0.035) * sunW * exp(-hp * 2.5);                 // warm wash toward the sunset
  vec3 shadowBlue = vec3(0.022, 0.028, 0.085);
  vec3 rose = vec3(0.24, 0.06, 0.12);
  vec3 ember = vec3(1.0, 0.30, 0.05);
  vec3 hc = mix(shadowBlue, rose, smoothstep(-0.85, 0.45, cs));
  hc += ember * sunW * 1.25 + vec3(1.0, 0.62, 0.25) * pow(sunW, 6.0) * 0.6;
  float w = mix(0.045, 0.17, sunW);
  float band = exp(-hp / w);
  float anti = pow(max(-cs, 0.0), 1.5);                                       // belt of Venus, opposite the sun
  col += rose * 0.55 * anti * exp(-pow((h - 0.085) / 0.05, 2.0)) * (1.0 - 0.8 * fwd);
  col = mix(col, hc * uHorizon, band * (1.0 - 0.8 * fwd));
  col *= 1.0 - 0.45 * fwd * exp(-hp * 5.0);                                   // the darkest part: straight ahead
  col *= mix(1.0, 0.5, smoothstep(0.0, -0.3, h));                             // under the horizon (behind the clouds)
  float md = dot(d, MOON_D);
  col += vec3(0.32, 0.34, 0.46) * (0.11 * exp((md - 1.0) * 90.0) + 0.05 * exp((md - 1.0) * 14.0));
  float lum = dot(col, vec3(0.3, 0.5, 0.2));
  col = mix(col, vec3(0.50, 0.62, 0.85) * lum * 1.15, uFail * 0.85);
  col += vec3(0.07, 0.04, 0.008) * uClear * exp(-hp * 3.0) * (1.0 - fwd);
  return col;
}`;

// ---------------------------------------------------------------------------------------------------------------
// Baked tileable noise (R: smooth fbm, G: billowy fbm, B: fine fbm) — 256² RGBA
// ---------------------------------------------------------------------------------------------------------------
function bakeNoise(size) {
  const data = new Uint8Array(size * size * 4);
  const R = rng(7);
  const lattices = [];
  for (const f of [4, 8, 16, 32, 64]) { const g = new Float32Array(f * f * 3); for (let i = 0; i < g.length; i++) g[i] = R(); lattices.push([f, g]); }
  const sm = (t) => t * t * (3 - 2 * t);
  const field = new Float32Array(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let a = 0, b = 0, c = 0, amp = 0.5, norm = 0;
    for (const [f, g] of lattices) {
      const fx = x / size * f, fy = y / size * f;
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
      const x1 = (ix + 1) % f, y1 = (iy + 1) % f;
      const val = (ch) => {
        const v00 = g[(iy * f + ix) * 3 + ch], v10 = g[(iy * f + x1) * 3 + ch], v01 = g[(y1 * f + ix) * 3 + ch], v11 = g[(y1 * f + x1) * 3 + ch];
        return (v00 + (v10 - v00) * tx) + ((v01 + (v11 - v01) * tx) - (v00 + (v10 - v00) * tx)) * ty;
      };
      a += amp * val(0);
      b += amp * Math.abs(2 * val(1) - 1);                 // billows: round tops, creased valleys
      c += amp * val(2) * (f >= 16 ? 1.6 : 0.4);
      norm += amp; amp *= 0.5;
    }
    const k = (y * size + x) * 3;
    field[k] = a / norm; field[k + 1] = b / norm; field[k + 2] = c / norm;
  }
  // stretch each channel to 0..1
  for (let ch = 0; ch < 3; ch++) {
    let lo = 1e9, hi = -1e9;
    for (let i = ch; i < field.length; i += 3) { lo = Math.min(lo, field[i]); hi = Math.max(hi, field[i]); }
    for (let i = 0, j = 0; i < field.length; i += 3, j += 4) data[j + ch] = Math.round(255 * (field[i + ch] - lo) / (hi - lo));
  }
  for (let j = 3; j < data.length; j += 4) data[j] = 255;
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------------------------------------------
/** Merge indexed / non-indexed geometries (position + normal) into one, with a per-vertex float `aKind`. */
function mergeParts(parts) {
  let nv = 0, ni = 0;
  for (const { geo } of parts) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), kind = new Float32Array(nv);
  const idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const { geo, k } of parts) {
    const n = geo.attributes.position.count;
    pos.set(geo.attributes.position.array, vo * 3);
    nor.set(geo.attributes.normal.array, vo * 3);
    kind.fill(k, vo, vo + n);
    if (geo.index) { const a = geo.index.array; for (let i = 0; i < a.length; i++) idx[io + i] = a[i] + vo; io += a.length; }
    else { for (let i = 0; i < n; i++) idx[io + i] = vo + i; io += n; }
    vo += n;
    geo.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
/** Transform a geometry in place by translation / euler / scale. */
function place(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
  geo.applyMatrix4(_m);
  return geo;
}

/** Cheap 3D value noise in JS for rock shapes. */
function hash3(x, y, z) { let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  let r = 0;
  for (let c = 0; c < 8; c++) {
    const dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
    r += hash3(ix + dx, iy + dy, iz + dz) * (dx ? sx : 1 - sx) * (dy ? sy : 1 - sy) * (dz ? sz : 1 - sz);
  }
  return r;
}

/** A floating rock: flat-ish top at y = 0, a jagged inverted cone below. */
function rockGeo(R, depth, seed, segs = 16) {
  const g = new THREE.CylinderGeometry(R, R * 0.12, depth, segs, 6);
  g.translate(0, -depth / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = -y / depth;                                   // 0 top .. 1 tip
    const n = vnoise(x * 0.18 + seed, y * 0.22, z * 0.18) - 0.5;
    const n2 = vnoise(x * 0.5 + seed * 2, y * 0.6, z * 0.5) - 0.5;
    const rad = Math.hypot(x, z);
    const k = 1 + 0.45 * n + 0.25 * n2;
    if (rad > 1e-3) { p.setX(i, x * k); p.setZ(i, z * k); }
    if (t > 0.01) p.setY(i, y + depth * 0.18 * n * t);
    else p.setY(i, y + (rad / R > 0.9 ? -0.6 : 0.15 * n));
  }
  g.computeVertexNormals();
  return g;
}

/** A multi-tier pagoda (base at y = 0). Returns parts + window positions. */
function pagoda(parts, wins, x, y, z, W, tiers, tierH, ry) {
  let yy = y;
  const plinth = place(new THREE.BoxGeometry(W * 1.2, tierH * 0.3, W * 1.2), x, yy + tierH * 0.15, z, 0, ry);
  parts.push({ geo: plinth, k: 1 }); yy += tierH * 0.3;
  for (let i = 0; i < tiers; i++) {
    const w = W * (1 - 0.1 * i);
    const bh = tierH * (i === 0 ? 0.75 : 0.5);
    parts.push({ geo: place(new THREE.BoxGeometry(w * 0.7, bh, w * 0.7), x, yy + bh / 2, z, 0, ry), k: 1 });
    // windows: one on each face of the tier
    for (let f = 0; f < 4; f++) {
      const a = ry + f * Math.PI / 2;
      wins.push([x + Math.sin(a) * w * 0.36, yy + bh * 0.45, z + Math.cos(a) * w * 0.36, 0.5 + 0.3 * (i === 0 ? 1 : 0)]);
    }
    yy += bh;
    const rh = tierH * 0.28;
    parts.push({ geo: place(new THREE.CylinderGeometry(w * 0.2, w * 0.82, rh, 4, 1), x, yy + rh / 2, z, 0, ry + Math.PI / 4), k: 1 });
    yy += rh * 0.55;
  }
  const sp = tierH * 1.5;
  parts.push({ geo: place(new THREE.CylinderGeometry(W * 0.02, W * 0.05, sp, 5), x, yy + sp / 2, z), k: 1 });
  return yy + sp;
}

/** A slender watch tower. */
function tower(parts, wins, x, y, z, W, H, ry) {
  parts.push({ geo: place(new THREE.BoxGeometry(W, H, W), x, y + H / 2, z, 0, ry), k: 1 });
  parts.push({ geo: place(new THREE.BoxGeometry(W * 1.5, W * 0.18, W * 1.5), x, y + H * 0.8, z, 0, ry), k: 1 });
  parts.push({ geo: place(new THREE.BoxGeometry(W * 1.1, H * 0.12, W * 1.1), x, y + H * 0.9, z, 0, ry), k: 1 });
  parts.push({ geo: place(new THREE.CylinderGeometry(W * 0.1, W * 1.25, H * 0.16, 4), x, y + H * 1.04, z, 0, ry + Math.PI / 4), k: 1 });
  parts.push({ geo: place(new THREE.CylinderGeometry(W * 0.03, W * 0.05, H * 0.15, 4), x, y + H * 1.18, z), k: 1 });
  for (let f = 0; f < 4; f++) {
    const a = ry + f * Math.PI / 2;
    wins.push([x + Math.sin(a) * W * 0.58, y + H * 0.9, z + Math.cos(a) * W * 0.58, 1.0]);
    if (f % 2 === 0) wins.push([x + Math.sin(a) * W * 0.52, y + H * 0.45, z + Math.cos(a) * W * 0.52, 0.5]);
  }
}

/** A torii gate. */
function torii(parts, x, y, z, S, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const side of [-1, 1]) parts.push({ geo: place(new THREE.CylinderGeometry(S * 0.05, S * 0.06, S, 6), x + c * side * S * 0.42, y + S / 2, z - s * side * S * 0.42), k: 1 });
  parts.push({ geo: place(new THREE.BoxGeometry(S * 1.3, S * 0.08, S * 0.1), x, y + S * 1.0, z, 0, ry, 0.02), k: 1 });
  parts.push({ geo: place(new THREE.BoxGeometry(S * 1.05, S * 0.06, S * 0.08), x, y + S * 0.8, z, 0, ry), k: 1 });
}

/** A Japanese pine: a leaning trunk with flat foliage pads. */
function pine(parts, x, y, z, H, R) {
  const lean = (R() - 0.5) * 0.5, dir = R() * Math.PI * 2;
  parts.push({ geo: place(new THREE.CylinderGeometry(H * 0.025, H * 0.05, H, 5), x + Math.cos(dir) * lean * H * 0.5, y + H / 2, z + Math.sin(dir) * lean * H * 0.5, Math.sin(dir) * lean, 0, -Math.cos(dir) * lean), k: 2 });
  const n = 3 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) {
    const t = 0.45 + 0.55 * i / (n - 1);
    const a = R() * Math.PI * 2, off = H * (0.12 + 0.2 * R()) * (1 - t * 0.6);
    const px = x + Math.cos(dir) * lean * H * t + Math.cos(a) * off, pz = z + Math.sin(dir) * lean * H * t + Math.sin(a) * off;
    const pr = H * (0.22 - 0.1 * t) * (0.8 + 0.4 * R());
    parts.push({ geo: place(new THREE.SphereGeometry(1, 7, 4), px, y + H * t, pz, 0, a, 0, pr, pr * 0.32, pr * 0.8), k: 2 });
  }
}

/** A distant karst spire rising out of the clouds (base hidden under them): steep concave flanks, ridges, a ragged crown. */
function peakGeo(x, z, H, R, seed, lean = 0) {
  const DEEP = 260;
  const g = new THREE.CylinderGeometry(0.02, 1, H + DEEP, 30, 14, true);
  g.translate(0, (H + DEEP) / 2 - DEEP, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
    const ang = Math.atan2(pz, px);
    const s = Math.max(0, Math.min(1, (py + 30) / (H + 30)));              // 0 at the cloud tops .. 1 at the summit
    const n = vnoise(Math.cos(ang) * 2.4 + seed, py * 0.018 + seed, Math.sin(ang) * 2.4) - 0.5;
    const n2 = vnoise(Math.cos(ang) * 6 + seed * 3, py * 0.05, Math.sin(ang) * 6) - 0.5;
    const ridge = Math.pow(Math.abs(Math.sin(ang * 2.5 + seed + py * 0.004)), 4);
    const prof = 0.05 + 0.95 * Math.pow(1 - s, 1.9) + (py < -30 ? (-30 - py) / DEEP * 0.6 : 0);
    const rad = R * prof * (1 + 0.55 * n + 0.3 * n2 - 0.22 * ridge);
    const sh = lean * (py + DEEP) / (H + DEEP);
    p.setXYZ(i, Math.cos(ang) * rad + sh * R * 0.3, py + (s > 0.97 ? n2 * H * 0.12 : n * H * 0.05 * s), Math.sin(ang) * rad);
  }
  g.computeVertexNormals();
  g.translate(x, 0, z);
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------------------------------------------
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const SKY_FRAG = /* glsl */ `
varying vec3 vDir;
uniform vec3 uMoonT, uMoonB;
uniform float uMoonGlow;
${NOISE_GLSL}
${SKY_GLSL}
void main() {
  vec3 d = normalize(vDir);
  vec3 col = skyColor(d);
  // high, thin streaks of cloud lit rose near the horizon (sides and behind only)
  float md = dot(d, MOON_D);
  float ang = sqrt(max(2.0 * (1.0 - md), 0.0));
  if (ang < ${(MOON_R * 1.15).toFixed(4)}) {
    vec2 uv = vec2(dot(d, uMoonT), dot(d, uMoonB)) / ${MOON_R.toFixed(4)};
    float r = length(uv);
    float disc = smoothstep(1.0, 0.965, r);
    float maria = wfFbm(uv * 1.7 + 3.0);
    float sh = 0.86 - 0.26 * smoothstep(0.42, 0.72, maria) - 0.18 * r * r;
    vec3 mc = vec3(0.92, 0.90, 0.84) * sh * uMoonGlow;
    mc = mix(mc, vec3(0.42, 0.44, 0.55) * dot(mc, vec3(0.33)) * 2.0, uFail * 0.6);
    mc *= mix(vec3(1.0), vec3(1.0, 0.80, 0.70), smoothstep(0.2, -1.0, uv.y) * 0.5);   // warmer low limb
    col = mix(col, mc, disc);
  }
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

const STAR_VERT = /* glsl */ `
attribute vec4 aStar;   // size px, brightness, phase, tint
uniform float uTime, uFail;
varying float vB; varying float vT;
void main() {
  vec3 d = normalize(position);
  float vis = smoothstep(0.22, 0.75, d.y);
  float tw = 0.75 + 0.25 * sin(uTime * (0.7 + aStar.z) + aStar.z * 40.0);
  vB = aStar.y * vis * tw * (1.0 - 0.6 * uFail);
  vT = aStar.w;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aStar.x;
}`;
const STAR_FRAG = /* glsl */ `
varying float vB; varying float vT;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = exp(-dot(c, c) * 18.0);
  vec3 tint = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.92, 0.80), vT);
  gl_FragColor = vec4(tint * vB * a, 1.0);
  ${OUTPUT_GLSL}
}`;

const CLOUD_VERT = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
varying vec3 vW; varying vec2 vA; varying vec2 vB; varying float vH;
const float SA = 1150.0, SB = 300.0;
void main() {
  vec3 p = position;
  float r = length(p.xz);
  vA = (p.xz + vec2(3.0, 1.2) * uTime) / SA;
  vB = (p.xz + vec2(-1.6, 2.3) * uTime) / SB;
  float lod = clamp(log2(r / 90.0 + 1.0), 0.0, 7.0);
  float a = textureLod(uNoise, vA, max(lod - 2.0, 0.0)).r;
  float b = textureLod(uNoise, vB, lod).g;
  float fb = 1.0 - smoothstep(600.0, 2200.0, r);
  float h = a * 0.7 + mix(0.5, b, fb) * 0.3;
  vH = h;
  p.y = ${CLOUD_BASE.toFixed(1)} + ${CLOUD_AMP.toFixed(1)} * (h - 0.5) * 2.0 - r * r / ${(2 * CLOUD_RC).toFixed(1)};
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const CLOUD_FRAG = /* glsl */ `
uniform sampler2D uNoise;
uniform float uLantern, uWave, uWaveR, uTime;
varying vec3 vW; varying vec2 vA; varying vec2 vB; varying float vH;
${SKY_GLSL}
void main() {
  vec3 V = normalize(vW - cameraPosition);
  float r = length(vW.xz);
  vec2 hz = normalize(vW.xz + vec2(1e-4, 0.0));
  vec2 sxz = normalize(SUN_D.xz);
  vec4 tA = texture2D(uNoise, vA);
  float a2 = texture2D(uNoise, vA + sxz * 0.010).r;
#ifdef LOW
  float H = tA.r * 0.75 + 0.25 * vH;
  float H2 = a2 * 0.75 + 0.25 * vH;
#else
  float fb = 1.0 - smoothstep(700.0, 2600.0, r);
  float b = texture2D(uNoise, vB).g;
  float b2 = texture2D(uNoise, vB + sxz * 0.022).g;
  float H = tA.r * 0.6 + mix(0.5, b, fb) * 0.4;
  float H2 = a2 * 0.6 + mix(0.5, b2, fb) * 0.4;
#endif
  float Hs = smoothstep(0.20, 0.85, H);
  float slope = clamp((H - H2) * 9.0, -1.0, 1.0);          // + faces the sunset (left rear), − faces the moon
  float cs = dot(hz, sxz);
  float sunW = pow(0.5 + 0.5 * cs, 3.0);
  float mcs = max(dot(hz, normalize(MOON_D.xz)), 0.0);
  // body: deep indigo in the creases, cool lavender on the round tops (sky light from above)
  vec3 col = mix(vec3(0.006, 0.006, 0.026), vec3(0.050, 0.050, 0.135), Hs);
  col *= 0.75 + 0.5 * Hs * Hs;
  // moonlight: silver on the slopes that face the moon, strongest toward it
  col += vec3(0.10, 0.12, 0.26) * max(-slope, 0.0) * Hs * (0.35 + 1.4 * pow(mcs, 6.0));
  // ember of the sunset on the slopes facing it
  col += vec3(0.70, 0.20, 0.05) * max(slope, 0.0) * Hs * (0.06 + 0.9 * sunW) * uHorizon;
  col += vec3(0.65, 0.24, 0.08) * pow(sunW, 5.0) * Hs * 0.30;
  col += vec3(0.20, 0.06, 0.10) * 0.10 * Hs * pow(max(-cs, 0.0), 2.0);        // the pink belt reflected
  // lantern light lying on the cloud tops: swarms at the sides, the drop wave close by
  float side = mix(0.5, smoothstep(0.05, 0.85, abs(hz.x)) + 0.4 * smoothstep(0.2, 0.9, hz.y), smoothstep(120.0, 600.0, r));
  float pools = smoothstep(0.35, 0.85, tA.b);
  float warm = uLantern * side * Hs * (0.04 + 0.22 * exp(-r / 500.0)) * (0.35 + 0.9 * pools);
  warm += uWave * smoothstep(0.35, 0.8, abs(hz.x)) * Hs * exp(-pow((r - uWaveR) / 45.0, 2.0)) * 0.8;
  col += vec3(0.95, 0.42, 0.10) * warm;
  // the shadowed bank straight ahead (far only, so looking down shows no trench)
  float fm = smoothstep(0.86, 0.99, -hz.y);
  col *= 1.0 - 0.6 * fm * smoothstep(120.0, 500.0, r) * (1.0 - smoothstep(2000.0, 3400.0, r));
  float lum = dot(col, vec3(0.3, 0.5, 0.2));
  col = mix(col, vec3(0.45, 0.55, 0.75) * lum * 1.1, uFail * 0.85);
  float f = 1.0 - exp(-r / 1800.0);
  f = max(f, smoothstep(2500.0, ${(CLOUD_FAR - 100).toFixed(1)}, r));
  col = mix(col, skyColor(vec3(hz.x, 0.0, hz.y)), f);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

const LAND_VERT = /* glsl */ `
attribute float aKind;
varying vec3 vW; varying vec3 vN; varying float vK;
void main() {
  vK = aKind;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const LAND_FRAG = /* glsl */ `
uniform float uLantern;
varying vec3 vW; varying vec3 vN; varying float vK;
${SKY_GLSL}
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vW - cameraPosition);
  float dist = length(vW - cameraPosition);
  vec3 base = vK < 0.5 ? vec3(0.010, 0.008, 0.024) : vK < 1.5 ? vec3(0.012, 0.008, 0.020) : vK < 2.5 ? vec3(0.008, 0.014, 0.020) : vec3(0.016, 0.013, 0.036);
  vec3 col = base;
  float sunL = max(dot(N, normalize(SUN_D + vec3(0.0, 0.25, 0.0))), 0.0);
  col += vec3(0.42, 0.12, 0.05) * pow(sunL, 3.0) * 0.22 * uHorizon;
  col += vec3(0.07, 0.08, 0.16) * pow(max(dot(N, MOON_D), 0.0), 2.0) * 0.35;
  col += vec3(0.012, 0.014, 0.04) * max(N.y, 0.0);
  col += vec3(0.30, 0.11, 0.03) * max(-N.y, 0.0) * 0.14 * uLantern * (vK < 0.5 ? 1.0 : 0.3);   // warm bounce from below
  float rim = pow(1.0 - abs(dot(N, V)), 4.0);
  col += skyColor(normalize(vec3(V.x, 0.06, V.z))) * rim * 0.12;
  float f = 1.0 - exp(-dist / 1700.0);
  col = mix(col, skyColor(V) * 0.72, clamp(f, 0.0, 0.66));
  col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(0.8, 0.9, 1.1), uFail * 0.8);
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

// Lantern swarms (Points). aP: phase, speed, size (m), yMin ; aQ: yRange, sway, seed, wave(0/1)
const SWARM_VERT = /* glsl */ `
attribute vec4 aP; attribute vec4 aQ;
uniform float uTime, uRise, uBright, uBeat, uVpH, uFail, uClear, uWaveT;
varying float vB; varying float vPx; varying float vWarm;
void main() {
  vec3 p = position;
  float frac;
  if (aQ.w > 0.5) {
    float t = uWaveT * aP.y;
    p.y = aP.w + 9.0 * aQ.x * (1.0 - exp(-t / 9.0));
    frac = smoothstep(0.0, 0.6, uWaveT) * (1.0 - smoothstep(9.0, 15.0, uWaveT + aP.x * 3.0));
  } else {
    float u = fract((p.y - aP.w) / aQ.x + aP.y * uRise / aQ.x);
    p.y = aP.w + u * aQ.x;
    frac = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.82, 1.0, u));
  }
  float ph = aP.x * 6.2832;
  float az = atan(-position.x, -position.z);
  float far = smoothstep(180.0, 420.0, length(position.xz)) * (1.0 - smoothstep(2.4, 2.9, abs(az)));
  p.xz += sign(az) * vec2(-cos(az), sin(az)) * (p.y - aP.w) * 0.22 * far * (1.0 - aQ.w);
  p.x += sin(uTime * 0.21 + ph) * aQ.y;
  p.z += cos(uTime * 0.17 + ph * 1.3) * aQ.y;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = aP.z * projectionMatrix[1][1] * 0.5 * uVpH / max(-mv.z, 0.1);
  float cl = clamp(px, 2.2, 160.0);
  vPx = cl;
  gl_PointSize = cl;
  float fl = 0.86 + 0.09 * sin(uTime * 6.1 + ph * 7.0) + 0.05 * sin(uTime * 11.3 + ph * 13.0);
  fl = mix(fl, 1.0, uClear);
  float gut = mix(1.0, 0.18 + 0.3 * max(0.0, sin(uTime * 2.3 + ph * 9.0)) * max(0.0, sin(uTime * 3.7 + ph * 5.0)), uFail);
  float dist = length(mv.xyz);
  float beat = uBeat * (0.7 + 0.3 * sin(ph * 3.0));
  vB = frac * (uBright * fl * gut + 0.55 * beat * (1.0 - uFail)) * min(1.0, (px * px) / (cl * cl) * 1.0 + 0.0);
  vB *= 1.0 + 0.6 * aQ.w;
  vWarm = fract(aQ.z * 7.31);
}`;
const SWARM_FRAG = /* glsl */ `
varying float vB; varying float vPx; varying float vWarm;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  c.y = -c.y;
  float r2 = dot(c, c);
  float edge = 1.0 - smoothstep(0.12, 0.25, r2);
  float halo = (exp(-r2 * 30.0) * 0.5 + exp(-r2 * 9.0) * 0.12) * edge;
  // the paper body: slightly wider at the top, brightest at the bottom
  float yy = (c.y + 0.10) / 0.22;                       // 0 bottom .. 1 top
  float hw = mix(0.050, 0.068, clamp(yy, 0.0, 1.0)) * (1.0 - 0.5 * smoothstep(0.75, 1.0, yy));
  float e = 1.0 / max(vPx, 1.0);
  float body = smoothstep(hw + e, hw - e, abs(c.x)) * smoothstep(-e, e, yy) * smoothstep(1.0 + e * 4.0, 1.0 - e * 4.0, yy);
  float shape = mix(halo * 1.5, halo * 0.8 + body * (0.35 + 0.6 * (1.0 - yy)), smoothstep(8.0, 22.0, vPx));
  vec3 gold = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.50, 0.12), vWarm);
  vec3 col = mix(gold, vec3(1.0, 0.70, 0.32), clamp(shape - 0.5, 0.0, 1.0));
  gl_FragColor = vec4(col * shape * vB, 1.0);
  ${OUTPUT_GLSL}
}`;

// Near lanterns: InstancedMesh of a lathe shape
const LANT_VERT = /* glsl */ `
attribute float aGlow;
varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vGlow;
void main() {
  vP = position; vGlow = aGlow;
  mat4 m = modelMatrix * instanceMatrix;
  vec4 wp = m * vec4(position, 1.0);
  vN = normalize(mat3(m) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const LANT_FRAG = /* glsl */ `
varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vGlow;
void main() {
  float y = vP.y + 0.5;
  float ang = atan(vP.z, vP.x);
  float rib = pow(abs(cos(ang * 4.0)), 60.0);
  float ring = exp(-pow((y - 0.03) / 0.025, 2.0)) + 0.6 * exp(-pow((y - 0.5) / 0.012, 2.0));
  float inner = exp(-y * 1.8);
  vec3 paper = mix(vec3(1.0, 0.30, 0.045), vec3(1.0, 0.60, 0.20), inner);
  float facing = abs(dot(normalize(vN), vV));
  float lum = (0.30 + 1.25 * inner) * (0.65 + 0.35 * facing);
  vec3 col = paper * lum * vGlow;
  col *= 1.0 - 0.55 * rib - 0.5 * min(ring, 1.0);
  col *= mix(1.0, 0.35, smoothstep(0.86, 1.06, y));
  if (!gl_FrontFacing) col *= 1.6;
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;
const GLOW_VERT = /* glsl */ `
attribute vec2 aG;   // brightness, core (0 halo / 1 flame core)
varying vec2 vUv; varying vec2 vG;
void main() {
  vUv = uv; vG = aG;
  vec4 c = viewMatrix * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float s = length(instanceMatrix[0].xyz);
  c.xy += position.xy * s;
  gl_Position = projectionMatrix * c;
}`;
const GLOW_FRAG = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv; varying vec2 vG;
void main() {
  float a = texture2D(map, vUv).a;
  vec3 col = mix(vec3(1.0, 0.42, 0.08) * 0.55, vec3(1.0, 0.80, 0.50), vG.y);
  gl_FragColor = vec4(col * a * vG.x, 1.0);
  ${OUTPUT_GLSL}
}`;

// Windows of the island buildings (Points, fixed px size by distance)
const WIN_VERT = /* glsl */ `
attribute vec2 aW;   // brightness, phase
uniform float uTime, uVpH, uFail, uBright;
varying float vB; varying float vPx;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = 2.2 * projectionMatrix[1][1] * 0.5 * uVpH / max(-mv.z, 0.1);
  float cl = clamp(px, 2.0, 40.0);
  vPx = cl; gl_PointSize = cl;
  float fl = 0.85 + 0.15 * sin(uTime * 2.0 + aW.y * 30.0);
  vB = aW.x * fl * (0.7 + 0.3 * uBright) * (1.0 - 0.7 * uFail) * min(1.0, px * px / (cl * cl) + 0.25);
}`;
const WIN_FRAG = /* glsl */ `
varying float vB; varying float vPx;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c);
  float a = exp(-r2 * 40.0) + 0.25 * exp(-r2 * 10.0);
  gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * a * vB, 1.0);
  ${OUTPUT_GLSL}
}`;

// Distant festival blooms for `clear` (Points). aF: dir xyz, bloom index ; position = bloom centre
const FW_VERT = /* glsl */ `
attribute vec4 aF; attribute float aS;
uniform float uClearT, uVpH;
varying float vB; varying float vT;
void main() {
  float age = uClearT - (0.8 + aF.w * 1.9);
  float on = step(0.0, age);
  age = max(age, 0.0);
  float R = 38.0 * (0.75 + 0.25 * aS);
  vec3 p = position + aF.xyz * R * (1.0 - exp(-age * 1.6)) - vec3(0.0, 4.0 * age * age * 0.25, 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = 2.6 * projectionMatrix[1][1] * 0.5 * uVpH / max(-mv.z, 0.1);
  gl_PointSize = clamp(px, 2.0, 24.0);
  vB = on * smoothstep(0.0, 0.35, age) * exp(-age * 0.55) * (0.6 + 0.4 * aS);
  vT = aS;
}`;
const FW_FRAG = /* glsl */ `
varying float vB; varying float vT;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = exp(-dot(c, c) * 22.0);
  vec3 col = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.86, 0.60), vT);
  gl_FragColor = vec4(col * a * vB, 1.0);
  ${OUTPUT_GLSL}
}`;

// ---------------------------------------------------------------------------------------------------------------
// Corridor guard: is a point outside the note corridor (with a margin) and outside the HUD panel spots?
// ---------------------------------------------------------------------------------------------------------------
function outsideCorridor(x, y, z, m = 0.6) {
  if (z > -90 && z < 2 + m) {
    const az = Math.abs(z);
    if (Math.abs(x) < 2.4 + 0.04 * az + m && y > 0.1 - m && y < 3.4 + 0.05 * az + m) return false;
    if (Math.abs(x) > 2.3 - m && Math.abs(x) < 4.6 + m && y > 0.7 - m && y < 2.4 + m && z < -5 + m && z > -8.5 - m) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------------------------------------------
// create()
// ---------------------------------------------------------------------------------------------------------------
/**
 * Build the Lantern Sky world.
 * @param {{renderer: THREE.WebGLRenderer, quality: 'high'|'low', palette: {left:number, right:number, accent:number}}} ctx
 * @returns {import('../core/types.js').Environment}
 */
export function create({ renderer, quality = 'high', palette } = {}) {
  const low = quality === 'low';
  const group = new THREE.Group();
  group.name = 'env-lantern';
  const R = rng(20261202);
  const noiseTex = bakeNoise(256);

  // shared uniforms (the same objects are referenced by every material)
  const U = {
    uTime: { value: 0 }, uFail: { value: 0 }, uClear: { value: 0 }, uHorizon: { value: 1 },
    uRise: { value: 0 }, uBright: { value: 1 }, uBeat: { value: 0 }, uVpH: { value: 1080 },
    uLantern: { value: 0.8 }, uWave: { value: 0 }, uWaveR: { value: 40 }, uWaveT: { value: 99 }, uClearT: { value: 0 },
    uMoonGlow: { value: 1 },
  };
  const vp = new THREE.Vector4();
  const setVp = (r) => { r.getCurrentViewport(vp); if (vp.w > 0) U.uVpH.value = vp.w; };

  // --- sky dome ------------------------------------------------------------------------------------------------
  const mt = new THREE.Vector3().crossVectors(MOON_D, new THREE.Vector3(0, 1, 0)).normalize();
  const mb = new THREE.Vector3().crossVectors(mt, MOON_D).normalize();
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { ...U, uMoonT: { value: mt }, uMoonB: { value: mb } },
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 64, 32), skyMat);
  sky.renderOrder = -100; sky.frustumCulled = false;
  group.add(sky);

  // --- stars ---------------------------------------------------------------------------------------------------
  {
    const n = low ? 450 : 900;
    const pos = new Float32Array(n * 3), st = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const y = Math.pow(R(), 0.7) * 0.97 + 0.03, a = R() * Math.PI * 2, rr = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * rr * 1600, y * 1600, Math.sin(a) * rr * 1600], i * 3);
      const big = R() < 0.06;
      st.set([big ? 2.6 + R() : 1.3 + R() * 0.9, big ? 0.9 : 0.15 + 0.4 * R(), R(), R()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aStar', new THREE.BufferAttribute(st, 4));
    const m = new THREE.ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m);
    pts.renderOrder = -99; pts.frustumCulled = false;
    group.add(pts);
  }

  // --- cloud sea (one opaque displaced polar grid) --------------------------------------------------------------
  {
    const NA = low ? 96 : 144, NR = low ? 44 : 64;
    const pos = new Float32Array((NR + 1) * NA * 3);
    for (let j = 0; j <= NR; j++) {
      const r = CLOUD_FAR * Math.pow(j / NR, 2.1);
      for (let i = 0; i < NA; i++) {
        const a = (i + (j % 2) * 0.5) / NA * Math.PI * 2;
        pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], (j * NA + i) * 3);
      }
    }
    const idx = [];
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
      const a = j * NA + i, b = j * NA + (i + 1) % NA, c = (j + 1) * NA + i, d = (j + 1) * NA + (i + 1) % NA;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG, side: THREE.DoubleSide,
      uniforms: { ...U, uNoise: { value: noiseTex } }, defines: low ? { LOW: 1 } : {},
    });
    const clouds = new THREE.Mesh(g, m);
    clouds.frustumCulled = false;
    group.add(clouds);
  }

  // --- peaks + floating islands (one merged mesh) --------------------------------------------------------------
  const wins = [];
  {
    const parts = [];
    const peaks = [ // yaw, dist, height above 0, radius
      [3, 2600, 150, 520], [-14, 2300, 210, 480], [24, 2900, 330, 700], [42, 2000, 260, 520], [70, 2500, 420, 760],
      [95, 1700, 230, 420], [150, 2400, 380, 640], [185, 2100, 300, 560], [215, 2600, 460, 820], [-100, 2300, 340, 640],
      [-75, 1500, 190, 380], [-28, 3100, 380, 760], [-150, 1900, 260, 500],
    ];
    peaks.forEach(([yaw, d, h, r], i) => {
      // each peak is a small group of spires: the main one and two lower shoulders
      const v = dirYP(yaw, 0), t = new THREE.Vector3(-v.z, 0, v.x);
      parts.push({ geo: peakGeo(v.x * d, v.z * d, h * 1.9, r * 0.75, i * 3.7 + 1, (R() - 0.5) * 0.6), k: 3 });
      for (const sd of [-1, 1]) {
        const o = sd * r * (0.45 + 0.35 * R()), dd = d + (R() - 0.3) * r * 0.8;
        parts.push({ geo: peakGeo(v.x * dd + t.x * o, v.z * dd + t.z * o, h * 1.9 * (0.35 + 0.35 * R()), r * (0.4 + 0.2 * R()), i * 5.3 + sd * 2, (R() - 0.5) * 0.8), k: 3 });
      }
    });
    const islands = [ // yaw, dist, top y, radius, kind
      [58, 105, 16, 13, 'pagoda'], [112, 215, 52, 24, 'temple'], [-74, 140, 6, 15, 'tower'],
      [-45, 330, 40, 22, 'moon'], [168, 250, 30, 19, 'grove'], [-140, 165, -4, 12, 'shrine'], [32, 420, 70, 18, 'grove'],
    ];
    islands.forEach(([yaw, d, y, rad, kind], ii) => {
      const v = dirYP(yaw, 0), x = v.x * d, z = v.z * d;
      parts.push({ geo: place(rockGeo(rad, rad * 1.6, ii * 5.1), x, y, z, 0, R() * 6), k: 0 });
      // satellite boulders
      for (let b = 0; b < 3; b++) {
        const a = R() * Math.PI * 2, br = rad * (0.15 + 0.15 * R());
        parts.push({ geo: place(rockGeo(br, br * 1.7, ii * 9 + b, 9), x + Math.cos(a) * rad * (1.4 + R() * 0.6), y - rad * (0.2 + R() * 0.6), z + Math.sin(a) * rad * (1.4 + R() * 0.6), 0, R() * 6), k: 0 });
      }
      const face = Math.atan2(-x, -z);   // turn buildings toward the player
      if (kind === 'pagoda') {
        pagoda(parts, wins, x, y, z, rad * 0.5, 5, rad * 0.42, face);
        torii(parts, x + rad * 0.55, y, z + rad * 0.35, rad * 0.32, face);
        for (let p = 0; p < 4; p++) pine(parts, x + (R() - 0.5) * rad * 1.3, y, z + (R() - 0.5) * rad * 1.3, rad * (0.35 + 0.2 * R()), R);
      } else if (kind === 'temple') {
        pagoda(parts, wins, x - rad * 0.3, y, z, rad * 0.42, 3, rad * 0.4, face);
        tower(parts, wins, x + rad * 0.4, y, z - rad * 0.2, rad * 0.14, rad * 1.5, face);
        for (let p = 0; p < 6; p++) pine(parts, x + (R() - 0.5) * rad * 1.5, y, z + (R() - 0.5) * rad * 1.5, rad * (0.25 + 0.2 * R()), R);
      } else if (kind === 'tower') {
        tower(parts, wins, x, y, z, rad * 0.16, rad * 2.2, face);
        for (let p = 0; p < 4; p++) pine(parts, x + (R() - 0.5) * rad * 1.4, y, z + (R() - 0.5) * rad * 1.4, rad * (0.35 + 0.2 * R()), R);
      } else if (kind === 'moon') {
        pagoda(parts, wins, x, y, z, rad * 0.42, 6, rad * 0.36, face);
        for (let p = 0; p < 3; p++) pine(parts, x + (R() - 0.5) * rad * 1.5, y, z + (R() - 0.5) * rad * 1.5, rad * (0.3 + 0.2 * R()), R);
      } else if (kind === 'shrine') {
        torii(parts, x, y, z, rad * 0.45, face);
        tower(parts, wins, x - rad * 0.3, y, z + rad * 0.3, rad * 0.25, rad * 0.5, face);
        for (let p = 0; p < 3; p++) pine(parts, x + (R() - 0.5) * rad * 1.4, y, z + (R() - 0.5) * rad * 1.4, rad * (0.4 + 0.2 * R()), R);
      } else {
        for (let p = 0; p < 7; p++) pine(parts, x + (R() - 0.5) * rad * 1.5, y, z + (R() - 0.5) * rad * 1.5, rad * (0.3 + 0.25 * R()), R);
        tower(parts, wins, x, y, z, rad * 0.12, rad * 0.8, face);
      }
    });
    // small drifting rocks around
    for (let i = 0; i < 14; i++) {
      const yaw = 30 + R() * 300, d = 60 + R() * 300;
      if (Math.abs(((yaw + 180) % 360) - 180) < 25) continue;
      const v = dirYP(yaw, 0), r = 1.5 + R() * 4;
      parts.push({ geo: place(rockGeo(r, r * 1.6, i * 2.3, 8), v.x * d, -10 + R() * 60, v.z * d, 0, R() * 6), k: 0 });
    }
    const g = mergeParts(parts);
    const m = new THREE.ShaderMaterial({ vertexShader: LAND_VERT, fragmentShader: LAND_FRAG, uniforms: U, side: THREE.DoubleSide });
    const land = new THREE.Mesh(g, m);
    land.frustumCulled = false;
    group.add(land);
  }
  {
    const pos = new Float32Array(wins.length * 3), w = new Float32Array(wins.length * 2);
    wins.forEach((p, i) => { pos.set([p[0], p[1], p[2]], i * 3); w.set([p[3] * (0.6 + 0.6 * R()), R()], i * 2); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aW', new THREE.BufferAttribute(w, 2));
    const m = new THREE.ShaderMaterial({ vertexShader: WIN_VERT, fragmentShader: WIN_FRAG, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false; pts.onBeforeRender = setVp;
    group.add(pts);
  }

  // --- lantern swarms (far + mid in one Points; the drop wave in another) ---------------------------------------
  const swarmMat = new THREE.ShaderMaterial({ vertexShader: SWARM_VERT, fragmentShader: SWARM_FRAG, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  function makeSwarm(list) {
    const n = list.length;
    const pos = new Float32Array(n * 3), P = new Float32Array(n * 4), Q = new Float32Array(n * 4);
    list.forEach((l, i) => { pos.set(l.pos, i * 3); P.set(l.P, i * 4); Q.set(l.Q, i * 4); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aP', new THREE.BufferAttribute(P, 4));
    g.setAttribute('aQ', new THREE.BufferAttribute(Q, 4));
    const pts = new THREE.Points(g, swarmMat);
    pts.frustumCulled = false; pts.onBeforeRender = setVp;
    group.add(pts);
    return pts;
  }
  /** a random azimuth away from the forward cone (deg, + = left), weighted to the sides */
  const sideYaw = (minOff) => {
    for (;;) {
      const a = (R() * 2 - 1) * 180;
      if (Math.abs(a) < minOff) continue;
      const w = 0.45 + 0.55 * Math.abs(Math.sin(a * Math.PI / 180));
      if (R() < w) return a;
    }
  };
  {
    const list = [];
    const nFar = low ? 1400 : 2800, nMid = low ? 220 : 450;
    const clusters = [];
    for (let c = 0; c < 11; c++) clusters.push([sideYaw(40), 320 + R() * 900]);
    const gauss = () => (R() + R() + R() - 1.5) / 1.5;
    for (let i = 0; i < nFar; i++) {
      let yaw, d;
      if (R() < 0.68) { const c = clusters[i % clusters.length]; yaw = c[0] + gauss() * 9; d = c[1] + gauss() * 160; if (Math.abs(yaw) < 28) yaw = Math.sign(yaw) * (28 + R() * 6); }
      else { yaw = sideYaw(28); d = 260 + Math.pow(R(), 0.8) * 1300; }
      const v = dirYP(yaw, 0);
      const yMin = -90 - d * 0.03, range = 120 + d * (0.45 + 0.5 * R());
      list.push({ pos: [v.x * d, yMin + R() * range, v.z * d], P: [R(), 1.4 + 2.6 * R(), 2.6 + 1.6 * R(), yMin], Q: [range, 4 + 8 * R(), R(), 0] });
    }
    for (let i = 0; i < nMid; i++) {
      let x, z, yaw, d;
      do { yaw = sideYaw(28); d = 28 + Math.pow(R(), 1.3) * 190; const v = dirYP(yaw, 0); x = v.x * d; z = v.z * d; } while (!outsideCorridor(x, 2, z, 3) || (Math.abs(x) < 9 && z > -95 && z < 3));
      const yMin = -50, range = 110 + d * 0.5;
      list.push({ pos: [x, yMin + R() * range, z], P: [R(), 0.5 + 1.1 * R(), 2.4 + 1.2 * R(), yMin], Q: [range, 0.8 + 1.5 * R(), R(), 0] });
    }
    makeSwarm(list);
  }
  let wavePts;
  {
    const list = [];
    const n = low ? 350 : 700;
    for (let i = 0; i < n; i++) {
      let x, z;
      do {
        const side = R() < 0.5 ? 1 : -1, yaw = side * (32 + R() * 118), d = 14 + Math.pow(R(), 1.2) * 110, v = dirYP(yaw, 0);
        x = v.x * d; z = v.z * d;
      } while (Math.abs(x) < 7.5 || !outsideCorridor(x, 2, z, 3));
      const y0 = -48 - R() * 30;
      list.push({ pos: [x, y0, z], P: [R(), 0.7 + 0.6 * R(), 2.6 + 1.4 * R(), y0], Q: [8 + 8 * R(), 1 + 2 * R(), R(), 1] });
    }
    wavePts = makeSwarm(list);
    wavePts.visible = false;
  }

  // --- near lanterns (detailed, CPU-placed) + their glows -------------------------------------------------------
  const NEAR = low ? 8 : 14;
  const near = [];
  for (let i = 0; i < NEAR; i++) {
    const behind = i >= NEAR - (low ? 2 : 4);
    const side = i % 2 ? 1 : -1;
    near.push({
      x: side * (9 + R() * 11), z: behind ? 6 + R() * 14 : 3 - R() * 19, y0: R(), speed: 0.35 + 0.35 * R(),
      s: 1.1 + 0.6 * R(), ph: R() * 6.28, sway: 0.3 + 0.4 * R(),
    });
  }
  const profile = [[0.30, 0], [0.35, 0.22], [0.40, 0.5], [0.42, 0.74], [0.39, 0.9], [0.27, 1.01], [0.1, 1.05], [0.0, 1.055]].map(([r, y]) => new THREE.Vector2(r, y - 0.5));
  const lantGeo = new THREE.LatheGeometry(profile, 12);
  const lantMat = new THREE.ShaderMaterial({ vertexShader: LANT_VERT, fragmentShader: LANT_FRAG, side: THREE.DoubleSide });
  const lantMesh = new THREE.InstancedMesh(lantGeo, lantMat, NEAR);
  const lantGlow = new THREE.InstancedBufferAttribute(new Float32Array(NEAR), 1);
  lantGeo.setAttribute('aGlow', lantGlow);
  lantMesh.frustumCulled = false;
  group.add(lantMesh);
  const glowGeo = new THREE.PlaneGeometry(1, 1);
  const glowAttr = new THREE.InstancedBufferAttribute(new Float32Array(NEAR * 4), 2);
  glowGeo.setAttribute('aG', glowAttr);
  const glowMat = new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: { map: { value: glowTexture() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const glowMesh = new THREE.InstancedMesh(glowGeo, glowMat, NEAR * 2);
  glowMesh.frustumCulled = false;
  group.add(glowMesh);

  // --- distant festival blooms (clear) ---------------------------------------------------------------------------
  let fw;
  {
    const blooms = [[62, 22, 520], [-110, 26, 600], [118, 30, 560], [-64, 34, 480], [160, 24, 650], [-150, 28, 600]];
    const per = low ? 60 : 120;
    const n = blooms.length * per;
    const pos = new Float32Array(n * 3), F = new Float32Array(n * 4), S = new Float32Array(n);
    blooms.forEach(([yaw, pitch, d], b) => {
      const c = dirYP(yaw, pitch).multiplyScalar(d);
      for (let k = 0; k < per; k++) {
        const i = b * per + k;
        const u = R() * 2 - 1, a = R() * Math.PI * 2, rr = Math.sqrt(1 - u * u);
        pos.set([c.x, c.y, c.z], i * 3);
        F.set([Math.cos(a) * rr, u, Math.sin(a) * rr, b], i * 4);
        S[i] = R();
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aF', new THREE.BufferAttribute(F, 4));
    g.setAttribute('aS', new THREE.BufferAttribute(S, 1));
    const m = new THREE.ShaderMaterial({ vertexShader: FW_VERT, fragmentShader: FW_FRAG, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    fw = new THREE.Points(g, m);
    fw.frustumCulled = false; fw.visible = false; fw.onBeforeRender = setVp;
    group.add(fw);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // state
  // ---------------------------------------------------------------------------------------------------------------
  const S = {
    energy: 0.5, mood: 0.5, build: 0, buildT: 0, dropAge: 99, beatAge: 9, beatAmp: 0, fail: 0, failT: 0, clear: 0, clearT: 0,
    clearAge: 0, waveT: 99, playing: false, comboT: 0, miss: 0, bass: 0, inten: 0.5,
  };
  const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Eu = new THREE.Euler(), Sc = new THREE.Vector3(), Ps = new THREE.Vector3();
  const smooth = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  function update(dt, frame) {
    const t = frame.time;
    S.playing = !!frame.playing;
    S.energy = smooth(S.energy, frame.playing ? (frame.energy ?? 0.5) : 0.25, 0.6, dt);
    S.build = smooth(S.build, S.buildT, 0.5, dt);
    S.fail = smooth(S.fail, S.failT, 0.8, dt);
    S.clear = smooth(S.clear, S.clearT, 0.7, dt);
    S.dropAge += dt; S.beatAge += dt; S.waveT += dt;
    S.bass = smooth(S.bass, S.playing ? (frame.bass ?? 0) : 0, 5, dt);
    S.inten = smooth(S.inten, frame.intensity ?? 0.5, 0.5, dt);
    S.comboT = Math.max(0, S.comboT - dt * 0.4); S.miss = Math.max(0, S.miss - dt * 1.5);
    if (S.clearT > 0) S.clearAge += dt;
    const drop = S.dropAge < 30 ? Math.min(1, S.dropAge / 1.0) ** 2 * (3 - 2 * Math.min(1, S.dropAge)) * Math.exp(-Math.max(0, S.dropAge - 1.0) / 3.5) : 0;
    const beatEnv = S.beatAge < 0.08 ? S.beatAge / 0.08 : Math.exp(-(S.beatAge - 0.08) * 3.5);
    const idle = S.playing ? 1 : 0.35;

    const rise = (S.playing ? 1 : 0.7) * (1 + 0.2 * S.inten + 0.3 * S.energy + 0.4 * S.build + 1.4 * drop) * (1 - 0.6 * S.fail);
    U.uTime.value = t;
    U.uRise.value += dt * rise;
    const bright = (0.5 + 0.35 * S.energy + 0.12 * S.mood + 0.35 * S.build + 0.9 * drop + 0.25 * S.clear + 0.15 * S.comboT + 0.15 * S.bass) * (1 - 0.3 * S.fail) * (1 - 0.12 * S.miss);
    U.uBright.value = bright;
    U.uBeat.value = Math.max(beatEnv * S.beatAmp, 0.6 * (frame.beatPulse ?? 0) * (S.playing ? 1 : 0)) * idle * (0.6 + 0.4 * S.energy);
    U.uFail.value = S.fail;
    U.uClear.value = S.clear;
    U.uHorizon.value = 1 + 0.08 * S.build + 0.18 * drop + 0.04 * U.uBeat.value + 0.1 * S.clear;
    U.uLantern.value = bright * (1 + 0.25 * U.uBeat.value);
    U.uWaveT.value = S.waveT;
    U.uWave.value = S.waveT < 16 ? Math.min(1, S.waveT / 1.2) * Math.exp(-Math.max(0, S.waveT - 3) / 4) : 0;
    U.uWaveR.value = 45;
    U.uClearT.value = S.clearAge;
    U.uMoonGlow.value = 1 + 0.06 * S.clear;
    wavePts.visible = S.waveT < 16;
    fw.visible = S.clearT > 0 && S.clearAge < 18;

    // near lanterns
    for (let i = 0; i < NEAR; i++) {
      const L = near[i];
      const range = 80, yMin = -42;
      const u = ((L.y0 + (L.speed * U.uRise.value) / range) % 1 + 1) % 1;
      const y = yMin + u * range;
      const fade = Math.min(1, u / 0.08) * (1 - Math.max(0, (u - 0.85) / 0.15));
      const x = L.x + Math.sin(t * 0.23 + L.ph) * L.sway, z = L.z + Math.cos(t * 0.19 + L.ph) * L.sway;
      const sc = L.s * (0.25 + 0.75 * fade);
      Eu.set(Math.sin(t * 0.5 + L.ph) * 0.06, t * 0.1 + L.ph, Math.cos(t * 0.43 + L.ph) * 0.06);
      M.compose(Ps.set(x, y, z), Qt.setFromEuler(Eu), Sc.set(sc, sc, sc));
      lantMesh.setMatrixAt(i, M);
      const fl = 0.86 + 0.08 * Math.sin(t * 5.3 + L.ph * 3) + 0.06 * Math.sin(t * 9.7 + L.ph * 7);
      const flk = S.clear > 0.01 ? fl + (1 - fl) * S.clear : fl;
      const gut = 1 - S.fail * (0.8 - 0.3 * Math.max(0, Math.sin(t * 2.6 + L.ph * 5)));
      const g = fade * (bright * flk * gut + 0.5 * U.uBeat.value * (1 - S.fail));
      lantGlow.array[i] = 0.25 + 0.75 * g;
      // halo around the lantern, flame core at its mouth
      M.compose(Ps.set(x, y + 0.05 * sc, z), Qt.identity(), Sc.setScalar(sc * 4.2));
      glowMesh.setMatrixAt(i * 2, M);
      M.compose(Ps.set(x, y - 0.38 * sc, z), Qt.identity(), Sc.setScalar(sc * 0.9));
      glowMesh.setMatrixAt(i * 2 + 1, M);
      glowAttr.array[i * 4] = 0.7 * g; glowAttr.array[i * 4 + 1] = 0;
      glowAttr.array[i * 4 + 2] = 0.9 * g; glowAttr.array[i * 4 + 3] = 1;
    }
    lantMesh.instanceMatrix.needsUpdate = true; lantGlow.needsUpdate = true;
    glowMesh.instanceMatrix.needsUpdate = true; glowAttr.needsUpdate = true;
  }

  function onEvent(ev) {
    switch (ev.type) {
      case 'beat': S.beatAge = 0; S.beatAmp = ev.downbeat ? 1 : 0.55; break;
      case 'section': S.buildT = ev.label === 'build' ? 1 : 0; S.mood = ev.energy ?? S.mood; break;
      case 'build': S.buildT = 1; break;
      case 'drop':
        S.buildT = 0;
        if (S.dropAge > 1.5) S.dropAge = 0;
        if (S.waveT > 7) S.waveT = 0;
        break;
      case 'accent': S.beatAge = 0; S.beatAmp = Math.min(1, 0.6 + 0.4 * (ev.strength ?? 1)); break;
      case 'combo': S.beatAge = 0; S.beatAmp = Math.max(S.beatAmp, 0.8); S.comboT = 1; break;
      case 'miss': S.miss = 1; break;
      case 'fail': S.failT = 1; break;
      case 'clear': if (S.clearT === 0) S.clearAge = 0; S.clearT = 1; break;
      case 'start': S.failT = 0; S.clearT = 0; S.clearAge = 0; S.buildT = 0; S.dropAge = 99; S.waveT = 99; break;
      default: break;
    }
  }

  let pal = palette;
  update(0, { time: 0, playing: false, energy: 0.3 });
  return {
    group,
    update,
    onEvent,
    setPalette(p) { pal = p || pal; },
    dispose() {
      disposeObject(group);
      noiseTex.dispose();
      group.clear();
    },
  };
}
