// js/analysis/onsets.js — percussive onset detection and drum typing (pure).
// Per-band adaptive peak picking on the spectral flux of spectral.js, clustering of simultaneous band peaks into
// events, typing from the attack (band rises, decay, noise-vs-tonal flux flatness), then refinement of every hit to
// its attack on the full-rate signal and its stereo pan from the L / R energy of the attack.
import { NBANDS, BANDS } from './spectral.js';
import { movingPercentile, percentile, biquadCoeffs, biquad, clamp } from './dsp.js';

const BW = BANDS.map(([a, b]) => b - a);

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
    if (cl && p.i - cl.i0 <= 3) { cl.p.push(p); if (p.r > cl.rmax) { cl.rmax = p.r; cl.i = p.i; } }
    else clusters.push({ i0: p.i, i: p.i, rmax: p.r, p: [p] });
  }
  // features per event
  const events = [];
  for (const cl of clusters) {
    const f = cl.i;
    const ev = { frame: f, t: f / fr, ratio: new Float32Array(NBANDS), rise: new Float32Array(NBANDS), decay: new Float32Array(NBANDS), flat: new Float32Array(NBANDS), jump: new Float32Array(NBANDS) };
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
    events.push(ev);
  }
  // typing. Rises are compared with the loud events of the same band (nr ≈ 1 for the main hits of that band).
  const p95 = [];
  for (let b = 0; b < NBANDS; b++) {
    const v = events.filter((e) => e.ratio[b] > 1).map((e) => e.rise[b]);
    p95.push(percentile(v, 0.95) || 1e-12);
  }
  const lowP = percentile(events.filter((e) => Math.max(e.ratio[0], e.ratio[1]) > 1).map((e) => e.rise[0] + e.rise[1]), 0.95) || 1e-12;
  const out = [];
  for (const ev of events) {
    const r = ev.ratio, rise = ev.rise, dec = ev.decay, flat = ev.flat;
    const nr = (b) => rise[b] / p95[b];
    const lowRise = rise[0] + rise[1];
    ev.nr = Array.from(rise, (_, b) => nr(b));
    const types = [];
    // kick: a strong low attack with a sub component whose low band dies fast (not a held / gliding bass note)
    const totalRise = rise[0] + rise[1] + rise[2] + rise[3] + rise[4];
    const isKick = Math.max(r[0], r[1]) > 1 && lowRise > 0.4 * totalRise && lowRise / lowP > 0.15 && rise[0] > 0.3 * lowRise && Math.min(dec[0], dec[1]) < 0.5 &&
      ev.jump[0] > 4.5 && (ev.jump[1] > 3 || ev.jump[0] > 9);
    // snare / clap: a strong noisy rise in 1.5–5 kHz with high-band content at a similar density
    const d4 = rise[4] / BW[4], d3 = rise[3] / BW[3];
    const isSnare = r[3] > 1.5 && flat[3] > 0.45 && nr(3) > 0.2 && dec[3] < 1.2 && d3 > 0.25 * d4 && ev.jump[3] > 4;
    // hat / cymbal / shaker: noise mostly above 5 kHz that dies fast (a kick's click alone has r3 ≈ 0.4·r4)
    const isHat = !isSnare && r[4] > 1.5 && flat[4] > 0.35 && dec[4] < 0.35 && r[3] < 0.34 * r[4] && ev.jump[4] > 6;
    if (isKick) types.push('kick');
    if (isSnare) types.push('snare');
    if (isHat) types.push('hat');
    if (!types.length) {
      // other percussion: a strong, fast-decaying attack in the low / mid bands
      let bb = 1;
      for (let b = 2; b <= 3; b++) if (r[b] > r[bb]) bb = b;
      if (r[bb] > 2 && dec[bb] < 0.35 && nr(bb) > 0.1 && ev.jump[bb] > 5 && (flat[bb] > 0.3 || dec[bb] < 0.15)) types.push('perc');
    }
    for (const type of types) out.push({ ev, type });
  }
  // raw strengths, refinement, pan
  const refined = refineAll(out, src);
  const byType = {};
  for (const o of refined) (byType[o.type] ||= []).push(o.raw);
  const norm = {};
  for (const k in byType) norm[k] = percentile(byType[k], 0.9) || 1;
  const onsets = refined.map((o) => ({ t: o.t, type: o.type, strength: clamp(o.raw / norm[o.type], 0.05, 1), pan: o.pan }))
    .sort((a, b) => a.t - b.t);
  // de-duplicate same-type hits closer than 30 ms
  const res = [];
  const lastOf = {};
  for (const o of onsets) {
    const l = lastOf[o.type];
    if (l && o.t - l.t < 0.03) { if (o.strength > l.strength) { l.t = o.t; l.strength = o.strength; l.pan = o.pan; } continue; }
    res.push(o); lastOf[o.type] = o;
  }
  return { onsets: res, events };
}

const FILT = {
  kick: [['lowpass', 220]],
  snare: [['highpass', 1800], ['highpass', 1800]],
  hat: [['highpass', 5000], ['highpass', 5000]],
  perc: [['highpass', 150]],
};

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
    for (let rep = 0; rep < (type === 'kick' ? 0 : 3); rep++) {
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
    const at = s0 + j - W * 0.5;
    // pan from the energy rise per channel
    const k0 = j, k1 = Math.min(len, j + Math.round(0.025 * sr)), m0 = Math.max(0, j - Math.round(0.03 * sr)), m1 = Math.max(m0 + 1, j - Math.round(0.004 * sr));
    let eL = 0, eR = 0, pL = 0, pR = 0;
    for (let q = k0; q < k1; q++) { eL += xl[q] * xl[q]; eR += xr[q] * xr[q]; }
    for (let q = m0; q < m1; q++) { pL += xl[q] * xl[q]; pR += xr[q] * xr[q]; }
    const sc = (k1 - k0) / (m1 - m0);
    const dL = Math.max(0, eL - pL * sc), dR = Math.max(0, eR - pR * sc);
    const pan = dL + dR > 0 ? clamp((4 / Math.PI) * Math.atan2(Math.sqrt(dR), Math.sqrt(dL)) - 1, -1, 1) : 0;
    const raw = Math.sqrt(Math.max(0, pk - lo)) ;
    out.push({ t: Math.max(0, at / sr), type, pan, raw: raw * src.gain });
  }
  return out;
}
