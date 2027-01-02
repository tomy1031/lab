// courses/phnompenh/life.js — what flies and moves by itself: the pigeons before the palace that burst up as somebody races past,
// swallows over the monument, egrets over the river, the night-market lights.
import * as THREE from 'three';
import { patch } from '../../track/kit/core.js';
import { AT, CITY } from './plan.js';
import { lite } from './props.js';

function pigeon() { // 0.34 m, front +z; aW: how far out on the wing a point is, its sign is the side
  const p = [], c = [], w = [], idx = [], A = new THREE.Color(), quad = (P, col, W = [0, 0, 0, 0]) => { const o = p.length / 3; P.forEach((q, i) => { p.push(...q); A.set(col); c.push(A.r, A.g, A.b); w.push(W[i]); }); for (let i = 2; i < P.length; i++) idx.push(o, o + i - 1, o + i); };
  const ring = [[-0.17, 0.02, 0.11], [-0.08, 0.055, 0.1], [0.03, 0.07, 0.11], [0.1, 0.05, 0.15], [0.14, 0.04, 0.2], [0.18, 0.035, 0.22], [0.2, 0.004, 0.215]], col = ['#6a6f7a', '#8d929c', '#9aa0aa', '#4f7a72', '#5a6474', '#5a6474', '#3a3a40'];
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283, b = ((k + 1) / 6) * 6.283, [z0, r0, y0] = ring[i], [z1, r1, y1] = ring[i + 1]; quad([[Math.cos(a) * r0, y0 + Math.sin(a) * r0, z0], [Math.cos(b) * r0, y0 + Math.sin(b) * r0, z0], [Math.cos(b) * r1, y1 + Math.sin(b) * r1, z1], [Math.cos(a) * r1, y1 + Math.sin(a) * r1, z1]], col[i]); }
  quad([[-0.03, 0.11, -0.15], [0.03, 0.11, -0.15], [0.07, 0.1, -0.29], [-0.07, 0.1, -0.29]], '#5b606c'); quad([[-0.02, 0.2, 0.2], [0.02, 0.2, 0.2], [0, 0.19, 0.26]], '#d8a090');
  for (const s of [-1, 1]) { const P = [[s * 0.05, 0.14, 0.08], [s * 0.05, 0.14, -0.1], [s * 0.2, 0.14, -0.11], [s * 0.2, 0.14, 0.1]], Q = [[s * 0.2, 0.14, 0.1], [s * 0.2, 0.14, -0.11], [s * 0.36, 0.14, -0.13], [s * 0.37, 0.14, 0.01]]; quad(s > 0 ? P : [...P].reverse(), '#a4aab4', (s > 0 ? [0.05, 0.05, 0.2, 0.2] : [0.2, 0.2, 0.05, 0.05]).map((q) => q * s)); quad(s > 0 ? Q : [...Q].reverse(), '#4c515c', (s > 0 ? [0.2, 0.2, 0.36, 0.37] : [0.37, 0.36, 0.2, 0.2]).map((q) => q * s)); }
  for (const s of [-1, 1]) quad([[s * 0.025, 0.06, 0], [s * 0.025, 0, 0.02], [s * 0.035, 0, 0.02], [s * 0.035, 0.06, 0]], '#c86a5a');
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** pigeons on the lawn at [x, z] (radius r): they walk and peck; when the camera comes within `near` metres they burst up, fly out
 *  over the road and the river in a wide turn, and are back for the next lap. One of them is white. */
