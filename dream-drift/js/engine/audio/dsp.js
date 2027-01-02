// engine/audio/dsp.js — a small synthesis kit in plain numbers (no Web Audio, no DOM): it runs in the worker, in a page
// and in node. A Sig is a mono sound under construction; every step changes it in place and returns it.
export const TAU = Math.PI * 2;
export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export function rand(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
// level after t seconds of a sound that needs t60 seconds to fall by 60 dB
export const fall = (t, t60) => (t <= 0 ? 1 : 10 ** (-3 * t / t60));

const TAB = 4096, SIN = new Float32Array(TAB + 1);
for (let i = 0; i <= TAB; i++) SIN[i] = Math.sin(TAU * i / TAB);
const CR = 32; // samples between two values of a moving parameter
const num = (v) => typeof v === 'number';

export class Sig {
  constructor(sec, sr = 44100, d = null) { this.sr = sr; this.d = d || new Float32Array(Math.max(8, Math.round(sec * sr))); }
  get n() { return this.d.length; }
  copy() { return new Sig(0, this.sr, this.d.slice()); }

  // ---- sources (they add to what is there). f, a: numbers or functions of time in seconds; ph in turns
  osc(shape, f, a = 1, ph = 0, width = 0.5) {
    const { d, sr } = this, n = d.length, F = num(f) ? null : f, A = num(a) ? null : a;
    let p = ph - Math.floor(ph), f0 = F ? F(0) : f, a0 = A ? A(0) : a;
    for (let i = 0; i < n; i += CR) {
      const e = Math.min(n, i + CR), t1 = (i + CR) / sr, f1 = F ? F(t1) : f, a1 = A ? A(t1) : a;
      let inc = f0 / sr, amp = a0; const di = (f1 - f0) / sr / CR, da = (a1 - a0) / CR;
      if (shape === 'sin') for (let j = i; j < e; j++) { const x = p * TAB, k = x | 0; d[j] += (SIN[k] + (SIN[k + 1] - SIN[k]) * (x - k)) * amp; p += inc; if (p >= 1) p -= 1; inc += di; amp += da; }
      else if (shape === 'tri') for (let j = i; j < e; j++) { d[j] += (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) * amp; p += inc; if (p >= 1) p -= 1; inc += di; amp += da; }
      else {
        const sq = shape === 'sq';
        for (let j = i; j < e; j++) { // band-limited steps (polyBLEP)
          let v = sq ? (p < width ? 1 : -1) : 2 * p - 1;
          const jump = (q) => (q < inc ? ((q /= inc), q + q - q * q - 1) : q > 1 - inc ? ((q = (q - 1) / inc), q * q + q + q + 1) : 0);
          if (sq) { v += jump(p); let q = p - width; if (q < 0) q += 1; v -= jump(q); v -= 2 * width - 1; } else v -= jump(p);
          d[j] += v * amp; p += inc; if (p >= 1) p -= 1; inc += di; amp += da;
        }
      }
      f0 = f1; a0 = a1;
    }
    return this;
  }
  // a stack of harmonics (or any ratios): list of [ratio, amplitude]
  harm(f, list, a = 1, rnd = null) {
    const top = this.sr * 0.46, f0 = num(f) ? f : f(0);
    for (const [r, v] of list) if (f0 * r < top) this.osc('sin', num(f) ? f * r : (t) => f(t) * r, num(a) ? a * v : (t) => a(t) * v, rnd ? rnd() : 0);
    return this;
  }
  noise(a = 1, rnd = Math.random) {
    const { d, sr } = this, n = d.length;
    if (num(a)) { for (let i = 0; i < n; i++) d[i] += (rnd() * 2 - 1) * a; return this; }
    for (let i = 0; i < n; i += CR) { const v = a(i / sr); if (v) for (let j = i, e = Math.min(n, i + CR); j < e; j++) d[j] += (rnd() * 2 - 1) * v; }
    return this;
  }
  // struck things: every mode is a dying sine — [ratio, amplitude, seconds to −60 dB, delay of its start in ms]
  modes(f, list, a = 1, at = 0) {
    const { d, sr } = this, n = d.length, s0 = Math.round(at * sr);
    for (const [r, v, t60] of list) {
      const w = TAU * f * r / sr; if (w > 2.9) continue;
      const g = 10 ** (-3 / (t60 * sr)), c = 2 * g * Math.cos(w), g2 = g * g, end = Math.min(n, s0 + Math.ceil(t60 * 1.35 * sr));
      let y1 = 0, y2 = -Math.sin(w) * v * a / g; // starts at zero, rising
      for (let i = s0; i < end; i++) { const y = c * y1 - g2 * y2; d[i] += y; y2 = y1; y1 = y; }
    }
    return this;
  }
  // plucked string (Karplus–Strong): bright 0…1, pos = where it is plucked, t60 = ring
  pluck(f, { t60 = 1.5, bright = 0.5, pos = 0.18, a = 1, at = 0, soft = 0, rnd = Math.random } = {}) {
    const { d, sr } = this, damp = lerp(0.5, 0.08, bright), per = sr / f - damp, L = Math.floor(per - 0.5), fr = per - L, C = (1 - fr) / (1 + fr);
    const line = new Float32Array(L), ex = new Float32Array(L), g = 10 ** (-3 / (f * t60)); let lp = 0, m = 0;
    const k = lerp(0.12, 0.85, bright);
    for (let i = 0; i < L; i++) { lp += ((rnd() * 2 - 1) - lp) * k; ex[i] = lp; m += lp; }
    m /= L; const D = Math.max(1, Math.round(pos * L)); let pk = 0;
    for (let i = 0; i < L; i++) { line[i] = ex[i] - m - (ex[(i - D + L) % L] - m); pk = Math.max(pk, Math.abs(line[i])); }
    for (let i = 0; i < L; i++) line[i] *= a / pk;
    let x1 = 0, ax = 0, ay = 0, j = 0; const s0 = Math.round(at * sr), att = soft * sr;
    for (let i = s0; i < d.length; i++) {
      const x = line[j], y = ((1 - damp) * x + damp * x1) * g; x1 = x;
      ay = C * (y - ay) + ax; ax = y; line[j] = ay; if (++j === L) j = 0;
      d[i] += att && i - s0 < att ? x * (i - s0) / att : x;
    }
    return this;
  }

  // ---- filters: type lp hp bp notch peak lsh hsh; f may move with time. bp is normalised to 0 dB at its peak
  filt(type, f, q = 0.707, db = 0) {
    const { d, sr } = this, n = d.length, F = num(f) ? null : f; let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
    const A = 10 ** (db / 40);
    for (let i = 0; i < n; i += CR) {
      if (i === 0 || F) {
        const w = TAU * clamp(F ? F(i / sr) : f, 10, sr * 0.45) / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q); let a0;
        if (type === 'lp') { b1 = 1 - cs; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
        else if (type === 'hp') { b0 = b2 = (1 + cs) / 2; b1 = -1 - cs; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
        else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
        else if (type === 'notch') { b0 = b2 = 1; b1 = -2 * cs; a0 = 1 + al; a1 = b1; a2 = 1 - al; }
        else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; }
        else { // shelves
          const s = 2 * Math.sqrt(A) * al, h = type === 'hsh' ? -1 : 1;
          b0 = A * (A + 1 - h * (A - 1) * cs + s); b1 = h * 2 * A * (A - 1 - h * (A + 1) * cs); b2 = A * (A + 1 - h * (A - 1) * cs - s);
          a0 = A + 1 + h * (A - 1) * cs + s; a1 = -h * 2 * (A - 1 + h * (A + 1) * cs); a2 = A + 1 + h * (A - 1) * cs - s;
        }
        b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
      }
      for (let j = i, e = Math.min(n, i + CR); j < e; j++) { const x = d[j], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[j] = y; }
    }
    return this;
  }
  lp(f, q) { return this.filt('lp', f, q); }
  hp(f, q) { return this.filt('hp', f, q); }
  bp(f, q = 1) { return this.filt('bp', f, q); }
  peak(f, q, db) { return this.filt('peak', f, q, db); }
  // vowels and bodies: the sum of several band-passes [[frequency, Q, gain]…] (+ dry)
  bands(list, dry = 0) {
    const src = this.d.slice(), out = this.d; for (let i = 0; i < out.length; i++) out[i] *= dry;
    for (const [f, q, g] of list) this.add(new Sig(0, this.sr, src.slice()).bp(f, q), 0, g);
    return this;
  }

  // ---- shape in time
  amp(fn) {
    const { d, sr } = this, n = d.length; let a0 = num(fn) ? fn : fn(0);
    if (num(fn)) { for (let i = 0; i < n; i++) d[i] *= fn; return this; }
    for (let i = 0; i < n; i += CR) { const a1 = fn((i + CR) / sr), da = (a1 - a0) / CR; let a = a0; for (let j = i, e = Math.min(n, i + CR); j < e; j++) { d[j] *= a; a += da; } a0 = a1; }
    return this;
  }
  perc(att, t60, hold = 0) { return this.amp((t) => (t < att ? t / att : fall(t - att - hold, t60))); }
  adsr(a, d, s, end, r) { return this.amp((t) => (t < a ? t / a : t < end ? s + (1 - s) * Math.exp(-(t - a) / d * 3) : (s + (1 - s) * Math.exp(-(end - a) / d * 3)) * clamp(1 - (t - end) / r))); }
  drive(k = 2, bias = 0) { const { d } = this, m = Math.tanh(k), o = Math.tanh(bias); for (let i = 0; i < d.length; i++) d[i] = (Math.tanh(d[i] * k + bias) - o) / m; return this; }
  add(s, at = 0, g = 1) { const { d } = this, o = Math.round(at * this.sr), x = s.d, e = Math.min(x.length, d.length - o); for (let i = Math.max(0, -o); i < e; i++) d[i + o] += x[i] * g; return this; }
  // short echoes: [[seconds, gain]…]
  taps(list) { const c = this.copy(); for (const [t, g] of list) this.add(c, t, g); return this; }
  fade(a = 0.002, b = 0.01) {
    const { d, sr } = this, n = d.length, x = Math.min(n, Math.round(a * sr)), y = Math.min(n, Math.round(b * sr));
    for (let i = 0; i < x; i++) d[i] *= i / x;
    for (let i = 0; i < y; i++) d[n - 1 - i] *= i / y;
    return this;
  }
  gain(g) { return this.amp(g); }
  // read the sound at another speed (tape): rate may move with time
  warp(rate, sec = 0) {
    const { d, sr } = this, n = Math.round((sec || d.length / sr) * sr), o = new Float32Array(n); let p = 0;
    for (let i = 0; i < n && p < d.length - 2; i++) { const k = p | 0; o[i] = d[k] + (d[k + 1] - d[k]) * (p - k); p += num(rate) ? rate : rate(i / sr); }
    this.d = o; return this;
  }
  // an endless loop: the last xf seconds are cross-faded into the beginning (equal power: for noise)
  loop(xf = 0.3) {
    const { d, sr } = this, x = Math.round(xf * sr), N = d.length - x, o = d.slice(0, N);
    for (let i = 0; i < x; i++) { const u = i / x * Math.PI / 2; o[i] = d[i] * Math.sin(u) + d[N + i] * Math.cos(u); }
    this.d = o; return this;
  }
}

// a loop built of grains: everything that sticks out at the end comes back in at the start, so there is no seam at all
export class Ring extends Sig {
  grain(at, len, fn) { // fn(t) → sample
    const { d, sr } = this, n = d.length, s = Math.round(at * sr), m = Math.round(len * sr);
    for (let i = 0; i < m; i++) { let k = (s + i) % n; if (k < 0) k += n; d[k] += fn(i / sr, i); }
    return this;
  }
  put(sig, at, g = 1) { const { d } = this, n = d.length, s = Math.round(at * this.sr), x = sig.d; for (let i = 0; i < x.length; i++) d[(s + i) % n] += x[i] * g; return this; }
  // filters on a ring run twice, so that they are already swinging where the loop begins
  round(fn) { const n = this.n, two = new Sig(0, this.sr, new Float32Array(n * 2)); two.d.set(this.d); two.d.set(this.d, n); fn(two); this.d.set(two.d.subarray(n)); return this; }
}

// how loud a sound seems (K-weighted level of its loudest 100 ms, linear), and its peak
export function loudness(chs, sr) {
  let pk = 0; const w = Math.round(0.1 * sr), hop = w >> 1; let best = 0; const sum = new Float64Array(Math.ceil(chs[0].length / hop) + 2);
  for (const c of chs) {
    for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > pk) pk = a; }
    const s = new Sig(0, sr, c.slice()).filt('hsh', 1500, 0.707, 4).hp(60, 0.5).d;
    for (let i = 0; i < s.length; i++) sum[(i / hop) | 0] += s[i] * s[i];
  }
  for (let i = 0; i + 1 < sum.length; i++) best = Math.max(best, sum[i] + sum[i + 1]);
  return { level: Math.sqrt(best / w / chs.length * (chs.length > 1 ? 2 : 1)), peak: pk };
}
// bring one channel or a pair to a loudness, but never let it clip
export function level(chs, sr, target = 0.2, top = 0.95) {
  const L = loudness(chs, sr), g = Math.min(target / (L.level || 1), top / (L.peak || 1));
  for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= g;
  return chs;
}
