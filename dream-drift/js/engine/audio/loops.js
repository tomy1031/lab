// engine/audio/loops.js — everything that sounds without end: engines (one per racer, idling and pulling), tyres, drift, wind, the air of each course.
// Loops made of grains (Ring) have no seam; loops of noise are cross-faded into themselves.
import { Ring, Sig, clamp, fall, lerp, smooth } from './dsp.js';

const SR = 32000, both = (fn) => [fn(0), fn(1)];
const pipe = (f, t60, a = 1) => { const w = 6.2832 * f; return (t) => a * Math.sin(w * t) * fall(t, t60) * Math.min(1, t * 2500); };
// a train of n strokes in sec seconds; gaps = relative distances, jit = unevenness, fn(ring, time, strength, index)
function strokes(sec, n, gaps, jit, rnd, fn, sr = SR) {
  const R = new Ring(sec, sr), w = Array.from({ length: n }, (_, i) => gaps[i % gaps.length] * (1 + (rnd() - 0.5) * jit)), sum = w.reduce((a, b) => a + b, 0); let t = 0;
  w.forEach((g, i) => { fn(R, t, 1 - jit * 1.5 * rnd(), i); t += g / sum * sec; });
  return R;
}
const puff = (rnd, sr, len, f, q, a) => new Sig(len, sr).noise(a, rnd).bp(f, q).perc(0.002, len);
const wash = (sec, rnd, sr = SR) => new Sig(sec, sr).noise(1, rnd);

