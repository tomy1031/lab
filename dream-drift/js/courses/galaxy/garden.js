// courses/galaxy/garden.js — a garden under glass: lawns, blossom, a pond, travellers at rest, all carried by a cup on one stem.
import * as THREE from 'three';
import { put, few } from './hero.js';
import { glassMaterial } from './port.js';
import { DOME, gardenY, inDome } from './plan.js';

export function buildGarden(ctx, K) {
  const { x, y, z, r, h } = DOME, rng = K.rng, tr = ctx.track, lite = few(K); put(K, 'gate', 'dome', [{ x, y, z, s: 1, ry: 0 }], { to: [lite ? 20 : 150, Infinity], cast: false }); put(K, 'gate', 'bowl', [{ x, y, z, s: 1, ry: 0 }], { to: [150, Infinity], cast: false });
  // the lawn: rings of quads; layers grass / dirt (by the road, round the pond) / meadow in patches
  const POND = [x + 6, z + 27, 11], A = 72, B = 20, P = [], C = [], M = [], I = [], c = new THREE.Color();
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = (i / A) * 6.28319, q = (r - 0.6) * (j / B) ** 0.8, X = x + Math.cos(a) * q, Zz = z + Math.sin(a) * q, dp = Math.hypot((X - POND[0]) / 1.35, Zz - POND[1]) - POND[2]; let Y = gardenY(X, Zz); if (dp < 5) { const w = Math.min(1, (5 - dp) / 8); Y = Y * (1 - w) + (7.0 - w * 1.5) * w; }
    P.push(X, Y - 0.05, Zz); const e = K.offRoad(X, Zz); M.push(Math.max(0, 1 - Math.abs(dp) / 2.2) * 0.9, Math.max(0, Math.min(1, Math.sin(X * 0.21) + Math.sin(Zz * 0.17 + 2) - 0.5)) * 0.9 * (e > 3 ? 1 : 0), 0); c.set('#ffffff').multiplyScalar(0.92 + 0.16 * Math.sin(X * 0.4 + Zz * 0.3)); C.push(c.r, c.g, c.b); }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const o = j * (A + 1) + i; I.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['color', C], ['aMix', M]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(A * 3) < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.setIndex(I); g.computeVertexNormals(); }
  const lawn = new THREE.Mesh(g, K.groundMaterial([{ tex: 'grass', colors: ['#3f9a63', '#7cc46a'] }, { tex: 'sand', colors: ['#f0dcc0', '#fff0d8'] }, { tex: 'meadow', colors: ['#58a86c', '#9ed07c'] }])); lawn.receiveShadow = true; lawn.name = 'lawn'; K.add(lawn);
  const spot = (n, m, gap, off = 3) => { const L = []; for (let i = 0; i < n * 40 && L.length < n; i++) { const a = rng.next() * 6.283, q = Math.sqrt(rng.next()) * (r - m), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (K.offRoad(X, Z) < off || Math.hypot((X - POND[0]) / 1.35, Z - POND[1]) < POND[2] + 2 || L.some((p) => Math.hypot(p.x - X, p.z - Z) < gap)) continue; L.push({ x: X, z: Z, y: gardenY(X, Z) - 0.1 }); } return L; };
  K.trees('blossom', spot(lite ? 10 : 15, 9, 9, 4), { variants: lite ? 1 : 2, height: [7, 12], palette: { leaf: ['#ff9cc0', '#ffc4da', '#ffe6f0'], bark: '#7a5a78', blossom: '#ffe0ec' }, seed: 4 }); K.trees('broadleaf', spot(lite ? 6 : 9, 9, 10, 5), { variants: lite ? 1 : 2, height: [8, 13], palette: { leaf: ['#2f8a5a', '#4fb06a', '#93d880'], bark: '#7a6a84' }, seed: 9 });
  if (!lite) K.trees('flowerBush', spot(46, 3, 3.4, 0.8), { height: [0.9, 1.7], seed: 5 }); if (!lite) K.trees('fern', spot(26, 3, 3, 1), { height: [0.7, 1.2], seed: 6 });
  if (K.q0.name !== 'vr') K.grass({ shape: { circle: [x, z, r - 2] }, min: 0.4, max: 34, density: 4, colors: { root: '#2f7f50', tips: ['#5cc078', '#b0e487'] }, flowers: [{ kind: 'daisy', colors: ['#ffffff', '#ffd873', '#ff9ab0'], density: 0.9, patch: 0.5 }, { kind: 'spike', colors: ['#a884ff', '#8fefff'], density: 0.7, patch: 0.35 }].slice(0, lite ? 1 : 2) });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: '#0d2a5e', roughness: 0.06, metalness: 0.15 })); pond.rotation.x = -Math.PI / 2; pond.scale.set(POND[2] * 1.5, POND[2] * 1.15, 1); pond.position.set(POND[0], 6.35, POND[1]); pond.receiveShadow = true; pond.name = 'pond'; K.add(pond);
  if (!lite) K.flock('butterfly', [{ x: x + 4, y: 9.5, z: z + 14 }, { x: x - 18, y: 9.5, z: z - 26 }], { n: 16, radius: 14, height: 3.5, size: 0.5, colors: ['#8fefff', '#ffc65c'], glow: 0.5 });
  // the glass, open where the road goes in and out
  const holes = [LAP(tr, 0.5703), LAP(tr, 0.6459)], shell = new THREE.SphereGeometry(1, 72, 24, 0, 6.28319, 0, Math.PI / 2), m = new THREE.Mesh(shell, glassMaterial({ base: 0.03, gain: 0.95, holes, panes: [20, 0.26] })); m.scale.set(r, h, r); m.position.set(x, y, z); m.renderOrder = 7; m.name = 'dome glass'; K.add(m);
  return { spot, inDome };
}
const LAP = (tr, f) => { const p = tr.P[Math.round(f * tr.N)]; return new THREE.Vector4(p.x, p.y, p.z, 1); };
