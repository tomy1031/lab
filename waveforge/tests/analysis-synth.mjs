// tests/analysis-synth.mjs — a small test-signal synth with ground truth for the analysis tests (Node, pure JS).
// It renders 48 kHz stereo "songs" (drum machine, bass, pads, plucks, a sung or a square lead) from a compact
// description and returns the exact beat times, drum hits (time, type, velocity, pan), lead notes and sections.
// Deterministic (seeded PRNG).

/** Seeded PRNG (mulberry32): returns a function giving floats in [0, 1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = 2 * Math.PI;
/** MIDI note → Hz. */
export function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

function biquadCoeffs(type, f, sr, q = Math.SQRT1_2) {
  const w0 = TAU * Math.min(0.49, f / sr), cs = Math.cos(w0), sn = Math.sin(w0), al = sn / (2 * q);
  let b0, b1, b2;
  const a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
  if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function filt(x, c) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], y = c[0] * v + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}
const lp = (x, f, sr, q) => filt(x, biquadCoeffs('lp', f, sr, q));
const hp = (x, f, sr, q) => filt(x, biquadCoeffs('hp', f, sr, q));
const bp = (x, f, sr, q) => filt(x, biquadCoeffs('bp', f, sr, q));

function noise(n, rand) {
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = rand() * 2 - 1;
  return x;
}

// ---------------------------------------------------------------------------------------------------------------
// One-shot drum sounds (mono Float32Array, starting exactly at sample 0)
// ---------------------------------------------------------------------------------------------------------------
/** Kick: sine sweep f0 → f1 with an optional click. */
export function kick(sr, o = {}, rand = rng(1)) {
  const { f0 = 120, f1 = 45, sweep = 0.035, decay = 0.16, click = 0.25, dur = decay * 6 } = o;
  const n = Math.floor(dur * sr), x = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / sweep);
    ph += (TAU * f) / sr;
    x[i] = Math.sin(ph) * (1 - Math.exp(-t / 0.0006)) * Math.exp(-t / decay);
  }
  if (click > 0) {
    const m = Math.floor(0.012 * sr), c = hp(noise(m, rand), 1500, sr);
    for (let i = 0; i < m; i++) x[i] += c[i] * click * Math.exp(-i / sr / 0.0025);
  }
  return x;
}
/** Snare: noise burst + a 190 Hz body. */
export function snare(sr, o = {}, rand = rng(2)) {
  const { tone = 190, toneDecay = 0.06, noiseDecay = 0.085, noiseLevel = 0.8, lo = 500, hi = 9000 } = o;
  const n = Math.floor(0.5 * sr);
  const nz = lp(hp(noise(n, rand), lo, sr), hi, sr), x = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, att = 1 - Math.exp(-t / 0.0005);
    ph += (TAU * tone * (1 + 0.3 * Math.exp(-t / 0.01))) / sr;
    x[i] = att * (nz[i] * noiseLevel * Math.exp(-t / noiseDecay) + 0.7 * Math.sin(ph) * Math.exp(-t / toneDecay));
  }
  return x;
}
/** Clap: three short band-passed noise bursts and a tail. */
export function clap(sr, o = {}, rand = rng(3)) {
  const n = Math.floor(0.35 * sr);
  const nz = bp(hp(noise(n, rand), 600, sr), 1500, sr, 0.9), x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let e = 0;
    for (const t0 of [0, 0.009, 0.018]) if (t >= t0) e += Math.exp(-(t - t0) / 0.005) * (t0 === 0.018 ? 0.0 : 0.8);
    if (t >= 0.018) e += Math.exp(-(t - 0.018) / 0.07);
    x[i] = nz[i] * e * 1.6;
  }
  return x;
}
/** Hi-hat: high-passed noise tick (closed: decay 0.03, open: 0.2). */
export function hat(sr, o = {}, rand = rng(4)) {
  const { decay = 0.03, cut = 7000 } = o;
  const n = Math.floor(Math.min(1.2, decay * 7 + 0.02) * sr);
  const nz = hp(hp(noise(n, rand), cut, sr), cut, sr), x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    x[i] = nz[i] * (1 - Math.exp(-t / 0.0004)) * Math.exp(-t / decay);
  }
  return x;
}
/** Shaker: softer attack, band 4–10 kHz. */
export function shaker(sr, o = {}, rand = rng(5)) {
  const n = Math.floor(0.12 * sr);
  const nz = lp(hp(noise(n, rand), 4500, sr), 10000, sr), x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    x[i] = nz[i] * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.025);
  }
  return x;
}
/** Tom: a pitched drum (sweep f0 → f1) with a little stick noise. */
export function tom(sr, o = {}, rand = rng(6)) {
  const { f0 = 190, f1 = 120, decay = 0.14 } = o;
  const n = Math.floor(decay * 6 * sr), x = new Float32Array(n), nz = bp(noise(n, rand), 2500, sr, 0.7);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / 0.05);
    ph += (TAU * f) / sr;
    x[i] = (Math.sin(ph) + 0.3 * Math.sin(1.6 * ph)) * (1 - Math.exp(-t / 0.0006)) * Math.exp(-t / decay) +
      0.25 * nz[i] * Math.exp(-t / 0.006);
  }
  return x;
}
/** Rim click / clave: short tonal click. */
export function rim(sr, o = {}) {
  const { freqs = [820, 1730, 2450], decay = 0.018 } = o;
  const n = Math.floor(0.12 * sr), x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let s = 0;
    for (let k = 0; k < freqs.length; k++) s += Math.sin(TAU * freqs[k] * t) / (k + 1);
    x[i] = s * 0.6 * (1 - Math.exp(-t / 0.0003)) * Math.exp(-t / decay);
  }
  return x;
}
/** A short metronome click (1 kHz + 2 kHz ping, 25 ms). */
export function click(sr, o = {}) {
  const { freq = 1000, decay = 0.012 } = o;
  const n = Math.floor(0.08 * sr), x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    x[i] = (Math.sin(TAU * freq * t) + 0.5 * Math.sin(TAU * 2 * freq * t)) * (1 - Math.exp(-t / 0.0003)) * Math.exp(-t / decay);
  }
  return x;
}

