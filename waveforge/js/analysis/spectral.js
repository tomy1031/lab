// js/analysis/spectral.js — the one STFT pass of the song analyser (pure).
// Mid signal at ~22.05 kHz, 1024-point Hann frames every 128 samples (≈5.8 ms). Per frame it keeps band energies and
// band-wise log spectral flux (SuperFlux-like: max filter over ±1 bin, lag 2 frames) with the flux "flatness"
// (noise vs. tonal rise). Every second frame it also builds a centre-weighted harmonic-summation pitch salience
// (top candidates kept) and a chroma vector, for the melody and the downbeat / section logic.
import { RealFFT, hannWindow } from './fft.js';

/** Onset bands in Hz: sub, low, low-mid, mid, high. */
export const BANDS = [[25, 120], [120, 300], [300, 1500], [1500, 5000], [5000, 10000]];
export const NBANDS = BANDS.length;
/** Finer bands for drum typing only (onsets.js): sub, kick body, snare body, low-mid, clap, presence, hat low, air
 *  (energy and log flux per frame). */
export const FBANDS = [[30, 90], [90, 180], [180, 400], [400, 900], [900, 1800], [1800, 3600], [3600, 7000], [7000, 11000]];
export const NFB = FBANDS.length;
/** Pitch salience grid: MIDI SAL_LO..SAL_HI in steps of 1/SAL_RES semitone. */
export const SAL_LO = 40, SAL_HI = 88, SAL_RES = 5;
/** Number of pitch candidates kept per melody frame. */
export const NCAND = 4;
/** Lead-range prior: candidates below MIDI PC lose PH of their salience per octave; side / mid ratio at which a bin
 *  stops counting for the lead (wide synth leads are common, so only clearly side-only content is dropped). */
const PC = 64, PH = 0.5, SIDE = 0.3;

/**
 * Run the STFT pass.
 * @param {Float32Array} mid   mid signal at sr
 * @param {Float32Array|null} side  side signal at sr (null for mono)
 * @param {number} sr
 * @param {number} gain       level normalisation applied to magnitudes
 * @param {(f:number)=>void} [progress]  0..1 of this pass
 */
