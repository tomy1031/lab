// js/analysis/tempo.js — tempo, beat tracking and downbeats (pure).
// Onset-strength envelope → windowed autocorrelation (tempogram) with a log-normal prior near 120 BPM and an octave
// check → local tempo per ~8 s window (drift) → Ellis-style dynamic-programming beat tracking → beats snapped to
// the refined attacks with a local linear fit → bar phase / meter from kicks, snares and chroma changes.
import { NBANDS } from './spectral.js';
import { percentile, median, movingAverage, clamp } from './dsp.js';

const BAND_W = [1.0, 0.8, 0.6, 0.6, 0.45];

/** Onset-strength envelope (frame rate of the spectral pass), normalised and detrended. */
export function onsetEnvelope(sp) {
  const n = sp.nFrames, odf = new Float32Array(n);
  for (let b = 0; b < NBANDS; b++) {
    const f = sp.flux[b];
    const s = percentile(f, 0.98) || 1;
    const w = BAND_W[b] / s;
    for (let i = 0; i < n; i++) odf[i] += w * f[i];
  }
  const avg = movingAverage(odf, Math.round(0.15 * sp.frameRate));
  for (let i = 0; i < n; i++) odf[i] = Math.max(0, odf[i] - avg[i]);
  return odf;
}

/** Normalised autocorrelation of x[a..b) for lags 0..maxLag (r[0] = 1). */
function windowAC(x, a, b, maxLag, out) {
  let m = 0;
  for (let i = a; i < b; i++) m += x[i];
  m /= Math.max(1, b - a);
  let e = 0;
  for (let i = a; i < b; i++) e += (x[i] - m) * (x[i] - m);
  out.fill(0);
  if (e <= 1e-12) return 0;
  for (let l = 0; l <= maxLag; l++) {
    let s = 0;
    for (let i = a; i + l < b; i++) s += (x[i] - m) * (x[i + l] - m);
    out[l] = s / e * ((b - a) / Math.max(1, b - a - l));
  }
  return e;
}

function interp(a, x) {
  const i = Math.floor(x), u = x - i;
  if (i < 0 || i + 1 >= a.length) return 0;
  return a[i] * (1 - u) + a[i + 1] * u;
}

/** Comb score of a beat period L (frames) on an autocorrelation. */
function combScore(ac, L) {
  return interp(ac, L) + 0.5 * interp(ac, 2 * L) + 0.25 * interp(ac, 3 * L) + 0.25 * interp(ac, 4 * L);
}

const prior = (bpm) => Math.exp(-0.5 * Math.pow(Math.log2(bpm / 120) / 0.9, 2));

/**
 * Estimate the global and local tempo.
 * @returns {{bpm:number, conf:number, period:Float32Array, ok:boolean}} period = frames per beat, per frame
 */
