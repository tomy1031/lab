// track/kit/land.js — the ground: a terrain that is fine near the road and coarse far away, and the material that blends
// up to four kinds of ground (grass, dirt, rock, sand …) along their own relief, tinted by the course.
import * as THREE from 'three';
import { arrayTexture, kitTexture, patch, PATHS } from './core.js';
import { roadFinder, shapeDist } from './scatter.js';

export const GROUNDS = ['grass', 'meadow', 'dirt', 'gravel', 'mud', 'rock', 'litter', 'snow', 'sand'];
export const groundPaths = (names) => names.flatMap((n) => [`tex/kit/ground/${n}_c.webp`, `tex/kit/ground/${n}_n.webp`]);
/** size: metres per repeat; relief: strength of the bumps; contrast of the picture; gloss: 0 dry … 1 wet */
const DEFAULTS = {
  grass: { colors: ['#4c7431', '#7a9442'], size: 2.6, relief: 0.5, contrast: 0.55 }, meadow: { colors: ['#727c3c', '#988f4c'], size: 3.4, relief: 0.6, contrast: 0.6 }, dirt: { colors: ['#a87c50', '#c09a68'], size: 4, relief: 0.8, contrast: 0.9 },
  gravel: { colors: ['#a8552e', '#bf6c3e'], size: 3.2, relief: 0.8, contrast: 0.6 }, mud: { colors: ['#5a4630', '#74603f'], size: 3.6, relief: 0.9, contrast: 0.7, gloss: 0.4 }, rock: { colors: ['#8a8274', '#a39a86'], size: 6, relief: 1.1, contrast: 1, steep: true },
  litter: { colors: ['#5b4a30', '#77603a'], size: 2.4, relief: 0.9, contrast: 0.7 }, snow: { colors: ['#e8f0f8', '#ffffff'], size: 5, relief: 0.6, contrast: 0.6, gloss: 0.25 }, sand: { colors: ['#e2cd98', '#f0e0b4'], size: 3.4, relief: 0.8, contrast: 1 },
};

/** layers: up to four [{ tex, colors: [a, b], size, relief, contrast, gloss, steep }] or names. The geometry gives the shares of the
 *  second to fourth in `aMix` (vec3); a vertex colour, if any, tints everything. */