export function pigeons(K, [x, z], { n = 84, r = [8, 26], near = 36 } = {}) {
  const N = Math.round(n * (K.q0.name === 'low' ? 0.5 : K.q0.name === 'vr' || K.q0.name === 'mid' ? 0.75 : 1)), g = pigeon(), fly = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2), rng = K.rng; fly.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iFly', fly);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  patch(m, 'pp-pigeon', { uniforms: { kTime: K.U.time }, vertex: [['#include <common>', 'attribute float aW; attribute vec2 iFly; uniform float kTime;'], ['#include <begin_vertex>', /* glsl */`vec3 transformed = position;
    { float s = sign(aW), o = abs(aW), up = iFly.y * (0.25 + 1.05 * sin(kTime * 26.0 + iFly.x * 6.28)); if (o > 0.0) { float e = o - 0.05; transformed.x = s * (0.05 + e * mix(0.12, cos(up), iFly.y)); transformed.y = position.y + e * sin(up) * iFly.y - e * 0.1 * (1.0 - iFly.y); transformed.z -= (1.0 - iFly.y) * e * 0.35; }
      else if (position.y > 0.17) { float pk = (1.0 - iFly.y) * smoothstep(0.55, 1.0, sin(kTime * 2.2 + iFly.x * 40.0)); transformed.y -= pk * 0.17; transformed.z += pk * 0.05; } }`, true]] });
  const M = new THREE.InstancedMesh(g, m, N); M.name = 'pp-pigeons'; M.frustumCulled = false; M.castShadow = true; M.receiveShadow = false; K.add(M);
  const B = Array.from({ length: N }, (_, i) => { const a = rng.next() * 6.283, q = Math.sqrt(rng.next()); fly.setXY(i, rng.next(), 0); M.setColorAt(i, new THREE.Color(i === 5 ? '#ffffff' : ['#ffffff', '#d8dce6', '#b8b2ac', '#e8e4e0'][i % 4]).multiplyScalar(i === 5 ? 2.2 : 1)); return { x: x + Math.cos(a) * q * r[0], z: z + Math.sin(a) * q * r[1], a: rng.next() * 6.283, k: rng.next(), u: rng.next(), v: rng.next(), w: 0.7 + rng.next() * 0.6 }; });
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1.25, 1.25, 1.25), LEN = 11; let t0 = -1e9, armed = true, idle = 0;
  const path = (b, s, o) => { // s seconds after the burst: up, out over the road to the river, a wide turn, down again
    const s1 = Math.max(0, s - b.k * 0.7), f = Math.min(1, s1 / (LEN - 0.7)), up = Math.sin(Math.PI * Math.min(1, f * 1.02)) ** 0.7, turn = f * 6.283, R = 26 + 12 * b.u;
    o.set(b.x + R * (1 - Math.cos(turn)) * 0.95 + Math.sin(turn * 2 + b.a) * 2.5 * up, CITY + 0.03 + up * (7 + 6 * b.v) + Math.sin(s1 * 5 + b.a) * 0.25 * up, b.z - R * Math.sin(turn) * 0.8 + Math.cos(turn * 3 + b.a) * 2 * up); return f;
  };
  const w = new THREE.Vector3();
  K.every((dt, t, cam) => {
    const d = Math.hypot(cam.position.x - x, (cam.position.z - z) * 0.8); if (d > near * 2.2) armed = true; if (armed && d < near) { armed = false; t0 = t; }
    const s = t - t0, air = s < LEN; if (!air && d > 150) return; if (!air && (idle += dt) < 0.12) return; idle = 0;
    for (let i = 0; i < N; i++) {
      const b = B[i];
      if (air) { const f = path(b, s, v); path(b, s + 0.06, w); w.sub(v); const go = Math.hypot(w.x, w.z); if (f > 0 && f < 1 && go > 1e-4) e.set(-Math.atan2(w.y, go) * 0.7, Math.atan2(w.x, w.z), 0); else e.set(0, b.a, 0); fly.setY(i, f > 0 && f < 1 ? 1 : 0); }
      else { const h = b.a + Math.sin(t * 0.13 * b.w + b.k * 6) * 1.4, o = 0.7; v.set(b.x + Math.sin(t * 0.11 * b.w + b.u * 6) * o, CITY + 0.03, b.z + Math.cos(t * 0.09 * b.w + b.v * 6) * o); e.set(0, h, 0); fly.setY(i, 0); }
      M.setMatrixAt(i, mat.compose(v, q.setFromEuler(e), one));
    }
    M.instanceMatrix.needsUpdate = true; fly.needsUpdate = true;
  });
}

export function birds(K) {
  const [mx, mz] = AT.monument, [wx, wz] = AT.watphnom;
  K.flock('swallow', [{ x: mx, y: 34, z: mz, radius: 16 }, { x: wx, y: 40, z: wz, radius: 20 }, { x: -20, y: 40, z: 18, radius: 18 }], { n: 9, height: 7, school: 0.2 });
  K.flock('egret', [{ x: 130, y: 5, z: 40, radius: 46 }, { x: 140, y: 8, z: -260, radius: 40 }], { n: 7, height: 2.5, school: 0.9 });
}

/** thin blue smoke over charcoal grills: spots {x, y, z}, each with a handful of puffs that rise, spread and fade in the river breeze */
export function smoke(K, spots, { n = 7 } = {}) {
  const N = spots.length * n, g = new THREE.PlaneGeometry(1, 1), puff = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), M = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#dfe3e6', transparent: true, depthWrite: false }), N), m = new THREE.Matrix4(), rng = K.rng;
  spots.forEach((s, i) => { const k = rng.next(); for (let j = 0; j < n; j++) { M.setMatrixAt(i * n + j, m.makeTranslation(s.x, s.y ?? CITY + 1.1, s.z)); puff.setXYZ(i * n + j, (j + k) / n, 0.8 + rng.next() * 0.5, rng.next() * 6.28); } });
  g.setAttribute('iPuff', puff);
  patch(M.material, 'pp-smoke', { uniforms: { kTime: K.U.time },
    vertex: [['#include <common>', 'attribute vec3 iPuff; uniform float kTime; varying vec3 vPuff;'], ['#include <project_vertex>', /* glsl */`
      float kL = fract(kTime * 0.16 * iPuff.y + iPuff.x), kS = (0.35 + 2.1 * kL) * iPuff.y; vPuff = vec3(uv - 0.5, kL);
      vec4 mvPosition = viewMatrix * modelMatrix * vec4(instanceMatrix[3].xyz + vec3(-kL * kL * 2.6 + 0.3 * sin(iPuff.z + kL * 5.0), kL * 4.2, 0.3 * cos(iPuff.z * 1.7 + kL * 4.0)), 1.0);
      mvPosition.xy += mat2(cos(iPuff.z), -sin(iPuff.z), sin(iPuff.z), cos(iPuff.z)) * position.xy * kS; gl_Position = projectionMatrix * mvPosition;`, true]],
    fragment: [['#include <common>', 'varying vec3 vPuff;'], ['#include <color_fragment>', 'float kR = length(vPuff.xy) * 2.0; diffuseColor.a *= 0.34 * smoothstep(1.0, 0.1, kR) * smoothstep(0.0, 0.12, vPuff.z) * (1.0 - vPuff.z) * (1.0 - vPuff.z);']] });
  M.frustumCulled = false; M.castShadow = M.receiveShadow = false; M.renderOrder = 4; M.name = 'pp-smoke'; return K.add(M);
}

/** the bulbs that outline the palace, coming on at dusk: wherever a model of arch.py carries one, a small soft light that never gets
 *  thinner than a pixel, so that the lines stay calm from far away. list: [geometry of arch(), [{ x, y, z, ry }]] */
export function bulbs(K, list) {
  if (lite(K)) return null; const pos = [], v = new THREE.Vector3(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion();
  for (const [g, spots] of list) {
    if (!g) continue; const s = g.attributes.aSurf, p = g.attributes.position, I = g.index.array, root = new Map(), find = (a) => { while (root.get(a) !== a) a = root.get(a); return a; }, sum = new Map(); // one bulb = one little separate pyramid
    for (let i = 0; i < I.length; i += 3) { if (s.getW(I[i]) > 0.2) continue; for (let k = 0; k < 3; k++) if (!root.has(I[i + k])) root.set(I[i + k], I[i + k]); const a = find(I[i]); root.set(find(I[i + 1]), a); root.set(find(I[i + 2]), a); }
    for (const i of root.keys()) { const r = find(i), c = sum.get(r) || [0, 0, 0, 0]; c[0] += p.getX(i); c[1] += p.getY(i); c[2] += p.getZ(i); c[3]++; sum.set(r, c); }
    for (const o of spots) { m.compose(v.set(o.x, o.y, o.z), q.setFromAxisAngle(up, o.ry || 0), one); for (const [x, y, z, n] of sum.values()) { v.set(x / n, y / n, z / n).applyMatrix4(m); pos.push(v.x, v.y, v.z); } }
  }
  return glows(K, pos, { size: 0.5, max: 26, name: 'pp-bulbs' });
}
/** the street lamps come on: a soft warm halo round every head that lamps() (props.js) has set up */
export function halos(K, list) { return lite(K) || !list.length ? null : glows(K, list, { size: 3.4, max: 190, far: [480, 180], gain: 1.25, name: 'pp-halos', color: '#ffcf80' }); }

/** additive points in one draw call. size in metres, max in pixels, far: [gone, full] */
function glows(K, pos, { size: S, max, far = [260, 90], gain = 1, name, color = '#ffc766' }) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 720 }, uC: { value: new THREE.Color(color) }, uS: { value: new THREE.Vector4(S, max, far[0], far[1]) }, uG: { value: gain } },
    vertexShader: 'uniform float uH, uG; uniform vec4 uS; varying float vA; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float s = uS.x * projectionMatrix[1][1] * uH * 0.5 / max(-p.z, 0.1); gl_PointSize = clamp(s, 2.0, uS.y); vA = uG * min(1.0, s / 2.0) * (1.0 - smoothstep(uS.w, uS.z, -p.z)); gl_Position.z -= 0.0006 * gl_Position.w; }',
    fragmentShader: 'uniform vec3 uC; varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0, h = exp(-r * r * 26.0), a = (h * 1.6 + 0.42 * pow(max(0.0, 1.0 - r), 2.2)) * vA; gl_FragColor = vec4(mix(uC, vec3(1.0, 0.95, 0.8), h) * a, a); }' });
  const P = new THREE.Points(g, mat), size = new THREE.Vector2(); P.name = name; P.renderOrder = 3; P.onBeforeRender = (r) => { mat.uniforms.uH.value = r.getRenderTarget()?.height || r.getDrawingBufferSize(size).y; mat.uniformsNeedUpdate = true; }; return K.add(P);
}
