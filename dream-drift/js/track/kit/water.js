// track/kit/water.js — sea, river, lake, moat, flooded fields; lily pads and lotus; wakes; rice paddies with their dikes.
// The sheet knows how far each point is from the shore (worked out once from the shape and the ground): that gives depth colour,
// clear shallows and foam. Reflections come from the course's sky; the glitter gets calmer with distance, so it never sparkles.
import * as THREE from 'three';
import { makeRng } from '../../engine/util.js';
import { arrayTexture, kitTexture, leafMaterial, patch, PATHS, Pool } from './core.js';
import { shapeDist, shapeBounds, within } from './scatter.js';
import { Leafy, TILE, PALETTES } from './trees.js';
import { grass } from './grass.js';
import { noise2 } from './land.js';
void arrayTexture;

/** colours: shallow, deep, foam; depth: metres of shore distance until the deep colour; wave: ripple strength; size: metres of a ripple
 *  tile; speed; foam: 0..1; clear: how much of the ground shows at the very edge; swell: metres (moves the mesh); bank: the dark line of
 *  trees and buildings mirrored at the far side */
export const WATERS = {
  river: { shallow: '#8f9a5c', deep: '#4c6a4c', foam: '#eef2e0', depth: 9, wave: 0.55, size: 7, speed: 1, foamy: 0.45, clear: 0.55, swell: 0, bank: ['#2f4a2c', 0.22, 0.55] },
  mekong: { shallow: '#b08a5a', deep: '#8a6a44', foam: '#f2e6cc', depth: 12, wave: 0.6, size: 8, speed: 1, foamy: 0.4, clear: 0.35, swell: 0, bank: ['#3f4a2c', 0.16, 0.45] },
  lake: { shallow: '#6fb0a0', deep: '#1f6480', foam: '#ffffff', depth: 14, wave: 0.45, size: 8, speed: 0.6, foamy: 0.4, clear: 0.7, swell: 0, bank: ['#2c5236', 0.18, 0.5] },
  pond: { shallow: '#7a8c4e', deep: '#33563a', foam: '#e8eed0', depth: 5, wave: 0.22, size: 5, speed: 0.4, foamy: 0.12, clear: 0.5, swell: 0, bank: ['#274228', 0.30, 0.6] },
  moat: { shallow: '#6c7c50', deep: '#2f5148', foam: '#e8eed0', depth: 8, wave: 0.20, size: 9, speed: 0.4, foamy: 0.08, clear: 0.35, swell: 0, bank: ['#20361f', 0.30, 0.65] },
  sea: { shallow: '#5fd8d0', deep: '#0f6fb4', foam: '#ffffff', depth: 34, wave: 0.85, size: 13, speed: 1, foamy: 1, clear: 0.8, swell: 0.22, bank: null },
  lagoon: { shallow: '#a8f0dc', deep: '#22a8c4', foam: '#ffffff', depth: 26, wave: 0.6, size: 10, speed: 0.8, foamy: 0.8, clear: 0.85, swell: 0.1, bank: null },
  field: { shallow: '#75764e', deep: '#4d5a40', foam: '#ffffff', depth: 4, wave: 0.10, size: 5, speed: 0.4, foamy: 0, clear: 0.5, swell: 0, bank: ['#4a5a34', 0.14, 0.4] },
  candy: { shallow: '#ffd0ea', deep: '#ff7fbf', foam: '#ffffff', depth: 10, wave: 0.4, size: 8, speed: 0.6, foamy: 0.8, clear: 0.3, swell: 0.05, bank: null },
  night: { shallow: '#2f6f8a', deep: '#0c1f48', foam: '#a8e8ff', depth: 12, wave: 0.45, size: 8, speed: 0.6, foamy: 0.4, clear: 0.4, swell: 0, bank: ['#0c1a24', 0.2, 0.5] },
};

