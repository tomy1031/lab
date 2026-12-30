// courses/angkor/stone.js — one material for all the masonry of the course.
// The models carry no pictures, only a colour attribute (tools/blender/courses/angkor/stonework.py): r baked shade, g tone (0 = the
// dark of a doorway, 0.5 normal, 1 freshly restored), b which cell of stone.webp (blocks, carved, roof tiles, laterite, none).
// The rest is made here from the place on the model: 900 years of rain streaks, lichen, moss and rust-coloured patches.
import * as THREE from 'three';
import { patch, arrayTexture, kitTexture, PATHS } from '../../track/kit/core.js';

export const STONE = 'courses/angkor/stone.webp';
const cells = () => arrayTexture('angkor-stone', [0, 1, 2, 3].map((i) => ({ path: STONE, x: (i % 2) * 640, y: (i >> 1) * 640, w: 640, h: 640 })), 512, false);

/** what the night version (K.neon) adds: colours of the light low down and high up, and in the doorways */
const NEON = { low: '#19b8ff', high: '#d52bff', door: '#ff3f9a' };
/** base: colour of clean stone · black: rain crust · ochre: rust where it stays dry · moss, lichen: 0…1 · size: metres of one repeat */
export function stone(K, { base = '#a3988a', laterite = '#a5613f', black = 0.75, ochre = 0.3, moss = 0.35, lichen = 0.5, size = 4, side = THREE.FrontSide } = {}) {
  const fine = K.q0.fine, neon = K.neon ? { ...NEON, ...K.neon.stone } : null, key = `angkor|${base}|${laterite}|${black}|${ochre}|${moss}|${lichen}|${size}|${side}|${fine}`;
  if (K.mats.has(key)) return K.mats.get(key);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, side });
  m.defines = { ...m.defines, ...(fine ? { STONE_FINE: '' } : {}), ...(neon ? { STONE_NEON: '' } : {}) };
  patch(m, `angkor-stone|${fine}|${side}|${!!neon}`, {
    uniforms: { stTex: { value: cells() }, stNoise: { value: kitTexture(PATHS.noise, { srgb: false }) }, stBase: { value: new THREE.Color(base) }, stLat: { value: new THREE.Color(laterite) }, stAge: { value: new THREE.Vector4(black, ochre, moss, lichen) }, stSize: { value: 1 / size },
      ...(neon ? { stTime: K.U.time, stLow: { value: new THREE.Color(neon.low) }, stHigh: { value: new THREE.Color(neon.high) }, stDoor: { value: new THREE.Color(neon.door) } } : {}) },
    vertex: [
      ['#include <common>', 'attribute vec4 color; varying vec3 stC; varying vec3 stP; varying vec3 stN; varying float stY;'],
      ['#include <begin_vertex>', /* glsl */`
        { mat3 k3 = mat3(1.0); vec4 w4 = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          k3 = mat3(instanceMatrix); w4 = instanceMatrix * w4;
        #endif
        stC = color.rgb; stP = vec3(length(k3[0]), length(k3[1]), length(k3[2])) * position; stN = normal; stY = (modelMatrix * w4).y; }`],
    ],
    fragment: [
      ['#include <common>', /* glsl */`
        precision highp sampler2DArray;
        varying vec3 stC; varying vec3 stP; varying vec3 stN; varying float stY;
        uniform sampler2DArray stTex; uniform sampler2D stNoise; uniform vec3 stBase, stLat; uniform vec4 stAge; uniform float stSize;
        vec3 stRelief = vec3(0.0); float stDry = 0.0;
        #ifdef STONE_NEON
          uniform float stTime; uniform vec3 stLow, stHigh, stDoor; vec3 stLit = vec3(0.0);
        #endif`],
      ['#include <color_fragment>', /* glsl */`
        { vec3 N = normalize(stN), W = pow(abs(N), vec3(6.0)); W /= W.x + W.y + W.z; vec3 q = stP * stSize; float kind = floor(stC.b * 4.0 + 0.5), up = N.y;
          vec2 across = normalize(vec2(N.z, -N.x) + 1e-4); float u = dot(stP.xz, across); // metres along the wall, whichever way it looks
          vec3 d = vec3(0.5);
          if (kind > 1.5 && kind < 2.5) { d = texture(stTex, vec3(u * 0.25, -stP.y * 0.32, 2.0)).xyz; stRelief = vec3(d.xy * 2.0 - 1.0, 0.0); }
          else if (kind < 3.5) {
            vec3 a = texture(stTex, vec3(q.z, -q.y, kind)).xyz, b = texture(stTex, vec3(q.x, -q.y, kind)).xyz, c = texture(stTex, vec3(q.x, q.z, kind == 1.0 ? 0.0 : kind)).xyz;
            d = a * W.x + b * W.z + c * W.y; vec2 ra = a.xy * 2.0 - 1.0, rb = b.xy * 2.0 - 1.0, rc = c.xy * 2.0 - 1.0;
            stRelief = vec3(rb.x * sign(N.z) * W.z - ra.x * sign(N.x) * W.x, ra.y * W.x + rb.y * W.z, 0.0) + vec3(rc.x, -rc.y, 0.0) * W.y * 0.7; }
          vec3 g = texture2D(stNoise, vec2(u * 0.055 + up * 0.0, stP.y * 0.012 + dot(across, vec2(0.31, 0.17)))).rgb;                 // rain runs down
          vec3 h = texture2D(stNoise, stP.xz * 0.045 + stP.y * vec2(0.037, 0.051)).rgb, s = texture2D(stNoise, vec2(u, stP.y) * 0.23 + stP.xz * 0.05).rgb;
          vec3 c = mix(stBase, stLat, step(2.5, kind) * step(kind, 3.5)) * (0.42 + d.z * 1.16) * (0.85 + 0.3 * h.y);
          float shade = stC.r, open = clamp(shade * 1.25, 0.0, 1.0);
          stDry = clamp((1.0 - open) * 0.6 + smoothstep(0.52, 0.75, h.x) * 0.5 - max(up, 0.0), 0.0, 1.0);
          c = mix(c, c * vec3(1.32, 0.98, 0.62) + vec3(0.05, 0.02, 0.0), stDry * stAge.y);
          float rain = smoothstep(0.42, 0.68, g.x * 0.75 + g.y * 0.25 + max(up, 0.0) * 0.22 - stDry * 0.3);
          c = mix(c, c * vec3(0.33, 0.33, 0.35), rain * stAge.x * (1.0 - step(2.5, kind) * 0.45));
          float li = smoothstep(0.56, 0.66, s.x * 0.55 + s.y * 0.45) * smoothstep(0.45, 0.6, h.y * 0.6 + g.y * 0.4) * open;
          c = mix(c, vec3(0.50, 0.49, 0.42) * (0.6 + d.z * 0.8), li * stAge.w * 0.7);
          float mo = smoothstep(0.55, 0.8, s.x * 0.5 + h.x * 0.5 + max(up, 0.0) * 0.30 + (0.75 - d.z) * 0.25 + exp(-max(stY, 0.0) * 0.45) * 0.26);
          c = mix(c, vec3(0.105, 0.125, 0.035) * (0.6 + d.z), mo * stAge.z);
          c *= mix(0.05, 1.0, smoothstep(0.02, 0.24, stC.g)) * (0.55 + stC.g * 0.9);
          c = mix(c, vec3(0.45, 0.40, 0.33) * (0.6 + d.z * 0.7), smoothstep(0.8, 1.0, stC.g) * 0.8);                       // new stone
          diffuseColor.rgb *= c * mix(0.34, 1.05, shade);
          #ifdef STONE_NEON // light runs through the joints between the blocks, and stands in the doorways
            { float run = pow(0.5 + 0.5 * sin(stY * 0.55 - stTime * 1.3 + h.x * 9.0), 10.0), joint = smoothstep(0.34, 0.10, d.z) * step(kind, 3.5), door = 1.0 - smoothstep(0.03, 0.2, stC.g);
              stLit = mix(stLow, stHigh, smoothstep(0.0, 26.0, stY)) * joint * (0.05 + 1.5 * run) + stDoor * door * (0.55 + 0.45 * shade) * 0.8; }
          #endif
        }`],
      ...(fine ? [['#include <normal_fragment_maps>', /* glsl */`
        { vec3 U = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, R = cross(U, normal); float l = dot(R, R); if (l > 0.02) { R *= inversesqrt(l); normal = normalize(normal + (R * stRelief.x + cross(normal, R) * stRelief.y) * 0.9); } }`]] : []),
      ...(neon ? [['#include <emissivemap_fragment>', /* glsl */`
        { float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0); totalEmissiveRadiance += stLit + mix(stLow, stHigh, smoothstep(0.0, 26.0, stY)) * rim * 0.22; }`]] : []),
      ['#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(0.45, 1.0, stC.r); reflectedLight.indirectSpecular *= stC.r;'],
    ],
  });
  K.mats.set(key, m); return m;
}
