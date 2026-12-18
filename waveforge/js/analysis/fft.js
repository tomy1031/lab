// js/analysis/fft.js — a small real-input FFT for the song analyser (pure; no allocation per transform).
// A real transform of length N is done with one complex radix-2 FFT of length N/2 plus a post-pass.

/** Smallest power of two ≥ n. */
export function nextPow2(n) {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/**
 * Forward FFT of real signals of a fixed power-of-two length. Make one per size and reuse it.
 * Not normalised: X[k] = Σ x[n]·e^(−2πikn/N).
 */
export class RealFFT {
  /** @param {number} size transform length N (a power of two ≥ 8) */
  constructor(size) {
    if (size < 8 || (size & (size - 1)) !== 0) throw new Error('RealFFT: size must be a power of two ≥ 8');
    this.size = size;
    const h = this.half = size >> 1;
    // bit reversal for the half-length complex FFT
    const bits = Math.round(Math.log2(h));
    this._rev = new Uint32Array(h);
    for (let i = 0; i < h; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      this._rev[i] = r;
    }
    // twiddles of the complex FFT: e^(−2πik/h), k < h/2
    const q = h >> 1;
    this._cos = new Float64Array(q);
    this._sin = new Float64Array(q);
    for (let k = 0; k < q; k++) {
      const a = (2 * Math.PI * k) / h;
      this._cos[k] = Math.cos(a);
      this._sin[k] = Math.sin(a);
    }
    // twiddles of the post-pass: e^(−2πik/N), k ≤ h
    this._pc = new Float64Array(h + 1);
    this._ps = new Float64Array(h + 1);
    for (let k = 0; k <= h; k++) {
      const a = (2 * Math.PI * k) / size;
      this._pc[k] = Math.cos(a);
      this._ps[k] = Math.sin(a);
    }
    this._zr = new Float64Array(h);
    this._zi = new Float64Array(h);
  }

  /** In-place complex FFT of the packed half-length buffers. */
  _cfft() {
    const h = this.half, zr = this._zr, zi = this._zi, cos = this._cos, sin = this._sin;
    // stage len = 2 (no multiplications)
    for (let i = 0; i < h; i += 2) {
      const ar = zr[i], ai = zi[i], br = zr[i + 1], bi = zi[i + 1];
      zr[i] = ar + br; zi[i] = ai + bi;
      zr[i + 1] = ar - br; zi[i + 1] = ai - bi;
    }
    // stage len = 4 (twiddles 1 and −i)
    if (h >= 4) {
      for (let i = 0; i < h; i += 4) {
        let ar = zr[i], ai = zi[i], br = zr[i + 2], bi = zi[i + 2];
        zr[i] = ar + br; zi[i] = ai + bi;
        zr[i + 2] = ar - br; zi[i + 2] = ai - bi;
        ar = zr[i + 1]; ai = zi[i + 1]; br = zr[i + 3]; bi = zi[i + 3];
        // (br + i·bi)·(−i) = bi − i·br
        zr[i + 1] = ar + bi; zi[i + 1] = ai - br;
        zr[i + 3] = ar - bi; zi[i + 3] = ai + br;
      }
    }
    for (let len = 8; len <= h; len <<= 1) {
      const half = len >> 1, step = h / len;
      for (let i = 0; i < h; i += len) {
        for (let j = 0, k = 0; j < half; j++, k += step) {
          const wr = cos[k], wi = -sin[k];
          const a = i + j, b = a + half;
          const xr = zr[b], xi = zi[b];
          const tr = xr * wr - xi * wi, ti = xr * wi + xi * wr;
          const ur = zr[a], ui = zi[a];
          zr[b] = ur - tr; zi[b] = ui - ti;
          zr[a] = ur + tr; zi[a] = ui + ti;
        }
      }
    }
  }

  /**
   * Spectrum of x[0..N−1] (x must already be windowed).
   * @param {ArrayLike<number>} x     at least N samples
   * @param {Float64Array} re         N/2+1 values out
   * @param {Float64Array} im         N/2+1 values out
   */
  forward(x, re, im) {
    const h = this.half, rev = this._rev, zr = this._zr, zi = this._zi;
    for (let n = 0; n < h; n++) {
      const r = rev[n];
      zr[r] = x[2 * n];
      zi[r] = x[2 * n + 1];
    }
    this._cfft();
    const pc = this._pc, ps = this._ps;
    for (let k = 0; k <= h; k++) {
      const ka = k === h ? 0 : k, kb = k === 0 ? 0 : h - k;
      const ar = zr[ka], ai = zi[ka], br = zr[kb], bi = zi[kb];
      const er = 0.5 * (ar + br), ei = 0.5 * (ai - bi);
      const or = 0.5 * (ai + bi), oi = -0.5 * (ar - br);
      const c = pc[k], s = ps[k];
      re[k] = er + c * or + s * oi;
      im[k] = ei + c * oi - s * or;
    }
  }

  /**
   * Magnitudes |X[k]|·scale of x[0..N−1] (already windowed) into mag[0..N/2].
   * @param {ArrayLike<number>} x
   * @param {Float32Array|Float64Array} mag  N/2+1 values out
   * @param {number} [scale]
   */
  magnitudes(x, mag, scale = 1) {
    const h = this.half, rev = this._rev, zr = this._zr, zi = this._zi;
    for (let n = 0; n < h; n++) {
      const r = rev[n];
      zr[r] = x[2 * n];
      zi[r] = x[2 * n + 1];
    }
    this._cfft();
    const pc = this._pc, ps = this._ps;
    for (let k = 0; k <= h; k++) {
      const ka = k === h ? 0 : k, kb = k === 0 ? 0 : h - k;
      const ar = zr[ka], ai = zi[ka], br = zr[kb], bi = zi[kb];
      const er = 0.5 * (ar + br), ei = 0.5 * (ai - bi);
      const or = 0.5 * (ai + bi), oi = -0.5 * (ar - br);
      const c = pc[k], s = ps[k];
      const xr = er + c * or + s * oi, xi = ei + c * oi - s * or;
      mag[k] = Math.sqrt(xr * xr + xi * xi) * scale;
    }
  }
}

/** A periodic Hann window of length n. */
export function hannWindow(n) {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
  return w;
}

/**
 * Autocorrelation of a real sequence by FFT (biased: r[lag] = Σ x[i]·x[i+lag], no normalisation).
 * @param {ArrayLike<number>} x
 * @param {number} maxLag     lags 0..maxLag are returned
 * @returns {Float64Array}
 */
export function autocorrelate(x, maxLag) {
  const n = x.length;
  maxLag = Math.max(0, Math.min(maxLag, n - 1));
  const size = nextPow2(Math.max(8, n + maxLag + 1));
  const fft = new RealFFT(size);
  const buf = new Float64Array(size);
  for (let i = 0; i < n; i++) buf[i] = x[i];
  const h = size >> 1;
  const re = new Float64Array(h + 1), im = new Float64Array(h + 1);
  fft.forward(buf, re, im);
  // the power spectrum is real and even: its inverse FFT is its forward FFT / size
  for (let k = 0; k <= h; k++) buf[k] = re[k] * re[k] + im[k] * im[k];
  for (let k = 1; k < h; k++) buf[size - k] = buf[k];
  fft.forward(buf, re, im);
  const out = new Float64Array(maxLag + 1);
  for (let l = 0; l <= maxLag; l++) out[l] = re[l] / size;
  return out;
}