function shoreMap(K, shape, level, B, res, reach) { // R: metres from the shore / reach, G B: flow, A: inside
  const W = Math.max(8, Math.min(res, Math.ceil((B[2] - B[0]) / 1.2))), H = Math.max(8, Math.min(res, Math.ceil((B[3] - B[1]) / 1.2))), sx = (B[2] - B[0]) / (W - 1), sz = (B[3] - B[1]) / (H - 1), D = new Float32Array(W * H), dry = new Uint8Array(W * H), out = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = B[0] + i * sx, z = B[1] + j * sz; let d = shape ? -shapeDist(shape, x, z) : 1e3; if (K.ground && d > 0) { const u = level - K.height(x, z); if (u <= 0) { d = 0; dry[j * W + i] = 1; } } D[j * W + i] = Math.max(0, d); }
  if (K.ground) { const s1 = Math.min(sx, sz), s2 = Math.hypot(sx, sz); const at = (i, j) => D[j * W + i]; // distance to the nearest dry spot (two sweeps)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let d = at(i, j); if (i) d = Math.min(d, at(i - 1, j) + sx); if (j) { d = Math.min(d, at(i, j - 1) + sz); if (i) d = Math.min(d, at(i - 1, j - 1) + s2); if (i < W - 1) d = Math.min(d, at(i + 1, j - 1) + s2); } D[j * W + i] = d; }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { let d = at(i, j); if (i < W - 1) d = Math.min(d, at(i + 1, j) + sx); if (j < H - 1) { d = Math.min(d, at(i, j + 1) + sz); if (i) d = Math.min(d, at(i - 1, j + 1) + s2); if (i < W - 1) d = Math.min(d, at(i + 1, j + 1) + s2); } D[j * W + i] = d; } void s1; }
  const P = shape?.path; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4; let fx = 0, fz = 0; if (P) { const x = B[0] + i * sx, z = B[1] + j * sz; let b = 1e9; for (let q = 0; q + 1 < P.length; q++) { const [ax, az] = P[q], [bx, bz] = P[q + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t), w = 1 / (1 + d * d * 0.02) ** 2; if (d < b) b = d; fx += (dx / Math.sqrt(l2)) * w; fz += (dz / Math.sqrt(l2)) * w; } const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; }
    out[o] = Math.min(255, (Math.sqrt(D[j * W + i] / reach)) * 255); out[o + 1] = 127.5 + fx * 127; out[o + 2] = 127.5 + fz * 127; out[o + 3] = 255; }
  const t = new THREE.DataTexture(out, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { t, dry, W, H, D };
}

/** a sheet of water. shape: see scatter.js, or null for the open sea all round. level: y of the surface; kind: name in WATERS, or your own
 *  set; flow: metres per second along a { path } river. Returns { mesh, level, shape, lotus(n), material } */
export function water(K, shape, { level = 0, kind = 'lake', flow = shape?.path ? 1.6 : 0, size = 1800, far = 900, ...over } = {}) {
  const W = { ...WATERS.lake, ...(typeof kind === 'string' ? WATERS[kind] : kind), ...over }, b = K.ctx.track.bounds(), sea = !shape, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  const span = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 150, B = sea ? [cx - span, cz - span, cx + span, cz + span] : shapeBounds(shape, 1.5), reach = Math.max(18, W.depth * 1.3), map = shoreMap(K, shape, level, B, 320, reach);
  // the sheet: fine near the course, stretched to the horizon for a sea; squares that lie under dry land are left out
  const nx = Math.max(2, Math.min(sea ? 72 : 90, Math.ceil((B[2] - B[0]) / (W.swell ? 5 : 9)))), nz = Math.max(2, Math.min(sea ? 72 : 90, Math.ceil((B[3] - B[1]) / (W.swell ? 5 : 9)))), xs = [], zs = [];
  for (let i = 0; i <= nx; i++) xs.push(B[0] + ((B[2] - B[0]) * i) / nx); for (let i = 0; i <= nz; i++) zs.push(B[1] + ((B[3] - B[1]) * i) / nz);
  if (sea) for (const e of [120, 320, size]) { xs.unshift(B[0] - e); xs.push(B[2] + e); zs.unshift(B[1] - e); zs.push(B[3] + e); } void far;
  const pos = [], idx = [], X = xs.length, wet = (x, z) => { const i = Math.round(((x - B[0]) / (B[2] - B[0])) * (map.W - 1)), j = Math.round(((z - B[1]) / (B[3] - B[1])) * (map.H - 1)); return i < 0 || j < 0 || i >= map.W || j >= map.H ? sea : map.D[j * map.W + i] > 0; };
  for (const z of zs) for (const x of xs) pos.push(x, 0, z);
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < X; i++) { const a = j * X + i; let on = false; for (let v = 0; v <= 4 && !on; v++) for (let u = 0; u <= 4 && !on; u++) on = wet(xs[i] + ((xs[i + 1] - xs[i]) * u) / 4, zs[j] + ((zs[j + 1] - zs[j]) * v) / 4); if (on) idx.push(a, a + X, a + 1, a + 1, a + X, a + X + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); g.computeBoundingSphere();
  const m = waterMaterial(K, W, { map: map.t, box: new THREE.Vector4(B[0], B[1], B[2] - B[0], B[3] - B[1]), reach, flow, sea });
  const mesh = new THREE.Mesh(g, m); mesh.position.y = level; mesh.receiveShadow = true; mesh.renderOrder = -1; mesh.name = 'kit-water'; K.add(mesh);
  return { mesh, level, shape, material: m, lotus: (o) => lotus(K, shape, { level, ...o }) };
}

