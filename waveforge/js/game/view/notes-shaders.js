// js/game/view/notes-shaders.js — the unlit materials of the notes and their effects (faked lighting only).
//   crystalMaterial : cut gemstone lit from inside (flat facets, fresnel rim, ray-traced core line, banding,
//                     glowing cracks, cut plane with a white-hot band and a molten inside, noise dissolve);
//                     `face` = the 刃晶 gem face: dark table with one big white direction wedge / ANY dot;
//                     face 3 / 4 = the 刃晶 cube: coloured forged body, bright bevels, the same mark on its +Z face
//   ringMaterial    : thin additive orbit rings      decalMaterial : flat glyphs (shot sigil + timing ring, punch marks)
//   glowMaterial    : ONE camera-facing batch for every halo, flash, streak, comet tail and bead ribbon
//   sparkMaterial   : GPU sparks (birth time + velocity in the vertex shader, streaked along their velocity)
//   debrisMaterial  : GPU chunks / shards (birth, velocity, spin in the vertex shader)
//   wallMaterial    : translucent crimson slab with a hexagon pattern and bright edges
import * as THREE from 'three';
import { NOISE_GLSL, OUTPUT_GLSL } from '../../gfx/common.js';

const CRYSTAL_VS = /* glsl */ `
attribute vec4 aColor;   // rgb (linear), brightness
attribute vec4 aParams;  // x flash (to white), y dissolve 0..1, z seed, w cut-band on
attribute vec4 aPlane;   // object-space cut plane (n, d); n = 0 → no cut
uniform float uTime;
uniform float uGlitch;
varying vec3 vObj;
varying vec3 vEyeObj;
varying vec3 vN;
varying vec3 vView;
varying vec4 vColor;
varying vec4 vParams;
varying vec4 vPlane;
void main() {
  vec3 p = position;
  if (uGlitch > 0.0) {
    float sl = floor(p.y * 4.0 + aParams.z * 7.0);
    float h = fract(sin(sl * 12.9898 + floor(uTime * 13.0) * 78.233) * 43758.5453);
    p.x += step(0.78, h) * (h - 0.89) * 1.2 * uGlitch;
  }
  mat4 m = modelMatrix * instanceMatrix;
  vec4 wp = m * vec4(p, 1.0);
  vEyeObj = (inverse(m) * vec4(cameraPosition, 1.0)).xyz;
  vObj = p;
  vec4 mv = viewMatrix * wp;
  vView = mv.xyz;
  vN = normalize(mat3(viewMatrix) * mat3(m) * normal);
  vColor = aColor; vParams = aParams; vPlane = aPlane;
  gl_Position = projectionMatrix * mv;
}`;

