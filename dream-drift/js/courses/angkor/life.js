// courses/angkor/life.js — who is up at six in the morning round Angkor: people waiting for the sun, sellers, sweepers, drivers asleep
// in their remorks, monkeys, cows, egrets; the signs; the mist. Everyday, neat, friendly. Nothing stands on the monuments.
import * as khmer from '../khmer.js';
import './things.js';
import { makeRng } from '../../engine/util.js';
import * as P from './plan.js';
import { puffs, shafts, leaves } from './air.js';

export function life(K, ctx, w, sun) {
  const { track } = ctx, N = track.N, rng = makeRng(77), R = (a, b) => a + (b - a) * rng.next(), put = (n, s, o) => khmer.put(ctx, n, s, o);
  /** a place beside the road: lap fraction, side (-1 left, 1 right), metres beyond the edge; turn: added to "looks at the road" */
  const at = (f, side, off, turn = 0, o = {}) => { const k = ((Math.round(f * N) % N) + N) % N, p = track.pointAt(f * N, side * (track.wallD(k) + off)); return { x: p.x, z: p.z, ry: Math.atan2(-side * track.R[k].x, -side * track.R[k].z) + turn, ...o }; };
  const row = (from, to, side, off, n, turn, o) => Array.from({ length: n }, (_, i) => at(from + ((to - from) * (i + 0.5)) / n, side, off + R(-0.25, 0.25), turn + R(-0.08, 0.08), typeof o === 'function' ? o(i) : o));
  const Q = Math.PI / 2, sign = (km, f, side, off, o = {}) => khmer.sign(ctx, { km, style: 'brown', arrow: side > 0 ? 'right' : 'left', ...at(f, side, off, side > 0 ? -1.15 : 1.15), ...o }); // turned towards who comes

  // ---- people: the morning crowd along the start and at the corner by the water, phones up; families further round
  const line = (from, to, side, off, every, o = {}) => K.along({ from, to, side, off, every, jitter: 0.5, face: 'road', ...o });
  K.crowd([...line(0.968, 0.032, 1, 1.5, 1.6), ...line(0.976, 0.024, 1, 2.9, 2.4), ...line(0.977, 0.012, -1, 1.7, 2.6)], { palette: 'khmer', excited: 0.75, kids: 0.25 });
  const cam = line(0.052, 0.098, 1, 1.5, 1.1), cam2 = line(0.057, 0.092, 1, 2.7, 1.5); K.crowd([...cam, ...cam2].map((s) => ({ ...s, ry: Math.atan2(P.TEMPLE.x - s.x, -s.z) })), { palette: 'khmer', act: 5, kids: 0.12, seed: 4 });
  K.crowd([...line(0.255, 0.285, 1, 2.2, 2.4), ...line(0.345, 0.372, 1, 2.0, 1.8), ...line(0.655, 0.72, 1, 3.0, 2.6), ...line(0.668, 0.7, -1, 2.4, 2.2), ...line(0.905, 0.925, 1, 2.0, 1.9)], { palette: 'khmer', excited: 0.8, kids: 0.4, seed: 21 });
  put('folk', [at(0.105, 1, 6, 0.4), at(0.108, 1, 6.6, -0.3), at(0.168, 1, 7, 0), at(0.386, 1, 5, 0.6), at(0.421, 1, 5, 1), at(0.692, 1, 6, 3), at(0.735, -1, 6, 2.6), at(0.95, 1, 9, 0.2)]);
  put('sweeper', [at(0.128, 1, 2.4, 0.9, { variant: 0 }), at(0.244, 1, 2.6, -0.8, { variant: 0 }), at(0.25, 1, 4.5, 0.5, { variant: 1 }), at(0.413, 1, 3.4, 1.2, { variant: 0 }), at(0.712, 1, 3.6, -1, { variant: 0 }), at(0.77, 1, 2.6, 0.7, { variant: 0 })]);
  // visitors at the monuments: at the gate and the great tree of Ta Prohm, along the Elephant Terrace, by the Bayon's pool, among the giants
  const party = (x, z, n, r, look, seed) => K.crowd(Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = r * Math.sqrt((i + 0.6) / n), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; return { x: px, z: pz, ry: Math.atan2(look[0] - px, look[1] - pz) }; }), { palette: 'khmer', act: 5, kids: 0.15, seed });
  party(126.4, -57, 9, 2.8, [133, -62], 31); party(126.6, -23, 7, 2.4, [132, -25], 32); party(-70, -245.5, 8, 2.6, [-75, -252], 33); party(-101, -245.2, 9, 3.0, [-108, -252], 34); party(-126, -209.5, 8, 2.6, [-138, -150], 35); party(-30, -209, 6, 2.2, [-40, -203], 36);
  khmer.drive(ctx, 'walker', [[-44, -246.5], [-122, -246]], { n: 6, speed: 1.0, closed: false }); khmer.drive(ctx, 'walker', khmer.roadside(ctx, { from: 0.905, to: 0.935, side: 1, off: 4.5 }), { n: 3, speed: 1.0, closed: false });
  put('monks', [{ x: -30, z: -50, ry: 0.6, variant: 0 }, { x: -112, z: -200, ry: -0.5, variant: 1 }]); // calm and far from the road

  // ---- wheels: bicycles along the moat, remorks waiting for their guests, one asleep in his hammock
  khmer.drive(ctx, 'bicycleRide', khmer.roadside(ctx, { from: 0.105, to: 0.235, side: 1, off: 3.6 }), { n: 7, speed: 3.4, closed: false });
  khmer.drive(ctx, 'bicycleRide', khmer.roadside(ctx, { from: 0.655, to: 0.722, side: -1, off: 4.4 }), { n: 3, speed: 3.2, closed: false });
  put('bicycle', [...row(0.018, 0.034, 1, 5.4, 9, Q), ...row(0.365, 0.372, 1, 6.5, 4, Q), ...row(0.703, 0.712, -1, 5, 5, Q)]);
  put('remork', [...row(0.945, 0.966, 1, 5.5, 5, 0.35, (i) => ({ variant: [0, 1, 4][i % 3] })), ...row(0.394, 0.402, 1, 5, 2, Q, (i) => ({ variant: [1, 4][i] })), ...row(0.682, 0.698, -1, 8.6, 4, 0.2, (i) => ({ variant: [4, 0, 1][i % 3] }))]);
  put('remorkHammock', [at(0.424, 1, 5.2, Q), at(0.938, 1, 5.6, 0.4)]);
  put('motorbike', [at(0.113, 1, 9, 0.6, { variant: 0 }), at(0.178, 1, 8.4, -0.4, { variant: 1 }), at(0.452, 1, 6, 0.8, { variant: 0 }), at(0.93, 1, 8, 1.2, { variant: 1 })]);
  put('potTruck', at(0.803, 1, 2.6, Q));

  khmer.drive(ctx, 'pupilsDrive', khmer.roadside(ctx, { from: 0.245, to: 0.40, side: 1, off: 3.8 }), { n: 6, speed: 3.4, closed: false });
  put('lookout', [[0.482, 1, 7.5, 0], [0.516, -1, 7.5, 1], [0.533, 1, 8, 0]].map(([f, s, off, variant]) => ({ ...at(f, s, off, 0, { variant }), y: track.P[Math.round(f * N)].y - 0.25 })));
  put('gasBalloon', { x: -345, z: 128, y: 0 });

  // ---- sellers: in small groups, set back from the road
  put('stall', [at(0.006, 1, 7.5, 0, { variant: 1 }), at(0.016, 1, 7.8, 0.1, { variant: 8 }), at(0.11, 1, 8.2, 0, { variant: 0 }), at(0.12, 1, 8.4, -0.1, { variant: 1 }), at(0.172, 1, 8, 0, { variant: 9 }), at(0.18, 1, 7.6, 0.1, { variant: 4 }),
    at(0.262, 1, 7, 0, { variant: 1 }), at(0.379, 1, 6, 0, { variant: 5 }), at(0.418, 1, 7, 0.1, { variant: 2 }), at(0.676, -1, 7, 0, { variant: 6 }), at(0.449, 1, 6.5, 0, { variant: 3 }), at(0.913, 1, 8, 0, { variant: 7 })]);
  put('chairs', [at(0.114, 1, 6, 0.3), at(0.176, 1, 5.8, -0.4), at(0.921, 1, 6.5, 0)]); put('stools', [at(0.117, 1, 6.3, 0.2), at(0.013, 1, 6, 0.5), at(0.383, 1, 7.5, 0)]); put('umbrella', [at(0.115, 1, 6.1), at(0.177, 1, 6.0), at(0.01, 1, 6.2), at(0.922, 1, 6.8)]);
  put('coolbox', [at(0.009, 1, 6, 0.4), at(0.266, 1, 6, 0), at(0.42, 1, 5.4, 0.2)]); put('hammock', [at(0.19, 1, 9, 0.3), at(0.445, 1, 9, 0.2)]); put('hammockCafe', at(0.928, 1, 12.5, 0.1)); put('petrolRack', [at(0.455, 1, 5, 0, { variant: 0 }), at(0.796, 1, 3.4, 0, { variant: 0 })]);
  put('jar', [at(0.451, 1, 8.6, 0, { variant: 2 }), at(0.932, 1, 9, 0, { variant: 1 })]); put('spiritHouse', at(0.462, 1, 9, 0, { variant: 5 }));

  // ---- low wooden arrow boards outside the bends; at the first one, in front of the temple, they stay below the view
  const bends = [], half = Math.round(7 / track.step); for (let k = 0; k < N; k += Math.round(8 / track.step)) { const a = track.T[(k + N - half) % N], b = track.T[(k + half) % N], turn = a.x * b.z - a.z * b.x; if (Math.abs(turn) > 0.24 && track.P[k].y < 1.5) bends.push(at(k / N, turn > 0 ? -1 : 1, 0.45, turn > 0 ? -0.95 : 0.95, { variant: turn > 0 ? 1 : 0, y: track.P[k].y + 0.42, s: 1.3 })); }
  put('bendBoard', bends);
  // ---- signs, in the park's brown, and the round blue one
  sign('banteaykdei', 0.332, 1, 2.6); sign('srahsrang', 0.352, 1, 2.8, { arrow: 'right' }); sign('taprohm', 0.392, 1, 2.6); sign('takeo', 0.449, -1, 2.4); sign('victoryGate', 0.585, 1, 2.2, { arrow: 'up' }); sign('elephantTerrace', 0.645, 1, 3.4); sign('bayon', 0.722, -1, 2.6); sign('baksei', 0.899, 1, 2.4);
  khmer.sign(ctx, { style: 'brown', rows: [{ km: 'angkorwat', arrow: 'left' }, { km: 'smallCircuit', arrow: 'up' }, { km: 'angkorThom', arrow: 'up' }], ...at(0.092, 1, 5, -1.1) });
  khmer.sign(ctx, [{ km: 'quiet', style: 'notice', roof: true, ...at(0.7, 1, 5.5, -0.5) }, { km: 'mindHead', style: 'shop', color: 'yellow', posts: 2, w: 1.7, h: 0.8, ...at(0.6, 1, 2.0, -1.1) }, { km: 'welcome', style: 'welcome', ...at(0.952, 1, 3.6, -1.1) }]);

  // ---- animals
  const troop = (f, side, off, n) => Array.from({ length: n }, (_, i) => at(f + (i - n / 2) * 0.0016 + R(-0.0005, 0.0005), side, off + R(-0.3, 1.4), R(-0.9, 0.9), { variant: [0, 2, 1, 0, 3][i % 5], s: R(0.95, 1.25) }));
  put('macaque', [...troop(0.231, 1, 1.0, 6), ...troop(0.273, -1, 0.7, 4), ...troop(0.785, 1, 1.0, 5), ...troop(0.822, -1, 0.9, 6)]);
  put('zebu', [{ x: -96, z: 146, ry: 1, variant: 0 }, { x: -30, z: -207, ry: 2.2, variant: 2 }, { x: -118, z: -206, ry: -1, variant: 3 }, at(0.972, -1, 5, 1.8, { variant: 2 }), at(0.965, -1, 8, 0.4, { variant: 0 })]);
  put('dog', [at(0.022, 1, 6.6, 1, { variant: 0 }), at(0.123, 1, 6, 1, { variant: 0 }), at(0.414, 1, 4, 2, { variant: 1 })]); put('chickens', [at(0.185, 1, 7, 0), at(0.456, 1, 7.4, 0)]);
  const lv = P.WATER;
  khmer.drive(ctx, 'longboat', [[-196, -103], [-216, -100], [-212, -118], [-193, -117]], { n: 1, speed: 0.6, variant: 0, lift: 0, y: lv - 0.2 }); put('longboat', [{ x: -254, z: -112, y: lv - 0.2, ry: 0.7, variant: 1 }, { x: -78, z: -28, y: lv, ry: 0.3, variant: 0 }]); put('ducks', [{ x: -168, z: -28, y: lv + 0.3, ry: 1 }, { x: 146, z: 12, y: lv + 0.1, ry: 2 }]);
  K.flock('egret', [{ x: -196, y: 6, z: -40, radius: 26 }, { x: -262, y: 7, z: -108, radius: 24 }, { x: 190, y: 8, z: 40, radius: 34 }], { n: 6, height: 3 });
  K.flock('swallow', [{ x: P.TEMPLE.x, y: 46, z: 0, radius: 26 }, { x: P.BAYON.x, y: 34, z: P.BAYON.z, radius: 20 }, { x: -230, y: 26, z: -140, radius: 13 }], { n: 16, height: 14 });
  K.flock('butterfly', K.beside({ n: 12, min: 1, max: 8, y: 1.1, gap: 20 }), { n: 3, radius: 1.8, height: 0.9, school: 0 });

  // ---- lotus and lily pads at the banks: the middle stays clear for the reflection
  const pads = (pond, [x, z, bx, bz], n, band, only = null) => { // spots within `band` metres of the shore
    const spots = []; for (let i = 0; i < n * 14 && spots.length < n; i++) { const px = x + R(-0.5, 0.5) * bx, pz = z + R(-0.5, 0.5) * bz; if ((only && !only(px, pz)) || K.height(px, pz) > pond.level - 0.25) continue; let near = false; for (let a = 0; a < 8 && !near; a++) near = K.height(px + Math.cos(a * 0.785) * band, pz + Math.sin(a * 0.785) * band) > pond.level; if (near) spots.push({ x: px, z: pz }); }
    pond.lotus({ spots });
  };
  pads(w.seh, P.SEH.rect, 120, 6.5); pads(w.city, P.CITY_MOAT.rect, 130, 9); pads(w.pool, P.BAYON_POOL.rect, 34, 3); pads(w.srah, P.SRAH_SRANG.rect, 40, 7, (x) => x < 170); pads(w.moat, [0, 0, 184, 184], 170, 4, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 74);

  // ---- the morning air
  const mist = [], M = (x, y, z, o) => mist.push({ x, y, z, w: 26, h: 3.4, a: 0.32, c: '#f0ddc8', ...o });
  for (let i = -3; i <= 3; i++) { M(-71 + R(-2, 2), lv + 1.2, i * 19 + R(-4, 4)); M(i * 19, lv + 1.2, 71 + R(-2, 2)); M(71, lv + 1.2, i * 19); }
  for (let i = 0; i < 5; i++) { M(-205 + i * 14, lv + 1.2, -56 + R(-3, 3), { a: 0.26 }); M(-325 + i * 32, lv + 1.0, -112 + R(-10, 10)); M(170 + i * 16, lv + 1.4, 10 + i * 14, { a: 0.24, w: 34 }); M(-150 + i * 12, lv + 1.3, -198, { a: 0.24, w: 18 }); }
  for (let i = 0; i < 26; i++) { const f = 0.755 + (i / 26) * 0.09, s = i % 2 ? 1 : -1, q = at(f, s, 6 + ((i * 7) % 5) * 4); M(q.x, 1.8 + K.height(q.x, q.z), q.z, { w: 20, h: 5, a: 0.24, c: '#d9d4cf' }); }
  for (let i = 0; i < 14; i++) { const q = at(0.46 + (i / 14) * 0.11, i % 2 ? 1 : -1, 8 + ((i * 5) % 4) * 6); M(q.x, 2.2 + K.height(q.x, q.z), q.z, { w: 24, h: 6, a: 0.26, c: '#dcd6cc' }); }
  const fire = at(0.3835, 1, 6.6), fire2 = at(0.187, 1, 10.5); for (const f of [fire, fire2]) mist.push({ x: f.x, y: K.height(f.x, f.z) + 0.5, z: f.z, w: 1.9, h: 1.9, rise: 9, n: 14, a: 0.30, c: '#c9c6c4' });
  puffs(K, mist, sun);
  const low = [0.80, 0.56, 0.22], beam = (f, side, off, a) => { const q = at(f, side, off); return { x: q.x, y: K.height(q.x, q.z) - 0.5, z: q.z, l: 34, w: R(1.6, 4.2), a }; }, B = [];
  for (let i = 0; i < 34; i++) B.push(beam(0.757 + (i / 34) * 0.088, i % 3 ? -1 : 1, R(-14, 7), 0.12)); for (let i = 0; i < 16; i++) B.push(beam(0.425 + (i / 16) * 0.13, i % 2 ? 1 : -1, R(-6, 12), 0.10)); for (let i = 0; i < 10; i++) B.push(beam(0.17 + (i / 10) * 0.12, 1, R(1, 9), 0.09));
  shafts(K, B, low);
  const fall = []; for (let i = 0; i < 170; i++) { const q = at(i % 3 ? 0.755 + ((i * 0.618) % 1) * 0.09 : 0.43 + ((i * 0.618) % 1) * 0.14, i % 2 ? 1 : -1, R(-15, 9)); fall.push({ x: q.x, y: K.height(q.x, q.z), z: q.z }); }
  leaves(K, fall);
}