export function spectralPass(mid, side, sr, gain, progress) {
  const N = 1024, hop = 128, half = N >> 1, nb = half + 1;
  const n = mid.length;
  const nFrames = Math.max(1, Math.ceil(n / hop));
  const fft = new RealFFT(N), win = hannWindow(N);
  const buf = new Float64Array(N), re = new Float64Array(nb), im = new Float64Array(nb);
  const mag = new Float64Array(nb), magS = new Float64Array(nb), mw = new Float64Array(nb);
  const ring = [new Float32Array(nb), new Float32Array(nb), new Float32Array(nb)];
  const scale = (4 / N) * gain;
  const binOf = (f) => Math.round((f * N) / sr);
  const bandLo = [], bandHi = [], bandOf = new Int8Array(nb).fill(-1);
  for (let b = 0; b < NBANDS; b++) {
    const lo = Math.max(1, binOf(BANDS[b][0])), hi = Math.min(half - 1, binOf(BANDS[b][1]) - 1);
    bandLo.push(lo); bandHi.push(Math.max(lo, hi));
    for (let k = lo; k <= hi; k++) bandOf[k] = b;
  }
  const bandE = [], flux = [], fluxSq = [];
  for (let b = 0; b < NBANDS; b++) {
    bandE.push(new Float32Array(nFrames)); flux.push(new Float32Array(nFrames)); fluxSq.push(new Float32Array(nFrames));
  }
  const fLo = [], fHi = [];
  for (let b = 0; b < NFB; b++) { const lo = Math.max(1, binOf(FBANDS[b][0])); fLo.push(lo); fHi.push(Math.max(lo, Math.min(half - 1, binOf(FBANDS[b][1]) - 1))); }
  // fine-band energy and log flux
  const fE = [], fFlux = [];
  for (let b = 0; b < NFB; b++) { fE.push(new Float32Array(nFrames)); fFlux.push(new Float32Array(nFrames)); }
  const rms = new Float32Array(nFrames);
  const dpos = new Float64Array(nb);
  const dLo = Math.min(bandLo[0], fLo[0]), dHi = Math.max(bandHi[NBANDS - 1], fHi[NFB - 1]);
  // melody / chroma frames (every second frame)
  const nM = Math.ceil(nFrames / 2);
  const cand = new Float32Array(nM * NCAND * 2);       // [midi, salience] × NCAND
  const chroma = new Float32Array(nM * 12);
  const mEnergy = new Float32Array(nM), harm = new Float32Array(nM);
  let lastMean = 0;
  const G = (SAL_HI - SAL_LO) * SAL_RES + 1;
  const sal = new Float64Array(G);
  const kLoP = Math.max(2, binOf(75)), kHiP = Math.min(half - 2, binOf(5000));
  const chromaBin = new Int8Array(nb).fill(-1);
  for (let k = binOf(60); k <= binOf(2100); k++) {
    const m = 69 + 12 * Math.log2((k * sr) / N / 440);
    chromaBin[k] = ((Math.round(m) % 12) + 12) % 12;
  }
  const pkF = new Float64Array(256), pkA = new Float64Array(256);
  const hw = new Float64Array(12);
  for (let h = 1; h <= 12; h++) hw[h - 1] = Math.pow(0.82, h - 1);
  let lastP = -1;

  for (let i = 0; i < nFrames; i++) {
    const c = i * hop - half;
    let e = 0;
    for (let j = 0; j < N; j++) {
      const s = c + j;
      const v = s >= 0 && s < n ? mid[s] : 0;
      buf[j] = v * win[j];
      e += v * v;
    }
    rms[i] = Math.sqrt(e / N) * gain;
    fft.magnitudes(buf, mag, scale);
    // log spectrum into the ring, band energies
    const Y = ring[i % 3], P = ring[(i + 1) % 3];      // P = frame i−2
    for (let k = 0; k < nb; k++) Y[k] = Math.log1p(1000 * mag[k]);
    for (let b = 0; b < NBANDS; b++) {
      let s = 0;
      for (let k = bandLo[b]; k <= bandHi[b]; k++) s += mag[k] * mag[k];
      bandE[b][i] = s;
    }
    if (i >= 2) {
      // positive log difference per bin against the max of its neighbours two frames back (shared by both band sets)
      for (let k = dLo; k <= dHi; k++) {
        let pm = P[k];
        if (P[k - 1] > pm) pm = P[k - 1];
        if (P[k + 1] > pm) pm = P[k + 1];
        const d = Y[k] - pm;
        dpos[k] = d > 0 ? d : 0;
      }
      for (let b = 0; b < NBANDS; b++) {
        let s = 0, s2 = 0;
        for (let k = bandLo[b]; k <= bandHi[b]; k++) { const d = dpos[k]; s += d; s2 += d * d; }
        flux[b][i] = s; fluxSq[b][i] = s2;
      }
      for (let b = 0; b < NFB; b++) {
        let s = 0, e2 = 0;
        for (let k = fLo[b]; k <= fHi[b]; k++) { s += dpos[k]; e2 += mag[k] * mag[k]; }
        fFlux[b][i] = s; fE[b][i] = e2;
      }
    }
    // melody / chroma every second frame
    if ((i & 1) === 0) {
      const mi = i >> 1;
      if (side) {
        for (let j = 0; j < N; j++) {
          const s = c + j;
          buf[j] = (s >= 0 && s < n ? side[s] : 0) * win[j];
        }
        fft.magnitudes(buf, magS, scale);
        for (let k = 0; k < nb; k++) {
          const r = magS[k] / (mag[k] + 1e-12);
          const w = r >= SIDE ? 0 : 1 - r / SIDE;
          mw[k] = mag[k] * w;
        }
      } else {
        for (let k = 0; k < nb; k++) mw[k] = mag[k];
      }
      // chroma of the full mid
      const ch = mi * 12;
      for (let k = 0; k < nb; k++) { const cb = chromaBin[k]; if (cb >= 0) chroma[ch + cb] += mag[k]; }
      // spectral peaks of the centre-weighted spectrum
      let mx = 0;
      for (let k = kLoP; k <= kHiP; k++) if (mw[k] > mx) mx = mw[k];
      let np = 0, en = 0;
      const floor = mx * 0.01;
      if (mx > 1e-7) {
        for (let k = kLoP; k <= kHiP && np < 256; k++) {
          const v = mw[k];
          en += v * v;
          if (v > floor && v > mw[k - 1] && v >= mw[k + 1]) {
            const a = Math.log(mw[k - 1] + 1e-12), bb = Math.log(v), g = Math.log(mw[k + 1] + 1e-12);
            const den = a - 2 * bb + g;
            let p = den < 0 ? (0.5 * (a - g)) / den : 0;
            if (p > 0.5) p = 0.5; else if (p < -0.5) p = -0.5;
            pkF[np] = ((k + p) * sr) / N;
            pkA[np] = Math.exp(bb - 0.25 * (a - g) * p);
            np++;
          }
        }
      }
      mEnergy[mi] = en;
      sal.fill(0);
      for (let q = 0; q < np; q++) {
        const f = pkF[q], a = Math.sqrt(pkA[q]);
        const m1 = 69 + 12 * Math.log2(f / 440);
        for (let h = 1; h <= 12; h++) {
          const m = m1 - 12 * Math.log2(h);
          if (m < SAL_LO - 0.5) break;
          if (m > SAL_HI + 0.5) continue;
          const x = (m - SAL_LO) * SAL_RES, x0 = Math.round(x);
          const wgt = a * hw[h - 1];
          for (let d = -2; d <= 2; d++) {
            const gi = x0 + d;
            if (gi < 0 || gi >= G) continue;
            const u = (gi - x) / 2.5;
            if (u <= -1 || u >= 1) continue;
            const cw = Math.cos(u * Math.PI * 0.5);
            sal[gi] += wgt * cw * cw;
          }
        }
      }
      // top candidates (local maxima); harmonicity = peak / mean of the salience (noise ≈ 2, a clear tone ≫ 5)
      const base = mi * NCAND * 2;
      let smean = 0;
      for (let g = 0; g < G; g++) smean += sal[g];
      smean /= G;
      lastMean = smean;
      for (let g = 1; g < G - 1; g++) {
        const v = sal[g];
        if (v <= 0 || v < sal[g - 1] || v < sal[g + 1]) continue;
        // prefer the 150–1000 Hz region a little (lead range)
        const den = sal[g - 1] - 2 * v + sal[g + 1];
        const p = den < 0 ? (0.5 * (sal[g - 1] - sal[g + 1])) / den : 0;
        const midi = SAL_LO + (g + p) / SAL_RES;
        const pr = Math.min(midi < 50 ? 0.6 + 0.04 * (midi - 40) : 1, midi < PC ? Math.max(0.4, 1 - (PH * (PC - midi)) / 12) : 1);
        const sv = v * pr;
        // insert into sorted top list
        let slot = -1;
        for (let t = 0; t < NCAND; t++) if (sv > cand[base + t * 2 + 1]) { slot = t; break; }
        if (slot < 0) continue;
        for (let t = NCAND - 1; t > slot; t--) { cand[base + t * 2] = cand[base + (t - 1) * 2]; cand[base + t * 2 + 1] = cand[base + (t - 1) * 2 + 1]; }
        cand[base + slot * 2] = midi; cand[base + slot * 2 + 1] = sv;
      }
    }
    if ((i & 1) === 0) { const mi = i >> 1; const top = cand[mi * NCAND * 2 + 1]; harm[mi] = top > 0 ? top / (lastMean + 1e-12) : 0; }
    if (progress && i - lastP > nFrames / 50) { lastP = i; progress(i / nFrames); }
  }
  const bandBins = bandLo.map((lo, b) => bandHi[b] - lo + 1);
  return { N, hop, sr, frameRate: sr / hop, nFrames, bandE, flux, fluxSq, bandBins, fE, fFlux, rms, nM, cand, chroma, mEnergy, harm };
}