const CRYSTAL_FS = /* glsl */ `
uniform float uTime;
uniform vec3 uCoreA;     // core segment (object space)
uniform vec3 uCoreB;
uniform float uCoreW;    // core width
uniform vec4 uGrad;      // x lo, y hi (object y) dark → colour; z tip lo, w tip hi (white-hot tip); grad lo == hi → off
uniform float uTip;      // tip strength
uniform float uCrack;    // glowing cracks
uniform float uDark;     // 1 = dark body (mine) — colour lives in the rim and core only
uniform float uGloss;    // smooth orb: softer bands
uniform vec3 uMolten;
uniform float uFace;     // 1 = 刃晶 face with a direction wedge (+Y), 2 = face with a "no direction" dot (ANY); 3 / 4 = the same on a cube
uniform float uTableZ;   // object z of the flat table that carries the mark
uniform float uBevel;    // cube: width of the bevel band (object units, the cube is ±1)
varying vec3 vObj;
varying vec3 vEyeObj;
varying vec3 vN;
varying vec3 vView;
varying vec4 vColor;
varying vec4 vParams;
varying vec4 vPlane;
${NOISE_GLSL}
// signed distance (approx.) to a convex triangle a b c (counter-clockwise), < 0 inside
float sdTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = normalize(b - a), e1 = normalize(c - b), e2 = normalize(a - c);
  float d0 = (p.x - a.x) * e0.y - (p.y - a.y) * e0.x;
  float d1 = (p.x - b.x) * e1.y - (p.y - b.y) * e1.x;
  float d2 = (p.x - c.x) * e2.y - (p.y - c.y) * e2.x;
  return max(d0, max(d1, d2));
}
float raySegDist(vec3 p, vec3 d, vec3 a, vec3 b) {
  vec3 e = b - a; vec3 w = p - a;
  float ee = dot(e, e), de = dot(d, e), we = dot(w, e), dw = dot(d, w);
  float u = clamp((we - de * dw) / max(ee - de * de, 1e-5), 0.0, 1.0);
  vec3 q = a + e * u;
  float t = max(dot(q - p, d), 0.0);
  return length(p + d * t - q);
}
void main() {
  float cutS = 1.0;
  if (dot(vPlane.xyz, vPlane.xyz) > 0.25) {
    cutS = dot(vObj, vPlane.xyz) - vPlane.w;
    if (cutS < 0.0) discard;
  }
  float burn = 0.0;
  if (vParams.y > 0.001) {
    float nz = wfNoise3(vObj * 4.5 + vParams.z * 17.0);
    float th = vParams.y * 1.08 - 0.04;
    if (nz < th) discard;
    burn = 1.0 - smoothstep(th, th + 0.1, nz);
  }
  vec3 base = vColor.rgb;
  float bright = vColor.a;
  vec3 n = normalize(vN);
  bool front = gl_FrontFacing;
  if (!front) n = -n;
  vec3 v = normalize(-vView);
  float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.5);
  vec3 L = normalize(vec3(-0.45, 0.8, 0.5));
  float lam = 0.5 + 0.5 * dot(n, L);
  float band = floor(lam * 4.0) / 4.0;
  lam = mix(mix(band, lam, 0.55), lam, uGloss);
  float grad = uGrad.y > uGrad.x ? smoothstep(uGrad.x, uGrad.y, vObj.y) : 1.0;
  // core line seen through the body: closest approach of the view ray inside to the core segment
  vec3 rd = normalize(vObj - vEyeObj);
  float cd = raySegDist(vObj, rd, uCoreA, uCoreB);
  float core = exp(-cd * cd / (uCoreW * uCoreW));
  float shimmer = 0.88 + 0.12 * sin(uTime * 5.0 + vParams.z * 31.0 + vObj.y * 3.0);
  vec3 col = base * (0.1 + 0.62 * lam) * mix(0.22, 1.0, grad);
  col += base * fres * 1.5 + vec3(fres * fres * 0.5);
  col += mix(base, vec3(1.0), 0.6) * core * 1.3 * shimmer;
  if (uTip > 0.0) col += mix(base, vec3(1.0), 0.75) * smoothstep(uGrad.z, uGrad.w, vObj.y) * uTip;
  col += base * 0.06 * sin(vObj.y * 26.0 + vObj.x * 9.0);  // subtle internal banding
  if (uCrack > 0.0) {
    float nzc = wfNoise3(vObj * 3.2 + vParams.z * 5.0);
    float vein = 1.0 - smoothstep(0.0, 0.045, abs(nzc - 0.5));
    col = mix(col * 0.45, base * 2.2 + vec3(0.6), vein * uCrack * (0.7 + 0.3 * shimmer));
  }
  if (uFace > 2.5) {
    // 刃晶 cube: a forged crystal block — saturated colour from dark (back, below) to full (front), bright bevels,
    // a faint glow inside; the +Z face carries ONE white-hot mark with a dark outline (wedge + entry bar, or a dot)
    vec3 a = abs(vObj);
    float amx = max(a.x, max(a.y, a.z)), amn = min(a.x, min(a.y, a.z));
    float mid = a.x + a.y + a.z - amx - amn;                       // ≥ 1 − bevel on an edge band
    float edge = smoothstep(1.0 - uBevel - 0.08, 1.0 - uBevel + 0.005, mid);
    float depth = smoothstep(-1.0, 1.0, vObj.z) * (0.75 + 0.25 * smoothstep(-1.0, 1.0, vObj.y));
    col = base * (0.1 + 0.55 * lam) * mix(0.22, 1.15, depth) * shimmer;
    col += base * fres * 1.1 + vec3(fres * fres * 0.25);
    col += mix(base, vec3(1.0), 0.5) * core * 0.55 * shimmer;
    if (vObj.z > 1.0 - 0.004) {
      vec2 q = vObj.xy;
      float sq = max(a.x, a.y);
      // dark heart → full colour towards the bevel, a thin bright inlay line just inside it
      col = base * (0.2 + 0.85 * smoothstep(0.1, 0.9, sq) + 0.05 * sin(uTime * 2.3 + vParams.z * 20.0 + q.y * 2.0)) * shimmer;
      float inlay = 1.0 - smoothstep(0.0, fwidth(sq) * 1.5 + 0.012, abs(sq - 0.8));
      col += mix(base, vec3(1.0), 0.45) * inlay * 0.6;
      col += mix(base, vec3(1.0), 0.6) * edge * 1.5;
      float m;
      if (uFace < 3.5) {
        float tri = sdTri(q, vec2(-0.42, -0.46), vec2(0.42, -0.46), vec2(0.0, 0.8));
        vec2 bq = abs(q - vec2(0.0, -0.68)) - vec2(0.42, 0.09);
        m = min(tri, length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0));
      } else {
        m = length(q) - 0.44;                                     // big dot: "any direction"
      }
      float aa = fwidth(m) * 0.75 + 1e-4;
      float ink = 1.0 - smoothstep(-aa, aa, m);
      float rim = 1.0 - smoothstep(0.1 - aa, 0.1 + aa, m);
      col = mix(col, vec3(0.012, 0.01, 0.018), rim);
      col = mix(col, mix(vec3(1.0, 0.98, 0.94), base, 0.08) * 1.25, ink);
    } else {
      col += mix(base, vec3(1.0), 0.55) * edge * (0.9 + 0.6 * depth);
    }
  } else if (uFace > 0.0) {
    // forged gem face: saturated coloured bevel frame, the table a dark field with ONE big white-hot mark
    col = base * (0.42 + 0.55 * lam) * shimmer + base * fres * 1.2 + vec3(fres * fres * 0.25);
    if (vObj.z > uTableZ - 0.004) {
      vec2 q = vObj.xy;
      float m, aa;
      vec3 field = base * (0.2 + 0.06 * sin(uTime * 2.3 + vParams.z * 20.0 + q.y * 2.0));
      if (uFace < 1.5) {
        // solid notched wedge pointing +Y (where the weapon must travel), and a bar on the entry edge
        // tall isosceles (apex ≈ 42°) so the point can't be mistaken for a base corner when the note is rolled
        // ONE white-hot mark: a tall solid wedge (apex ≈ 36°) whose sharp point leads, and a broad bar across the
        // entry side. Together they read as one arrow even when they blur into a single blob (mass at the tail).
        float tri = sdTri(q, vec2(-0.4, -0.27), vec2(0.4, -0.27), vec2(0.0, 0.94));
        vec2 bq = abs(q - vec2(0.0, -0.5)) - vec2(0.4, 0.085);
        float bar = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0);
        m = min(tri, bar);
        aa = fwidth(m) * 0.75 + 1e-4;
      } else {
        m = length(q) - 0.36;                                     // big dot: "any direction"
        aa = fwidth(m) * 0.75 + 1e-4;
        field += mix(base, vec3(1.0), 0.3) * (1.0 - smoothstep(-aa, aa, abs(length(q) - 0.6) - 0.045)) * 0.9;
      }
      float ink = 1.0 - smoothstep(-aa, aa, m);                   // the mark itself
      float rim = 1.0 - smoothstep(0.11 - aa, 0.11 + aa, m);       // its dark outline
      col = mix(field, vec3(0.01, 0.008, 0.015), rim);
      col = mix(col, mix(vec3(1.0, 0.98, 0.94), base, 0.08) * 1.25, ink);
    }
  }
  if (uDark > 0.0) {
    vec3 body = vec3(0.025, 0.012, 0.03) + vec3(0.06, 0.05, 0.08) * band;
    col = mix(col, body + base * (fres * 2.2 + core * 1.4 * shimmer), uDark);
  }
  col *= bright;
  if (!front) col = mix(uMolten, vec3(1.0), 0.25) * 1.6 + base * 0.4;                 // molten inside of a cut half
  if (vParams.w > 0.0) col += mix(vec3(1.0), uMolten, 0.25) * (1.0 - smoothstep(0.0, 0.05, cutS)) * 3.0 * vParams.w;
  col += mix(base, vec3(1.0, 0.8, 0.5), 0.5) * burn * 2.0 * step(0.0, vParams.w);
  col = mix(col, vec3(1.0), clamp(vParams.x, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

/**
 * Crystal material. One instance per shape family (same program, own uniforms).
 * @param {object} o {coreA, coreB, coreW, grad:[lo,hi,tipLo,tipHi], tip, crack, dark, gloss, glitch, face, tableZ, bevel} + shared uTime
 */
export function crystalMaterial(uTime, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uGlitch: { value: o.glitch || 0 },
      uCoreA: { value: new THREE.Vector3(...(o.coreA || [0, 0, 0])) },
      uCoreB: { value: new THREE.Vector3(...(o.coreB || [0, 0, 0])) },
      uCoreW: { value: o.coreW || 0.3 },
      uGrad: { value: new THREE.Vector4(...(o.grad || [0, 0, 0, 0])) },
      uTip: { value: o.tip || 0 },
      uCrack: { value: o.crack || 0 },
      uDark: { value: o.dark || 0 },
      uGloss: { value: o.gloss || 0 },
      uMolten: { value: new THREE.Color(1.0, 0.45, 0.12) },
      uFace: { value: o.face || 0 },
      uTableZ: { value: o.tableZ || 0 },
      uBevel: { value: o.bevel || 0 },
    },
    vertexShader: CRYSTAL_VS,
    fragmentShader: CRYSTAL_FS,
    side: THREE.DoubleSide,
  });
}

/** Thin additive ring with a bright arc that orbits around it. Instance attr aColor (rgb, intensity), aRing (speed, phase). */
export function ringMaterial(uTime) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime },
    vertexShader: /* glsl */ `
      attribute vec4 aColor; attribute vec2 aRing;
      uniform float uTime;
      varying vec3 vC;
      void main() {
        float a = atan(position.y, position.x);
        float s = 0.5 + 0.5 * cos(a - uTime * aRing.x - aRing.y);
        vC = aColor.rgb * aColor.a * (0.45 + 1.4 * pow(s, 6.0));
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      void main() { gl_FragColor = vec4(vC, 1.0); ${OUTPUT_GLSL} }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
}

