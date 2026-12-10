// js/audio/key.js — the song's key from its stored analysis, and the hit-sound tuning that follows it (pure).
//
// estimateKey(analysis): a pitch-class histogram of the lead line (`analysis.melody`: each note weighted by its
// length (capped at one beat), strength and confidence, a little more on downbeats and on the last notes of a
// phrase) correlated with the Albrecht–Shanahan key profiles of the 24 major / minor keys. Hits are tuned to the
// key's PENTATONIC scale, which a major key shares with its relative minor (D major = B minor), so the confidence
// is the margin of the best key over the best key of ANOTHER pentatonic set, scaled down when the melody is short
// or does not stay on the key's diatonic scale (random or atonal lines).
// Old or partial analyses (no melody, odd values) give confidence 0: the caller then keeps the untuned sounds.
//
// HitTuning (built once per song): for any song time, the playbackRate of the `chime` sample that sounds the
// pentatonic degree nearest to the melody pitch at that time, folded into one octave above the song's lead
// (TUNE_LO … TUNE_LO + 12). Lookup is a binary search into typed arrays: nothing is allocated per hit.

/** Albrecht–Shanahan (2013) corpus key profiles, index 0 = the tonic (they beat Krumhansl–Kessler on lead lines). */
const MAJOR = [0.238, 0.006, 0.111, 0.006, 0.137, 0.094, 0.016, 0.214, 0.009, 0.080, 0.008, 0.081];
const MINOR = [0.220, 0.006, 0.104, 0.123, 0.019, 0.103, 0.012, 0.214, 0.062, 0.022, 0.061, 0.052];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Pentatonic degrees (semitones from the tonic). */
export const PENTATONIC = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] };
const DIATONIC = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };

/** Below this confidence the hit sounds stay untuned. */
export const KEY_CONFIDENT = 0.35;
/** MIDI note the `chime` sample is rendered at (js/audio/sfx.js) and the lowest tuned note. */
export const CHIME_MIDI = 85;
export const TUNE_LO = 79;

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function corr(h, prof, shift) {
  let mh = 0, mp = 0;
  for (let i = 0; i < 12; i++) { mh += h[i]; mp += prof[i]; }
  mh /= 12; mp /= 12;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < 12; i++) {
    const x = h[(i + shift) % 12] - mh, y = prof[i] - mp;
    sxy += x * y; sxx += x * x; syy += y * y;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
}

/** Pitch class (0..11) of the pentatonic set a key uses, as the tonic of its MAJOR form. */
const pentaRoot = (tonic, mode) => (mode === 'major' ? tonic : (tonic + 3) % 12);

/**
 * Estimate the key of a song from its analysis.
 * @param {object} analysis a stored Analysis (any version; missing / broken fields are tolerated)
 * @returns {{ tonic: number, mode: 'major'|'minor', name: string, confidence: number, fit: number, notes: number, scores: number[] }}
 *   tonic pitch class 0 = C; confidence 0..1 (≥ KEY_CONFIDENT: tune the hits); fit: share of the melody on the key's
 *   diatonic scale; scores: 24 correlations (major 0..11, minor 0..11)
 */
export function estimateKey(analysis) {
  const none = { tonic: 9, mode: 'minor', name: 'A minor', confidence: 0, fit: 0, notes: 0, scores: [] };
  const mel = analysis && Array.isArray(analysis.melody) ? analysis.melody : null;
  if (!mel || !mel.length) return none;
  const beat = analysis && fin(analysis.bpm) && analysis.bpm > 30 ? 60 / analysis.bpm : 0.5;
  const downs = [];
  if (Array.isArray(analysis.beats) && Array.isArray(analysis.downbeats)) {
    for (const i of analysis.downbeats) { const t = analysis.beats[i]; if (fin(t)) downs.push(t); }
  }
  const h = new Float64Array(12);
  let n = 0, total = 0, di = 0;
  for (let k = 0; k < mel.length; k++) {
    const m = mel[k];
    if (!m || !fin(m.pitch) || m.pitch < 12 || m.pitch > 120) continue;
    const t = fin(m.t) ? m.t : 0;
    const dur = fin(m.dur) && m.dur > 0 ? Math.min(m.dur, beat) : beat * 0.5;
    const str = fin(m.strength) ? 0.3 + 0.7 * clamp01(m.strength) : 1;
    const conf = fin(m.confidence) ? clamp01(m.confidence) : 1;
    let w = dur * str * conf;
    // a note on a downbeat (± 60 ms) leans towards the tonal centre
    while (di < downs.length && downs[di] < t - 0.06) di++;
    if (di < downs.length && Math.abs(downs[di] - t) <= 0.06) w *= 1.5;
    // the note that ends a phrase (a rest of ≥ 1 beat after it) too
    const next = mel[k + 1];
    if (!next || !fin(next.t) || next.t - (t + (fin(m.dur) ? m.dur : 0)) >= beat) w *= 1.5;
    if (!(w > 0)) continue;
    const pc = ((Math.round(m.pitch) % 12) + 12) % 12;
    h[pc] += w; total += w; n++;
  }
  if (n < 4 || !(total > 0)) return { ...none, notes: n };
  const scores = new Array(24);
  for (let s = 0; s < 12; s++) { scores[s] = corr(h, MAJOR, s); scores[12 + s] = corr(h, MINOR, s); }
  let best = 0;
  for (let i = 1; i < 24; i++) if (scores[i] > scores[best]) best = i;
  const mode = best < 12 ? 'major' : 'minor', tonic = best % 12;
  const root = pentaRoot(tonic, mode);
  let other = -1;
  for (let i = 0; i < 24; i++) {
    if (pentaRoot(i % 12, i < 12 ? 'major' : 'minor') === root) continue;
    if (scores[i] > other) other = scores[i];
  }
  const margin = scores[best] - other;
  // how much of the melody lies on the key's diatonic scale (a tonal line ≈ 0.9+, random pitches ≈ 7/12)
  const dia = mode === 'major' ? DIATONIC.major : DIATONIC.minor;
  let on = 0;
  for (let i = 0; i < 7; i++) on += h[(tonic + dia[i]) % 12];
  const fit = on / total;
  // margin 0.15 → half confident for a full melody; few notes, a poor fit or an atonal line scale it down
  const confidence = clamp01(margin / 0.3) * clamp01(n / 40) * clamp01((scores[best] - 0.3) / 0.4) * clamp01((fit - 0.64) / 0.14);
  return { tonic, mode, name: `${NAMES[tonic]} ${mode}`, confidence, fit, notes: n, scores };
}