export function groundMaterial(K, layers, { macro = 0.018, wet = 0 } = {}) {
  const L = layers.map((l) => { const o = typeof l === 'string' ? { tex: l } : l; return { ...DEFAULTS[o.tex], ...o, tex: o.tex }; });
  const names = L.map((l) => l.tex), size = K.q0.fine ? 512 : 256, key = names.join(',') + size, n = L.length;
  const cells = (s) => names.map((t) => ({ path: `tex/kit/ground/${t}_${s}.webp` }));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const col = (i) => L.map((l) => new THREE.Color(l.colors[i] ?? l.colors[0])), A = col(0), B = col(1);
  while (A.length < 4) { A.push(A[0]); B.push(B[0]); }
  const P = Array.from({ length: 4 }, (_, i) => { const l = L[i] || L[0]; return new THREE.Vector4(1 / l.size, l.relief, l.contrast, l.gloss || 0); });
  m.defines = { ...m.defines, KIT_N: n, ...(K.q0.fine ? { KIT_FINE: '' } : {}), ...(L.some((l) => l.steep) ? { KIT_STEEP: L.findIndex((l) => l.steep) } : {}) };
  patch(m, `kit-ground|${n}|${K.q0.fine}|${L.findIndex((l) => l.steep)}`, {
    uniforms: { gC: { value: arrayTexture('gc' + key, cells('c'), size, true) }, gN: { value: arrayTexture('gn' + key, cells('n'), size, false) }, gNoise: { value: kitTexture(PATHS.noise, { srgb: false }) }, gA: { value: A }, gB: { value: B }, gP: { value: P }, gMacro: { value: macro } },
    vertex: [['#include <common>', 'attribute vec3 aMix; varying vec3 vMix; varying vec3 vGw; varying vec3 vGn;'], ['#include <begin_vertex>', 'vMix = aMix; vGw = (modelMatrix * vec4(position, 1.0)).xyz; vGn = normalize(mat3(modelMatrix) * normal);']],
    fragment: [
      ['#include <common>', /* glsl */`
        precision highp sampler2DArray;
        varying vec3 vMix; varying vec3 vGw; varying vec3 vGn; uniform sampler2DArray gC, gN; uniform sampler2D gNoise; uniform vec3 gA[4], gB[4]; uniform vec4 gP[4]; uniform float gMacro;
        vec3 gNorm = vec3(0.0); float gGloss = 0.0;`],
      ['#include <color_fragment>', /* glsl */`
        { vec3 nz = texture2D(gNoise, vGw.xz * gMacro).rgb, nf = texture2D(gNoise, vGw.xz * 0.11).rgb;
          vec4 w = vec4(max(0.0, 1.0 - vMix.x - vMix.y - vMix.z), vMix);
          vec4 hh = vec4(0.0); vec3 cc[KIT_N]; vec3 nn[KIT_N]; vec3 dx = dFdx(vGw), dy = dFdy(vGw);
          for (int i = 0; i < KIT_N; i++) { cc[i] = vec3(0.0); nn[i] = vec3(0.5);
            if (w[i] > 0.004) {
              vec4 p = gP[i]; vec2 q = vec2(vGw.x, -vGw.z), qx = vec2(dx.x, -dx.z), qy = vec2(dy.x, -dy.z);
              #ifdef KIT_STEEP
                if (i == KIT_STEEP) { if (abs(vGn.x) > abs(vGn.z)) { q = vGw.zy; qx = dx.zy; qy = dy.zy; } else { q = vGw.xy; qx = dx.xy; qy = dy.xy; } }
              #endif
              vec3 c = textureGrad(gC, vec3(q * p.x, float(i)), qx * p.x, qy * p.x).rgb;
              vec3 far = textureGrad(gC, vec3(q.yx * p.x * 0.23 + 0.37, float(i)), qx.yx * p.x * 0.23, qy.yx * p.x * 0.23).rgb;
              c = mix(vec3(1.0), c * 4.66, p.z) * mix(vec3(1.0), far * 4.66, p.z * 0.55);
              nn[i] = textureGrad(gN, vec3(q * p.x, float(i)), qx * p.x, qy * p.x).rgb;
              hh[i] = w[i] + (nn[i].z - 0.5) * 0.55 + (nf.g - 0.5) * 0.35 + (i == 0 ? 0.0 : 0.02);
              cc[i] = c * mix(gA[i], gB[i], smoothstep(0.25, 0.75, nz.r * 0.65 + nf.r * 0.35)) * (0.86 + 0.28 * nz.g);
            } else hh[i] = -1.0; }
          float top = max(max(hh.x, hh.y), max(hh.z, hh.w)) - 0.22; vec4 b = max(hh - top, 0.0) * step(0.004, w); b /= max(1e-4, dot(b, vec4(1.0)));
          vec3 sum = vec3(0.0); vec2 dn = vec2(0.0);
          for (int i = 0; i < KIT_N; i++) { sum += cc[i] * b[i]; vec2 d = (nn[i].xy * 2.0 - 1.0) * gP[i].y * b[i]; dn += d; gGloss += gP[i].w * b[i] * (1.2 - nn[i].z * 0.6); }
          gNorm = vec3(dn.x, 0.0, -dn.y); diffuseColor.rgb *= sum; }`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(0.96 - gGloss, 0.12, 1.0);', true],
      ['#include <normal_fragment_maps>', '#ifdef KIT_FINE\n normal = normalize(normal + (viewMatrix * vec4(gNorm, 0.0)).xyz);\n#endif'],
    ],
  });
  m.userData.colors = A.map((c, i) => c.clone().lerp(B[i], 0.5));
  return m;
}

// ---- terrain -------------------------------------------------------------------------------------------------
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf), a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export function fbm2(x, z, o = 4) { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, z); t += a; x = x * 2.03 + 17.3; z = z * 2.03 - 9.1; a *= 0.5; } return s / t; }
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** the land round the road.
 *  hills: how high it rolls; flat: metres that stay level beside the road; rise: metres over which the hills begin; below: how far under
 *  the road's edge it lies; base: level of the far land; shape(x, z, y, info) → your own height (info: { dist, edge, n, k });
 *  basins: [{ shape, depth, bank, level? }] hollows for lakes and rivers (level: of the water; the ground there goes to level - depth);
 *  layers: materials, first = everywhere; mix(x, y, z, info) → shares [2nd, 3rd, 4th] on top of the automatic ones:
 *  auto: { road: i, steep: i, patch: i, shore: i } index of the layer used beside the road, on slopes, in patches, near basins;
 *  tint(x, y, z, info) → colour multiplied in. Afterwards K.height(x, z) is exact on the mesh. */
