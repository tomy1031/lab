// courses/angkor/land.js — the ground, the moats and ponds, the grass, and the orange dust that feathers over the asphalt
import * as THREE from 'three';
import { texture, has } from '../../engine/assets.js';
import { shapeDist } from '../../track/kit/index.js';
import { fbm2 } from '../../track/kit/land.js';
import * as P from './plan.js';

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const LAYERS = [
  { tex: 'grass', colors: ['#56762f', '#86984a'], size: 2.8 },
  { tex: 'gravel', colors: ['#a8683f', '#c08758'], size: 3.4, contrast: 0.5 },         // orange laterite dust
  { tex: 'litter', colors: ['#6b4f34', '#80603d'], size: 2.6 },                          // swept forest floor
  { tex: 'mud', colors: ['#6e5236', '#8a6a45'], size: 3.6, gloss: 0.3 },
];
export const forest = (x, z) => { // 0 open lawn … 1 forest floor
  const m = Math.max(Math.abs(x), Math.abs(z));
  if (m < P.MOAT.in) return x < -20 && Math.abs(z) < 44 ? 0 : sm(44, 54, m);
  let f = 1;
  f *= 1 - sm(20, 0, shapeDist({ rect: [-150, -34, 170, 104] }, x, z));                  // the front of the temple and Trapeang Seh
  f *= 1 - sm(16, 0, shapeDist({ rect: [-88, 40, 60, 100] }, x, z));
  f *= 1 - sm(18, 0, shapeDist({ poly: [[-26, -262], [-26, -196], [-90, -192], [-168, -190], [-176, -214], [-150, -262]] }, x, z)); // the royal square
  f *= 1 - sm(12, 0, shapeDist({ rect: [150, 34, 60, 96] }, x, z));
  return f;
};

export function land(K, { track }) {
  const B = P.banks(track);
  const near = [P.SEH, P.CITY_MOAT, P.BAYON_POOL, P.SRAH_SRANG];
  K.terrain({
    size: 940, hills: 3.4, flat: 30, rise: 120, below: 0.3, base: -0.6, patches: 0.25, roadBand: 2.4, slope: [0.9, 1.5],
    layers: LAYERS, auto: { road: 1, steep: 3, patch: null, shore: null },
    shape(x, z, y, i) {
      if (P.inBox(B.inn, x, z) < 0.1) return -0.25 + 0.5 * fbm2(x * 0.05, z * 0.05, 2);
      const out = Math.max(P.inBox(B.out, x, z), P.GAP - i.edge);
      if (out < -0.1) return -5;
      if (out < 5) y = y * sm(0, 5, out) - 0.3 * (1 - sm(0, 5, out));
      // Phnom Bakheng, the only hill
      const b = Math.hypot(x - P.BAKHENG.x, z - P.BAKHENG.z) / P.BAKHENG.r; if (b < 1) y += P.BAKHENG.h * (1 - b * b) ** 2 * (0.8 + 0.4 * fbm2(x * 0.03, z * 0.03, 3));
      // earth banks: ponds and the moat of the great city; the road crosses that on its causeway
      for (const s of near) {
        const d = shapeDist(s, x, z); if (d > 7) continue;
        const u = sm(6, -5, d) * sm(0.6, 5, i.edge); y = y * (1 - u) + (-6.2) * u;
      }
      const r = shapeDist(P.RIVER, x, z); if (r < 9) { const u = sm(8, -5, r) * (i.roadY > 3 ? 1 : sm(1, 7, i.edge)); y = y * (1 - u) - 6.5 * u; }
      return y;
    },
    mix(x, y, z, i) { // shares of dust, forest floor, mud
      const f = forest(x, z), wet = y < -1.3 ? 1 : 0, n = fbm2(x * 0.09, z * 0.09, 3);
      return [Math.max(sm(0.62, 0.72, n) * 0.6 * (1 - f), i.edge < 9 ? sm(9, 1, i.edge) * sm(0.35, 0.62, n) : 0), f * sm(0.18, 0.5, n + 0.18) * (i.edge > 3 ? 1 : 0.4), wet * 0.9];
    },
  });
  const deep = { kind: 'moat', shallow: '#59603a', deep: '#1f2b22', wave: 0.10, clear: 0.2, depth: 5, bank: ['#1c2817', 0.16, 0.7] };
  const w = {};
  w.moat = K.water({ rect: [0, 0, P.MOAT.out * 2 + 6, P.MOAT.out * 2 + 6] }, { level: P.WATER, ...deep });
  w.srah = K.water(P.SRAH_SRANG, { level: P.WATER + 0.1, ...deep, wave: 0.2 });
  w.seh = K.water(P.SEH, { level: P.WATER + 0.3, ...deep, wave: 0.12 });
  w.city = K.water(P.CITY_MOAT, { level: P.WATER - 0.2, ...deep });
  w.pool = K.water(P.BAYON_POOL, { level: P.WATER + 0.4, ...deep, wave: 0.12 });
  w.river = K.water(P.RIVER, { level: P.WATER - 0.6, kind: 'mekong', flow: 1 });
  return w;
}

