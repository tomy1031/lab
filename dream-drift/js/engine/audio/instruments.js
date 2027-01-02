// engine/audio/instruments.js — the orchestra. Every instrument is a recipe that is played into a few sample notes ("zones")
// when a course needs it: nothing is recorded, nothing is downloaded. The sequencer re-pitches the nearest zone.
//   z zones (midi) · s seconds · sr sample rate · rel release after note-off · loop [from, to] seconds that may repeat
//   make(f, note, rnd, sr) → Sig | [left, right]
import { Sig, clamp, fall, lerp, smooth } from './dsp.js';

const Z = (a, b, step = 5) => { const o = []; for (let m = a; m <= b; m += step) o.push(m); return o; };
const vib = (f, rate, depth, from = 0.25, grow = 0.4) => (t) => f * (1 + depth * smooth(from, from + grow, t) * Math.sin(6.2832 * rate * t));
const one = (s, sr, make, o = {}) => ({ z: [60], fixed: true, s, sr, rel: 0.05, make, ...o });
const click = (S, rnd, a, f, q, ms) => S.add(new Sig(ms / 250, S.sr).noise(1, rnd).bp(f, q).perc(0.0004, ms / 1000 * 3), 0, a);
// a soft double: the same sound a little late and detuned on the other side
const wide = (s, cents = 6, late = 0.009) => { const r = s.copy().warp(2 ** (cents / 1200)), o = new Sig(0, s.sr, new Float32Array(s.n)); return [s, o.add(r, late, 0.95)]; };

// several saws side by side, left and right different: the base of strings, brass and pads
function ensemble(f, sec, sr, rnd, { n = 3, cents = 9, shape = 'saw', wob = 0.0016, width = 0.5 } = {}) {
  return [0, 1].map((ch) => {
    const S = new Sig(sec, sr);
    for (let i = 0; i < n; i++) { const c = 2 ** ((lerp(-cents, cents, n > 1 ? i / (n - 1) : 0.5) + (rnd() - 0.5) * 5 + (ch ? 2 : -2)) / 1200), r = 4 + rnd() * 2.2, p = rnd() * 6; S.osc(shape, (t) => f * c * (1 + wob * Math.sin(r * t + p)), 1 / n, rnd(), width); }
    return S;
  });
}
const both = (lr, fn) => lr.map((s, i) => fn(s, i));

