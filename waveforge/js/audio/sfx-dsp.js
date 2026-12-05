// js/audio/sfx-dsp.js — the small DSP kit behind the synthesised sound effects (pure: Node, workers, pages).
//
// js/audio/sfx.js holds the recipes; this file holds the blocks they are made of:
//   modes   exponentially decaying sine partials (two multiplies per sample): metal, glass, crystal, wood
//   chirp   a sine with a pitch glide: thumps, knocks, zaps, droplets
//   burst   band-passed noise with an exponential decay: cuts, clicks, air
//   sweep   noise through a resonant band-pass whose centre and level follow breakpoint curves: whooshes
//   grains  a cloud of tiny noise grains: crunch, debris, tinkle
//   crush   sample-and-hold + quantiser: the digital, broken colour
//   filters (biquad low / high / band-pass), a soft saturator, a small comb / all-pass room, and `finish`,
//   which sets the loudness (A-weighted), rounds the peak and cleans both edges.
//
// Rules of the kit: frequencies in Hz, times in seconds, everything in place on Float32Arrays, no allocation
// and no closure call per sample, noise from one seeded table (js/core/rng.js) so every render is identical.
// Levels are sample-rate independent: `amp` of a noise block is the RMS it has right after its onset, `amp`
// of a mode or a chirp is its peak.

import { makeRng, hashString } from '../core/rng.js';

const TAU = Math.PI * 2;
const LN1000 = Math.log(1000);          // exp(−LN1000 · t / T60) falls 60 dB in T60 seconds
const NOISE_LEN = 1 << 16;
const NOISE_MASK = NOISE_LEN - 1;

/** Loudness window of `finish` (seconds) and the hop of its sliding search. */
export const LOUD_WINDOW = 0.05;
const LOUD_HOP = 0.005;
/** The soft knee of `finish`: samples above KNEE are bent towards CEIL (never reached), so |x| < CEIL always. */
export const KNEE = 0.7;
export const CEIL = 0.89;

// ---------------------------------------------------------------------------------------------------------------
// Biquad sections (RBJ cookbook), as [b0, b1, b2, a1, a2] with a0 = 1. Frequencies are kept below Nyquist.
// ---------------------------------------------------------------------------------------------------------------
function fclamp(sr, f) { return Math.max(1, Math.min(f, 0.45 * sr)); }

/** 12 dB / octave low-pass. */
export function lowpass(sr, f, q = Math.SQRT1_2) {
  const w = TAU * fclamp(sr, f) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  return [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, -2 * c / a0, (1 - al) / a0];
}
/** 12 dB / octave high-pass. */
export function highpass(sr, f, q = Math.SQRT1_2) {
  const w = TAU * fclamp(sr, f) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  return [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, -2 * c / a0, (1 - al) / a0];
}
/** Band-pass with 0 dB gain at its centre; −3 dB width = f / q. */
export function bandpass(sr, f, q = 1) {
  const w = TAU * fclamp(sr, f) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  return [al / a0, 0, -al / a0, -2 * c / a0, (1 - al) / a0];
}

/** Run one biquad section over x[i0..i1) in place (transposed direct form II, state starts at rest). */
export function biquad(x, i0, i1, c) {
  const b0 = c[0], b1 = c[1], b2 = c[2], a1 = c[3], a2 = c[4];
  let z1 = 0, z2 = 0;
  for (let i = i0; i < i1; i++) {
    const v = x[i], y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    x[i] = y;
  }
}

/**
 * Fill t[0..n) with a breakpoint curve. pts is flat [seconds, value, seconds, value, …] in time order.
 * kind 0 = straight lines, 1 = smooth-step segments (soft edges), 2 = exponential segments (values > 0: pitch).
 * Before the first point the curve holds its first value, after the last one its last value.
 */
export function curve(t, n, sr, pts, kind = 0) {
  let i = 0;
  const m = pts.length;
  const first = pts[1];
  for (let k = 0; k + 3 < m; k += 2) {
    const va = pts[k + 1], vb = pts[k + 3];
    const ia = Math.round(pts[k] * sr), ib = Math.min(n, Math.round(pts[k + 2] * sr));
    while (i < ia && i < n) t[i++] = k === 0 ? first : va;
    const len = Math.max(1, ib - ia);
    if (kind === 2) {
      const ratio = Math.pow(vb / va, 1 / len);
      let v = va * Math.pow(ratio, i - ia);
      for (; i < ib; i++) { t[i] = v; v *= ratio; }
    } else if (kind === 1) {
      for (; i < ib; i++) { const x = (i - ia) / len; t[i] = va + (vb - va) * x * x * (3 - 2 * x); }
    } else {
      for (; i < ib; i++) t[i] = va + (vb - va) * (i - ia) / len;
    }
  }
  const last = pts[m - 1];
  while (i < n) t[i++] = last;
}