// ---------------------------------------------------------------------------------------------------------------
// Pitched voices (rendered per note)
// ---------------------------------------------------------------------------------------------------------------
function polyBlep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
/** Band-limited sawtooth with a per-sample frequency function. */
function sawOsc(n, sr, freqAt, phase0 = 0) {
  const x = new Float32Array(n);
  let ph = phase0;
  for (let i = 0; i < n; i++) {
    const dt = freqAt(i) / sr;
    x[i] = 2 * ph - 1 - polyBlep(ph, dt);
    ph += dt; if (ph >= 1) ph -= 1;
  }
  return x;
}
function squareOsc(n, sr, f) {
  const x = new Float32Array(n), dt = f / sr;
  let ph = 0;
  for (let i = 0; i < n; i++) {
    let v = ph < 0.5 ? 1 : -1;
    v += polyBlep(ph, dt); v -= polyBlep((ph + 0.5) % 1, dt);
    x[i] = v;
    ph += dt; if (ph >= 1) ph -= 1;
  }
  return x;
}
function adsr(x, sr, a, r, hold = 1) {
  const n = x.length, na = Math.max(1, Math.floor(a * sr)), nr = Math.max(1, Math.floor(r * sr));
  for (let i = 0; i < n; i++) {
    let g = hold;
    if (i < na) g *= i / na;
    if (i > n - nr) g *= (n - i) / nr;
    x[i] *= g;
  }
  return x;
}
/** Bass note: low-passed saw + sine, soft attack. */
export function bassNote(sr, midi, dur, o = {}) {
  const { cutoff = 500, attack = 0.008 } = o;
  const n = Math.floor(dur * sr), f = mtof(midi);
  const x = lp(sawOsc(n, sr, () => f), cutoff, sr);
  for (let i = 0; i < n; i++) x[i] = 0.6 * x[i] + 0.6 * Math.sin((TAU * f * i) / sr);
  return adsr(x, sr, attack, 0.03);
}
/** Pad chord: detuned saws, slow attack. */
export function padChord(sr, midis, dur, o = {}) {
  const { cutoff = 1400, attack = 0.15 } = o;
  const n = Math.floor(dur * sr), x = new Float32Array(n);
  for (const m of midis) {
    for (const det of [-0.07, 0.06]) {
      const f = mtof(m + det), s = sawOsc(n, sr, () => f, (m * 0.37 + det * 3 + 1) % 1);
      for (let i = 0; i < n; i++) x[i] += s[i];
    }
  }
  lp(x, cutoff, sr);
  const g = 0.5 / Math.max(1, midis.length);
  for (let i = 0; i < n; i++) x[i] *= g;
  return adsr(x, sr, attack, 0.2);
}
/** Piano-like pluck: harmonics with a fast attack and exponential decays (a tonal attack, not a drum). */
export function pluck(sr, midi, dur, o = {}) {
  const { decay = 0.5, bright = 0.6 } = o;
  const n = Math.floor(dur * sr), f = mtof(midi), x = new Float32Array(n);
  const nh = Math.min(12, Math.floor((sr * 0.45) / f));
  for (let h = 1; h <= nh; h++) {
    const a = Math.pow(bright, h - 1) / h, d = decay / (1 + 0.35 * (h - 1)), w = (TAU * f * h * (1 + 0.0004 * h * h)) / sr;
    for (let i = 0; i < n; i++) x[i] += a * Math.sin(w * i) * Math.exp(-i / sr / d);
  }
  return adsr(x, sr, 0.002, 0.03);
}
const VOWELS = [
  [800, 1150, 2900], [350, 2000, 2800], [325, 700, 2700], [450, 1800, 2600], [500, 900, 2830],
];
/**
 * A "sung" note: sawtooth through three formant resonators, with a scoop into the note, delayed vibrato and jitter.
 * @param {number} sr @param {number} midi @param {number} dur seconds
 */
