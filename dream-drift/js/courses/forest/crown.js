// courses/forest/crown.js — leaves for our own trunks: puffs clothed with the kit's leaf cards, dark inside, bright where the moon falls
import * as THREE from 'three';
import { Leafy } from '../../track/kit/trees.js';
import { leafMaterial, Pool } from '../../track/kit/index.js';
import { makeRng } from '../../engine/util.js';
import { TREE, PAL } from './plan.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (x) => Math.max(0, Math.min(1, x));
const pal = (p) => ({ L: p.leaf.map((c) => new THREE.Color(c)), B: new THREE.Color(p.bark || '#6a5d78'), F: new THREE.Color(p.blossom || '#ffffff'), glow: p.glow || 0 });

/** puffs [[x, y, z, r, flat?]] → geometry. per: cards of one puff; size: half a card as a share of the puff; tiles: which leaves */
export function crownGeometry(palette, puffs, { per = 40, size = 0.4, tiles = ['broad', 'fine'], seed = 1, core = 1, hang = 0 } = {}) {
  const rng = makeRng(seed), L = new Leafy(pal(palette), 60), P = puffs.map(([x, y, z, r, f = 0.72]) => ({ c: V(x, y, z), r: V(r, r * f, r) })), d = V(), at = V(), nor = V(), r = V(), u = V(), q2 = V();
  let lo = 1e9, hi = -1e9; const mid = V(); for (const p of P) { lo = Math.min(lo, p.c.y - p.r.y); hi = Math.max(hi, p.c.y + p.r.y); mid.addScaledVector(p.c, 1 / P.length); } mid.y = lo + (hi - lo) * 0.3;
  for (const [pi, p] of P.entries()) {
    if (core) L.blob(p.c, p.r.clone().multiplyScalar(0.78), core > 1 ? 1 : 0, { col: L.shade(0.08 + 0.2 * clamp((p.c.y - lo) / (hi - lo)), 0.75).clone(), tile: tiles[0], leaf: 0, shadeY: 0.5, glow: 0 });
    const off = rng.next() * 6.28;
    for (let i = 0; i < per; i++) {
      const y = 1 - ((i + 0.5) / per) * 1.8, a = off + i * 2.39996, rr = Math.sqrt(Math.max(0, 1 - y * y)); d.set(Math.cos(a) * rr, y, Math.sin(a) * rr); at.copy(d).multiply(p.r).multiplyScalar(0.84 + rng.next() * 0.16).add(p.c);
      if (P.some((o, oi) => oi !== pi && ((at.x - o.c.x) / o.r.x) ** 2 + ((at.y - o.c.y) / o.r.y) ** 2 + ((at.z - o.c.z) / o.r.z) ** 2 < 0.5)) continue;
      nor.copy(d).add(V(rng.next() - 0.5, rng.next() - 0.25, rng.next() - 0.5)).normalize(); r.crossVectors(Math.abs(nor.y) > 0.95 ? V(1, 0, 0) : UP, nor).normalize(); u.crossVectors(nor, r);
      const w = rng.next() * 6.28, z = size * p.r.x * (0.8 + rng.next() * 0.45), R1 = r.clone().multiplyScalar(Math.cos(w) * z).addScaledVector(u, Math.sin(w) * z), U1 = u.clone().multiplyScalar(Math.cos(w) * z).addScaledVector(r, -Math.sin(w) * z);
      const h = clamp((at.y - lo) / (hi - lo)), out = d.y * 0.5 + 0.5, tone = 0.22 + 0.34 * h + 0.42 * out + (rng.next() - 0.5) * 0.22;
      L.card(at, R1, U1, tiles[i % tiles.length], (q) => q2.copy(q).sub(p.c).divide(p.r).normalize().multiplyScalar(0.8).add(d.copy(q).sub(mid).normalize().multiplyScalar(0.6)).addScaledVector(UP, 0.15).normalize(), L.shade(tone, 0.72 + 0.34 * out).clone(), { glow: clamp((0.35 + 0.65 * out) * (palette.glow || 0)), flutter: 0.25, sway: 0.06 });
      if (hang && d.y < -0.1 && rng.next() < hang) { const l = z * (1.1 + rng.next()), b = at.clone().add(V(0, -l * 0.8, 0)); L.card(b, V(Math.cos(w) * z * 0.55, 0, Math.sin(w) * z * 0.55), V(0, l, 0), 'fine', () => nor2.copy(d).setY(0.2).normalize(), L.shade(0.45, 0.85).clone(), { glow: palette.glow || 0, flutter: 0.6, sway: 0.2 }); }
    }
  }
  return L.geometry();
}
const nor2 = V();