export function waterMaterial(K, W, { map, box, reach, flow, sea }) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.08, metalness: 0, transparent: true }), c = (s) => new THREE.Color(s), bank = W.bank || ['#000000', 0.1, 0], fine = K.q0.fine;
  m.defines = { ...m.defines, ...(fine ? { KIT_FINE: '' } : {}), ...(sea ? { KIT_SEA: '' } : {}), ...(flow ? { KIT_FLOW: '' } : {}) };
  patch(m, `kit-water|${fine}|${!!sea}|${!!flow}`, {
    uniforms: { kTime: K.U.time, wN: { value: kitTexture(PATHS.water, { srgb: false }) }, wNoise: { value: kitTexture(PATHS.noise, { srgb: false }) }, wShore: { value: map }, wBox: { value: box }, wA: { value: c(W.shallow) }, wB: { value: c(W.deep) }, wFoam: { value: c(W.foam) }, wBank: { value: new THREE.Vector4(...c(bank[0]).toArray(), bank[1]) },
      wP: { value: new THREE.Vector4(reach, W.depth, W.wave, 1 / W.size) }, wQ: { value: new THREE.Vector4(W.foamy, W.clear, W.swell, W.speed) }, wR: { value: new THREE.Vector4(flow, bank[2], W.glow || 0, 0) } },
    vertex: [
      ['#include <common>', 'uniform float kTime; uniform vec4 wQ; varying vec3 vWw; varying float vSw;'],
      ['#include <begin_vertex>', /* glsl */`
        vWw = (modelMatrix * vec4(position, 1.0)).xyz; vSw = 0.0;
        if (wQ.z > 0.0) { float t = kTime * 0.8 * wQ.w; vSw = sin(vWw.x * 0.11 + t) * 0.5 + sin(vWw.z * 0.083 - t * 0.8 + vWw.x * 0.031) * 0.5; transformed.y += vSw * wQ.z; }`],
    ],
    fragment: [
      ['#include <common>', /* glsl */`
        varying vec3 vWw; varying float vSw; uniform float kTime; uniform sampler2D wN, wNoise, wShore; uniform vec4 wBox, wBank, wP, wQ, wR; uniform vec3 wA, wB, wFoam; float wFo = 0.0; vec3 wNr = vec3(0.0, 1.0, 0.0); float wFar = 0.0;`],
      ['#include <color_fragment>', /* glsl */`
        { vec2 uv = (vWw.xz - wBox.xy) / wBox.zw; vec4 sh = texture2D(wShore, clamp(uv, 0.002, 0.998)); float d = sh.r * sh.r * wP.x;
          #ifdef KIT_SEA
            vec2 out2 = max(abs(uv - 0.5) - 0.5, 0.0); d += length(out2 * wBox.zw);
          #endif
          float eye = length(vWw - cameraPosition); wFar = clamp(eye / 160.0, 0.0, 1.0); float t = kTime * wQ.w; vec2 p = vWw.xz * wP.w;
          vec2 n;
          #ifdef KIT_FLOW
            vec2 fl = (sh.gb * 2.0 - 1.0) * wR.x * wP.w; float f0 = fract(t * 0.25), f1 = fract(t * 0.25 + 0.5), k = abs(f0 * 2.0 - 1.0);
            n = mix(texture2D(wN, p - fl * f0 * 4.0).xy, texture2D(wN, p + 0.37 - fl * f1 * 4.0).xy, k) * 2.0 - 1.0;
          #else
            n = texture2D(wN, p + vec2(0.021, 0.013) * t).xy * 2.0 - 1.0;
          #endif
          n += (texture2D(wN, p.yx * 0.41 + vec2(-0.012, 0.017) * t).xy * 2.0 - 1.0) * 0.8;
          #ifdef KIT_FINE
            n += (texture2D(wN, p * 2.7 + vec2(-0.05, 0.04) * t).xy * 2.0 - 1.0) * 0.45 * (1.0 - wFar);
          #endif
          n *= wP.z * 0.42 / (1.0 + eye * 0.012); wNr = normalize(vec3(n.x, 1.0, n.y));
          vec3 big = texture2D(wNoise, vWw.xz * 0.006 + t * 0.0008).rgb;
          float deep = smoothstep(0.0, wP.y, d + (big.r - 0.5) * wP.y * 0.5);
          diffuseColor.rgb = mix(wA, wB, deep) * (0.9 + 0.25 * big.g) + (wA - wB) * max(0.0, vSw) * 0.12;
          diffuseColor.a = mix(1.0 - wQ.y, 1.0, smoothstep(0.0, wP.y * 0.45, d)) * smoothstep(0.0, 0.25, d);
          if (wQ.x > 0.0) { // foam: a lace at the very edge and bands that run in from the water
            vec3 fo = texture2D(wNoise, vWw.xz * 0.21 + vec2(t * 0.011, -t * 0.008)).rgb; float br = texture2D(wNoise, vWw.xz * 0.035 - t * 0.004).g;
            float lace = smoothstep(1.3 + br * 1.4, 0.1, d + (fo.b - 0.5) * 1.1);
            float ph = d * 0.62 + t * 0.42 + br * 2.6, band = smoothstep(0.80, 0.97, sin(ph) * 0.5 + 0.5) * smoothstep(9.0, 1.5, d) * smoothstep(0.30, 0.62, fo.b + br * 0.35);
            #ifdef KIT_SEA
              float caps = smoothstep(0.66, 0.82, fo.b * 0.55 + br * 0.55) * smoothstep(0.2, 0.9, vSw + big.r) * 0.55 * (1.0 - wFar * 0.8);
            #else
              float caps = 0.0;
            #endif
            wFo = clamp((max(lace, band * 0.75) * step(0.02, d) + caps) * wQ.x, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, wFoam, wFo * 0.92); diffuseColor.a = max(diffuseColor.a, wFo * smoothstep(0.0, 0.2, d)); } }`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.07 + 0.16 * wFar, 0.85, wFo);', true],
      ['#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wNr, 0.0)).xyz);'],
      ['#include <lights_fragment_end>', /* glsl */`
        { reflectedLight.directSpecular = min(reflectedLight.directSpecular * 1.2, vec3(2.6)) * (1.0 - wFo); reflectedLight.indirectSpecular *= 1.45;
          vec3 vw = normalize(vWw - cameraPosition); vec3 rr = reflect(vw, normalize(vec3(wNr.x * 0.8, 1.0, wNr.z * 0.8)));
          float hz = (1.0 - smoothstep(wBank.w * 0.35, wBank.w, rr.y + (wNr.x + wNr.z) * 0.15)) * wR.y;
          reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, wBank.rgb * dot(reflectedLight.indirectSpecular, vec3(0.45)), hz);
          float fr = pow(1.0 - max(0.0, -vw.y), 4.0); diffuseColor.a = max(diffuseColor.a, fr * 0.85 * step(0.004, diffuseColor.a)); }`],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * wR.z;'],
    ],
  });
  return m;
}

