// courses/angkor/landmarks.js — the monuments, at their true places round the lap. Models: tools/blender/courses/angkor.
import * as THREE from 'three';
import { makeRng } from '../../engine/util.js';
import { joinGeometry } from '../../track/kit/index.js';
import * as P from './plan.js';
import { stone, STONE } from './stone.js';
import { geometry, edging, block } from './models.js';
import { mirror } from './mirror.js';
import { edges, tubes } from './neon/edges.js';

const D = 'courses/angkor/', PI = Math.PI, W = -PI / 2, E = PI / 2;   // W, E: a front that looks west, east
export const FILES = [STONE, ...['temple', 'temple_far', 'gopura', 'gate', 'wall', 'bayon', 'prasat', 'ruins', 'baphuon', 'figures', 'terrace', 'taprohm'].map((n) => D + n + '.glb')];

export function landmarks(K, { track }) {
  const N = track.N, rng = makeRng(12), R = (a, b) => a + (b - a) * rng.next();
  const M = {
    wat: stone(K, { base: '#968c7e', black: 0.55, ochre: 0.3, moss: 0.25, lichen: 0.45 }), gate: stone(K, { base: '#969082', black: 0.8, ochre: 0.55, moss: 0.3, lichen: 0.8 }), victory: stone(K, { base: '#857c6d', black: 0.8, ochre: 0.25, moss: 0.9, lichen: 0.6 }),
    bayon: stone(K, { base: '#98938a', black: 0.75, ochre: 0.3, moss: 0.4, lichen: 0.9 }), giants: stone(K, { base: '#93887a', black: 0.65, ochre: 0.35, moss: 0.25, lichen: 0.75 }), laterite: stone(K, { base: '#97907f', laterite: '#766152', black: 0.85, ochre: 0.08, moss: 0.7, lichen: 0.6 }),
    prohm: stone(K, { base: '#6f6b60', laterite: '#7c5443', black: 0.75, ochre: 0.05, moss: 1.0, lichen: 0.6 }), brick: stone(K, { base: '#97907f', laterite: '#a5654a', black: 0.45, ochre: 0.2, moss: 0.35, lichen: 0.3 }), bark: stone(K, { base: '#bdb1a2', black: 0.35, ochre: 0.1, moss: 0.25, lichen: 0.25, size: 5 }), steps: stone(K, { base: '#ab9a85', laterite: '#8d6a55', black: 0.5, ochre: 0.3, moss: 0.55, lichen: 0.4 }),
  };
  // by night (K.neon) lines of light follow the edges of the buildings, the near model and the far one each with its own
  const NEON = K.neon && {
    wat: [{ low: '#19d2ff', high: '#ff2fb4', top: 42, w: 0.17, k: 2.0 }, { angle: 33, min: 0.7, most: 4600 }], gate: [{ low: '#ff8a2a', high: '#ff2fa0', top: 34, w: 0.085, k: 1.5 }, { angle: 44, min: 0.7, most: 3600 }],
    bayon: [{ low: '#7b3dff', high: '#27f0ff', top: 30, w: 0.075, k: 1.35 }, { angle: 48, min: 1.0, most: 1200 }], ruin: [{ low: '#12e0a8', high: '#27b8ff', top: 18, w: 0.08, k: 1.2 }, { angle: 42, min: 0.8, most: 2200 }], wall: [{ low: '#ff2fa0', high: '#ff8a2a', top: 10, w: 0.07, k: 1.1 }, { angle: 40, min: 2.2, most: 60 }],
  };
  const DRAWN = { temple: 'wat', gopura: 'wat', gate: 'gate', bayon: 'bayon', prasat: 'bayon', baphuon: 'bayon', ruins: 'ruin', taprohm: 'ruin', wall: 'wall', terrace: 'bayon' }, NOT = new Set(['tree', 'landing']);
  // the great faces keep their calm: no lines across them (sizes as in `faces` below)
  const clean = (foot) => { const f = (x, y, z) => { const s = 1.634, u = Math.abs(x) > Math.abs(z) ? Math.abs(x) : Math.abs(z), v = Math.min(Math.abs(x), Math.abs(z)); return u > 1.5 && v < 0.86 * s && Math.abs(y - foot - 1.72 * s) < 1.35 * s; }; Object.defineProperty(f, 'name', { value: `clean${foot}` }); return f; };
  const low = (x, y, z, l) => l < 1.9 && y < 15; // the temple: long lines below, every ring of its towers above
  const calm = { a: clean(1.6), b: clean(2.2) }, onGate = (x, y, z) => (Math.abs(x) < 1.7 && Math.abs(z) > 3 && y > 20.4 && y < 26) || (Math.abs(x) > 9.2 && Math.abs(z) < 1.6 && y > 20.4 && y < 25.6);
  const lines = (geo, kind, node = '') => ({ geo: edges(geo, { ...NEON[kind][1], skip: kind === 'wat' ? low : kind === 'gate' ? onGate : calm[node.replace('far_', '')] || null }), mat: tubes(K, NEON[kind][0]) });
  const put = (file, node, at, opts = {}) => {
    const p = stand(file, node, at, opts), { to = 1e9, far = null, farFile = file, gone = Infinity, keep = 38 } = opts; if (!NEON || !DRAWN[file] || NOT.has(node)) return p;
    const g = [[file, node], ...(far ? [[farFile, far]] : [])].map(([f, n]) => lines(geometry(`${D}${f}.glb`, n), DRAWN[file], file === 'prasat' ? n : ''));
    K.place(g.map((v) => v.geo), [].concat(at), { to: far ? [to, Math.min(gone, 420)] : [Math.min(gone, 420)], mat: g[0].mat, name: `${node}-light`, tint: false, cast: false, receive: false, keep }); return p;
  };
  const stand = (file, node, at, { to = 1e9, far = null, farFile = file, mat = M.wat, tint = false, gone = Infinity, ...o } = {}) =>
    K.place([geometry(`${D}${file}.glb`, node), ...(far ? [geometry(`${D}${farFile}.glb`, far)] : [])], [].concat(at), { to: far ? [to, gone] : [gone], mat, name: node || file, tint, ...o });
  const still = (list, mat, name, o) => { const m = new THREE.Mesh(joinGeometry(list), mat); m.castShadow = m.receiveShadow = true; m.name = name; Object.assign(m, o); m.matrixAutoUpdate = false; m.updateMatrix(); return K.add(m); };
  const road = (f, d) => { const v = track.pointAt(f * N, d, new THREE.Vector3()), k = ((Math.round(f * N) % N) + N) % N; return { x: v.x, y: v.y, z: v.z, k, T: track.T[k], R: track.R[k] }; };

  const TS = [P.TEMPLE.s, P.TEMPLE.s * 1.2, P.TEMPLE.s];                                        // a little taller: a wide lens makes everything far away look low
  // ---- Angkor Wat, its western entrance, the causeway (nobody drives on it), the stone steps of the moat
  put('temple', 'half', { x: P.TEMPLE.x + 4.4, y: 0, z: 0, ry: W, s: TS }, { far: 'half', farFile: 'temple_far', to: 150, keep: 90 });
  put('gopura', 'half', { x: P.GOPURA.x, y: 0, z: 0, ry: W, s: [1.07, 1.12, 1.05] }, { far: 'far_half', to: 125, keep: 90 });
  const { out, inn, ring, inner } = P.banks(track), lv = P.WATER;
  const stair = (n, w, rise, y0) => { const p = [[1.3, y0 - 0.5, 0.7], [1.3, y0], [0, y0]]; for (let i = 1; i <= n; i++) p.push([-(i - 1) * w, y0 - i * rise, 0.62], [-i * w, y0 - i * rise, 1]); return p; };
  const inward = (prof) => prof.map(([o, y, s]) => [-o, y, s]).reverse();                        // the same steps for a bank that looks outwards
  still([edging(stair(7, 0.46, 0.33, 0.1), ring, { closed: true, tone: 0.56 }), edging(inward(stair(7, 0.46, 0.33, 0.12)), inner, { closed: true, tone: 0.54 })], M.steps, 'moat-steps', { castShadow: false });
  const cw = 3.5, x0 = out[0] - 1, x1 = inn[0] + 7;
  still([edging([[cw + 0.5, lv - 1, 0.5], [cw + 0.5, lv + 0.5, 0.8], [cw + 0.15, lv + 0.7], [cw + 0.15, 0.1], [cw + 0.4, 0.2], [cw + 0.4, 0.5], [-cw - 0.4, 0.5], [-cw - 0.4, 0.2], [-cw - 0.15, 0.1], [-cw - 0.15, lv + 0.7], [-cw - 0.5, lv + 0.5, 0.8], [-cw - 0.5, lv - 1, 0.5]], [[x0, 0], [x1, 0]], { tone: 0.6 }),
    // the cross-shaped terrace where it starts: two steps up from the grass, lions and nagas on its corners
    ...[[-94.2, 11.6, 11, 0.24], [-94, 10.4, 9.8, 0.5], [-100.3, 3, 5, 0.3]].map(([x, w, d, h]) => block(x, -0.4, 0, w, h + 0.4, d, 0, { tone: 0.6 }))], M.steps, 'causeway');
  put('figures', 'lion', [[-100.6, 3.4], [-100.6, -3.4], [-89.6, 4.2], [-89.6, -4.2]].map(([x, z]) => ({ x, y: 0.5, z, ry: W, s: 1.05 })), { mat: M.giants, far: 'lion_far', to: 45, gone: 260 });
  put('figures', 'fan', [[-98.4, 4.2], [-98.4, -4.2]].map(([x, z]) => ({ x, y: 0.5, z, ry: W, s: 0.62 })), { mat: M.giants, far: 'fan_far', to: 55, gone: 300 });
  const rails = []; for (const x of [-95.6, -92.2]) for (const z of [-4.5, 4.5]) rails.push({ x, y: 0.5, z }); for (const [x, z] of [[134.6, 21.4], [134.6, 34.6]]) rails.push({ x, y: 0.55, z, ry: 0 }); for (let x = -130; x <= -36; x += 4) if (Math.min(...P.STAIRS.map((s) => Math.abs(s - x))) > 7) rails.push({ x, y: 3.5, z: P.TERRACE.z + 0.5 }); put('figures', 'rail', rails, { mat: M.giants, far: 'rail_far', to: 50, gone: 240 });

  const wat = { geo: geometry(`${D}temple_far.glb`, 'half'), mat: M.wat, at: [{ x: P.TEMPLE.x + 4.4, z: 0, ry: W, s: TS }] }, front = { geo: geometry(`${D}gopura.glb`, 'far_half'), mat: M.wat, at: [{ x: P.GOPURA.x, z: 0, ry: W, s: [1.07, 1.12, 1.05] }] };
  const shown = [wat, front, ...(NEON ? [wat, front].map((v) => ({ ...lines(v.geo, 'wat'), at: v.at })) : [])];
  mirror(K, { level: lv, rect: [0, 0, 190, 190] }, shown); mirror(K, { level: P.WATER + 0.3, rect: P.SEH.rect }, shown);

  // ---- the two city gates: the public road really runs through them
  const gate = (f, mat) => { const g = road(f, 0), ry = Math.atan2(g.T.x, g.T.z); put('gate', 'half', { x: g.x, y: g.y - 0.08, z: g.z, ry }, { mat, far: 'far_half', to: 115, keep: 90 }); return { ...g, ry }; };
  const S = gate(P.SOUTH_GATE, M.gate), V = gate(P.VICTORY_GATE, M.victory);
  const walls = []; for (const [g, n0, n1] of [[S, 5, 6], [V, 5, 5]]) for (const s of [-1, 1]) for (let i = 0; i < (s < 0 ? n0 : n1); i++) { const d = s * (20.6 + i * 9.9); walls.push({ x: g.x + g.R.x * d, y: Math.min(0, g.y) - 0.3 - i * 0.05, z: g.z + g.R.z * d, ry: g.ry + (i % 2 ? PI : 0) + R(-0.012, 0.012), s: [1, R(0.93, 1.04), 1] }); }
  put('wall', 'wall', walls, { mat: M.laterite });

  // ---- the giants with their snake: devas to the right of who leaves the city, asuras to the left; the fan at the far end
  const bodies = [], heads = { deva: [], asura: [] }, kerb = [], NEW = new THREE.Color(1.55, 1.52, 1.42), OLD = () => new THREE.Color().setScalar(R(0.8, 1.08));
  const row = (f0, dir, n, step, side, kind, { lost = 0.2, fresh = 0.25, fan = true, gap = 0 } = {}) => { // from the gate outwards
    const path = []; let f = f0;
    const spot = (d) => { const q = road(f, 0), wd = track.wallD(q.k) + 1.35; return { ...road(f, side * wd), d }; };
    path.push(spot(0)); f += (dir * 1.4) / track.length;
    for (let i = 0; i < n; i++) {
      const q = spot(i), face = Math.atan2(-q.R.x * side, -q.R.z * side); f += (dir * step) / track.length; path.push(q);
      if (rng.next() < gap) continue;
      bodies.push({ x: q.x, y: q.y + 0.42, z: q.z, ry: face + R(-0.02, 0.02), s: [1, R(0.96, 1.04), 1], c: OLD() });
      if (rng.next() < lost) continue; const turn = Math.sin(face - Math.atan2(q.T.x * dir, q.T.z * dir)) > 0 ? -1 : 1, neu = rng.next() < fresh;
      heads[kind].push({ x: q.x, y: q.y + 0.42 + 2.13, z: q.z, ry: face + turn * R(0.35, 0.75), rx: R(-0.06, 0.05), c: neu ? NEW : OLD() });
    }
    const e = spot(n); f += (dir * 2.4) / track.length; path.push(e, spot(n + 1));
    if (fan) put('figures', 'fan', { x: path[path.length - 1].x, y: e.y + 0.42, z: path[path.length - 1].z, ry: Math.atan2(e.T.x * dir, e.T.z * dir), s: 1.08 }, { mat: M.giants, far: 'fan_far', to: 70 });
    const pts = path.map((q) => [q.x, q.z, q.y]); if (side * dir < 0) pts.reverse(); // the kerb they sit on; its road face is where the karts stop
    kerb.push(edging([[1.3, -2.2, 0.6], [1.3, 0.42], [-1.25, 0.42], [-1.25, -0.4, 0.55]], pts, { tone: 0.56 }));
  };
  const L = track.length, sg = P.SOUTH_GATE + 9.5 / L, vg = P.VICTORY_GATE - 9.5 / L;
  row(sg, 1, P.GIANTS, 2.3, 1, 'deva'); row(sg, 1, P.GIANTS, 2.3, -1, 'asura');
  row(vg, -1, 7, 2.6, -1, 'deva', { lost: 0.45, fresh: 0, gap: 0.3, fan: false }); row(vg, -1, 7, 2.6, 1, 'asura', { lost: 0.45, fresh: 0, gap: 0.3, fan: false });
  put('figures', 'body', bodies, { mat: M.giants, far: 'body_far', to: 34, gone: 230, tint: true }); for (const k of ['deva', 'asura']) put('figures', k, heads[k], { mat: M.giants, far: k + '_far', to: 34, gone: 260, tint: true });
  still(kerb, M.steps, 'giant-kerb');

  // ---- the royal square: Terrace of the Elephants to the right, laterite towers to the left, the Bayon over its pool
  const tz = P.TERRACE.z, tw = []; for (let x = -42; x >= -126; x -= 12) tw.push({ x, y: 0, z: tz }); put('terrace', 'wall', tw, { mat: M.bayon, far: 'wall_far', to: 60 }); put('terrace', 'stair', P.STAIRS.map((x) => ({ x, y: 0, z: tz - 0.2 })), { mat: M.bayon, far: 'stair_far', to: 60 });
  still([edging([[4, -0.5], [4, 3.5], [-8, 3.5], [-8, -0.5]], [[-132, tz - 4.6], [-36, tz - 4.6]], { tone: 0.5 })], M.bayon, 'terrace-top');
  put('figures', 'lion', P.STAIRS.flatMap((x) => [-3.9, 3.9].map((d) => ({ x: x + d, y: 3.55, z: tz + 2.2, ry: 0, s: 0.92 }))), { mat: M.giants, far: 'lion_far', to: 45, gone: 260 });
  put('ruins', 'suorprat', [-40, -57, -74, -91].map((x, i) => ({ x, y: -0.2, z: -203 - (i % 2), ry: PI + R(-0.04, 0.04), s: R(0.98, 1.05) })), { mat: M.laterite });
  const B = P.BAYON, bs = B.s, at = (x, z, y, k, q = 0) => ({ x: B.x + x * bs, y: y * bs, z: B.z + z * bs, ry: q * E, s: k * bs }), a = [], b = [];
  put('bayon', 'half', { x: B.x, y: 0, z: B.z, s: bs }, { mat: M.bayon, far: 'far_half', to: 130, keep: 90 });
  let n = 0; const T = (x, z, y, k) => { n++; (n % 3 ? a : b).push(at(x, z, y, k * (1 + 0.05 * ((n * 7) % 5 - 2)), n % 4)); };
  for (const z of [20, 7, -7, -20]) for (const s of [1, -1]) T(18 * s, z, 6.0, 0.95); for (const x of [7, -7]) for (const z of [20.5, -20.5]) T(x, z, 6.0, 0.95);
  for (const s of [1, -1]) { T(12 * s, 12.8, 9.2, 1.0); T(12.2 * s, 0, 9.2, 1.04); T(12 * s, -12.8, 9.2, 1.0); T(0, 13.2 * s, 9.2, 1.04); }
  for (let i = 0; i < 8; i++) { const w = (i * PI) / 4 + PI / 8; T(Math.cos(w) * 6.9, Math.sin(w) * 6.9, 12.2, 0.98); } b.push(at(0, 0, 20.0, 1.2));
  put('prasat', 'a', a, { mat: M.bayon, far: 'far_a', to: 95 }); put('prasat', 'b', b, { mat: M.bayon, far: 'far_b', to: 95 });
  const pool = [['bayon', 'far_half', [{ x: B.x, z: B.z, s: bs }]], ['prasat', 'far_a', a], ['prasat', 'far_b', b]].map(([f, nd, at]) => ({ geo: geometry(`${D}${f}.glb`, nd), mat: M.bayon, at }));
  mirror(K, { level: P.WATER + 0.4, rect: P.BAYON_POOL.rect }, [...pool, ...(NEON ? pool.map((v) => ({ ...lines(v.geo, 'bayon'), at: v.at })) : [])]);
  put('baphuon', 'half', { x: -172, y: -0.3, z: -278, ry: 0.35 }, { mat: M.bayon });

  // ---- the small ones
  put('ruins', 'takeo', { x: P.TA_KEO.x, y: -0.4, z: P.TA_KEO.z, ry: E, s: [1.05, 0.98, 1.05] }, { mat: M.laterite, gone: 230 });
  put('ruins', 'thommanon', [{ x: 10, y: -0.2, z: -241, ry: 0.25, s: 0.92 }, { x: 5, y: -0.2, z: -181, ry: PI + 0.2, s: 0.88 }], { mat: M.wat, gone: 170 });
  put('ruins', 'baksei', { x: -266, y: -0.2, z: -70, ry: E, s: [1, 0.86, 1] }, { mat: M.laterite, gone: 190 });
  { const k = Math.round(P.KRAVAN.f * N), q = road(P.KRAVAN.f, track.wallD(k) + P.KRAVAN.off); put('ruins', 'kravan', { x: q.x, y: K.height(q.x, q.z) - 0.35, z: q.z, ry: Math.atan2(-q.R.x, -q.R.z) }, { mat: M.brick, gone: 210 }); }
  put('ruins', 'landing', { x: 124.2, y: 0, z: 28, ry: E }, { mat: M.steps }); put('figures', 'lion', [[-4.6, 125.8], [4.6, 125.8], [-4.4, 135.6], [4.4, 135.6]].map(([z, x]) => ({ x, y: 0.56, z: 28 + z, ry: E })), { mat: M.giants, far: 'lion_far', to: 45, gone: 220 });
  put('figures', 'fan', [[-6.6, 136.4], [6.6, 136.4]].map(([z, x]) => ({ x, y: 0.5, z: 28 + z, ry: E, s: 0.6 })), { mat: M.giants, far: 'fan_far', to: 55, gone: 220 });
  // Ta Prohm: a long laterite wall, the gate with four faces, the broken gallery under the great tree
  const tp = []; for (let z = 0; z > -80; z -= 9.9) if (Math.abs(z + 25) > 9 && Math.abs(z + 62) > 13) tp.push({ x: 132.4, y: -0.5, z, ry: E, s: [1, 0.40, 0.62] }); put('wall', 'wall', tp, { mat: M.prohm });
  put('taprohm', 'gate', { x: 132, y: -0.2, z: -25, ry: W }, { mat: M.prohm }); put('prasat', 'a', { x: 132, y: 6.0, z: -25, ry: 0, s: 1.02 }, { mat: M.prohm, far: 'far_a', to: 90 });
  put('taprohm', 'gallery', { x: 132.6, y: -0.2, z: -62, ry: W }, { mat: M.prohm }); put('taprohm', 'tree', { x: 132.6, y: -0.2, z: -62, ry: W }, { mat: M.bark, far: 'tree_far', to: 70 });
  // ---- every great face, for the eyes that open at night: middle between the eyes, where it looks, half its width (sizes: bayon.py, gate.py, face.py)
  const faces = [], F = (o, x, y, z, turn, s, show) => { const c = Math.cos(o.ry), q = Math.sin(o.ry), k = o.s ?? 1; faces.push({ x: o.x + (x * c + z * q) * k, y: o.y + y * k, z: o.z + (z * c - x * q) * k, ry: o.ry + turn, s: s * k, show }); };
  const tower4 = (o, foot) => { const s = 1.9 * 0.86, r = 1.9 * 0.74 + 0.84 * s; for (let i = 0; i < 4; i++) F(o, Math.sin(i * E) * r, foot + (1.72 - 0.1) * s, Math.cos(i * E) * r, i * E, s, o.y > 9 && (i + faces.length) % 2 === 0); };
  a.forEach((o) => tower4(o, 1.6)); b.forEach((o) => tower4(o, 2.2)); tower4({ x: 132, y: 6.0, z: -25, ry: 0, s: 1.02 }, 1.6);
  for (const g of [S, V]) { const o = { x: g.x, y: g.y - 0.08, z: g.z, ry: g.ry }; for (const t of [0, PI]) F(o, 0, 19.9 + 1.56 * 2.1, Math.cos(t) * (2.35 + 0.84 * 2.1), t, 2.1, false); for (const t of [E, -E]) F(o, Math.sin(t) * (8.85 + 0.84 * 1.85), 19.9 + 1.56 * 1.85, 0, t, 1.85, false); }
  return { M, still, road, S, V, faces };
}
