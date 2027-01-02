// courses/forest/grove.js — tall mushrooms whose caps hang over the road, light up and shake out their spores when karts pass under;
// small ones along the whole lap; and the beetle, asleep
import { hero, beside } from './hero.js';
import { waking, LAP as LAPS } from './wake.js';
import { SMALL } from './log.js';
import { LAP } from './plan.js';

const CAP = { umbrella: { y: 7.0, r: 4.6, c: '#8ffff0' }, bell: { y: 4.4, r: 2.3, c: '#ffd070' }, trio: { y: 5.2, r: 2.8, c: '#ffb0ec' }, tiers: { y: 4.6, r: 2.4, c: '#b0ffc4' } };
const NOD = 'float k = position.y * 0.012; transformed.x += k * sin(kTime * 0.8 + aLap.y * 30.0); transformed.z += k * cos(kTime * 0.7 + aLap.y * 40.0); float q = exp(-w.y * 1.6) * sin(w.y * 9.0); transformed.y *= 1.0 - 0.035 * q; transformed.xz *= 1.0 + 0.05 * q;';

/** the beetle's bed: outside of a bend, so that everybody drives towards him; kept free before anything is planted */
export function keepBed(K) { const bed = beside(K, 0.787, -8, { turn: -0.75, s: 1.65 }); K.keep({ circle: [bed.x, bed.z, 11] }); return bed; }

export function buildGrove(K, wake, bed, fungi) {
  const mat = waking(K, wake, 'cap', { rest: 0.45, gain: 0.95, light: 0.07, move: NOD }), at = { umbrella: [], bell: [], trio: [], tiers: [] }, R = K.rng, [a, b] = LAP.grove;
  // the big ones: alternately left and right, their caps over the road
  for (let f = a + 0.016, i = 0; f < b - 0.004; f += 0.0145, i++) { const side = i % 2 ? 1 : -1; at.umbrella.push({ ...beside(K, f, side * (1.6 + (i % 3) * 0.7)), s: 1.75 + ((i * 7) % 4) * 0.16 }); }
  at.umbrella = at.umbrella.filter((s) => (s.x - bed.x) ** 2 + (s.z - bed.z) ** 2 > 260);
  const kinds = ['bell', 'trio', 'tiers', 'bell', 'trio']; for (let i = 0; i < 70; i++) { const f = a + 0.004 + (b - a + 0.012) * ((i + R.next() * 0.8) / 70), s = beside(K, f, R.sign() * (2.5 + R.next() * 13)); if (K.free(s.x, s.z, 1.5) && (s.x - bed.x) ** 2 + (s.z - bed.z) ** 2 > 90 && !at.umbrella.some((u) => (u.x - s.x) ** 2 + (u.z - s.z) ** 2 < 14)) at[kinds[i % 5]].push({ ...s, ry: R.next() * 6.28, s: 0.75 + R.next() * 0.85 }); }
  for (let i = 0; i < 16; i++) { const s = beside(K, a + (b - a) * R.next(), R.sign() * (16 + R.next() * 22)); if (K.free(s.x, s.z, 3)) at.umbrella.push({ ...s, ry: R.next() * 6.28, s: 1.3 + R.next() * 1.5 }); }
  for (const [n, l] of Object.entries(at)) { hero(K, 'grove', n, l, { near: { umbrella: 40, bell: 26, trio: 24, tiers: 24 }[n] * (K.q0.fine ? 1.45 : 1), mat, attrs: LAPS }); for (const s of l) K.keep({ circle: [s.x, s.z, 1.6 * s.s] }); }
  // knee-high ones wherever there is moss
  const wild = K.beside({ n: 190, min: 0.4, max: 9, gap: 1.8, cluster: { n: 3, r: 2.2 } }).map((s) => ({ ...s, lap: s.p / K.ctx.track.N, s: 0.7 + R.next() * 1.1 })), dry = [...wild.filter((s) => K.height(s.x, s.z) > -0.4), ...fungi], m = waking(K, wake, 'small', SMALL);
  hero(K, 'grove', 'smallA', dry.filter((_, i) => i % 2), { near: 16, mat: m, attrs: LAPS, cast: false, far: K.q0.fine ? 95 : 70 }); hero(K, 'grove', 'smallB', dry.filter((_, i) => !(i % 2)), { near: 16, mat: m, attrs: LAPS, cast: false, far: K.q0.fine ? 95 : 70 });
  // the sleeper: he breathes, and dreams a little when somebody drives by
  hero(K, 'grove', 'beetle', [bed], { near: 60, attrs: LAPS, mat: waking(K, wake, 'beetle', { rest: 0.8, gain: 0.8, move: 'float br = sin(kTime * 0.9); transformed.y *= 1.0 + 0.022 * br * smoothstep(0.5, 2.5, position.y); transformed.x *= 1.0 + 0.012 * br;' }) });
  return { caps: Object.entries(at).flatMap(([n, l]) => l.filter((s) => s.s < 3).map((s) => ({ x: s.x, y: K.height(s.x, s.z) + CAP[n].y * s.s, z: s.z, r: CAP[n].r * s.s, lap: s.lap, c: CAP[n].c }))) };
}