// The classic Schroeder delays (seconds): four parallel combs, two all-passes in series.
const ROOM_COMBS = [0.0297, 0.0371, 0.0411, 0.0437];
const ROOM_ALLPASS = [0.005, 0.0017];

/**
 * One render session at one sample rate: the noise table, scratch buffers and all building blocks.
 * Blocks ADD into `out` (so layers stack) unless their doc says otherwise.
 */
export class Dsp {
  /** @param {number} sr sample rate in Hz @param {number} [maxSeconds] longest sound that will be made */
  constructor(sr, maxSeconds = 2.5) {
    this.sr = sr;
    const rng = makeRng('waveforge-sfx-noise');
    /** Seeded white noise, uniform in [−1, 1): the only source of randomness in the samples. */
    this.noise = new Float32Array(NOISE_LEN);
    for (let i = 0; i < NOISE_LEN; i++) this.noise[i] = rng() * 2 - 1;
    this.np = 0;                       // read position in the noise table
    this.rng = rng;                    // per-sound generator for scores (grain times, shard pitches); see seed()
    const cap = Math.ceil(sr * maxSeconds) + 16;
    this.t1 = new Float32Array(cap);   // scratch: noise blocks, room combs
    this.t2 = new Float32Array(cap);   // scratch: curves, room
    this.t3 = new Float32Array(cap);   // scratch: curves, room
    this.t4 = new Float32Array(cap);   // scratch handed to recipes by tmp()
    this._blocks = new Float64Array(Math.ceil(maxSeconds / LOUD_HOP) + 16);
    // A-weighting as six one-pole sections (bilinear): high-pass 20.6 Hz ×2, 107.7 Hz, 737.9 Hz; low-pass 12194 Hz ×2
    const K = (f) => Math.PI * f / sr;
    const k1 = K(20.6), k2 = K(107.7), k3 = K(737.9), k4 = K(12194);
    this._aw = [1 / (1 + k1), (1 - k1) / (1 + k1), 1 / (1 + k2), (1 - k2) / (1 + k2), 1 / (1 + k3), (1 - k3) / (1 + k3), k4 / (1 + k4), (1 - k4) / (1 + k4)];
    // make the cascade 0 dB at 1 kHz
    const w = TAU * 1000 / sr, cw = Math.cos(w), sw = Math.sin(w);
    const hp = (a, b) => a * Math.hypot(1 - cw, sw) / Math.hypot(1 - b * cw, b * sw);
    const lp = (c, b) => c * Math.hypot(1 + cw, sw) / Math.hypot(1 - b * cw, b * sw);
    const A = this._aw;
    this._awGain = 1 / (hp(A[0], A[1]) ** 2 * hp(A[2], A[3]) * hp(A[4], A[5]) * lp(A[6], A[7]) ** 2);
  }

  /** Seconds → whole samples. */
  n(t) { return t <= 0 ? 0 : Math.round(t * this.sr); }

  /** Begin a sound: its noise and its random score depend only on its name, never on what was rendered before. */
  seed(name) {
    this.np = hashString('noise:' + name) & NOISE_MASK;
    this.rng = makeRng('sfx:' + name);
  }

  /** A zeroed scratch buffer of n samples for a recipe (valid until the next tmp() call). */
  tmp(n) { const t = this.t4.subarray(0, n); t.fill(0); return t; }

  // -------------------------------------------------------------------------------------------------------------
  // Pitched blocks
  // -------------------------------------------------------------------------------------------------------------