export function estimateTempo(odf, fr, forceBpm = 0) {
  const n = odf.length;
  const win = Math.min(n, Math.round(8 * fr)), hopW = Math.round(2 * fr);
  const maxLag = Math.min(Math.round(fr * 60 / 30 * 2), win - 1);   // up to 2 beats at 30 BPM (≈ 4 s) bounded by the window
  const acs = [], centers = [], energies = [];
  const tmp = new Float64Array(maxLag + 1);
  for (let a = 0; ; a += hopW) {
    const b = Math.min(n, a + win);
    const e = windowAC(odf, a, b, maxLag, tmp);
    acs.push(Float64Array.from(tmp)); centers.push((a + b) / 2); energies.push(e / Math.max(1, b - a));
    if (b >= n) break;
  }
  const eMed = median(energies.filter((e) => e > 0)) || 0;
  const active = energies.map((e) => e > 0.15 * eMed && e > 0);
  const nAct = active.filter(Boolean).length;
  const res = { bpm: 120, conf: 0, period: new Float32Array(n).fill(fr / 2), ok: false };
  if (nAct === 0 || maxLag < 8) return res;
  const g = new Float64Array(maxLag + 1);
  for (let w = 0; w < acs.length; w++) if (active[w]) for (let l = 0; l <= maxLag; l++) g[l] += acs[w][l] / nAct;
  // global tempo: comb score × prior over 50–220 BPM
  let best = -Infinity, bestBpm = 120;
  const scoreAt = (bpm) => combScore(g, (60 * fr) / bpm);
  for (let bpm = 50; bpm <= 220; bpm += 0.25) {
    const L = (60 * fr) / bpm;
    if (4 * L > maxLag) continue;
    const s = scoreAt(bpm) * prior(bpm);
    if (s > best) { best = s; bestBpm = bpm; }
  }
  // octave preference: 70–180
  if (bestBpm < 70 && scoreAt(bestBpm * 2) > 0.4 * scoreAt(bestBpm)) bestBpm *= 2;
  if (bestBpm > 180 && scoreAt(bestBpm / 2) > 0.4 * scoreAt(bestBpm)) bestBpm /= 2;
  // the double tempo wins when (nearly) every half beat carries the pulse too (174 vs 87, half-time grooves)
  if (bestBpm * 2 <= 182 && !forceBpm) {
    const Lb = (60 * fr) / bestBpm;
    if (interp(g, Lb / 2) >= 0.75 * interp(g, Lb)) bestBpm *= 2;
  }
  if (forceBpm) bestBpm = forceBpm;
  // refine the global peak
  let L0 = (60 * fr) / bestBpm;
  {
    let bs = -Infinity, bl = L0;
    for (let L = L0 * 0.97; L <= L0 * 1.03; L += 0.02) { const s = combScore(g, L); if (s > bs) { bs = s; bl = L; } }
    L0 = bl;
  }
  // local period per window, within ±8 % of the global one
  const locL = new Float64Array(acs.length), locOk = new Uint8Array(acs.length);
  for (let w = 0; w < acs.length; w++) {
    if (!active[w]) continue;
    let bs = -Infinity, bl = L0;
    for (let L = L0 / 1.08; L <= L0 * 1.08; L += 0.02) {
      const s = interp(acs[w], L) + 0.5 * interp(acs[w], 2 * L) + 0.3 * interp(acs[w], 3 * L) + 0.3 * interp(acs[w], 4 * L);
      if (s > bs) { bs = s; bl = L; }
    }
    if (bs > 0.15) { locL[w] = bl; locOk[w] = 1; }
  }
  // fill gaps, median-smooth over 5 windows
  const raw = [];
  for (let w = 0; w < acs.length; w++) raw.push(locOk[w] ? locL[w] : NaN);
  const filled = raw.map((v, w) => {
    if (!isNaN(v)) return v;
    for (let d = 1; d < raw.length; d++) {
      if (w - d >= 0 && !isNaN(raw[w - d])) return raw[w - d];
      if (w + d < raw.length && !isNaN(raw[w + d])) return raw[w + d];
    }
    return L0;
  });
  const sm = filled.map((v, w) => median(filled.slice(Math.max(0, w - 2), w + 3)));
  const period = res.period;
  for (let i = 0; i < n; i++) {
    let w = 0;
    while (w + 1 < centers.length && centers[w + 1] <= i) w++;
    if (w + 1 >= centers.length || i <= centers[0]) { period[i] = sm[i <= centers[0] ? 0 : centers.length - 1]; continue; }
    const u = (i - centers[w]) / (centers[w + 1] - centers[w]);
    period[i] = sm[w] * (1 - u) + sm[w + 1] * u;
  }
  // confidence: peak height of the global AC and stability of the local tempo
  const peak = clamp(interp(g, L0), 0, 1);
  const stable = locOk.reduce((s, v, w) => s + (v && Math.abs(locL[w] / L0 - 1) < 0.04 ? 1 : 0), 0) / Math.max(1, nAct);
  res.bpm = (60 * fr) / L0;
  res.conf = clamp(0.25 + 1.2 * peak, 0, 1) * (0.4 + 0.6 * stable) * Math.min(1, nAct / 2);
  res.ok = peak > 0.05;
  return res;
}

/**
 * Ellis-style dynamic-programming beat tracker with a time-varying period.
 * @returns {number[]} beat frames
 */