// ---- lotus and water lilies ----------------------------------------------------------------------------------
function pad(L, at, r, tilt, az, tone, cup, seg) { // a round leaf: flat on the water (cup 0) or a dish on a stalk
  const T = TILE.lotus, up = new THREE.Vector3(Math.sin(az) * tilt, 1, Math.cos(az) * tilt).normalize(), s = new THREE.Vector3(1, 0, 0).addScaledVector(up, -up.x).normalize(), f = new THREE.Vector3().crossVectors(up, s), q = new THREE.Vector3(), n = new THREE.Vector3(), ring = [];
  const put = (a, k) => { const c = Math.cos(a), v = Math.sin(a); q.copy(at).addScaledVector(s, c * r * k).addScaledVector(f, v * r * k).addScaledVector(up, cup * r * k * k); n.copy(up).addScaledVector(s, -c * cup * k).addScaledVector(f, -v * cup * k).normalize(); return L.vert(q, n, T[0] + T[2] * (0.5 + 0.49 * c * k), T[1] + T[3] * (0.5 + 0.49 * v * k), L.shade(tone + (cup ? 0.25 * k : 0.05), 0.9 + 0.15 * k), cup ? 0.05 : 0, 0.9, 0.05); };
  const c0 = put(0, 0.02); for (let i = 0; i <= seg; i++) ring.push(put(az + (i / seg) * Math.PI * 2, 1)); for (let i = 0; i < seg; i++) L.i.push(c0, ring[i + 1], ring[i]);
}
function lotusFlower(L, at, r, open, col, seg) { // petals round a yellow heart
  const n = new THREE.Vector3(), T = TILE.lotus, u = T[0] + T[2] * 0.3, v = T[1] + T[3] * 0.3, c = new THREE.Color(); for (let ring = 0; ring < 2; ring++) for (let i = 0; i < seg; i++) { const a = ((i + ring * 0.5) / seg) * Math.PI * 2, e = open * (ring ? 0.55 : 1), w = Math.PI / seg * 0.95, dir = (t, k, y) => new THREE.Vector3(at.x + Math.sin(a + t) * r * k, at.y + r * y, at.z + Math.cos(a + t) * r * k); n.set(Math.sin(a) * -0.3, 0.9, Math.cos(a) * -0.3).normalize(); const lo = c.set(col).lerp(new THREE.Color('#ffffff'), 0.55).clone(), hi = c.set(col).clone(), b = L.vert(dir(0, 0.08, 0), n, u, v, lo, 0.05, 0.6), l = L.vert(dir(-w, 0.30 + 0.32 * e, 0.45), n, u, v, lo, 0.05, 0.6), rr = L.vert(dir(w, 0.30 + 0.32 * e, 0.45), n, u, v, lo, 0.05, 0.6), t = L.vert(dir(0, 0.18 + 0.85 * e, 1.15 - 0.55 * e), n, u, v, hi, 0.05, 0.6); L.i.push(b, rr, l, l, rr, t); }
  L.blob(at.clone().add(new THREE.Vector3(0, r * 0.28, 0)), r * 0.2, 0, { col: new THREE.Color('#f2c53a') });
}
/** pads and flowers on the water. shape: where (null: give spots); n clumps; flowers: colour list; raised: share of tall lotus against flat lilies */
export function lotus(K, shape, { level = 0, n = 40, spots = null, flowers = ['#ff7fb4', '#ffd6e8'], raised = 0.6, size = 1, edge = 0.8, seed = 5, palette = null } = {}) {
  const at = spots || within(K, shape, { n, edge, gap: 2.2, y: level, margin: -50 }), pal = { ...PALETTES.jungle, leaf: ['#1f5a3c', '#3f8a52', '#8fc870'], ...(typeof palette === 'string' ? PALETTES[palette] : palette || {}) }, P = { ...pal, L: pal.leaf.map((c) => new THREE.Color(c)), B: new THREE.Color('#5c7a3c'), F: new THREE.Color('#fff'), D: new THREE.Color('#8d6c44') };
  const make = (s, lod, tall) => { const rng = makeRng(s), L = new Leafy(P, 3), c = tall ? [9, 6, 5][lod] : [7, 6, 5][lod]; for (let i = 0; i < c; i++) { const a = i * 2.39996 + rng.next() * 0.5, d = Math.sqrt((i + 0.3) / c) * (tall ? 1.25 : 1.5), h = tall ? 0.35 + rng.next() * 0.75 : 0.015 + i * 0.004, r = tall ? 0.30 + rng.next() * 0.16 : 0.26 + rng.next() * 0.2, q = new THREE.Vector3(Math.cos(a) * d, h, Math.sin(a) * d); if (tall && lod < 2) L.tube([new THREE.Vector3(q.x * 0.92, -0.15, q.z * 0.92), q], [0.014, 0.011], 3, { tile: 'palm', col: P.L[1], sway: 0.05 }); pad(L, q, r, tall ? 0.18 + rng.next() * 0.25 : 0, a + rng.next() * 3, tall ? 0.45 + rng.next() * 0.3 : 0.35 + rng.next() * 0.35, tall ? 0.28 : 0, lod === 0 ? 12 : lod === 1 ? 7 : 5); }
    if (lod < 2) for (let i = 0; i < (tall ? 3 : 2); i++) { const a = rng.next() * 6.28, d = 0.3 + rng.next() * 0.8, h = tall ? 0.95 + rng.next() * 0.45 : 0.10, q = new THREE.Vector3(Math.cos(a) * d, h, Math.sin(a) * d); if (tall) L.tube([new THREE.Vector3(q.x, -0.15, q.z), q], [0.014, 0.012], 3, { tile: 'palm', col: P.L[1], sway: 0.05 }); lotusFlower(L, q, tall ? 0.17 : 0.13, i % 3 === 1 ? 0.25 : 0.8 + rng.next() * 0.2, flowers[i % flowers.length], lod ? 5 : 7); } return L.geometry(); };
  const mat = leafMaterial(K, { atlas: 'fronds', rough: 0.45 }), rng = makeRng(seed), out = [];
  for (const [tall, items] of [[true, at.filter((_, i) => (i * 0.618) % 1 < raised)], [false, at.filter((_, i) => (i * 0.618) % 1 >= raised)]]) { if (!items.length) continue; out.push(new Pool(K, { name: 'lotus', radius: 1.8, height: 1, thin: false, items: items.map((p) => ({ x: p.x, y: level, z: p.z, ry: rng.next() * 6.28, s: size * rng.range(0.8, 1.25) })), lods: [[18, 0], [48, 1], [130, 2]].map(([to, l]) => ({ to, cast: false, parts: [{ geo: make(seed + (tall ? 0 : 50), l, tall), mat }] })) })); }
  return out;
}

