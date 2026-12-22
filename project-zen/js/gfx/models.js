// js/gfx/models.js — the buildings, trains and statues of the worlds (Polyfork, CC BY 4.0: models/CREDITS.md), baked by
// tools/bake-models.mjs into shape + lightness only. geometry(name, dark, light) paints that lightness between two colours.
import * as THREE from 'three';
let bin = null, index = null;
export async function loadModels(base = './models/') { try { const [i, b] = await Promise.all([fetch(base + 'zen.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }), fetch(base + 'zen.bin').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })]); index = i; bin = b; } catch (e) { console.warn('models: ' + e.message); } return !!bin; }
export const names = () => Object.keys(index || {});
export const size = (n) => index?.[n] ? index[n].hi.map((v, i) => v - index[n].lo[i]) : [1, 1, 1];
// centred on x / z, standing on y = 0
export function geometry(name, dark, light) {
  const g = new THREE.BufferGeometry(), m = index?.[name]; if (!m) return new THREE.BoxGeometry(0.001, 0.001, 0.001);
  const q = new Uint16Array(bin, m.p, m.nv * 3), l = new Uint8Array(bin, m.l, m.nv), p = new Float32Array(m.nv * 3), c = new Float32Array(m.nv * 3), a = new THREE.Color(dark), b = new THREE.Color(light), s = m.hi.map((v, i) => v - m.lo[i]);
  for (let i = 0; i < m.nv; i++) { p[i * 3] = (q[i * 3] / 65535 - 0.5) * s[0]; p[i * 3 + 1] = q[i * 3 + 1] / 65535 * s[1]; p[i * 3 + 2] = (q[i * 3 + 2] / 65535 - 0.5) * s[2]; const k = l[i] / 255; c[i * 3] = a.r + (b.r - a.r) * k; c[i * 3 + 1] = a.g + (b.g - a.g) * k; c[i * 3 + 2] = a.b + (b.b - a.b) * k; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, m.i, m.ni), 1)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.nv * 3).fill(0.577), 3)); return g;
}