export function trackBeats(odf, period, tight = 120) {
  const n = odf.length;
  let s = 0;
  for (let i = 0; i < n; i++) s += odf[i] * odf[i];
  const sd = Math.sqrt(s / Math.max(1, n)) || 1;
  const C = new Float64Array(n), back = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const tau = period[i];
    const p0 = Math.max(0, Math.floor(i - 2 * tau)), p1 = Math.floor(i - tau / 2);
    let best = 0, bp = -1;
    for (let p = p0; p <= p1; p++) {
      const lg = Math.log((i - p) / tau);
      const v = C[p] - tight * lg * lg;
      if (bp < 0 || v > best) { best = v; bp = p; }
    }
    if (bp >= 0 && best > 0) { C[i] = odf[i] / sd + best; back[i] = bp; }
    else C[i] = odf[i] / sd;
  }
  // end: the best score in the last period
  const tauE = period[n - 1];
  let bi = n - 1, bv = -Infinity;
  for (let i = Math.max(0, Math.floor(n - tauE)); i < n; i++) if (C[i] > bv) { bv = C[i]; bi = i; }
  const beats = [];
  for (let i = bi; i >= 0; i = back[i]) beats.push(i);
  beats.reverse();
  return beats;
}

/**
 * Full beat grid: DP beats → snapped to attacks with a local linear fit → extrapolated over the whole song.
 * @param {number[]} beatFrames
 * @param {Float32Array} period
 * @param {number} fr
 * @param {Array<{t:number,strength:number,type:string}>} onsets
 * @param {number} duration
 */
export function beatGrid(beatFrames, period, fr, onsets, duration) {
  let bt = beatFrames.map((f) => f / fr);
  if (bt.length < 2) return [];
  // snap to the strongest attack nearby
  const win = 0.05;
  const snapped = new Array(bt.length).fill(NaN), wts = new Float64Array(bt.length);
  let j = 0;
  for (let k = 0; k < bt.length; k++) {
    while (j < onsets.length && onsets[j].t < bt[k] - win) j++;
    let best = -1, bs = 0;
    for (let q = j; q < onsets.length && onsets[q].t <= bt[k] + win; q++) {
      const o = onsets[q];
      const w = o.strength * (o.type === 'hat' ? 0.5 : 1) * (1 - 0.5 * Math.abs(o.t - bt[k]) / win);
      if (w > bs) { bs = w; best = q; }
    }
    if (best >= 0) { snapped[k] = onsets[best].t; wts[k] = bs; }
  }
  const offs = [];
  for (let k = 0; k < bt.length; k++) if (!isNaN(snapped[k])) offs.push(snapped[k] - bt[k]);
  const off = offs.length >= 4 ? median(offs) : 0;
  const out = new Array(bt.length);
  for (let k = 0; k < bt.length; k++) {
    // weighted linear fit over ±4 beats of the snapped positions (with the DP position as a weak prior)
    let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, cnt = 0;
    for (let q = Math.max(0, k - 4); q <= Math.min(bt.length - 1, k + 4); q++) {
      const x = q - k;
      const add = (y, w) => { sw += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y; };
      if (!isNaN(snapped[q])) { add(snapped[q], 0.2 + wts[q]); cnt++; }
      add(bt[q] + off, 0.03);
    }
    const den = sw * sxx - sx * sx;
    const a = Math.abs(den) > 1e-12 ? (sy * sxx - sx * sxy) / den : sy / sw;
    let t = cnt >= 2 ? a : bt[k] + off;
    // an attack right at this beat wins over the fit when it is close
    if (!isNaN(snapped[k]) && Math.abs(snapped[k] - t) < 0.012) t = 0.5 * (t + snapped[k]);
    out[k] = t;
  }
  // stretches without attacks (intros, breaks, outros): interpolate between / extrapolate from the anchored beats
  const anch = [];
  for (let k = 0; k < out.length; k++) if (!isNaN(snapped[k])) anch.push(k);
  if (anch.length >= 8 && anch.length >= 0.3 * out.length) {
    const localP = (from, dir) => {
      const d = [];
      for (let q = 0; q < anch.length - 1 && d.length < 8; q++) {
        const i = dir > 0 ? q : anch.length - 2 - q;
        const a = anch[i], b = anch[i + 1];
        d.push((out[b] - out[a]) / (b - a));
      }
      return median(d);
    };
    const fa = anch[0], la = anch[anch.length - 1];
    if (fa > 0) { const p = localP(fa, 1); for (let k = fa - 1; k >= 0; k--) out[k] = out[fa] - (fa - k) * p; }
    if (la < out.length - 1) { const p = localP(la, -1); for (let k = la + 1; k < out.length; k++) out[k] = out[la] + (k - la) * p; }
    for (let q = 0; q + 1 < anch.length; q++) {
      const a = anch[q], b = anch[q + 1];
      if (b - a < 3) continue;
      for (let k = a + 1; k < b; k++) out[k] = out[a] + ((k - a) * (out[b] - out[a])) / (b - a);
    }
  }
  // keep it monotonic
  for (let k = 1; k < out.length; k++) if (out[k] <= out[k - 1] + 0.1) out[k] = out[k - 1] + 0.1;
  // extrapolate through the start and the end
  const p0 = out.length > 4 ? (out[4] - out[0]) / 4 : out[1] - out[0];
  while (out[0] - p0 >= -0.0) out.unshift(out[0] - p0);
  const pe = out.length > 4 ? (out[out.length - 1] - out[out.length - 5]) / 4 : p0;
  while (out[out.length - 1] + pe < duration) out.push(out[out.length - 1] + pe);
  return out;
}

