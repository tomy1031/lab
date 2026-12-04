// tests/analysis-metrics.mjs — scoring helpers for the analysis tests (Node, pure JS).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

/** Decode an audio file to stereo f32 at `rate` (default 48 kHz) with ffmpeg, optionally through an ffmpeg audio
 *  filter (`af`, e.g. 'volume=-6dB'); cached as raw f32 in `cache` when given. */
export function decodeAudio(file, cache = null, rate = 48000, af = '') {
  let buf;
  const tag = (rate === 48000 ? '' : `.${rate}`) + (af ? `.${af.replace(/[^a-z0-9]+/gi, '_')}` : '');
  const cf = cache && path.join(cache, path.basename(file) + tag + '.f32');
  if (cf && existsSync(cf)) buf = readFileSync(cf);
  else {
    buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, ...(af ? ['-af', af] : []), '-f', 'f32le', '-ac', '2', '-ar', String(rate), '-'], { maxBuffer: 1 << 30 });
    if (cf) { mkdirSync(cache, { recursive: true }); writeFileSync(cf, buf); }
  }
  const all = new Float32Array(buf.buffer, buf.byteOffset, buf.length >> 2);
  const n = all.length >> 1, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
  return { sampleRate: rate, channels: [L, R] };
}

/**
 * One-to-one matching of two sorted time lists within ±tol seconds (greedy by time, nearest first).
 * @returns {{tp:number, fp:number, fn:number, p:number, r:number, f:number, pairs:Array<[number, number]>, meanErr:number, stdErr:number}}
 */
export function matchTimes(ref, est, tol) {
  const usedE = new Uint8Array(est.length);
  const cands = [];
  let j0 = 0;
  for (let i = 0; i < ref.length; i++) {
    while (j0 < est.length && est[j0] < ref[i] - tol) j0++;
    for (let j = j0; j < est.length && est[j] <= ref[i] + tol; j++) cands.push([Math.abs(est[j] - ref[i]), i, j]);
  }
  cands.sort((a, b) => a[0] - b[0]);
  const usedR = new Uint8Array(ref.length);
  const pairs = [];
  for (const [, i, j] of cands) {
    if (usedR[i] || usedE[j]) continue;
    usedR[i] = 1; usedE[j] = 1; pairs.push([i, j]);
  }
  pairs.sort((a, b) => a[0] - b[0]);
  const tp = pairs.length, fp = est.length - tp, fn = ref.length - tp;
  const p = est.length ? tp / est.length : (ref.length ? 0 : 1), r = ref.length ? tp / ref.length : 1;
  const f = p + r > 0 ? (2 * p * r) / (p + r) : 0;
  let m = 0, s = 0;
  for (const [i, j] of pairs) m += est[j] - ref[i];
  m = tp ? m / tp : 0;
  for (const [i, j] of pairs) s += (est[j] - ref[i] - m) ** 2;
  s = tp ? Math.sqrt(s / tp) : 0;
  return { tp, fp, fn, p, r, f, pairs, meanErr: m, stdErr: s };
}

/** Beat scores: F at ±20 ms and ±40 ms (and the classic ±70 ms), the tempo ratio class, the mean timing error. */
export function scoreBeats(truth, analysis) {
  // only score the span where the truth has beats (the analyser also extrapolates before / after)
  const t0 = truth.beats[0] - 0.05, t1 = truth.beats[truth.beats.length - 1] + 0.05;
  const est = analysis.beats.filter((t) => t >= t0 && t <= t1);
  const m20 = matchTimes(truth.beats, est, 0.02), m40 = matchTimes(truth.beats, est, 0.04), m70 = matchTimes(truth.beats, est, 0.07);
  const ratio = analysis.bpm / truth.bpm;
  let tempo = 'wrong';
  for (const [name, r] of [['ok', 1], ['double', 2], ['half', 0.5], ['x3', 3], ['/3', 1 / 3], ['x1.5', 1.5], ['x2/3', 2 / 3]]) {
    if (Math.abs(ratio / r - 1) < 0.04) { tempo = name; break; }
  }
  // downbeats: share of true downbeats that have an estimated downbeat within 40 ms
  const estDown = analysis.downbeats.map((i) => analysis.beats[i]).filter((t) => t >= t0 && t <= t1);
  const refDown = truth.downbeats.map((i) => truth.beats[i]);
  const md = matchTimes(refDown, estDown, 0.04);
  return { f20: m20.f, f40: m40.f, f70: m70.f, tempo, ratio, meanErr: m40.meanErr, stdErr: m40.stdErr, downF: md.f, meter: analysis.meter };
}

export const DRUM_TYPES = ['kick', 'snare', 'hat', 'perc'];

