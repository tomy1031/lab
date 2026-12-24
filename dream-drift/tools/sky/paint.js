// tools/sky/paint.js — paints the clouds of a course's sky (runs in the browser page that build.cjs opens).
// A slow ray-marcher: light is followed through real 3D cloud shapes (sun through the cloud, sky from above, ground from
// below), so tops glow, bases are grey-blue and edges are lined with light. Distances are kilometres.
//
//   await paint(id, { w, eyeScale })  → { w, h, data: Uint8Array rgb } with the light in the upper half and the cover in the lower
import * as THREE from 'three';
import { lookOf, setAir, sunDirOf, light, cloudFloor, SKY_GLSL } from '../../js/track/sky.js';
import { RECIPES } from './recipes.js';

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.getContext().getExtension('EXT_color_buffer_float');

// ---- 3D noise that repeats: r = soft lumps with billows, g = billows (three sizes), b = smaller billows, a = soft wisps
function noise3D(N = 96) {
  let s = 1234567;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const worley = (f) => { // distance to the nearest of one random point per cell, inverted: round bumps
    const P = Float32Array.from({ length: f * f * f * 3 }, rnd), out = new Float32Array(N * N * N);
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
      const u = (x + 0.5) / N * f, v = (y + 0.5) / N * f, w = (z + 0.5) / N * f, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w);
      let m = 9;
      for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const q = (((k + c + f) % f) * f + ((j + b + f) % f)) * f + ((i + a + f) % f);
        const dx = i + a + P[q * 3] - u, dy = j + b + P[q * 3 + 1] - v, dz = k + c + P[q * 3 + 2] - w, d = dx * dx + dy * dy + dz * dz;
        if (d < m) m = d;
      }
      out[o] = Math.max(0, 1 - Math.sqrt(m));
    }
    return out;
  };
  const value = (f) => {
    const G = Float32Array.from({ length: f * f * f }, rnd), out = new Float32Array(N * N * N), q = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
      const u = x / N * f, v = y / N * f, w = z / N * f, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w), a = q(u - i), b = q(v - j), c = q(w - k);
      const g = (di, dj, dk) => G[(((k + dk) % f) * f + ((j + dj) % f)) * f + ((i + di) % f)];
      const l = (p, r, t) => p + (r - p) * t;
      out[o] = l(l(l(g(0, 0, 0), g(1, 0, 0), a), l(g(0, 1, 0), g(1, 1, 0), a), b), l(l(g(0, 0, 1), g(1, 0, 1), a), l(g(0, 1, 1), g(1, 1, 1), a), b), c);
    }
    return out;
  };
  const w4 = worley(4), w8 = worley(8), w16 = worley(16), w24 = worley(24), v4 = value(4), v8 = value(8), v16 = value(16), v32 = value(32);
  const data = new Uint8Array(N * N * N * 4), c = (t) => Math.round(Math.min(1, Math.max(0, t)) * 255);
  for (let i = 0; i < N * N * N; i++) {
    const bill = w4[i] * 0.6 + w8[i] * 0.28 + w16[i] * 0.12, perl = v4[i] * 0.5 + v8[i] * 0.27 + v16[i] * 0.15 + v32[i] * 0.08;
    data[i * 4] = c(perl * 0.55 + bill * 0.6 - 0.08);
    data[i * 4 + 1] = c(bill * 1.15 - 0.05);
    data[i * 4 + 2] = c((w8[i] * 0.55 + w16[i] * 0.3 + w24[i] * 0.15) * 1.15 - 0.05);
    data[i * 4 + 3] = c((perl - 0.5) * 1.6 + 0.5);
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

const COMMON = /* glsl */`
precision highp sampler3D;
uniform sampler3D N3;
uniform vec4 uTile;          // offset and size of the tile in the picture (0..1)
uniform float uFloor, uJit;
uniform vec3 uSunCol, uSunDir, uAmb, uLow;
varying vec2 vUv;
${SKY_GLSL}
vec4 n3(vec3 p) { return texture(N3, p); }
float ign(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 dirOf(vec2 q) { float az = (q.x - 0.5) * 6.28318530718, el = mix(uFloor, 1.57079632, q.y); return vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * 3.14159265 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
vec4 h4(vec2 p) { vec4 q = fract(vec4(p.xyx, p.y) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
`;

const CLOUDS = /* glsl */`
${COMMON}
uniform float uEye, uMaxDist, uSteps;
uniform vec4 uHaze;                       // distance at which the air has swallowed two thirds, extra near the horizon, gain, silver
uniform vec4 uField[4 * NF];              // cumulus fields, 4 vec4 each (see recipes.js)
uniform vec4 uTowers[2 * NT];             // single big clouds
uniform vec4 uSheet[4 * NS];              // thin high layers
uniform float uSigma, uDark, uCrease;
uniform vec4 uClear;                      // a gap in the clouds: direction on the map, cos of its half width, depth
const float R = 6371.0;

float alt(vec3 p) { return uEye + p.y + dot(p.xz, p.xz) / (2.0 * R); }
float heap(vec3 q, float flat_) { // a heap with a flat base: 1 in the middle, 0 at the rim
  float y = q.y < 0.0 ? q.y * flat_ : q.y;
  return 1.0 - length(vec3(q.x, y, q.z));
}
// lumps grow with the size of the cloud: scale = about one third of its width
float lumps(vec3 p, float scale, float fine) {
  vec3 q = p / scale;
  q += (n3(q * 0.11 + 0.37).agr - 0.5) * 0.5;
  float d = (n3(q * 0.21).g - 0.52) * 1.0 + (n3(q * 0.53 + 0.21).g - 0.52) * 0.5;
  if (fine > 0.0) { // the smallest lumps only where a pixel can show them: far away they would be loose specks
    float len = length(p.xz);
    d += (n3(q * 1.3 + 0.7).b - 0.5) * 0.24 * clamp(34.0 * scale / len, 0.35, 1.0) + (n3(q * 3.1).b - 0.5) * 0.11 * clamp(14.0 * scale / len - 0.35, 0.0, 1.0);
  }
  return d;
}
float density(vec3 p, float fine) {
  float h = alt(p), best = 0.0;
  for (int k = 0; k < NF; k++) {
    vec4 A = uField[k * 4], B = uField[k * 4 + 1], C = uField[k * 4 + 2]; // A: base, height, cell size, share  B: width, lumpiness, sharpness, seed  C: near, far, keep clear of the zenith, cap softness
    float hn = (h - A.x) / A.y;
    if (hn < -0.15 || hn > 1.7) continue;
    float dist = length(p.xz);
    if (dist < C.x) continue;
    vec2 g = p.xz / A.z, id = floor(g);
    float m = -1.0, sz = 0.4;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = id + vec2(i, j);
      vec4 r = h4(c + B.w);
      float big = 0.5 + 0.27 * (sin(c.x * 0.71 + B.w + sin(c.y * 0.43)) + sin(c.y * 0.63 - c.x * 0.29 + B.w * 2.0)); // clouds gather in groups
      float s = r.z * 0.6 + big * 0.9 - (1.0 - A.w);
      if (s <= 0.0) continue;
      s = clamp(0.45 + s * 1.1, 0.0, 1.25);
      vec3 q = vec3((g - c - 0.15 - 0.7 * r.xy) / (B.x * s), (hn - 0.06) / s);
      float f = heap(q.xzy, 7.0);
      // two humps instead of one dome
      vec2 o = (r.xw - 0.5) * B.x * s * 1.1;
      f = max(f, heap(vec3(q.x - o.x / (B.x * s), q.z * 1.5, q.y - o.y / (B.x * s)) * 1.25, 7.0));
      if (f > m) { m = f; sz = s; }
    }
    if (uClear.w > 0.0) m -= uClear.w * smoothstep(uClear.z, uClear.z + (1.0 - uClear.z) * 0.6, dot(p.xz, uClear.xy) / max(dist, 0.01));
    if (m < -0.6) continue;
    float w = lumps(p, A.y * 0.9 * max(sz, 0.5), fine);
    float v = (m + w * B.y * smoothstep(-0.6, 0.1, m)) * B.z * smoothstep(-0.03, 0.05, hn);
    best = max(best, min(v, 1.0) * smoothstep(C.y, C.y * 0.75, dist));
  }
  for (int k = 0; k < NT; k++) {
    vec4 A = uTowers[k * 2], B = uTowers[k * 2 + 1]; // A: x, z, base, height  B: radius, lumpiness, lean, seed
    if (A.w <= 0.0) continue;
    float hn = (h - A.z) / A.w;
    if (hn < -0.05 || hn > 1.35) continue;
    vec2 c = p.xz - A.xy;
    if (dot(c, c) > B.x * B.x * 9.0) continue;
    // a growing thundercloud: a ring of heaps at the foot, a trunk of swelling heads leaning with the wind
    float f = -1.0, y = (h - A.z) / B.x, H = A.w / B.x;
    for (int i = 0; i < 10; i++) {
      float n = float(i);
      vec4 r = h4(vec2(n * 1.7 + 0.3, B.w * 7.1));
      vec3 o; float rad;
      if (i < 5) { float an = n * 1.2566 + r.x * 1.1 + B.w; rad = 0.44 + 0.24 * r.y; o = vec3(cos(an) * (0.45 + 0.5 * r.z), rad * (0.35 + 0.5 * r.w), sin(an) * (0.45 + 0.5 * r.z)); }
      else { float u = (n - 5.0) / 4.0; rad = mix(0.66, 0.44, u) * (0.88 + 0.3 * r.y); o = vec3((r.x - 0.5) * 0.5 + B.z * u * H, mix(0.55, max(0.6, H - rad), u), (r.z - 0.5) * 0.5 + B.z * u * H * 0.6); }
      f = max(f, 1.0 - length(vec3(c.x, y, c.y) / 1.0 / B.x * vec3(1.0, B.x, 1.0) - o) / rad);
    }
    if (f < -0.7) continue;
    float w = lumps(p + B.w * 3.7, B.x * 0.62, fine);
    best = max(best, min((f + w * B.y * smoothstep(-0.65, 0.05, f)) * 4.5, 1.0) * smoothstep(-0.01, 0.03, hn));
  }
  return best;
}
float toSun(vec3 p, vec3 l, float s0) {
  float t = 0.0, s = s0, sum = 0.0;
  for (int i = 0; i < 6; i++) { sum += density(p + l * (t + s * 0.5), 0.0) * s; t += s; s *= 1.75; }
  return sum;
}
vec3 lit(float tau, float c, vec3 sunCol, float silver) {
  // several rounds of scattering, each wider and softer than the one before (after Wrenninge)
  float L = 0.0, a = 1.0, b = 1.0, g = 1.0;
  for (int i = 0; i < 4; i++) {
    float ph = mix(hg(c, -0.18 * g), hg(c, 0.62 * g), 0.55) + silver * hg(c, 0.88 * g) * 0.35;
    L += a * ph * exp(-tau * b); a *= 0.62; b *= 0.32; g *= 0.55;
  }
  L *= 5.6; L /= 1.0 + max(L - 1.1, 0.0) * 0.45; // the lining in front of the sun shines, but does not burn
  return sunCol * L;
}
#if NS > 0
float sheet(vec2 pos, vec4 A, vec4 B, float k) {
  vec2 g = pos / A.y; float cs = cos(A.w), sn = sin(A.w); g = mat2(cs, -sn, sn, cs) * g; g.x *= A.z;
  vec2 w = n3(vec3(g * 0.31, 0.3 + k * 0.21)).ra - 0.5;
  g += w * 0.7;
  float broad = n3(vec3(g * 0.22 + 0.5, 0.13 + k * 0.3)).a;
  float fib = n3(vec3(g.x * 0.5, g.y * 0.9, 0.6)).a * 0.5 + n3(vec3(g.x * 1.1, g.y * 2.3, 0.2)).a * 0.28 + n3(vec3(g.x * 2.7, g.y * 6.1, 0.8)).a * 0.14 + n3(vec3(g.x * 6.0, g.y * 12.0, 0.4)).a * 0.08;
  float cel = n3(vec3(g * 0.55, 0.4)).g * 0.5 + n3(vec3(g * 1.3, 0.9)).g * 0.32 + n3(vec3(g * 2.6, 0.1)).b * 0.18;
  return mix(fib, cel, B.w) * 0.6 + broad * 0.7 - (1.05 - B.x);
}
#endif
void main() {
  vec2 q = uTile.xy + vUv * uTile.zw;
  vec3 d = dirOf(q);
  float c = dot(d, uSunDir), T = 1.0;
  vec3 C = vec3(0.0);
  float lo = 1e9, hi = -1e9;
  for (int k = 0; k < NF; k++) { lo = min(lo, uField[k * 4].x); hi = max(hi, uField[k * 4].x + uField[k * 4].y * 1.7); }
  for (int k = 0; k < NT; k++) if (uTowers[k * 2].w > 0.0) { lo = min(lo, uTowers[k * 2].z); hi = max(hi, uTowers[k * 2].z + uTowers[k * 2].w * 1.2); }
  // walk only where clouds can be
  float t = 0.05, t1 = uMaxDist;
  {
    float A = dot(d.xz, d.xz) / (2.0 * R), B = d.y;
    float a0 = uEye - lo, a1 = uEye - hi;
    #define ROOT(k, out_, sgn) { float D = B * B - 4.0 * A * (k); if (D > 0.0) out_ = (-B + sgn * sqrt(D)) / (2.0 * A); }
    if (uEye < lo) { float r = 1e9; ROOT(a0, r, 1.0) t = max(t, r); float r1 = 1e9; ROOT(a1, r1, 1.0) t1 = min(t1, r1); }
    else if (uEye > hi) { float r = 1e9; if (B < 0.0) ROOT(a1, r, -1.0) t = max(t, r); float r1 = 1e9; if (B < 0.0) ROOT(a0, r1, -1.0) t1 = min(t1, r1); }
  }
  float jit = fract(ign(gl_FragCoord.xy) + uJit), dist = 0.0, wsum = 0.0;
  bool inside = false;
  float dt = 0.0;
  if (t < t1) {
    for (int i = 0; i < STEPS; i++) {
      float fineStep = clamp(t * 0.0065, 0.018, 0.4) * uSteps, coarse = fineStep * 5.0;
      if (i == 0) t += coarse * jit;
      if (t > t1 || T < 0.012) break;
      vec3 p = d * t;
      if (!inside) {
        if (density(p, 0.0) > 0.0 || density(p, 1.0) > 0.0) { inside = true; t = max(t - coarse, 0.05); continue; }
        t += coarse; continue;
      }
      dt = fineStep;
      float n = density(p, 1.0);
      if (n <= 0.0) { wsum += 1.0; if (wsum > 6.0) { inside = false; wsum = 0.0; } t += dt * 1.4; continue; }
      wsum = 0.0;
      float a = 1.0 - exp(-n * uSigma * dt);
      float tau = toSun(p, uSunDir, 0.05 + 0.004 * t) * uSigma * 0.32;
      float hv = alt(p);
      // sky light: from above, blocked by the cloud over the point; from below the light of the ground
      float over = (density(p + vec3(0.0, 0.12, 0.0), 0.0) * 0.12 + density(p + vec3(0.0, 0.42, 0.0), 0.0) * 0.4) * uSigma * 0.10;
      vec3 S = lit(tau, c, uSunCol, uHaze.w) + mix(uLow * uDark, uAmb, exp(-over) * (0.55 + 0.45 * n3(p * 0.6).a));
      // crevices are a little darker: gives the lumps their roundness
      S *= mix(1.0 - uCrease, 1.0, clamp(1.0 + (lumps(p, 0.5, 0.0) - 0.15) * 1.6, 0.0, 1.0));
      float air = exp(-pow(t / uHaze.x, 1.3)) * exp(-t / uHaze.x * uHaze.y * exp(-max(d.y, 0.0) * 14.0));
      C += T * a * S * air; dist += T * a * (1.0 - air);
      T *= 1.0 - a;
      t += dt;
    }
  }
  float cover = 1.0 - T - dist; // what the air swallowed shows the plain sky, which the dome draws
  // thin high layers behind
  #if NS > 0
  for (int k = 0; k < NS; k++) {
    // A: height, scale, stretch, turn  B: cover, softness, strength, cells 0..1  D: light towards the sun rgb, haze  E: light away from it rgb, relief
    vec4 A = uSheet[k * 4], B = uSheet[k * 4 + 1], D = uSheet[k * 4 + 2], E = uSheet[k * 4 + 3];
    if (d.y < 0.002 || A.x <= 0.0) continue;
    float ts = (A.x - uEye) / (d.y + 0.012);
    vec2 pos = d.xz * ts;
    float v = sheet(pos, A, B, float(k));
    float a = smoothstep(0.0, B.y, v) * B.z;
    a *= exp(-ts / D.w) * smoothstep(0.002, 0.05, d.y);
    // lit from the side by a low sun: each lump has a bright flank towards it
    float slope = E.w > 0.0 ? clamp((v - sheet(pos + normalize(uSunDir.xz + 1e-4) * A.y * 0.10, A, B, float(k))) * 5.0, -1.0, 1.0) * E.w : 0.0;
    float thick = smoothstep(0.0, B.y * 2.2, v), cs = c * 0.5 + 0.5;
    vec3 L = mix(E.rgb, D.rgb, pow(cs, 2.5));
    vec3 S = L * (0.62 + 0.38 * (1.0 - thick) + slope * 0.55 + 1.6 * pow(cs, 24.0) * (1.0 - 0.5 * thick)) + mix(uAmb, uLow, thick) * 0.35;
    C += T * a * S; cover += T * a; T *= 1.0 - a;
  }
  #endif
  gl_FragColor = vec4(C * uHaze.z, clamp(cover, 0.0, 1.0));
}`;

const SPACE = /* glsl */`
${COMMON}
uniform vec3 uN1, uN2, uN3, uHot;
uniform vec4 uBand;   // normal of the galaxy's plane, width
float fb(vec3 p) { return n3(p).a * 0.52 + n3(p * 2.03 + 0.31).a * 0.26 + n3(p * 4.1 + 0.77).a * 0.13 + n3(p * 8.3).a * 0.09; }
void main() {
  vec2 q = uTile.xy + vUv * uTile.zw;
  vec3 d = dirOf(q);
  float jit = fract(ign(gl_FragCoord.xy) + uJit), T = 1.0;
  vec3 C = vec3(0.0);
  float b = dot(d, normalize(uBand.xyz));
  float band = exp(-b * b / (uBand.w * uBand.w));
  const int M = 44;
  for (int i = 0; i < M; i++) {
    float r = 0.55 + 1.5 * (float(i) + jit) / float(M);
    vec3 p = d * r;
    vec3 w = vec3(fb(p * 0.23), fb(p * 0.23 + 0.41), fb(p * 0.23 + 0.83)) - 0.5;
    float big = fb(p * 0.33 + w * 0.7 + 0.12), den = fb(p * 0.8 + w * 1.3), ridge = 1.0 - abs(fb(p * 1.25 + w * 1.7 + 0.5) * 2.0 - 1.0);
    float v = smoothstep(0.56, 0.9, big * 0.78 + den * 0.36 + band * 0.09);
    float fil = pow(ridge, 7.0);
    vec3 col = mix(uN1, uN2, smoothstep(0.38, 0.62, fb(p * 0.45 + 0.6)));
    col = mix(col, uN3, smoothstep(0.52, 0.72, fb(p * 0.6 + 0.23)) * 0.85);
    // glowing gas, brightest along thin fronts; dark dust in front of it
    C += T * (col * (v * v * 0.75 + v * fil * 2.4) + uHot * pow(v * den * 1.45, 6.0) * 1.2) * (3.0 / float(M));
    float dust = smoothstep(0.55, 0.74, fb(p * 0.7 + w * 1.9 + 0.9)) * (0.25 + 0.75 * v + band * 0.6);
    T *= exp(-dust * 5.5 / float(M));
  }
  // the faint river of far stars
  float gr = n3(d * 3.1).a * 0.6 + n3(d * 9.7).a * 0.4;
  C += T * band * (0.02 + 0.3 * pow(gr, 3.0)) * vec3(0.9, 0.82, 1.0);
  gl_FragColor = vec4(C, clamp((1.0 - T) * 0.85 + max(C.r, max(C.g, C.b)) * 0.25, 0.0, 1.0));
}`;

let noise = null;
const quadGeo = new THREE.PlaneGeometry(2, 2);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const vec4s = (rows) => rows.map((r) => new THREE.Vector4(...r));
const srgb = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);

