// js/analysis/spectral.js — the one STFT pass of the song analyser (pure).
// Mid signal at ~22.05 kHz, 1024-point Hann frames every 128 samples (≈5.8 ms). Per frame it keeps band energies and
// band-wise log spectral flux (SuperFlux-like: max filter over ±1 bin, lag 2 frames) with the flux "flatness"
// (noise vs. tonal rise). Every second frame it also builds a centre-weighted harmonic-summation pitch salience
// (top candidates kept) and a chroma vector, for the melody and the downbeat / section logic. A streaming harmonic–
// percussive separation (median filtering) gives the salience the harmonic part only (drum noise does not blur the
// pitch) and adds the percussive part of the air band (hat attacks under sustained bright sounds).
import { RealFFT, hannWindow } from './fft.js';

/** Onset bands in Hz: sub, low, low-mid, mid, high. */
export const BANDS = [[25, 120], [120, 300], [300, 1500], [1500, 5000], [5000, 10000]];
export const NBANDS = BANDS.length;
/** Finer bands for drum typing only (onsets.js): sub, kick body, snare body, low-mid, clap, presence, hat low, air
 *  (energy per frame; for the air band also the energy and log flux of its percussive part). */
export const FBANDS = [[30, 90], [90, 180], [180, 400], [400, 900], [900, 1800], [1800, 3600], [3600, 7000], [7000, 11000]];
export const NFB = FBANDS.length;
/** Pitch salience grid: MIDI SAL_LO..SAL_HI in steps of 1/SAL_RES semitone. */
export const SAL_LO = 40, SAL_HI = 88, SAL_RES = 5;
/** Number of pitch candidates kept per melody frame. */
export const NCAND = 4;
/** Lead-range prior: candidates below MIDI PC lose PH of their salience per octave; side / mid ratio at which a bin
 *  stops counting for the lead (wide synth leads are common, so only clearly side-only content is dropped). */
const PC = 64, PH = 0.5, SIDE = 1;
/** Harmonic–percussive separation (median filtering, Fitzgerald 2010): time-median length in melody frames (every
 *  second frame, so 2·(HL−1)+1 frames ≈ 100 ms), frequency-median length in bins (≈ 370 Hz). */
const HL = 9, HF = 17;

