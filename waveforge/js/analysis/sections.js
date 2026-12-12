// js/analysis/sections.js — loudness curve and song sections (pure).
// Bar-level features (band loudness, drum density, chroma) → novelty between the bars before and after each
// downbeat → boundaries (≥ 4 bars apart) → energy per section and simple label rules.
import { NBANDS } from './spectral.js';
import { percentile, clamp } from './dsp.js';

/** Loudness 0..1 every `step` seconds (dB scale, 36 dB range under the loud parts). */
export function energyCurve(sp, duration, step = 0.25) {
  const n = Math.max(1, Math.ceil(duration / step));
  const pw = new Float64Array(n), cnt = new Float64Array(n);
  for (let i = 0; i < sp.nFrames; i++) {
    const k = Math.min(n - 1, Math.floor(i / sp.frameRate / step));
    pw[k] += sp.rms[i] * sp.rms[i]; cnt[k]++;
  }
  const db = Array.from(pw, (p, k) => 10 * Math.log10((cnt[k] ? p / cnt[k] : 0) + 1e-12));
  const top = percentile(db, 0.98);
  const values = db.map((d) => (top < -75 ? 0 : Math.round(clamp((d - (top - 36)) / 36, 0, 1) * 1000) / 1000));
  return { step, values };
}

/**
 * Sections from the bar grid.
 * @param {number[]} beats @param {number[]} downbeats @param {Array} onsets
 * @param {ReturnType<import('./spectral.js').spectralPass>} sp @param {{step:number, values:number[]}} energy
 * @param {number} duration
 */
