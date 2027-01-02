// courses/forest/pond.js — the pond of light: lotus lamps that open as karts go by, stone lanterns on their piers, and at the end
// of the straight the falls, lit from behind
import * as THREE from 'three';
import { Shape, kitTexture, shapeDist, solidMaterial } from '../../track/kit/index.js';
import { hero, beside } from './hero.js';
import { waking, LAP as LAPS } from './wake.js';
import { FALLS, POND, LAP, PAL } from './plan.js';

const FALL_V = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec2 aE; varying vec2 vU, vE;
void main() { vU = uv; vE = aE; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`, FALL_F = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D tN; uniform float uT; varying vec2 vU, vE;
void main() { // vU: metres across, seconds on the way (so it can run fast here and slowly there without tearing); vE: how much water, how free it falls
  vec2 p = vec2(vU.x + sin(vU.y * 2.1 + vU.x) * 0.25, vU.y - uT); float a = texture2D(tN, p * vec2(0.30, 0.17)).r, b = texture2D(tN, p * vec2(0.85, 0.36) + 0.37).g, c = texture2D(tN, vec2(vU.x * 0.13, vU.y * 0.08 - uT * 0.03)).b, s = a * 0.6 + b * 0.4;
  float body = smoothstep(0.24, 0.66, s * 0.6 + vE.x * 1.25 - 0.28 + (c - 0.5) * 0.7), white = smoothstep(0.40, 0.70, s + (1.0 - vE.y) * 0.24), al = body * mix(0.55, 0.96, white) * smoothstep(0.0, 0.2, vE.x); if (al < 0.01) discard;
  float lit = smoothstep(0.1, 0.9, vE.x); vec3 col = mix(vec3(0.05, 0.42, 0.52), vec3(0.78, 1.0, 1.0), white) * (0.72 + 0.7 * lit) + vec3(0.0, 0.10, 0.12) * (1.0 - vE.y); // the light stands behind it: brightest in the middle
  gl_FragColor = vec4(col, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function falls(K) {
  const y0 = POND.level, y1 = FALLS.top - y0, way = [[-18, y1 + 0.35, 0], [-6, y1 + 0.3, 0], [0.2, y1 + 0.15, 0.3], [1.0, y1 - 0.8, 0.8], [1.5, y1 - 4, 1], [1.7, 18, 1], [1.8, 13, 1], [2.1, 11.4, 0.6], [3.2, 11.0, 0.2], [3.9, 10.2, 0.8], [4.3, 7, 1], [4.5, 3, 1], [4.8, 0.4, 0.9], [7.5, 0.1, 0.1]];
  const pos = [], uv = [], e = [], idx = [], nx = 36, W = FALLS.w; let run = 0;
  way.forEach(([z, y, f], j) => { if (j) run += Math.hypot(z - way[j - 1][0], y - way[j - 1][1]) / (2.2 + 4.6 * (f + way[j - 1][2]) / 2); for (let i = 0; i <= nx; i++) { const x = (i / nx - 0.5) * W, k = Math.abs(x) / (W / 2); pos.push(x * (y > 12 ? 0.86 : 1), y, z + (f > 0.3 ? Math.sin(x * 1.3 + j * 0.7) * 0.22 + Math.sin(x * 0.45) * 0.4 : 0) - k * k * 1.2 * f); uv.push(x, run); e.push(Math.max(0, 1 - k ** 4) * (j === 0 || j === way.length - 1 ? 0.1 : 1), f); } });
  for (let j = 0; j + 1 < way.length; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FALL_V, fragmentShader: FALL_F, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tN: { value: kitTexture('tex/kit/noise.webp', { srgb: false }) }, uT: K.U.time } }));
  m.position.set(FALLS.x, y0, FALLS.z); m.scale.setScalar(FALLS.s); m.name = 'forest-falls'; m.renderOrder = 1; K.add(m);
  hero(K, 'pond', 'cliff', [{ x: FALLS.x, y: y0, z: FALLS.z, ry: 0, s: FALLS.s }], { near: 170 });
  // crystals and ferns on the ledges beside the water
  const on = (l) => l.map(([x, y, z, s, ry]) => ({ x: FALLS.x + x * FALLS.s, y: y0 + y * FALLS.s, z: FALLS.z + z * FALLS.s, s: s * 1.6, ry, c: '#86f0e2' })), rock = on([[-12.6, 8.0, 0.5, 1.2, 0.3], [13.2, 6.2, 3, 1.35, 2], [-22, 11.2, 1.5, 1, 1], [23, 8.6, 1, 1, 4], [-15.5, 21.5, -3, 1.1, 2.6], [17, 21.6, -2, 0.95, 5]]);
  hero(K, 'giants', 'crystal', rock, { near: 90, mat: solidMaterial(K, { tri: true, glow: 0.6 }) }); K.trees('fern', on([[-15, 8.2, 2, 1, 0], [-11, 8, 2, 1, 2], [15.5, 6.2, 5, 1, 1], [11, 6.2, 4.6, 1, 3], [-20, 21.6, 0, 1, 2], [20, 21.4, 1, 1, 0], [-12, 25, 0.4, 1, 0], [12.5, 25, 0.2, 1, 2], [-24, 11, 3, 1, 1], [21, 8.4, 4, 1, 5]]), { height: [1.8, 3], palette: PAL.fern, variants: 1, cast: false });
}

/** a stone lantern with a mossy cap, one on every pier */
function lamp() {
  const s = new Shape();
  s.lathe([[1.15, -3.2], [1.0, -0.4], [1.12, -0.2], [1.12, 0.12], [0.9, 0.26], [0, 0.28]], { c: '#8a8fb4', surf: 'rock', seg: 10 }).lathe([[0.42, 0.26], [0.5, 0.5], [0.24, 0.72], [0.2, 1.7], [0.44, 1.9], [0.56, 2.0], [0.56, 2.12], [0, 2.12]], { c: '#a3a8c8', surf: 'rock', seg: 8 });
  s.lathe([[0.30, 2.12], [0.40, 2.3], [0.40, 2.72], [0.30, 2.9]], { c: '#ffc46a', glow: 0.8, seg: 8 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.4; s.box(0.10, 0.8, 0.10, { at: [Math.sin(a) * 0.42, 2.5, Math.cos(a) * 0.42], rot: [0, a, 0], c: '#8a8fb4', surf: 'rock' }); }
  return s.lathe([[0, 2.86], [0.92, 2.8], [1.0, 2.9], [0.82, 3.14], [0.4, 3.42], [0.12, 3.56], [0.16, 3.7], [0, 3.86]], { c: (x, y) => (y > 3.0 ? '#5a9c64' : '#8a8fb4'), surf: 'rock', seg: 12 });
}

export function buildPond(K, wake) {
  const t = K.ctx.track, R = K.rng; falls(K);
  const inside = (x, z) => shapeDist(POND, x, z) < -4, on = (s, o) => ({ ...s, y: POND.level + 0.04, ...o });
  // lotus lamps in drifts beside the road, a few far out so that the whole pond carries lights
  const near = [], far = []; for (let f = LAP.pond[0] + 0.004, i = 0; f < LAP.pond[1] - 0.004; f += 0.0062, i++) for (const side of [-1, 1]) { const s = beside(K, f + R.next() * 0.003, side * (1.6 + ((i * 7) % 5) * 1.5 + R.next())); if (inside(s.x, s.z)) near.push(on(s, { s: 0.85 + R.next() * 0.75, ry: R.next() * 6.28 })); }
  for (let i = 0; i < 46; i++) { const x = 84 + R.next() * 165, z = -218 + R.next() * 220; if (inside(x, z) && t && K.free(x, z, 9)) far.push(on({ x, z, lap: LAP.pond[0] + (LAP.pond[1] - LAP.pond[0]) * R.next() }, { s: 0.9 + R.next() * 0.9, ry: R.next() * 6.28 })); }
  const mat = waking(K, wake, 'lotus', { rest: 0.7, gain: 1.5, move: 'transformed.y += 0.05 * sin(kTime * 1.1 + aLap.y * 40.0); if (position.y > 0.1) transformed.xz *= 1.0 + 0.16 * w.x + 0.02 * sin(kTime * 1.3 + aLap.y * 30.0);' });
  hero(K, 'pond', 'lotus', [...near, ...far], { near: 26, far: 190, mat, attrs: LAPS, cast: false });
  const pads = []; for (let i = 0; i < 900 && pads.length < 90; i++) { const x = 84 + R.next() * 165, z = -218 + R.next() * 220; if (inside(x, z) && K.free(x, z, 3.5)) pads.push({ x, z }); } // (never under the road: the tall ones would come through it)
  K.lotus(null, { level: POND.level, spots: pads, flowers: ['#ff9acb', '#e8fbff'], raised: 0.35, size: 1.7, edge: 1.4, seed: 8 });
  // the lanterns
  const lamps = []; for (let f = LAP.pond[0] + 0.012, i = 0; f < LAP.pond[1] - 0.008; f += 0.0165, i++) for (const side of [-1, 1]) { const s = beside(K, f + (side > 0 ? 0.008 : 0), side * 1.1); if (inside(s.x, s.z)) lamps.push({ ...s, y: t.P[Math.round(s.lap * t.N) % t.N].y - 0.35, s: 1.15 }); }
  K.place(lamp(), lamps, { name: 'pond-lamp', far: 210, mat: waking(K, wake, 'lamp', { rest: 0.8, gain: 0.7 }), attrs: LAPS });
  return { lamps, pads: near };
}