export function sungNote(sr, midi, dur, o = {}, rand = rng(7)) {
  const { vowel = 0, vibRate = 5.6, vibCents = 45, scoop = 1.2, scoopTime = 0.07, attack = 0.03 } = o;
  const n = Math.floor(dur * sr), f = mtof(midi);
  const phi = rand() * TAU;
  let drift = 0;
  const src = sawOsc(n, sr, (i) => {
    const t = i / sr;
    drift += (rand() - 0.5) * 0.02; drift *= 0.999;
    const vib = t > 0.14 ? Math.min(1, (t - 0.14) / 0.12) * vibCents * Math.sin(TAU * vibRate * t + phi) : 0;
    const cents = -scoop * 100 * Math.exp(-t / scoopTime) + vib + drift * 6;
    return f * Math.pow(2, cents / 1200);
  });
  const F = VOWELS[vowel % VOWELS.length], x = new Float32Array(n);
  const gains = [1, 0.6, 0.35];
  for (let k = 0; k < 3; k++) {
    const y = bp(Float32Array.from(src), F[k], sr, F[k] / (80 + 40 * k));
    for (let i = 0; i < n; i++) x[i] += y[i] * gains[k];
  }
  const br = hp(noise(n, rand), 3000, sr);
  for (let i = 0; i < n; i++) x[i] = x[i] * 2.2 + 0.02 * br[i] + 0.15 * src[i];
  return adsr(lp(x, 6000, sr), sr, attack, 0.06);
}
/** A dead-steady square lead note. */
export function squareNote(sr, midi, dur, o = {}) {
  const { cutoff = 5000, attack = 0.003 } = o;
  const n = Math.floor(dur * sr);
  return adsr(lp(squareOsc(n, sr, mtof(midi)), cutoff, sr), sr, attack, 0.02, 0.5);
}

