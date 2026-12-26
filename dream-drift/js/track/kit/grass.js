// track/kit/grass.js — grass, meadows, rice, reeds and flowers as real blades. The land is cut into squares that are sown on
// demand (a few per frame, ahead of the camera); what is near and in view is packed into one instanced mesh per layer.
// Blades get fewer, wider and finally sink into the ground with distance, so there is no edge and no shimmer.
import * as THREE from 'three';
import { makeRng } from '../../engine/util.js';
import { patch, kitTexture, PATHS, WIND_GLSL } from './core.js';
import { offRoad, shapeDist, shapeBounds } from './scatter.js';

/** blades: near/far count per tuft, h: height range (m), w: width, spread: radius of a tuft, lean, bend: how much the tips hang */
const KINDS = {
  lawn: { blades: [9, 4], h: [0.16, 0.30], w: 0.040, spread: 0.30, lean: 0.35, bend: 0.25, sway: 0.09 },
  meadow: { blades: [9, 4], h: [0.32, 0.62], w: 0.042, spread: 0.30, lean: 0.32, bend: 0.34, sway: 0.20 },
  rice: { blades: [12, 5], h: [0.55, 0.80], w: 0.030, spread: 0.12, lean: 0.30, bend: 0.30, sway: 0.22 },
  reed: { blades: [8, 4], h: [1.2, 2.0], w: 0.050, spread: 0.24, lean: 0.20, bend: 0.40, sway: 0.42 },
  wheat: { blades: [9, 4], h: [0.7, 0.95], w: 0.036, spread: 0.22, lean: 0.16, bend: 0.22, sway: 0.28, ear: true },
  kelp: { blades: [6, 3], h: [1.0, 2.4], w: 0.13, spread: 0.40, lean: 0.20, bend: 0.25, sway: 0.7 },
};

