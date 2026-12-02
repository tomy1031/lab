// tools/music/dsp.mjs — DSP building blocks of the WAVEFORGE offline synth (Node 22, no dependencies).
// Everything works on Float32Array blocks at a fixed 48 kHz. Nothing in here knows about songs or notes.
import { writeFileSync } from 'node:fs';

/** Sample rate of the whole engine. */
export const SR = 48000;
export const TAU = Math.PI * 2;
/** dB → linear gain. */
export const dbToGain = (db) => Math.pow(10, db / 20);
/** linear gain → dB. */
export const gainToDb = (g) => 20 * Math.log10(Math.max(g, 1e-12));
/** MIDI note number → Hz (69 = 440 Hz). */
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

/** Fast seeded white noise, −1..1 (xorshift32). */
export class Noise {
  constructor(seed = 1) { this.s = (seed | 0) || 0x9e3779b9; }
  /** Next sample in [−1, 1). */
  next() { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return (s >>> 0) / 2147483648 - 1; }
}

/** RBJ biquad, transposed direct form II. Types: lp hp bp (0 dB peak) notch peak ls hs. */
export class Biquad {
  constructor(type, f, q = 0.7071, gainDb = 0) {
    this.z1 = 0; this.z2 = 0; this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
    if (type) this.set(type, f, q, gainDb);
  }
  /** Set the response; keeps the state. */
  set(type, f, q = 0.7071, gainDb = 0) {
    const w = TAU * clamp(f, 5, SR * 0.49) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
    const A = Math.pow(10, gainDb / 40), sq = 2 * Math.sqrt(A) * al;
    let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
    switch (type) {
      case 'lp': b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; break;
      case 'hp': b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; break;
      case 'bp': b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; break;
      case 'notch': b0 = 1; b1 = -2 * c; b2 = 1; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; break;
      case 'peak': b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; break;
      case 'ls': b0 = A * ((A + 1) - (A - 1) * c + sq); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - sq);
        a0 = (A + 1) + (A - 1) * c + sq; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - sq; break;
      case 'hs': b0 = A * ((A + 1) + (A - 1) * c + sq); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - sq);
        a0 = (A + 1) - (A - 1) * c + sq; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - sq; break;
      default: throw new Error(`Biquad: unknown type ${type}`);
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  /** Filter x[i0..i1) in place. */
  run(x, i0 = 0, i1 = x.length) {
    const b0 = this.b0, b1 = this.b1, b2 = this.b2, a1 = this.a1, a2 = this.a2;
    let z1 = this.z1, z2 = this.z2;
    for (let i = i0; i < i1; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
    this.z1 = z1; this.z2 = z2;
    return x;
  }
}

/** Zero-delay-feedback state-variable filter (Simper). Safe to retune every few samples. */
export class SVF {
  constructor() { this.ic1 = 0; this.ic2 = 0; this.k = 1; this.a1 = 0; this.a2 = 0; this.a3 = 0; }
  /** Cutoff in Hz, q ≥ 0.5. */
  set(fc, q) {
    const g = Math.tan(Math.PI * clamp(fc, 16, 21000) / SR), k = 1 / q;
    this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  /** Low-pass of one sample. */
  lp(x) {
    const v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; return v2;
  }
  /** Band-pass of one sample (0 dB at the centre). */
  bp(x) {
    const v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; return v1 * this.k;
  }
  /** High-pass of one sample. */
  hp(x) {
    const v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; return x - this.k * v1 - v2;
  }
}

/** tanh saturation of x[i0..i1) in place; `drive` ≥ 0 (0 = clean). Full scale stays full scale, quiet parts get louder. */
export function saturate(x, i0, i1, drive) {
  if (!(drive > 0)) return;
  const g = 1 + drive * 3, nrm = 1 / Math.tanh(g);
  for (let i = i0; i < i1; i++) x[i] = Math.tanh(x[i] * g) * nrm;
}

/** Stereo chorus in place on [i0, i1). o: { rate Hz, depth s, base s, mix 0..1 }. */
export function chorus(L, R, i0, i1, o = {}) {
  const { rate = 0.6, depth = 0.0025, base = 0.011, mix = 0.4 } = o;
  const M = 4096, bl = new Float32Array(M), br = new Float32Array(M), inc = TAU * rate / SR, dry = 1 - mix * 0.3;
  let w = 0;
  for (let i = i0; i < i1; i++) {
    const ph = inc * i;
    bl[w] = L[i]; br[w] = R[i];
    let rp = w - (base + depth * Math.sin(ph)) * SR; if (rp < 0) rp += M;
    let k = rp | 0, f = rp - k;
    const wl = bl[k] + (bl[(k + 1) & 4095] - bl[k]) * f;
    rp = w - (base * 1.31 + depth * Math.cos(ph)) * SR; if (rp < 0) rp += M;
    k = rp | 0; f = rp - k;
    const wr = br[k] + (br[(k + 1) & 4095] - br[k]) * f;
    L[i] = L[i] * dry + wl * mix; R[i] = R[i] * dry + wr * mix;
    w = (w + 1) & 4095;
  }
}

/** Ping-pong delay: adds the wet signal of (inL + inR) to outL / outR. o: { time s, feedback, lp Hz, hp Hz, gain }. */
export function pingPong(inL, inR, outL, outR, n, o = {}) {
  const { time = 0.35, feedback = 0.4, lp = 4500, hp = 350, gain = 1 } = o;
  const D = Math.max(1, Math.round(time * SR)), a = new Float32Array(D), b = new Float32Array(D);
  const kl = 1 - Math.exp(-TAU * lp / SR), kh = 1 - Math.exp(-TAU * hp / SR);
  let p = 0, l1 = 0, h1 = 0;
  for (let i = 0; i < n; i++) {
    const da = a[p], db = b[p];
    l1 += ((inL[i] + inR[i]) * 0.5 + db * feedback - l1) * kl; h1 += (l1 - h1) * kh;
    a[p] = l1 - h1; b[p] = da;
    if (++p >= D) p = 0;
    outL[i] += da * gain; outR[i] += db * gain;
  }
}

/**
 * Send reverb: 4 input all-passes per side → 8-line feedback delay network (Householder mix, one-pole damping).
 * Adds the wet signal to outL / outR. o: { time (RT60, s), damp 0..0.9, size, predelay s, gain }.
 */
export function reverb(inL, inR, outL, outR, n, o = {}) {
  const { time = 2.0, damp = 0.45, size = 1, predelay = 0.015, gain = 1 } = o;
  const lens = [1553, 1871, 2141, 2473, 2833, 3181, 3571, 3943].map((x) => Math.round(x * size));
  const lines = lens.map((l) => new Float32Array(l)), pos = new Int32Array(8), lp = new Float64Array(8), o8 = new Float64Array(8);
  const g = lens.map((l) => Math.pow(10, -3 * l / (time * SR)));
  const aps = [[142, 107, 379, 277], [151, 113, 397, 283]].map((ls) => ls.map((l) => ({ b: new Float32Array(l), p: 0 })));
  const pd = Math.max(1, Math.round(predelay * SR)), dc = 1 - damp, og = gain * 0.3;
  for (let i = 0; i < n; i++) {
    let xl = i >= pd ? inL[i - pd] : 0, xr = i >= pd ? inR[i - pd] : 0;
    for (let c = 0; c < 2; c++) {
      let x = c ? xr : xl; const A = aps[c];
      for (let k = 0; k < 4; k++) { const ap = A[k], d = ap.b[ap.p], y = d - 0.6 * x; ap.b[ap.p] = x + 0.6 * y; if (++ap.p >= ap.b.length) ap.p = 0; x = y; }
      if (c) xr = x; else xl = x;
    }
    let sum = 0;
    for (let k = 0; k < 8; k++) { const d = lines[k][pos[k]]; lp[k] += (d - lp[k]) * dc; const v = lp[k] * g[k]; o8[k] = v; sum += v; }
    sum *= 0.25;
    for (let k = 0; k < 8; k++) { lines[k][pos[k]] = (k & 1 ? xr : xl) + o8[k] - sum; if (++pos[k] >= lens[k]) pos[k] = 0; }
    outL[i] += (o8[0] - o8[2] + o8[4] - o8[6]) * og; outR[i] += (o8[1] - o8[3] + o8[5] - o8[7]) * og;
  }
}

/** Stereo-linked feed-forward compressor in place. o: { threshold dB, ratio, knee dB, attack s, release s, makeup dB }. Returns the largest gain reduction (dB). */
export function compress(L, R, n, o = {}) {
  const { threshold = -12, ratio = 2, knee = 6, attack = 0.03, release = 0.25, makeup = 0 } = o;
  const at = Math.exp(-1 / (attack * SR)), rl = Math.exp(-1 / (release * SR)), mk = dbToGain(makeup), sl = 1 - 1 / ratio;
  let gr = 0, maxGr = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(Math.abs(L[i]), Math.abs(R[i])), over = (a > 1e-6 ? 20 * Math.log10(a) : -120) - threshold;
    let want = 0;
    if (over > knee / 2) want = over * sl; else if (over > -knee / 2) { const x = over + knee / 2; want = sl * x * x / (2 * knee); }
    gr = want + (gr - want) * (want > gr ? at : rl);
    if (gr > maxGr) maxGr = gr;
    const g = Math.pow(10, -gr / 20) * mk;
    L[i] *= g; R[i] *= g;
  }
  return maxGr;
}

/** Soft clipper in place: linear below `knee`, bends towards `max` above (both linear amplitudes). */
export function softClip(L, R, n, knee, max) {
  const k = max - knee;
  for (const x of [L, R]) for (let i = 0; i < n; i++) {
    const v = x[i], a = v < 0 ? -v : v;
    if (a > knee) { const y = knee + k * Math.tanh((a - knee) / k); x[i] = v < 0 ? -y : y; }
  }
}

/**
 * Look-ahead brick-wall limiter in place, without latency (offline): the gain starts to fall `look` seconds
 * before a peak, so a transient written at t still starts at t. Returns the largest gain reduction (dB).
 */
export function limit(L, R, n, ceiling, look = 0.005, release = 0.1) {
  const W = Math.max(1, Math.round(look * SR)), g = new Float32Array(n), m = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); g[i] = a > ceiling ? ceiling / a : 1; }
  const cap = W + 2, dq = new Int32Array(cap);
  let h = 0, t = 0, size = 0, j = 0;
  for (let i = 0; i < n; i++) {                       // m[i] = min g[i .. i+W]
    const end = Math.min(n - 1, i + W);
    while (j <= end) {
      const v = g[j];
      while (size > 0 && g[dq[(t - 1 + cap) % cap]] >= v) { t = (t - 1 + cap) % cap; size--; }
      dq[t] = j; t = (t + 1) % cap; size++; j++;
    }
    while (dq[h] < i) { h = (h + 1) % cap; size--; }
    m[i] = g[dq[h]];
  }
  const rc = Math.exp(-1 / (release * SR));
  let e = 1, acc = 0, minG = 1;
  for (let i = 0; i < n; i++) { e = 1 - (1 - e) * rc; if (m[i] < e) e = m[i]; m[i] = e; }
  for (let i = 0; i < n; i++) {                       // box average of the last W+1 values = linear attack
    acc += m[i]; if (i > W) acc -= m[i - W - 1];
    const gg = Math.min(g[i], acc / Math.min(i + 1, W + 1));
    if (gg < minG) minG = gg;
    L[i] *= gg; R[i] *= gg;
  }
  return -gainToDb(minG);
}