// ---------------------------------------------------------------------------------------------------------------
// Mixer
// ---------------------------------------------------------------------------------------------------------------
/** A stereo canvas. add() mixes a mono sound at time t with gain and constant-power pan (−1..1). */
export class Mix {
  constructor(sr, dur) {
    this.sr = sr; this.n = Math.floor(sr * dur);
    this.L = new Float32Array(this.n); this.R = new Float32Array(this.n);
  }
  add(sound, t, gain = 1, pan = 0) {
    const i0 = Math.round(t * this.sr), a = ((pan + 1) * Math.PI) / 4;
    const gl = gain * Math.cos(a) * Math.SQRT2, gr = gain * Math.sin(a) * Math.SQRT2;
    const n = Math.min(sound.length, this.n - i0);
    for (let i = Math.max(0, -i0); i < n; i++) { this.L[i0 + i] += sound[i] * gl; this.R[i0 + i] += sound[i] * gr; }
    return i0 / this.sr;
  }
  /** Soft-clip and normalise to the given peak; returns the two channels. */
  master(drive = 1, peak = 0.89) {
    let mx = 1e-9;
    for (const c of [this.L, this.R]) for (let i = 0; i < c.length; i++) { c[i] = Math.tanh(c[i] * drive); if (Math.abs(c[i]) > mx) mx = Math.abs(c[i]); }
    const g = peak / mx;
    for (const c of [this.L, this.R]) for (let i = 0; i < c.length; i++) c[i] *= g;
    return [this.L, this.R];
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Songs
// ---------------------------------------------------------------------------------------------------------------
/**
 * Beat times for `nBeats` beats starting at t0. tempoAt(t) gives the BPM at time t (constant number allowed).
 */
export function beatTimes(nBeats, t0, tempoAt) {
  const out = [t0];
  let t = t0;
  const f = typeof tempoAt === 'function' ? tempoAt : () => tempoAt;
  for (let k = 1; k < nBeats; k++) {
    // integrate one beat in 16 substeps
    for (let s = 0; s < 16; s++) t += 60 / f(t) / 16;
    out.push(t);
  }
  return out;
}
/** Time of a (fractional) beat position, by linear interpolation between beat times. */
export function timeAtBeat(beats, pos) {
  const k = Math.max(0, Math.min(beats.length - 2, Math.floor(pos)));
  return beats[k] + (pos - k) * (beats[k + 1] - beats[k]);
}

/** Drum patterns: 16 steps per bar of 4 beats; value = velocity (0 = none). */
export const PATTERNS = {
  rock: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0.7, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0],
  },
  house: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 0.9, 0, 0, 0, 0.9, 0, 0, 0, 0.9, 0, 0, 0, 0.9, 0],
    shaker: [0, 0.4, 0, 0.4, 0, 0.4, 0, 0.4, 0, 0.4, 0, 0.4, 0, 0.4, 0, 0.4],
  },
  funk: {
    kick: [1, 0, 0, 0.7, 0, 0, 0.8, 0, 0, 0, 0.9, 0, 0, 0.6, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0.35, 0, 0.35, 0, 0, 1, 0, 0, 0.4],
    hat: [0.9, 0.4, 0.6, 0.4, 0.9, 0.4, 0.6, 0.4, 0.9, 0.4, 0.6, 0.4, 0.9, 0.4, 0.6, 0.4],
  },
  dnb: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0.7, 0, 0.5, 0, 0.7, 0, 0.5, 0, 0.7, 0, 0.5, 0, 0.7, 0, 0.5, 0.4],
  },
  hiphop: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0.7, 0.9, 0, 0, 0, 0, 0, 0.6, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0, 0.8, 0, 0.5, 0],
  },
  halftime: {
    kick: [1, 0, 0, 0, 0, 0, 0.7, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    hat: [0.8, 0, 0.6, 0, 0.8, 0, 0.6, 0, 0.8, 0, 0.6, 0, 0.8, 0, 0.6, 0.5],
  },
};
const TYPE_OF = { kick: 'kick', snare: 'snare', clap: 'snare', hat: 'hat', ohat: 'hat', shaker: 'hat', tom: 'perc', rim: 'perc' };
const DEFAULT_PAN = { kick: 0, snare: 0.05, clap: -0.1, hat: 0.35, ohat: 0.35, shaker: -0.45, tom: -0.3, rim: 0.5 };
const DEFAULT_GAIN = { kick: 0.9, snare: 0.6, clap: 0.55, hat: 0.3, ohat: 0.28, shaker: 0.22, tom: 0.6, rim: 0.45 };