const cache = new Map();
/** a tuft one metre high. aBl: height fraction, random number, order (which blades go first), 1 = flower head */
function tuft(kind, lod) {
  const key = kind + lod; if (cache.has(key)) return cache.get(key);
  const k = KINDS[kind], rng = makeRng(77), n = k.blades[lod], N = k.blades[0], p = [], s = [], b = [], idx = [], nr = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2.39996, r = k.spread * Math.sqrt((i + 0.3) / N), h = 0.72 + rng.next() * 0.42, rot = rng.next() * Math.PI * 2, le = k.lean * (0.35 + rng.next() * 0.8), wd = (k.w / 2) * (0.8 + rng.next() * 0.5) * (lod ? 1.3 : 1), rnd = rng.next();
    if (i >= n) continue;
    const o = p.length / 3, rx = Math.cos(a) * r, rz = Math.sin(a) * r, dx = Math.cos(rot), dz = Math.sin(rot), rows = lod ? [0, 1] : k.ear ? [0, 0.62, 0.70, 0.85, 1] : [0, 0.5, 1];
    for (const t of rows) {
      const w = k.ear && t > 0.66 && t < 0.99 ? 1.7 : t === 1 ? 0 : t > 0.6 ? 0.6 : 1 - t * 0.35, x = rx + dx * (le * t + k.bend * t * t * t), z = rz + dz * (le * t + k.bend * t * t * t), y = h * t * (1 - 0.18 * k.bend * t * t);
      for (const q of w ? [-1, 1] : [0]) { p.push(x, y, z); s.push(-dz * wd * w * q, 0, dx * wd * w * q); b.push(t * 255, rnd * 255, ((i + 0.5) / N) * 255, 0); nr.push(-dx * 0.25 - dz * 0.35 * q, 1, -dz * 0.25 + dx * 0.35 * q); }
    }
    for (let r2 = 0; r2 < rows.length - 1; r2++) { const v = o + r2 * 2; if (r2 < rows.length - 2) idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); else idx.push(v, v + 1, v + 2); }
  }
  const g = { p: new THREE.Float32BufferAttribute(p, 3), s: new THREE.Float32BufferAttribute(s, 3), b: new THREE.Uint8BufferAttribute(b, 4, true), n: new THREE.Float32BufferAttribute(nr, 3), idx };
  cache.set(key, g); return g;
}
/** flowers: a stem and a head. daisy: open star; cup: tulip, poppy; spike: lavender, lupin; puff: clover, dandelion */
function flower(kind, lod) {
  const key = 'f' + kind + lod; if (cache.has(key)) return cache.get(key);
  const p = [], s = [], b = [], nr = [], idx = [], v = (x, y, z, sx, sy, sz, t, head, n) => { p.push(x, y, z); s.push(sx, sy, sz); b.push(t * 255, 128, 10, head * 255); nr.push(...n); return p.length / 3 - 1; };
  const top = kind === 'spike' ? 0.45 : 0.92; if (!lod) { const a = v(0, 0, 0, -0.012, 0, 0, 0, 0, [0, 1, 0]), c = v(0, 0, 0, 0.012, 0, 0, 0, 0, [0, 1, 0]), d = v(0, top, 0, 0, 0, 0, 0.7, 0, [0, 1, 0]); idx.push(a, c, d); }
  if (kind === 'spike') { for (const a of lod ? [0.3] : [0.3, 1.87]) { const c = Math.cos(a), n = Math.sin(a), r = [[0.42, 0.035], [0.55, 0.055], [0.8, 0.045], [1.05, 0]].map(([y, w]) => w ? [v(0, y, 0, -c * w, 0, -n * w, 1, 1, [-c * 0.6, 0.7, -n * 0.6]), v(0, y, 0, c * w, 0, n * w, 1, 1, [c * 0.6, 0.7, n * 0.6])] : [v(0, y, 0, 0, 0, 0, 1, 1, [0, 1, 0])]); for (let i = 0; i < 3; i++) { const [x, y] = r[i], z = r[i + 1]; if (z[1] !== undefined) idx.push(x, y, z[0], z[0], y, z[1]); else idx.push(x, y, z[0]); } } }
  else {
    const n = lod ? 4 : kind === 'puff' ? 6 : 6, R = kind === 'cup' ? 0.075 : kind === 'puff' ? 0.06 : 0.10, up = kind === 'cup' ? 0.11 : kind === 'puff' ? 0.05 : 0.02, c = v(0, 0.94, 0, 0, 0, 0, 1, 0.5, [0, 1, 0]), ring = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, e = ((i + 0.5) / n) * Math.PI * 2; ring.push(v(0, 0.94, 0, Math.cos(a) * R, up, Math.sin(a) * R, 1, 1, [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35])); if (!lod) ring.push(v(0, 0.94, 0, Math.cos(e) * R * 0.62, up * 0.7, Math.sin(e) * R * 0.62, 1, 0.92, [Math.cos(e) * 0.2, 1, Math.sin(e) * 0.2])); }
    for (let i = 0; i < ring.length; i++) idx.push(c, ring[(i + 1) % ring.length], ring[i]);
    if (kind === 'puff' && !lod) { const t = v(0, 1.02, 0, 0, 0.03, 0, 1, 1, [0, 1, 0]); for (let i = 0; i < ring.length; i++) idx.push(t, ring[(i + 1) % ring.length], ring[i]); }
  }
  const g = { p: new THREE.Float32BufferAttribute(p, 3), s: new THREE.Float32BufferAttribute(s, 3), b: new THREE.Uint8BufferAttribute(b, 4, true), n: new THREE.Float32BufferAttribute(nr, 3), idx };
  cache.set(key, g); return g;
}