/**
 * Integrated loudness (ITU-R BS.1770-4: K-weighting, 400 ms blocks, −70 LUFS and −10 LU gates).
 * Returns { lufs, e } where e[k] is the K-weighted mean square (both channels summed) of the k-th 100 ms.
 */
export function loudness(L, R, n) {
  const hop = SR / 10, nb = Math.floor(n / hop), e = new Float64Array(nb);
  for (const x of [L, R]) {
    let a1 = 0, a2 = 0, c1 = 0, c2 = 0, i = 0;
    for (let b = 0; b < nb; b++) {
      let s = 0;
      for (let k = 0; k < hop; k++, i++) {
        const v = x[i], y = 1.53512485958697 * v + a1;
        a1 = -2.69169618940638 * v + 1.69065929318241 * y + a2; a2 = 1.19839281085285 * v - 0.73248077421585 * y;
        const z = y + c1;
        c1 = -2 * y + 1.99004745483398 * z + c2; c2 = y - 0.99007225036621 * z;
        s += z * z;
      }
      e[b] += s / hop;
    }
  }
  const lk = (z) => -0.691 + 10 * Math.log10(z + 1e-30), mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const blocks = [];
  for (let b = 0; b + 4 <= nb; b++) blocks.push((e[b] + e[b + 1] + e[b + 2] + e[b + 3]) / 4);
  const g1 = blocks.filter((z) => lk(z) > -70);
  if (!g1.length) return { lufs: -Infinity, e };
  const rel = lk(mean(g1)) - 10, g2 = g1.filter((z) => lk(z) > rel);
  return { lufs: lk(mean(g2.length ? g2 : g1)), e };
}