/**
 * The MIDI note (integer) of the pentatonic degree of `key` nearest to `pitch`, folded into [lo, lo + 12).
 * @param {{tonic:number, mode:'major'|'minor'}} key @param {number} pitch MIDI (float) @param {number} [lo]
 */
export function nearestDegree(key, pitch, lo = TUNE_LO) {
  const deg = PENTATONIC[key.mode] || PENTATONIC.minor;
  let best = 0, bestD = Infinity;
  const base = Math.floor(pitch) - 7;
  for (let m = base; m <= base + 14; m++) {
    const rel = (((m - key.tonic) % 12) + 12) % 12;
    if (deg.indexOf(rel) < 0) continue;
    const d = Math.abs(m - pitch);
    if (d < bestD - 1e-9) { bestD = d; best = m; }
  }
  return lo + ((((best - lo) % 12) + 12) % 12);
}

/** Per-song lookup: song time → playbackRate of `chime` (0 when the hits stay untuned). */
export class HitTuning {
  /** @param {object|null} analysis @param {{ threshold?: number }} [opts] */
  constructor(analysis, { threshold = KEY_CONFIDENT } = {}) {
    this.key = estimateKey(analysis);
    this.confident = this.key.confidence >= threshold;
    const mel = this.confident ? analysis.melody.filter((m) => m && fin(m.pitch) && fin(m.t) && m.pitch >= 12 && m.pitch <= 120) : [];
    mel.sort((a, b) => a.t - b.t);
    this._t = new Float64Array(mel.length);
    this._end = new Float64Array(mel.length);
    this._rate = new Float32Array(mel.length);
    this._midi = new Int16Array(mel.length);
    for (let i = 0; i < mel.length; i++) {
      const m = mel[i];
      this._t[i] = m.t;
      this._end[i] = m.t + (fin(m.dur) && m.dur > 0 ? m.dur : 0.25);
      this._midi[i] = nearestDegree(this.key, m.pitch);
      this._rate[i] = Math.pow(2, (this._midi[i] - CHIME_MIDI) / 12);
    }
    // no melody near the hit: the tonic (in the tuned octave)
    this._tonicMidi = nearestDegree(this.key, this.key.tonic + 60);
    this._tonicRate = Math.pow(2, (this._tonicMidi - CHIME_MIDI) / 12);
  }

  /** Index of the melody note that sounds (or last sounded, within 4 s; else the next within 0.5 s) at t, or −1. */
  _index(t) {
    const T = this._t;
    let lo = 0, hi = T.length;                       // first index with T > t
    while (lo < hi) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid + 1; else hi = mid; }
    const prev = lo - 1;
    if (prev >= 0 && t <= this._end[prev] + 0.05) return prev;
    if (lo < T.length && T[lo] - t <= 0.12) return lo;           // a hit just before the next note: that note
    if (prev >= 0 && t - this._end[prev] <= 4) return prev;
    if (lo < T.length && T[lo] - t <= 0.5) return lo;
    return -1;
  }

  /** MIDI note the tonal layer plays for a hit at song time t, or 0 when untuned. */
  midiAt(t) {
    if (!this.confident) return 0;
    const i = this._index(t);
    return i < 0 ? this._tonicMidi : this._midi[i];
  }

  /** playbackRate of the `chime` sample for a hit at song time t, or 0 when untuned. */
  rateAt(t) {
    if (!this.confident) return 0;
    const i = this._index(t);
    return i < 0 ? this._tonicRate : this._rate[i];
  }
}