/** Plain grid (fallback): `bpm` from 0 over the duration. */
export function plainGrid(bpm, duration) {
  const out = [], p = 60 / bpm;
  for (let t = 0; t < duration; t += p) out.push(t);
  if (!out.length) out.push(0);
  return out;
}

/**
 * Bar phase and meter from per-beat kick / snare strength and chroma change.
 * @param {number[]} beats
 * @param {Array} onsets
 * @param {{chroma: Float32Array, nM: number, frameRate: number}} sp
 * @returns {{meter:number, downbeats:number[], phase:number}}
 */
export function downbeatsOf(beats, onsets, sp, odf = null) {
  const nb = beats.length;
  const kick = new Float64Array(nb), snare = new Float64Array(nb), hc = new Float64Array(nb), low = new Float64Array(nb);
  let j = 0;
  for (let k = 0; k < nb; k++) {
    while (j < onsets.length && onsets[j].t < beats[k] - 0.06) j++;
    for (let q = j; q < onsets.length && onsets[q].t <= beats[k] + 0.06; q++) {
      if (onsets[q].type === 'kick') kick[k] += onsets[q].strength;
      else if (onsets[q].type === 'snare' && onsets[q].strength > 0.3) snare[k] = 1;   // presence: backbeat pattern, not accents
    }
  }
  // chroma per beat interval
  const mfr = sp.frameRate / 2, chroma = sp.chroma;
  const cb = [];
  for (let k = 0; k < nb; k++) {
    const a = Math.max(0, Math.floor(beats[k] * mfr)), b = Math.min(sp.nM, Math.floor((k + 1 < nb ? beats[k + 1] : beats[k] + 0.5) * mfr));
    const v = new Float64Array(12);
    for (let i = a; i < b; i++) for (let c = 0; c < 12; c++) v[c] += chroma[i * 12 + c];
    let s = 0;
    for (let c = 0; c < 12; c++) s += v[c] * v[c];
    s = Math.sqrt(s);
    low[k] = s;
    for (let c = 0; c < 12; c++) v[c] /= s || 1;
    cb.push(v);
  }
  const lowMax = Math.max(1e-12, ...low);
  for (let k = 1; k < nb; k++) {
    if (low[k] < 0.05 * lowMax || low[k - 1] < 0.05 * lowMax) continue;   // silence: no harmonic information
    let d = 0;
    for (let c = 0; c < 12; c++) d += cb[k][c] * cb[k - 1][c];
    hc[k] = 1 - d;
  }
  const norm = (a, floor = 1e-9) => { const m = a.reduce((s, v) => s + v, 0) / Math.max(1, a.length); return Array.from(a, (v) => Math.min(4, v / Math.max(m, floor))); };
  // accent: the onset strength right at the beat (louder hits on bar starts)
  const acc = new Float64Array(nb);
  for (let k = 0; k < nb; k++) {
    const f = Math.round(beats[k] * sp.frameRate);
    let pk = 0, pre = Infinity;
    for (let d = 0; d <= 6; d++) if (f + d < sp.nFrames && sp.rms[f + d] > pk) pk = sp.rms[f + d];
    for (let d = -8; d <= -3; d++) if (f + d >= 0 && sp.rms[f + d] < pre) pre = sp.rms[f + d];
    acc[k] = Math.max(0, pk * pk - (isFinite(pre) ? pre * pre : 0));
  }
  const K = norm(kick, 0.05), S = norm(snare, 0.05), H = norm(hc, 0.03), A = norm(acc);
  const prof = (arr, m, ph) => {
    const s = new Float64Array(m), c = new Float64Array(m);
    for (let k = 0; k < nb; k++) { const p = (((k - ph) % m) + m) % m; s[p] += arr[k]; c[p]++; }
    return Array.from(s, (v, i) => (c[i] ? v / c[i] : 0));
  };
  const score = (m, ph) => {
    const k = prof(K, m, ph), s = prof(S, m, ph), h = prof(H, m, ph), a = prof(A, m, ph);
    const mk = (a) => a[0] - a.slice(1).reduce((x, y) => x + y, 0) / (m - 1);
    let sc = mk(k) + 1.0 * mk(h) + 0.7 * mk(a) - 0.5 * (s[0] - 1);
    if (m === 4) sc += 0.5 * (s[1] + s[3] - s[0] - s[2]);
    return sc;
  };
  let best4 = -Infinity, ph4 = 0, best3 = -Infinity, ph3 = 0;
  for (let p = 0; p < 4; p++) { const s = score(4, p); if (s > best4) { best4 = s; ph4 = p; } }
  for (let p = 0; p < 3; p++) { const s = score(3, p); if (s > best3) { best3 = s; ph3 = p; } }
  const three = nb >= 12 && best3 > 1.0 && best3 > 1.6 * Math.max(0.05, best4);
  const meter = three ? 3 : 4, phase = three ? ph3 : ph4;
  const downbeats = [];
  for (let k = phase; k < nb; k += meter) downbeats.push(k);
  return { meter, downbeats, phase };
}

