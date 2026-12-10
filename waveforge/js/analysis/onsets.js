// js/analysis/onsets.js — percussive onset detection and drum typing (pure).
// Per-band adaptive peak picking on the spectral flux of spectral.js, clustering of simultaneous band peaks into
// events (an event just before a stronger one is the same sound entering the window early and is dropped), multi-label
// typing from the attack (coarse-band rises relative to the song's loudest, decay, noise-vs-tonal flux flatness, and
// fine-band jumps / levels / decays: layered kick + snare + hat hits are common in real mixes), then refinement of every
// hit to its attack on the full-rate signal (a kick under a loud bass by its click) and its pan from the L / R attack.
import { NBANDS, NFB } from './spectral.js';
import { movingPercentile, percentile, biquadCoeffs, biquad, clamp } from './dsp.js';

/** Clustering window of band peaks (frames), ghost window (frames), hat attack floor (dB), snare noise floor (dB),
 *  sustain limit of a snare on a kick (fd 1.8–3.6 kHz + 3.6–7 kHz). */
const CLW = 3, GHOST = 5, HJ = 1.5, NU = 1.5, SQ = 2.2;
/** Hat attack floor (dB) on the percussive part of the air band: the soft HPSS mask makes a stationary noise fluctuate
 *  about twice as much there as in the mix (white noise: ≈ 2 dB vs ≈ 1 dB), so twice HJ. */
const HJA = 2 * HJ;
const FL3 = 0.33;   // flux flatness (1.5–5 kHz) of a soft snare

/** Adaptive threshold of one detection function: moving median + k·MAD + a floor. */
function threshold(f, fr, k, floorShare) {
  const half = Math.round(0.75 * fr), hop = 8;
  const med = movingPercentile(f, half, hop, 0.5);
  const dev = new Float32Array(f.length);
  for (let i = 0; i < f.length; i++) dev[i] = Math.abs(f[i] - med[i]);
  const mad = movingPercentile(dev, half, hop, 0.5);
  const floor = floorShare * percentile(f, 0.995) + 1e-6;
  const th = new Float32Array(f.length);
  for (let i = 0; i < f.length; i++) th[i] = med[i] + k * 1.4826 * mad[i] + floor;
  return th;
}

/**
 * Detect and type percussive onsets.
 * @param {ReturnType<import('./spectral.js').spectralPass>} sp
 * @param {{channels: Float32Array[], sampleRate: number, gain: number}} src  the original (full-rate) audio
 * @returns {{onsets: Array<{t:number,type:string,strength:number,pan:number}>, events: Array, odf: Float32Array}}
 */