/**
 * Render a song.
 * @param {Object} o
 * @param {number} [o.sr] sample rate (48000)
 * @param {number|function} o.bpm  tempo (number) or tempoAt(t)
 * @param {number} o.bars          number of bars
 * @param {number} [o.meter]       beats per bar (4)
 * @param {number} [o.lead]        seconds before the first beat (1.0)
 * @param {Array<{bars:number, label:string, pattern?:string|object, drums?:number, bass?:number, pad?:number, pluck?:number, lead?:'sung'|'square'|null, leadGain?:number, fill?:boolean}>} o.parts
 * @param {number} [o.swing]       0..0.25: the off 16ths (or 8ths if swing8) sit at (0.5 + swing) of their pair; 1/6 = triplet swing
 * @param {boolean} [o.swing8]     swing the 8ths instead of the 16ths
 * @param {boolean} [o.triplet]    12 steps per bar-beat feel: the pattern arrays have 12 steps per bar (4 beats × 3)
 * @param {number} [o.humanize]    random timing error of the drum hits, seconds (std)
 * @param {object} [o.kit]         options per drum sound
 * @param {number} [o.seed]
 * @param {number} [o.drive]       master drive
 * @param {number[]} [o.chords]    root midi notes per bar (cycled)
 * @returns {{sampleRate:number, channels:Float32Array[], truth:object}}
 */