/** the V behind a boat: add it to the boat (origin at its stern, +z = where the boat goes) */
export function wake(K, { width = 3, length = 14, color = '#ffffff', strength = 0.7, y = 0.05 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 10); g.rotateX(-Math.PI / 2); const P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) { const t = 0.5 - P.getZ(i); P.setXYZ(i, P.getX(i) * (width * 0.5 + t * width * 1.6), y, -t * length); uv.setXY(i, P.getX(i), t); } const u = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const t = -P.getZ(i) / length; u[i * 2] = (P.getX(i) / (width * 0.5 + t * width * 1.6)) * 2; u[i * 2 + 1] = t; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  patch(m, 'kit-wake', { uniforms: { kTime: K.U.time, wNoise: { value: kitTexture(PATHS.noise, { srgb: false }) }, wS: { value: strength } }, vertex: [['#include <common>', 'varying vec2 vWk;'], ['#include <begin_vertex>', 'vWk = uv;']], fragment: [['#include <common>', 'varying vec2 vWk; uniform float kTime, wS; uniform sampler2D wNoise;'], ['#include <color_fragment>', `{ float a = abs(vWk.x), t = vWk.y; float f = texture2D(wNoise, vec2(vWk.x * 0.5, t * 1.6 - kTime * 0.35)).b; float arm = smoothstep(0.22, 0.02, abs(a - 0.72)), mid = smoothstep(0.35, 0.0, a) * (1.0 - t); diffuseColor.a = wS * (arm * 0.8 + mid) * smoothstep(0.25, 0.75, f + 0.3 * (1.0 - t)) * (1.0 - t) * (1.0 - t); }`]] });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'kit-wake'; return mesh;
}

