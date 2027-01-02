// courses/phnompenh/riverside.js — the promenade of Sisowath Quay, the palace lawn opposite, the river with its boats
import * as THREE from 'three';
import { arch } from './arch.js';
import * as khmer from '../khmer.js';
import { THING, kinds, lamps, lite, scatter } from './props.js';
import { ROYAL } from './palms.js';
import { quayGrass, quayKerb } from './land.js';
import { AT, CITY, WATER } from './plan.js';

const E = Math.PI / 2, D = 'courses/phnompenh/';
const JAPAN = (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#bc002d'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.3, 0, 7); c.fill(); };
const FRANCE = (c, w, h) => ['#0055a4', '#ffffff', '#ef4135'].forEach((q, i) => { c.fillStyle = q; c.fillRect((i * w) / 3, 0, w / 3 + 1, h); });

export function promenade(K) {
  const S = K.ctx.kit.Shape, y = CITY + 0.03, set = (name, spots, o = {}) => scatter(K, THING[name](S), spots, { name: 'pp-' + name, ...o }), row = (z0, z1, step, f) => { const l = []; for (let z = z0, i = 0; z <= z1; z += step, i++) { const p = f(z, i); if (p) l.push({ y, ...p }); } return l; };
  const shrine = (z) => Math.abs(z - AT.shrine[1]) < 9;
  const strip = (z) => { let x = 63.2; while (K.offRoad(x, z) < 1.9 && x < 70) x += 0.4; return x < 68 && quayGrass(z) ? x : null; }, green = (z) => { const x = strip(z); return x === null ? null : { x, z }; };
  const palms = row(-88, 160, 9.5, green), low = row(-83.25, 156, 9.5, (z) => (strip(z - 2) && strip(z + 2) ? green(z) : null)); // palms and hedges in the green strip along the road
  set('hedgeBlock', low, { far: 110, small: true }); quayKerb(K, -92, 170);
  K.trees('royalPalm', [...palms.map((p) => ({ x: p.x, y: p.y, z: p.z })), ...row(-83, 160, 9.5, (z, i) => (shrine(z) || i % 2 ? null : { x: 71.0, z }))], { height: [10.4, 12.2], palette: ROYAL, variants: kinds(K), seed: 5, tint: 0.08, lean: 0.015 });
  set('hedgeRing', palms, { far: 90, small: true });
  // flags at the parapet: every second one Cambodian
  const poles = row(-104, 170, 8.6, (z) => (shrine(z) ? null : { x: 73.3, z })), o = { w: 2.7, h: 1.8, pole: 9, poleColor: '#d5dade', wave: 0.2, far: 330 };
  K.flags(poles.filter((_, i) => i % 2 === 0), { design: 'cambodia', ...o }); K.flags(poles.filter((_, i) => i % 4 === 1), { design: JAPAN, ...o }); K.flags(poles.filter((_, i) => i % 4 === 3), { design: FRANCE, ...o });
  if (!lite(K)) K.place(new S().lathe([[0.26, 0], [0.26, 0.12], [0.16, 0.2], [0.14, 0.5], [0.08, 0.56]], { c: (x, q) => (q > 0.1 && q < 0.2 ? '#d9a441' : '#26282c'), gloss: 0.5, metal: 0.3, seg: 10 }), poles, { far: 90, name: 'pp-foot' });
  lamps(K, 'quayLamp', row(-92, 160, 19, (z) => (shrine(z) ? null : { x: 68.2, z, ry: E })), { far: 260 });
  set('bench', row(-78, 130, 12.9, (z, i) => (shrine(z) ? null : { x: 71.6, z: z + 2, ry: i % 3 ? E : -E })), { far: 110, small: true });
  set('bin', row(-70, 120, 38.6, (z) => ({ x: 70.2, z: z + 5.5, ry: -E })), { far: 100, small: true });
}

/** the lawn before the palace: round glossy trees with white feet, white lamps */
export function palaceLawn(K) {
  const S = K.ctx.kit.Shape, y = CITY + 0.02, trees = [];
  for (let z = 80; z > 28; z -= 8.5) trees.push({ x: 27.6, z, y }); for (const z of [4, -45.5]) trees.push({ x: 27.6, z, y });
  K.trees('broadleaf', trees, { height: [4.8, 5.6], palette: { leaf: ['#1c4a26', '#35702c', '#8fb046'], bark: '#8a7c6a' }, variants: kinds(K), seed: 3, tint: 0.08, lean: 0.01 });
  scatter(K, THING.foot(S), trees, { far: 90, name: 'pp-white', small: true });
  lamps(K, 'palaceLamp', [70, 40, 27, 8, -4, -40].map((z) => ({ x: 30.2, z, y })), { far: 200 });
}

/** the small yellow shrine at the water, always busy: a floor of its own, lotus-bud corner posts, two poles with the Buddhist flag */
export function shrine(K) {
  const ctx = K.ctx, S = ctx.kit.Shape, [x, z] = AT.shrine, y = CITY + 0.03, s = new S(), Y = '#e8b84a';
  s.box(9.6, 0.32, 12.4, { at: [0, 0.16, 0], c: '#c9b48e', surf: 'tiles', bevel: 0.04 }).box(7.4, 0.3, 9.4, { at: [0, 0.46, 0], c: '#b8543c', surf: 'tiles', bevel: 0.04 });
  for (const [a, b, l, r] of [[-4.7, 0, 12.2, 0], [4.7, 0, 12.2, 0], [0, -6.1, 9.2, E], [0, 6.1, 9.2, E]]) for (const q of [-1, 1]) { const L = l / 2 - 1.3, c = q * (1.3 + L / 2); const at = r ? [a + c, 0, b] : [a, 0, b + c]; s.box(r ? L : 0.2, 0.12, r ? 0.2 : L, { at: [at[0], 1.12, at[2]], c: Y, bevel: 0.03 }).box(r ? L : 0.26, 0.16, r ? 0.26 : L, { at: [at[0], 0.4, at[2]], c: Y, bevel: 0.03 }); for (let i = 0; i < 6; i++) { const w = -L / 2 + (L * (i + 0.5)) / 6; s.lathe([[0.05, 0], [0.09, 0.2], [0.05, 0.42], [0.06, 0.6]], { at: [at[0] + (r ? w : 0), 0.46, at[2] + (r ? 0 : w)], c: '#a9a79f', seg: 6 }); } }
  for (const [a, b] of [[-4.7, -6.1], [4.7, -6.1], [-4.7, 6.1], [4.7, 6.1], [-4.7, 1.3], [-4.7, -1.3], [4.7, 1.3], [4.7, -1.3]]) s.box(0.42, 1.2, 0.42, { at: [a, 0.75, b], c: Y, bevel: 0.05 }).lathe([[0.16, 0], [0.26, 0.12], [0.22, 0.34], [0.08, 0.56], [0, 0.7]], { at: [a, 1.35, b], c: '#e6b43c', metal: 0.7, gloss: 0.6, seg: 10 });
  s.box(5.2, 3.3, 5.2, { at: [0, 2.2, 0], c: '#ecc668', bevel: 0.04 }).box(5.5, 0.3, 5.5, { at: [0, 0.75, 0], c: '#d9a441', bevel: 0.05 }).box(5.5, 0.25, 5.5, { at: [0, 3.8, 0], c: '#f3e3b0', bevel: 0.04 });
  for (const q of [-1, 1]) { s.box(0.12, 2.3, 1.5, { at: [q * 2.62, 1.85, 0], c: '#7a2c22', bevel: 0.02 }).box(0.16, 2.6, 0.18, { at: [q * 2.64, 1.95, -0.9], c: '#d9a441', metal: 0.5, gloss: 0.5 }).box(0.16, 2.6, 0.18, { at: [q * 2.64, 1.95, 0.9], c: '#d9a441', metal: 0.5, gloss: 0.5 }); for (const w of [-2.5, 2.5]) s.box(0.4, 3.2, 0.4, { at: [q * 2.55, 2.2, w], c: '#d9a441', bevel: 0.04 }); }
  for (const q of [-1, 1]) for (const u of [-1.35, 1.35]) s.box(1.3, 1.9, 0.14, { at: [u, 2.0, q * 2.62], c: '#d9a441', metal: 0.5, gloss: 0.5, bevel: 0.03 }).box(0.92, 1.55, 0.1, { at: [u, 1.95, q * 2.68], c: '#7a2c22', bevel: 0.02 }).lathe([[0.72, 0], [0.5, 0.34], [0.16, 0.62], [0.02, 0.95]], { at: [u, 2.95, q * 2.6], scale: [1, 1, 0.16], c: '#d9a441', metal: 0.5, gloss: 0.5, seg: 10 }); for (const q of [-1, 1]) for (const u of [-2.55, 0, 2.55]) s.box(0.34, 3.2, 0.2, { at: [u, 2.2, q * 2.62], c: '#d9a441', bevel: 0.03 });
  K.place(s, [{ x, y, z }], { name: 'pp-shrine', keep: 60 });
  khmer.part('ppShrineRoof', { to: [70, 420], cell: 0, build: (b, v, q) => { khmer.roof(b, { w: 6.4, l: 7.0, y: 3.9, tiers: 2, step: 0.9, pitch: 50, tiles: ['#2f6a44', '#e0922c', '#c9672c'], barge: '#d9a441', panel: { ground: '#7a1f22', gold: '#e6b43c' }, trim: '#e6b43c', q }); } });
  khmer.put(ctx, 'ppShrineRoof', [{ x, y, z, ry: E }]);
  khmer.put(ctx, 'flagBuddhist', [{ x: x - 5.6, z: z - 7.2, ry: 0 }, { x: x - 5.6, z: z + 7.2, ry: 0 }]);
}

export function river(K) {
  const ctx = K.ctx, { kit } = ctx, solid = K.solid({}), boat = (name, node = 'near') => { const g = arch(kit, D + name + '.glb', node); if (!g) return null; const m = new THREE.Mesh(g, solid); m.castShadow = false; m.receiveShadow = true; m.name = 'pp-boat'; m.rotation.order = 'YXZ'; return m; };
  const fleet = [], go = (name, x0, z0, x1, z1, speed, phase = 0, node) => { const m = boat(name, node); if (!m) return; K.add(m); fleet.push({ m, x0, z0, dx: x1 - x0, dz: z1 - z0, L: Math.hypot(x1 - x0, z1 - z0) || 1, speed, phase, ry: Math.atan2(x1 - x0, z1 - z0) }); };
  go('cruise', 96, 210, 104, -130, 2.6, 0.28); go('cruise', 142, -120, 132, 230, 2.2, 0.62, 'far'); go('ferry', 84, -40, 186, 26, 2.4, 0.4); go('barge', 168, -330, 158, 260, 1.5, 0.45); go('fisher', 120, -250, 116, -185, 0.5, 0.3); go('fisher', 90, 30, 92, 90, 0.35, 0.2);
  const at = (name, list, o = {}) => { const g = ['near', 'far'].map((n) => arch(kit, D + name + '.glb', n)); if (g.every(Boolean)) K.place(g, list.map((p) => ({ y: WATER, ...p })), { to: [70, 420], name: 'pp-' + name, keep: 40, ...o }); };
  at('cruise', [{ x: 81.6, z: 44, ry: 0 }, { x: 81.4, z: 74, ry: Math.PI }]); at('fisher', [{ x: 80, z: -66, ry: 0.3 }, { x: 81.5, z: -70, ry: 0.1 }, { x: 188, z: -128, ry: 2.8 }, { x: 189, z: -230, ry: 0.2 }, { x: 80.5, z: -224, ry: 0.4 }, { x: 82, z: -231, ry: 0.1 }, { x: 128, z: -262, ry: 1.2 }]);
  // water hyacinth, drifting south as it does from November to May
  const s = new kit.Shape(); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.3 * Math.sqrt(i), h = 0.16 + 0.12 * ((i * 7) % 5) / 5; s.lathe([[0.02, 0], [0.21, h * 0.7], [0.25, h], [0, h * 0.86]], { at: [Math.cos(a) * r, 0, Math.sin(a) * r], rot: [0.35 * Math.sin(a), 0, -0.35 * Math.cos(a)], c: i % 4 ? '#4f8f36' : '#6faa44', gloss: 0.4, seg: 5 }); if (i % 6 === 2) s.ball([0.08, 0.13, 0.08], { at: [Math.cos(a) * r, h + 0.12, Math.sin(a) * r], c: '#a98ad8', seg: 6 }); }
  const N = lite(K) ? 12 : 46, float = new THREE.InstancedMesh(s.geometry(), solid, N), rng = K.rng, P = Array.from({ length: N }, (_, i) => ({ x: i % 3 ? 78 + rng.next() * 40 : 100 + rng.next() * 88, z: rng.next() * 520, s: 0.7 + rng.next() * 1.3, a: rng.next() * 6.28, v: 0.8 + rng.next() * 0.25 })); float.name = 'pp-hyacinth'; float.frustumCulled = false; float.castShadow = false; K.add(float);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  K.every((dt, t, cam) => {
    for (const b of fleet) { const u = (t * b.speed) / b.L + b.phase, k = u - Math.floor(u); b.m.position.set(b.x0 + b.dx * k, WATER + 0.05 * Math.sin(t * 0.9 + b.phase * 9), b.z0 + b.dz * k); b.m.rotation.set(0.012 * Math.sin(t * 0.8 + b.phase * 5), b.ry, 0.02 * Math.sin(t * 1.1 + b.phase * 7)); }
    const E = cam.matrixWorld.elements, c = cam.position; let n = 0; // only what is in front of the camera and near enough to be seen
    for (let i = 0; i < N; i++) { const p = P[i], z = ((p.z + t * p.v) % 520) - 330, dx = p.x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 2.6e4 || -(dx * E[8] + dz * E[10]) < -4) continue; m.compose(v.set(p.x + Math.sin(t * 0.05 + p.a) * 2, WATER + 0.02, z), q.setFromEuler(e.set(0, p.a + t * 0.02, 0)), sc.setScalar(p.s)); float.setMatrixAt(n++, m); }
    float.count = n; float.instanceMatrix.needsUpdate = true;
  });
}

