// courses/phnompenh/palms.js — the royal palm of Sisowath Quay, which the kit does not have: a smooth grey column with a slight
// belly, a long green shaft on top of it, a round crown of dark arching feathers. Registered as a species of K.trees.
import * as THREE from 'three';
import { makeRng } from '../../engine/util.js';
import { Leafy, SPECIES } from '../../track/kit/trees.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const GREEN = new THREE.Color('#6f8a3c'), GREY = new THREE.Color('#b3b0a6'), DARK = new THREE.Color('#5a4a34');
function royalPalm(seed, lod, pal) {
  const H = 11.5, rng = makeRng(seed), L = new Leafy(pal, H), top = 7.4, shaft = 1.5, ring = [9, 6, 4][lod];
  const Y = lod === 2 ? [-0.2, 0.5, 4, top] : [-0.2, 0.25, 0.8, 2, 3.4, 5, 6.4, top], R = (y) => 0.19 + 0.05 * Math.exp(-((y - 3.2) ** 2) / 4) + 0.10 * Math.exp(-(y + 0.2) / 0.3) - 0.004 * y;
  L.tube(Y.map((y) => V(0, y, 0)), Y.map(R), ring, { tile: 'palm', col: GREY, shade: (p) => 0.75 + 0.25 * Math.min(1, p.y / 0.9), v: 1 });
  L.tube([V(0, top, 0), V(0, top + 0.25, 0), V(0, top + shaft * 0.7, 0), V(0, top + shaft, 0)], [0.17, 0.205, 0.15, 0.09], ring, { tile: 'palm', col: GREEN, shade: (p, t) => 1.02 - 0.32 * t });
  const c = V(0, top + shaft - 0.7, 0), n = [24, 17, 11][lod], base = top + shaft - 0.06;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, el = 1.34 - 1.45 * f ** 0.9 + (rng.next() - 0.5) * 0.12, az = i * 2.39996 + (rng.next() - 0.5) * 0.25, len = (3.5 + rng.next() * 0.5) * (0.78 + 0.22 * Math.sin(Math.min(1, f * 2.2) * Math.PI / 2));
    L.frond({ base: V(Math.sin(az) * 0.08, base, Math.cos(az) * 0.08), az, el, len, wid: lod === 2 ? 0.92 : 0.78, droop: 0.42 + 0.16 * Math.cos(el) + rng.next() * 0.06, seg: [6, 4, 2][lod], tile: 'coco', tone: 0.50 - 0.26 * f, k: 1.0 - 0.2 * f, fold: lod === 2 ? 0.2 : 0.5, centre: c, round: 0.55 });
  }
  if (lod === 0) for (let i = 0; i < 2; i++) { const az = rng.next() * TAU; L.frond({ base: V(0, top + 0.05, 0), az, el: -0.5, len: 1.0, wid: 0.22, droop: 0.5, seg: 3, tile: 'coco', fold: 0.9, centre: c, round: 0.1, col: DARK, k: 1.1 }); } // the flower stalk under the shaft
  return L;
}
SPECIES.royalPalm = { f: royalPalm, H: 11.5, r: 4.5, pal: 'coco', atlas: 'fronds', near: 44, mid: 110 };
export const ROYAL = { leaf: ['#1f4a2a', '#3f7434', '#8fae50'], bark: '#a9a79f' };