function bladeMaterial(K, L) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }); L.U.far = { value: 60 };
  patch(m, 'kit-blade', {
    uniforms: { kTime: K.U.time, kWind: K.U.wind, bNoise: { value: kitTexture(PATHS.noise, { srgb: false }) }, bEye: L.field.eye, bFar: L.U.far, bNear: L.field.nearU, bShare: L.field.share, bSway: { value: L.sway }, bRoot: { value: new THREE.Color(L.root) }, bTipA: { value: new THREE.Color(L.tips[0]) }, bTipB: { value: new THREE.Color(L.tips[1] ?? L.tips[0]) }, bHead: { value: [0, 1, 2, 3].map((i) => new THREE.Color(L.heads ? L.heads[i % L.heads.length] : '#ffffff')) }, bGlow: { value: L.glow || 0 } },
    vertex: [
      ['#include <common>', /* glsl */`attribute vec3 aSide; attribute vec4 aBl; attribute vec4 iAt; attribute vec4 iVar; attribute vec4 iTilt;
        uniform vec3 bEye; uniform vec2 bNear; uniform float bFar, bShare, bSway; varying vec4 vBl; varying vec3 vBw;` + WIND_GLSL],
      ['#include <beginnormal_vertex>', /* glsl */`
        float bD = distance(iAt.xyz, bEye), rank = 1.0 - iVar.w / bShare, endAt = bFar * (0.30 + 0.70 * rank);
        float grow = 1.0 - smoothstep(endAt * 0.72, endAt, bD);
        float keepB = 1.0 - smoothstep(bNear.x * 0.62, bNear.x * 0.98, bD) * step(bNear.y, aBl.z); // blades the far mesh does not have
        vec2 cs = vec2(cos(iAt.w), sin(iAt.w)); vec3 gUp = normalize(vec3(iTilt.x, 1.0, iTilt.y));
        vec3 objectNormal = normalize(gUp * 1.5 + vec3(normal.x * cs.x + normal.z * cs.y, 0.0, normal.z * cs.x - normal.x * cs.y) * 0.8);`, true],
      ['#include <begin_vertex>', /* glsl */`
        float hB = iVar.x * 3.0 * grow * keepB; vec3 q = position; q.xz *= 0.55 + 0.45 * iVar.x * 3.0; q.y *= hB; vec3 sd = aSide * (1.0 + max(0.0, bD - 9.0) * 0.052) * min(1.0, hB * 6.0);
        q += sd; q.xz = vec2(q.x * cs.x + q.z * cs.y, q.z * cs.x - q.x * cs.y); q.y -= dot(iTilt.xy, q.xz) + 0.02;
        vec3 transformed = iAt.xyz + q; float bt = aBl.x * aBl.x; transformed += kitWind(iAt.xyz, bSway * bt * hB * 1.6, bt * 0.35 * hB, position * 3.0 + aBl.y * 9.0); transformed.y -= 0.12 * bt * hB * kWind.z * bSway;
        vBl = vec4(aBl.x, aBl.w, iVar.y, iVar.z); vBw = vec3(iAt.xz, aBl.y);`, true],
    ],
    fragment: [
      ['#include <common>', 'varying vec4 vBl; varying vec3 vBw; uniform sampler2D bNoise; uniform vec3 bRoot, bTipA, bTipB, bHead[4]; uniform float bGlow; float bT = 0.0;'],
      ['#include <color_fragment>', /* glsl */`
        { vec3 nz = texture2D(bNoise, vBw.xy * 0.018).rgb, nf = texture2D(bNoise, vBw.xy * 0.11).rgb; float t = vBl.x; bT = t;
          vec3 tip = mix(bTipA, bTipB, clamp(smoothstep(0.25, 0.75, nz.r * 0.65 + nf.r * 0.35) + (vBl.z - 0.5) * 0.7 + (vBw.z - 0.5) * 0.35, 0.0, 1.0));
          diffuseColor.rgb = mix(bRoot, tip, smoothstep(0.0, 0.85, t)) * (0.62 + 0.38 * smoothstep(0.0, 0.45, t)) * (0.88 + 0.24 * vBw.z);
          if (vBl.y > 0.3) { vec3 h = bHead[int(vBl.w * 3.99)]; diffuseColor.rgb = vBl.y < 0.6 ? mix(h, vec3(1.0, 0.78, 0.15), 0.85) : h * (0.78 + 0.22 * vBl.y); } }`],
      ['#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;', true],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * bGlow * (vBl.y > 0.3 ? 1.0 : bT * bT);'],
      ['#include <lights_fragment_end>', /* glsl */`
        #if NUM_DIR_LIGHTS > 0 || NUM_SUN_LIGHTS > 0
          { float into = pow(clamp(dot(geometryViewDir, -directLight.direction) * 0.5 + 0.5, 0.0, 1.0), 3.0); reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * RECIPROCAL_PI * bT * (0.12 + 0.85 * into); }
        #endif`],
    ],
  });
  return m;
}