const STREAK_GLSL = /* glsl */ `
vec3 billboard(vec3 c, vec3 axisWorld, float w, vec2 q) {
  vec3 ax = mat3(modelViewMatrix) * axisWorld;
  float al = length(ax);
  if (al < 1e-5) return c + vec3(q * w, 0.0);
  vec3 cr = cross(c, ax);   // keeps the quad front-facing
  float cl = length(cr);
  vec3 side = cl > 1e-7 ? cr / cl : vec3(1.0, 0.0, 0.0);
  return c + ax * q.y + side * (w * q.x);
}`;

/**
 * Glow batch: one quad per instance, facing the camera in view space (correct per eye).
 * aPos (centre xyz, half width), aCol (rgb × intensity, shape 0 blob | 1 ring | 2 comet streak | 3 even streak), aAxis (half length vector).
 */
export function glowMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec4 aPos; attribute vec4 aCol; attribute vec3 aAxis;
      varying vec2 vQ; varying vec4 vCol;
      ${STREAK_GLSL}
      void main() {
        vec2 q = position.xy * 2.0;
        vec3 c = (modelViewMatrix * vec4(aPos.xyz, 1.0)).xyz;
        vec3 axis = aAxis;
        if (dot(axis, axis) > 0.0) axis += normalize(axis) * aPos.w * 0.5;   // soft caps
        vQ = q; vCol = aCol;
        gl_Position = projectionMatrix * vec4(billboard(c, axis, aPos.w, q), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ; varying vec4 vCol;
      void main() {
        float d = length(vQ);
        float a;
        if (vCol.w < 0.5) a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.6, 1.0, d));
        else if (vCol.w < 1.5) { float r = (d - 0.85) / 0.05; a = exp(-r * r) * (1.0 - smoothstep(0.9, 1.0, d)); }
        else {
          float across = exp(-vQ.x * vQ.x * 4.5) * (1.0 - smoothstep(0.6, 1.0, abs(vQ.x)));
          float along = vCol.w < 2.5 ? pow(clamp(0.5 + 0.5 * vQ.y, 0.0, 1.0), 1.6) * (1.0 - smoothstep(0.8, 1.0, vQ.y))
                                     : 1.0 - smoothstep(0.55, 1.0, abs(vQ.y));
          a = across * along;
        }
        gl_FragColor = vec4(vCol.rgb * a, 1.0);
        ${OUTPUT_GLSL}
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
}