window.paint = async (id, { w = 1024, spp = 1, onlyRow = null } = {}) => {
  noise ||= noise3D(w > 1500 ? 128 : 96);
  const look = lookOf({ id }), R = RECIPES[id], h = w / 4;
  setAir(look);
  const sun = R.sunDir ? new THREE.Vector3(...R.sunDir).normalize() : sunDirOf(look);
  const uniforms = {
    N3: { value: noise }, uTile: { value: new THREE.Vector4() }, uFloor: { value: cloudFloor(look) * Math.PI / 180 }, uJit: { value: 0 },
    uSunCol: { value: new THREE.Vector3(...light(R.sun || look.light.key[0])) }, uSunDir: { value: sun },
    uAmb: { value: new THREE.Vector3(...light(R.ambient)) }, uLow: { value: new THREE.Vector3(...light(R.below)) },
  };
  let frag, defines = {};
  if (R.space) {
    frag = SPACE;
    Object.assign(uniforms, { uN1: { value: new THREE.Vector3(...light(R.space.a)) }, uN2: { value: new THREE.Vector3(...light(R.space.b)) }, uN3: { value: new THREE.Vector3(...light(R.space.c)) }, uHot: { value: new THREE.Vector3(...light(R.space.hot)) }, uBand: { value: new THREE.Vector4(...R.space.band) } });
  } else {
    frag = CLOUDS;
    const F = R.fields || [], T = R.towers || [], S = R.sheets || [];
    defines = { NF: Math.max(1, F.length), NT: Math.max(1, T.length), NS: S.length, STEPS: R.steps ?? 300 };
    const pad = (a, n) => (a.length ? a : Array.from({ length: n }, () => [0, 0, 0, 0]));
    const rad = Math.PI / 180;
    Object.assign(uniforms, {
      uEye: { value: R.eye ?? 0.03 }, uMaxDist: { value: R.maxDist ?? 90 }, uSteps: { value: R.stepScale ?? 1 },
      uHaze: { value: new THREE.Vector4(R.haze ?? 45, R.hazeLow ?? 1.2, 1 / (look.clouds.gain ?? 1), R.silver ?? 1) },
      uSigma: { value: R.sigma ?? 22 }, uDark: { value: R.dark ?? 1 }, uCrease: { value: R.crease ?? 0.25 },
      uClear: { value: new THREE.Vector4(...(R.clear ? [sun.x / Math.hypot(sun.x, sun.z), sun.z / Math.hypot(sun.x, sun.z), Math.cos(R.clear[0] * rad), R.clear[1]] : [1, 0, 1, 0])) },
      uField: { value: vec4s(F.length ? F.flatMap((f) => [[f.base, f.height, f.cell, f.share], [f.width ?? 0.62, f.lumps ?? 0.9, f.sharp ?? 3.5, f.seed ?? 1], [f.near ?? 0, f.far ?? 200, 0, 0], [0, 0, 0, 0]]) : [[50, 0.01, 1, 0], [1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]) },
      uTowers: { value: vec4s(pad(T.flatMap((t) => [[Math.cos(t.az * rad) * t.dist, Math.sin(t.az * rad) * t.dist, t.base ?? 0.9, t.height], [t.radius, t.lumps ?? 0.95, t.lean ?? 0.12, t.seed ?? 1]]), 2)) },
      uSheet: { value: vec4s(S.flatMap((s) => [[s.height, s.scale, s.stretch ?? 0.35, (s.turn ?? 20) * rad], [s.cover, s.soft ?? 0.3, s.strength ?? 0.8, s.cells ?? 0], [...light(s.light), s.haze ?? 120], [...light(s.away ?? s.light), s.relief ?? 0]])) },
    });
    if (!S.length) delete uniforms.uSheet;
  }
  const mat = new THREE.ShaderMaterial({ uniforms, defines, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: frag, depthTest: false, depthWrite: false });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(quadGeo, mat)); scene.children[0].frustumCulled = false;
  const TW = Math.min(256, w), TH = 128, rt = new THREE.WebGLRenderTarget(TW, TH, { type: THREE.FloatType, depthBuffer: false });
  const acc = new Float32Array(w * h * 4), buf = new Float32Array(TW * TH * 4), t0 = performance.now();
  for (let s = 0; s < spp; s++) for (let y = 0; y < h; y += TH) for (let x = 0; x < w; x += TW) {
    uniforms.uTile.value.set(x / w, y / h, TW / w, TH / h);
    uniforms.uJit.value = s / spp;
    renderer.setRenderTarget(rt); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, TW, TH, buf);
    for (let j = 0; j < TH && y + j < h; j++) for (let i = 0; i < TW; i++) for (let c = 0; c < 4; c++) acc[((y + j) * w + x + i) * 4 + c] += buf[(j * TW + i) * 4 + c] / spp;
    if (x === 0) await new Promise((r) => setTimeout(r, 0));
  }
  // rows go top down in a picture; light above, cover below
  const out = new Uint8Array(w * h * 2 * 3);
  let peak = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 3, p = ((h + y) * w + x) * 3;
    for (let c = 0; c < 3; c++) { const v = acc[i + c]; if (v > peak) peak = v; out[o + c] = Math.round(srgb(v) * 255); }
    out[p] = out[p + 1] = out[p + 2] = Math.round(srgb(acc[i + 3]) * 255);
  }
  rt.dispose(); mat.dispose();
  let bin = '';
  for (let i = 0; i < out.length; i += 32768) bin += String.fromCharCode.apply(null, out.subarray(i, i + 32768));
  return { w, h: h * 2, ms: Math.round(performance.now() - t0), peak, b64: btoa(bin) };
};
// how it looks in the game: the dome with this picture (or the published one), from several directions
let viewer = null;
window.view = async (id, url, { yaws = [0, 90, 180, 270], pitch = 9, fov = 68, w = 640, h = 360 } = {}) => {
  const { makeSky } = await import('../../js/track/sky.js');
  const { setGrade } = await import('../../js/engine/post.js');
  viewer ||= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  viewer.toneMapping = THREE.CustomToneMapping;
  viewer.setSize(w * 2, h * Math.ceil(yaws.length / 2)); viewer.autoClear = false;
  const look = lookOf({ id }); setAir(look); setGrade(look.picture);
  let im = null;
  if (url && look.clouds) { im = new Image(); im.src = url; await im.decode(); }
  const sky = makeSky(look, im), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, w / h, 0.3, 2400);
  sky.userData.update(0, 20); sc.add(sky);
  viewer.setScissorTest(true);
  yaws.forEach((y, i) => { // yaw: degrees from +x towards +z, like the azimuths in recipes.js
    const a = y * Math.PI / 180, p = (Array.isArray(pitch) ? pitch[i] : pitch) * Math.PI / 180, X = (i % 2) * w, Y = (Math.ceil(yaws.length / 2) - 1 - Math.floor(i / 2)) * h;
    viewer.setViewport(X, Y, w, h); viewer.setScissor(X, Y, w, h);
    cam.lookAt(Math.cos(a) * Math.cos(p), Math.sin(p), Math.sin(a) * Math.cos(p)); cam.updateMatrixWorld();
    viewer.render(sc, cam);
  });
  return viewer.domElement.toDataURL('image/png').split(',')[1];
};
window.ready = true;