/**
 * Octave check from the snares: a backbeat sits on every second beat. Snares mostly on half beats → the tempo is
 * twice as fast; snares only on every fourth beat → half as fast (when that stays ≥ 70 BPM).
 * @returns {number} factor 2, 0.5 or 1
 */
export function snareOctave(beats, onsets, bpm) {
  const sn = onsets.filter((o) => o.type === 'snare' && o.strength > 0.4);
  if (sn.length < 8 || beats.length < 8) return 1;
  let on = 0, off = 0, k = 0;
  const idx = [];
  for (const o of sn) {
    while (k + 2 < beats.length && beats[k + 1] <= o.t) k++;
    const p = (o.t - beats[k]) / (beats[k + 1] - beats[k]);
    if (p < 0.12 || p > 0.88) { on++; idx.push(p > 0.5 ? k + 1 : k); }
    else if (Math.abs(p - 0.5) < 0.12) off++;
  }
  if (off > 0.6 * sn.length && bpm * 2 <= 200) return 2;
  if (on > 0.6 * sn.length && bpm / 2 >= 70) {
    let g4 = 0, g2 = 0;
    for (let i = 1; i < idx.length; i++) { const g = idx[i] - idx[i - 1]; if (g % 4 === 0) g4++; else if (g % 2 === 0) g2++; }
    if (g4 > 0.75 * (idx.length - 1) && g2 === 0) return 0.5;
  }
  return 1;
}
