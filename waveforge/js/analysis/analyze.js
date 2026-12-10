// js/analysis/analyze.js — the song analyser entry point (pure: runs in Node and in a Worker).
// decoded PCM → mid / side at 22.05 kHz → one STFT pass (spectral.js) → percussive onsets (onsets.js) → tempo,
// beats, downbeats (tempo.js) → lead line (melody.js) → confidence of every onset / lead note, lead-note onsets moved
// onto the energy onset at their start (confidence.js) → energy curve and sections (sections.js) → `Analysis`.
// Onsets and melody notes carry an optional `confidence` 0..1 (calibrated: confidence ≥ c ⇒ ≈ c or more of them sit
// within ±25 ms of a real drum hit / lead-note onset); analyses without it (the built-in songs) mean confidence 1.
import { resample, roundTo } from './dsp.js';
import { spectralPass } from './spectral.js';
import { detectOnsets } from './onsets.js';
import { onsetEnvelope, estimateTempo, trackBeats, beatGrid, plainGrid, downbeatsOf, snareOctave } from './tempo.js';
import { extractMelody } from './melody.js';
import { energyCurve, findSections } from './sections.js';
import { gridDistance, onsetConfidence, melodyConfidence, beatRiseOf } from './confidence.js';

// 2: onsets / melody notes carry `confidence` and the analysis has `beatRise`. The analyser has not changed since those
// were added (still under version 1), so a stored version-1 analysis that has both counts as version 2
// (js/store/library.js analysisLevel); one without them is older.
export const ANALYSIS_VERSION = 2;

/** Internal sample rate of the spectral paths. */
const SR = 22050;

/**
 * Analyse decoded audio. Synchronous and CPU-heavy: call it in a worker.
 * Never throws: on bad / silent / very short input it returns a valid sparse Analysis (120 BPM grid, confidence 0).
 * @param {{sampleRate:number, channels:Float32Array[]}} input  1 or 2 channels of equal length, PCM −1..1
 * @param {(fraction:number, stage:string)=>void} [onProgress]
 * @returns {import('../core/types.js').Analysis}
 */
export function analyze(input, onProgress) {
  const prog = progressReporter(onProgress);
  let duration = 0;
  try {
    const sr = Number(input && input.sampleRate);
    const chs = input && Array.isArray(input.channels) ? input.channels.filter((c) => c && typeof c.length === 'number' && c.length >= 0 && typeof c !== 'string') : [];
    duration = chs.length && sr > 0 ? Math.min(...chs.map((c) => c.length)) / sr : 0;
    if (!(sr >= 8000 && sr <= 384000) || !chs.length || !chs.every((c) => ArrayBuffer.isView(c) || Array.isArray(c))) {
      prog(1, 'done');
      return emptyAnalysis(duration);
    }
    const res = analyzeStrict({ sampleRate: sr, channels: chs.slice(0, 2) }, prog);
    prog(1, 'done');
    return res;
  } catch (e) {
    if (typeof console !== 'undefined') console.error('[analysis] failed, returning a plain grid:', e);
    prog(1, 'done');
    return emptyAnalysis(duration);
  }
}

/** A valid analysis with no content: a 120 BPM grid from 0. */
export function emptyAnalysis(duration) {
  duration = Math.max(0, duration || 0);
  const beats = plainGrid(120, Math.max(duration, 0.001)).map((t) => roundTo(t, 4));
  const downbeats = [];
  for (let k = 0; k < beats.length; k += 4) downbeats.push(k);
  const n = Math.max(1, Math.ceil(duration / 0.25));
  return {
    version: ANALYSIS_VERSION, duration: roundTo(duration, 4), bpm: 120, bpmConfidence: 0, beats, downbeats, meter: 4,
    onsets: [], melody: [], sections: [{ t0: 0, t1: roundTo(duration, 4), energy: 0, label: 'verse' }],
    energy: { step: 0.25, values: new Array(n).fill(0) },
  };
}

function progressReporter(cb) {
  if (typeof cb !== 'function') return () => {};
  let last = -1, lastStage = '';
  return (p, stage) => {
    p = Math.max(last, Math.min(1, p));
    if (p - last >= 0.01 || p === 1 || stage !== lastStage) {
      last = p; lastStage = stage;
      try { cb(p, stage); } catch { /* the caller's problem */ }
    }
  };
}

