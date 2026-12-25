// courses/coral/places.js — what people once built: the giant's ship the road runs through, the bridge over the trench, the round
// hall with its open dome and the arcade behind it.
import * as THREE from 'three';
import { solidMaterial } from '../../track/kit/index.js';
import { LOW, SURFACE, ZONES, by } from './place.js';
import { geo, grow, reefMaterial } from './reef.js';
import { halos, shafts } from './water.js';

const mid = (z) => (ZONES[z][0] + ZONES[z][1]) / 2;
/** a frame of its own on the road at f: at(x, y, z) → where a thing stands; z along the way, x to the left of it */
function frame(K, f, lift = 0) {
  const t = K.ctx.track, p = by(K, f, 1, 0, { d: 0, road: true }), T = t.T[Math.round(f * t.N) % t.N], ry = Math.atan2(T.x, T.z), c = Math.cos(ry), s = Math.sin(ry);
  return { ry, at: (x, y, z, o = {}) => ({ x: p.x + x * c + z * s, y: p.y + lift + y, z: p.z - x * s + z * c, ...o, ry: ry + (o.ry || 0) }) };
}

export function buildWreck(K) {
  const { rng } = K, F = frame(K, 0.55), wood = solidMaterial(K, {}), P = (node, spots, o = {}) => K.place([geo('wreck', node, false), geo('wreck', node + '_far', false)], spots, { to: [40, 150], mat: wood, name: 'coral-' + node, ...o });
  P('hull', [F.at(0, 0, 0)], { to: [135, 1e4] });
  const masts = [{ p: [0, 11, 15], rz: 0.05, rx: -0.06 }, { p: [2, 10.5, -9], rz: -0.24, rx: 0.10 }], sails = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  P('mast', masts.map((m) => F.at(...m.p, { rx: m.rx, rz: m.rz })), { to: [120, 600] });
  for (const m of masts) for (const [y, s] of [[9.4, 1.08], [16.9, 0.72]]) { const b = F.at(...m.p); q.setFromEuler(e.set(m.rx, F.ry, m.rz, 'YXZ')); v.set(0, y, 1.2).applyQuaternion(q); sails.push({ x: b.x + v.x, y: b.y + v.y, z: b.z + v.z, ry: F.ry, rx: m.rx, rz: m.rz, s }); }
  K.place([geo('wreck', 'sail'), geo('wreck', 'sail_far')], sails, { to: [120, 500], mat: reefMaterial(K, { sway: 2.2, speed: 0.8, bend: 0.3, through: 0.7, side: THREE.DoubleSide }), name: 'coral-sail' });
  const lamps = []; for (let i = 1; i < 21; i += 2) lamps.push(F.at((i % 4 === 1 ? 1 : -1) * (5.5 + (i % 3)), 10.5, -44.8 + i * 4.36, { s: 2.3 }));
  P('lantern', lamps, { to: [60, 170], cast: false }); halos(K, [...lamps.map((l) => ({ x: l.x, y: l.y - 1.75, z: l.z, r: 4.2, c: '#ffb050', k: 0.55 })), ...[-8.7, -3.5, 3.5, 8.7].map((x) => ({ ...F.at(x, 13.6, -47), r: 4, c: '#ffb860', k: 0.4 })), ...[-13.2, 13.2].map((x) => ({ ...F.at(x, 20, -48), r: 6, c: '#ffc070', k: 0.6 }))]);
  // along both sides: guns at their ports, stores, gold washed out of the holes
  const guns = [], barrels = [], crates = [], hoards = [];
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) {
    const z = -43 + i * 4.36, r = rng.next(), x = s * rng.range(15.35, 15.7);
    if (r < 0.28) guns.push(F.at(s * 16.1, 0.05, z, { ry: s * Math.PI / 2, s: 1.25 }));
    else if (r < 0.62) { const n = 1 + Math.floor(rng.next() * 3); for (let k = 0; k < n; k++) barrels.push(F.at(x + s * (k % 2) * 0.3, 0.02 + (k === 2 ? 1.2 : 0), z + (k === 2 ? 0.5 : k * 1.1), { ry: rng.next() * 6, s: rng.range(0.9, 1.1) })); }
    else if (r < 0.9) { crates.push(F.at(x, 0.02, z, { ry: rng.range(-0.3, 0.3), s: rng.range(0.9, 1.25) })); if (r > 0.75) crates.push(F.at(x + s * 0.2, 1.3, z + 0.2, { ry: rng.next(), s: 0.85 })); }
  }
  for (const [x, z, s] of [[-18.3, 9, 1.1], [18.4, -7, 1.2], [18.6, 25, 1.1], [-18.2, -20, 1.1]]) { const g = F.at(x, 0, z, { s, ry: x < 0 ? Math.PI / 2 : -Math.PI / 2 }); hoards.push(g); }
  for (const [f, side] of [[0.487, 1], [0.612, -1], [0.62, 1]]) hoards.push({ ...by(K, f, side, 3.2), s: 1.25 });
  P('cannon', guns); P('barrel', [...barrels, ...K.beside({ n: 16, min: 1, max: 12, from: 0.47, to: 0.64, gap: 2.5, cluster: { n: 3, r: 2 } }).map((p) => ({ ...p, rx: rng.next() < 0.3 ? 1.5 : 0, y: p.y + 0.1 }))]);
  P('crate', [...crates, ...K.beside({ n: 9, min: 1, max: 12, from: 0.47, to: 0.64, gap: 3 }).map((p) => ({ ...p, y: p.y - 0.15, rx: rng.range(-0.3, 0.3) }))]); P('hoard', hoards, { to: [60, 170] });
  const w = by(K, 0.482, -1, 2.4); P('wheel', [{ ...w, rx: -0.2 }]); const a = by(K, 0.492, -1, 4.5); P('anchor', [{ ...a, y: a.y + 0.6, rz: 0.34, rx: -0.2 }], { to: [90, 260] });
  // the sea has moved in: anemones, sponges and fans on ribs and beams
  const on = { anemone: [], fan: [], tubes: [], softcoral: [] }, C = { anemone: ['#ffb0c8', '#d8f0a0', '#a8e8ff'], fan: ['#ff6f5a', '#ffb43c', '#e86bff'], tubes: ['#ffc04a', '#c88bff'], softcoral: ['#ff8fb4', '#ff9a5a'] };
  for (let i = 0; i < 21; i++) for (const s of [-1, 1]) if (rng.next() < 0.85) {
    const y = rng.range(0.6, 6), k = Object.keys(on)[Math.floor(rng.next() * 4)]; on[k].push(F.at(s * (16.5 * (0.955 + 0.085 * Math.sin((Math.PI * y) / 12.5)) - 0.15), y, -44.8 + i * 4.36, { rz: s * 1.15, s: rng.range(0.55, 1), c: C[k][Math.floor(rng.next() * C[k].length)] }));
  }
  for (const k in on) grow(K, k, on[k], { at: 30, far: 140, mat: k === 'tubes' ? {} : { sway: 0.16, bend: 0.8, lean: 0.3, side: k === 'fan' ? THREE.DoubleSide : THREE.FrontSide }, cast: false });
}

