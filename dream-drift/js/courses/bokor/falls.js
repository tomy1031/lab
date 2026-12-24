// courses/bokor/falls.js — Popokvil, "the swirling clouds": tea-coloured water that breaks white over two ledges of sandstone
import * as THREE from 'three';
import { open, kitTexture } from '../../track/kit/index.js';
import { light } from '../../track/sky.js';
import { landmark } from './stone.js';
import { sm } from './place.js';

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec2 aE; varying vec2 vU, vE; varying float vN;
void main() { vU = uv; vE = aE; vec3 n = normalize(normalMatrix * normal); vN = 0.5 + 0.5 * n.y; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D tN; uniform float uT; uniform vec3 uLit, uShade; varying vec2 vU, vE; varying float vN;
void main() { // vU: metres across, metres down the water's way; vE: how much water runs here, how fast it falls (0 stream, 1 free fall)
  float v = mix(1.6, 5.2, vE.y), w = texture2D(tN, vec2(vU.x * 0.021, 0.3)).r - 0.5; vec2 p = vec2(vU.x + w * 1.4 * sin(vU.y * 0.4), vU.y - uT * v);
  float a = texture2D(tN, p * vec2(0.34, 0.032)).r, b = texture2D(tN, p * vec2(0.93, 0.075) + 0.37).g, c = texture2D(tN, vec2(vU.x * 0.16 + 0.2, vU.y * 0.015)).b, s = a * 0.6 + b * 0.4;
  float core = vE.x * 1.3 - 0.24 + (c - 0.5) * 0.9, body = smoothstep(0.32, 0.72, s * 0.62 + core), white = smoothstep(0.38, 0.74, s + vE.y * 0.14 - (1.0 - vE.x) * 0.12);
  float al = body * mix(0.62, 0.95, white) * smoothstep(0.0, 0.16, vE.x); if (al < 0.01) discard;
  vec3 col = mix(vec3(0.33, 0.27, 0.17), vec3(1.0), white); col *= uShade * (0.62 + 0.5 * vN) + uLit * (0.34 + 0.3 * white);
  gl_FragColor = vec4(col, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function popokvil(ctx, P, mat) {
  const K = open(ctx), v = P.fall, look = ctx.scene.userData.look, at = { x: v.x, y: v.y, z: v.z, ry: v.ry };
  landmark(K, mat, 'falls', at, { far: null });
  // the way of the water, from the forest over both ledges into the pool: [z, y] and how freely it falls
  const way = [[-24, 15.9, 0], [-16, 15.75, 0], [-13.5, 15.6, 0.15], [-12.35, 15.35, 0.5], [-11.7, 14.2, 1], [-11.0, 11.5, 1], [-9.9, 8.6, 1], [-8.7, 6.95, 0.6], [-6.4, 6.78, 0.05], [-3.4, 6.7, 0.1], [-2.0, 6.5, 0.5], [-1.2, 5.4, 1], [-0.3, 3.0, 1], [0.7, 0.7, 1], [1.4, -0.35, 0.8], [3.6, -0.52, 0.2]];
  const pos = [], uv = [], e = [], idx = [], nx = 46, W = 34, ny = way.length; let run = 0;
  for (let j = 0; j < ny; j++) {
    const [z, y, f] = way[j]; if (j) run += Math.hypot(z - way[j - 1][0], y - way[j - 1][1]); const upper = z < -7 ? 1 : 0, side = f > 0.4 ? 1 : 0;
    for (let i = 0; i <= nx; i++) { const x = (i / nx - 0.5) * W, ax = Math.abs(x + (upper ? 1.5 : -0.6)), bump = Math.sin(x * 1.7 + j) * 0.12 + Math.sin(x * 0.63 + 2) * 0.35, wide = upper ? 9 : 11.5; pos.push(x, y + (f < 0.3 ? 0.06 : 0), z + bump * side + Math.max(0, Math.abs(x) - 8.5) * 0.36 * side + 0.5 * f); uv.push(x, run); e.push((1 - sm(wide * 0.45, wide * 1.15, ax)) * (j === 0 || j === ny - 1 ? 0.12 : 1), f); }
  }
  for (let j = 0; j + 1 < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tN: { value: kitTexture('tex/kit/noise.webp', { srgb: false }) }, uT: K.U.time, uLit: { value: new THREE.Color(...light(look.light.key[0], 1.0)) }, uShade: { value: new THREE.Color(...light('#c6d8e8', 0.8)) } } });
  m.userData.linearOut = true; const mesh = new THREE.Mesh(g, m); mesh.position.set(v.x, v.y, v.z); mesh.rotation.y = v.ry; mesh.name = 'bokor-falls'; mesh.renderOrder = 1; K.add(mesh);
  const c = Math.cos(v.ry), s = Math.sin(v.ry), w = (x, z) => [v.x + x * c + z * s, v.z - x * s + z * c];
  K.water({ circle: [...w(0, 7.5), 17] }, { level: v.y - 0.5, kind: { shallow: '#9a8a5c', deep: '#4a4226', foam: '#fbf7ea', depth: 7, wave: 0.6, size: 5, speed: 1.4, foamy: 0.9, clear: 0.6, bank: ['#26371f', 0.3, 0.6] } });
  return { spray: [[-5, 3, 2.2], [5, 3.4, 2], [0, 5, 3], [-2, -6.5, 9.5], [4, 9, 3.5]].map(([x, z, y], i) => { const [X, Z] = w(x, z); return { x: X, y: v.y + y, z: Z, w: 13 + i * 2, h: 6 + (i % 2) * 2, cell: i % 4, a: 0.26, way: [w(0, 16)[0] - w(0, 0)[0], w(0, 16)[1] - w(0, 0)[1]], period: 9 + i * 2.1, cross: true }; }) };
}