export function detectOnsets(sp, src) {
  const { nFrames, frameRate: fr, flux, bandE, fluxSq, bandBins } = sp;
  const ths = [], peaks = [];
  const refr = Math.round(0.04 * fr);
  for (let b = 0; b < NBANDS; b++) {
    const f = flux[b];
    const th = threshold(f, fr, 3.0, 0.06);
    ths.push(th);
    let last = -1e9, lastV = 0;
    for (let i = 3; i < nFrames - 3; i++) {
      const v = f[i];
      if (v <= th[i]) continue;
      if (v < f[i - 1] || v < f[i - 2] || v < f[i - 3] || v <= f[i + 1] || v < f[i + 2] || v < f[i + 3]) continue;
      if (i - last < refr) {
        if (v > lastV) { peaks[peaks.length - 1] = { i, b, v, r: v / th[i] }; last = i; lastV = v; }
        continue;
      }
      peaks.push({ i, b, v, r: v / th[i] });
      last = i; lastV = v;
    }
  }
  peaks.sort((a, c) => a.i - c.i || a.b - c.b);
  // cluster band peaks into events
  const clusters = [];
  for (const p of peaks) {
    const cl = clusters[clusters.length - 1];
    if (cl && p.i - cl.i0 <= CLW) { cl.p.push(p); if (p.r > cl.rmax) { cl.rmax = p.r; cl.i = p.i; } }
    else clusters.push({ i0: p.i, i: p.i, rmax: p.r, p: [p] });
  }
  // fine-band references: the song's median band level
  const fmed = [];
  for (let b = 0; b < NFB; b++) fmed.push(percentile(sp.fE[b], 0.5) + 1e-12);
  // the percussive part of the air band (spectral.js HPSS): hat attacks, also under bright sustained sounds
  const airTh = threshold(sp.airFlux, fr, 3.0, 0.03);
  // features per event
  const events = [];
  for (const cl of clusters) {
    const f = cl.i;
    const ev = { frame: f, t: f / fr, rmax: cl.rmax, ratio: new Float32Array(NBANDS), rise: new Float32Array(NBANDS), decay: new Float32Array(NBANDS), flat: new Float32Array(NBANDS), jump: new Float32Array(NBANDS) };
    for (let b = 0; b < NBANDS; b++) {
      // flux ratio and flatness around the event
      let best = 0, bi = f;
      for (let i = Math.max(0, f - 3); i <= Math.min(nFrames - 1, f + 3); i++) {
        const r = flux[b][i] / ths[b][i];
        if (r > best) { best = r; bi = i; }
      }
      ev.ratio[b] = best;
      const s = flux[b][bi], s2 = fluxSq[b][bi];
      ev.flat[b] = s2 > 0 ? (s * s) / (bandBins[b] * s2) : 0;
      const E = bandE[b];
      let pre = Infinity, pk = 0, after = 0, na = 0;
      for (let i = Math.max(0, f - 9); i <= f - 3; i++) if (i >= 0 && E[i] < pre) pre = E[i];
      if (!isFinite(pre)) pre = 0;
      for (let i = Math.max(0, f - 1); i <= Math.min(nFrames - 1, f + 3); i++) if (E[i] > pk) pk = E[i];
      for (let i = f + 10; i <= Math.min(nFrames - 1, f + 13); i++) { after += E[i]; na++; }
      after = na ? after / na : 0;
      const rise = Math.max(0, pk - pre);
      ev.rise[b] = rise;
      let pm = 0, pn = 0;
      for (let i = Math.max(0, f - 9); i <= f - 3; i++) { pm += E[i]; pn++; }
      ev.jump[b] = 10 * Math.log10((pk + 1e-12) / ((pn ? pm / pn : 0) + 1e-12));
      ev.decay[b] = rise > 0 ? clamp((after - pre) / rise, 0, 2) : 1;
    }
    fineFeatures(ev, sp, f, fmed);
    airFeatures(ev, sp, f, airTh);
    events.push(ev);
  }
  // an event seen just before a stronger one (≤ ~30 ms) is usually the same sound entering the analysis window early
  {
    for (let k = events.length - 2; k >= 0; k--) {
      const a = events[k], b = events[k + 1];
      if (b.frame - a.frame <= GHOST && b.rmax >= a.rmax) events.splice(k, 1);
    }
  }
  // typing. Rises are compared with the loud events of the same band (nr ≈ 1 for the main hits of that band).
  const p95 = [];
  for (let b = 0; b < NBANDS; b++) {
    const v = events.filter((e) => e.ratio[b] > 1).map((e) => e.rise[b]);
    p95.push(percentile(v, 0.95) || 1e-12);
  }
  const nrOf = (ev, b) => ev.rise[b] / p95[b];
  // kick: the low-band (120–300 Hz) attack is among the song's loudest there and dies fast (a held / gliding bass
  // note or a sub swell does not), or a sub attack with a fast low decay; a hat or snare on top does not matter.
  for (const ev of events) {
    const r = ev.ratio, dec = ev.decay, j = ev.jump, nr = (b) => nrOf(ev, b);
    const lowHit = (r[1] > 1 && r[0] > 1.5 && nr(1) > 0.45 && j[1] > 6 && ev.fj[1] > 6 && dec[1] < 0.6) ||
      (r[0] > 2 && nr(0) > 0.5 && j[0] > 5 && Math.min(dec[0], dec[1]) < 0.5 && j[1] > 1.5 && ev.fj[1] > 8);
    // a snare's ≈ 200 Hz body: no sub rise, and its low band rings on (a kick's dies at once or its sub carries it)
    ev.isKick = lowHit && !(nr(0) < 0.1 && dec[1] > 0.1) && !((j[0] < 2 || nr(0) < 0.15) && j[3] > 8 && nr(4) > 0.5);
    ev.q = ev.rise[4] / (ev.rise[0] + ev.rise[1] + 1e-12);   // high-band rise per low rise: a kick's click is ≈ constant
  }
  // the kick's own click level: the low end of the high / low rise ratio over the song's kicks
  const kq = events.filter((e) => e.isKick).map((e) => e.q);
  const q0 = kq.length >= 8 ? percentile(kq, 0.2) : 0;
  const out = [];
  for (const ev of events) {
    const r = ev.ratio, dec = ev.decay, flat = ev.flat;
    const nr = (b) => nrOf(ev, b);
    ev.nr = Array.from(ev.rise, (_, b) => nr(b));
    const types = [];
    const fj = ev.fj, fl = ev.fl, fd = ev.fd, isKick = ev.isKick;
    // snare / clap: a loud noisy high attack (relative to the song's loudest ones) with a body in 180–400 Hz over its
    // usual level; on a kick the snare must also ring (not only the kick's click) above 7 kHz.
    const noiseUp = Math.max(fj[5], fj[6], fj[7]) > NU;      // an absolute attack, not a fluctuation of a steady noise
    const isSnare = noiseUp && isKick
      ? nr(4) > 0.25 && fd[7] > 0.05 && fd[5] + fd[6] < SQ && fj[2] > -2.5 && fl[5] - fl[7] > -8 && flat[3] > 0.15 && flat[2] > 0.11
      : noiseUp && nr(3) > 0.15 && r[1] < 8 && ((nr(4) > 0.6 && fl[2] > 5 && flat[3] > 0.16 && fj[2] > -1) ||
        // a softer snare: a noise-like 1.5–5 kHz rise (high flux flatness) with its body
        (nr(4) > 0.25 && flat[3] > FL3 && r[1] > 1 && fj[2] > 1));
    // hat / cymbal / shaker: an attack of the percussive part above 7 kHz over its adaptive threshold that does not
    // swell; on a kick it must clearly exceed the kick's own click
    const isHat = !isSnare && ev.ar > 0.9 && ev.aj > HJA && ev.ad < 1.5 && fj[2] > -5.5 && fl[1] > -9.5 && (!isKick || ev.q > 2.5 * q0);
    if (isKick) types.push('kick');
    if (isSnare) types.push('snare');
    if (isHat) types.push('hat');
    if (!types.length) {
      // other percussion: a strong, fast-decaying attack in the low / mid bands
      let bb = 1;
      for (let b = 2; b <= 3; b++) if (r[b] > r[bb]) bb = b;
      if (r[bb] > 3 && dec[bb] < 0.3 && nr(bb) > 0.5 && ev.jump[bb] > 8 && fj[1] < 5 && (flat[bb] > 0.3 || dec[bb] < 0.15)) types.push('perc');
    }
    for (const type of types) out.push({ ev, type });
  }
  // raw strengths, refinement, pan
  const refined = refineAll(out, src);
  const byType = {};
  for (const o of refined) (byType[o.type] ||= []).push(o.raw);
  const norm = {};
  for (const k in byType) norm[k] = percentile(byType[k], 0.9) || 1;
  const onsets = refined.map((o) => ({ t: o.t, type: o.type, strength: clamp(o.raw / norm[o.type], 0.05, 1), pan: o.pan, ev: o.ev }))
    .sort((a, b) => a.t - b.t);
  // de-duplicate same-type hits closer than 30 ms
  const res = [];
  const lastOf = {};
  for (const o of onsets) {
    const l = lastOf[o.type];
    if (l && o.t - l.t < 0.03) { if (o.strength > l.strength) { l.t = o.t; l.strength = o.strength; l.pan = o.pan; l.ev = o.ev; } continue; }
    res.push(o); lastOf[o.type] = o;
  }
  return { onsets: res, events };
}