/** Per-type precision / recall / F at ±tol, plus a confusion matrix (truth rows × estimate columns, incl. 'none'). */
export function scoreDrums(truthOnsets, estOnsets, tol = 0.015) {
  const out = { tol, types: {}, confusion: {}, all: null };
  for (const type of DRUM_TYPES) {
    const ref = truthOnsets.filter((o) => o.type === type).map((o) => o.t);
    const est = estOnsets.filter((o) => o.type === type).map((o) => o.t);
    out.types[type] = { ...matchTimes(ref, est, tol), nRef: ref.length, nEst: est.length };
  }
  // any-type detection (a hit of some kind at the right time)
  out.all = matchTimes(dedupe(truthOnsets.map((o) => o.t), 0.01), dedupe(estOnsets.map((o) => o.t), 0.01), tol);
  // confusion: match everything by time (±2·tol), preferring equal types
  const cols = [...DRUM_TYPES, 'none'];
  for (const a of cols) { out.confusion[a] = {}; for (const b of cols) out.confusion[a][b] = 0; }
  const usedE = new Uint8Array(estOnsets.length);
  for (const pass of [0, 1]) {
    for (let i = 0; i < truthOnsets.length; i++) {
      const o = truthOnsets[i];
      if (o._m) continue;
      let best = -1, bd = 2 * tol;
      for (let j = 0; j < estOnsets.length; j++) {
        if (usedE[j]) continue;
        const d = Math.abs(estOnsets[j].t - o.t);
        if (d > bd) continue;
        if (pass === 0 && estOnsets[j].type !== o.type) continue;
        best = j; bd = d;
      }
      if (best >= 0) { usedE[best] = 1; o._m = true; out.confusion[o.type][estOnsets[best].type]++; }
    }
  }
  for (const o of truthOnsets) { if (!o._m) out.confusion[o.type].none++; delete o._m; }
  for (let j = 0; j < estOnsets.length; j++) if (!usedE[j]) out.confusion.none[estOnsets[j].type]++;
  return out;
}

function dedupe(times, gap) {
  const s = [...times].sort((a, b) => a - b), out = [];
  for (const t of s) if (!out.length || t - out[out.length - 1] > gap) out.push(t);
  return out;
}

/** Melody scores: onset F at ±tol, pitch accuracy of the matched notes (within 1 semitone, octave errors separately), mean vocal. */
export function scoreMelody(truthNotes, estNotes, tol = 0.03) {
  const m = matchTimes(truthNotes.map((n) => n.t), estNotes.map((n) => n.t), tol);
  const m60 = matchTimes(truthNotes.map((n) => n.t), estNotes.map((n) => n.t), 0.06);
  let ok = 0, oct = 0;
  for (const [i, j] of m60.pairs) {
    const d = Math.abs(estNotes[j].pitch - truthNotes[i].pitch);
    if (d <= 1) ok++;
    else if (Math.abs(d - 12) <= 1 || Math.abs(d - 24) <= 1) oct++;
  }
  let v = 0;
  for (const n of estNotes) v += n.vocal * n.dur;
  let d = 0;
  for (const n of estNotes) d += n.dur;
  // frame-wise pitch accuracy: share of the true note time (10 ms steps) covered by an estimated note within a semitone
  let frames = 0, hit = 0, j = 0;
  for (const n of truthNotes) {
    for (let t = n.t + 0.03; t < n.t + n.dur - 0.02; t += 0.01) {
      frames++;
      while (j < estNotes.length && estNotes[j].t + estNotes[j].dur < t) j++;
      for (let k = j; k < estNotes.length && estNotes[k].t <= t; k++) {
        if (estNotes[k].t + estNotes[k].dur >= t && Math.abs(estNotes[k].pitch - n.pitch) <= 1) { hit++; break; }
      }
    }
  }
  return {
    f: m.f, p: m.p, r: m.r, f60: m60.f, pitchAcc: m60.tp ? ok / m60.tp : 0, octaveErr: m60.tp ? oct / m60.tp : 0,
    frameAcc: frames ? hit / frames : 0, vocal: d ? v / d : 0, nRef: truthNotes.length, nEst: estNotes.length, meanErr: m60.meanErr,
  };
}

/** Section boundary hits: share of true inner boundaries with an estimated boundary within ±tol seconds (and precision). */
export function scoreSections(truthSections, estSections, tol = 1.0) {
  const ref = truthSections.slice(1).map((s) => s.t0), est = estSections.slice(1).map((s) => s.t0);
  const m = matchTimes(ref, est, tol);
  return { p: m.p, r: m.r, f: m.f, nRef: ref.length, nEst: est.length };
}

/** Fixed-width table printing. */
export function fmt(v, w = 6, d = 2) {
  const s = typeof v === 'number' ? v.toFixed(d) : String(v);
  return s.length >= w ? s : ' '.repeat(w - s.length) + s;
}
