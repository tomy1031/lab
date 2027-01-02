// courses/galaxy/rocks.js — cratered rocks that stand in the star mist or hang above it, and the giant's ring where it comes near: some three
// thousand pieces of ice, each turning slowly on its own axis.
import * as THREE from 'three';
import { patch } from '../../track/kit/index.js';
import { geo, put, rockMaterial, few } from './hero.js';
import { MIST, RING, GIANT, SUN, inDome } from './plan.js';

const TUMBLE = [['#include <common>', /* glsl */`attribute vec4 aSpin; uniform float kTime;
  mat3 tumble() { float a = kTime * aSpin.w + aSpin.x * 9.0, s = sin(a), c = cos(a); vec3 u = normalize(aSpin.xyz), k = u * (1.0 - c); return mat3(k.x * u.x + c, k.x * u.y + s * u.z, k.x * u.z - s * u.y, k.y * u.x - s * u.z, k.y * u.y + c, k.y * u.z + s * u.x, k.z * u.x + s * u.y, k.z * u.y - s * u.x, k.z * u.z + c); }`],
  ['#include <beginnormal_vertex>', 'mat3 kTum = tumble(); objectNormal = kTum * objectNormal;'], ['#include <begin_vertex>', 'transformed = kTum * transformed;']];
const spin = (rng) => [rng.next() * 2 - 1, rng.next() * 2 - 1, rng.next() * 2 - 1 || 0.5, (rng.next() - 0.5) * 0.5];
const attrs = { aSpin: { size: 4, get: (i) => i.spin } };

/** ice: clear at the edges, dusty in the middle, lit through by the sun behind it */
export function iceMaterial(K) {
  if (K.mats.has('ice')) return K.mats.get('ice');
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0 });
  patch(m, 'galaxy-ice', { uniforms: { kTime: K.U.time, uSun: { value: SUN } }, vertex: TUMBLE, fragment: [['#include <common>', 'uniform vec3 uSun;'],
    ['#include <emissivemap_fragment>', /* glsl */`{ vec3 vd = normalize(vViewPosition), sd = normalize((viewMatrix * vec4(uSun, 0.0)).xyz); float f = pow(1.0 - clamp(dot(normal, vd), 0.0, 1.0), 2.5), th = pow(clamp(-dot(vd, sd) * 0.5 + 0.5, 0.0, 1.0), 3.0);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.17, 0.42) * 1.1 + vec3(0.35, 0.75, 1.0) * f * 0.34 + diffuseColor.rgb * vec3(1.0, 0.75, 0.55) * th * 0.5; }`]] });
  K.mats.set('ice', m); return m;
}

export function buildRing(ctx, K) {
  const rng = K.rng, tr = ctx.track, lists = [[], [], []], [cx, cy, cz] = GIANT.pos, s0 = Math.sin(RING.tilt), c0 = Math.cos(RING.tilt), mat = iceMaterial(K);
  const add = (x, y, z, s) => { const o = K.offRoad(x, z); if (o < s * 1.6 + (o > -1 && s > 0.5 ? 4.6 : 0.4) && y > -3 - s * 2) return; lists[Math.floor(rng.next() * 3)].push({ x, y, z, s: [s * rng.range(0.8, 1.25), s * rng.range(0.75, 1.1), s * rng.range(0.8, 1.25)], ry: rng.next() * 6.28, rx: rng.next() * 6.28, spin: spin(rng), c: rng.next() < 0.07 ? new THREE.Color(rng.next() < 0.5 ? '#ffd9b0' : '#ffb8c8') : new THREE.Color().setHSL(0.55 + rng.next() * 0.2, 0.55, 0.55 + 0.42 * rng.next() ** 0.7) }); };
  const size = (big) => 0.32 + big * rng.next() ** 5 + 0.9 * rng.next() ** 2;
  for (let i = 0; i < (few(K) ? 1300 : 2700); i++) {
    const t = rng.next() ** 1.5, R = RING.outer + 4 - t * 215, a = (rng.next() - 0.5) * 0.72, h = (rng.next() + rng.next() - 1) * (2.2 + t * 7);
    if (Math.sin(R * 0.16) + Math.sin(R * 0.41 + 1) < -0.9 && rng.next() < 0.85) continue;                     // the ring has grooves
    const lx = R * Math.sin(a), lz = R * Math.cos(a); add(cx + lx, cy + h * c0 - lz * s0, cz + h * s0 + lz * c0, size(3.2 + t * 7));
  }
  for (let i = 0; i < (few(K) ? 260 : 520); i++) { // what has left the ring: under the road and out over its edge, down to the mist
    const p = (0.12 + rng.next() * 0.19) * tr.N, d = (rng.next() * 2 - 1) * 62, v = tr.pointAt(p, d), near = Math.abs(d) < 17; add(v.x, near ? -5 - rng.next() * 9 : v.y - 9 + rng.next() * 15, v.z, size(near ? 1.6 : 2.6) * (near ? 1.2 : 1));
  }
  for (let p = 0.125; p < 0.3; p += 0.0042) { const k = Math.floor(p * tr.N), v = tr.pointAt(k, tr.wallD(k) + 0.9 + rng.next() * 1.6); add(v.x, v.y + 0.6 + rng.next() * 4.5, v.z, 0.22 + rng.next() * 0.34); } // drifting at the very edge, on the ring's side
  lists.forEach((l, i) => { const n = 'ice_' + 'abc'[i]; K.place([geo('rocks', n), geo('rocks', n + '_mid'), geo('rocks', n + '_far')], l, { to: few(K) ? [16, 50, 620] : [26, 85, 620], mat, cast: false, receive: false, name: n, attrs }); });
}

