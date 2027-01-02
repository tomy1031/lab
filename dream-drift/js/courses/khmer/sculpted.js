// js/courses/khmer/sculpted.js — puts the shapes of beasts.js (animals, heads, hair; sculpted by tools/blender/courses/khmer/animals.py) into a part,
// with the colours of its coat.
import * as THREE from 'three';
import BEASTS from './beasts.js';

const bytes = (t) => { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }, RAW = new Map();
function raw(name, q, flat = 0) { // flat: everything above this height is pressed together (hair under a hat)
  const key = name + q + '|' + flat; if (RAW.has(key)) return RAW.get(key); const [n, m, t] = BEASTS[name][q], d = bytes(t), P = new Int16Array(d.buffer, 0, n * 3), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, (v) => v / 8000), 3)); if (flat) { const A = g.attributes.position; for (let i = 0; i < n; i++) { const y = A.getY(i), k = Math.max(0, Math.min(1, (y - flat + 0.05) / 0.06)); A.setXYZ(i, A.getX(i) * (1 - 0.14 * k), y > flat ? flat + (y - flat) * 0.65 : y, A.getZ(i) * (1 - 0.2 * k)); } } g.setIndex(Array.from(new Uint16Array(d.buffer, n * 6, m * 3))); g.computeVertexNormals(); const e = { g, C: d.subarray(n * 6 + m * 6) }; RAW.set(key, e); return e;
}
/** coat: a name, or [light, shade, second colour]. The rest of an animal (horn, hoof, muzzle, eye, ear) has its own colours */
export const COATS = { white: ['#efebe3', '#a99c8f', '#8f8780'], bull: ['#ebe6dc', '#9d9085', '#4b413c'], tan: ['#a97a52', '#6b452c', '#7a5036'], buffalo: ['#5b5553', '#262323', '#a39786'], dog: ['#b98c58', '#7d5534', '#64452f'], dogPale: ['#e4d3b0', '#a88c64', '#a88a62'], dogDark: ['#4a3a30', '#241c18', '#b58a58'] };
const KINDS = { horn: '#7d7064', hoof: '#3a322c', muzzle: '#5d504b', eye: '#15100d', ear: '#d9b6a2' };
export function beast(b, name, q, coat = 'white', o = {}) {
  const { g, C } = raw(name, q, o.flat), from = b.count; b.add(g, { surf: 'smooth', gloss: 0.12, ...o }); const [L, D, S] = (COATS[coat] || coat).map((c) => new THREE.Color(c)), K = [null, KINDS.horn, KINDS.hoof, coat === 'tan' || /^dog/.test(coat) ? '#6d4c39' : KINDS.muzzle, KINDS.eye, null].map((c) => c && new THREE.Color(c)), ear = new THREE.Color(KINDS.ear), c = new THREE.Color();
  for (let i = from, k = 0; i < b.count; i++, k += 3) { const t = C[k] / 255, own = K[C[k + 2]], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2]; if (own) c.copy(own).multiplyScalar(0.45 + 0.6 * t); else { c.copy(D).lerp(L, Math.min(1, t * 1.12)).lerp(S, coat === 'bull' && z < 1.05 ? Math.max(0, Math.min(1, (z - 0.12 + (y - 0.9) * 0.45) * 5)) * Math.max(0, Math.min(1, (y - 0.62 + z * 0.12) * 5)) * Math.max(0, Math.min(1, (1.02 - z) * 9)) : C[k + 1] / 255); // a bull's neck and hump are nearly black
      if (C[k + 2] === 5) c.lerp(ear, 0.18); c.multiplyScalar(0.62 + 0.4 * t); } b.c[i * 3] = c.r; b.c[i * 3 + 1] = c.g; b.c[i * 3 + 2] = c.b; if (C[k + 2] === 4) b.s[i * 4 + 1] = 230; } return b;
}