// The real road has no kerb: the asphalt crumbles into orange dust. A ribbon on each side, thick outside, thin and torn inside.
export function dust(K, { track }, stretches) {
  const file = 'tex/road/laterite_c.webp'; if (!has(file)) return;
  const map = texture(file, { aniso: 8 });
  const m = new THREE.MeshStandardMaterial({ color: '#d8a27a', roughness: 0.97, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tD = { value: map };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aD; varying vec2 vD; varying vec3 vGd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = aD; vGd = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vD; varying vec3 vGd; uniform sampler2D tD;
      float dh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float dn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dh(i), dh(i + vec2(1, 0)), f.x), mix(dh(i + vec2(0, 1)), dh(i + 1.0), f.x), f.y); }`)
      .replace('#include <color_fragment>', `
        vec3 c = texture2D(tD, vGd.xz * 0.23).rgb * 1.7, c2 = texture2D(tD, vGd.zx * 0.061 + 0.4).rgb * 1.7;
        float a = dn(vGd.xz * 0.16) * 0.55 + dn(vGd.xz * 0.7) * 0.3 + dn(vGd.xz * 3.1) * 0.15;
        diffuseColor.rgb *= mix(c, c2, 0.4) * (0.82 + 0.3 * a);
        diffuseColor.a *= smoothstep(0.0, 0.34, vD.x * 1.25 - a * 0.78) * vD.y;`);
  };
  m.customProgramCacheKey = () => 'angkor-dust';
  const T = track, N = T.N, pos = [], nor = [], ad = [], idx = [], v = new THREE.Vector3(), W = 4.6;
  for (const [from, to, width = 1] of stretches) for (const s of [-1, 1]) {
    const k0 = Math.round(from * N), k1 = Math.round(to * N);
    for (let k = k0; k <= k1; k++) {
      const kk = ((k % N) + N) % N, hw = T.HW[kk], end = Math.min(1, (k - k0) / 6, (k1 - k) / 6), w = Math.min(W * width, hw * 0.62), o = pos.length / 3, U = T.U[kk];
      [[hw - w, 0], [hw - w * 0.55, 0.45], [hw + 0.02, 1], [hw + T.curb + 0.3, 1.1]].forEach(([d, q]) => { v.copy(T.P[kk]).addScaledVector(T.R[kk], d * s).addScaledVector(U, 0.012); pos.push(v.x, v.y, v.z); nor.push(U.x, U.y, U.z); ad.push(q, end); });
      if (k > k0) for (let i = 0; i < 3; i++) { const a = o - 4 + i, b = a + 1, c = o + i, e = c + 1; if (s > 0) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(ad, 2)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'road-dust'; return K.add(mesh);
}