export function terrain(K, { size = 1000, hills = 16, flat = 8, rise = 70, below = 0.35, base = null, scale = 0.011, shape = null, basins = [], layers = ['grass', 'dirt', 'rock', 'meadow'], auto = { road: 1, steep: 2, patch: 3 }, roadBand = 3.2, patches = 0.5, slope = [0.55, 0.95], mix = null, tint = null, apron = 1400, material = null, macro } = {}) {
  const track = K.ctx.track, near = roadFinder(track), b = track.bounds(), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, baseY = base ?? b.min.y - 1;
  size = Math.max(size, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) + 260);
  const CELL = 24, SUB = 8, U = CELL / SUB, G = Math.ceil(size / CELL), W = G * SUB + 1, x0 = cx - (G * CELL) / 2, z0 = cz - (G * CELL) / 2;
  const Y = new Float32Array(W * W).fill(NaN), info = { dist: 0, edge: 0, n: 0, k: 0, slope: 0 };
  const H = (x, z) => {
    const q = near(x, z), k = q.k, dist = q.d, wall = track.wallD(k), R = track.R[k], p = track.P[k], edge = dist - wall;
    const lat = ((x - p.x) * R.x + (z - p.z) * R.z) / (R.x * R.x + R.z * R.z), by = p.y + R.y * Math.max(-wall - 2, Math.min(wall + 2, lat));
    const t = smooth(0, 1, (edge - flat) / rise), n = fbm2(x * scale, z * scale), nearY = by - below - 0.5 * smooth(0, 5, edge);
    let y = nearY * (1 - t) + (baseY + (n - 0.18) * hills * 1.5 + (by - baseY) * 0.3) * t; y += (fbm2(x * 0.06, z * 0.06, 2) - 0.5) * 0.7 * smooth(2, 14, edge);
    info.dist = dist; info.edge = edge; info.n = n; info.k = k; info.roadY = by;
    if (shape) { const s = shape(x, z, y, info); if (s !== undefined && s !== null) y = s; }
    for (const s of basins) { const d = shapeDist(s.shape, x, z); if (d < (s.bank ?? 6)) { const lv = s.level ?? y, u = smooth(s.bank ?? 6, -(s.slope ?? 5), d); y = y * (1 - u) + (lv - (s.depth ?? 2)) * u; } }
    if (edge < 1.5) { y = Math.min(y, by - below); } // never through the road
    return y;
  };
  // roads that pass over each other: the ground keeps under the lowest
  const cap = (x, z, y) => { for (let k = 0; k < track.N; k += 2) { const p = track.P[k]; if (p.y - below < y && Math.abs(p.x - x) < 26 && Math.abs(p.z - z) < 26 && Math.hypot(p.x - x, p.z - z) < track.wallD(k) + 1.5) y = p.y - below - 0.15; } return y; };
  const lat = (i, j) => { i = Math.max(0, Math.min(W - 1, i)); j = Math.max(0, Math.min(W - 1, j)); const o = j * W + i; if (Y[o] !== Y[o]) { const x = x0 + i * U, z = z0 + j * U; Y[o] = H(x, z); if (info.edge < 4) Y[o] = cap(x, z, Y[o]); } return Y[o]; };
  // how finely each cell is cut: 3 m by the road, 24 m far out
  const div = new Uint8Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL, e = near(x, z).d - track.wallD(near(x, z).k) - CELL * 0.7; let d = e < 26 ? 8 : e < 80 ? 4 : e < 220 ? 2 : 1; for (const s of basins) if (Math.abs(shapeDist(s.shape, x, z)) < CELL * 0.8 && d < 8) d = Math.max(d, e < 120 ? 8 : 4); div[j * G + i] = d; }
  const D = (i, j) => (i < 0 || j < 0 || i >= G || j >= G ? 8 : div[j * G + i]);
  // a vertex on the border to a coarser cell lies on that cell's edge line, or there would be cracks
  const node = (ci, cj, a, bb) => {
    const gi = ci * SUB + a, gj = cj * SUB + bb; let st = 0, ax = 0;
    if (bb === 0 || bb === SUB) { const o = D(ci, cj + (bb ? 1 : -1)); if (a % (SUB / o)) { st = SUB / o; ax = 0; } } if (!st && (a === 0 || a === SUB)) { const o = D(ci + (a ? 1 : -1), cj); if (bb % (SUB / o)) { st = SUB / o; ax = 1; } }
    if (!st) return lat(gi, gj); const v = ax ? bb : a, lo = Math.floor(v / st) * st, f = (v - lo) / st; return ax ? lat(gi, cj * SUB + lo) * (1 - f) + lat(gi, cj * SUB + lo + st) * f : lat(ci * SUB + lo, gj) * (1 - f) + lat(ci * SUB + lo + st, gj) * f;
  };
  const height = (x, z) => {
    let u = (x - x0) / CELL, v = (z - z0) / CELL; u = Math.max(0, Math.min(G - 1e-4, u)); v = Math.max(0, Math.min(G - 1e-4, v)); const ci = Math.floor(u), cj = Math.floor(v), d = div[cj * G + ci], s = SUB / d; let a = (u - ci) * d, bb = (v - cj) * d; const i = Math.min(d - 1, Math.floor(a)), j = Math.min(d - 1, Math.floor(bb)); a -= i; bb -= j;
    const y00 = node(ci, cj, i * s, j * s), y10 = node(ci, cj, (i + 1) * s, j * s), y01 = node(ci, cj, i * s, (j + 1) * s), y11 = node(ci, cj, (i + 1) * s, (j + 1) * s);
    return a + bb < 1 ? y00 + (y10 - y00) * a + (y01 - y00) * bb : y11 + (y01 - y11) * (1 - a) + (y10 - y11) * (1 - bb); // the same diagonal as the mesh
  };
  K.setGround(height);
  const mat = material || groundMaterial(K, layers, { macro }), group = new THREE.Group(); group.name = 'kit-terrain'; const cc = new THREE.Color();
  const attrs = (x, y, z, st) => { // shares of the layers and the tint of one vertex
    const e = 1.5; void e; const q = near(x, z), w = [0, 0, 0]; info.k = q.k; info.dist = q.d; info.edge = q.d - track.wallD(q.k); info.n = fbm2(x * scale, z * scale); info.slope = st;
    const put = (i, v) => { if (i > 0 && i < 4 && v > 0) w[i - 1] = Math.max(w[i - 1], Math.min(1, v)); };
    if (auto.patch) put(auto.patch, smooth(0.62 - 0.25 * patches, 0.80 - 0.2 * patches, fbm2(x * 0.021 + 40, z * 0.021, 3)) * 0.95);
    if (auto.steep) put(auto.steep, smooth(slope[0], slope[1], st) * (info.edge > 1 ? 1 : 0));
    if (auto.road) put(auto.road, 1 - smooth(0, roadBand, info.edge));
    if (auto.shore) for (const s of basins) put(auto.shore, 1 - smooth(0.5, (s.bank ?? 6) * 0.9, shapeDist(s.shape, x, z)));
    if (mix) { const m = mix(x, y, z, info); if (m) for (let i = 0; i < 3; i++) if (m[i] !== undefined && m[i] !== null) w[i] = Math.max(0, m[i] < 0 ? w[i] + m[i] : Math.max(w[i], m[i])); }
    const s = w[0] + w[1] + w[2]; if (s > 1) for (let i = 0; i < 3; i++) w[i] /= s; return w;
  };
  const CH = 7; // cells per mesh, for the view culling
  for (let cj0 = 0; cj0 < G; cj0 += CH) for (let ci0 = 0; ci0 < G; ci0 += CH) {
    const p = [], n = [], m = [], c = [], idx = [];
    for (let cj = cj0; cj < Math.min(G, cj0 + CH); cj++) for (let ci = ci0; ci < Math.min(G, ci0 + CH); ci++) {
      const d = div[cj * G + ci], s = SUB / d, row = p.length / 3;
      for (let j = 0; j <= d; j++) for (let i = 0; i <= d; i++) {
        const gi = ci * SUB + i * s, gj = cj * SUB + j * s, x = x0 + gi * U, z = z0 + gj * U, y = node(ci, cj, i * s, j * s), e = Math.max(1, s >> 1), nx = (lat(gi - e, gj) - lat(gi + e, gj)) / (2 * e * U), nz = (lat(gi, gj - e) - lat(gi, gj + e)) / (2 * e * U), l = 1 / Math.hypot(nx, 1, nz);
        p.push(x, y, z); n.push(nx * l, l, nz * l); m.push(...attrs(x, y, z, Math.hypot(nx, nz))); if (tint) { cc.set(tint(x, y, z, info) ?? '#ffffff'); c.push(cc.r, cc.g, cc.b); } else c.push(1, 1, 1);
      }
      for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) { const a = row + j * (d + 1) + i, r = a + d + 1; idx.push(a, r, a + 1, a + 1, r, r + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aMix', new THREE.Float32BufferAttribute(m, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'kit-terrain'; group.add(mesh);
  }
  if (apron) { // the land goes on into the haze: no edge of the world
    const p = [], n = [], m = [], c = [], idx = [], S = G * SUB, step = SUB, ring = []; for (let i = 0; i < S; i += step) ring.push([i, 0]); for (let i = 0; i < S; i += step) ring.push([S, i]); for (let i = S; i > 0; i -= step) ring.push([i, S]); for (let i = S; i > 0; i -= step) ring.push([0, i]);
    for (const [i, j] of [...ring, ring[0]]) { const x = x0 + i * U, z = z0 + j * U, y = lat(i, j), dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz), w = attrs(x, y, z, 0); for (const [r, yy] of [[l, y], [l + 160, y * 0.5 + baseY * 0.5], [l + apron, baseY - 4]]) { p.push(cx + (dx / l) * r, yy, cz + (dz / l) * r); n.push(0, 1, 0); m.push(...w); if (tint) { cc.set(tint(x, y, z, info) ?? '#ffffff'); c.push(cc.r, cc.g, cc.b); } else c.push(1, 1, 1); } }
    for (let i = 0; i < ring.length; i++) for (let q = 0; q < 2; q++) { const a = i * 3 + q, d = a + 3; idx.push(a, a + 1, d, d, a + 1, d + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aMix', new THREE.Float32BufferAttribute(m, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); const mesh = new THREE.Mesh(g, mat); mesh.name = 'kit-apron'; group.add(mesh);
  }
  K.add(group);
  return { group, material: mat, height, center: [cx, cz], size: G * CELL };
}

/** a flat piece of ground: a square, a yard, a beach, a field. shape as in scatter.js (circle, rect, poly); feather: soft edge in m */
export function patchOf(K, shape, layer, { y = null, lift = 0.03, step = 3, tint = '#ffffff' } = {}) {
  const pts = shape.poly ? shape.poly : shape.circle ? Array.from({ length: 40 }, (_, i) => [shape.circle[0] + Math.cos((i / 40) * Math.PI * 2) * shape.circle[2], shape.circle[1] + Math.sin((i / 40) * Math.PI * 2) * shape.circle[2]]) : (() => { const [x, z, w, d, r = 0] = shape.rect, c = Math.cos(r), s = Math.sin(r); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = (a * w) / 2, v = (b * d) / 2; return [x + u * c + v * s, z - u * s + v * c]; }); })();
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2); const P = g.attributes.position, c = new THREE.Color(tint), col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { P.setY(i, (y ?? K.height(P.getX(i), P.getZ(i))) + lift); col.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMix', new THREE.BufferAttribute(new Float32Array(P.count * 3), 3)); g.computeVertexNormals(); void step;
  const m = new THREE.Mesh(g, groundMaterial(K, [layer])); m.receiveShadow = true; return K.add(m);
}