export const INSTRUMENTS = {
  // ---- struck
  glock: { z: Z(76, 100, 6), s: 1.7, sr: 44100, rel: 0.4, make: (f, m, rnd, sr) => click(new Sig(1.7, sr).modes(f, [[1, 1, 1.7], [2.756, 0.34, 0.6], [5.404, 0.14, 0.22], [8.93, 0.05, 0.09], [1.002, 0.25, 1.2]]), rnd, 0.16, 6500, 0.8, 3) },
  celesta: { z: Z(60, 96, 7), s: 1.5, sr: 44100, rel: 0.25, make: (f, m, rnd, sr) => click(new Sig(1.5, sr).modes(f, [[1, 1, 1.3], [2, 0.12, 0.7], [3.01, 0.2, 0.45], [4.2, 0.1, 0.2], [6.9, 0.05, 0.1]]), rnd, 0.08, 2600, 0.8, 4).lp(7000) },
  musicbox: { z: Z(72, 96, 6), s: 1.3, sr: 44100, rel: 0.5, make: (f, m, rnd, sr) => click(new Sig(1.3, sr).modes(f, [[1, 1, 1.1], [2.003, 0.3, 0.8], [5.8, 0.18, 0.25], [6.27, 0.12, 0.2], [11.1, 0.05, 0.08]]), rnd, 0.12, 4200, 2, 3) },
  marimba: { z: Z(45, 87, 6), s: 1.1, sr: 32000, rel: 0.25, make: (f, m, rnd, sr) => { const k = 2 ** ((60 - m) / 28); return click(new Sig(1.1, sr).modes(f, [[1, 1, 0.95 * k], [3.93, 0.22, 0.24 * k], [9.6, 0.09, 0.07], [1.003, 0.3, 0.7 * k]]), rnd, 0.22, 900, 0.7, 7); } },
  vibes: { z: Z(55, 91, 6), s: 2.6, sr: 32000, rel: 0.35, make: (f, m, rnd, sr) => { const S = click(new Sig(2.6, sr).modes(f, [[1, 1, 2.8], [4, 0.2, 0.9], [10.2, 0.05, 0.15]]), rnd, 0.06, 1500, 0.7, 5), R = S.copy(); return [S.amp((t) => 1 + 0.22 * Math.sin(31 * t)), R.amp((t) => 1 - 0.22 * Math.sin(31 * t))]; } },
  // bamboo xylophone of the pinpeat and mahori ensembles (roneat ek): hard mallet, hollow trough below, short
  roneat: { z: Z(55, 91, 6), s: 0.8, sr: 44100, rel: 0.2, make: (f, m, rnd, sr) => { const k = 2 ** ((67 - m) / 34); return click(click(new Sig(0.8, sr).modes(f, [[1, 1, 0.62 * k], [2.83, 0.38, 0.2 * k], [5.47, 0.2, 0.085], [8.7, 0.09, 0.05], [1.996, 0.12, 0.3 * k]]), rnd, 0.42, 2600, 0.9, 6), rnd, 0.3, 720, 1.2, 14); } },
  // the lower one with soft mallets (roneat thung)
  roneatLow: { z: Z(40, 76, 6), s: 0.9, sr: 32000, rel: 0.2, make: (f, m, rnd, sr) => click(new Sig(0.9, sr).modes(f, [[1, 1, 0.75], [2.83, 0.24, 0.2], [5.4, 0.08, 0.07]]), rnd, 0.32, 520, 0.9, 12) },
  // circle of small bossed gongs (kong vong): round, humming, two almost equal tones that beat
  kong: { z: Z(48, 84, 6), s: 2.2, sr: 32000, rel: 0.5, make: (f, m, rnd, sr) => { const a = new Sig(2.2, sr).modes(f, [[1, 1, 2.0], [1.0045, 0.4, 1.7], [2.01, 0.42, 1.1], [2.74, 0.2, 0.55], [3.86, 0.1, 0.4], [5.12, 0.07, 0.2]]); click(a, rnd, 0.14, 700, 0.8, 9); return wide(a.amp((t) => Math.min(1, 0.35 + t / 0.006)), 4, 0.006); } },
  pan: { z: Z(53, 89, 5), s: 1.5, sr: 32000, rel: 0.2, make: (f, m, rnd, sr) => { // steel pan: the octave blooms a moment after the stroke
    const g = (t) => f * (1 + 0.006 * Math.exp(-t * 30)), S = new Sig(1.5, sr), sw = (d, t60) => (t) => Math.min(1, t / d) * fall(t, t60);
    S.osc('sin', g, sw(0.004, 1.25)).osc('sin', (t) => g(t) * 2.003, (t) => 0.75 * sw(0.018, 0.95)(t)).osc('sin', (t) => g(t) * 3.01, (t) => 0.3 * sw(0.012, 0.5)(t)).osc('sin', (t) => g(t) * 4.02, (t) => 0.2 * sw(0.02, 0.4)(t)).osc('sin', (t) => g(t) * 5.9, (t) => 0.07 * sw(0.004, 0.16)(t));
    return wide(click(S, rnd, 0.16, 1900, 1, 5).drive(1.2), 5, 0.007); } },
  tubular: { z: [60, 67, 74], s: 3, sr: 32000, rel: 0.8, make: (f, m, rnd, sr) => click(new Sig(3, sr).modes(f, [[1, 0.5, 3], [2, 1, 2.6], [3.01, 0.6, 2.0], [4.17, 0.45, 1.3], [5.43, 0.25, 0.9], [6.8, 0.12, 0.5]]), rnd, 0.12, 2600, 1, 5) },
  // ---- plucked
  pizz: { z: Z(48, 84, 6), s: 0.6, sr: 32000, rel: 0.1, make: (f, m, rnd, sr) => { const S = new Sig(0.6, sr); for (const c of [0.997, 1, 1.004]) S.pluck(f * c, { t60: 0.42, bright: 0.42, pos: 0.2, a: 0.5, at: rnd() * 0.006, rnd }); return S.peak(420, 1, 4).lp(5200).fade(0.001, 0.05); } },
  harp: { z: Z(48, 90, 6), s: 1.9, sr: 32000, rel: 0.5, make: (f, m, rnd, sr) => wide(new Sig(1.9, sr).pluck(f, { t60: 2.1, bright: 0.38, pos: 0.42, rnd }).lp(6000).fade(0.001, 0.2), 4, 0.008) },
  nylon: { z: Z(40, 76, 6), s: 1.5, sr: 32000, rel: 0.14, make: (f, m, rnd, sr) => new Sig(1.5, sr).pluck(f, { t60: 1.4, bright: 0.45, pos: 0.16, rnd }).peak(105, 1.4, 5).peak(215, 1.6, 4).lp(4800).fade(0.001, 0.2) },
  // long-necked lute (chapey): gut-like strings with a slight buzz against the high frets
  chapey: { z: Z(45, 81, 6), s: 1.1, sr: 32000, rel: 0.1, make: (f, m, rnd, sr) => { const S = new Sig(1.1, sr).pluck(f, { t60: 0.95, bright: 0.72, pos: 0.12, rnd }).pluck(f * 1.003, { t60: 0.8, bright: 0.7, pos: 0.13, a: 0.6, at: 0.004, rnd }); const z = S.copy().hp(1400).drive(4).amp((t) => 0.12 * fall(t, 0.5)); return S.peak(330, 1.2, 5).peak(900, 1.2, 3).add(z).lp(7500).fade(0.001, 0.1); } },
  twang: { z: Z(40, 82, 6), s: 1.6, sr: 32000, rel: 0.12, make: (f, m, rnd, sr) => { // sixties guitar through a small amplifier with tremolo and a spring
    const S = new Sig(1.6, sr).pluck(f, { t60: 1.7, bright: 0.8, pos: 0.09, rnd }).peak(2100, 1, 6).hp(110).drive(1.6).lp(5200); S.amp((t) => 1 - 0.22 * smooth(0.12, 0.3, t) * (0.5 + 0.5 * Math.sin(38 * t)));
    return [S.copy().taps([[0.031, 0.2], [0.057, 0.14], [0.093, 0.1]]).fade(0.001, 0.2), S.taps([[0.037, 0.2], [0.066, 0.14], [0.101, 0.1]]).fade(0.001, 0.2)]; } },
  ebass: { z: Z(28, 52, 6), s: 1.5, sr: 22050, rel: 0.06, make: (f, m, rnd, sr) => new Sig(1.5, sr).pluck(f, { t60: 1.9, bright: 0.3, pos: 0.22, rnd }).osc('sin', f, (t) => 0.55 * Math.min(1, t / 0.006) * fall(t, 1.6)).drive(1.7).peak(700, 0.9, 5).lp(3200).fade(0.001, 0.2) },
  upright: { z: Z(28, 55, 6), s: 1.1, sr: 22050, rel: 0.07, make: (f, m, rnd, sr) => click(new Sig(1.1, sr).pluck(f, { t60: 0.95, bright: 0.22, pos: 0.3, soft: 0.004, rnd }).osc('sin', f, (t) => 0.6 * Math.min(1, t / 0.012) * fall(t, 0.9)), rnd, 0.12, 900, 0.8, 9).peak(180, 1, 3).peak(620, 1, 5).drive(1.4).lp(2600).fade(0.001, 0.15) },
  // ---- blown and bowed
  flute: { z: Z(60, 90, 6), s: 3.2, sr: 32000, rel: 0.09, make: (f, m, rnd, sr) => { // bamboo flute (khloy): breathy start, vibrato that comes late
    const e = (t) => smooth(0, 0.055, t) * (1 + 0.07 * smooth(0.3, 0.7, t) * Math.sin(6.2832 * 5.1 * t)), F = vib(f, 5.1, 0.0052), hi = clamp(1.2 - (m - 60) / 40, 0.3, 1);
    const S = new Sig(3.2, sr).osc('sin', F, e).osc('sin', (t) => F(t) * 2, (t) => 0.32 * hi * e(t) ** 1.4).osc('sin', (t) => F(t) * 3, (t) => 0.15 * hi * e(t) ** 2).osc('sin', (t) => F(t) * 4, (t) => 0.05 * hi * e(t) ** 2);
    S.add(new Sig(3.2, sr).noise(1, rnd).bp(f * 2, 3).amp((t) => 0.10 * smooth(0, 0.02, t) + 0.5 * fall(t, 0.12))); return S.add(new Sig(3.2, sr).noise(1, rnd).bp(3300, 0.8).amp((t) => 0.028 * smooth(0, 0.03, t) + 0.1 * fall(t, 0.08))).fade(0.003, 0.1); } },
  clarinet: { z: Z(55, 91, 6), s: 3, sr: 32000, rel: 0.06, make: (f, m, rnd, sr) => { const F = vib(f, 5.2, 0.003, 0.35), S = new Sig(3, sr).harm(F, [[1, 1], [2, 0.05], [3, 0.42], [4, 0.05], [5, 0.24], [6, 0.05], [7, 0.12], [9, 0.07], [11, 0.03]], (t) => smooth(0, 0.035, t)); return S.add(new Sig(3, sr).noise(1, rnd).bp(1800, 0.7).amp((t) => 0.02 + 0.09 * fall(t, 0.08))).fade(0.002, 0.1); } },
  whistle: { z: Z(72, 96, 6), s: 2.4, sr: 32000, rel: 0.07, make: (f, m, rnd, sr) => { const F = vib(f, 5.8, 0.008, 0.16, 0.25); return new Sig(2.4, sr).osc('sin', (t) => F(t) * (1 - 0.03 * Math.exp(-t * 60)), (t) => smooth(0, 0.03, t)).osc('sin', (t) => F(t) * 2, 0.06).add(new Sig(2.4, sr).noise(1, rnd).bp(f, 6).amp(0.14)).fade(0.003, 0.1); } },
  // two-stringed fiddle (tro): silk-like, nasal, small coconut or wood body
  tro: { z: Z(55, 91, 6), s: 3.2, sr: 32000, rel: 0.07, make: (f, m, rnd, sr) => {
    const w = rnd() * 6, F = (t) => f * (1 - 0.028 * Math.exp(-t * 34)) * (1 + 0.0072 * smooth(0.16, 0.5, t) * Math.sin(6.2832 * 5.7 * t) + 0.0011 * Math.sin(17 * t + w) + 0.0008 * Math.sin(41 * t));
    const S = new Sig(3.2, sr).osc('saw', F, 0.75).osc('sq', F, 0.3, 0, 0.3).add(new Sig(3.2, sr).noise(1, rnd).bp(2600, 0.8), 0, 0.05);
    return S.bands([[520, 2.4, 1], [980, 3, 0.95], [1750, 3.2, 0.8], [2900, 3, 0.42], [f, 1.4, 0.55]], 0.10).lp(6200).amp((t) => smooth(0, 0.05, t) * (1 + 0.06 * Math.sin(6.2832 * 5.7 * t + 1) * smooth(0.2, 0.5, t))).fade(0.002, 0.1); } },
  brass: { z: Z(43, 79, 6), s: 2.6, sr: 32000, rel: 0.09, make: (f, m, rnd, sr) => both(ensemble(f, 2.6, sr, rnd, { n: 3, cents: 5, wob: 0.0012 }), (s) => { const c = (t) => Math.min(9000, f * (1.6 + 7 * smooth(0, 0.07, t) * (0.55 + 0.45 * Math.exp(-t * 5)))); return s.lp(c, 0.8).peak(1300, 1.1, 4).amp((t) => smooth(0, 0.035, t) * (0.82 + 0.18 * Math.exp(-t * 6))).fade(0.002, 0.15); }) },
  horn: { z: Z(41, 71, 6), s: 3, sr: 22050, rel: 0.16, make: (f, m, rnd, sr) => both(ensemble(f, 3, sr, rnd, { n: 2, cents: 4 }), (s) => s.lp((t) => f * (1.5 + 3 * smooth(0, 0.14, t)), 0.7).peak(430, 1, 3).amp((t) => smooth(0, 0.09, t)).fade(0.002, 0.2)) },
  tuba: { z: Z(28, 52, 6), s: 1.2, sr: 22050, rel: 0.06, make: (f, m, rnd, sr) => new Sig(1.2, sr).osc('saw', f, 0.8).osc('sin', f, 0.7).lp((t) => f * (2 + 5 * Math.exp(-t * 9)), 0.8).peak(430, 1, 6).amp((t) => smooth(0, 0.022, t) * (0.55 + 0.45 * Math.exp(-t * 6))).drive(1.5).fade(0.001, 0.1) },
  // ---- held chords
  strings: { z: Z(43, 91, 6), s: 4.4, sr: 32000, rel: 0.28, loop: [1.2, 4.2], make: (f, m, rnd, sr) => both(ensemble(f, 4.4, sr, rnd, { n: 4, cents: 11, wob: 0.0028 }), (s) => s.hp(120).peak(1100, 0.8, 3).lp(4600).amp((t) => smooth(0, 0.14, t))) },
  choir: { z: Z(48, 84, 6), s: 4.4, sr: 32000, rel: 0.4, loop: [1.2, 4.2], make: (f, m, rnd, sr) => both(ensemble(f, 4.4, sr, rnd, { n: 3, cents: 13, wob: 0.004, shape: 'sq', width: 0.28 }), (s) => s.add(new Sig(4.4, sr).noise(0.05, rnd)).bands([[620, 5, 1], [1060, 6, 0.75], [2500, 7, 0.28], [3300, 7, 0.16], [f, 2, 0.5]], 0.04).amp((t) => smooth(0, 0.24, t))) },
  pad: { z: Z(43, 79, 6), s: 5, sr: 22050, rel: 0.6, loop: [1.5, 4.8], make: (f, m, rnd, sr) => both(ensemble(f, 5, sr, rnd, { n: 3, cents: 9, wob: 0.002 }), (s) => s.lp((t) => 900 + 500 * Math.sin(1.9 * t), 0.9).osc('sin', f, 0.35, rnd()).amp((t) => smooth(0, 0.4, t))) },
  accordion: { z: Z(48, 84, 6), s: 2.4, sr: 32000, rel: 0.05, loop: [0.8, 2.2], make: (f, m, rnd, sr) => { const mk = (c) => new Sig(2.4, sr).osc('sq', f * 2 ** (c / 1200), 0.5, rnd(), 0.32).osc('saw', f * 2 ** (-c / 1200), 0.42, rnd()).osc('sq', f * 2, 0.12, rnd(), 0.4).peak(1500, 0.9, 5).peak(520, 1, 2).lp(5600).amp((t) => smooth(0, 0.028, t)); return [mk(7), mk(11)]; } },
  organ: { z: Z(48, 90, 6), s: 2.2, sr: 32000, rel: 0.03, loop: [0.7, 2.0], make: (f, m, rnd, sr) => { // small transistor organ of a sixties dance band
    const F = (t) => f * (1 + 0.0042 * Math.sin(6.2832 * 6.4 * t)), S = new Sig(2.2, sr).osc('sq', F, 0.55, 0, 0.5).osc('sq', (t) => F(t) * 2, 0.4, 0.1, 0.5).osc('saw', (t) => F(t) * 3, 0.16, 0.2).osc('sq', (t) => F(t) * 4, 0.16, 0.3, 0.5);
    return S.hp(220).peak(1900, 0.8, 5).lp(5200).amp((t) => smooth(0, 0.006, t)); } },
  epiano: { z: Z(48, 84, 6), s: 2.2, sr: 32000, rel: 0.14, make: (f, m, rnd, sr) => { const mk = (p) => { const S = new Sig(2.2, sr), d = S.d, w = 6.2832 * f / sr; for (let i = 0; i < d.length; i++) { const t = i / sr, I = 1.5 * fall(t, 1.1) + 0.25; d[i] = Math.sin(w * i + I * Math.sin(w * i)) * 0.9 + 0.16 * Math.sin(w * i * 14 + 0.4 * Math.sin(w * i)) * fall(t, 0.16); d[i] *= fall(t, 2.6) * (1 + 0.14 * Math.sin(26 * t + p)); } return S.lp(6500).fade(0.002, 0.2); }; return [mk(0), mk(3.14)]; } },
  // ---- synthesizers
  synbass: { z: Z(28, 52, 6), s: 0.9, sr: 32000, rel: 0.03, make: (f, m, rnd, sr) => new Sig(0.9, sr).osc('saw', f, 0.6).osc('saw', f * 1.006, 0.4, 0.4).osc('sq', f, 0.3, 0.2).lp((t) => 180 + f * 2 + 2600 * fall(t, 0.34), 1.6).osc('sin', f, 0.5).drive(1.8).amp((t) => smooth(0, 0.003, t) * lerp(0.75, 1, fall(t, 0.4))).fade(0.001, 0.08) },
  synlead: { z: Z(60, 90, 6), s: 2.6, sr: 44100, rel: 0.08, make: (f, m, rnd, sr) => both(ensemble(f, 2.6, sr, rnd, { n: 5, cents: 14, wob: 0.0008 }), (s) => s.osc('sq', vib(f, 5.6, 0.005, 0.2), 0.22, rnd(), 0.42).hp(260).lp((t) => 3400 + 4200 * Math.exp(-t * 7), 0.8).amp((t) => smooth(0, 0.008, t)).fade(0.001, 0.15)) },
  synpluck: { z: Z(52, 94, 6), s: 0.7, sr: 32000, rel: 0.05, make: (f, m, rnd, sr) => { const S = new Sig(0.7, sr).osc('saw', f, 0.55).osc('sq', f * 1.004, 0.4, 0.3, 0.35); return S.lp((t) => 500 + f + 6500 * fall(t, 0.3), 1.3).perc(0.002, 0.62).fade(0.001, 0.05); } },
  bellsyn: { z: Z(60, 96, 6), s: 2.2, sr: 44100, rel: 0.4, make: (f, m, rnd, sr) => { const mk = (c) => { const S = new Sig(2.2, sr), d = S.d, w = 6.2832 * f * c / sr; for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(w * i + 2.1 * fall(t, 0.9) * Math.sin(w * i * 3.5)) * fall(t, 1.9) + 0.4 * Math.sin(w * i * 2) * fall(t, 0.8); } return S.fade(0.002, 0.2); }; return [mk(0.9985), mk(1.0015)]; } },
  tomtom: { z: [38, 45, 52], s: 0.7, sr: 32000, rel: 0.2, make: (f, m, rnd, sr) => new Sig(0.7, sr).osc('sin', (t) => f * (1 + 0.7 * Math.exp(-t * 26)), (t) => fall(t, 0.6)).add(new Sig(0.7, sr).noise(0.5, rnd).bp(900, 0.7).perc(0.001, 0.09)).drive(1.3) },
  timpani: { z: [38, 43, 48, 53], s: 1.8, sr: 22050, rel: 0.5, make: (f, m, rnd, sr) => new Sig(1.8, sr).modes(f, [[1, 1, 1.7], [1.504, 0.6, 1.3], [1.99, 0.4, 1.0], [2.44, 0.25, 0.7], [0.85, 0.3, 0.4]]).add(new Sig(1.8, sr).noise(0.8, rnd).lp(500).perc(0.002, 0.12)).drive(1.2) },

  // ---- drum kits (one sample each)
  kick: one(0.42, 32000, (f, m, rnd, sr) => new Sig(0.42, sr).osc('sin', (t) => 47 + 130 * Math.exp(-t * 42) + 420 * Math.exp(-t * 260), (t) => fall(t, 0.38)).add(new Sig(0.42, sr).noise(1, rnd).bp(3200, 0.8).perc(0.0004, 0.02), 0, 0.4).drive(1.8).fade(0.0005, 0.05)),
  kickSoft: one(0.4, 22050, (f, m, rnd, sr) => new Sig(0.4, sr).osc('sin', (t) => 52 + 70 * Math.exp(-t * 34), (t) => fall(t, 0.34)).add(new Sig(0.4, sr).noise(1, rnd).lp(900).perc(0.001, 0.05), 0, 0.5).drive(1.4).fade(0.0005, 0.05)),
  kickBig: one(0.5, 32000, (f, m, rnd, sr) => new Sig(0.5, sr).osc('sin', (t) => 50 + 190 * Math.exp(-t * 38) + 900 * Math.exp(-t * 320), (t) => fall(t, 0.46)).drive(2.6).add(new Sig(0.5, sr).noise(1, rnd).hp(2500).perc(0.0003, 0.016), 0, 0.35).fade(0.0005, 0.05)),
  snare: one(0.36, 44100, (f, m, rnd, sr) => { const mk = () => new Sig(0.36, sr).modes(186, [[1, 0.7, 0.16], [1.78, 0.45, 0.11], [2.5, 0.2, 0.07]]).add(new Sig(0.36, sr).noise(1, rnd).hp(1100).peak(4200, 0.7, 5).perc(0.0006, 0.24), 0, 0.42).drive(1.5).fade(0.0005, 0.05); return [mk(), mk()]; }),
  snareBig: one(0.6, 44100, (f, m, rnd, sr) => { const mk = () => new Sig(0.6, sr).modes(172, [[1, 0.9, 0.2], [1.6, 0.5, 0.13]]).add(new Sig(0.6, sr).noise(1, rnd).hp(700).peak(2600, 0.6, 4).amp((t) => (t < 0.13 ? 1 : 0.4) * fall(t, 0.42)), 0, 0.5).drive(2.2).fade(0.0005, 0.1); return [mk(), mk()]; }),
  brush: one(0.24, 44100, (f, m, rnd, sr) => new Sig(0.24, sr).noise(1, rnd).bp(3600, 0.5).amp((t) => smooth(0, 0.012, t) * fall(t, 0.2)).fade(0.001, 0.04)),
  rim: one(0.12, 44100, (f, m, rnd, sr) => click(new Sig(0.12, sr).modes(1, [[820, 0.7, 0.05], [1720, 0.8, 0.04], [2900, 0.4, 0.025]]), rnd, 0.3, 4000, 0.8, 2)),
  clap: one(0.34, 44100, (f, m, rnd, sr) => { const mk = () => { const S = new Sig(0.34, sr); for (const [t, a, e] of [[0, 0.8, 0.02], [0.011, 0.9, 0.02], [0.021 + rnd() * 0.004, 1, 0.24]]) S.add(new Sig(0.3, sr).noise(1, rnd).perc(0.0006, e), t, a); return S.bp(1500, 0.9).fade(0.0005, 0.05); }; return [mk(), mk()]; }),
  hat: one(0.09, 44100, (f, m, rnd, sr) => metal(0.09, sr, rnd, 0.055, 7200)),
  hatOpen: one(0.42, 44100, (f, m, rnd, sr) => metal(0.42, sr, rnd, 0.38, 6400)),
  crash: one(2.2, 44100, (f, m, rnd, sr) => [0, 1].map(() => metal(2.2, sr, rnd, 1.9, 3200, 0.004).add(new Sig(2.2, sr).noise(1, rnd).hp(4800).perc(0.002, 1.5), 0, 0.5))),
  ride: one(1.2, 44100, (f, m, rnd, sr) => metal(1.2, sr, rnd, 1.0, 4200).amp(0.5).modes(1, [[3300, 0.5, 0.9], [4710, 0.35, 0.7], [5930, 0.25, 0.5], [7480, 0.2, 0.4]])),
  swell: one(1.6, 44100, (f, m, rnd, sr) => [0, 1].map(() => metal(1.6, sr, rnd, 9, 3000).add(new Sig(1.6, sr).noise(1, rnd).hp(4000), 0, 0.5).amp((t) => (t / 1.5) ** 2.6 * clamp((1.6 - t) / 0.08)))),
  shaker: one(0.1, 44100, (f, m, rnd, sr) => new Sig(0.1, sr).noise(1, rnd).bp(6200, 1.1).amp((t) => smooth(0, 0.022, t) * fall(t - 0.02, 0.07))),
  tamb: one(0.28, 44100, (f, m, rnd, sr) => new Sig(0.28, sr).modes(1, [[5210, 0.3, 0.2], [6870, 0.3, 0.17], [8130, 0.3, 0.2], [9420, 0.2, 0.14]]).add(new Sig(0.28, sr).noise(1, rnd).hp(6000).amp((t) => fall(t, 0.17) * (0.6 + 0.4 * Math.sin(210 * t))), 0, 0.5)),
  sleigh: one(0.3, 44100, (f, m, rnd, sr) => { const S = new Sig(0.3, sr); for (let i = 0; i < 9; i++) S.modes(1, [[5200 + rnd() * 3600, 0.3, 0.12 + rnd() * 0.1], [8200 + rnd() * 3000, 0.2, 0.1]], 1, rnd() * 0.035); return S.fade(0.001, 0.05); }),
  triangle: one(1.6, 44100, (f, m, rnd, sr) => new Sig(1.6, sr).modes(1, [[3960, 0.5, 1.5], [5320, 0.4, 1.7], [6810, 0.35, 1.2], [9240, 0.25, 0.8], [3972, 0.3, 1.3]])),
  cowbell: one(0.3, 44100, (f, m, rnd, sr) => new Sig(0.3, sr).osc('sq', 562, 0.5).osc('sq', 845, 0.5).bp(1300, 1.1).perc(0.001, 0.24).fade(0.0005, 0.05)),
  wood: one(0.14, 44100, (f, m, rnd, sr) => click(new Sig(0.14, sr).modes(1, [[930, 1, 0.075], [2210, 0.4, 0.035]]), rnd, 0.2, 2500, 1, 2)),
  woodHi: one(0.12, 44100, (f, m, rnd, sr) => click(new Sig(0.12, sr).modes(1, [[1390, 1, 0.06], [3180, 0.4, 0.03]]), rnd, 0.2, 3500, 1, 2)),
  conga: one(0.5, 32000, (f, m, rnd, sr) => skin(0.5, sr, rnd, 176, 0.42, 0.18, 900)),
  congaHi: one(0.35, 32000, (f, m, rnd, sr) => skin(0.35, sr, rnd, 262, 0.24, 0.3, 1500)),
  bongo: one(0.25, 32000, (f, m, rnd, sr) => skin(0.25, sr, rnd, 395, 0.16, 0.3, 2200)),
  // hand drums (skor): deep open stroke, middle stroke, slap
  skor: one(0.8, 32000, (f, m, rnd, sr) => skin(0.8, sr, rnd, 84, 0.72, 0.3, 420, 0.3)),
  skorMid: one(0.45, 32000, (f, m, rnd, sr) => skin(0.45, sr, rnd, 148, 0.34, 0.3, 800, 0.22)),
  skorSlap: one(0.24, 44100, (f, m, rnd, sr) => skin(0.24, sr, rnd, 315, 0.1, 0.9, 2100, 0.1)),
  // finger cymbals (ching): the open and the closed stroke
  ching: one(1.7, 44100, (f, m, rnd, sr) => click(new Sig(1.7, sr).modes(1, [[2380, 0.8, 1.6], [2397, 0.6, 1.5], [5150, 0.5, 0.9], [5230, 0.3, 0.8], [8460, 0.25, 0.45], [11300, 0.12, 0.25]]), rnd, 0.1, 7000, 0.8, 2)),
  chap: one(0.16, 44100, (f, m, rnd, sr) => click(new Sig(0.16, sr).modes(1, [[2310, 0.6, 0.07], [3870, 0.5, 0.05], [5480, 0.5, 0.05], [8700, 0.3, 0.035]]), rnd, 0.5, 6000, 0.6, 5)),
  gong: one(4.5, 22050, (f, m, rnd, sr) => wide(new Sig(4.5, sr).modes(92, [[1, 1, 5], [1.006, 0.6, 4.4], [1.98, 0.5, 3.4], [2.43, 0.35, 2.4], [3.02, 0.3, 2], [4.17, 0.2, 1.4], [5.6, 0.12, 0.9]]).amp((t) => 0.3 + 0.7 * smooth(0, 0.03, t)).add(new Sig(4.5, sr).noise(1, rnd).lp(300).perc(0.004, 0.2), 0, 0.5).fade(0.002, 0.4), 3, 0.011)),
};
function metal(sec, sr, rnd, t60, cut, att = 0.0006) {
  const S = new Sig(sec, sr); for (const r of [2, 3.0, 4.16, 5.43, 6.79, 8.21]) S.osc('sq', 205.3 * r * (1 + rnd() * 0.004) * 1.7, 0.16, rnd());
  return S.noise(0.5, rnd).hp(cut, 0.8).hp(cut * 0.8, 0.7).perc(att, t60).fade(0.0003, 0.02);
}
function skin(sec, sr, rnd, f, t60, slap, nf, bend = 0.16) {
  return new Sig(sec, sr).osc('sin', (t) => f * (1 + bend * Math.exp(-t * 32)), (t) => fall(t, t60)).modes(f, [[1.59, 0.42, t60 * 0.5], [2.14, 0.24, t60 * 0.35], [2.65, 0.16, t60 * 0.28]])
    .add(new Sig(sec, sr).noise(1, rnd).bp(nf, 0.7).perc(0.0006, 0.05 + t60 * 0.08), 0, slap * 2.2).drive(1.25).fade(0.0005, 0.03);
}
