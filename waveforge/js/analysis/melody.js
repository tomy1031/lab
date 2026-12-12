// js/analysis/melody.js — lead line (voice or lead instrument) from the pitch candidates of spectral.js (pure).
// Viterbi over the per-frame salience candidates plus an unvoiced state (continuity + hysteresis), segmentation into
// notes (unvoiced gaps, held pitch jumps, salience dips), median pitch per note and a `vocal` likelihood from
// vibrato / glide statistics.
import { NCAND } from './spectral.js';
import { percentile, median, clamp } from './dsp.js';

/** Harmonicity gate (peak / mean salience: HA → unvoiced, HA + HB → fully voiced), sub-octave correction ratio,
 *  onset check (salience rise ONSET_RISE× over ONSET_LB..ONSET_LB−4 frames before), onset back-tracking (BACK frames,
 *  to HALF of the note's level). */
const HA = 2, HB = 3, OCT = 0.8, ONSET_RISE = 1.3, ONSET_LB = 10, BACK = 5, HALF = 0.5;

/**
 * @param {ReturnType<import('./spectral.js').spectralPass>} sp
 * @param {{onsetBias?: number}} [opts]
 * @returns {Array<{t:number,dur:number,pitch:number,strength:number,vocal:number}>}
 */
export function extractMelody(sp, opts = {}) {
  const nM = sp.nM, cand = sp.cand, mfr = sp.frameRate / 2;
  if (nM < 4) return [];
  const tops = new Float64Array(nM);
  for (let i = 0; i < nM; i++) tops[i] = cand[i * NCAND * 2 + 1];
  const ref = percentile(tops.filter((v) => v > 0), 0.9);
  if (!(ref > 0)) return [];
  // Viterbi: states 0..NCAND−1 voiced candidates, NCAND = unvoiced
  const S = NCAND + 1, UV = NCAND;
  const theta = opts.theta ?? 0.25, uvCost = -Math.log(theta), switchCost = 1.2;
  const D = new Float64Array(S), D2 = new Float64Array(S);
  const back = new Uint8Array(nM * S);
  const obs = (i, s) => {
    if (s === UV) return uvCost;
    const hv = sp.harm ? Math.min(1, Math.max(0, (sp.harm[i] - HA) / HB)) : 1;
    const v = cand[(i * NCAND + s) * 2 + 1] * hv;
    if (!(v > 0)) return Infinity;
    return -Math.log(Math.max(1e-4, v / ref));
  };
  for (let s = 0; s < S; s++) D[s] = obs(0, s);
  for (let i = 1; i < nM; i++) {
    for (let s = 0; s < S; s++) {
      const o = obs(i, s);
      if (o === Infinity) { D2[s] = Infinity; continue; }
      let best = Infinity, bs = UV;
      for (let q = 0; q < S; q++) {
        if (D[q] === Infinity) continue;
        let tc;
        if (s === UV && q === UV) tc = 0;
        else if (s === UV || q === UV) tc = switchCost;
        else {
          const d = Math.abs(cand[(i * NCAND + s) * 2] - cand[((i - 1) * NCAND + q) * 2]);
          tc = d < 0.5 ? d * 0.4 : 0.5 + Math.min(d, 12) * 0.12;
        }
        const v = D[q] + tc;
        if (v < best) { best = v; bs = q; }
      }
      D2[s] = best + o; back[i * S + s] = bs;
    }
    D.set(D2);
  }
  let s = UV, bv = Infinity;
  for (let q = 0; q < S; q++) if (D[q] < bv) { bv = D[q]; s = q; }
  const pitch = new Float64Array(nM).fill(NaN), sal = new Float64Array(nM);
  for (let i = nM - 1; i >= 0; i--) {
    if (s !== UV) { pitch[i] = cand[(i * NCAND + s) * 2]; sal[i] = cand[(i * NCAND + s) * 2 + 1] / ref; }
    s = i > 0 ? back[i * S + s] : s;
  }
  if (opts.debug) { opts.debug.pitch = pitch; opts.debug.sal = sal; }
  // salience dips inside voiced runs → split points
  const split = new Uint8Array(nM);
  for (let i = 3; i < nM - 3; i++) {
    if (isNaN(pitch[i])) continue;
    let mb = 0, ma = 0, isMin = true;
    for (let d = 1; d <= 8; d++) {
      if (i - d >= 0 && !isNaN(pitch[i - d])) mb = Math.max(mb, sal[i - d]);
      if (i + d < nM && !isNaN(pitch[i + d])) ma = Math.max(ma, sal[i + d]);
    }
    for (let d = -2; d <= 2; d++) if (d && !isNaN(pitch[i + d]) && sal[i + d] < sal[i]) isMin = false;
    if (isMin && sal[i] < 0.6 * Math.min(mb, ma)) split[i] = 1;
  }
  // segmentation
  const notes = [];
  const bias = opts.onsetBias ?? -0.012;
  let cur = null;
  const close = (end) => {
    if (cur && end - cur.a >= 7) notes.push({ a: cur.a, b: end });
    cur = null;
  };
  for (let i = 0; i < nM; i++) {
    const p = pitch[i];
    if (isNaN(p)) { close(i); continue; }
    if (!cur) { cur = { a: i, dev: 0, devAt: -1 }; continue; }
    if (split[i]) { close(i); cur = { a: i + 1 < nM ? i + 1 : i, dev: 0, devAt: -1 }; continue; }
    const ref0 = median(Array.from(pitch.subarray(Math.max(cur.a + 2, i - 12), i)).filter((v) => !isNaN(v)));
    const m = isNaN(ref0) || i - cur.a < 3 ? pitch[i - 1] : ref0;
    if (Math.abs(p - m) > 0.8) {
      if (cur.devAt < 0) cur.devAt = i;
      if (i - cur.devAt >= 2) { const at = cur.devAt; close(at); cur = { a: at, dev: 0, devAt: -1 }; }
    } else cur.devAt = -1;
  }
  close(nM);
  // a lead note starts with an attack: its pitch's salience rises at the start. A note that only takes over while the
  // previous one fades (a pad or chord tone that was sounding underneath) is not a new lead note.
  const salAt = (i, p) => {
    let v = 0;
    if (i < 0 || i >= nM) return 0;
    for (let q = 0; q < NCAND; q++) {
      const c = (i * NCAND + q) * 2;
      if (Math.abs(cand[c] - p) < 0.6 && cand[c + 1] > v) v = cand[c + 1];
    }
    return v;
  };
  const kept = [];
  for (const nt of notes) {
    const ps = [];
    for (let i = nt.a; i < Math.min(nt.b, nt.a + 6); i++) if (!isNaN(pitch[i])) ps.push(pitch[i]);
    const p0 = median(ps);
    let pre = 0, post = 0;
    for (let i = nt.a - ONSET_LB; i <= nt.a - ONSET_LB + 4; i++) pre = Math.max(pre, salAt(i, p0));
    for (let i = nt.a; i <= nt.a + 3; i++) post = Math.max(post, salAt(i, p0));
    if (!(post > ONSET_RISE * pre)) continue;
    nt.rise = post / (pre + 1e-9 * ref); nt.post = post / ref;
    // the new pitch often rises under the previous note's tail (reverb, legato): start where it reaches half its level
    let a = nt.a;
    const lo = Math.max(kept.length ? kept[kept.length - 1].a + 3 : 0, nt.a - BACK);
    while (a > lo && salAt(a - 1, p0) >= HALF * post) a--;
    nt.a = a;
    kept.push(nt);
  }
  notes.length = 0; notes.push(...kept);
  const out = [];
  for (const { a, b, rise, post } of notes) {
    const ps = [];
    for (let i = a; i < b; i++) if (!isNaN(pitch[i])) ps.push(pitch[i]);
    const body = ps.length > 6 ? ps.slice(2) : ps;
    let pm = median(body);
    // sub-octave errors: the octave above carries as much salience over the note → take it
    for (let k = 0; k < 2; k++) {
      let cur = 0, up = 0;
      for (let i = a; i < b; i++) { cur += salAt(i, pm); up += salAt(i, pm + 12); }
      if (up > OCT * cur) pm += 12; else break;
    }
    // vibrato / glide: detrended spread of the body, scoop into the note
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    body.forEach((v, x) => { sx += x; sy += v; sxx += x * x; sxy += x * v; });
    const nn = body.length, den = nn * sxx - sx * sx;
    const slope = den ? (nn * sxy - sx * sy) / den : 0, icpt = (sy - slope * sx) / nn;
    let ss = 0;
    body.forEach((v, x) => { ss += (v - icpt - slope * x) ** 2; });
    const sd = Math.sqrt(ss / Math.max(1, nn));
    const head = ps.slice(0, Math.min(3, ps.length));
    const scoop = head.length ? pm - head.reduce((x, y) => x + y, 0) / head.length : 0;
    const vib = clamp((sd - 0.06) / 0.12, 0, 1), sc = clamp((scoop - 0.2) / 0.5, 0, 1);
    let st = 0;
    for (let i = a; i < b; i++) st += sal[i];
    out.push({
      t: Math.max(0, a / mfr + bias), dur: (b - a) / mfr, pitch: pm,
      strength: clamp(st / (b - a), 0, 1), vocalRaw: clamp(0.1 + 0.7 * vib + 0.5 * sc, 0, 1), rise, post,
    });
  }
  // the singer is consistent: smooth the vocal likelihood over neighbouring notes (±3)
  for (let k = 0; k < out.length; k++) {
    const nb = [];
    for (let q = Math.max(0, k - 3); q <= Math.min(out.length - 1, k + 3); q++) if (Math.abs(out[q].t - out[k].t) < 4) nb.push(out[q].vocalRaw);
    out[k].vocal = clamp(0.5 * out[k].vocalRaw + 0.5 * (nb.reduce((x, y) => x + y, 0) / nb.length), 0, 1);
  }
  return out.map(({ vocalRaw, ...n }) => n);
}
