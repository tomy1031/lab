// js/objects/weapon-mesh.js — the arsenal, as faceted indigo steel. Local frame: the hand at the origin, −Z forward.
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { lit } from '../gfx/materials.js';
import { loft, plate } from '../gfx/shape.js';
const M = {}, mat = (k) => (M[k] ||= ({
  steel: () => lit(0x44577f, { roughness: 0.26, metalness: 0.4, env: 1.25, facet: true }), dark: () => lit(0x1a2238, { roughness: 0.5, env: 0.8, facet: true }),
  steelPale: () => lit(0x9fb2cf, { roughness: 0.2, metalness: 0.5, env: 1.4, facet: true }), edge: () => lit(0xdbe7f4, { roughness: 0.12, metalness: 0.5, env: 1.5, facet: true }), wood: () => lit(0x9b6d42, { roughness: 0.55, facet: true }), woodDark: () => lit(0x6b4a30, { roughness: 0.6, facet: true }), stone: () => lit(0x77839a, { roughness: 0.75, env: 0.9, facet: true }), glaze: () => lit(0x86b3a4, { roughness: 0.12, env: 1.5, facet: true }), clay: () => lit(0x9a7f68, { roughness: 0.95, facet: true }), tea: () => lit(0x5d7a35, { roughness: 0.08, env: 1.6, side: THREE.DoubleSide }), cord: () => lit(0x3b4a78, { roughness: 0.9, facet: true }),
  paper: () => new THREE.MeshBasicMaterial({ color: 0xffd58a, toneMapped: false, fog: false }), brass: () => lit(0xd8a848, { roughness: 0.25, metalness: 0.6, env: 1.4, facet: true }),
  water: () => lit(0x5fa4f2, { roughness: 0.03, env: 1.8, facet: true, transparent: true, opacity: 0.74 }), foam: () => new THREE.MeshBasicMaterial({ color: 0xf4faff, toneMapped: false }), spark: () => new THREE.MeshBasicMaterial({ color: 0xffb648, toneMapped: false, fog: false }),
  jade: () => lit(COLORS.glass, { roughness: 0.1, env: 1.6, facet: true, transparent: true, opacity: 0.86 }),
  shu: () => new THREE.MeshBasicMaterial({ color: COLORS.shu, toneMapped: false }), gold: () => new THREE.MeshBasicMaterial({ color: COLORS.gold, toneMapped: false }), ice: () => lit(0x8fc8f2, { roughness: 0.08, env: 1.5, facet: true, transparent: true, opacity: 0.8 }),
})[k]());
const add = (g, m, geo) => { const o = new THREE.Mesh(geo, mat(m)); g.add(o); return o; };
const B = (g, m, w, h, d, x, y, z, rx = 0) => { const o = add(g, m, new THREE.BoxGeometry(w, h, d)); o.position.set(x, y, z); o.rotation.x = rx; return o; };
const tube = (g, m, r, z0, z1, x, y, n = 8, r1 = r) => { const o = add(g, m, new THREE.CylinderGeometry(r1, r, z0 - z1, n).rotateX(-Math.PI / 2)); o.position.set(x, y, (z0 + z1) / 2); return o; };
// what is left in it: slits of light let into the top, the last one nearest to you
const slit = new THREE.BoxGeometry(0.0135, 0.004, 0.0062), pipGeo = new THREE.OctahedronGeometry(0.0062, 0), pips = (g, n, at, geo = slit) => { const im = g.userData.pips = new THREE.InstancedMesh(geo, mat('gold'), n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, m.makeTranslation(...at(i))); im.frustumCulled = false; g.add(im); };
const splinter = new THREE.OctahedronGeometry(1, 0).scale(0.032, 0.014, 0.15);   // one for all of them: a new one falls with almost every figure
// a ball of twenty plates that do not touch: what is inside shows in the gaps
const shell = (r, k, thick) => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, out = [], v = () => new THREE.Vector3(); for (let f = 0; f < p.count; f += 3) { const c = [0, 1, 2].map((i) => v().fromBufferAttribute(p, f + i)), m = v().add(c[0]).add(c[1]).add(c[2]).divideScalar(3), top = c.map((q) => q.clone().sub(m).multiplyScalar(k * 0.86).add(m).multiplyScalar(r)), low = c.map((q) => q.clone().sub(m).multiplyScalar(k).add(m).multiplyScalar(r - thick)); out.push(...top); for (let i = 0; i < 3; i++) { const n = (i + 1) % 3; out.push(low[i], low[n], top[n], low[i], top[n], top[i]); } } const b = new THREE.BufferGeometry().setFromPoints(out); b.computeVertexNormals(); return b; };
// a bent bar in the plane you hold it in: [forward, up] points, each with its width and height
const bar = (pts, w, h, c) => loft(pts.map(([f, u, k = 1], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = Math.atan2(b[1] - a[1], b[0] - a[0]); return { at: [0, u, -f], w: w * k, h: h * k, c: c && c * k, a: t }; }));
const guard = (g, f0, f1, y0, y1) => add(g, 'dark', plate([[f0, y1], [f0 + 0.002, y0 + 0.012], [f0 + 0.014, y0], [f1 - 0.012, y0], [f1, y0 + 0.012], [f1, y1]], 0.011, 0.0022, 0, [[[f0 + 0.0065, y1 - 0.004], [f1 - 0.0055, y1 - 0.004], [f1 - 0.0055, y0 + 0.0145], [f1 - 0.0145, y0 + 0.0055], [f0 + 0.0165, y0 + 0.0055], [f0 + 0.0075, y0 + 0.0145]]]));
const trigger = (g, f) => add(g, 'edge', bar([[f - 0.002, 0.034], [f + 0.0005, 0.022], [f + 0.005, 0.012]], 0.0062, 0.0055, 0.0015));
// a grip leaning back under the hand: top, foot
const grip = (g, m, [f0, u0], [f1, u1], w, d) => add(g, m, loft([[0, 0.92, 1.05], [0.18, 1, 0.94], [0.55, 1.1, 1.02], [0.86, 1.04, 1], [1, 0.98, 1.1]].map(([t, kw, kd]) => ({ at: [0, u0 + (u1 - u0) * t, -(f0 + (f1 - f0) * t)], w: w * kw, h: d * kd, c: d * 0.24, a: Math.PI / 2 }))));