/** Replace one value (oldV, present) of the sorted window S[o .. o+len) by newV, keeping it sorted. */
function slideSorted(S, o, len, oldV, newV) {
  let q = o;
  while (S[q] < oldV) q++;
  if (newV > oldV) { const e = o + len - 1; while (q < e && S[q + 1] < newV) { S[q] = S[q + 1]; q++; } }
  else { while (q > o && S[q - 1] > newV) { S[q] = S[q - 1]; q--; } }
  S[q] = newV;
}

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
  // fine-band energy
  const fE = [];
  for (let b = 0; b < NFB; b++) fE.push(new Float32Array(nFrames));
  const rms = new Float32Array(nFrames);
  const dpos = new Float64Array(nb);
  const dLo = bandLo[0], dHi = bandHi[NBANDS - 1];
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
  // cos² (u·π/2) on u ∈ [−1, 1], tabulated (linear interpolation, error < 1e-6)
  const CWH = 1024, cw2 = new Float64Array(2 * CWH + 2);
  for (let q = 0; q <= 2 * CWH + 1; q++) { const c = Math.cos(((q / CWH) - 1) * Math.PI * 0.5); cw2[q] = c * c; }
  const l2h = new Float64Array(12);
  for (let h = 1; h <= 12; h++) { hw[h - 1] = Math.pow(0.82, h - 1); l2h[h - 1] = 12 * Math.log2(h); }
  let lastP = -1;

  // HPSS: harmonic = median over time, percussive = median over frequency of the magnitude, soft (Wiener) masks.
  // Only two ranges are separated: the salience range (harmonic part → lead pitch, every second frame) and the air band
  // 7–11 kHz (percussive part → hat attacks, every frame). Frame i is processed once frame i + HD is known; the
  // separated spectra live for one frame only.
  const HM = HL >> 1, HFH = HF >> 1, HD = 2 * HM, HR = HD + 1;
  const kH0 = kLoP - 1, kH1 = kHiP + 1, kA0 = fLo[NFB - 1] - 1, kA1 = Math.min(half, fHi[NFB - 1] + 1);
  const mRing = new Float32Array(HR * nb), rmsRing = new Float32Array(HR);
  const hRing = new Float32Array(HL * nb), hSort = new Float32Array(HL * nb);
  const fwin = new Float32Array(HF), magP = new Float64Array(nb), magH = new Float64Array(nb);
  const ringA = [new Float32Array(nb), new Float32Array(nb), new Float32Array(nb)];
  const airE = new Float32Array(nFrames), airFlux = new Float32Array(nFrames);
  // separate bins k0..k1 of the frame at mRing offset r (needs the time medians of those bins)
  const separate = (r, k0, k1) => {
    for (let d = 0; d < HF; d++) { const kk = k0 - HFH - 1 + d; fwin[d] = kk >= 0 && kk < nb ? mRing[r + kk] : 0; }
    fwin.sort();
    for (let k = k0; k <= k1; k++) {
      const kin = k + HFH, kout = k - HFH - 1;
      slideSorted(fwin, 0, HF, kout >= 0 ? mRing[r + kout] : 0, kin < nb ? mRing[r + kin] : 0);
      const p = fwin[HFH], h = hSort[k * HL + HM], p2 = p * p, dd = h * h + p2;
      const v = mRing[r + k];
      magP[k] = dd > 0 ? (v * p2) / dd : 0.5 * v;
      magH[k] = v - magP[k];
    }
  };
  const timeMedian = (r, w, k0, k1) => {
    for (let k = k0; k <= k1; k++) { const v = mRing[r + k]; slideSorted(hSort, k * HL, HL, hRing[w + k], v); hRing[w + k] = v; }
  };
  let ev = 0;
  for (let ii = 0; ii < nFrames + HD; ii++) {
    const mr = (ii % HR) * nb;
    if (ii < nFrames) {
      const c0 = ii * hop - half;
      let e0 = 0;
      for (let j = 0; j < N; j++) {
        const s = c0 + j;
        const v = s >= 0 && s < n ? mid[s] : 0;
        buf[j] = v * win[j];
        e0 += v * v;
      }
      rmsRing[ii % HR] = Math.sqrt(e0 / N) * gain;
      fft.magnitudes(buf, mag, scale);
      for (let k = 0; k < nb; k++) mRing[mr + k] = mag[k];
    } else mRing.fill(0, mr, mr + nb);
    if ((ii & 1) === 0) {
      // the time-median windows hold the even frames ii − 2·HD … ii
      const w = (ev++ % HL) * nb;
      timeMedian(mr, w, kH0, kH1); timeMedian(mr, w, kA0, kA1);
    }
    const i = ii - HD;
    if (i < 0) continue;
    const r = (i % HR) * nb;
    for (let k = 0; k < nb; k++) mag[k] = mRing[r + k];
    if ((i & 1) === 0) separate(r, kH0, kH1);
    separate(r, kA0, kA1);
    const c = i * hop - half;
    rms[i] = rmsRing[i % HR];
    // log spectrum into the ring, band energies
    const Y = ring[i % 3], P = ring[(i + 1) % 3];      // P = frame i−2
    for (let k = dLo - 1; k <= dHi + 1; k++) Y[k] = Math.log1p(1000 * mag[k]);
    for (let b = 0; b < NBANDS; b++) {
      let s = 0;
      for (let k = bandLo[b]; k <= bandHi[b]; k++) s += mag[k] * mag[k];
      bandE[b][i] = s;
    }
    if (i >= 2) {
      // positive log difference per bin against the max of its neighbours two frames back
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
        let e2 = 0;
        for (let k = fLo[b]; k <= fHi[b]; k++) e2 += mag[k] * mag[k];
        fE[b][i] = e2;
      }
    }
    {
      // percussive part of the air band: energy and log flux (same max filter and lag as above)
      const YA = ringA[i % 3], PA = ringA[(i + 1) % 3];
      let e2 = 0, fl = 0;
      for (let k = kA0; k <= kA1; k++) YA[k] = Math.log1p(1000 * magP[k]);
      for (let k = kA0 + 1; k < kA1; k++) {
        e2 += magP[k] * magP[k];
        if (i < 2) continue;
        let pm = PA[k];
        if (PA[k - 1] > pm) pm = PA[k - 1];
        if (PA[k + 1] > pm) pm = PA[k + 1];
        const d = YA[k] - pm;
        if (d > 0) fl += d;
      }
      if (i >= 2) { airE[i] = e2; airFlux[i] = fl; }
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
        for (let k = kH0; k <= kH1; k++) {
          const r = magS[k] / (mag[k] + 1e-12);
          const w = r >= SIDE ? 0 : 1 - r / SIDE;
          mw[k] = magH[k] * w;
        }
      } else {
        for (let k = kH0; k <= kH1; k++) mw[k] = magH[k];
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
          const m = m1 - l2h[h - 1];
          if (m < SAL_LO - 0.5) break;
          if (m > SAL_HI + 0.5) continue;
          const x = (m - SAL_LO) * SAL_RES, x0 = Math.round(x);
          const wgt = a * hw[h - 1];
          for (let d = -2; d <= 2; d++) {
            const gi = x0 + d;
            if (gi < 0 || gi >= G) continue;
            const u = (gi - x) / 2.5;
            if (u <= -1 || u >= 1) continue;
            const ut = (u + 1) * CWH, u0 = ut | 0;
            sal[gi] += wgt * (cw2[u0] + (ut - u0) * (cw2[u0 + 1] - cw2[u0]));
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
  return { N, hop, sr, frameRate: sr / hop, nFrames, bandE, flux, fluxSq, bandBins, fE, rms, nM, cand, chroma, mEnergy, harm, airE, airFlux };
}