/** Sample peak and 4× oversampled (true) peak, linear. */
export function truePeak(L, R, n) {
  const T = 8, phases = [];
  for (let p = 1; p < 4; p++) {
    const hh = new Float64Array(2 * T); let s = 0;
    for (let k = 0; k < 2 * T; k++) { const d = p / 4 + T - 1 - k; hh[k] = (Math.sin(Math.PI * d) / (Math.PI * d)) * (0.5 + 0.5 * Math.cos(Math.PI * d / T)); s += hh[k]; }
    for (let k = 0; k < 2 * T; k++) hh[k] /= s;
    phases.push(hh);
  }
  let sp = 0;
  for (const x of [L, R]) for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > sp) sp = a; }
  let tp = sp; const thr = sp * 0.6;
  for (const x of [L, R]) for (let i = T; i < n - T; i++) {
    if (Math.abs(x[i]) < thr && Math.abs(x[i + 1]) < thr) continue;
    for (const hh of phases) { let s = 0; for (let k = 0; k < 2 * T; k++) s += hh[k] * x[i - T + 1 + k]; if (s < 0) s = -s; if (s > tp) tp = s; }
  }
  return { sample: sp, truePeak: tp };
}

/** Write a 32-bit float stereo WAV. */
export function writeWav(path, L, R, n = L.length) {
  const data = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { data[2 * i] = L[i]; data[2 * i + 1] = R[i]; }
  const h = Buffer.alloc(44), bytes = n * 8;
  h.write('RIFF', 0); h.writeUInt32LE(36 + bytes, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 8, 28);
  h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(bytes, 40);
  writeFileSync(path, Buffer.concat([h, Buffer.from(data.buffer)]));
}
