// js/objects/weapon-mesh.js — the arsenal, as faceted indigo steel. Local frame: the hand at the origin, −Z forward.
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { lit } from '../gfx/materials.js';
const M = {}, mat = (k) => (M[k] ||= ({
  steel: () => lit(0x33425f, { roughness: 0.3, metalness: 0.45, env: 1.2, facet: true }), dark: () => lit(0x161d2e, { roughness: 0.6, env: 0.6, facet: true }),
  edge: () => lit(0xdbe7f4, { roughness: 0.12, metalness: 0.5, env: 1.5, facet: true }), wood: () => lit(0x9b6d42, { roughness: 0.6, facet: true }), cord: () => lit(0x3b4a78, { roughness: 0.9, facet: true }),
  jade: () => lit(COLORS.glass, { roughness: 0.1, env: 1.6, facet: true, transparent: true, opacity: 0.86 }),
  shu: () => new THREE.MeshBasicMaterial({ color: COLORS.shu, toneMapped: false }), gold: () => new THREE.MeshBasicMaterial({ color: COLORS.gold, toneMapped: false }), ice: () => lit(0x8fc8f2, { roughness: 0.08, env: 1.5, facet: true, transparent: true, opacity: 0.8 }),
})[k]());
const B = (g, m, w, h, d, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(m)); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
const pipGeo = new THREE.OctahedronGeometry(0.0062, 0), pips = (g, n, at) => { const im = g.userData.pips = new THREE.InstancedMesh(pipGeo, mat('gold'), n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, m.makeTranslation(...at(i))); im.frustumCulled = false; g.add(im); };
const splinter = new THREE.OctahedronGeometry(1, 0).scale(0.032, 0.014, 0.15);   // one for all of them: a new one falls with almost every figure
export const WEAPONS = {
  // a piece of the one you just shattered
  shard: (g) => { const o = new THREE.Mesh(splinter, mat('jade')); o.position.z = -0.03; g.add(o); },
  pistol: (g) => { B(g, 'steel', 0.034, 0.042, 0.2, 0, 0.062, -0.075); B(g, 'dark', 0.028, 0.024, 0.17, 0, 0.032, -0.06); B(g, 'dark', 0.03, 0.115, 0.046, 0, -0.018, 0.01, 0.22); B(g, 'steel', 0.008, 0.012, 0.01, 0, 0.09, -0.165); pips(g, 4, (i) => [0, 0.0885, -0.02 + i * -0.024]); },
  smg: (g) => { B(g, 'steel', 0.042, 0.06, 0.27, 0, 0.056, -0.08); B(g, 'dark', 0.02, 0.02, 0.1, 0, 0.064, -0.26); B(g, 'dark', 0.032, 0.11, 0.044, 0, -0.02, 0.02, 0.2); B(g, 'dark', 0.026, 0.17, 0.036, 0, -0.045, -0.13, -0.1); B(g, 'steel', 0.02, 0.036, 0.12, 0, 0.05, 0.12); pips(g, 8, (i) => [0, 0.092, 0.03 - i * 0.026]); },
  shotgun: (g) => { for (const x of [-0.014, 0.014]) B(g, 'steel', 0.025, 0.027, 0.46, x, 0.062, -0.26); B(g, 'wood', 0.042, 0.032, 0.16, 0, 0.034, -0.22); B(g, 'dark', 0.044, 0.05, 0.1, 0, 0.052, 0); B(g, 'wood', 0.034, 0.11, 0.05, 0, -0.012, 0.045, 0.5); pips(g, 2, (i) => [i ? 0.014 : -0.014, 0.082, -0.03]); },
  katana: (g) => { const s = new THREE.Shape(); s.moveTo(0, -0.013); s.lineTo(0.66, 0.012); s.lineTo(0.74, 0.05); s.lineTo(0.62, 0.042); s.lineTo(0, 0.014); const e = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false }).translate(0, 0, -0.0025).rotateY(Math.PI / 2), mat('edge')); e.position.z = -0.08; g.add(e); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 8), mat('dark')); t.rotation.x = Math.PI / 2; t.position.z = -0.075; g.add(t); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.017, 0.25, 6), mat('cord')); c.rotation.x = Math.PI / 2; c.position.z = 0.055; g.add(c); },
  star: (g) => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 0.022 : 0.072; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const h = new THREE.Path(); h.absarc(0, 0, 0.009, 0, 6.283, true); s.holes.push(h); g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false, curveSegments: 4 }).rotateX(Math.PI / 2), mat('steel'))); },
  fan: (g) => { for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.29, p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.005, 0.22).translate(0, 0, -0.13), mat(i % 2 ? 'steel' : 'edge')); p.rotation.y = a; p.position.y = i * 0.0012; g.add(p); } const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), mat('shu')); g.add(c); },
  bomb: (g) => { g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 0), mat('dark'))); const r = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.007, 4, 9), mat('shu')); r.rotation.x = 1.2; g.add(r); const f = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 5), mat('shu')); f.position.y = 0.062; g.add(f); },
  hush: (g) => { g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 1), mat('ice'))); const r = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), mat('steel')); g.add(r); },
  // it runs when you run; hold it tight and it runs the other way
  watch: (g) => { const f = new THREE.Group(), C = (m, r, h, z, n = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2), mat(m)); o.position.set(0, 0.062, z); g.add(o); return o; }; C('steel', 0.052, 0.016, -0.03); C('edge', 0.044, 0.004, -0.021); C('dark', 0.005, 0.006, -0.0165, 6);
    B(g, 'steel', 0.012, 0.018, 0.012, 0, 0.122, -0.03); const r = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 4, 10), mat('steel')); r.position.set(0, 0.142, -0.03); g.add(r); f.position.set(0, 0.062, -0.0175); const a = B(f, 'dark', 0.0045, 0.036, 0.002, 0, 0.016, 0), b = new THREE.Group(); B(b, 'dark', 0.006, 0.024, 0.002, 0, 0.01, 0.001); f.add(b); g.add(f);
    pips(g, 8, (i) => [Math.sin(i / 8 * 6.2832) * 0.036, 0.062 + Math.cos(i / 8 * 6.2832) * 0.036, -0.0185]); g.userData.turn = (s) => { f.rotation.z -= s * 5; b.rotation.z += s * 4.6; }; },
  bow: (g) => { const c = new THREE.CatmullRomCurve3([[0, 0.5, 0.17], [0, 0.4, 0.07], [0, 0.2, -0.03], [0, 0, 0], [0, -0.2, -0.03], [0, -0.34, 0.06], [0, -0.42, 0.17]].map((p) => new THREE.Vector3(...p))); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 18, 0.011, 5), mat('dark'))); B(g, 'cord', 0.026, 0.1, 0.028, 0, 0, 0);
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([0, 1, 2].map(() => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0x1c2a4c })); l.frustumCulled = false; const a = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.62, 5).rotateX(Math.PI / 2).translate(0, 0, -0.31), mat('wood')), tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.64), mat('gold')); a.add(sh, tip); g.add(l, a);
    g.userData.draw = (z, show = true) => { const p = l.geometry.attributes.position; p.setXYZ(0, 0, 0.5, 0.17); p.setXYZ(1, 0, 0.02, 0.17 + z); p.setXYZ(2, 0, -0.42, 0.17); p.needsUpdate = true; a.position.set(0, 0.02, 0.17 + z); a.visible = show; }; g.userData.draw(0); pips(g, 6, (i) => [0.02, -0.03 + i * 0.012, 0.012]); },
};
// ammo: how many; aim: held along the pointing direction (a gun) instead of along the fist (a blade)
export const SPEC = {
  shard: { mass: 0.15, r: 0.055, g: 0.5, min: 8, pierce: 2 },
  pistol: { mass: 0.5, r: 0.06, ammo: 4, aim: true, gun: { speed: 24, gap: 0.16, n: 1, spread: 0 } }, smg: { mass: 0.7, r: 0.07, ammo: 16, aim: true, gun: { speed: 22, gap: 0.085, n: 1, spread: 0.035, auto: true } },
  shotgun: { mass: 0.9, r: 0.08, ammo: 2, aim: true, gun: { speed: 20, gap: 0.4, n: 8, spread: 0.11 } }, katana: { mass: 0.5, r: 0.03, blade: 0.8 },
  star: { mass: 0.08, r: 0.07, g: 0.5, min: 9, pierce: 3 }, fan: { mass: 0.2, r: 0.1, g: 0, min: 6, pierce: 9, back: true }, bomb: { mass: 0.3, r: 0.055 }, hush: { mass: 0.3, r: 0.055 }, bow: { mass: 0.4, r: 0.05, ammo: 6, aim: true, bow: true },
  watch: { mass: 0.2, r: 0.055, ammo: 8, aim: true, spring: 3 },   // spring: game seconds it can take back
};