// ---- rice paddies --------------------------------------------------------------------------------------------
const STAGES = { // open water, seedlings, young, tall, ripe, stubble: colour from afar, blades { root, tips, height, density }
  water: { far: '#7d8560', cover: 0 }, seed: { far: '#8fb04a', cover: 0.45, h: 0.45, d: 5, c: { root: '#5a8a2c', tips: ['#9fd043', '#c4e65a'] } }, young: { far: '#78b23a', cover: 0.85, h: 0.8, d: 7.5, c: { root: '#3f7f28', tips: ['#82c63a', '#b4e052'] } },
  tall: { far: '#6a9f36', cover: 1, h: 1.1, d: 8.5, c: { root: '#356f26', tips: ['#6bab34', '#a6cf4c'] } }, ripe: { far: '#c9a73e', cover: 1, h: 1.1, d: 8.5, c: { root: '#8a8a34', tips: ['#d8b444', '#f0d468'] } }, stubble: { far: '#b99d5e', cover: 1, h: 0.28, d: 5, c: { root: '#9a7d46', tips: ['#cdb06a', '#e2cb8a'] } },
};
/** flooded rice fields: a grid of plots over `shape` with earth dikes between them. The land there must be about flat (terrain: shape/flat).
 *  cell: [width, depth] of a plot; rot; stages: { young: 3, tall: 2, … } how often each occurs; palms: sugar palms on the dikes (share).
 *  Returns { plots, dikes: spots for palms, farmers, huts } */