  /**
   * Add decaying sine partials: list = flat [freq Hz, amp, T60 s, …]. Each partial is amp·e^(−t/τ)·sin(2πft): it
   * starts at zero (no click) and reaches its first crest after a quarter period. `attack` > 0 gives a soft bloom
   * instead (envelope e^(−t/τ) − e^(−t/τa), still peaking at amp).
   * @param {Float32Array} out @param {number} at start (s) @param {number[]} list
   * @param {number} [gain] scales every amp @param {number} [fmul] scales every frequency
   * @param {number} [attack] rise time (s) @param {number} [tmul] scales every T60
   */
  modes(out, at, list, gain = 1, fmul = 1, attack = 0, tmul = 1) {
    const sr = this.sr, i0 = this.n(at), len = out.length;
    if (i0 >= len) return;
    for (let k = 0; k + 2 < list.length; k += 3) {
      const f = list[k] * fmul, t60 = list[k + 2] * tmul;
      let a = list[k + 1] * gain;
      if (f >= 0.45 * sr || a === 0) continue;
      const w = TAU * f / sr;
      if (attack > 0 && attack * 2.3 < t60) {
        const td = t60 / LN1000, ta = attack / 3;
        const tp = Math.log(td / ta) * ta * td / (td - ta);
        a /= Math.exp(-tp / td) - Math.exp(-tp / ta);
        resonate(out, i0, len, w, Math.exp(-1 / (ta * sr)), -a);
      }
      resonate(out, i0, len, w, Math.exp(-LN1000 / (t60 * sr)), a);
    }
  }

