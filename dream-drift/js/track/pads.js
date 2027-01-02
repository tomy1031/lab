// track/pads.js — what the boost pads and the jump ramps look like. race/race.js decides where they are and what they do.
//   buildBoostPad(track, prog, d, course) → { object, update(dt) }
//   buildJumpRamp(track, prog, course)    → { object, update(dt) }
// rampLift(ds): height of the ramp above the road at ds metres past its foot, so the kart physics can follow it. The foot lies
// RAMP_FOOT metres from the point given to buildJumpRamp (negative: before it).
import * as THREE from 'three';
import { mod } from '../engine/util.js';
import { COURSE_LOOKS } from './road/looks.js';
import { block, curve, facets, g, kitMaterial, Kit, lathe, model, piece, stuff } from './road/sweep.js';

export const PAD_W = 4.2, PAD_L = 6;                          // boost pad: width and length in metres
export const RAMP_L = 5, RAMP_H = 0.7, RAMP_FOOT = -RAMP_L / 2; // jump ramp: length, height at its lip, where its foot lies
export const rampLift = (ds) => (ds <= 0 || ds >= RAMP_L ? 0 : RAMP_H * (ds / RAMP_L) ** 1.6);

const time = { value: 0 };
const tick = (dt) => { time.value = (time.value + dt) % 600; };