// where the limbs of the great tree end (the same list as in tools/blender/courses/forest/tree.py): angle, reach, height
const LIMBS = [[0.35, 43, 60], [1.25, 40, 68], [2.15, 46, 58], [3.05, 38, 66], [3.95, 45, 61], [4.85, 41, 69], [5.65, 44, 57]];
export const BLOSSOM = { leaf: ['#7a3a8c', '#e87fbe', '#ffd6ea'], bark: '#7a5a80', glow: 0.34 };

/** the blossom of the thousand-year tree */
export function greatCrown(K) {
  const puffs = []; LIMBS.forEach(([a, R, y], i) => {
    const p = (q, r, h, s) => puffs.push([Math.sin(q) * r, h, Math.cos(q) * r, s]);
    p(a, R + 3, y + 4, 15.5); p(a + 0.18, R - 12, y + 12, 16); p(a - 0.32, R - 3, y + 1, 12.5); p(a + 0.42, R + 6, y - 4, 11.5); p(a - 0.12, R + 14, y - 5, 10); if (i % 2) p(a + 0.3, R + 13, y - 9, 8.5);
  });
  for (let i = 0; i < 6; i++) puffs.push([Math.sin(i * 1.05) * 15, 82 + (i % 2) * 5, Math.cos(i * 1.05) * 15, 15]); puffs.push([0, 92, 0, 14]);
  const mat = leafMaterial(K, { glow: 1.0, through: 1.5, rough: 0.8 }), o = { size: 0.27, tiles: ['blossom', 'broad', 'fine'], seed: 4, core: 2, hang: 0.35 };
  return new Pool(K, { name: 'great-crown', items: [{ x: TREE.x, y: TREE.y - 1, z: TREE.z }], radius: 70, height: 110, lods: [{ to: 118, cast: true, parts: [{ geo: crownGeometry(BLOSSOM, puffs, { ...o, per: 130 }), mat }] }, { to: Infinity, cast: true, parts: [{ geo: crownGeometry(BLOSSOM, puffs, { ...o, per: 62, size: 0.38 }), mat }] }] });
}

/** crowns for the giant trunks: spots as given to hero(); three kinds of leaf colour */
export function giantCrowns(K, spots, { y = 46 } = {}) {
  const mat = leafMaterial(K, { glow: 1.0, through: 1.1, rough: 0.75 }), kinds = [PAL.wood, PAL.dark, PAL.violet];
  kinds.forEach((p, v) => {
    const items = spots.filter((_, i) => i % kinds.length === v).map((o) => ({ ...o, y: o.y ?? K.height(o.x, o.z) })); if (!items.length) return;
    const rng = makeRng(70 + v), puffs = [[0, y + 3, 0, 9.5]]; for (let i = 0; i < 7; i++) { const a = i * 0.9 + rng.next() * 0.4, R = 9 + rng.next() * 4; puffs.push([Math.sin(a) * R, y - 6 + rng.next() * 9, Math.cos(a) * R, 6.5 + rng.next() * 2.6]); }
    const g = [[46, 0.34], [20, 0.5], [9, 0.72]].map(([per, size]) => crownGeometry(p, puffs, { per, size, seed: 5 + v, hang: per > 40 ? 0.3 : 0 }));
    new Pool(K, { name: 'giant-crown', items, radius: 22, height: 2 * y, lods: [{ to: 52, cast: true, parts: [{ geo: g[0], mat }] }, { to: 120, cast: true, parts: [{ geo: g[1], mat }] }, { to: Infinity, parts: [{ geo: g[2], mat, receive: false }] }] });
  });
}