  /**
   * Add a sine whose pitch glides exponentially from f0 to f1 (time constant tauF) under an exponential decay.
   * The swept sister of a mode. `attack` > 0 rounds the start (1 − e^(−3t/attack)).
   */
  chirp(out, at, dur, f0, f1, tauF, amp, t60, attack = 0, phase = 0) {
    const sr = this.sr, i0 = this.n(at), n = Math.min(this.n(dur), out.length - i0);
    if (n <= 0) return;
    const top = 0.45 * sr;
    const w1 = TAU * Math.min(f1, top) / sr;
    let dw = TAU * Math.min(f0, top) / sr - w1;
    const kf = Math.exp(-1 / (tauF * sr)), ka = Math.exp(-LN1000 / (t60 * sr));
    const kr = attack > 0 ? Math.exp(-3 / (attack * sr)) : 0;
    let ph = phase, env = amp, rise = attack > 0 ? 1 : 0;
    for (let i = i0, e = i0 + n; i < e; i++) {
      out[i] += env * (1 - rise) * Math.sin(ph);
      ph += w1 + dw; if (ph > TAU) ph -= TAU;
      dw *= kf; env *= ka; rise *= kr;
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Noise blocks
  // -------------------------------------------------------------------------------------------------------------

  /** t[0..n) = white noise under an exponential decay (and an optional soft rise). Overwrites t. */
  fillNoise(t, n, t60 = 0, attack = 0) {
    const nz = this.noise, sr = this.sr;
    const p = this.np;
    const k = t60 > 0 ? Math.exp(-LN1000 / (t60 * sr)) : 1;
    const kr = attack > 0 ? Math.exp(-3 / (attack * sr)) : 0;
    let env = 1, rise = attack > 0 ? 1 : 0;
    for (let i = 0; i < n; i++) { t[i] = nz[(p + i) & NOISE_MASK] * env * (1 - rise); env *= k; rise *= kr; }
    this.np = (p + n + 7919) & NOISE_MASK;
  }

  /**
   * Add a burst of band-passed noise with an exponential decay: the transient of a cut, a click, a puff of air.
   * amp = RMS just after the onset; `sections` 2 gives steeper skirts (24 dB / octave in total).
   */
  burst(out, at, f, q, amp, t60, sections = 1, attack = 0) {
    const sr = this.sr, i0 = this.n(at);
    const n = Math.min(this.n(t60 * 1.25 + attack), out.length - i0);
    if (n <= 0) return;
    const t = this.t1;
    this.fillNoise(t, n, t60, attack);
    f = fclamp(sr, f);
    const c = bandpass(sr, f, q);
    biquad(t, 0, n, c);
    if (sections > 1) biquad(t, 0, n, c);
    const g = amp * Math.sqrt((sections > 1 ? 6 : 3) * q * sr / (Math.PI * f));
    for (let i = 0; i < n; i++) out[i0 + i] += t[i] * g;
  }

  /**
   * Add noise through a resonant band-pass whose centre follows fpts (flat [s, Hz, …], exponential segments) and
   * whose level follows apts (flat [s, level, …], smooth-step segments = soft edges). amp = RMS where the level
   * curve is 1, whatever the centre and q. `sections` 2 = two filters in series (airier band, steeper skirts).
   */
  sweep(out, at, dur, fpts, q, apts, amp, sections = 1) {
    const sr = this.sr, i0 = this.n(at), n = Math.min(this.n(dur), out.length - i0);
    if (n <= 0) return;
    const tf = this.t2, ta = this.t3, nz = this.noise;
    curve(tf, n, sr, fpts, 2);
    curve(ta, n, sr, apts, 1);
    const p = this.np, k = 1 / q, two = sections > 1;
    const norm = amp * Math.sqrt((two ? 6 : 3) * q * sr / Math.PI);
    let ic1 = 0, ic2 = 0, jc1 = 0, jc2 = 0;
    for (let b = 0; b < n; b += 8) {               // the filter is retuned every 8 samples (a zero-delay-feedback SVF)
      const f = fclamp(sr, tf[b]);
      const g = Math.tan(Math.PI * f / sr);
      const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
      const lev = norm / Math.sqrt(f);
      const e = Math.min(n, b + 8);
      for (let i = b; i < e; i++) {
        let x = nz[(p + i) & NOISE_MASK];
        let v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        x = v1 * k;
        if (two) {
          v3 = x - jc2; v1 = a1 * jc1 + a2 * v3; v2 = jc2 + a2 * jc1 + a3 * v3;
          jc1 = 2 * v1 - jc1; jc2 = 2 * v2 - jc2;
          x = v1 * k;
        }
        out[i0 + i] += x * ta[i] * lev;
      }
    }
    this.np = (p + n + 7919) & NOISE_MASK;
  }

  /**
   * Add a cloud of tiny band-passed noise grains: crackle, crunch, falling debris, tinkle. `count` grains start
   * inside `span` seconds, bunched towards the start (`bunch` ≥ 1; 1 = even), each about `glen` seconds long with
   * a sharp front; later grains are quieter (T60). The score comes from the sound's own seeded generator, in
   * seconds, so it is the same at every sample rate. amp ≈ RMS of a loud grain.
   */
  grains(out, at, span, count, glen, f, q, amp, t60, bunch = 2) {
    const sr = this.sr, rng = this.rng, nz = this.noise, t = this.t1;
    const i0 = this.n(at);
    const n = Math.min(this.n(span + glen * 1.5 + 0.004), out.length - i0);
    if (n <= 0) { for (let k = 0; k < count * 4; k++) rng(); return; }
    t.fill(0, 0, n);
    let p = this.np;
    for (let k = 0; k < count; k++) {
      const ts = span * Math.pow(rng(), bunch);
      const gl = Math.max(4, Math.round(glen * (0.5 + rng()) * sr));
      const a = (0.35 + 0.65 * rng()) * Math.exp(-LN1000 * ts / t60) * (rng() < 0.5 ? -1 : 1);
      const s = Math.round(ts * sr), e = Math.min(n, s + gl);
      for (let i = s; i < e; i++) { const x = 1 - (i - s) / gl; t[i] += nz[(p + i) & NOISE_MASK] * a * x * x; }
      p = (p + gl + 1237) & NOISE_MASK;
    }
    this.np = (p + 7919) & NOISE_MASK;
    f = fclamp(sr, f);
    biquad(t, 0, n, bandpass(sr, f, q));
    const g = amp * Math.sqrt(3 * q * sr / (Math.PI * f));
    for (let i = 0; i < n; i++) out[i0 + i] += t[i] * g;
  }

  /**
   * Add noise that fires in short pulses `rate` times a second under an exponential decay, band-passed: the
   * crackle of an electric arc (each half-wave of the mains strikes once). `duty` = lit fraction of a period.
   */
  arcs(out, at, dur, rate, duty, f, q, amp, t60) {
    const sr = this.sr, i0 = this.n(at), n = Math.min(this.n(dur), out.length - i0);
    if (n <= 0) return;
    const t = this.t1, nz = this.noise, p = this.np;
    const inc = rate / sr, k = Math.exp(-LN1000 / (t60 * sr));
    let ph = 0, env = 1;
    for (let i = 0; i < n; i++) {
      const x = ph < duty ? 1 - ph / duty : 0;          // a sharp strike that dies inside the lit part
      t[i] = nz[(p + i) & NOISE_MASK] * env * x * x;
      ph += inc; if (ph >= 1) ph -= 1;
      env *= k;
    }
    this.np = (p + n + 7919) & NOISE_MASK;
    f = fclamp(sr, f);
    biquad(t, 0, n, bandpass(sr, f, q));
    const g = amp * Math.sqrt(3 * q * sr / (Math.PI * f));
    for (let i = 0; i < n; i++) out[i0 + i] += t[i] * g;
  }

  // -------------------------------------------------------------------------------------------------------------
  // Shaping whole buffers (in place)
  // -------------------------------------------------------------------------------------------------------------

  /** High-pass buf (12 dB / octave per pass). */
  hp(buf, f, q = Math.SQRT1_2, passes = 1) { const c = highpass(this.sr, f, q); for (let k = 0; k < passes; k++) biquad(buf, 0, buf.length, c); }
  /** Low-pass buf (12 dB / octave per pass). */
  lp(buf, f, q = Math.SQRT1_2, passes = 1) { const c = lowpass(this.sr, f, q); for (let k = 0; k < passes; k++) biquad(buf, 0, buf.length, c); }
  /** Band-pass buf (0 dB at the centre). */
  bp(buf, f, q = 1) { biquad(buf, 0, buf.length, bandpass(this.sr, f, q)); }

  /** Multiply buf by a breakpoint curve (see `curve`): gates, swells, custom envelopes. */
  shape(buf, pts, kind = 0) {
    const n = buf.length, t = this.t2;
    curve(t, n, this.sr, pts, kind);
    for (let i = 0; i < n; i++) buf[i] *= t[i];
  }

  /** Odd, smooth saturation: tanh(drive·x) / drive — adds 3rd, 5th … harmonics (weight on small speakers), no DC. */
  sat(buf, drive) {
    const inv = 1 / drive;
    for (let i = 0, n = buf.length; i < n; i++) buf[i] = Math.tanh(buf[i] * drive) * inv;
  }

  /**
   * Sample-and-hold at `rate` Hz and quantise to `levels` steps between −1 and 1: the bit-crushed colour.
   * The hold clock is a phase accumulator, so the rate is the same at every sample rate.
   */
  crush(buf, rate, levels) {
    const inc = Math.min(1, rate / this.sr), half = (levels - 1) / 2;
    let ph = 1, v = 0;
    for (let i = 0, n = buf.length; i < n; i++) {
      ph += inc;
      if (ph >= 1) { ph -= 1; v = Math.round(Math.max(-1, Math.min(1, buf[i])) * half) / half; }
      buf[i] = v;
    }
  }

  /** out[at …] += src · gain. */
  mix(out, at, src, gain = 1) {
    const i0 = this.n(at), n = Math.min(src.length, out.length - i0);
    for (let i = 0; i < n; i++) out[i0 + i] += src[i] * gain;
  }

  /** out[at …] += src played backwards · gain: a decay turned into a swell. */
  mixReversed(out, at, src, gain = 1) {
    const i0 = this.n(at), m = src.length, n = Math.min(m, out.length - i0);
    for (let i = 0; i < n; i++) out[i0 + i] += src[m - 1 - i] * gain;
  }

  /**
   * Add a small room to buf: four damped feedback combs in parallel, two all-passes in series (Schroeder).
   * time = T60 of the tail (s), damp = low-pass inside the combs (Hz), pre = pre-delay (s). The dry sound stays.
   */
  room(buf, mix, time, damp = 5000, pre = 0.006) {
    const sr = this.sr, n = buf.length, acc = this.t1, cb = this.t2, ap = this.t3;
    acc.fill(0, 0, n);
    const kd = 1 - Math.exp(-TAU * Math.min(damp, 0.45 * sr) / sr);
    for (let c = 0; c < ROOM_COMBS.length; c++) {
      const dl = Math.max(1, Math.round(ROOM_COMBS[c] * sr));
      const g = Math.pow(10, -3 * ROOM_COMBS[c] / time);
      const m = Math.min(dl, n);
      for (let i = 0; i < m; i++) cb[i] = buf[i];
      let lpf = 0;
      for (let i = dl; i < n; i++) {
        lpf += kd * (cb[i - dl] - lpf);
        cb[i] = buf[i] + g * lpf;
        acc[i] += lpf;
      }
    }
    let x = acc, y = ap;
    for (let a = 0; a < ROOM_ALLPASS.length; a++) {
      const dl = Math.max(1, Math.round(ROOM_ALLPASS[a] * sr)), g = 0.7;
      const m = Math.min(dl, n);
      for (let i = 0; i < m; i++) y[i] = -g * x[i];
      for (let i = dl; i < n; i++) y[i] = -g * x[i] + x[i - dl] + g * y[i - dl];
      const s = x; x = y; y = s;
    }
    const pd = Math.round(pre * sr), wet = mix / ROOM_COMBS.length;
    for (let i = pd; i < n; i++) buf[i] += x[i - pd] * wet;
  }

  // -------------------------------------------------------------------------------------------------------------
  // Level and edges
  // -------------------------------------------------------------------------------------------------------------

  /**
   * Mean square of the A-weighted signal inside a LOUD_WINDOW (50 ms): the loudest such window of the sound, or
   * the first one when `first` is true (hits: their onset is their loudness). Sounds shorter than the window are
   * measured against the full window, as the ear integrates them.
   */
  loudness(buf, first = false) {
    const sr = this.sr, A = this._aw, blocks = this._blocks;
    const hop = Math.max(1, Math.round(LOUD_HOP * sr)), per = Math.round(LOUD_WINDOW / LOUD_HOP);
    const n = first ? Math.min(buf.length, hop * per) : buf.length;
    const a1 = A[0], b1 = A[1], a2 = A[2], b2 = A[3], a3 = A[4], b3 = A[5], c4 = A[6], b4 = A[7];
    let xa = 0, ya = 0, xb = 0, yb = 0, xc = 0, yc = 0, xd = 0, yd = 0, xe = 0, ye = 0, xf = 0, yf = 0;
    let acc = 0, nb = 0, cnt = 0;
    for (let i = 0; i < n; i++) {
      let x = buf[i], y;
      y = a1 * (x - xa) + b1 * ya; xa = x; ya = y; x = y;
      y = a1 * (x - xb) + b1 * yb; xb = x; yb = y; x = y;
      y = a2 * (x - xc) + b2 * yc; xc = x; yc = y; x = y;
      y = a3 * (x - xd) + b3 * yd; xd = x; yd = y; x = y;
      y = c4 * (x + xe) + b4 * ye; xe = x; ye = y; x = y;
      y = c4 * (x + xf) + b4 * yf; xf = x; yf = y;
      acc += y * y;
      if (++cnt === hop) { blocks[nb++] = acc; acc = 0; cnt = 0; }
    }
    if (cnt > 0) blocks[nb++] = acc;
    let run = 0, best = 0;
    for (let b = 0; b < nb; b++) {
      run += blocks[b];
      if (b >= per) run -= blocks[b - per];
      if (run > best) best = run;
    }
    return best * this._awGain * this._awGain / (hop * per);
  }

  /**
   * Finish a sound: scale it so that its loudest 50 ms (A-weighted RMS) sits at `level`, but never let the peak
   * pass `peak` before the knee; bend what is above KNEE softly under CEIL (rounds a rare overshoot instead of
   * clipping it); fade in over `fadeIn` and out over `fadeOut` seconds to exact zeros at both ends.
   * @returns {{ gain: number, peakIn: number }} what was applied (for the preview tool)
   */
  finish(buf, level, peak, fadeIn, fadeOut, first = false) {
    const n = buf.length, sr = this.sr;
    const ms = this.loudness(buf, first);
    let pk = 0;
    for (let i = 0; i < n; i++) { const a = buf[i] < 0 ? -buf[i] : buf[i]; if (a > pk) pk = a; }
    let g = ms > 0 ? level / Math.sqrt(ms) : 0;
    if (pk * g > peak) g = peak / pk;
    const W = CEIL - KNEE;
    for (let i = 0; i < n; i++) {
      let v = buf[i] * g;
      const a = v < 0 ? -v : v;
      if (a > KNEE) { const y = KNEE + W * Math.tanh((a - KNEE) / W); v = v < 0 ? -y : y; }
      buf[i] = v;
    }
    const ni = Math.min(n >> 1, Math.max(2, Math.round(fadeIn * sr)));
    for (let i = 0; i < ni; i++) buf[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / ni);
    const no = Math.min(n >> 1, Math.max(2, Math.round(fadeOut * sr)));
    for (let j = 0; j < no; j++) buf[n - 1 - j] *= 0.5 - 0.5 * Math.cos(Math.PI * j / no);
    return { gain: g, peakIn: pk };
  }
}

/** y[k] = a·r^k·sin(w·k), k ≥ 0, added from out[i0] until it is 84 dB down or the buffer ends. */
function resonate(out, i0, len, w, r, a) {
  const a1 = 2 * r * Math.cos(w), a2 = r * r;
  const e = Math.min(len, i0 + 1 + Math.ceil(-9.7 / Math.log(r)));
  let y1 = 0, y2 = -a * Math.sin(w) / r;             // y[0] = 0, y[−1]
  for (let i = i0 + 1; i < e; i++) {
    const y = a1 * y1 - a2 * y2;
    out[i] += y;
    y2 = y1; y1 = y;
  }
}
