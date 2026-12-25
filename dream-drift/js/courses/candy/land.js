// courses/candy/land.js — the island is a layer cake that floats in the clouds: lawns of pistachio sugar and paths of caramel crumbs on
// top, icing that runs over the edge, sponge, cream and jam below. The chocolate river, its pool and the fall off the edge of the world.
import * as THREE from 'three';
import { light } from '../../track/sky.js';
import { kitTexture, shapeDist } from '../../track/kit/index.js';
import { roadFinder } from '../../track/kit/scatter.js';
import { fbm2, noise2 } from '../../track/kit/land.js';
import { AT, FALL, ISLAND, POOL, RIVER, SEA, SPOTS, mix, rim, smooth } from './plan.js';
import { sweet } from './stuff.js';

const river = (x, z) => Math.min(shapeDist(RIVER, x, z), shapeDist(POOL, x, z));
export const flowY = (x, z) => { const t = smooth(20, 116, z); return mix(10.2, FALL.top, t); };                 // the level of the chocolate: it runs down to the edge
export const riverDist = river;

/** lawns that follow the height of the nearest stretches of road, rolling a little farther away */
function heights(track) {
  const P = []; for (let k = 0; k < track.N; k += 7) { const f = k / track.N; if (f < AT.sky[0] + 0.01 || f > AT.sky[1] + 0.012) P.push(track.P[k]); }
  return (x, z) => { let s = 0, w = 0; for (const p of P) { const d = (p.x - x) ** 2 + (p.z - z) ** 2 + 40, q = 1 / (d * d); s += p.y * q; w += q; } return s / w; };
}

export function buildLand(ctx, K) {
  const plain = heights(ctx.track), paved = (x, z) => Math.max(1 - smooth(30, 44, Math.abs(x) + (z < -78 || z > 215 ? 60 : 0)), 1 - smooth(20, 26, Math.hypot(x - SPOTS.square.circle[0], z - SPOTS.square.circle[1])));
  const shape = (x, z, _, info) => {
    const d = rim(x, z), e = info.edge, f = info.k / ctx.track.N, sky = f > AT.sky[0] && f < AT.sky[1] + 0.004;
    if (d > 6) return -70;
    const town = paved(x, z), far = smooth(4, 40, e) * (1 - town) * smooth(0, 22, -d); let y = plain(x, z) - 0.32 + (fbm2(x * 0.03 + 5, z * 0.03, 3) - 0.42) * 7 * far;
    if (!sky) y = mix(info.roadY - 0.2, y, smooth(1.5, 12, e)); else y = Math.min(y, info.roadY - 0.5);
    const q = river(x, z); if (q < 9) { const l = flowY(x, z); y = mix(l - 2.2, mix(Math.max(y, l + 0.5), y, smooth(1, 9, q)), smooth(-4.2, 1.2, q)); }
    return d > -6.4 ? mix(y, -70, smooth(-6.4, -3.6, d)) : y;
  };
  K.terrain({
    size: 100, base: 6, shape, apron: 0, hills: 0, basins: [{ shape: ISLAND, depth: 0, bank: 0 }, { shape: { path: RIVER.path, width: RIVER.width }, depth: 0, bank: 0 }],
    layers: [{ tex: 'meadow', colors: ['#a9cf96', '#c3dfa8'], size: 3.2, contrast: 0.42, relief: 0.55 }, { tex: 'sand', colors: ['#d9a263', '#e8bb7c'], size: 3.2, relief: 0.8, contrast: 0.9 }, { tex: 'snow', colors: ['#fff0dc', '#fffaf0'], size: 5, relief: 0.5, contrast: 0.5, gloss: 0.22 }, { tex: 'sand', colors: ['#f2a9b4', '#f8c4c4'], size: 2.6, relief: 0.6, contrast: 0.7 }],
    auto: { road: 1 }, roadBand: 2.6,
    mix: (x, y, z, info) => {
      const d = rim(x, z), t = paved(x, z), q = river(x, z), n = fbm2(x * 0.045, z * 0.045 + 9, 3), m = fbm2(x * 0.03 - 20, z * 0.03, 3);
      return [Math.max(t * smooth(0.36, 0.5, n) * 0.9, smooth(0.60, 0.68, n) * 0.9 * (1 - t)), Math.max(smooth(-13, -6, d), smooth(4.5, 0.5, q), t * smooth(0.52, 0.62, m)), smooth(0.56, 0.64, m) * (1 - t) * 0.85];
    },
  });
  buildEdge(K, ISLAND.poly);
  buildRiver(ctx, K);
}