export function makeSong(o) {
  const sr = o.sr || 48000, meter = o.meter || 4, seed = o.seed || 1;
  const rand = rng(seed);
  const bars = o.bars, nBeats = bars * meter + 1, lead = o.lead ?? 1.0;
  const beats = beatTimes(nBeats + 1, lead, o.bpm);
  const dur = beats[nBeats] + (o.tail ?? 1.5);
  const mix = new Mix(sr, dur);
  const kit = o.kit || {};
  const sounds = {
    kick: kick(sr, kit.kick, rng(seed + 11)), snare: snare(sr, kit.snare, rng(seed + 12)), clap: clap(sr, kit.clap, rng(seed + 13)),
    hat: hat(sr, kit.hat, rng(seed + 14)), ohat: hat(sr, { decay: 0.18, ...(kit.ohat || {}) }, rng(seed + 15)),
    shaker: shaker(sr, kit.shaker, rng(seed + 16)), tom: tom(sr, kit.tom, rng(seed + 17)), rim: rim(sr, kit.rim),
  };
  const truth = { beats: beats.slice(0, nBeats), downbeats: [], meter, onsets: [], melody: [], sections: [], duration: dur };
  for (let k = 0; k < nBeats; k += meter) truth.downbeats.push(k);
  const chords = o.chords || [45, 41, 48, 43];            // A F C G roots (bass octave)
  const stepsPerBar = o.triplet ? meter * 3 : meter * 4;
  const stepBeats = meter / stepsPerBar;
  const swing = o.swing || 0;
  const stepPos = (bar, step) => {
    let pos = bar * meter + step * stepBeats;
    if (swing && !o.triplet) {
      // the off note of each pair sits at (0.5 + swing) of the pair instead of the middle
      if (o.swing8) { if (step % 4 === 2) pos += swing * 1.0; }
      else if (step % 2 === 1) pos += swing * 0.5;
    }
    return pos;
  };
  let bar0 = 0;
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];               // pentatonic degrees for the lead
  for (const part of o.parts) {
    const t0 = timeAtBeat(beats, bar0 * meter), t1 = timeAtBeat(beats, (bar0 + part.bars) * meter);
    truth.sections.push({ t0: bar0 === 0 ? 0 : t0, t1, label: part.label, bar0, bars: part.bars });
    const pat = typeof part.pattern === 'string' ? PATTERNS[part.pattern] : part.pattern;
    const dg = part.drums ?? 1;
    for (let b = 0; b < part.bars; b++) {
      const bar = bar0 + b, root = chords[bar % chords.length];
      const lastBar = b === part.bars - 1;
      // drums
      if (pat && dg > 0) {
        for (const name of Object.keys(pat)) {
          const arr = pat[name];
          for (let s = 0; s < stepsPerBar; s++) {
            let vel = arr[s % arr.length];
            if (!vel) continue;
            if (part.fill && lastBar && s >= stepsPerBar - 4 && name !== 'kick') continue;   // room for a fill
            vel *= 0.9 + 0.1 * rand();
            let t = timeAtBeat(beats, stepPos(bar, s));
            if (o.humanize) t += (rand() + rand() + rand() - 1.5) * 2 * o.humanize;
            const pan = (o.pans && o.pans[name]) ?? DEFAULT_PAN[name] ?? 0;
            const tt = mix.add(sounds[name], t, vel * dg * (DEFAULT_GAIN[name] || 0.5), pan);
            truth.onsets.push({ t: tt, type: TYPE_OF[name] || 'perc', strength: vel, pan, name });
          }
        }
        if (part.fill && lastBar) {
          for (let s = stepsPerBar - 4; s < stepsPerBar; s++) {
            const t = timeAtBeat(beats, stepPos(bar, s)), vel = 0.6 + 0.1 * (s - stepsPerBar + 4);
            const name = s % 2 === 0 ? 'snare' : 'tom';
            const tt = mix.add(sounds[name], t, vel * dg * DEFAULT_GAIN[name], DEFAULT_PAN[name]);
            truth.onsets.push({ t: tt, type: TYPE_OF[name], strength: vel, pan: DEFAULT_PAN[name], name });
          }
        }
      }
      // bass: root on beats 1 and 3 plus an off-beat pickup (no kick there in most patterns)
      if (part.bass) {
        const bl = [[0, 1.4, 0], [1.5, 0.45, 0], [2, 0.9, 0], [3, 0.45, 7], [3.5, 0.45, 0]];
        for (const [pos, len, iv] of bl) {
          if (pos >= meter) continue;
          const t = timeAtBeat(beats, bar * meter + pos), d = (timeAtBeat(beats, bar * meter + pos + len) - t) * 0.95;
          mix.add(bassNote(sr, root - 12 + iv, d, kit.bass), t, 0.42 * part.bass, 0);
        }
      }
      // pad: one chord per bar
      if (part.pad) {
        const t = timeAtBeat(beats, bar * meter), d = timeAtBeat(beats, (bar + 1) * meter) - t + 0.1;
        const minor = bar % chords.length === 0;
        mix.add(padChord(sr, [root + 12, root + 12 + (minor ? 3 : 4), root + 19], d, kit.pad), t, 0.3 * part.pad, -0.2);
        mix.add(padChord(sr, [root + 24, root + 24 + (minor ? 3 : 4)], d, kit.pad), t, 0.2 * part.pad, 0.3);
      }
      // plucks (piano-like tonal attacks) on off-beat 8ths
      if (part.pluck) {
        for (const pos of [0.5, 1.5, 2.5, 3.0, 3.5]) {
          if (pos >= meter) continue;
          const t = timeAtBeat(beats, bar * meter + pos);
          const minor = bar % chords.length === 0;
          for (const iv of [12, minor ? 15 : 16, 19]) mix.add(pluck(sr, root + iv + 12, 0.6, kit.pluck), t, 0.16 * part.pluck, 0.25);
        }
      }
      // lead: a phrase of 8th / quarter / half notes per bar
      if (part.lead) {
        const rhythm = [[0, 1], [1, 0.5], [1.5, 0.5], [2, 1.5]];
        if (bar % 2 === 1) rhythm.splice(0, rhythm.length, [0, 0.5], [0.5, 0.5], [1, 1], [2, 0.5], [2.5, 1.25]);
        let idx = (bar * 3) % scale.length;
        for (const [pos, len] of rhythm) {
          if (pos >= meter) continue;
          idx = (idx + 1 + Math.floor(rand() * 3)) % scale.length;
          const midi = root + 24 + scale[idx] + (part.lead === 'square' ? 12 : 0) + (part.leadShift || 0);
          const t = timeAtBeat(beats, bar * meter + pos);
          const d = (timeAtBeat(beats, bar * meter + pos + len) - t) * (part.lead === 'sung' ? 0.92 : 0.85);
          const note = part.lead === 'sung'
            ? sungNote(sr, midi, d, { vowel: Math.floor(rand() * 5), ...(kit.sung || {}) }, rng(seed * 131 + truth.melody.length))
            : squareNote(sr, midi, d, kit.square);
          const pan = part.leadPan ?? (part.lead === 'sung' ? 0 : 0.0);
          const tt = mix.add(note, t, (part.leadGain ?? 1) * (part.lead === 'sung' ? 0.34 : 0.3), pan);
          truth.melody.push({ t: tt, dur: d, pitch: midi, strength: 1, vocal: part.lead === 'sung' ? 1 : 0 });
        }
      }
    }
    bar0 += part.bars;
  }
  truth.sections[truth.sections.length - 1].t1 = dur;
  truth.onsets.sort((a, b) => a.t - b.t);
  truth.melody.sort((a, b) => a.t - b.t);
  truth.bpm = typeof o.bpm === 'number' ? o.bpm : 60 / ((beats[nBeats - 1] - beats[0]) / (nBeats - 1));
  const channels = mix.master(o.drive ?? 1.2);
  return { sampleRate: sr, channels, truth };
}