const FILT = {
  kick: [['lowpass', 220]],
  snare: [['highpass', 1800], ['highpass', 1800]],
  hat: [['highpass', 5000], ['highpass', 5000]],
  perc: [['highpass', 150]],
  mel: [['highpass', 250]],
};

/** Refine events ({ev: {t}, type}) to their attack on the full-rate signal → [{t, type, pan, raw, ev}]. */
export function refineAttacks(list, src) { return refineAll(list, src); }

/** Refine each typed event to its attack on the full-rate signal; pan from the L / R energy rise. */
function refineAll(list, src) {
  const sr = src.sampleRate, L = src.channels[0], R = src.channels[1] || src.channels[0];
  const mL = src.means ? src.means[0] : 0, mR = src.means ? (src.channels[1] ? src.means[1] : src.means[0]) : 0;
  const n = L.length;
  const coeffs = {};
  for (const k in FILT) coeffs[k] = FILT[k].map(([t, f]) => biquadCoeffs(t, f, sr));
  const pre = Math.round(0.06 * sr), post = Math.round(0.04 * sr);
  const len = pre + post;
  const xl = new Float64Array(len), xr = new Float64Array(len), env = new Float64Array(len);
  const cl = new Float64Array(len), cenv = new Float64Array(len);
  const clickCf = [biquadCoeffs('highpass', 1500, sr), biquadCoeffs('highpass', 1500, sr)];
  const out = [];
  for (const { ev, type } of list) {
    const c = Math.round(ev.t * sr), s0 = c - pre;
    for (let j = 0; j < len; j++) {
      const s = s0 + j;
      const vl = s >= 0 && s < n ? L[s] - mL : 0, vr = s >= 0 && s < n ? R[s] - mR : 0;
      xl[j] = Number.isFinite(vl) ? vl : 0;
      xr[j] = Number.isFinite(vr) ? vr : 0;
    }
    for (const cf of coeffs[type]) { biquad(xl, cf); biquad(xr, cf); }
    // trailing moving-average envelope of the mid power
    const W = Math.max(4, Math.round((type === 'kick' ? 0.004 : 0.0015) * sr));
    let acc = 0;
    for (let j = 0; j < len; j++) {
      const m = 0.5 * (xl[j] + xr[j]);
      acc += m * m;
      if (j >= W) { const q = 0.5 * (xl[j - W] + xr[j - W]); acc -= q * q; }
      env[j] = Math.sqrt(Math.max(0, acc) / W);
    }
    // the peak in [c − 40 ms, c + 25 ms]
    const a0 = pre - Math.round(0.04 * sr), a1 = Math.min(len - 1, pre + Math.round(0.025 * sr));
    let pk = 0, pi = a0;
    for (let j = a0; j <= a1; j++) if (env[j] > pk) { pk = env[j]; pi = j; }
    // level before it
    const b0 = Math.max(W, pi - Math.round(0.045 * sr)), b1 = Math.max(b0 + 1, pi - Math.round(0.012 * sr));
    let lo = Infinity;
    for (let j = b0; j < b1; j++) if (env[j] < lo) lo = env[j];
    if (!isFinite(lo)) lo = 0;
    const lvl = lo + 0.25 * (pk - lo);
    let j = pi;
    while (j > b0 && env[j - 1] > lvl) j--;
    // multi-burst attacks (claps, flams): an earlier burst within 25 ms that reaches 30 % of the peak starts the hit
    for (let rep = 0; rep < (type === 'snare' ? 3 : 0); rep++) {
      const e0 = Math.max(b0, j - Math.round(0.025 * sr));
      let m = 0, mi = -1;
      for (let q = e0; q < j - 1; q++) if (env[q] > m) { m = env[q]; mi = q; }
      if (mi < 0 || m < lo + 0.3 * (pk - lo) || m <= env[j - 1] * 1.05) break;
      let mn = Infinity;
      for (let q = Math.max(b0, mi - Math.round(0.012 * sr)); q < mi; q++) if (env[q] < mn) mn = env[q];
      if (!(mn < 0.5 * m)) break;                      // a tail of an earlier sound, not a burst of this one
      const l2 = lo + 0.25 * (m - lo);
      let q = mi;
      while (q > b0 && env[q - 1] > l2) q--;
      if (q >= j) break;
      j = q;
    }
    let at = s0 + j - W * 0.5;
    if (type === 'kick') {
      // a kick under a loud bass: its click (> 1.5 kHz) marks the attack more sharply than the low band
      for (let q = 0; q < len; q++) { const sq = s0 + q; const v = sq >= 0 && sq < n ? 0.5 * (L[sq] - mL + R[sq] - mR) : 0; cl[q] = Number.isFinite(v) ? v : 0; }
      for (const cf of clickCf) biquad(cl, cf);
      const Wc = Math.max(4, Math.round(0.0015 * sr));
      let ac = 0;
      for (let q = 0; q < len; q++) { ac += cl[q] * cl[q]; if (q >= Wc) ac -= cl[q - Wc] * cl[q - Wc]; cenv[q] = Math.sqrt(Math.max(0, ac) / Wc); }
      const c0 = Math.max(Wc + Math.round(0.02 * sr), j - Math.round(0.03 * sr)), c1 = Math.min(len - 1, j + Math.round(0.006 * sr));
      let cp = 0, ci = c0;
      for (let q = c0; q <= c1; q++) if (cenv[q] > cp) { cp = cenv[q]; ci = q; }
      let clo = Infinity;
      for (let q = Math.max(Wc, ci - Math.round(0.02 * sr)); q < ci - Math.round(0.003 * sr); q++) if (cenv[q] < clo) clo = cenv[q];
      if (isFinite(clo) && cp > 3 * clo) {
        const l2 = clo + 0.25 * (cp - clo);
        let q = ci;
        while (q > c0 && cenv[q - 1] > l2) q--;
        const atc = s0 + q - Wc * 0.5;
        if (atc < at) at = atc;
      }
    }
    // pan from the energy rise per channel
    const k0 = j, k1 = Math.min(len, j + Math.round(0.025 * sr)), m0 = Math.max(0, j - Math.round(0.03 * sr)), m1 = Math.max(m0 + 1, j - Math.round(0.004 * sr));
    let eL = 0, eR = 0, pL = 0, pR = 0;
    for (let q = k0; q < k1; q++) { eL += xl[q] * xl[q]; eR += xr[q] * xr[q]; }
    for (let q = m0; q < m1; q++) { pL += xl[q] * xl[q]; pR += xr[q] * xr[q]; }
    const sc = (k1 - k0) / (m1 - m0);
    const dL = Math.max(0, eL - pL * sc), dR = Math.max(0, eR - pR * sc);
    const pan = dL + dR > 0 ? clamp((4 / Math.PI) * Math.atan2(Math.sqrt(dR), Math.sqrt(dL)) - 1, -1, 1) : 0;
    const raw = Math.sqrt(Math.max(0, pk - lo)) ;
    out.push({ t: Math.max(0, at / sr), type, pan, raw: raw * src.gain, ev });
  }
  return out;
}