class Field {
  constructor(K, o) {
    this.K = K; this.o = o; this.S = o.square; this.near = o.near; this.far = o.far; this.squares = new Map(); this.queue = []; this.dirty = true;
    this.eye = { value: new THREE.Vector3() }; this.nearU = { value: new THREE.Vector2(o.near, 0.45) }; this.share = { value: 1 };
    this.layers = o.layers.map((L) => this.makeLayer(L)); this.last = { x: 1e9, y: 0, z: 0, fx: 0, fy: 0, fz: 0 };
    const t = K.ctx.track, S = this.S; // every square that can have anything on it
    const seen = new Set(), add = (i, j) => { const k = i * 100003 + j; if (!seen.has(k)) { seen.add(k); this.queue.push([i, j]); } };
    if (o.shape) { const [x0, z0, x1, z1] = shapeBounds(o.shape); for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) add(i, j); }
    else for (let k = 0; k < t.N; k += 2) for (const s of [-1, 1]) for (let d = t.wallD(k) + o.min; d <= t.wallD(k) + o.max + S * 0.5; d += S * 0.5) { const p = t.P[k], r = t.R[k]; add(Math.floor((p.x + r.x * s * d) / S), Math.floor((p.z + r.z * s * d) / S)); }
    this.all = seen; K.fields.push(this);
  }
  makeLayer(L) {
    L.field = this; L.U = {}; L.mat = bladeMaterial(this.K, L);
    L.lods = [0, 1].map((lod) => {
      const src = L.flower ? flower(L.flower, lod) : tuft(L.kind, lod), g = new THREE.InstancedBufferGeometry(), cap = 600;
      g.setAttribute('position', src.p); g.setAttribute('aSide', src.s); g.setAttribute('aBl', src.b); g.setAttribute('normal', src.n); g.setIndex(src.idx);
      const m = new THREE.Mesh(g, L.mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.name = 'kit-grass'; this.K.group.add(m);
      const q = { m, g, cap: 0, n: 0 }; this.room(q, cap); return q;
    });
    return L;
  }
  room(q, cap) { // the instance buffers grow in steps
    const old = q.at && [q.at.array, q.vr.array, q.tl.array]; q.cap = cap;
    q.at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); q.vr = new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true); q.tl = new THREE.InstancedBufferAttribute(new Int8Array(cap * 4), 4, true);
    if (old) { q.at.array.set(old[0]); q.vr.array.set(old[1]); q.tl.array.set(old[2]); }
    for (const [k, a] of [['iAt', q.at], ['iVar', q.vr], ['iTilt', q.tl]]) { a.setUsage(THREE.DynamicDrawUsage); q.g.setAttribute(k, a); }
    q.g._maxInstanceCount = undefined;
  }
  /** sow one square */
  sow(i, j) {
    const { K, o, S } = this, key = i * 100003 + j, x0 = i * S, z0 = j * S, rng = makeRng((i * 73856093) ^ (j * 19349663) ^ (o.seed * 83492791)), ng = 5, H = new Float32Array(ng * ng), st = S / (ng - 1);
    let lo = 1e9, hi = -1e9; const sq = { x: x0 + S / 2, y: 0, z: z0 + S / 2, layers: [] };
    for (let b = 0; b < ng; b++) for (let a = 0; a < ng; a++) { const y = o.y ?? K.height(x0 + a * st, z0 + b * st); H[b * ng + a] = y; lo = Math.min(lo, y); hi = Math.max(hi, y); } sq.y = (lo + hi) / 2;
    for (const L of this.layers) {
      const n = Math.round(L.density * S * S), at = [], vr = [], tl = [];
      for (let q = 0; q < n; q++) {
        let x, z; if (L.rows) { const r = Math.round((rng.next() * S) / L.rows) * L.rows, s = Math.round((rng.next() * S) / (L.rows * 0.8)) * L.rows * 0.8; x = x0 + r + (rng.next() - 0.5) * 0.06; z = z0 + s + (rng.next() - 0.5) * 0.06; } else { x = x0 + rng.next() * S; z = z0 + rng.next() * S; }
        const pick = rng.next(), hr = rng.next(), tone = rng.next(), col = rng.next(), rot = rng.next() * 6.2832;
        const edge = offRoad(K, x, z); if (edge < o.min) continue; let d = 1, short = 1;
        if (o.shape) { const s = -shapeDist(o.shape, x, z); if (s < 0) continue; short = Math.min(1, 0.45 + s / (o.wear || 0.01)); } else { if (edge > o.max) continue; const f = (edge - o.min) / (o.max - o.min); d = 1 - f * f * (1 - o.outer); }
        if (o.wear) { const w = Math.min(1, (edge - o.min) / o.wear); short = Math.min(short, 0.42 + 0.58 * w); d *= 0.55 + 0.45 * w; }
        if (L.patch) { const v = Math.sin(x * 0.11 + L.off) + Math.sin(z * 0.13 - L.off * 1.7) + Math.sin((x + z) * 0.071 + L.off * 2.3) + 0.5 * Math.sin((x - z) * 0.31); d *= Math.max(0, Math.min(1, (v + 3.5 * (L.patch * 2 - 1) * 0.5) * 1.4)); }
        if (d < 1 && pick > d) continue; if (o.where) { const w = o.where(x, z, edge); if (w <= 0 || rng.next() > w) continue; }
        if (K.keeps.some((s) => s !== o.shape && shapeDist(s, x, z) < 0.15)) continue;
        const u = Math.min(ng - 1.001, (x - x0) / st), v = Math.min(ng - 1.001, (z - z0) / st), a = Math.max(0, u | 0), b = Math.max(0, v | 0), sx = (H[b * ng + a + 1] - H[b * ng + a]) / st, sz = (H[(b + 1) * ng + a] - H[b * ng + a]) / st; if (Math.hypot(sx, sz) > o.steep) continue;
        const h = (L.h[0] + (L.h[1] - L.h[0]) * hr) * short; at.push(x, o.level ? o.level(x, z) : o.y ?? K.height(x, z), z, rot); vr.push(Math.min(255, (h / 3) * 255), tone * 255, col * 255); tl.push(Math.max(-127, Math.min(127, -sx * 127)), Math.max(-127, Math.min(127, -sz * 127)));
      }
      const c = at.length / 4, A = new Float32Array(at), V = new Uint8Array(c * 4), T = new Int8Array(c * 4); for (let q = 0; q < c; q++) { V[q * 4] = vr[q * 3]; V[q * 4 + 1] = vr[q * 3 + 1]; V[q * 4 + 2] = vr[q * 3 + 2]; V[q * 4 + 3] = (q / c) * 255; T[q * 4] = tl[q * 2]; T[q * 4 + 1] = tl[q * 2 + 1]; }
      sq.layers.push({ A, V, T, c });
    }
    this.squares.set(key, sq); return sq;
  }
  update(v, budget = 3) {
    const { K, S } = this, k = K.q.dist, far = this.far * k, near = this.near * k, R = S * 0.72, L = this.last;
    let made = 0; const share = this.share.value = Math.max(0.05, K.q.plants);
    const ci = Math.floor(v.x / S), cj = Math.floor(v.z / S), n = Math.ceil(far / S) + 1; let missing = false;
    const moved = this.dirty || (v.x - L.x) ** 2 + (v.y - L.y) ** 2 + (v.z - L.z) ** 2 > 0.6 || v.fx * L.fx + v.fy * L.fy + v.fz * L.fz < 0.9994;
    if (!moved && !this.more) { this.eye.value.set(v.x, v.y, v.z); return this.ahead(budget); }
    this.eye.value.set(v.x, v.y, v.z); this.nearU.value.x = near; for (const l of this.layers) { l.U.far.value = far * (l.reach || 1); for (const q of l.lods) q.n = 0; }
    for (let r = 0; r <= n; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { // rings: the nearest squares are sown first
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const i = ci + a, j = cj + b, key = i * 100003 + j; if (!this.all.has(key)) continue;
      let sq = this.squares.get(key); const cx = (i + 0.5) * S - v.x, cz = (j + 0.5) * S - v.z, d = Math.max(0, Math.hypot(cx, cz) - R); if (d > far) continue;
      if (!sq) { if (made >= budget) { missing = true; continue; } sq = this.sow(i, j); made++; }
      const cy = sq.y - v.y, dd = cx * cx + cy * cy + cz * cz; if (dd > 400 && v.cos > 0) { const f = cx * v.fx + cy * v.fy + cz * v.fz + R * 1.6; if (f < 0 || f * f < dd * v.cos * v.cos) continue; }
      const dist = Math.max(0, Math.sqrt(dd) - R);
      this.layers.forEach((l, li) => {
        const src = sq.layers[li], f = far * (l.reach || 1), c = Math.min(src.c, Math.ceil(src.c * share * Math.max(0, Math.min(1, 1 - (dist / f - 0.3) / 0.7)))); if (!c || dist > f) return;
        const q = l.lods[dist > near ? 1 : 0]; if (q.n + c > q.cap) this.room(q, Math.ceil((q.n + c) * 1.5));
        q.at.array.set(c === src.c ? src.A : src.A.subarray(0, c * 4), q.n * 4); q.vr.array.set(c === src.c ? src.V : src.V.subarray(0, c * 4), q.n * 4); q.tl.array.set(c === src.c ? src.T : src.T.subarray(0, c * 4), q.n * 4); q.n += c;
      });
    }
    for (const l of this.layers) for (const q of l.lods) { q.g.instanceCount = q.n; q.m.visible = q.n > 0; for (const at of [q.at, q.vr, q.tl]) { at.clearUpdateRanges(); at.addUpdateRange(0, q.n * 4); at.needsUpdate = true; } }
    Object.assign(L, v); this.dirty = false; this.more = missing; if (made < budget) this.ahead(1);
  }
  /** sow the rest of the course bit by bit */
  ahead(n) { while (n > 0 && this.queue.length) { const [i, j] = this.queue.shift(); if (!this.squares.has(i * 100003 + j)) { this.sow(i, j); n--; } } }
}