// turned on a wheel: [radius, height] from the bottom up
const turn = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n).toNonIndexed();

export const WEAPONS = {
  // a stone from the river bed: worn round, broken once
  pebble: (g) => { const b = new THREE.IcosahedronGeometry(1, 2), p = b.attributes.position, v = new THREE.Vector3(), cuts = [[0.55, 0.74, 0.38, 0.74], [-0.7, 0.3, 0.65, 0.8], [0.1, -0.95, 0.3, 0.72], [-0.4, 0.55, -0.73, 0.82], [0.85, -0.2, -0.48, 0.85]].map(([x, y, z, d]) => [new THREE.Vector3(x, y, z).normalize(), d]);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const o = v.dot(n) - d; if (o > 0) v.addScaledVector(n, -o); } p.setXYZ(i, v.x * 0.039, v.y * 0.027, v.z * 0.034); } b.computeVertexNormals(); add(g, 'stone', b); },
  // 面取りの湯呑み: ten flats cut by hand, iron at the lip, bare clay at the foot, and tea in it
  teacup: (g) => { const N = 10; add(g, 'glaze', turn([[0.0245, -0.037], [0.0305, -0.03], [0.0318, -0.012], [0.0325, 0.018], [0.0332, 0.037]], N)); add(g, 'clay', turn([[0.0005, -0.045], [0.0205, -0.045], [0.0215, -0.037], [0.0245, -0.037]], N)); add(g, 'dark', turn([[0.0332, 0.037], [0.0338, 0.0435], [0.0322, 0.046], [0.0296, 0.044], [0.0292, 0.037]], N)); add(g, 'edge', turn([[0.0292, 0.037], [0.0284, 0.02]], N)); add(g, 'tea', turn([[0.0286, 0.021], [0.0004, 0.021]], N)); },
  // 木刀: one piece of white oak, a ridge down its side; only the guard is something else
  bokken: (g) => { const up = (t) => 0.036 * t * t - 0.004 * t, S = [], N = 10; for (let i = 0; i <= N; i++) { const t = i / N; S.push({ at: [0, up(t), -0.06 - 0.72 * t], w: 0.0225 * (1 - 0.2 * t), h: 0.032 * (1 - 0.16 * t), c: 0.0088 * (1 - 0.18 * t) }); }
    S.push({ at: [0, up(1) + 0.0055, -0.803], w: 0.0135, h: 0.019, c: 0.0055 }, { at: [0, up(1) + 0.011, -0.818], w: 0.006, h: 0.006, c: 0.002 }); add(g, 'wood', loft(S));
    add(g, 'woodDark', loft([[-0.052, 0.94], [0.02, 0.96], [0.12, 1.0], [0.176, 1.06], [0.187, 0.92]].map(([z, k]) => ({ at: [0, 0, z], w: 0.0255 * k, h: 0.0345 * k, c: 0.0095 * k })))); for (const z of [0.004, 0.012, 0.128, 0.136]) add(g, 'dark', loft([{ at: [0, 0, z], w: 0.0262, h: 0.0352, c: 0.0098 }, { at: [0, 0, z + 0.0028], w: 0.0262, h: 0.0352, c: 0.0098 }]));
    { const o = []; for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI * 2; o.push([Math.cos(a) * 0.036, Math.sin(a) * 0.039]); } const t = add(g, 'dark', plate(o, 0.0085, 0.0025)); t.rotation.y = Math.PI / 2; t.position.z = -0.056; } },
  // shots between your fingers, one to six
  slug: (g) => { add(g, 'gold', new THREE.OctahedronGeometry(0.004, 0)); pips(g, 6, (i) => { const k = [0, 1, -1, 2, -2, 3][i]; return [k * 0.021, 0.012 - Math.abs(k) * 0.005, -0.075 + Math.abs(k) * 0.01]; }, new THREE.OctahedronGeometry(1, 0).scale(0.0085, 0.0085, 0.04)); },
  // rain, run together; a spark that still burns
  drop: (g) => { add(g, 'water', new THREE.IcosahedronGeometry(0.055, 1)); add(g, 'foam', new THREE.OctahedronGeometry(0.014, 0)).position.set(-0.018, 0.022, 0.016); },
  ember: (g) => { add(g, 'paper', new THREE.OctahedronGeometry(0.03, 0)); for (const r of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, 0, Math.PI / 2], [0.8, 0.6, 0.8], [-0.8, 0.6, -0.8]]) add(g, 'spark', new THREE.OctahedronGeometry(1, 0).scale(0.005, 0.062, 0.005)).rotation.set(...r); },
  // a piece of the one you just shattered
  shard: (g) => { add(g, 'jade', splinter).position.z = -0.03; },
  pistol: (g) => {
    add(g, 'steel', plate([[-0.034, 0.047], [-0.034, 0.075], [-0.028, 0.082], [0.158, 0.082], [0.172, 0.068], [0.172, 0.047]], 0.03, 0.0045));                                    // the slide
    add(g, 'dark', plate([[-0.03, 0.048], [0.16, 0.048], [0.16, 0.037], [0.148, 0.03], [0.07, 0.028], [0.03, 0.02], [-0.03, 0.026]], 0.0265, 0.003));                              // the frame under it
    B(g, 'dark', 0.016, 0.0015, 0.135, 0, 0.0822, -0.058); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) B(g, 'dark', 0.001, 0.022, 0.0032, s * 0.0152, 0.064, 0.022 - i * 0.0066, 0.25);
    B(g, 'edge', 0.0012, 0.0085, 0.036, 0.0151, 0.071, -0.052); tube(g, 'edge', 0.0085, -0.168, -0.181, 0, 0.0625); tube(g, 'dark', 0.005, -0.17, -0.1815, 0, 0.0625, 6);
    B(g, 'dark', 0.004, 0.006, 0.01, 0, 0.0855, -0.158); for (const x of [-0.0065, 0.0065]) B(g, 'dark', 0.005, 0.0065, 0.008, x, 0.0855, 0.024);
    grip(g, 'dark', [0.004, 0.034], [-0.026, -0.072], 0.027, 0.044); for (const x of [-0.0148, 0.0148]) { const o = add(g, 'cord', loft([{ at: [x, 0.016, -0.0005], w: 0.003, h: 0.024, a: Math.PI / 2 }, { at: [x, -0.05, 0.0185], w: 0.003, h: 0.026, a: Math.PI / 2 }])); o.name = 'cheek'; } B(g, 'steel', 0.03, 0.008, 0.052, 0, -0.0745, 0.027, 0.27);
    guard(g, 0.018, 0.07, -0.002, 0.034); trigger(g, 0.036); pips(g, 4, (i) => [0, 0.084, 0.002 - i * 0.026]);
  },
  smg: (g) => {
    add(g, 'steel', plate([[-0.075, 0.04], [-0.075, 0.07], [-0.062, 0.088], [0.1, 0.088], [0.118, 0.078], [0.2, 0.078], [0.206, 0.072], [0.206, 0.05], [0.12, 0.044], [0.105, 0.03], [0.02, 0.026], [-0.03, 0.03]], 0.04, 0.005));
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) B(g, 'dark', 0.0012, 0.0085, 0.014, s * 0.0202, 0.064, -0.13 - i * 0.0195, 0); B(g, 'edge', 0.0012, 0.009, 0.045, s * 0.0202, 0.071, -0.035); }   // the shroud breathes; the bolt
    tube(g, 'dark', 0.0095, -0.2, -0.262, 0, 0.0625); tube(g, 'edge', 0.0125, -0.244, -0.27, 0, 0.0625); tube(g, 'dark', 0.0065, -0.25, -0.2706, 0, 0.0625, 6);
    B(g, 'dark', 0.018, 0.002, 0.16, 0, 0.0882, -0.012); B(g, 'dark', 0.004, 0.012, 0.008, 0, 0.0835, -0.19);
    grip(g, 'dark', [0.004, 0.034], [-0.028, -0.07], 0.029, 0.044); guard(g, 0.018, 0.072, -0.004, 0.032); trigger(g, 0.037);
    add(g, 'dark', bar([[0.105, 0.036], [0.108, -0.02], [0.118, -0.075], [0.134, -0.122]], 0.021, 0.038, 0.005)); add(g, 'edge', bar([[0.1335, -0.1205], [0.1365, -0.129]], 0.0235, 0.041, 0.005));    // the magazine, curved
    for (const x of [-0.013, 0.013]) B(g, 'dark', 0.004, 0.006, 0.115, x, 0.066, 0.128); add(g, 'dark', plate([[-0.176, 0.078], [-0.186, 0.078], [-0.196, 0.02], [-0.186, 0.012], [-0.178, 0.02]], 0.034, 0.003));   // a wire stock
    pips(g, 8, (i) => [0, 0.0898, 0.052 - i * 0.0185]);
  },
  // two barrels, short, and old wood
  shotgun: (g) => {
    for (const x of [-0.0145, 0.0145]) { tube(g, 'steel', 0.0142, -0.03, -0.5, x, 0.064, 8, 0.0128); tube(g, 'edge', 0.0142, -0.484, -0.5, x, 0.064); tube(g, 'dark', 0.0095, -0.49, -0.5008, x, 0.064); } B(g, 'steel', 0.007, 0.006, 0.45, 0, 0.0755, -0.265); B(g, 'edge', 0.004, 0.006, 0.006, 0, 0.081, -0.485);
    add(g, 'dark', plate([[-0.05, 0.05], [-0.036, 0.077], [0.052, 0.08], [0.06, 0.07], [0.06, 0.044], [0.04, 0.03], [-0.03, 0.026]], 0.044, 0.006)); for (const s of [-1, 1]) { B(g, 'edge', 0.0012, 0.018, 0.05, s * 0.0222, 0.054, -0.012); add(g, 'edge', plate([[-0.03, 0.072], [-0.046, 0.096], [-0.038, 0.098], [-0.02, 0.078]], 0.007, 0.0015, s * 0.012)); }   // two hammers, drawn
    add(g, 'wood', loft([[-0.075, 0.036, 0.026, 0.044], [-0.1, 0.047, 0.036, 0.041], [-0.2, 0.05, 0.036, 0.041], [-0.262, 0.044, 0.028, 0.045], [-0.275, 0.034, 0.018, 0.049]].map(([z, w, h, y]) => ({ at: [0, y, z], w, h, c: 0.01 }))));
    add(g, 'wood', bar([[-0.036, 0.052, 0.94], [-0.05, 0.03, 0.96], [-0.054, 0.0, 1], [-0.064, -0.034, 1.06], [-0.088, -0.066, 1.12], [-0.108, -0.082, 0.96]].map(([f, u, k]) => [f + 0.045, u, k]), 0.034, 0.046, 0.011)); guard(g, 0.012, 0.062, -0.004, 0.032); trigger(g, 0.028); trigger(g, 0.042);
    pips(g, 2, (i) => [i ? 0.0125 : -0.0125, 0.0815, -0.034]);
  },
  // a blade with a back, a ridge and an edge, bent the way it was quenched
  katana: (g) => {
    const L = 0.74, N = 12, up = (t) => 0.034 * t * t - 0.004 * t, S = [], at = (t) => { const p = Math.min(1, (1 - t) / 0.075), wd = 0.0135 * (1 - 0.28 * t), y = up(t); return { z: -0.085 - L * t, back: y + wd, ridge: y + wd * (0.32 + 0.68 * (1 - p)), edge: y - wd + 2 * wd * (1 - p) * (1 - p), th: 0.0036 * (1 - 0.3 * t) * Math.max(0.12, p) }; };
    for (let i = 0; i <= N; i++) S.push(at(i < N - 1 ? i / (N - 1) * 0.925 : i === N - 1 ? 0.968 : 1)); const upper = [], lower = [], q = (o, a, b, c, d, f) => (f ? o.push(a, b, c, a, c, d) : o.push(a, c, b, a, d, c));
    for (let i = 0; i < N; i++) { const a = S[i], b = S[i + 1]; for (const s of [-1, 1]) { const P = (e, k) => new THREE.Vector3(k === 'edge' ? 0 : s * e.th * (k === 'back' ? 0.62 : 1), e[k], e.z); q(upper, P(a, 'back'), P(b, 'back'), P(b, 'ridge'), P(a, 'ridge'), s > 0); q(lower, P(a, 'ridge'), P(b, 'ridge'), P(b, 'edge'), P(a, 'edge'), s > 0); } q(upper, new THREE.Vector3(-a.th * 0.62, a.back, a.z), new THREE.Vector3(-b.th * 0.62, b.back, b.z), new THREE.Vector3(b.th * 0.62, b.back, b.z), new THREE.Vector3(a.th * 0.62, a.back, a.z), true); }
    for (const [o, m] of [[upper, 'mune'], [lower, 'edge']]) { const b = new THREE.BufferGeometry().setFromPoints(o); b.computeVertexNormals(); add(g, m === 'mune' ? 'steelPale' : m, b); }
    add(g, 'edge', loft([{ at: [0, 0, -0.078], w: 0.0095, h: 0.031, c: 0.002 }, { at: [0, 0, -0.104], w: 0.0085, h: 0.029, c: 0.002 }]));                                                                     // the collar
    { const o = [], h = []; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; o.push([Math.cos(a) * 0.036, Math.sin(a) * 0.04]); } for (const s of [-1, 1]) h.push([[s * 0.017, -0.012], [s * 0.026, -0.008], [s * 0.026, 0.008], [s * 0.017, 0.012]]); const t = add(g, 'dark', plate(o, 0.0075, 0.0018, 0, h)); t.rotation.y = Math.PI / 2; t.position.z = -0.075; }   // the guard, pierced twice
    add(g, 'cord', loft([[-0.07, 0.9], [-0.055, 1], [0.03, 0.9], [0.13, 0.98], [0.168, 1.04]].map(([z, k]) => ({ at: [0, 0, z], w: 0.0245 * k, h: 0.033 * k, c: 0.0085 }))));
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const o = add(g, 'edge', new THREE.OctahedronGeometry(1, 0).scale(0.0016, 0.0068, 0.0105)); o.position.set(s * 0.0118, 0, -0.045 + i * 0.0265); } add(g, 'dark', loft([{ at: [0, 0, 0.166], w: 0.027, h: 0.036, c: 0.009 }, { at: [0, 0, 0.182], w: 0.024, h: 0.032, c: 0.009 }]));   // the wrapping, and the cap
  },
  // four points, ground bright toward the edge
  star: (g) => { const s = (r, q, hole) => { const o = [], h = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, k = i % 4; o.push([Math.cos(a) * [r, q * 1.12, q * 0.86, q * 1.12][k], Math.sin(a) * [r, q * 1.12, q * 0.86, q * 1.12][k]]); } for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; h.push([Math.cos(a) * hole, Math.sin(a) * hole]); } return [o, [h]]; };
    const [a, h] = s(0.074, 0.026, 0.0105), [b, i] = s(0.05, 0.0205, 0.012); add(g, 'edge', plate(a, 0.0052, 0.0022, 0, h)).rotation.z = Math.PI / 2; add(g, 'steel', plate(b, 0.0078, 0.0016, 0, i)).rotation.z = Math.PI / 2; },
  // an iron fan: folded paper between two iron ribs
  fan: (g) => { const N = 18, A = 1.02, P = (r, i) => { const a = -A + 2 * A * i / N; return new THREE.Vector3(-Math.sin(a) * r, i % 2 ? 0.0065 : -0.0015, -Math.cos(a) * r); }, leaf = (m, r0, r1) => { const o = []; for (let i = 0; i < N; i++) { const [a, b, c, d] = [P(r0, i), P(r1, i), P(r1, i + 1), P(r0, i + 1)]; o.push(a, c, b, a, d, c, a, b, c, a, c, d); } const b = new THREE.BufferGeometry().setFromPoints(o); b.computeVertexNormals(); add(g, m, b); };
    leaf('edge', 0.085, 0.192); leaf('steel', 0.192, 0.206); leaf('edge', 0.206, 0.216); leaf('steel', 0.216, 0.238); for (let i = 2; i < N; i += 2) { const o = B(g, 'dark', 0.0045, 0.0022, 0.11, 0, 0, 0); const a = -A + 2 * A * i / N; o.position.set(-Math.sin(a) * 0.045, -0.002, -Math.cos(a) * 0.045); o.rotation.y = a; }
    for (const s of [-1, 1]) { const o = add(g, 'dark', loft([{ at: [0, 0.002, 0.024], w: 0.012, h: 0.009, c: 0.0025 }, { at: [0, 0.002, -0.1], w: 0.013, h: 0.009, c: 0.0025 }, { at: [0, 0.002, -0.244], w: 0.019, h: 0.008, c: 0.0025 }])); o.rotation.y = s * A; } const c = add(g, 'shu', new THREE.CylinderGeometry(0.0062, 0.0062, 0.017, 6)); c.position.y = 0.002; },
  // iron plates that no longer quite hold what is inside
  bomb: (g) => { add(g, 'shu', new THREE.IcosahedronGeometry(0.044, 1)); add(g, 'dark', shell(0.0575, 0.87, 0.012)); add(g, 'steel', loft([{ at: [0, 0.047, 0], w: 0.024, h: 0.024, c: 0.007, a: Math.PI / 2 }, { at: [0, 0.066, 0], w: 0.019, h: 0.019, c: 0.0055, a: Math.PI / 2 }])); const r = add(g, 'edge', new THREE.TorusGeometry(0.011, 0.002, 4, 10)); r.position.set(0, 0.077, 0); },
  hush: (g) => { add(g, 'edge', new THREE.OctahedronGeometry(0.026, 0)); add(g, 'ice', shell(0.0575, 0.9, 0.009)); },
  // it runs when you run; hold it tight and it runs the other way
  watch: (g) => { const f = new THREE.Group(), C = (m, r, h, z, n = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2), mat(m)); o.position.set(0, 0.062, z); g.add(o); return o; }; C('steel', 0.052, 0.016, -0.03); C('edge', 0.044, 0.004, -0.021); C('dark', 0.005, 0.006, -0.0165, 6);
    B(g, 'steel', 0.012, 0.018, 0.012, 0, 0.122, -0.03); const r = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 4, 10), mat('steel')); r.position.set(0, 0.142, -0.03); g.add(r); f.position.set(0, 0.062, -0.0175); const a = B(f, 'dark', 0.0045, 0.036, 0.002, 0, 0.016, 0), b = new THREE.Group(); B(b, 'dark', 0.006, 0.024, 0.002, 0, 0.01, 0.001); f.add(b); g.add(f);
    pips(g, 8, (i) => [Math.sin(i / 8 * 6.2832) * 0.036, 0.062 + Math.cos(i / 8 * 6.2832) * 0.036, -0.0185], pipGeo); g.userData.turn = (s) => { f.rotation.z -= s * 5; b.rotation.z += s * 4.6; }; },
  // lacquered bamboo, bound where it would split; you hold it below the middle
  bow: (g) => { const c = new THREE.CatmullRomCurve3([[0, 0.5, 0.17], [0, 0.46, 0.105], [0, 0.36, 0.035], [0, 0.18, -0.03], [0, 0, 0], [0, -0.16, -0.028], [0, -0.3, 0.03], [0, -0.38, 0.1], [0, -0.42, 0.17]].map((p) => new THREE.Vector3(...p))), N = 30, limb = (t0, t1, k, m, n) => add(g, m, bar(Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / n, p = c.getPoint(t); return [-p.z, p.y, k * (1 - 0.5 * Math.abs(t - 0.52) ** 1.4 * 2.2)]; }), 0.022, 0.0145, 0.004));
    limb(0, 1, 1, 'dark', N); for (const t of [0.075, 0.16, 0.25, 0.335, 0.41, 0.62, 0.69, 0.77, 0.86, 0.93]) limb(t, t + 0.014, 1.14, 'edge', 1); limb(0.455, 0.56, 1.32, 'cord', 4);
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([0, 1, 2].map(() => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0x1c2a4c })); l.frustumCulled = false; const a = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.62, 5).rotateX(Math.PI / 2).translate(0, 0, -0.31), mat('wood')), tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.64), mat('gold')); a.add(sh, tip); g.add(l, a);
    g.userData.draw = (z, show = true) => { const p = l.geometry.attributes.position; p.setXYZ(0, 0, 0.5, 0.17); p.setXYZ(1, 0, 0.02, 0.17 + z); p.setXYZ(2, 0, -0.42, 0.17); p.needsUpdate = true; a.position.set(0, 0.02, 0.17 + z); a.visible = show; }; g.userData.draw(0); pips(g, 6, (i) => [0, 0.075 + i * 0.013, -0.005 - i * 0.0022], pipGeo); },
  // a paper lantern on a short stick: hold it up
  lamp: (g) => { const p = [[0.001, -0.085], [0.036, -0.083], [0.058, -0.05], [0.063, 0], [0.058, 0.05], [0.036, 0.083], [0.001, 0.085]].map((q) => new THREE.Vector2(...q)), o = add(g, 'paper', new THREE.LatheGeometry(p, 9)); o.position.set(0, -0.085, -0.19); for (const y of [0.004, -0.174]) { const c = add(g, 'dark', new THREE.CylinderGeometry(0.031, 0.031, 0.012, 9)); c.position.set(0, y, -0.19); } add(g, 'wood', bar([[-0.05, 0.0, 1], [0.05, 0.004, 1], [0.19, 0.034, 0.8]], 0.016, 0.016, 0.004)); B(g, 'dark', 0.003, 0.034, 0.003, 0, 0.02, -0.19); },
  // a small bell on a handle: shake it and you see as far as you hear
  rin: (g) => { const p = [[0.043, -0.03], [0.04, -0.012], [0.032, 0.012], [0.019, 0.03], [0.001, 0.034]].map((q) => new THREE.Vector2(...q)), o = add(g, 'brass', new THREE.LatheGeometry(p, 12)); o.rotation.x = -Math.PI / 2; o.position.z = -0.095; const i = add(g, 'brass', new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(q.x * 0.93, q.y - 0.001)).reverse(), 12)); i.rotation.x = -Math.PI / 2; i.position.z = -0.095; const c = add(g, 'dark', new THREE.IcosahedronGeometry(0.009, 0)); c.position.z = -0.118; add(g, 'wood', loft([[0.05, 0.9], [0.0, 1.1], [-0.06, 0.8]].map(([z, k]) => ({ at: [0, 0, z], w: 0.02 * k, h: 0.02 * k, c: 0.006 })))); },
};
// ammo: how many; aim: held along the pointing direction (a gun) instead of along the fist (a blade)
export const SPEC = {
  shard: { mass: 0.15, r: 0.055, g: 0.5, min: 8, pierce: 2 },
  // what you catch (game/catch.js). own: it does not count as a weapon you picked up; pop: bursts where it lands
  slug: { mass: 0.1, r: 0.05, ammo: 6, aim: true, own: true }, drop: { mass: 0.15, r: 0.055, g: 1.5, min: 8.5, own: true, pop: true }, ember: { mass: 0.1, r: 0.05, g: 0.9, min: 8.5, own: true, pop: true, light: true },
  pistol: { mass: 0.5, r: 0.06, ammo: 4, aim: true, gun: { speed: 24, gap: 0.16, n: 1, spread: 0 } }, smg: { mass: 0.7, r: 0.07, ammo: 16, aim: true, gun: { speed: 22, gap: 0.085, n: 1, spread: 0.035, auto: true } },
  shotgun: { mass: 0.9, r: 0.08, ammo: 2, aim: true, gun: { speed: 20, gap: 0.4, n: 8, spread: 0.11 } }, katana: { mass: 0.5, r: 0.03, blade: 0.8 },
  star: { mass: 0.08, r: 0.07, g: 0.5, min: 9, pierce: 3 }, fan: { mass: 0.2, r: 0.1, g: 0, min: 6, pierce: 9, back: true }, bomb: { mass: 0.3, r: 0.055 }, hush: { mass: 0.3, r: 0.055 }, bow: { mass: 0.4, r: 0.05, ammo: 6, aim: true, bow: true },
  lamp: { mass: 0.2, r: 0.06, aim: true, light: true, left: true }, rin: { mass: 0.2, r: 0.05, aim: true, ring: true, left: true },   // left (PC): goes into the other hand, whatever you hold
  watch: { mass: 0.2, r: 0.055, ammo: 8, aim: true, spring: 3, left: true },   // spring: game seconds it can take back
};