// How each kart's motor answers: gears (0 = one long pull), pitch at a standstill and flat out, share of the pulling layer, volume.
// lo = idling / rolling, hi = under load. Rates are relative to the recording.
export const ENGINES = {
  luna: { gears: 4, from: 0.62, to: 1.62, v: 1, hi: 1 }, bolt: { gears: 0, from: 0.5, to: 1.7, v: 0.85, hi: 1 }, chili: { gears: 4, from: 0.6, to: 1.75, v: 1.1, hi: 1.1 }, garu: { gears: 5, from: 0.7, to: 1.6, v: 1.1, hi: 1 },
  abuku: { gears: 2, from: 0.62, to: 1.7, v: 1, hi: 0.9 }, doron: { gears: 0, from: 0.6, to: 1.6, v: 0.85, hi: 0.9 }, popo: { gears: 0, from: 0.55, to: 1.75, v: 0.8, hi: 0.9 }, goro: { gears: 0, from: 0.42, to: 1.7, v: 1.15, hi: 1 },
};
const MOTOR = {
  // Moonhopper: a small eager four with a silver ring in its twin pipes
  luna: (hi, r) => strokes(1.0, 116, [1, 1.02, 0.98, 1], hi ? 0.03 : 0.07, r, (R, t, v, i) => { R.grain(t, 0.03, pipe(hi ? 236 : 172, 0.022, v)); R.grain(t, 0.016, pipe(hi ? 705 : 480, 0.011, (hi ? 0.6 : 0.25) * v)); if (hi && i % 2 === 0) R.grain(t, 0.02, pipe(1390, 0.016, 0.16)); if (i % 4 === 0) R.grain(t, 0.04, pipe(116, 0.05, 0.4)); }).round((s) => s.drive(hi ? 2 : 1.1).lp(hi ? 4200 : 1500)),
  // Zero-One: a turbine — whistling harmonics over a hum of current, air rushing through
  bolt: (hi, r) => { const R = new Ring(1, SR); for (const [f, a] of [[96, 0.5], [192, 0.28], [288, 0.14], [576, hi ? 0.2 : 0.1], [864, hi ? 0.13 : 0.04], [1153, hi ? 0.1 : 0.02], [1729, hi ? 0.05 : 0]]) R.osc('sin', f, a, r()); R.osc('saw', 96, hi ? 0.2 : 0.1); for (let i = 0; i < 24; i++) R.grain(i / 24, 0.01, pipe(1900, 0.006, 0.05)); return R.put(wash(1, r).loop(0.001).bp(hi ? 1500 : 700, 1.2), 0, hi ? 0.34 : 0.14).round((s) => s.lp(hi ? 5000 : 1900)); },
  // Hot Chili: an old V8 — uneven firing order, deep, crackling when it lets go
  chili: (hi, r) => strokes(2.0, 176, [1, 0.82, 1.18, 1, 1, 1.18, 0.82, 1], hi ? 0.04 : 0.12, r, (R, t, v, i) => { R.grain(t, 0.06, pipe(i % 2 ? 98 : 112, 0.055, v)); R.grain(t, 0.03, pipe(i % 2 ? 236 : 264, 0.024, 0.65 * v)); R.grain(t, 0.012, pipe(610, 0.01, (hi ? 0.4 : 0.16) * v)); if (hi) R.put(puff(r, SR, 0.02, 1500, 0.7, 0.4 * v), t); else if (r() < 0.035) R.put(puff(r, SR, 0.05, 900, 0.8, 1.2), t); }).round((s) => s.drive(hi ? 2.6 : 1.4).lp(hi ? 3600 : 1300)),
  // Horn Truck: a slow diesel, clattering, with a turbo that sings along
  garu: (hi, r) => strokes(1.0, 60, [1, 1.05, 0.97, 1.02, 0.98, 1], 0.05, r, (R, t, v, i) => { R.grain(t, 0.08, pipe(74, 0.07, v)); R.grain(t, 0.04, pipe(158, 0.032, 0.7 * v)); R.grain(t, 0.01, pipe(1850, 0.006, 0.3 * v)); R.grain(t + 0.004, 0.012, pipe(2650, 0.005, 0.16 * v)); if (hi) R.put(puff(r, SR, 0.035, 520, 0.7, 0.7 * v), t); }).osc('sin', hi ? 1480 : 990, hi ? 0.07 : 0.015).round((s) => s.drive(hi ? 2.2 : 1.4).lp(hi ? 3400 : 1900)),
  // Bathtub Marine: an outboard under water — every stroke a bubble, a propeller churning
  abuku: (hi, r) => strokes(1.0, 42, [1, 0.93, 1.07], 0.1, r, (R, t, v) => { const f = 175 + r() * 60; R.grain(t, 0.06, (x) => v * Math.sin(6.2832 * (f * x + f * 6 * x * x)) * fall(x, 0.05) * Math.min(1, x * 900)); R.grain(t, 0.07, pipe(88, 0.06, 0.8 * v)); if (r() < 0.6) { const g = 420 + r() * 500; R.grain(t + r() * 0.012, 0.03, (x) => 0.3 * Math.sin(6.2832 * (g * x + g * 11 * x * x)) * fall(x, 0.025)); } if (hi) R.put(puff(r, SR, 0.045, 900, 0.8, 0.5 * v), t); }).round((s) => s.drive(1.5).lp(hi ? 3000 : 1500)),
  // Surprise Box: a purring chord that opens and closes like a mouth, playing cards fluttering in the spokes
  doron: (hi, r) => { const R = new Ring(1, SR); for (const [f, a] of [[80, 0.5], [120, 0.34], [160, 0.3], [201, 0.16], [240, 0.12]]) R.osc('saw', f, a * 0.6, r()); R.round((s) => s.bands([[(t) => 480 + 260 * Math.sin(6.2832 * 3 * t), 2.6, 1], [(t) => 1150 + 480 * Math.sin(6.2832 * 3 * t + 1), 3.4, hi ? 0.7 : 0.3]], 0.25)); for (let i = 0; i < 32; i++) R.put(puff(r, SR, 0.012, 2500, 1, (hi ? 0.5 : 0.28) * (i % 2 ? 1 : 0.6)), i / 32); return R.round((s) => s.lp(hi ? 4600 : 2200)); },
  // Acorn: clockwork — ratchet, tiny wooden wheels, a spring that hums
  popo: (hi, r) => { const R = strokes(1.0, 30, [1, 1.06], 0.05, r, (R, t, v, i) => { R.grain(t, 0.03, pipe(i % 2 ? 1180 : 1420, 0.022, 0.7 * v)); R.grain(t, 0.02, pipe(2700, 0.01, 0.3 * v)); R.grain(t, 0.05, pipe(330, 0.04, 0.5 * v)); if (hi) R.grain(t + 0.016, 0.02, pipe(1900, 0.014, 0.35 * v)); }); return R.osc('tri', 165, hi ? 0.24 : 0.12).osc('saw', 330, hi ? 0.1 : 0.03, 0.3).round((s) => s.lp(hi ? 5200 : 3200)); },
  // Rock Roller: a steam engine — four chuffs a turn, every fourth the strongest, the boiler rumbling below
  goro: (hi, r) => { const R = new Ring(1.0, SR); for (let i = 0; i < 8; i++) { const v = i % 4 === 0 ? 1 : 0.66 + 0.1 * r(); R.put(new Sig(0.13, SR).noise(1, r).bands([[430, 1.1, 1], [1100, 1, hi ? 0.8 : 0.35], [2600, 1, hi ? 0.35 : 0.08]]).amp((t) => smooth(0, 0.012, t) * fall(t, 0.13)), i / 8, 2.4 * v); R.grain(i / 8, 0.1, pipe(66, 0.09, 0.9 * v)); R.grain(i / 8 + 0.06, 0.02, pipe(860, 0.012, 0.16)); } return R.osc('sin', 52, 0.18).round((s) => s.drive(1.5).lp(hi ? 4200 : 1500)); },
};
const noiseLoop = (sec, r, fn, sr = SR) => both(() => { const s = wash(sec + 0.4, r, sr); fn(s); return s.loop(0.4); });
const slow = (r, a, b) => { const p = [r(), r(), r()].map((x) => x * 6.28), w = [0.31 + r() * 0.2, 0.73 + r() * 0.3, 1.37 + r() * 0.5]; return (t) => lerp(a, b, 0.5 + (Math.sin(w[0] * t + p[0]) + 0.6 * Math.sin(w[1] * t + p[1]) + 0.4 * Math.sin(w[2] * t + p[2])) / 4); };
const L = (lv, make) => ({ lv, make });

