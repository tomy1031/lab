// courses/candy/clouds.js — the sea of clouds under the town: one sheet heaped up like cauliflower, single heaps that stand out of it
// (they give it depth when you drive past) and the light both share.
import * as THREE from 'three';
import { light, sunDirOf } from '../../track/sky.js';
import { kitTexture } from '../../track/kit/index.js';
import { SEA, rim } from './plan.js';
import { BOATS } from './harbour.js';
import { geo } from './stuff.js';

const LIGHT_GLSL = /* glsl */`
uniform vec3 cLit, cShade, cDeep, cSun, cSunDir;
vec3 cloudLight(vec3 n, vec3 v, float hollow) { // n: normal, v: from the eye, hollow: 0 in a fold … 1 on top
  float l = dot(n, cSunDir), lit = smoothstep(-0.65, 0.62, l); vec3 c = mix(cShade, cLit, lit * (0.55 + 0.45 * hollow)); c = mix(cDeep, c, 0.35 + 0.65 * smoothstep(0.05, 0.6, hollow));
  float into = pow(clamp(dot(v, cSunDir) * 0.5 + 0.5, 0.0, 1.0), 6.0), edge = pow(1.0 - clamp(-dot(n, v), 0.0, 1.0), 3.0); return c + cSun * into * (0.10 + 0.55 * edge * hollow);
}`;
const uniforms = (ctx, K) => { const look = ctx.scene.userData.look, C = (h, k = 1) => new THREE.Color(...light(h, k)); return { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: K.U.time, tB: { value: kitTexture('courses/candy/billow.webp', { srgb: false }) }, cLit: { value: C('#fff5ec', 1.24) }, cShade: { value: C('#d3bfe8', 0.95) }, cDeep: { value: C('#b796d6', 0.84) }, cSun: { value: C('#ffd9b0', 0.9) }, cSunDir: { value: sunDirOf(look) } }; };
const material = (ctx, K, vertexShader, fragmentShader, o = {}) => { const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, fog: true, uniforms: uniforms(ctx, K), ...o }); m.userData.linearOut = true; return m; };
const END = '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>';