export function buildTemple(K) {
  const { rng } = K, t = K.ctx.track, N = t.N, P = (node, spots, o = {}) => grow(K, node, spots, { file: 'temple', at: 55, far: 320, ...o });
  // the round hall
  const H = frame(K, mid('hall')); P('hall', [H.at(0, 0, 0)], { at: 170, far: 1e4 });
  { const o = H.at(0, 27, 0), d = K.ctx.sunDir, u = (SURFACE - o.y) / d.y; shafts(K, [[0, 0, 13], [-3, 2, 6], [3, -2, 7], [1, 3, 4]].map(([x, z, w]) => ({ x: o.x + d.x * u + x, z: o.z + d.z * u + z, w, k: 1 })), { color: [1, 0.96, 0.78], strength: 0.62 }); } // the sun falls in through the opening
  const pillars = [], waves = [];
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * Math.PI * 2, p = H.at(Math.sin(a) * 28, 0, Math.cos(a) * 28, { ry: a }); if (Math.abs(Math.sin(a)) > 0.52 && K.offRoad(p.x, p.z) > 1.9) pillars.push(p); }
  for (let i = 0; i < 72; i++) for (const s of [1, -1]) { const a = ((i + 0.5) / 72) * Math.PI * 2, r = 28 + s * 1.42; waves.push(H.at(Math.sin(a) * r, 12.45, Math.cos(a) * r, { ry: a + (s < 0 ? Math.PI : 0), s: 1.75 })); }
  K.place(geo('temple', 'breaker'), waves, { far: 170, mat: reefMaterial(K, {}), cast: false, name: 'coral-breaker' });
  // the bridge: columns from the bottom of the trench carry it
  for (const f of [0.735, 0.752, 0.769]) for (const s of [-1, 1]) { const b = by(K, f, s, 0, { d: s * 11.5, road: true }); pillars.push({ ...b, y: b.y - 46, s: [3.2, 3.83, 3.2] }); }
  P('pillar', pillars, { at: 90 });
  // the arcade: bays of columns on both sides, ribs across; the sea has broken some
  const [a, b] = ZONES.arcade, L = t.N * t.step, n = Math.floor(((b - a) * L) / 8.2), bay = [], bayA = [], post = [], rib = [], ribA = [], gone = { '-1': { 3: 1, 4: 2, 8: 1 }, 1: { 6: 2, 7: 1 } }, off = 1.9;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const p = by(K, a + ((i + 0.5) * 8.2) / L, s, off, { road: true }), k = gone[s][i]; (k === 1 ? bayA : k === 2 ? post : bay).push(p); }
  for (const s of [-1, 1]) { const p = by(K, a + ((s < 0 ? -0.5 : n + 0.5) * 8.2) / L, s, off, { road: true }); post.push(p); }
  for (let i = 0; i <= n; i++) { const f = a + (i * 8.2) / L, F = frame(K, f), q = F.at(0, 0.05, 0); if ([3, 4, 6, 7].includes(i)) { if (i !== 4) ribA.push(i === 3 ? { ...F.at(0, 0.05, 0), ry: F.ry } : { ...q, ry: F.ry + Math.PI }); } else rib.push(q); }
  P('bay', bay); P('bayA', bayA); P('post', post); P('rib', rib, { at: 70 }); P('ribA', ribA, { at: 70 });
  // guardians look at the racers who come
  const guard = [[0.808, 1], [0.808, -1], [0.891, 1], [0.891, -1], [0.978, 1], [0.978, -1]].map(([f, s]) => { const p = by(K, f, s, 3.4), T = t.T[Math.round(f * N) % N]; return { ...p, ry: Math.atan2(-T.x, -T.z) + s * 0.5 }; });
  P('seahorse', guard, { at: 60 });
  const lie = (n2, min, max) => K.beside({ n: n2, min, max, from: 0.80, to: 0.985, gap: 3.2 });
  P('drum', lie(16, 1.6, 20).map((p) => ({ ...p, y: p.y - 0.25, rx: rng.range(-0.15, 0.15), s: rng.range(0.8, 1.2) }))); P('block', lie(18, 1.4, 22).map((p) => ({ ...p, y: p.y - 0.1, rx: rng.range(-0.3, 0.3), s: rng.range(0.7, 1.2) }))); P('urn', lie(20, 1.1, 14).map((p) => ({ ...p, rx: rng.next() < 0.4 ? 1.45 : 0, y: p.y + (rng.next() < 0.4 ? 0.1 : 0), s: rng.range(0.7, 1.15) })));
  P('pillar', K.beside({ n: LOW.includes(K.q0.name) ? 6 : 14, min: 12, max: 46, from: 0.79, to: 0.99, gap: 12, margin: 3 }).map((p) => ({ ...p, y: p.y - rng.range(0, 6), rx: rng.range(-0.12, 0.12), rz: rng.range(-0.12, 0.12), s: rng.range(0.7, 1.15) })));
}
