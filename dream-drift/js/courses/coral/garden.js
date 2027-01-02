// courses/coral/garden.js — what grows: patches of reef along the whole lap (rock with corals on it), meadows, the kelp forest,
// the big heads of coral in the middle ground and the natural arch over the road.
import * as THREE from 'three';
import { LOW, ZONES, by, zoneOf } from './place.js';
import { bubbles, halos } from './water.js';
import { CLAM, OLD_CLAM, grow } from './reef.js';

// the colours each kind of coral comes in; every place of the lap prefers some of them
const PINK = ['#ff6f86', '#ff8fb4', '#ff5f6e'], GOLD = ['#ffb43c', '#ffd35c', '#ff9a3c'], VIOLET = ['#9a6bdc', '#c08bf0', '#7a68e0'], TEAL = ['#3fd0c0', '#7fe6c8', '#4aa8e8'], PALE = ['#ffe8d8', '#ffd0dc', '#e8e0ff'], LIME = ['#b8d858', '#8fc86a'];
const LOOK = {
  garden: { n: 1, kinds: { staghorn: [4, [...PINK, ...GOLD, ...VIOLET]], table: [2.4, [...PINK, ...TEAL, ...GOLD]], brain: [2, [...GOLD, ...LIME, ...PINK]], boulder: [1.6, [...LIME, ...VIOLET, ...PALE]], fan: [1.8, [...VIOLET, ...PINK, '#ff7a3c']], tubes: [1.4, [...GOLD, ...VIOLET]], barrel: [0.8, ['#c8607a', '#a85a9a']], lettuce: [1.6, [...LIME, ...PINK, ...TEAL]], anemone: [1.6, ['#ffb0c8', '#d8f0a0', '#a8e8ff']], softcoral: [1.4, [...PINK, ...VIOLET]], fingers: [2, [...VIOLET, ...TEAL, ...GOLD]] } },
  kelp: { n: 0.62, kinds: { fan: [2, ['#ff8a4a', '#e8547a', '#ffc04a']], anemone: [2, ['#c8f0a0', '#ffc0d0', '#ff9ab0']], boulder: [1, [...LIME]], tubes: [1.4, ['#f0c04a', '#ff9a4a']], barrel: [1, ['#b8605a', '#c88a4a']], softcoral: [1.6, ['#ff9a6a', '#ffd070']], lettuce: [1.4, [...LIME, ...TEAL]] } },
  wreck: { n: 0.55, kinds: { staghorn: [1, [...PALE, ...PINK]], tubes: [2, [...GOLD]], fan: [2, ['#ff6f4a', '#ff9a5a']], anemone: [2, ['#ffb0c8', '#ffe0a0']], boulder: [1, [...PALE]], softcoral: [1, [...PINK]] } },
  trench: { n: 0.7, kinds: { fan: [3, ['#6f8aff', '#b86bff', '#ff6fc8']], softcoral: [2, ['#7ae0ff', '#c88bff']], fingers: [2, ['#6f7aff', '#4ad0ff']], tubes: [1.4, ['#8a7aff', '#4fd8e8']], table: [1.4, ['#8a7ae8', '#5ab8e8']] } },
  temple: { n: 0.6, kinds: { staghorn: [2, ['#fff0f4', '#ffc8d8', '#b8f0ec']], brain: [1.4, ['#f8e8c8', '#ffd0dc']], fan: [1.6, ['#ff8fb4', '#b89aff']], table: [1.4, ['#a8f0e4', '#ffd8e4']], softcoral: [1.4, ['#ffb8d4', '#c8b8ff']], anemone: [1.6, ['#ffd0e4', '#c8fff0']] } },
};
LOOK.hall = LOOK.arcade = LOOK.temple;
const SIZE = { staghorn: [0.7, 1.5], table: [0.7, 1.35], brain: [0.5, 1.2], boulder: [0.5, 1.2], fan: [0.7, 1.5], tubes: [0.7, 1.4], barrel: [0.6, 1.25], lettuce: [0.7, 1.4], anemone: [0.7, 1.3], softcoral: [0.8, 1.6], fingers: [0.6, 1.2] };
const MAT = { fan: { sway: 0.16, bend: 0.8, lean: 0.5, side: THREE.DoubleSide }, anemone: { sway: 0.22, speed: 1.4, bend: 1.5, lean: 0.35 }, softcoral: { sway: 0.2, bend: 0.8, lean: 0.35 } };