/** A plain click track: clicks on every beat (accent on bar starts), optional 8th clicks with level `eighth`. */
export function makeClickTrack(o) {
  const sr = o.sr || 48000, meter = o.meter || 4, nBeats = o.beats, lead = o.lead ?? 0.8;
  const beats = beatTimes(nBeats + 1, lead, o.bpm);
  const dur = beats[nBeats - 1] + 1.0;
  const mix = new Mix(sr, dur);
  const c = click(sr), c8 = click(sr, { freq: o.eighthFreq || 1000 });
  for (let k = 0; k < nBeats; k++) {
    mix.add(c, beats[k], k % meter === 0 ? 0.9 : 0.7, 0);
    if (o.eighth) mix.add(c8, 0.5 * (beats[k] + beats[k + 1]), 0.7 * o.eighth, 0);
  }
  const downbeats = [];
  for (let k = 0; k < nBeats; k += meter) downbeats.push(k);
  const truth = { beats: beats.slice(0, nBeats), downbeats, meter, onsets: [], melody: [], sections: [], duration: dur };
  truth.bpm = typeof o.bpm === 'number' ? o.bpm : 60 / ((beats[nBeats - 1] - beats[0]) / (nBeats - 1));
  return { sampleRate: sr, channels: mix.master(1, 0.8), truth };
}