/** Fine-band attack features of the event at frame f: jump (dB over the level just before), decay (share of the rise
 *  left 60–75 ms later), level of the attack peak over the band's median level (dB). */
function fineFeatures(ev, sp, f, fmed) {
  const n = sp.nFrames;
  ev.fj = new Float32Array(NFB); ev.fd = new Float32Array(NFB); ev.fl = new Float32Array(NFB);
  for (let b = 0; b < NFB; b++) {
    const E = sp.fE[b];
    let pm = 0, pn = 0, pre = Infinity, pk = 0, after = 0, na = 0;
    for (let i = Math.max(0, f - 9); i <= f - 3; i++) { pm += E[i]; pn++; if (E[i] < pre) pre = E[i]; }
    if (!isFinite(pre)) pre = 0;
    for (let i = Math.max(0, f - 1); i <= Math.min(n - 1, f + 3); i++) if (E[i] > pk) pk = E[i];
    for (let i = f + 10; i <= Math.min(n - 1, f + 13); i++) { after += E[i]; na++; }
    after = na ? after / na : 0;
    ev.fj[b] = 10 * Math.log10((pk + 1e-12) / ((pn ? pm / pn : 0) + 1e-12));
    ev.fd[b] = pk > pre ? clamp((after - pre) / (pk - pre), 0, 2) : 1;
    ev.fl[b] = 10 * Math.log10((pk + 1e-12) / fmed[b]);
  }
}

