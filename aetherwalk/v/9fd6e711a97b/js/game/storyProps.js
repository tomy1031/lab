// js/game/storyProps.js — 物語の小道具（手に持つ物と、場面に置く物）。どれもコードで形を作る
import * as THREE from 'three';
import { glowBlend } from '../world/art.js';
import { part, merge, G } from '../world/geo.js';

const cache = new Map();
let MAT = null, GLOW = null;
const mat = (ctx) => MAT || (MAT = ctx.world.art.figure({ vertexColors: true, side: THREE.DoubleSide, rim: 0.5, name: 'story-prop' }));
const glow = (color = 0xffffff, opacity = 1) => glowBlend(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
const geo = (k, make) => { if (!cache.has(k)) cache.set(k, make()); return cache.get(k); };

/** 丸いハーブパン：こんがりした皮、十字の切れ目、緑の葉 */
const loaf = (x, y, z, s = 1, ry = 0) => {
  const crust = (p, n) => { const t = Math.max(0, n.y), k = 0.5 + 0.5 * t; return [0.66 * k + 0.12, 0.34 * k + 0.05, 0.1 * k + 0.012]; };
  const P = [part(new THREE.SphereGeometry(0.1 * s, 14, 9), { pos: [x, y, z], scale: [1.25, 0.72, 0.95], rot: [0, ry, 0], color: crust, smooth: true })];
  for (let i = -1; i <= 1; i++) P.push(part(G.box(0.012 * s, 0.012 * s, 0.11 * s), { pos: [x + i * 0.055 * s * Math.cos(ry), y + 0.068 * s - Math.abs(i) * 0.008 * s, z - i * 0.055 * s * Math.sin(ry)], rot: [0, ry + 0.55, 0], color: 0xf4dca8 }));
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.03 + (i % 3) * 0.022; P.push(part(G.ico(0.011 * s, 0), { pos: [x + Math.cos(a) * r * s * 1.3, y + (0.069 - r * 0.22) * s, z + Math.sin(a) * r * s], scale: [1.5, 0.5, 1], color: i % 2 ? 0x5f9a3a : 0x86b84c })); }
  return P;
};
const basket = () => {
  const P = []; const N = 14;
  P.push(part(G.cyl(0.16, 0.125, 0.012, N), { pos: [0, 0.006, 0], color: 0x8a5a2c }));
  for (let r = 0; r < 5; r++) for (let i = 0; i < N; i++) { const a = (i + (r % 2) * 0.5) / N * Math.PI * 2, R = 0.13 + r * 0.0085; P.push(part(G.box(0.062, 0.022, 0.012), { pos: [Math.sin(a) * R, 0.018 + r * 0.023, Math.cos(a) * R], rot: [0, a, 0], color: (i + r) % 2 ? 0xb98044 : 0xa06a34 })); }
  P.push(part(G.torus(0.17, 0.011, 6, 22), { pos: [0, 0.13, 0], rot: [Math.PI / 2, 0, 0], color: 0xc48c4c }));
  P.push(part(G.disc(0.155, 14), { pos: [0, 0.112, 0], color: 0xf6efe0 }));
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; P.push(part(G.box(0.07, 0.05, 0.006), { pos: [Math.sin(a) * 0.176, 0.112, Math.cos(a) * 0.176], rot: [-0.3, a, 0.1 * (i % 2 ? 1 : -1)], color: i % 2 ? 0xffffff : 0xdfeaf4 })); }
  return P;
};
const sword = () => {
  const P = [];
  P.push(part(G.box(0.05, 0.86, 0.012), { pos: [0, 0.56, 0], bottom: 0x8fc4d8, top: 0xf2fdff }), part(G.cone(0.036, 0.12, 4), { pos: [0, 1.05, 0], scale: [1, 1, 0.35], rot: [0, Math.PI / 4, 0], color: 0xf4fdff }), part(G.box(0.012, 0.8, 0.017), { pos: [0, 0.54, 0], color: 0xbfeaf6 }));
  P.push(part(G.box(0.2, 0.035, 0.045), { pos: [0, 0.115, 0], color: 0xd9a93e }), part(G.octa(0.032), { pos: [0, 0.115, 0.022], color: 0x3fd4e8, glow: 1 }));
  for (const s of [-1, 1]) P.push(part(G.cone(0.03, 0.09, 5), { pos: [s * 0.125, 0.128, 0], rot: [0, 0, -s * 1.2], color: 0xf0c65c }));
  P.push(part(G.cyl(0.016, 0.018, 0.17, 7), { pos: [0, 0.015, 0], color: 0x34507c }), part(G.ico(0.028, 0), { pos: [0, -0.08, 0], color: 0xe2b448 }));
  return P;
};
const MAKE = {
  bread: () => ({ geo: () => merge([...loaf(0, 0.09, 0, 1, 0.4)]), bone: 'chest', at: [0, -0.02, -0.29], scale: 1 }),
  basket: () => ({ geo: () => merge([...basket(), ...loaf(-0.05, 0.13, 0.03, 0.82, 0.5), ...loaf(0.06, 0.135, -0.02, 0.8, -0.6), ...loaf(0, 0.17, -0.05, 0.74, 1.4)]), bone: 'chest', at: [0, -0.13, -0.3] }),
  soup: () => ({ geo: () => merge([part(G.cyl(0.1, 0.055, 0.075, 12), { pos: [0, 0.04, 0], color: 0x9c6434 }), part(G.torus(0.1, 0.009, 5, 18), { pos: [0, 0.078, 0], rot: [Math.PI / 2, 0, 0], color: 0xc58a4e }), part(G.disc(0.092, 14), { pos: [0, 0.07, 0], color: 0xf0b25a }), ...[[0.03, 0.02], [-0.04, -0.01], [0.01, -0.045]].map(([x, z], i) => part(G.ico(0.015, 0), { pos: [x, 0.073, z], color: [0xe0693a, 0x7fae48, 0xf4ead0][i] }))]), bone: 'chest', at: [0, -0.06, -0.29], steam: true }),
  scarf: () => ({ geo: () => { const g = new THREE.PlaneGeometry(0.52, 0.34, 14, 6); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 15) * 0.018 - Math.pow(Math.abs(p.getX(i)) * 2, 2) * 0.07); return merge([part(g, { color: (q) => (Math.abs(q.y) > 0.135 ? [0.85, 0.62, 0.2] : [0.06, 0.3 + q.y * 0.2, 0.62]), smooth: true })]); }, bone: 'chest', at: [0, 0.0, -0.3], rot: [-0.35, 0, 0] }),
  sword: () => ({ geo: () => merge(sword()), bone: 'haR', at: [0, -0.05, -0.02], rot: [-1.45, 0, 0.1] }),
  sword2: () => ({ geo: () => merge(sword()), bone: 'chest', at: [-0.34, -0.12, -0.3], rot: [0, 0, -Math.PI / 2] }),
  char: () => ({ geo: () => merge([part(new THREE.SphereGeometry(0.1, 12, 8), { pos: [0, 0.09, 0], scale: [1.2, 0.66, 0.95], color: (p, n) => { const k = 0.02 + 0.03 * Math.max(0, n.y); return [k * 1.25, k, k * 0.85]; }, jitter: 0.006 })]), bone: 'chest', at: [0, -0.02, -0.29], smoke: true }),
};
/** 人の手もとに持たせる物（人形の骨につける） */
export function makeHeldProp(ctx, name) {
  const f = MAKE[name]; if (!f) return null;
  const d = f(), m = new THREE.Mesh(geo('held-' + name, d.geo), mat(ctx)); m.castShadow = true;
  m.position.set(...d.at); if (d.rot) m.rotation.set(...d.rot); if (d.scale) m.scale.setScalar(d.scale); m.userData.bone = d.bone; m.name = 'story-' + name;
  return m;
}
/** 場面に置く物 */
export function makeSetProp(ctx, name) {
  const mk = {
    loaf: () => merge(loaf(0, 0.06, 0, 1, 0.3)), basket: () => merge([...basket(), ...loaf(-0.05, 0.13, 0.03, 0.82, 0.5), ...loaf(0.06, 0.135, -0.02, 0.8, -0.6), ...loaf(0, 0.17, -0.05, 0.74, 1.4)]), sword: () => merge(sword()),
    cloth: () => { const g = new THREE.PlaneGeometry(1.5, 1.3, 10, 9).rotateX(-Math.PI / 2); return merge([part(g, { color: (p) => ((Math.floor((p.x + 9) * 5) + Math.floor((p.z + 9) * 5)) % 2 ? [0.86, 0.9, 0.95] : [0.32, 0.55, 0.78]), jitter: 0.008 })]); },
    // 市場の布の棚
    clothstall: () => { const P = [part(G.box(1.9, 0.06, 0.7), { pos: [0, 0.82, 0], color: 0x8a5a30 })]; for (const x of [-0.85, 0.85]) for (const z of [-0.28, 0.28]) P.push(part(G.box(0.07, 0.82, 0.07), { pos: [x, 0.41, z], color: 0x6a4322 })); const C = [0x2a6fb8, 0xc8503c, 0xe2b23e, 0x4b9a68, 0x7e58a8, 0xe08a9c]; for (let i = 0; i < 12; i++) P.push(part(G.box(0.26, 0.07, 0.42), { pos: [-0.72 + (i % 6) * 0.29, 0.89 + Math.floor(i / 6) * 0.072, 0.02 * (i % 3)], rot: [0, 0.05 * ((i % 3) - 1), 0], color: C[(i * 5 + Math.floor(i / 6)) % 6], jitter: 0.004 })); return merge(P); },
    // 焚き火の薪と石
    logs: () => { const P = []; for (let i = 0; i < 5; i++) { const a = i * 1.257; P.push(part(G.cyl(0.035, 0.045, 0.46, 6), { pos: [Math.sin(a) * 0.09, 0.12, Math.cos(a) * 0.09], rot: [Math.cos(a) * 0.95, 0, -Math.sin(a) * 0.95], color: i % 2 ? 0x5a3a26 : 0x6f4a30, glow: (p) => 0.5 * Math.max(0, 1 - Math.hypot(p.x, p.z) * 5) })); } for (let i = 0; i < 9; i++) { const a = i * 0.698; P.push(part(G.dodeca(0.075), { pos: [Math.sin(a) * 0.32, 0.035, Math.cos(a) * 0.32], scale: [1, 0.75, 1], rot: [i, i * 2, 0], color: i % 2 ? 0x77706c : 0x8a827a, jitter: 0.012 })); } return merge(P); },
    oven: () => { const P = [part(G.box(1.3, 0.8, 1), { pos: [0, 0.4, 0], bottom: 0x4a4550, top: 0x837a78, jitter: 0.02 }), part(new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), { pos: [0, 0.8, 0], scale: [1, 0.85, 0.8], color: 0x8d7f76, jitter: 0.02 }), part(G.box(0.5, 0.36, 0.06), { pos: [0, 0.98, 0.49], color: 0x1c1210 }), part(G.box(0.4, 0.24, 0.05), { pos: [0, 0.94, 0.505], color: 0xff8a2a, glow: 1 }), part(G.box(0.26, 0.9, 0.26), { pos: [0.3, 1.5, -0.2], color: 0x6f6660, jitter: 0.015 })]; return merge(P); },
  }[name];
  if (!mk) return null;
  const m = new THREE.Mesh(geo('set-' + name, mk), mat(ctx)); m.castShadow = true; m.name = 'story-set-' + name; return m;
}