/** GPU sparks: aA (origin, birth), aB (velocity, life), aC (rgb, size), aD (gravity, drag). */
export function sparkMaterial(uTime) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime },
    vertexShader: /* glsl */ `
      attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec2 aD;
      uniform float uTime;
      varying vec2 vQ; varying vec3 vCol;
      ${STREAK_GLSL}
      void main() {
        float t = uTime - aA.w;
        if (t < 0.0 || t > aB.w) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vCol = vec3(0.0); vQ = vec2(0.0); return; }
        float u = t / aB.w;
        float k = max(aD.y, 0.01);
        float ek = exp(-k * t);
        vec3 p = aA.xyz + aB.xyz * (1.0 - ek) / k + vec3(0.0, 0.5 * aD.x * t * t, 0.0);
        vec3 vel = aB.xyz * ek + vec3(0.0, aD.x * t, 0.0);
        vec3 c = (modelViewMatrix * vec4(p, 1.0)).xyz;
        float w = aC.w * (1.0 - 0.6 * u);
        vec3 ax = vel * 0.018;
        ax += (dot(ax, ax) > 1e-8 ? normalize(ax) : vec3(0.0, 1.0, 0.0)) * w;
        vec2 q = position.xy * 2.0;
        vQ = q;
        float f = 1.0 - u;
        vCol = aC.rgb * f * f * (1.0 + 1.5 * f * f);
        gl_Position = projectionMatrix * vec4(billboard(c, ax, w, q), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ; varying vec3 vCol;
      void main() {
        float a = exp(-vQ.x * vQ.x * 3.5) * (1.0 - vQ.y * vQ.y);
        gl_FragColor = vec4(vCol * a + vec3(a * a * a) * dot(vCol, vec3(0.25)), 1.0);
        ${OUTPUT_GLSL}
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
}

/** GPU debris: aA (origin, birth), aB (velocity, life), aC (rgb, size), aD (spin axis, spin rate), aE (gravity, hot, flat, 0). */
export function debrisMaterial(uTime) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime },
    vertexShader: /* glsl */ `
      attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aD; attribute vec4 aE;
      uniform float uTime;
      varying vec3 vCol; varying vec3 vN; varying vec3 vView; varying float vHot;
      vec3 rot(vec3 p, vec3 ax, float a) { float c = cos(a), s = sin(a); return p * c + cross(ax, p) * s + ax * dot(ax, p) * (1.0 - c); }
      void main() {
        float t = uTime - aA.w;
        if (t < 0.0 || t > aB.w) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vCol = vec3(0.0); vN = vec3(0.0, 0.0, 1.0); vView = vec3(0.0, 0.0, -1.0); vHot = 0.0; return; }
        float u = t / aB.w;
        vec3 ax = normalize(aD.xyz + vec3(1e-4));
        vec3 lp = position * vec3(1.0, 1.0, mix(1.0, 0.25, aE.z));
        float s = aC.w * (1.0 - smoothstep(0.5, 1.0, u));
        vec3 p = rot(lp, ax, aD.w * t) * s;
        vec3 wp = aA.xyz + aB.xyz * t + vec3(0.0, 0.5 * aE.x * t * t, 0.0) + p;
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        vView = mv.xyz;
        vN = normalize(mat3(modelViewMatrix) * rot(normal, ax, aD.w * t));
        vCol = aC.rgb;
        vHot = aE.y * (1.0 - u) * (1.0 - u);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol; varying vec3 vN; varying vec3 vView; varying float vHot;
      void main() {
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(-vView);
        float fres = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.0);
        float lam = 0.5 + 0.5 * dot(n, normalize(vec3(-0.45, 0.8, 0.5)));
        vec3 col = vCol * (0.15 + 0.7 * lam) + vCol * fres * 1.3;
        col = mix(col, vec3(1.0, 0.92, 0.75) * 1.4, vHot * 0.6) + vCol * vHot;
        gl_FragColor = vec4(col, 1.0);
        ${OUTPUT_GLSL}
      }`,
    side: THREE.DoubleSide,
  });
}

/** Flat glyphs facing the player. aColor (rgb, intensity), aDecal (type 0 sigil | 1 ◎ | 2 straight arrow, extent S, param, param2).
 * Premultiplied blend: the sigil is additive; the punch marks darken the orb's face and draw a bold outlined mark. */
export function decalMaterial(uTime) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime },
    vertexShader: /* glsl */ `
      attribute vec4 aColor; attribute vec4 aDecal;
      varying vec2 vP; varying vec4 vColor; varying vec4 vDecal;
      void main() {
        vP = position.xy * 2.0 * aDecal.y;
        vColor = aColor; vDecal = aDecal;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vP; varying vec4 vColor; varying vec4 vDecal;
      float stroke(float d, float w) { float aa = fwidth(d) * 1.2 + 1e-4; return 1.0 - smoothstep(w - aa, w + aa, d); }
      float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
      vec2 rot2(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
      float sdTriAny(vec2 p, vec2 a, vec2 b, vec2 c) {   // approx. signed distance to a triangle (any winding)
        float o = sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
        vec2 e0 = normalize(b - a), e1 = normalize(c - b), e2 = normalize(a - c);
        float d0 = ((p.x - a.x) * e0.y - (p.y - a.y) * e0.x) * o;
        float d1 = ((p.x - b.x) * e1.y - (p.y - b.y) * e1.x) * o;
        float d2 = ((p.x - c.x) * e2.y - (p.y - c.y) * e2.x) * o;
        return max(d0, max(d1, d2));
      }
      float tri(vec2 p, float r) {   // distance to the outline of an equilateral triangle (inradius r)
        float d = -1e3;
        for (int k = 0; k < 3; k++) { float a = 1.5708 + float(k) * 2.0944; d = max(d, dot(p, vec2(cos(a), sin(a)))); }
        return abs(d - r);
      }
      void main() {
        vec2 p = vP;
        float r = length(p);
        vec3 c = vColor.rgb;
        vec3 col = vec3(0.0);
        float type = vDecal.x;
        if (type < 0.5) {
          // 標的 sigil: rings, a turning hexagram, rune ticks, hot centre; plus the timing ring from timeToHit
          float tth = vDecal.z, rotA = vDecal.w;
          float urg = 1.0 - smoothstep(0.0, 0.15, tth);              // the last 150 ms
          float late = step(tth, 0.0);
          float g = stroke(abs(r - 1.0), 0.05) * 1.3 + stroke(abs(r - 0.8), 0.018) * 0.8;
          vec2 pr = rot2(p, rotA);
          g += stroke(tri(pr, 0.36), 0.022) + stroke(tri(rot2(pr, 3.14159), 0.36), 0.022);
          float ang = atan(p.y, p.x) - rotA * 1.6;
          float tick = stroke(abs(fract(ang / 6.28318 * 12.0) - 0.5) * r * 0.52, 0.012) * step(0.84, r) * step(r, 0.95);
          g += tick * 0.9;
          float hub = exp(-r * r * 18.0);
          col = c * g * (1.0 + urg * 1.2) + mix(c, vec3(1.0), 0.6) * hub * 1.2 + c * 0.08 * (1.0 - smoothstep(0.7, 1.0, r));
          col = mix(col, col + vec3(g) * 0.8, urg);
          float rr = 1.0 + max(tth, 0.0) * 1.35;
          float rw = mix(0.035, 0.12, urg);
          float ring = stroke(abs(r - rr), rw) * (1.0 + late * (0.5 + 0.5 * sin(uTime * 40.0)));
          col += mix(c * 1.2, vec3(1.3), urg) * ring * (0.8 + urg * 1.5);
        } else {
          // punch marks: a darkened face on the orb, ONE bold white mark with a dark outline (premultiplied blend)
          float m;
          if (type < 1.5) {
            m = min(abs(r - 0.6) - 0.12, r - 0.27);                  // ◎ straight punch: thick ring + big dot
          } else {
            // straight arrow (hook E / W, uppercut N, any direction): a thick shaft and a big solid head pointing to +x,
            // turned to the direction the fist must travel
            vec2 q = rot2(p, -vDecal.w);
            float shaft = sdSeg(q, vec2(-0.64, 0.0), vec2(0.06, 0.0)) - 0.13;
            float head = sdTriAny(q, vec2(0.70, 0.0), vec2(0.02, 0.42), vec2(0.02, -0.42));
            m = min(shaft, head);
          }
          float aa = fwidth(m) * 0.75 + 1e-4;
          float ink = 1.0 - smoothstep(-aa, aa, m);
          float rim = 1.0 - smoothstep(0.1 - aa, 0.1 + aa, m);
          float disc = 1.0 - smoothstep(0.9, 0.96, r);
          float alpha = max(disc * 0.55, rim * 0.92);
          col = mix(vec3(1.0, 0.97, 0.92), c, 0.08) * 1.2 * ink;
          gl_FragColor = vec4(col * vColor.a, alpha * vColor.a);
          ${OUTPUT_GLSL}
          return;
        }
        gl_FragColor = vec4(col * vColor.a, 0.0);   // alpha 0 = purely additive (premultiplied blend)
        ${OUTPUT_GLSL}
      }`,
    // premultiplied: rgb is added, alpha darkens what is behind (the sigil uses alpha 0 → additive glow)
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    transparent: true, depthWrite: false,
  });
}

/** Barrier slab: unit box scaled by instanceMatrix. aWall (fade, seed, 0, 0). */
export function wallMaterial(uTime, hazard) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime, uColor: { value: hazard } },
    vertexShader: /* glsl */ `
      attribute vec4 aWall;
      varying vec3 vL; varying vec3 vSize; varying float vFade;
      void main() {
        vL = position;
        vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vFade = aWall.x;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor;
      varying vec3 vL; varying vec3 vSize; varying float vFade;
      float hexLine(vec2 p) {
        vec2 r = vec2(1.0, 1.7320508), h = r * 0.5;
        vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
        vec2 g = dot(a, a) < dot(b, b) ? a : b;
        vec2 q = abs(g);
        float d = max(q.x * 0.5 + q.y * 0.8660254, q.x);
        float e = 0.5 - d;
        float aa = fwidth(e) + 1e-4;
        return 1.0 - smoothstep(0.03, 0.03 + aa * 1.5, e);
      }
      void main() {
        vec3 e = (0.5 - abs(vL)) * vSize;
        float mn = min(e.x, min(e.y, e.z)), mx = max(e.x, max(e.y, e.z));
        float ed = e.x + e.y + e.z - mn - mx;
        float edge = exp(-ed * 30.0);
        vec2 fp = e.x <= mn ? vL.zy * vSize.zy : (e.y <= mn ? vL.xz * vSize.xz : vL.xy * vSize.xy);
        float hx = hexLine(fp * 5.0);
        float scan = 0.5 + 0.5 * sin(fp.y * 3.0 - uTime * 2.5);
        vec3 col = uColor * (0.18 + hx * (0.35 + 0.45 * scan) + edge * 2.2) + vec3(edge * 0.6);
        float a = clamp(0.16 + hx * 0.3 + edge, 0.0, 1.0) * vFade;
        gl_FragColor = vec4(col, a);
        ${OUTPUT_GLSL}
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}