/** grass beside the road (min … max metres outside the wall) or inside `shape`.
 *  kind: lawn | meadow | rice | reed | wheat | kelp; colors: { root, tips: [a, b] }; density: tufts per m²; height: factor;
 *  wear: metres over which it is trampled short beside the road; outer: density left at `max`; rows: planted in rows this far apart;
 *  flowers: [{ kind: daisy|cup|spike|puff, colors, density, patch: 0..1 share of the land they cover, height }];
 *  y: fixed level (water); where(x, z, edge) → chance; far: metres it reaches; glow: tips shine by themselves */
export function grass(K, { kind = 'meadow', shape = null, min = 0.4, max = 24, density = kind === 'rice' ? 7 : kind === 'reed' ? 2.2 : kind === 'kelp' ? 1.2 : 5, height = 1, wear = kind === 'rice' ? 0 : 2.5, outer = 0.35, rows = kind === 'rice' ? 0.34 : 0, colors = {}, flowers = [], y = null, where = null, far = 62, near = 20, square = 10, steep = 1.1, glow = 0, seed = 1, level = null } = {}) {
  const k = KINDS[kind], c = { root: '#3f6a26', tips: ['#6fa836', '#b5d458'], ...colors }; K.fields ||= [];
  if (!K.fields.hook) { K.fields.hook = true; K.every((dt, t, cam, v) => { for (const f of K.fields) f.update(v); }).quality = () => { for (const f of K.fields) f.dirty = true; }; }
  const layers = [{ kind, density, h: k.h.map((v) => v * height), sway: k.sway, root: c.root, tips: c.tips, glow, rows, reach: 1 }];
  flowers.forEach((f, i) => layers.push({ flower: f.kind || 'daisy', density: f.density ?? 1.1, patch: f.patch ?? 0.45, off: i * 2.7 + seed, h: [0.42, 0.62].map((v) => v * height * (f.height ?? 1)), sway: 0.15, root: c.root, tips: c.tips, heads: f.colors || ['#ffffff'], glow: f.glow ?? 0, reach: 0.85 }));
  return new Field(K, { shape, min: shape ? Math.max(0.3, min) : min, max, wear, outer, y, where, far, near, square, steep, seed, level, layers });
}