export function buildGarden(K) {
  const { rng } = K, low = LOW.includes(K.q0.name), S = Object.fromEntries(Object.keys(SIZE).map((k) => [k, []])), rocks = [[], []], N = K.ctx.track.N, pick = (a) => a[Math.floor(rng.next() * a.length)];
  const put = (look, x, z, y, big = 1) => {
    const E = Object.entries(look.kinds); let r = rng.next() * E.reduce((a, [, [w]]) => a + w, 0), k = 0; while ((r -= E[k][1][0]) > 0 && k < E.length - 1) k++;
    const [kind, [, cols]] = E[k], s = rng.range(...SIZE[kind]) * big, tilt = kind === 'fan' ? 0.08 : 0.16;
    S[kind].push({ x, y, z, s, ry: rng.next() * 6.28, rx: rng.range(-tilt, tilt), rz: rng.range(-tilt, tilt), c: new THREE.Color(pick(cols)).offsetHSL(rng.range(-0.02, 0.02), 0, rng.range(-0.05, 0.05)) });
  };
  // patches every few metres on both sides: a rock, corals on it and round its foot
  const step = low ? 15 : 8.5;
  for (let m = 0; m < N * K.ctx.track.step; m += step) for (const side of [-1, 1]) for (const [o0, o1, share] of [[1.3, 4.2, 1], [6, 13, 0.85], [15, 28, 0.6], [30, 52, 0.45]]) {
    const f = (m + rng.range(-3, 3)) / (N * K.ctx.track.step), z = zoneOf((f + 1) % 1), look = LOOK[z] || LOOK.garden; if (rng.next() > share * look.n * (z ? 1 : 0.85)) continue;
    const p = by(K, (f + 1) % 1, side, rng.range(o0, o1)); if (!K.free(p.x, p.z, o0)) continue;
    const R = rng.range(0.8, 1.5) * (o0 > 14 ? 2.6 : o0 > 5 ? 1.8 : 1.1), H = rng.range(0.5, 0.9), kind = rng.next() < 0.5 ? 0 : 1, far = o0 > 28 ? 2.9 : o0 > 14 ? 2.3 : o0 > 5 ? 1.75 : 1.3;
    rocks[kind].push({ x: p.x, y: p.y - 0.12 * R, z: p.z, s: [R, R * H, R * rng.range(0.8, 1.2)], ry: rng.next() * 6.28, c: pick(['#ffffff', '#f0d8e0', '#d8d0f0', '#ffe8d8']) });
    const n = low ? 3 : Math.round(rng.range(4, 8));
    for (let i = 0; i < n; i++) { const a = rng.next() * 6.28, r = R * Math.sqrt(rng.next()) * 1.75, x = p.x + Math.cos(a) * r, z2 = p.z + Math.sin(a) * r; if (!K.free(x, z2, 0.9)) continue; const on = r < R * 0.8 ? R * H * (kind ? 0.62 : 0.95) * Math.sqrt(1 - (r / R) ** 2) : 0; put(look, x, z2, K.height(x, z2) - 0.06 + on * 0.9, far * (on ? 0.8 : 1)); }
  }
  for (const kind in S) grow(K, kind, S[kind], { at: kind === 'staghorn' || kind === 'table' ? 24 : 27, far: 135, mat: MAT[kind] || {}, cast: !['brain', 'boulder', 'anemone', 'lettuce', 'fingers'].includes(kind) });
  rocks.forEach((r, i) => grow(K, 'rock' + (i + 1), r, { at: 34, far: 200 }));

  // heads of coral as big as houses, near bends and between the places
  const heads = { bommieA: [], bommieB: [] }, dist = (p) => K.free(p.x, p.z, 9);
  for (const p of [...K.beside({ n: low ? 14 : 26, min: 13, max: 48, gap: 30, margin: 9, where: (x, z, b) => (['arcade', 'hall', 'wreck'].includes(zoneOf(b.p / N)) ? 0.1 : 1) }), ...K.around({ n: low ? 14 : 34, min: 45, max: 150, gap: 34 })]) if (dist(p)) heads[rng.next() < 0.45 ? 'bommieA' : 'bommieB'].push({ ...p, y: p.y - 0.9, s: rng.range(0.8, 1.5) * (p.off > 60 ? 1.5 : 1), ry: rng.next() * 6.28 });
  const A = by(K, 0.205, 1, 0, { d: 0, road: true }), T = K.ctx.track.T[Math.round(0.205 * N)]; grow(K, 'arch', [{ x: A.x, y: A.y - 1.2, z: A.z, ry: Math.atan2(T.x, T.z), s: 1 }], { at: 85, far: 500 });

  // groves on the hills all round, old and big, only ever seen from afar: the light versions are enough
  const groves = { table: [], staghorn: [], fan: [], tubes: [], softcoral: [] };
  for (const p of K.around({ n: low ? 90 : 300, min: 34, max: 150, gap: 5, cluster: { n: 6, r: 13 } })) {
    if (Math.abs(K.height(p.x + 2, p.z) - K.height(p.x - 2, p.z)) + Math.abs(K.height(p.x, p.z + 2) - K.height(p.x, p.z - 2)) > 3) continue; // (not on cliffs)
    const z = zoneOf(p.p / N), k = Object.keys(groves)[Math.floor(rng.next() * 5)], c = (LOOK[z] || LOOK.garden).kinds[k]?.[1] || LOOK.garden.kinds[k][1]; groves[k].push({ ...p, y: p.y - 0.3, s: rng.range(2.6, 5.6), ry: rng.next() * 6.28, c: new THREE.Color(pick(c)).offsetHSL(0, 0, rng.range(-0.06, 0.04)) });
  }
  for (const k in groves) K.place(grow.geo('reef', k + '_far'), groves[k], { far: 300, mat: grow.mat(K, {}), cast: false, name: 'coral-grove' });

  // dead ahead at the end of the first straight: the great reef, with a giant clam at its foot
  const G = (x, z, o) => ({ x, z, y: K.height(x, z) - 1.2, ry: 0, s: 1, ...o }), great = [['bommieA', G(-14, -176, { s: 2.6 })], ['bommieB', G(-36, -158, { s: 2.4, ry: 0.6 })], ['bommieB', G(14, -188, { s: 2.7, ry: 2.4 })], ['bommieA', G(-52, -138, { s: 1.6, ry: 2 })], ['bommieB', G(-30, -122, { s: 1.4, ry: 4 })], ['bommieA', G(44, -204, { s: 1.9, ry: 1 })]];
  for (const [k, p] of great) heads[k].push(p);
  const old = { ...G(-5, -146, { s: 7.5, ry: 0.05 }), y: Math.max(K.height(-5, -146), 1) + 0.4, c: '#fff4f0' }, clams = [];
  grow(K, 'clam', [old], { at: 200, far: 400, mat: { act: OLD_CLAM } }); halos(K, [{ x: old.x, y: old.y + 3, z: old.z + 2.5, r: 11, c: '#ffe0f0', k: 0.55 }]); bubbles(K, [{ x: old.x - 5, y: old.y + 2, z: old.z + 4, n: 26, r: 1.2, s: 0.3 }, { x: old.x + 6, y: old.y + 2, z: old.z + 4, n: 26, r: 1.2, s: 0.3 }]);
  for (const [f, s] of [[0.03, 1], [0.055, -1], [0.085, 1], [0.108, -1], [0.17, 1], [0.225, -1], [0.468, 1], [0.64, -1], [0.665, 1], [0.70, -1], [0.99, -1]]) clams.push({ ...by(K, f, s, rng.range(2, 3.4)), s: rng.range(1.2, 1.9), c: pick(['#ffffff', '#ffe0e8', '#e0e8ff']) });
  grow(K, 'clam', clams, { at: 70, far: 260, mat: { act: CLAM } });

  for (const k in heads) grow(K, k, heads[k], { at: 46, far: 420 });

  // meadows of sea grass, and the odd starfish on the sand
  K.grass({ kind: 'reed', min: 0.6, max: 22, density: 1.5, height: 0.62, wear: 1.6, outer: 0.5, colors: { root: '#2f7a66', tips: ['#6fce8e', '#b8e07a'] }, where: (x, z) => (patchy(x, z) > 0.55 ? 1 : 0), far: 60 });
  const star = K.beside({ n: 90, min: 0.3, max: 9, margin: 0.3 }).map((p) => ({ ...p, y: p.y + 0.03, s: rng.range(0.5, 1.1), c: pick(['#ff7a4a', '#ffb43c', '#e8547a', '#7a8af0']) }));
  K.place(grow.geo('reef', 'starfish'), star, { far: 45, mat: grow.mat(K, {}), cast: false, name: 'coral-star' });

  buildKelp(K, low);
}
const patchy = (x, z) => 0.5 + 0.25 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) + 0.25 * Math.sin(z * 0.13 + Math.sin(x * 0.05) * 2);