export function paddies(K, shape, { cell = [26, 18], rot = 0, stages = { water: 1, seed: 1, young: 3, tall: 2 }, level = null, dike = 0.42, dikeWidth = 1.1, seed = 7, margin = 2.5, rice = true } = {}) {
  const rng = makeRng(seed), B = shapeBounds(shape), cx = (B[0] + B[2]) / 2, cz = (B[1] + B[3]) / 2, R = Math.hypot(B[2] - B[0], B[3] - B[1]) / 2, c = Math.cos(rot), s = Math.sin(rot), [cw, cd] = cell, ni = Math.ceil(R / cw), nj = Math.ceil(R / cd), W = (u, v) => [cx + u * c + v * s, cz - u * s + v * c];
  const pick = Object.entries(stages).flatMap(([k, n]) => Array(n).fill(k)), plots = [], grid = new Map(), jog = (i, j) => (noise2(i * 1.7 + seed, j * 2.3) - 0.5); // dikes that are not ruler-straight
  const corner = (i, j) => [i * cw + jog(i, j) * cw * 0.28, j * cd + jog(j + 40, i) * cd * 0.30];
  for (let j = -nj; j < nj; j++) for (let i = -ni; i < ni; i++) { const q = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)].map(([u, v]) => W(u, v)); if (!q.every(([x, z]) => shapeDist(shape, x, z) < 0 && K.offRoad(x, z) > margin)) continue; const mx = q.reduce((a, p) => a + p[0], 0) / 4, mz = q.reduce((a, p) => a + p[1], 0) / 4; let y = level; if (y === null) { y = -1e9; for (const [x, z] of [...q, [mx, mz]]) y = Math.max(y, K.height(x, z)); y += 0.06; } const pl = { i, j, q, x: mx, z: mz, y, stage: pick[Math.floor(rng.next() * pick.length)] }; plots.push(pl); grid.set(i * 1000 + j, pl); }
  if (!plots.length) return { plots, dikes: [] };
  // the sheets: water near you, the green of the crop from afar
  const p = [], col = [], cov = [], idx = [], cc = new THREE.Color(); for (const pl of plots) { const S = STAGES[pl.stage], b = p.length / 3; cc.set(S.far).multiplyScalar(0.92 + rng.next() * 0.16); for (const [x, z] of pl.q) { p.push(x, pl.y, z); col.push(cc.r, cc.g, cc.b); cov.push(S.cover); } idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aCov', new THREE.Float32BufferAttribute(cov, 1)); g.setIndex(idx);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1 }), F = WATERS.field;
  patch(m, 'kit-paddy', { uniforms: { kTime: K.U.time, wN: { value: kitTexture(PATHS.water, { srgb: false }) }, wNoise: { value: kitTexture(PATHS.noise, { srgb: false }) }, wA: { value: new THREE.Color(F.shallow) }, wB: { value: new THREE.Color(F.deep) }, wBank: { value: new THREE.Vector4(...new THREE.Color(F.bank[0]).toArray(), F.bank[1]) } },
    vertex: [['#include <common>', 'attribute float aCov; varying float vCov; varying vec3 vWw;'], ['#include <begin_vertex>', 'vCov = aCov; vWw = (modelMatrix * vec4(position, 1.0)).xyz;']],
    fragment: [['#include <common>', 'varying float vCov; varying vec3 vWw; uniform float kTime; uniform sampler2D wN, wNoise; uniform vec3 wA, wB; uniform vec4 wBank; float wC = 0.0; vec3 wNr = vec3(0.0, 1.0, 0.0);'],
      ['#include <color_fragment>', /* glsl */`{ float eye = length(vWw - cameraPosition); wC = vCov * smoothstep(16.0, 58.0, eye); vec3 nz = texture2D(wNoise, vWw.xz * 0.045).rgb; vec3 crop = diffuseColor.rgb * (0.78 + 0.44 * nz.g); vec3 wat = mix(wA, wB, nz.r) * (0.88 + 0.24 * texture2D(wNoise, vWw.xz * 0.07).g); wat = mix(wat, crop * 0.5, vCov * 0.35); diffuseColor.rgb = mix(wat, crop, wC);
        vec2 n = (texture2D(wN, vWw.xz * 0.16 + kTime * 0.006).xy + texture2D(wN, vWw.zx * 0.09 - kTime * 0.005).xy - 1.0) * 0.16 / (1.0 + eye * 0.02); wNr = normalize(vec3(n.x, 1.0, n.y)); }`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.09, 0.95, wC);', true], ['#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wNr, 0.0)).xyz);'],
      ['#include <lights_fragment_end>', /* glsl */`{ reflectedLight.directSpecular = min(reflectedLight.directSpecular * 0.35, vec3(0.9)); reflectedLight.indirectSpecular *= 1.9; vec3 vw = normalize(vWw - cameraPosition), rr = reflect(vw, wNr); float hz = (1.0 - smoothstep(wBank.w * 0.4, wBank.w, rr.y)) * 0.5; reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, wBank.rgb * dot(reflectedLight.indirectSpecular, vec3(0.45)), hz) * (1.0 - wC * 0.9); }`]] });
  const sheet = new THREE.Mesh(g, m); sheet.receiveShadow = true; sheet.name = 'kit-paddies'; K.add(sheet);
  // dikes: a low rounded bank along every side of every plot (shared sides once)
  const dp = [], dn = [], dx = [], dc = [], di = [], done = new Set(), dikes = [], prof = [[-0.62, -0.25, -0.8, 0.6], [-0.30, 0.86, -0.45, 0.9], [0, 1, 0, 1], [0.30, 0.86, 0.45, 0.9], [0.62, -0.25, 0.8, 0.6]];
  for (const pl of plots) for (let e = 0; e < 4; e++) { const a = [[0, 0], [1, 0], [1, 1], [0, 1]], [ai, aj] = a[e], [bi, bj] = a[(e + 1) % 4], k = [[pl.i + ai, pl.j + aj], [pl.i + bi, pl.j + bj]].sort((u, v) => u[0] - v[0] || u[1] - v[1]).flat().join(); if (done.has(k)) continue; done.add(k); const [A, D] = [pl.q[e], pl.q[(e + 1) % 4]], L = Math.hypot(D[0] - A[0], D[1] - A[1]), ux = (D[0] - A[0]) / L, uz = (D[1] - A[1]) / L, n = Math.max(2, Math.round(L / 3)), base = dp.length / 3, hh = dike * (0.8 + rng.next() * 0.5);
    for (let i = 0; i <= n; i++) { const t = i / n, x = A[0] + (D[0] - A[0]) * t, z = A[1] + (D[1] - A[1]) * t, w = dikeWidth * (0.85 + 0.35 * noise2(x * 0.4, z * 0.4)), top = pl.y + hh * (0.85 + 0.3 * noise2(x * 0.5 + 9, z * 0.5)); for (const [o, h, nh, sh] of prof) { dp.push(x - uz * o * w * 1.4, h < 0 ? pl.y - 0.3 : pl.y + (top - pl.y) * h, z + ux * o * w * 1.4); const l = Math.hypot(nh, 1); dn.push((-uz * nh) / l, 1 / l, (ux * nh) / l); const g2 = 0.5 + 0.5 * noise2(x * 0.3, z * 0.3 + 5); dx.push(h < 0 ? 0.9 : g2 < 0.72 ? 0 : 0.5, 0, 0); dc.push(sh, sh, sh); } }
    for (let i = 0; i < n; i++) for (let q = 0; q < 4; q++) { const v = base + i * 5 + q; di.push(v, v + 1, v + 5, v + 1, v + 6, v + 5); } for (let t = 0.12; t < 0.9; t += 3.5 / L) dikes.push({ x: A[0] + (D[0] - A[0]) * t, z: A[1] + (D[1] - A[1]) * t, y: pl.y + hh, ry: Math.atan2(ux, uz) }); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute('normal', new THREE.Float32BufferAttribute(dn, 3)); dg.setAttribute('aMix', new THREE.Float32BufferAttribute(dx, 3)); dg.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3)); dg.setIndex(di);
  const dm = K.groundMaterial([{ tex: 'grass', size: 1.8 }, { tex: 'dirt', size: 2 }]); dm.side = THREE.DoubleSide; const dikeMesh = new THREE.Mesh(dg, dm); dikeMesh.receiveShadow = true; dikeMesh.castShadow = false; dikeMesh.name = 'kit-dikes'; K.add(dikeMesh);
  // the rice itself: one field of blades per stage
  const find = (x, z) => { const u = (x - cx) * c - (z - cz) * s, v = (x - cx) * s + (z - cz) * c, i0 = Math.floor(u / cw), j0 = Math.floor(v / cd); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const pl = grid.get((i0 + a) * 1000 + j0 + b); if (pl && inQuad(pl.q, x, z)) return pl; } return null; };
  if (rice) for (const [name, S] of Object.entries(STAGES)) { if (!S.d || !plots.some((q) => q.stage === name)) continue; const ys = plots.reduce((a, q) => a + q.y, 0) / plots.length; void ys; grass(K, { kind: 'rice', shape, density: S.d, height: S.h, colors: S.c, rows: 0.36, wear: 0, far: 58, near: 16, min: 0.5, seed: seed + S.d, where: (x, z) => { const q = find(x, z); return q && q.stage === name && edgeDist(q.q, x, z) > dikeWidth * 0.8 ? 1 : 0; }, level: (x, z) => find(x, z)?.y - 0.05 }); }
  return { plots, dikes, find };
}
const inQuad = (q, x, z) => { let s = 0; for (let i = 0; i < 4; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % 4], k = (bx - ax) * (z - az) - (bz - az) * (x - ax); if (k === 0) continue; if (!s) s = Math.sign(k); else if (Math.sign(k) !== s) return false; } return true; };
const edgeDist = (q, x, z) => { let d = 1e9; for (let i = 0; i < 4; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % 4], l = Math.hypot(bx - ax, bz - az); d = Math.min(d, Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) / l); } return d; };