const SEA_GLSL = /* glsl */`
uniform sampler2D tB; uniform float uT;
const vec2 W1 = vec2(0.0032, 0.0), W2 = vec2(0.0105, 0.0);
float heap(vec2 p) { return texture2D(tB, p * 0.0032 + uT * vec2(0.00018, 0.0001)).b * 15.0 + texture2D(tB, p.yx * 0.0105 - uT * vec2(0.0003, 0.0002)).b * 3.6; }`;
export function sea(ctx, K) {
  const b = ctx.track.bounds(), cx = (b.min.x + b.max.x) / 2 + 40, cz = (b.min.z + b.max.z) / 2, n = K.q0.fine ? 132 : 84, pos = [], idx = [], at = (i) => { const u = (i / n) * 2 - 1; return Math.sign(u) * (Math.abs(u) * 210 + Math.abs(u) ** 4 * 1500); };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(cx + at(i), SEA, cz + at(j));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, x = cx + at(i + 0.5), z = cz + at(j + 0.5); if (rim(x, z) < -40) continue; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } // nothing under the island
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere();
  const m = material(ctx, K, /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    ${SEA_GLSL} varying vec3 vP;
    void main() { vec3 p = position; p.y += heap(p.xz) - 9.0; vP = p; vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    ${SEA_GLSL} ${LIGHT_GLSL} varying vec3 vP;
    void main() {
      vec3 a = texture2D(tB, vP.xz * 0.0032 + uT * vec2(0.00018, 0.0001)).rgb, q = texture2D(tB, vP.zx * 0.0105 - uT * vec2(0.0003, 0.0002)).rgb, f = texture2D(tB, vP.xz * 0.034 + uT * 0.0006).rgb; float eye = length(vP - cameraPosition), near = 1.0 - smoothstep(90.0, 420.0, eye);
      vec2 d = (a.xy * 2.0 - 1.0) * 1.25 + (q.yx * 2.0 - 1.0) * 0.7 + (f.xy * 2.0 - 1.0) * 0.22 * near;
      vec3 n = normalize(vec3(d.x, 0.85, d.y)); float hollow = clamp(a.b * 0.75 + q.b * 0.45 - 0.08 + (f.b - 0.5) * 0.2 * near, 0.0, 1.0);
      gl_FragColor = vec4(cloudLight(n, normalize(vP - cameraPosition), hollow), 1.0);
      ${END}
    }`);
  const mesh = new THREE.Mesh(g, m); mesh.name = 'cloud-sea'; mesh.frustumCulled = false; mesh.renderOrder = -2; return K.add(mesh);
}
/** heaps: models of cloud, spots { x, y, z, s, ry }; soft: they fade out below y = SEA so they grow out of the sheet */
export function heaps(ctx, K, spots) {
  const m = material(ctx, K, /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    uniform float uT; attribute vec3 color; varying vec3 vN, vP, vO; varying float vA;
    void main() { mat4 I = instanceMatrix; vec3 p = (I * vec4(position, 1.0)).xyz, o = I[3].xyz; p.x += sin(uT * 0.05 + o.z) * 3.0; p.y += sin(uT * 0.21 + o.x) * 0.5; vN = normalize(mat3(I) * normal); vA = color.r; vP = p; vO = position * length(I[0].xyz); vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    uniform sampler2D tB; ${LIGHT_GLSL} varying vec3 vN, vP, vO; varying float vA;
    void main() { vec3 n = normalize(vN), w = abs(n); vec3 f = w.y > max(w.x, w.z) ? texture2D(tB, vO.xz * 0.05).rgb : w.x > w.z ? texture2D(tB, vO.zy * 0.05).rgb : texture2D(tB, vO.xy * 0.05).rgb;
      float near = 1.0 - smoothstep(60.0, 260.0, length(vP - cameraPosition)); vec2 d = (f.xy * 2.0 - 1.0) * 0.28 * near; n = normalize(n + (w.y > max(w.x, w.z) ? vec3(d.x, 0.0, d.y) : w.x > w.z ? vec3(0.0, d.y, d.x) : vec3(d.x, d.y, 0.0)));
      gl_FragColor = vec4(cloudLight(n, normalize(vP - cameraPosition), clamp(vA + (f.b - 0.5) * 0.25 * near, 0.0, 1.0)), 1.0);
      ${END}
    }`);
  for (const kind of [0, 1, 2]) K.place([geo('nature', 'heap' + kind), geo('nature', 'heap' + kind + '_far')], spots.filter((_, i) => i % 3 === kind), { to: [K.q0.fine ? 90 : 60, 1e4], mat: m, cast: false, receive: false, name: 'heap', keep: 60 });
}

export function buildClouds(ctx, K) {
  sea(ctx, K); const rng = K.rng, track = ctx.track, spots = [], put = (x, z, s, y = SEA - 2 + rng.next() * 3) => { if (rim(x, z) > 3 + s * 9 && track.distanceToCenter(x, z) > 18 + s * 11) spots.push({ x, y, z, s: [s * (0.9 + rng.next() * 0.4), s * (0.8 + rng.next() * 0.5), s], ry: rng.next() * 6.3 }); };
  for (let i = 0; i < 74; i++) { const a = rng.next() * 6.283, r = 210 + rng.next() ** 1.5 * 620; put(80 + Math.cos(a) * r * 1.1, 20 + Math.sin(a) * r, 1.4 + (r / 330) * (0.8 + rng.next() * 1.6)); }   // all round
  for (let k = Math.round(track.N * 0.49); k < track.N * 0.71; k += 6) for (const s of [-1, 1]) { const p = track.pointAt(k, s * (34 + rng.next() * 46)); put(p.x, p.z, 0.8 + rng.next() * 0.9); }                 // along the skyway
  for (const b of BOATS) spots.push({ x: b.x, z: b.z, y: b.y - 5.2, s: [0.62, 0.55, 0.62], ry: b.ry });                                                    // what a ship floats on
  heaps(ctx, K, K.q0.fine ? spots : spots.filter((_, i) => i % 5 < 3));
}
