// js/analysis/dsp.js — signal helpers of the song analyser (pure): resampling, biquad filters, robust statistics.

// ---------------------------------------------------------------------------------------------------------------
// Resampling
// ---------------------------------------------------------------------------------------------------------------
function besselI0(x) {
  let sum = 1, term = 1;
  const q = (x * x) / 4;
  for (let k = 1; k < 40; k++) {
    term *= q / (k * k);
    sum += term;
    if (term < 1e-12 * sum) break;
  }
  return sum;
}

function gcd(a, b) {
  while (b) { const t = a % b; a = b; b = t; }
  return a;
}

/**
 * Band-limited resampling with a Kaiser-windowed sinc, polyphase (exact phases for rational ratios).
 * Aliases are ≥ `atten` dB down outside a transition band of ±`trans`/2 around the new Nyquist frequency.
 * @param {Float32Array} x
 * @param {number} srIn
 * @param {number} srOut
 * @param {{atten?: number, trans?: number}} [opts]   atten in dB (default 46), trans = transition width as a share of the lower Nyquist (default 0.3)
 * @returns {Float32Array} a new array of round(x.length·srOut/srIn) samples
 */
export function resample(x, srIn, srOut, opts = {}) {
  const n = x.length;
  if (srIn === srOut || n === 0) return new Float32Array(x);
  const atten = opts.atten ?? 46, trans = opts.trans ?? 0.3;
  const m = Math.min(1, srOut / srIn);               // bandwidth scale relative to the input rate
  const fc = 0.5 * m;                                // cutoff (cycles per input sample), centre of the transition
  const delta = 0.5 * m * trans;                     // transition width
  let taps = Math.ceil((atten - 8) / (2.285 * 2 * Math.PI * delta)) + 1;
  taps += taps & 1;                                  // even
  const halfTaps = taps >> 1;
  const beta = atten > 50 ? 0.1102 * (atten - 8.7) : atten > 21 ? 0.5842 * Math.pow(atten - 21, 0.4) + 0.07886 * (atten - 21) : 0;
  // phases: exact when the ratio is a small rational number
  const a = Math.round(srIn), b = Math.round(srOut);
  let num = 0, den = 0, phases;
  if (a === srIn && b === srOut && b / gcd(a, b) <= 1024) {
    const g = gcd(a, b);
    num = a / g; den = b / g;                        // input step per output sample = num / den
    phases = den;
  } else {
    phases = 512;
  }
  const table = new Float32Array(phases * taps);
  const i0b = besselI0(beta);
  for (let p = 0; p < phases; p++) {
    const frac = p / phases;
    let sum = 0;
    for (let j = 0; j < taps; j++) {
      const t = j - halfTaps + 1 - frac;             // distance (input samples) from the output position
      const u = t / halfTaps;
      let w = 0;
      if (Math.abs(u) < 1) w = besselI0(beta * Math.sqrt(1 - u * u)) / i0b;
      const arg = 2 * fc * t;
      const s = Math.abs(arg) < 1e-9 ? 1 : Math.sin(Math.PI * arg) / (Math.PI * arg);
      const v = 2 * fc * s * w;
      table[p * taps + j] = v;
      sum += v;
    }
    for (let j = 0; j < taps; j++) table[p * taps + j] /= sum;   // unity gain at DC for every phase
  }
  const nOut = Math.max(1, Math.round((n * srOut) / srIn));
  const y = new Float32Array(nOut);
  const step = srIn / srOut;
  let ipos = 0, fnum = 0;                            // rational position: ipos + fnum / den
  const stepInt = den ? Math.floor(num / den) : 0, stepNum = den ? num % den : 0;
  for (let i = 0; i < nOut; i++) {
    let base, off;
    if (den) {
      base = ipos - halfTaps + 1;
      off = fnum * taps;
      ipos += stepInt; fnum += stepNum;
      if (fnum >= den) { fnum -= den; ipos++; }
    } else {
      const pos = i * step;
      let ip = Math.floor(pos);
      let ph = Math.round((pos - ip) * phases);
      if (ph >= phases) { ph = 0; ip++; }
      base = ip - halfTaps + 1;
      off = ph * taps;
    }
    let acc = 0;
    if (base >= 0 && base + taps <= n) {
      let j = 0;
      const end4 = taps - 3;
      for (; j < end4; j += 4) {
        acc += x[base + j] * table[off + j] + x[base + j + 1] * table[off + j + 1] +
          x[base + j + 2] * table[off + j + 2] + x[base + j + 3] * table[off + j + 3];
      }
      for (; j < taps; j++) acc += x[base + j] * table[off + j];
    } else {
      for (let j = 0; j < taps; j++) {
        const k = base + j;
        if (k >= 0 && k < n) acc += x[k] * table[off + j];
      }
    }
    y[i] = acc;
  }
  return y;
}

// ---------------------------------------------------------------------------------------------------------------
// Biquad filters (RBJ cookbook), direct form I, processing whole arrays
// ---------------------------------------------------------------------------------------------------------------
/**
 * Coefficients [b0, b1, b2, a1, a2] (a0 = 1) of a second-order filter.
 * @param {'lowpass'|'highpass'|'bandpass'} type   bandpass has 0 dB peak gain
 * @param {number} freq  Hz
 * @param {number} sr    Hz
 * @param {number} [q]   0.7071 = Butterworth
 */