export function buildRocks(ctx, K) {
  const rng = K.rng, mat = rockMaterial(K), names = ['rock_a', 'rock_b', 'rock_c', 'rock_d'], by = names.map(() => []);
  const placed = K.rocks = [], add = (x, z, s, y, n = Math.floor(rng.next() * 4)) => placed.push([x, z, s * 11]) && by[n].push({ x, y, z, s, ry: rng.next() * 6.28, rx: (rng.next() - 0.5) * 0.5, rz: (rng.next() - 0.5) * 0.5 });
  const ok = (x, z, r) => K.offRoad(x, z) > r && !inDome(x, z, -6 - r) && !K.keeps.some((q) => K.ctx.kit.shapeDist(q, x, z) < r * 0.8);
  // near the road: rocks that rise out of the mist right beside it, their heads about as high as the kart
  for (const p of K.along({ every: 23, off: 14, jitter: 16 })) { const s = 0.45 + rng.next() ** 2 * 0.9, off = s * 12; if (!ok(p.x, p.z, off)) continue; add(p.x, p.z, s, MIST + s * (rng.next() * 9 - 2)); }
  // the climb and the way home hang high: tall needles of rock beside them, crystals on their tips
  const tips = [];
  for (const [f0, f1] of [[0.655, 0.93], [0.33, 0.45]]) for (let f = f0; f < f1; f += 0.0135) for (const side of [-1, 1]) {
    const k = Math.floor((f + rng.next() * 0.008) * K.ctx.track.N), tr = K.ctx.track, w = 0.34 + rng.next() * 0.34, v = tr.pointAt(k, side * (tr.wallD(k) + 5 + w * 9 + rng.next() ** 2 * 16)), over = rng.next() * 7 - 4, H = (v.y + over - MIST + 6) / 11.6; if (!ok(v.x, v.z, w * 8 + 1.5)) continue;
    placed.push([v.x, v.z, w * 9]); by[2].push({ x: v.x, y: v.y + over - H * 11.2, z: v.z, s: [w, H, w], c: new THREE.Color('#c9d0ff'), ry: rng.next() * 6.28 }); if (rng.next() < 0.72) tips.push([v.x, v.y + over - 0.6, v.z, (rng.next() - 0.5) * 0.4, 1, (rng.next() - 0.5) * 0.4, 1.6 + rng.next() * 2.2, Math.floor(rng.next() * 3)]);
  }
  // middle distance: islands with small ones round them
  for (const p of K.around({ n: 46, min: 48, max: 330, gap: 42 })) { const d = K.offRoad(p.x, p.z), s = Math.min(d / 17, 1 + rng.next() ** 2 * 4.2); if (!ok(p.x, p.z, s * 13)) continue; add(p.x, p.z, s, MIST + s * (rng.next() * 5 - 3)); for (let j = 0; j < 3; j++) { const a = rng.next() * 6.28, r = s * (13 + rng.next() * 9); if (ok(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, s * 5)) add(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, s * (0.16 + rng.next() * 0.24), MIST + rng.next() * 4); } }
  // hanging in space, far over and beside the road
  for (const p of K.around({ n: 40, min: 34, max: 420, gap: 40 })) { const s = 0.3 + rng.next() ** 3 * 2.4; if (!ok(p.x, p.z, s * 14 + 6)) continue; add(p.x, p.z, s, 22 + rng.next() * 95); }
  names.forEach((n, i) => put(K, 'rocks', n, by[i], { to: few(K) ? [40, 200, Infinity] : [95, 260, Infinity], mid: true, mat, cast: !few(K) })); return tips;
}
