// courses/angkor/neon/night.js — who is up at night round Angkor in the year 2099: a festival crowd with light sticks, food stalls,
// remorks waiting for their guests, lamps floating on the water, arches of light over the forest road, boards of light, fireflies
import * as THREE from 'three';
import * as khmer from '../../khmer.js';
import '../things.js';
import { makeRng } from '../../../engine/util.js';
import * as P from '../plan.js';
import { puffs } from '../air.js';
import { board, shader } from './city.js';
import { ribbons, tubes } from './edges.js';

export function night(K, ctx, w, moon) {
  const { track } = ctx, N = track.N, rng = makeRng(99), R = (a, b) => a + (b - a) * rng.next(), put = (n, s, o) => khmer.put(ctx, n, s, o);
  const at = (f, side, off, turn = 0, o = {}) => { const k = ((Math.round(f * N) % N) + N) % N, p = track.pointAt(f * N, side * (track.wallD(k) + off)); return { x: p.x, z: p.z, ry: Math.atan2(-side * track.R[k].x, -side * track.R[k].z) + turn, ...o }; };
  const line = (from, to, side, off, every, o = {}) => K.along({ from, to, side, off, every, jitter: 0.5, face: 'road', ...o });
  // ---- the crowd: light sticks everywhere
  const crowd = (s, o) => K.crowd(s, { palette: 'night', glow: 2.2, excited: 0.85, kids: 0.2, ...o });
  crowd([...line(0.968, 0.032, 1, 1.5, 1.5), ...line(0.976, 0.024, 1, 2.9, 2.2), ...line(0.977, 0.012, -1, 1.7, 2.4)]);
  crowd([...line(0.055, 0.096, 1, 1.6, 1.8), ...line(0.255, 0.285, 1, 2.2, 2.4), ...line(0.345, 0.372, 1, 2.0, 1.8), ...line(0.655, 0.72, 1, 3.0, 2.4), ...line(0.668, 0.7, -1, 2.4, 2.2), ...line(0.905, 0.925, 1, 2.0, 1.9)], { seed: 21 });
  const row = (from, to, side, off, n, turn, o) => Array.from({ length: n }, (_, i) => at(from + ((to - from) * (i + 0.5)) / n, side, off + R(-0.25, 0.25), turn + R(-0.08, 0.08), o(i)));
  put('remork', [...row(0.945, 0.966, 1, 5.5, 5, 0.35, (i) => ({ variant: [0, 1, 4][i % 3] })), ...row(0.682, 0.698, -1, 8.6, 4, 0.2, (i) => ({ variant: [4, 0, 1][i % 3] }))]);
  put('stall', [at(0.006, 1, 7.5, 0, { variant: 1 }), at(0.016, 1, 7.8, 0.1, { variant: 8 }), at(0.11, 1, 8.2, 0, { variant: 0 }), at(0.12, 1, 8.4, -0.1, { variant: 1 }), at(0.172, 1, 8, 0, { variant: 9 }), at(0.262, 1, 7, 0, { variant: 1 }), at(0.379, 1, 6, 0, { variant: 5 }), at(0.913, 1, 8, 0, { variant: 7 })]);

  // ---- arches of light in the shape of a lotus bud over the forest road and the bridge among the tree tops
  const S = [], shape = [[1, 0], [1, 0.30], [0.93, 0.52], [0.72, 0.70], [0.42, 0.82], [0.16, 0.92], [0, 1.1]];
  for (const [from, to, n] of [[0.758, 0.822, 7], [0.468, 0.535, 6], [0.115, 0.225, 7]]) for (let i = 0; i < n; i++) {
    const f = from + ((to - from) * (i + 0.5)) / n, k = Math.round(f * N) % N, p = track.pointAt(f * N, 0, new THREE.Vector3()), r = track.R[k], half = track.wallD(k) + 0.75, H = 10.5;
    for (const [s, q] of [[1, 1], [-1, 1], [1, 0.93], [-1, 0.93]]) { const pt = shape.map(([x, y]) => [p.x + r.x * x * half * s * q, p.y - 0.2 + y * H * (0.5 + 0.5 * q), p.z + r.z * x * half * s * q]); for (let j = 1; j < pt.length; j++) S.push([pt[j - 1], pt[j]]); }
  }
  const arches = new THREE.Mesh(ribbons(S), tubes(K, { low: '#19e6ff', high: '#ff2fc0', top: 13, w: 0.11, k: 1.5 })); arches.frustumCulled = false; arches.renderOrder = 3; arches.name = 'light-arches'; K.add(arches);

  // ---- boards of light beside the road, turned towards who comes
  const sign = (km, f, side, off, color, o = {}) => { const q = at(f, side, off, side > 0 ? -1.05 : 1.05); board(K, { km, w: 6.4, h: 2.0, x: q.x, y: K.height(q.x, q.z) + 4.6, z: q.z, ry: q.ry, color, k: 0.9, ...o }); };
  sign('angkorwat', 0.092, 1, 4.5, '#27e6ff'); sign('srahsrang', 0.345, 1, 4, '#ffb02e'); sign('taprohm', 0.386, 1, 4.5, '#3cffb0'); sign('victoryGate', 0.578, 1, 4, '#ff36a6'); sign('elephantTerrace', 0.64, 1, 6, '#ffb02e'); sign('bayon', 0.722, -1, 5, '#b46bff'); sign('angkorThom', 0.756, 1, 4, '#27e6ff');

  // ---- little lamps that float on the water, each with its light drawn out below it
  const a = [], c = [], col = new THREE.Color(), HUES = ['#ffb35a', '#ff7a3a', '#ff5aa0', '#ffd98a'];
  const float = (rect, level, n, ok = () => true) => { for (let i = 0, k = 0; i < n * 8 && k < n; i++) { const x = rect[0] + R(-0.5, 0.5) * rect[2], z = rect[1] + R(-0.5, 0.5) * rect[3]; if (!ok(x, z) || K.height(x, z) > level - 0.6) continue; k++; a.push(x, level, z, R(0.7, 1.2)); col.set(HUES[Math.floor(R(0, 4))]); c.push(col.r, col.g, col.b); } };
  float([0, 0, 186, 186], P.WATER, 120, (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 66 && Math.abs(z) + (x > 0 ? 9 : 0) > 7); float(P.SEH.rect, P.WATER + 0.3, 40); float(P.CITY_MOAT.rect, P.WATER - 0.2, 60); float(P.SRAH_SRANG.rect, P.WATER + 0.1, 50, (x) => x < 190); float(P.BAYON_POOL.rect, P.WATER + 0.4, 12);
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(c), 3)); g.instanceCount = a.length / 4;
  const lamps = new THREE.Mesh(g, shader({ uniforms: { time: K.U.time },
    vertexShader: /* glsl */`attribute vec4 aAt; attribute vec3 aC; uniform float time; varying vec2 vP; varying vec4 vC;
      void main() { vP = vec2(uv.x * 2.0 - 1.0, uv.y * 4.0 - 3.0); float ph = aAt.x * 1.7 + aAt.z; vec3 p = aAt.xyz + vec3(sin(time * 0.2 + ph), 0.0, cos(time * 0.17 + ph)) * 0.8; vec4 mvPosition = viewMatrix * vec4(p, 1.0); float s = max(aAt.w * 0.6, -mvPosition.z * 0.0035); mvPosition.xy += vec2(position.x * 2.0, vP.y) * s; mvPosition.xyz *= 0.99; float n = aAt.w * 0.6 / s; vC = vec4(aC, (0.8 + 0.2 * sin(time * 7.0 + ph * 3.0)) * mix(0.25, 1.0, n * n)); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`uniform float time; varying vec2 vP; varying vec4 vC;
      void main() { float up = exp(-dot(vP - vec2(0.0, 0.18), vP - vec2(0.0, 0.18)) * 7.0), core = exp(-dot((vP - vec2(0.0, 0.16)) * vec2(1.0, 0.8), (vP - vec2(0.0, 0.16)) * vec2(1.0, 0.8)) * 60.0), x = vP.x + 0.10 * sin(vP.y * 13.0 + time * 3.0), low = exp(-x * x * 22.0) * smoothstep(-3.0, -0.2, vP.y) * step(vP.y, 0.0) * 0.45; float e = smoothstep(1.0, 0.7, abs(vP.x)) * smoothstep(1.0, 0.7, vP.y);
        gl_FragColor = vec4((vC.rgb * (up * 0.9 + low) + vec3(1.6, 1.25, 0.8) * core) * vC.a * e, 1.0); }` })); lamps.frustumCulled = false; lamps.renderOrder = 3; lamps.name = 'water-lamps'; K.add(lamps);

  // ---- fireflies, and mist that takes the colours
  ctx.add(ctx.props.motes(260, { center: new THREE.Vector3(-90, 0, -90), spread: [520, 13, 460], yBase: 0.6, size: 0.34, colors: ['#5cf2ff', '#ff6ad0', '#ffd27a', '#8a7bff'], glow: 1.8 }, rng));
  const mist = [], lv = P.WATER, M = (x, y, z, o) => mist.push({ x, y, z, w: 26, h: 3.4, a: 0.26, c: '#5a4aa8', ...o });
  for (let i = -3; i <= 3; i++) { M(-71 + R(-2, 2), lv + 1.2, i * 19 + R(-4, 4)); M(i * 19, lv + 1.2, 71 + R(-2, 2)); M(71, lv + 1.2, i * 19, { c: '#2f6aa8' }); }
  for (let i = 0; i < 5; i++) { M(-325 + i * 32, lv + 1.0, -112 + R(-10, 10)); M(170 + i * 16, lv + 1.4, 10 + i * 14, { w: 34, c: '#7a3a9a' }); M(-150 + i * 12, lv + 1.3, -198, { w: 18, c: '#2f7ab0' }); }
  for (let i = 0; i < 22; i++) { const q = at(0.755 + (i / 22) * 0.09, i % 2 ? 1 : -1, 6 + ((i * 7) % 5) * 4); M(q.x, 1.8 + K.height(q.x, q.z), q.z, { w: 20, h: 5, a: 0.2, c: i % 3 ? '#4a3a90' : '#8a3a88' }); }
  puffs(K, mist, moon);
}