// the kelp forest: columns of a cathedral on both sides that lean together overhead, thinner behind
function buildKelp(K, low) {
  const { rng } = K, [a, b] = ZONES.kelp, out = [], c = () => new THREE.Color().setHSL(rng.range(0.13, 0.22), 0.42, rng.range(0.50, 0.66));
  const near = K.along({ every: low ? 6.5 : 4, off: 3.6, from: a, to: b, jitter: 3, margin: 1.4 }).map((p) => ({ ...p, s: rng.range(1.8, 2.5), rx: 0, rz: 0, c: c() }));
  const deep = K.beside({ n: low ? 60 : 180, min: 7, max: 42, from: a, to: b, gap: 2.6, power: 1.3 }).map((p) => ({ ...p, s: rng.range(1.5, 2.8), c: c() }));
  const strays = K.beside({ n: low ? 10 : 40, min: 8, max: 46, gap: 6, cluster: { n: 5, r: 6 }, where: (x, z, q) => (['garden', null].includes(zoneOf(q.p / K.ctx.track.N)) ? 1 : 0) }).map((p) => ({ ...p, s: rng.range(1.1, 2), c: c() }));
  out.push(...near, ...deep, ...strays);
  grow(K, 'kelp', out, { at: 32, far: 200, mat: { sway: 1.5, speed: 0.75, bend: 0.16, lean: 1.2, through: 0.65, side: THREE.DoubleSide } });
}