export function findSections(beats, downbeats, onsets, sp, energy, duration) {
  const bars = [];
  for (let k = 0; k < downbeats.length; k++) {
    const t0 = beats[downbeats[k]], t1 = k + 1 < downbeats.length ? beats[downbeats[k + 1]] : Math.min(duration, t0 + (t0 - (k ? beats[downbeats[k - 1]] : 0)));
    if (t1 > t0 + 0.2 && t0 < duration) bars.push([Math.max(0, t0), Math.min(duration, t1)]);
  }
  const single = (label) => [{ t0: 0, t1: duration, energy: 0.5, label }];
  if (bars.length < 6) return single('verse').map((s) => ({ ...s, energy: meanEnergy(energy, 0, duration) }));
  const fr = sp.frameRate, D = NBANDS + 4 + 12;
  const feats = bars.map(([t0, t1]) => {
    const v = new Float64Array(D);
    const a = Math.floor(t0 * fr), b = Math.max(a + 1, Math.min(sp.nFrames, Math.floor(t1 * fr)));
    for (let bnd = 0; bnd < NBANDS; bnd++) {
      let s = 0;
      for (let i = a; i < b; i++) s += sp.bandE[bnd][i];
      v[bnd] = Math.log10(s / (b - a) + 1e-9);
    }
    for (const o of onsets) if (o.t >= t0 && o.t < t1) v[NBANDS + ['kick', 'snare', 'hat', 'perc'].indexOf(o.type)] += 1 / (t1 - t0);
    const ma = Math.floor(a / 2), mb = Math.max(ma + 1, Math.min(sp.nM, Math.floor(b / 2)));
    let cs = 0;
    for (let i = ma; i < mb; i++) for (let c = 0; c < 12; c++) { v[NBANDS + 4 + c] += sp.chroma[i * 12 + c]; }
    for (let c = 0; c < 12; c++) cs += v[NBANDS + 4 + c];
    for (let c = 0; c < 12; c++) v[NBANDS + 4 + c] = cs > 0 ? v[NBANDS + 4 + c] / cs * 3 : 0;
    return v;
  });
  // standardise the dimensions
  for (let d = 0; d < D; d++) {
    let m = 0, s = 0;
    for (const v of feats) m += v[d];
    m /= feats.length;
    for (const v of feats) s += (v[d] - m) ** 2;
    s = Math.sqrt(s / feats.length);
    const w = d >= NBANDS + 4 ? 0.5 : 1;
    for (const v of feats) v[d] = s > 1e-6 ? ((v[d] - m) / s) * w : 0;
  }
  const nb = bars.length, W = 2;
  const nov = new Float64Array(nb);
  for (let i = 2; i <= nb - 2; i++) {
    const a0 = Math.max(0, i - W), b1 = Math.min(nb, i + W);
    let d2 = 0;
    for (let d = 0; d < D; d++) {
      let ma = 0, mb = 0;
      for (let k = a0; k < i; k++) ma += feats[k][d];
      for (let k = i; k < b1; k++) mb += feats[k][d];
      d2 += (ma / (i - a0) - mb / (b1 - i)) ** 2;
    }
    nov[i] = Math.sqrt(d2);
  }
  let nm = 0, ns = 0, nc = 0;
  for (let i = 2; i <= nb - 2; i++) { nm += nov[i]; nc++; }
  nm /= Math.max(1, nc);
  for (let i = 2; i <= nb - 2; i++) ns += (nov[i] - nm) ** 2;
  ns = Math.sqrt(ns / Math.max(1, nc));
  const cands = [];
  for (let i = 2; i <= nb - 2; i++) {
    let isMax = true;
    for (let d = -2; d <= 2; d++) if (d && i + d >= 0 && i + d < nb && nov[i + d] > nov[i]) isMax = false;
    if (isMax && nov[i] > nm + 0.6 * ns && nov[i] > 1.2) cands.push(i);
  }
  cands.sort((a, b) => nov[b] - nov[a]);
  const chosen = [];
  for (const c of cands) if (chosen.every((q) => Math.abs(q - c) >= 4) && c >= 2 && nb - c >= 2) chosen.push(c);
  chosen.sort((a, b) => a - b);
  const bounds = [0, ...chosen.map((i) => bars[i][0]), duration];
  const secs = [];
  for (let k = 0; k + 1 < bounds.length; k++) {
    const t0 = bounds[k], t1 = bounds[k + 1];
    let dens = 0;
    for (const o of onsets) if (o.t >= t0 && o.t < t1) dens += o.type === 'hat' ? 0.5 : 1;
    secs.push({ t0, t1, loud: meanEnergy(energy, t0, t1), dens: dens / Math.max(0.5, t1 - t0) });
  }
  const md = Math.max(1e-6, ...secs.map((s) => s.dens));
  for (const s of secs) s.raw = 0.65 * s.loud + 0.35 * (s.dens / md);
  const lo = Math.min(...secs.map((s) => s.raw)), hi = Math.max(...secs.map((s) => s.raw));
  for (const s of secs) s.energy = hi - lo > 0.05 ? 0.15 + 0.85 * (s.raw - lo) / (hi - lo) : clamp(s.raw, 0, 1);
  // labels
  const n = secs.length;
  secs.forEach((s, k) => {
    const prev = secs[k - 1], next = secs[k + 1];
    const isBuild = next && next.energy >= 0.75 && next.energy >= s.energy + 0.1 && k > 0 &&
      (rising(energy, s.t0, s.t1) || s.t1 - s.t0 <= 0.6 * (next.t1 - next.t0));
    if (s.energy >= 0.75 && !isBuild) s.label = prev && (prev.label === 'build' || prev.label === 'break') && s.dens > 0.6 * md ? 'drop' : 'chorus';
    else if (k === 0 && s.energy < 0.6 && n > 1) s.label = 'intro';
    else if (k === n - 1 && s.energy < 0.6 && n > 1) s.label = 'outro';
    else if (prev && s.energy < prev.energy - 0.3) s.label = 'break';
    else if (isBuild) s.label = 'build';
    else s.label = 'verse';
  });
  return secs.map((s) => ({ t0: r3(s.t0), t1: r3(s.t1), energy: r3(s.energy), label: s.label }));
}

const r3 = (v) => Math.round(v * 1000) / 1000;

function meanEnergy(energy, t0, t1) {
  const a = Math.floor(t0 / energy.step), b = Math.max(a + 1, Math.min(energy.values.length, Math.ceil(t1 / energy.step)));
  let s = 0;
  for (let i = a; i < b; i++) s += energy.values[i] || 0;
  return s / (b - a);
}

function rising(energy, t0, t1) {
  const mid = (t0 + t1) / 2;
  return meanEnergy(energy, mid, t1) > meanEnergy(energy, t0, mid) + 0.04;
}