export const LOOPS = {
  // ---- wheels on the ground
  roll: L(0.12, (r) => wash(2.3, r).bands([[260, 0.8, 1], [900, 0.9, 0.4], [1900, 1, 0.14]]).loop(0.3)),
  rollRough: L(0.13, (r) => { const R = new Ring(2, SR).put(wash(2, r).loop(0.001).bands([[320, 0.9, 1], [1100, 1, 0.4]]), 0, 0.5); for (let i = 0; i < 90; i++) R.put(puff(r, SR, 0.02, 700 + r() * 1500, 1.2, 0.5 + r()), r() * 2); return R; }),
  rollGravel: L(0.15, (r) => { const R = new Ring(2, SR).put(wash(2, r).loop(0.001).bp(500, 0.6), 0, 0.5); for (let i = 0; i < 420; i++) R.put(puff(r, SR, 0.008 + r() * 0.012, 1100 + r() * 3600, 1.4, 0.4 + r() * 1.1), r() * 2); return R; }),
  rollGrass: L(0.12, (r) => wash(2.3, r).bands([[420, 0.8, 1], [2600, 0.7, 0.5]]).amp(slow(r, 0.7, 1.15)).loop(0.3)),
  rollWood: L(0.15, (r) => { const R = new Ring(1, SR).put(wash(1, r).loop(0.001).bp(300, 0.8), 0, 0.35); for (let i = 0; i < 12; i++) { const v = 0.7 + r() * 0.4; R.grain(i / 12, 0.09, pipe(148 + r() * 30, 0.08, v)); R.grain(i / 12, 0.05, pipe(330 + r() * 60, 0.05, 0.5 * v)); R.grain(i / 12 + 0.012, 0.03, pipe(690, 0.02, 0.25 * v)); } return R; }),
  rollWater: L(0.15, (r) => { const R = new Ring(2, SR).put(wash(2, r).loop(0.001).bands([[1200, 0.6, 1], [3400, 0.7, 0.6]]), 0, 0.6); for (let i = 0; i < 40; i++) { const g = 380 + r() * 900; R.grain(r() * 2, 0.05, (x) => 0.35 * Math.sin(6.2832 * (g * x + g * 8 * x * x)) * fall(x, 0.045) * Math.min(1, x * 600)); } return R; }),
  rollGlass: L(0.1, (r) => { const R = new Ring(2, SR).put(wash(2, r).loop(0.001).bands([[1500, 2, 1], [3100, 3, 0.5]]), 0, 0.5); for (const f of [392, 588, 785]) R.osc('sin', f, 0.12, r()); return R; }),
  curb: L(0.17, (r) => { const R = new Ring(1, SR); for (let i = 0; i < 24; i++) { R.grain(i / 24, 0.04, pipe(i % 2 ? 132 : 118, 0.035, 1)); R.put(puff(r, SR, 0.015, 800, 0.9, 0.5), i / 24); } return R; }),
  // ---- drifting: rubber that sings, or whatever the ground does instead
  skid: L(0.13, (r) => { const s = wash(2.4, r), f = slow(r, 980, 1190); return s.bands([[f, 14, 1], [(t) => f(t) * 1.52, 13, 0.55], [(t) => f(t) * 2.31, 9, 0.22], [420, 1, 0.12]]).amp((t) => 0.72 + 0.28 * Math.sin(172 * t + 2 * Math.sin(23 * t))).loop(0.3); }),
  skidSoft: L(0.14, (r) => { const R = new Ring(2, SR).put(wash(2, r).loop(0.001).bands([[700, 0.8, 1], [2300, 0.8, 0.6]]), 0, 0.8); for (let i = 0; i < 240; i++) R.put(puff(r, SR, 0.012, 900 + r() * 2600, 1.2, 0.5 + r() * 0.7), r() * 2); return R; }),
  // the charge under it: a hum that steps up a third, a fifth, and starts to shimmer (rate and level are set by the state)
  charge: L(0.11, (r) => { const R = new Ring(1, SR); for (const [f, a] of [[247, 0.8], [248, 0.6], [494, 0.45], [741, 0.2], [988, 0.14]]) R.osc('tri', f, a, r()); for (let i = 0; i < 26; i++) R.put(puff(r, SR, 0.006, 3500 + r() * 2500, 1, 0.5 * r()), r()); return R; }),
  chargeMax: L(0.12, (r) => both(() => { const R = new Ring(1, SR); for (const [f, a] of [[494, 0.6], [622, 0.45], [740, 0.45], [988, 0.4], [1480, 0.2]]) R.osc('tri', f + (r() > 0.5 ? 1 : 0), a, r()); for (let k = 0; k < 2; k++) R.amp(1); const d = R.d; for (let i = 0; i < d.length; i++) d[i] *= 0.62 + 0.38 * Math.sin(6.2832 * 14 * i / SR); for (let i = 0; i < 50; i++) R.grain(r(), 0.05, pipe(2900 + r() * 3300, 0.04, 0.12)); return R; })),
  jet: L(0.18, (r) => noiseLoop(2, r, (s) => s.bands([[210, 0.8, 1], [900, 0.8, 0.55], [2600, 0.8, 0.3]]).amp((t) => 0.84 + 0.16 * Math.sin(151 * t + 3 * Math.sin(37 * t))))),
  wind: L(0.13, (r) => noiseLoop(4, r, (s) => s.bands([[(t) => 520 + 160 * Math.sin(1.57 * t), 0.9, 1], [1700, 0.8, 0.25]]).amp(slow(r, 0.7, 1.1)))),
  slip: L(0.12, (r) => noiseLoop(2, r, (s) => s.bands([[1300, 2.5, 1], [2600, 3, 0.6]]).amp((t) => 0.7 + 0.3 * Math.sin(6.2832 * 6 * t)))),
  // things that fly at you
  flyBubble: L(0.13, (r) => { const R = new Ring(1, SR); for (let i = 0; i < 9; i++) { const f = 240 + (i % 3) * 60; R.grain(i / 9, 0.11, (t) => Math.sin(6.2832 * (f * t + f * 2.4 * t * t)) * Math.sin(Math.PI * clamp(t / 0.1)) ** 0.8); } return R; }),
  flyHoming: L(0.13, (r) => { const R = new Ring(1, SR).osc('saw', 176, 0.5).osc('saw', 178, 0.4, 0.3).osc('sin', 1056, 0.2); const d = R.d; for (let i = 0; i < d.length; i++) d[i] *= 0.6 + 0.4 * Math.sin(6.2832 * 41 * i / SR); for (let i = 0; i < 6; i++) R.grain(i / 6, 0.12, pipe([2093, 2637, 3136][i % 3], 0.12, 0.16)); return R.round((s) => s.lp(3600)); }),
  flyMeteor: L(0.15, (r) => noiseLoop(2, r, (s) => s.bands([[300, 0.7, 1], [1400, 0.8, 0.5]]).osc('sin', 1760, (t) => 0.05 + 0.04 * Math.sin(25 * t)))),
  steam: L(0.13, (r) => MOTOR.goro(1, r)),
  // the train of the bamboo-railway country: axles over joints, the diesel far in front
  train: L(0.17, (r) => { const R = new Ring(2, SR).put(wash(2, r).loop(0.001).bands([[120, 0.8, 1], [420, 0.8, 0.5]]), 0, 0.5); for (const t of [0, 0.13, 0.52, 0.65, 1, 1.13, 1.52, 1.65]) { R.grain(t, 0.1, pipe(92, 0.1, 1.4)); R.grain(t, 0.05, pipe(610, 0.04, 0.34)); R.grain(t, 0.03, pipe(1480, 0.03, 0.2)); } return R; }),

  // ---- the air of the courses (stereo, long)
  airWind: L(0.1, (r) => noiseLoop(8, r, (s) => s.lp(slow(r, 260, 1150), 0.8).amp(slow(r, 0.45, 1.2)), 22050)),
  airLeaves: L(0.09, (r) => noiseLoop(7, r, (s) => s.bands([[2300, 0.6, 1], [4600, 0.7, 0.6], [420, 0.7, 0.35]]).amp(slow(r, 0.3, 1.2)))),
  airWater: L(0.09, (r) => both(() => { const R = new Ring(6, SR).put(wash(6, r).loop(0.001).bands([[700, 0.6, 1], [2400, 0.6, 0.45]]), 0, 0.4); for (let i = 0; i < 130; i++) { const g = 330 + r() * 1100, l = 0.03 + r() * 0.06; R.grain(r() * 6, l, (x) => 0.3 * Math.sin(6.2832 * (g * x + g * 5 * x * x)) * Math.sin(Math.PI * x / l)); } return R; })),
  airFalls: L(0.1, (r) => noiseLoop(5, r, (s) => s.bands([[260, 0.5, 1], [1100, 0.5, 0.8], [3300, 0.6, 0.4]]).amp(slow(r, 0.85, 1.1)))),
  airDeep: L(0.11, (r) => noiseLoop(8, r, (s) => { s.lp(slow(r, 180, 420), 1.4).amp(slow(r, 0.6, 1.2)); for (const f of [55, 82.5, 110]) s.osc('sin', f, 0.05, r()); }, 22050)),
  airNight: L(0.07, (r) => both((c) => { const R = new Ring(6, SR); for (const [f, rate, on, a] of [[4300, 27, 0.55, 0.3], [3650, 21, 0.7, 0.24], [5100, 33, 0.4, 0.16]]) { const p = r() * 6, w = Math.round(f + (c ? 23 : 0)), n = Math.round(6 / 1.5); R.osc('sin', w, (t) => { const g = (t * n / 6 + p) % 1; return a * (g < on ? Math.sin(Math.PI * g / on) ** 0.4 : 0) * Math.max(0, Math.sin(6.2832 * rate * t)) ** 1.5; }); } return R; })),
  airCicada: L(0.055, (r) => both((c) => { const s = wash(6.4, r).bands([[4700, 7, 1], [6100, 8, 0.6]]).amp((t) => (0.35 + 0.65 * Math.sin(Math.PI * ((t / 6 + 0.3 * c) % 1)) ** 2) * (0.55 + 0.45 * Math.sin(6.2832 * 62 * t))); return s.loop(0.4); })),
  airTown: L(0.1, (r) => both(() => { const s = wash(8.4, r, 22050).bands([[180, 0.6, 1], [620, 0.8, 0.5], [1500, 1, 0.16]]).amp(slow(r, 0.7, 1.15)); for (let i = 0; i < 40; i++) { const f = 130 + r() * 170, at = r() * 7.6, l = 0.12 + r() * 0.2; s.add(new Sig(l, 22050).osc('saw', (t) => f * (1 + 0.14 * Math.sin(9 * t)), 0.5).bands([[420 + r() * 500, 3, 1], [1300 + r() * 600, 4, 0.5]]).amp((t) => Math.sin(Math.PI * t / l)), at, 0.10); } return s.loop(0.4); })),
  airSpace: L(0.1, (r) => both((c) => { const s = wash(8.4, r, 22050).bp(slow(r, 220, 520), 3).amp(0.5); for (const [f, a] of [[55, 0.22], [82.4, 0.16], [110.3, 0.1], [164.8, 0.05]]) s.osc('sin', (t) => f * (1 + 0.004 * Math.sin(0.7 * t + c)), a, r()); return s.amp(slow(r, 0.7, 1.1)).loop(0.4); })),
  airSoft: L(0.08, (r) => noiseLoop(8, r, (s) => { s.bands([[(t) => 760 + 240 * Math.sin(0.785 * t), 1.6, 1], [2100, 1, 0.12]]).amp(slow(r, 0.3, 1.1)); }, 22050)),
  crowd: L(0.12, (r) => both(() => { const S = new Ring(4, 22050).put(wash(4, r, 22050).loop(0.001).bands([[700, 0.8, 1], [1500, 1, 0.5]]), 0, 0.22); for (let i = 0; i < 70; i++) { const f = 160 + r() * 330, l = 0.25 + r() * 0.5, u = 0.8 + r() * 0.5; S.put(new Sig(l, 22050).osc('saw', (t) => f * lerp(1, u, t / l), 0.3).bands([[600 + r() * 400, 3.5, 1], [1200 + r() * 500, 4, 0.7], [2700, 5, 0.25]]).amp((t) => Math.sin(Math.PI * clamp(t / l)) ** 0.7), r() * 4, 0.5); } return S; })),
};
for (const id of Object.keys(MOTOR)) { LOOPS[`${id}.lo`] = L(0.16, (r) => MOTOR[id](0, r)); LOOPS[`${id}.hi`] = L(0.18, (r) => MOTOR[id](1, r)); }