// ---- the edge of an island: icing with drips over layers of sponge, cream and jam
const LAYERS = [[3.2, '#e9b76f', 'sponge', 0], [0.75, '#fff1dc', 'icing', 0.45], [3.6, '#d99c56', 'sponge', 0], [0.5, '#c8455e', 'choc', 0.18, 0.75], [3.4, '#e6b06a', 'sponge', 0], [0.8, '#ffe9ea', 'icing', 0.4], [5.5, '#8a5434', 'sponge', 0], [0.6, '#fff1dc', 'icing', 0.35], [9, '#6d3f28', 'sponge', 0]];
const SURFI = { sponge: 1, icing: 4, choc: 6 };
/** outline [[x, z] …] closed; top(x, z) height of the lawn (default: the kit's ground); scale: of the whole profile */
export function buildEdge(K, poly, { top = (x, z) => K.height(x, z), scale = 1, taper = 0.08, step = 2.6, chunk = 46, icing = '#fff4e4' } = {}) {
  const pts = []; let area = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)); area += a[0] * b[1] - b[0] * a[1]; for (let j = 0; j < n; j++) pts.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); }
  const N = pts.length, sg = area > 0 ? 1 : -1, c = new THREE.Color(), out = [];                        // sg: which side is outside
  const nor = pts.map((_, i) => { const a = pts[(i + N - 2) % N], b = pts[(i + 2) % N], x = (b[1] - a[1]) * sg, z = -(b[0] - a[0]) * sg, l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
  const tops = pts.map(([x, z], i) => top(x - nor[i][0] * 8.5 * scale, z - nor[i][1] * 8.5 * scale));
  for (let r = 0; r < 3; r++) tops.forEach((_, i) => { tops[i] = (tops[(i + N - 1) % N] + tops[i] * 2 + tops[(i + 1) % N]) / 4; });
  const profile = (i) => { // [outwards, up, colour, surface, gloss, starts a new band]
    const [x, z] = pts[i], n = noise2(x * 0.11 + z * 0.07, z * 0.13 - x * 0.05), drip = 0.5 + 3.4 * noise2(x * 0.31 + z * 0.2, z * 0.27 - 3) ** 2.2 + 0.7 * n, s = scale, P = [];
    const ice = (o, y) => P.push([o * s, y * s, icing, 'icing', 0.35, 0]); ice(-8.5, -0.1); ice(-6.4, 0.3); ice(-4, 0.42); ice(-1.7, 0.62); ice(0.1, 0.52); ice(0.95, 0.05); ice(1.18, -0.8); ice(1.2, -0.9 - drip * 0.8); ice(0.95, -1.35 - drip); ice(0.35, -1.25 - drip);
    let y = -0.6, o = 0.3; for (const [h, col, surf, bulge, gloss = 0.05] of LAYERS) { const y1 = y - h * (0.9 + 0.2 * n), oo = o + bulge, cut = (q) => -(Math.max(0, -q - 8) ** 1.25) * taper * 0.55 + (noise2(x * 0.2 + q, z * 0.2) - 0.5) * 0.5;
      P.push([(oo + cut(y)) * s, y * s, col, surf, gloss, 1]); if (bulge) P.push([(oo + bulge * 0.5 + cut(y)) * s, ((y + y1) / 2) * s, col, surf, gloss, 0]); else P.push([(oo - 0.12 + cut((y + y1) / 2)) * s, ((y + y1) / 2) * s, col, surf, gloss, 0]); P.push([(oo + cut(y1)) * s, y1 * s, col, surf, gloss, 0]); y = y1; }
    return P;
  };
  const prof = pts.map((_, i) => profile(i)), M = prof[0].length; let run = 0; const along = pts.map((p, i) => { const q = pts[(i + 1) % N], r = run; run += Math.hypot(q[0] - p[0], q[1] - p[1]); return r; });
  const at = (i, j) => { const q = i % N, P = prof[q][j], n = nor[q]; return [pts[q][0] + n[0] * P[0], tops[q] + P[1], pts[q][1] + n[1] * P[0]]; };
  for (let i0 = 0; i0 < N; i0 += chunk) {
    const p = [], nn = [], col = [], uv = [], sf = [], idx = [], n1 = Math.min(chunk, N - i0), rows = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d1 = new THREE.Vector3(), d2 = new THREE.Vector3(); let y0 = 0;
    for (let j = 0; j + 1 < M; j++) { // one strip per pair of profile points; bands keep hard edges
      const P0 = prof[i0][j], P1 = prof[i0][j + 1]; if (P1[5]) continue; void P0; rows.push(j);
      const base = p.length / 3, hard0 = !!prof[i0][j][5] || j === 0, hard1 = j + 2 >= M || !!prof[i0][j + 2][5]; y0 += 1;
      for (let i = 0; i <= n1; i++) for (const [jj, q0, q1] of [[j, hard0 ? j : j - 1, j + 1], [j + 1, j, hard1 ? j + 1 : j + 2]]) {
        const k = i0 + i, P = prof[k % N][jj], pt = at(k, jj); p.push(...pt); d1.fromArray(at(k + 1, jj)).sub(a.fromArray(at(k + N - 1, jj))); d2.fromArray(at(k, q1)).sub(b.fromArray(at(k, q0))); v.crossVectors(d2, d1).multiplyScalar(sg).normalize(); if (jj < 6 && v.y < -0.2) v.negate(); nn.push(v.x, v.y, v.z);
        const shade = P[3] === 'icing' && jj < 10 ? 1 : 0.78 + 0.22 * smooth(-26, -2, P[1] / scale) - (jj < 13 ? 0.14 : 0); c.set(P[2]); if (jj === 9) c.multiplyScalar(0.7); col.push(c.r * shade, c.g * shade, c.b * shade); const m = 1 / (P[3] === 'sponge' ? 2.6 : 3.2); uv.push((along[k % N] + (k >= N ? run : 0)) * m, -P[1] * m + (jj < 6 ? P[0] * m : 0)); sf.push(SURFI[P[3]], P[4] * 255, P[3] === 'icing' ? 30 : 0, 255);
      }
      for (let i = 0; i < n1; i++) { const q = base + i * 2; if (sg > 0) idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); else idx.push(q, q + 2, q + 1, q + 2, q + 3, q + 1); }
    }
    const g = new THREE.BufferGeometry(), F = (l, k) => new THREE.Float32BufferAttribute(l, k); g.setAttribute('position', F(p, 3)); g.setAttribute('normal', F(nn, 3)); g.setAttribute('color', F(col, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('aSurf', new THREE.Uint8BufferAttribute(sf, 4, true)); g.setIndex(idx); g.computeBoundingSphere(); out.push(g);
  }
  for (const g of out) { const m = new THREE.Mesh(g, sweet(K, { side: THREE.DoubleSide })); m.castShadow = false; m.receiveShadow = true; m.name = 'cake-edge'; K.add(m); }
}

// ---- chocolate
const CHOC = { shallow: '#8a4f2c', deep: '#5c2f1b', foam: '#d9a878', depth: 7, wave: 0.5, size: 9, speed: 0.7, foamy: 0.35, clear: 0, swell: 0, bank: null };
function buildRiver(ctx, K) {
  const R = RIVER.path; void ctx;
  for (const [i, shape] of [{ path: R, width: RIVER.width + 5 }, { circle: [POOL.circle[0], POOL.circle[1], POOL.circle[2] + 3] }].entries()) { // the sheets slope with the bed
    const { mesh } = K.water(shape, { level: 30, kind: CHOC, flow: i ? 0 : 1.5 }), P = mesh.geometry.attributes.position; mesh.position.y = 0; for (let q = 0; q < P.count; q++) P.setY(q, flowY(P.getX(q), P.getZ(q)) - i * 0.03); P.needsUpdate = true; mesh.geometry.computeBoundingSphere();
  }
  K.keep({ path: R, width: RIVER.width + 5 }, POOL);
  // the fall: a curtain in slow folds that pours over the lip and vanishes in the clouds
  const nx = 46, ny = 26, pos = [], uv = [], idx = [], drop = FALL.top - SEA + 8;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx - 0.5, t = j / ny, over = t < 0.16 ? t / 0.16 : 1, s = Math.max(0, (t - 0.16) / 0.84), w = FALL.w * (1 - 0.10 * s); pos.push(FALL.x - 5 + over * 6.5 + Math.sqrt(s) * 3.4 - 2.2 * (u * 2) ** 2 * over, FALL.top + 0.05 - (over < 1 ? over * over * 0.5 : 0.5 + s ** 1.25 * drop), FALL.z + u * w); uv.push(u * w, (over < 1 ? over * 5 : 5 + s * drop)); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: '#7a4123', roughness: 0.16, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { kTime: K.U.time, tN: { value: kitTexture('tex/kit/noise.webp', { srgb: false }) }, uSun: { value: new THREE.Color(...light('#ffb066')) } });
    const F = /* glsl */`uniform float kTime; uniform sampler2D tN; float fold(vec2 p) { return texture2D(tN, vec2(p.x * 0.055, p.y * 0.006 - kTime * 0.010)).r * 1.5 + texture2D(tN, vec2(p.x * 0.16 + 0.3, p.y * 0.012 - kTime * 0.022)).g * 0.45; }`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;' + F).replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv; transformed.x += (fold(uv) - 1.0) * 1.7 * smoothstep(4.0, 9.0, uv.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; uniform vec3 uSun;' + F).replace('#include <color_fragment>', 'float fo = fold(vQ); diffuseColor.rgb *= 0.55 + 0.62 * fo;').replace('#include <normal_fragment_maps>', /* glsl */`
      { float e = 0.35, dx = (fold(vQ + vec2(e, 0.0)) - fold(vQ - vec2(e, 0.0))) / (2.0 * e), dy = (fold(vQ + vec2(0.0, 1.5)) - fold(vQ - vec2(0.0, 1.5))) / 3.0; vec3 t = normalize(dFdx(-vViewPosition) * dFdy(vQ.y) - dFdy(-vViewPosition) * dFdx(vQ.y)), b = normalize(cross(normal, t)); normal = normalize(normal - t * dx * 1.5 * (dot(dFdx(vQ), vec2(1.0)) == 0.0 ? 1.0 : 1.0) - b * dy * 0.6); }`);
  };
  const fall = new THREE.Mesh(g, m); fall.name = 'chocolate-fall'; fall.receiveShadow = true; K.add(fall);
}