/** 光の輪・光の柱・光る玉（加算） */
export function glowRing(r = 1, w = 0.04, color = 0x9ff2ff, opacity = 0.7) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 6, 64).rotateX(Math.PI / 2), glow(color, opacity)); m.userData.own = true; m.name = 'glow-ring'; return m; }
export function glowPillar(r = 0.5, h = 30, color = 0x9ff2ff, opacity = 0.4) {
  const g = new THREE.CylinderGeometry(r, r, h, 20, 1, true).translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) }, a: { value: opacity } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 u; varying float f; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); f=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz))); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'uniform vec3 c; uniform float a; varying vec2 u; varying float f; void main(){ gl_FragColor=vec4(c*a*pow(1.-u.y,1.6)*(.2+.8*f),1.); }' }));
  m.userData.own = true; m.name = 'glow-pillar'; m.frustumCulled = false; return m;
}

/** 雨：カメラのまわりだけに降る線 */
export function makeRain(n = 900, color = 0xb8d4ff, op = 0.34) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 6), e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const x = Math.random() * 24 - 12, y = Math.random() * 14, z = Math.random() * 24 - 12; for (let k = 0; k < 2; k++) { a.set([x, y, z], i * 6 + k * 3); e[i * 2 + k] = k; } }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, o: { value: new THREE.Vector3() }, c: { value: new THREE.Color(color) }, a: { value: op } }, transparent: true, depthWrite: false,
    vertexShader: 'uniform float t; uniform vec3 o; attribute float e; varying float v; void main(){ vec3 p=position; p.y=mod(p.y-t*17.-o.y,14.)-5.; p.x=mod(p.x-o.x+t*2.2,24.)-12.; p.z=mod(p.z-o.z,24.)-12.; p+=o; p.y+=e*.55; p.x-=e*.075; v=e; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'uniform vec3 c; uniform float a; varying float v; void main(){ gl_FragColor=vec4(c,a*(1.-v)); }' }));
  m.frustumCulled = false; m.name = 'fx-rain'; m.userData.own = true;
  m.userData.tick = (dt, cam) => { m.material.uniforms.t.value += dt; m.material.uniforms.o.value.setFromMatrixPosition(cam.matrixWorld); };
  return m;
}