export function biquadCoeffs(type, freq, sr, q = Math.SQRT1_2) {
  const w0 = 2 * Math.PI * Math.min(0.49, Math.max(1e-5, freq / sr));
  const cs = Math.cos(w0), sn = Math.sin(w0), alpha = sn / (2 * q);
  let b0, b1, b2;
  const a0 = 1 + alpha, a1 = -2 * cs, a2 = 1 - alpha;
  if (type === 'lowpass') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; }
  else if (type === 'highpass') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; }
  else { b0 = alpha; b1 = 0; b2 = -alpha; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

/**
 * Run one biquad over x[from..to) into out (may be x itself). State starts at rest.
 * @returns {Float32Array|Float64Array} out
 */
export function biquad(x, c, out = x, from = 0, to = x.length) {
  const b0 = c[0], b1 = c[1], b2 = c[2], a1 = c[3], a2 = c[4];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = from; i < to; i++) {
    const v = x[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

/** Zero-phase version: forward then backward over x[from..to) (in place on out). */
export function biquadZeroPhase(x, c, out = x, from = 0, to = x.length) {
  biquad(x, c, out, from, to);
  const b0 = c[0], b1 = c[1], b2 = c[2], a1 = c[3], a2 = c[4];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = to - 1; i >= from; i--) {
    const v = out[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Robust statistics
// ---------------------------------------------------------------------------------------------------------------
/** k-th smallest of a[lo..hi] (inclusive), reordering a in place (quickselect, median of three). */
export function selectKth(a, k, lo = 0, hi = a.length - 1) {
  while (hi > lo) {
    const mid = (lo + hi) >> 1;
    // median of three → pivot at mid
    if (a[mid] < a[lo]) { const t = a[mid]; a[mid] = a[lo]; a[lo] = t; }
    if (a[hi] < a[lo]) { const t = a[hi]; a[hi] = a[lo]; a[lo] = t; }
    if (a[hi] < a[mid]) { const t = a[hi]; a[hi] = a[mid]; a[mid] = t; }
    const pivot = a[mid];
    let i = lo, j = hi;
    while (i <= j) {
      while (a[i] < pivot) i++;
      while (a[j] > pivot) j--;
      if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; }
    }
    if (k <= j) hi = j;
    else if (k >= i) lo = i;
    else return a[k];
  }
  return a[k];
}

/**
 * Percentile p (0..1) of the values (linear interpolation is not used: nearest rank). Does not change `values`.
 * Returns 0 for an empty input.
 */
export function percentile(values, p) {
  const n = values.length;
  if (n === 0) return 0;
  const tmp = Float64Array.from(values);
  const k = Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))));
  return selectKth(tmp, k);
}

/** Median of the values (0 for an empty input). Does not change `values`. */
export function median(values) { return percentile(values, 0.5); }

/** Mean of the values (0 for an empty input). */
export function mean(values) {
  let s = 0;
  for (let i = 0; i < values.length; i++) s += values[i];
  return values.length ? s / values.length : 0;
}

/**
 * Slowly varying local percentile of a curve: evaluated every `hop` samples over ±`half` samples and linearly
 * interpolated in between (cheap stand-in for a moving median).
 * @param {Float32Array|Float64Array} x
 * @param {number} half     half window, samples
 * @param {number} hop      evaluation step, samples
 * @param {number} p        percentile 0..1
 * @returns {Float32Array} same length as x
 */
export function movingPercentile(x, half, hop, p) {
  const n = x.length;
  const out = new Float32Array(n);
  if (n === 0) return out;
  hop = Math.max(1, hop | 0);
  const nk = Math.floor((n - 1) / hop) + 2;
  const knots = new Float64Array(nk);
  const tmp = new Float64Array(2 * half + 1);
  for (let k = 0; k < nk; k++) {
    const c = Math.min(n - 1, k * hop);
    const a = Math.max(0, c - half), b = Math.min(n - 1, c + half);
    const m = b - a + 1;
    for (let i = 0; i < m; i++) tmp[i] = x[a + i];
    knots[k] = selectKth(tmp, Math.min(m - 1, Math.max(0, Math.round(p * (m - 1)))), 0, m - 1);
  }
  for (let i = 0; i < n; i++) {
    const f = i / hop, k = Math.floor(f), u = f - k;
    out[i] = knots[k] * (1 - u) + knots[Math.min(nk - 1, k + 1)] * u;
  }
  return out;
}

/** Centred moving average over ±half samples (edges use the available part). Returns a new Float32Array. */
export function movingAverage(x, half) {
  const n = x.length;
  const out = new Float32Array(n);
  if (n === 0) return out;
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + x[i];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - half), b = Math.min(n, i + half + 1);
    out[i] = (pre[b] - pre[a]) / (b - a);
  }
  return out;
}

/** Clamp v to [lo, hi]. */
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/** Round to `digits` decimals (for compact JSON). */
export function roundTo(v, digits) {
  const m = Math.pow(10, digits);
  return Math.round(v * m) / m;
}