/** The analysis itself; may throw on programming errors (analyze() catches). */
export function analyzeStrict(input, prog = () => {}, debug = null) {
  const srIn = Number(input.sampleRate);
  if (!(srIn >= 8000 && srIn <= 384000)) throw new Error('bad sample rate');
  let chs = (input.channels || []).filter((c) => c && c.length !== undefined);
  if (!chs.length) throw new Error('no channels');
  const n = Math.min(...chs.map((c) => c.length));
  const duration = n / srIn;
  if (n < srIn * 0.5) return emptyAnalysis(duration);
  prog(0.01, 'prepare');
  // channel means (DC) of the finite, clamped samples; mid and side are built one at a time to keep the peak low
  const L0 = chs[0], R0 = chs.length > 1 ? chs[1] : null;
  const san = (v) => (v === v && v !== Infinity && v !== -Infinity ? (v > 4 ? 4 : v < -4 ? -4 : v) : 0);
  const meanOf = (c) => { let m = 0; for (let i = 0; i < n; i++) m += san(c[i]); return m / n; };
  const mL = meanOf(L0), mR = R0 ? meanOf(R0) : 0;
  const build = (sign) => {
    const out = new Float32Array(n);
    let e = 0;
    if (!R0) for (let i = 0; i < n; i++) out[i] = san(L0[i]) - mL;
    else for (let i = 0; i < n; i++) { const v = 0.5 * ((san(L0[i]) - mL) + sign * (san(R0[i]) - mR)); out[i] = v; e += v * v; }
    return { out, e };
  };
  const midB = build(1);
  let mid = midB.out;
  // level normalisation (loud parts → RMS 0.1)
  let acc = 0;
  const blk = Math.max(1, Math.round(srIn * 0.4)), blocks = [];
  for (let i = 0; i < n; i += blk) {
    let s = 0;
    const e = Math.min(n, i + blk);
    for (let j = i; j < e; j++) s += mid[j] * mid[j];
    blocks.push(s / (e - i)); acc += s;
  }
  blocks.sort((a, b) => a - b);
  const loud = blocks[Math.floor(blocks.length * 0.9)] || 0;
  if (!(loud > 1e-10)) return emptyAnalysis(duration);
  const gain = 0.1 / Math.sqrt(loud);
  prog(0.03, 'resample');
  const m22 = srIn === SR ? mid : resample(mid, srIn, SR);
  mid = null;
  prog(0.08, 'resample');
  let s22 = null;
  if (R0) {
    const sideB = build(-1);
    if (sideB.e >= 1e-6 * midB.e) s22 = srIn === SR ? sideB.out : resample(sideB.out, srIn, SR);   // else dual mono
  }
  prog(0.12, 'spectrum');
  const sp = spectralPass(m22, s22, SR, gain, (f) => prog(0.12 + 0.5 * f, 'spectrum'));
  prog(0.62, 'onsets');
  const src = { channels: R0 ? [L0, R0] : [L0], means: [mL, mR], sampleRate: srIn, gain };
  const { onsets, events } = detectOnsets(sp, src);
  if (debug) { debug.events = events; debug.sp = sp; debug.onsets = onsets; }
  prog(0.67, 'tempo');
  const odf = onsetEnvelope(sp);
  const tempo = estimateTempo(odf, sp.frameRate);
  prog(0.72, 'beats');
  let beats, bpm = tempo.bpm, conf = tempo.conf;
  if (tempo.ok) {
    beats = beatGrid(trackBeats(odf, tempo.period), tempo.period, sp.frameRate, onsets, duration);
    const f = snareOctave(beats, onsets, bpm);
    if (f !== 1) {
      const t2 = estimateTempo(odf, sp.frameRate, bpm * f);
      const b2 = beatGrid(trackBeats(odf, t2.period), t2.period, sp.frameRate, onsets, duration);
      if (b2.length >= 4) { beats = b2; bpm = t2.bpm; conf = Math.min(conf, t2.conf); }
    }
  }
  if (!beats || beats.length < 4) { beats = plainGrid(120, duration); bpm = 120; conf = 0; }
  prog(0.77, 'downbeats');
  const db = downbeatsOf(beats, onsets, sp, odf);
  prog(0.8, 'melody');
  const melody = extractMelody(sp);
  prog(0.83, 'confidence');
  const grid = gridDistance(beats, onsets);
  onsetConfidence(onsets, grid, conf);
  melodyConfidence(melody, onsets, events, grid, conf, src);
  if (debug) debug.melody = melody;
  const rise = beatRiseOf(beats, odf, sp.frameRate);
  prog(0.85, 'sections');
  const energy = energyCurve(sp, duration);
  prog(0.9, 'sections');
  const sections = findSections(beats, db.downbeats, onsets, sp, energy, duration);
  prog(0.95, 'finish');
  return {
    version: ANALYSIS_VERSION,
    duration: roundTo(duration, 4),
    bpm: roundTo(bpm, 2),
    bpmConfidence: roundTo(conf, 3),
    beats: beats.map((t) => roundTo(t, 4)),
    downbeats: db.downbeats,
    meter: db.meter,
    onsets: onsets.map((o) => ({ t: roundTo(o.t, 4), type: o.type, strength: roundTo(o.strength, 3), pan: roundTo(o.pan, 3), confidence: roundTo(o.confidence, 3) })),
    melody: melody.map((m) => ({ t: roundTo(m.t, 4), dur: roundTo(m.dur, 4), pitch: roundTo(m.pitch, 2), strength: roundTo(m.strength, 3), vocal: roundTo(m.vocal, 3), confidence: roundTo(m.confidence, 3) })),
    sections,
    energy,
    beatRise: rise.map((v) => roundTo(v, 2)),
  };
}