// light panels: a patch of road surface with its own little shader. aP = (across −1…1, along in metres), lit = strength
const PANEL_VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec2 aP; varying vec2 vP; varying vec3 vWN, vWP;
void main() {
  vP = aP; vWN = normalize(mat3(modelMatrix) * normal);
  #include <begin_vertex>
  #include <project_vertex>
  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #include <fog_vertex>
}`;
const PANEL_FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform float uT, uLen, uStep, uGain, uK; uniform vec3 uA, uB, uDeep; varying vec2 vP; varying vec3 vWN, vWP;
float soft(float a, float b, float x) { return smoothstep(a, b, x); }
void main() {
  float x = abs(vP.x), y = vP.y, w = fwidth(y) + 0.001;
  // chevrons running forwards: bright front edge, colour fading behind it
  float c = (y - uT * uGain + x * 1.15) / uStep, f = fract(c), aa = clamp(w / uStep * 1.5, 0.0, 0.5);
  float head = soft(0.5 - aa, 0.5 + aa * 0.2, f) * (1.0 - soft(1.0 - aa, 1.0, f));
  float core = soft(0.78, 0.95, f) * (1.0 - soft(1.0 - aa, 1.0, f)), blur = clamp(aa * 2.2, 0.0, 1.0);
  head = mix(head, 0.5, blur); core = mix(core, 0.18, blur);
  float along = clamp(y / uLen, 0.0, 1.0), side = 1.0 - soft(0.86, 0.98, x);
  vec3 a = mix(uA, uB, along), col = uDeep * (0.55 + 0.45 * side);
  col += a * head * side * uK + mix(a, vec3(1.0, 0.95, 0.75), 0.6) * core * side * uK * 0.8;
  col += a * 0.1 * side * (0.6 + 0.4 * sin(y * 1.4 - uT * 5.0));                        // light swelling under the glass
  // glass on top: the sky at grazing angles
  float fr = pow(1.0 - clamp(dot(normalize(cameraPosition - vWP), normalize(vWN)), 0.0, 1.0), 4.0);
  col += vec3(0.75, 0.85, 1.0) * fr * 0.16;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
function panelMaterial(a, b, deep, { len, step = 1.5, speed = 2.6, gain = 0.95 }) {
  const m = new THREE.ShaderMaterial({ vertexShader: PANEL_VERT, fragmentShader: PANEL_FRAG, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uDeep: { value: new THREE.Color(deep) }, uLen: { value: len }, uStep: { value: step }, uGain: { value: speed }, uK: { value: gain } } });
  m.uniforms.uT = time; m.userData.linearOut = true; // colours are linear already
  return m;
}

// a grid laid over the road: rows along, columns across; h(z) = height above the surface
function patch(tr, prog, d, w, from, len, rows, h, cols = 2) {
  const pos = [], nor = [], aP = [], idx = [], v = new THREE.Vector3(), a = new THREE.Vector3();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const z = (j / rows) * len, x = (i / cols) * 2 - 1, p = prog + (from + z) / tr.step, U = tr.U[mod(Math.round(p), tr.N)];
    tr.pointAt(p, d + (x * w) / 2, v); v.y += h(z); pos.push(v.x, v.y, v.z);
    const s = (h(Math.min(len, z + 0.05)) - h(Math.max(0, z - 0.05))) / 0.1, T = tr.T[mod(Math.round(p), tr.N)];
    a.copy(U).addScaledVector(T, -s).normalize(); nor.push(a.x, a.y, a.z); aP.push(x, z);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const o = j * (cols + 1) + i, q = o + cols + 1; idx.push(o, o + 1, q, o + 1, q + 1, q); }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 2)); G.setIndex(idx);
  return G;
}
function fromKit(kit, group, cast = true) {
  for (const { geometry, centre } of kit.geometries().values()) { const m = new THREE.Mesh(geometry, kitMaterial()); m.position.copy(centre); m.castShadow = cast; m.receiveShadow = true; group.add(m); }
}
// a Kit whose sweeps take metres past `from`: a short stretch of road in fine steps
class Strip extends Kit {
  // runs swept along z0…z1 (metres from prog), origin at lateral d; h(z) lifts the profile
  rail(runs, prog, side, d, z0, z1, n, h) {
    const tr = this.tr, b = this.buf(prog), mk = (z) => { const p = prog + z / tr.step, k = mod(Math.round(p), tr.N), P = tr.pointAt(p, d, new THREE.Vector3()), R = tr.R[k].clone().multiplyScalar(side); P.y += h(z); return { P, R, v: z, k: p, sc: 1 }; };
    const F = []; for (let i = 0; i <= n; i++) F.push(mk(z0 + ((z1 - z0) * i) / n));
    for (const run of runs) for (let i = 0; i < n; i++) {
      let A0 = -1, B0 = -1, ua = 0;
      run.p.forEach((q, j) => {
        if (j) ua += Math.hypot(q[0] - run.p[j - 1][0], q[1] - run.p[j - 1][1]);
        const A = this.pv(b, F[i], q, ua, run.s, 1), B = this.pv(b, F[i + 1], q, ua, run.s, 1);
        if (j) { if (side > 0) { b.tri(A0, A, B0); b.tri(A, B, B0); } else { b.tri(A0, B0, A); b.tri(A, B0, B); } }
        A0 = A; B0 = B;
      });
    }
    this.end(b, runs, F[0], side, -1); this.end(b, runs, F[n], side, 1);
  }
  end(b, runs, f, side, e) {
    const pts = runs.flatMap((r) => r.p), T = this.tr.T[mod(Math.round(f.k), this.tr.N)], s = runs[0].s; let cx = 0, cy = 0;
    for (const q of pts) { cx += q[0] / pts.length; cy += q[1] / pts.length; }
    const V = (x, y) => b.vert(f.P.x + f.R.x * x, f.P.y + f.R.y * x + y, f.P.z + f.R.z * x, T.x * e, 0, T.z * e, x, y, s), c = V(cx, cy); let a = V(pts[0][0], pts[0][1]); const first = a;
    for (let i = 1; i <= pts.length; i++) { const n = i < pts.length ? V(pts[i][0], pts[i][1]) : first; if (side * e < 0) b.tri(c, a, n); else b.tri(c, n, a); a = n; }
  }
}

export function buildBoostPad(tr, prog, d, course) {
  const look = COURSE_LOOKS[course?.id]?.pad || {}, a = look.a || '#ff6a12', b = look.b || '#ffd23c', group = new THREE.Group(); group.name = 'boost-pad';
  const W = PAD_W, L = PAD_L, z0 = -L / 2, kit = new Strip(tr, 1e9);
  const met = stuff('#e9edf2', { rough: 0.22, metal: 0.9, grain: 'metal', k: 0.4 }), dark = stuff('#2a2d36', { rough: 0.4, metal: 0.5 }), lamp = stuff(b, { glow: 3, rough: 0.3 });
  // frame: a low bevelled rim the wheels roll over, with a light line inside
  const rim = [...facets([[-0.02, 0.05], [0.0, 0.085]], lamp), ...curve([[0.0, 0.085], [0.05, 0.105], [0.17, 0.105], [0.24, 0.085], [0.34, 0.0]], met)];
  for (const s of [-1, 1]) {
    kit.rail(rim, prog, s, d + s * (W / 2 - 0.1), z0, -z0, 6, () => 0);
    // corner fins that show the pad from far away
    const F = model(piece(block(0.12, 0.5, 1.3, 0.05), met, [0.12, 0.2, 0], [0, 0, 0]), piece(block(0.03, 0.12, 1.0, 0.012), lamp, [0.045, 0.34, 0]), piece(block(0.14, 0.12, 1.45, 0.04), dark, [0.12, 0.06, 0]));
    for (const z of [z0 + 0.9, -z0 - 0.9]) kit.put(F, prog + z / tr.step, s, s * d + W / 2 + 0.1, { scale: [1, 0.8, 1], bank: true });
  }
  // cross bars at both ends
  for (const e of [-1, 1]) kit.put(model(piece(block(W + 0.3, 0.09, 0.2, 0.035), met, [0, 0.04, 0]), piece(block(W - 0.2, 0.03, 0.04, 0.01), lamp, [0, 0.085, e * 0.09])), prog + (e * (L / 2 - 0.02)) / tr.step, 1, d, { bank: true });
  fromKit(kit, group, false);
  const m = new THREE.Mesh(patch(tr, prog, d, W - 0.2, z0, L, 5, () => 0.055), panelMaterial(a, b, new THREE.Color(a).multiplyScalar(0.16), { len: L }));
  group.add(m);
  return { object: group, update: tick };
}

export function buildJumpRamp(tr, prog, course) {
  const look = COURSE_LOOKS[course?.id]?.ramp || {}, group = new THREE.Group(); group.name = 'jump-ramp';
  const k = mod(Math.floor(prog), tr.N), W = tr.HW[k] * 2 - 0.3, L = RAMP_L, z0 = RAMP_FOOT, lift = (z) => RAMP_H * (Math.max(0, z) / L) ** 1.6;
  const kit = new Strip(tr, 1e9), met = stuff(look.frame || '#eef1f6', { rough: 0.25, metal: 0.55, grain: 'metal', k: 0.4 }), dark = stuff('#262a35', { rough: 0.5, metal: 0.4, grain: 'metal' });
  const RAIN = look.colors || ['#ff4d6d', '#ff9f2e', '#ffe14a', '#4fe07a', '#36c5ff', '#9a6bff'], lamps = RAIN.map((c) => stuff(c, { glow: 2.4, rough: 0.3 }));
  // the running board: rainbow bands under glass with chevrons of light running up it
  const mat = panelMaterial('#ffffff', '#ffffff', '#101223', { len: L, step: 1.7, speed: 3.2 });
  mat.fragmentShader = mat.fragmentShader.replace('vec3 a = mix(uA, uB, along)', `float q = along * 5.999; int qi = int(q); float qf = smoothstep(0.42, 0.58, fract(q));
    vec3 a = mix(uR[qi], uR[min(qi + 1, 5)], qf); vec3 deepC = a * 0.2`).replace('col = uDeep * (0.55 + 0.45 * side)', 'col = deepC').replace('float x = abs(vP.x), y', 'float x3 = fract(vP.x * 1.5 + 0.5) * 2.0 - 1.0, x = abs(x3), y').replace('uniform vec3 uA', 'uniform vec3 uR[6]; uniform vec3 uA');
  mat.uniforms.uR = { value: RAIN.map((c) => new THREE.Color(c)) };
  group.add(new THREE.Mesh(patch(tr, prog, 0, W, z0, L, 12, (z) => lift(z) + 0.02, 6), mat));
  // under the lip: a dark back wall with a row of lamps
  const back = prog + (z0 + L) / tr.step, n = 9;
  kit.put(model(piece(block(W, RAMP_H - 0.02, 0.1, 0.02), dark, [0, RAMP_H / 2 - 0.01, 0.06]), piece(block(W + 0.1, 0.1, 0.2, 0.04), met, [0, RAMP_H - 0.02, 0.04]),
    ...Array.from({ length: n }, (_, i) => piece(block(0.7, 0.16, 0.05, 0.02), lamps[Math.min(i, n - 1 - i)], [((i + 0.5) / n - 0.5) * (W - 1), RAMP_H * 0.5, -0.0]))), back, 1, 0, { bank: true });
  for (const s of [-1, 1]) {
    // side walls that follow the curve of the ramp, a chrome rim and a light line on them
    const d = s * (W / 2);
    kit.rail([...facets([[-0.02, 0.02], [-0.02, 0.1]], lamps[4]), ...curve([[-0.02, 0.1], [0.02, 0.17], [0.12, 0.2], [0.24, 0.17], [0.28, 0.08]], met)], prog, s, d, z0, z0 + L, 12, lift);
    for (let i = 0; i < 12; i++) { // skirt under the rim down to the road
      const a = (i / 12) * L, b = ((i + 1) / 12) * L, B = kit.buf(prog), q = [a, b].map((z) => { const v = tr.pointAt(prog + (z0 + z) / tr.step, d + s * 0.24, new THREE.Vector3()); return [v, lift(z) + 0.1]; }), R = tr.R[k], N = [R.x * s, 0, R.z * s], S2 = i % 2 ? dark : stuff(RAIN[Math.min(5, Math.floor(i / 2))], { rough: 0.35 });
      const V = q.flatMap(([v, h]) => [B.vert(v.x, v.y - 0.05, v.z, ...N, 0, 0, S2), B.vert(v.x, v.y + h, v.z, ...N, 0, 1, S2)]);
      if (s > 0) { B.tri(V[0], V[2], V[1]); B.tri(V[1], V[2], V[3]); } else { B.tri(V[0], V[1], V[2]); B.tri(V[1], V[3], V[2]); }
    }
    // swept fins with a lamp on top: the ramp is seen from far off
    const paint = stuff(look.fin || '#ffffff', { rough: 0.25 }), fin = model(
      piece(block(0.5, 0.22, 1.7, 0.07), dark, [0.34, 0.08, 0]), piece(block(0.2, 1.25, 0.95, 0.07), paint, [0.34, 0.72, -0.05], [0.42, 0, 0]), piece(block(0.24, 0.9, 0.24, 0.05), dark, [0.34, 0.75, -0.42], [0.42, 0, 0]),
      ...[0, 1, 2].map((i) => piece(block(0.05, 0.15, 0.62, 0.02), lamps[i], [0.225, 0.52 + i * 0.27, 0.05 + i * 0.12], [0.42, 0, 0])), piece(block(0.05, 0.15, 0.62, 0.02), lamps[3], [0.455, 0.79, 0.17], [0.42, 0, 0]),
      piece(g('cyl', 0.1, 0.13, 0.2, 10), met, [0.34, 1.42, 0.42]), piece(g('sph', 0.19, 14, 10), lamps[1], [0.34, 1.6, 0.42]));
    kit.put(fin, prog + (z0 + L * 0.72) / tr.step, s, W / 2 + 0.12, { bank: true });
  }
  fromKit(kit, group);
  return { object: group, update: tick };
}