/** Attack of the percussive part of the air band at frame f: jump (dB), decay and flux ratio to its adaptive
 *  threshold, as fineFeatures computes them for the full spectrum (`aj`, `ad`, `ar`). */
function airFeatures(ev, sp, f, th) {
  const n = sp.nFrames, E = sp.airE, F = sp.airFlux;
  let pm = 0, pn = 0, pre = Infinity, pk = 0, after = 0, na = 0, r = 0;
  for (let i = Math.max(0, f - 9); i <= f - 3; i++) { pm += E[i]; pn++; if (E[i] < pre) pre = E[i]; }
  if (!isFinite(pre)) pre = 0;
  for (let i = Math.max(0, f - 1); i <= Math.min(n - 1, f + 3); i++) if (E[i] > pk) pk = E[i];
  for (let i = f + 10; i <= Math.min(n - 1, f + 13); i++) { after += E[i]; na++; }
  after = na ? after / na : 0;
  ev.aj = 10 * Math.log10((pk + 1e-12) / ((pn ? pm / pn : 0) + 1e-12));
  ev.ad = pk > pre ? clamp((after - pre) / (pk - pre), 0, 2) : 1;
  for (let i = Math.max(0, f - 3); i <= Math.min(n - 1, f + 3); i++) { const q = F[i] / th[i]; if (q > r) r = q; }
  ev.ar = r;
}
