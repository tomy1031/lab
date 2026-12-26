// js/game/autotiming.js — automatic timing correction (pure; no DOM, no three.js).
//
// 1. TimingCollector: during a run, the signed timing error (hit time − note time, ms; + = late) of every hit of a
//    MEASURED kind is written into a preallocated Float32Array (nothing else happens in the hot path).
// 2. summarize(): a robust per-run summary { n, median, spread } (spread = 1.4826 × median absolute deviation, ≈ the
//    standard deviation for normal errors but blind to a few wild hits).
// 3. decideSongCorrection(): the per-song policy. A qualifying run (not the bot / autoplay, enough hits, consistent
//    errors, a median clearly outside the dead zone) moves the song's own offset by GAIN × median, at most MAX_STEP per
//    run, the total capped at ±MAX_SONG.
// 4. suggestGlobal(): when the latest qualifying runs on several different songs agree, the common amount by which
//    the global settings.audioOffsetMs should move (never applied without the player's tap; main.js does that).
//
// Sign: the engine's song time is  … − audioOffsetMs (js/audio/engine.js). Hits measured late (+) mean the game's
// clock runs ahead of the player: a larger offset makes the song time smaller at the same moment, so the next run's
// errors shrink by the same amount. Hence: offset += GAIN × median (tests/autotiming.mjs proves it in the sim).
// The effective offset of a run is settings.audioOffsetMs + the song's offset (offsetSettings() below feeds the sum
// to the audio engine).

import { Emitter } from '../core/events.js';

/**
 * Note kinds whose hit time is the player's own timing. Not measured: 'guard' (the shield is held in the bolt's way;
 * the contact time is where the disc is, not when the player acted) and 'shot' (a hovering target that may be shot
 * anywhere in the window; the trigger is pulled when the aim settles). Beads, mines and walls are not hits.
 */
export const MEASURED_KINDS = Object.freeze(['slash', 'smash', 'punch']);

/** The policy's thresholds (ms unless noted). */
export const AUTO_TIMING = Object.freeze({
  capacity: 4096,      // hits kept per run (a 12-minute expert chart has fewer measured notes)
  minHits: 24,         // fewer measured hits: the run teaches nothing
  maxSpread: 40,       // robust spread above this = scattered play: nothing
  minZ: 3,             // the median must be ≥ minZ standard errors (1.2533 × spread / √n) away from 0
  deadZone: 8,         // |median| below this: "ほぼぴったり", nothing
  gain: 0.5,           // fraction of the median applied per run (< 1: converges without overshoot)
  maxStep: 15,         // largest change of a song's offset per run
  maxSong: 80,         // cap of a song's own offset (±)
  // global suggestion
  globalSongs: 3,      // distinct songs needed
  globalRecent: 12,    // qualifying runs remembered (settings.timingRuns)
  globalMaxAgeDays: 60,
  globalMin: 10,       // every song's needed change must be at least this, all the same direction
  globalAgree: 20,     // … and within this range of each other (max − min)
  globalRound: 5,      // the suggested amount is rounded to the settings slider step
});

const KIND_MEASURED = { slash: true, smash: true, punch: true };

/** Collects the signed timing errors of one run (ms). bind(session) → unbind function. */
export class TimingCollector {
  constructor(capacity = AUTO_TIMING.capacity) {
    this.values = new Float32Array(capacity);
    this.n = 0;
    this._onHit = (h) => {
      if (this.n < this.values.length && KIND_MEASURED[h.entity.kind] === true) this.values[this.n++] = h.timingError * 1000;
    };
  }
  reset() { this.n = 0; }
  /** Listen to a GameSession's 'hit' events. Returns the function that stops listening. */
  bind(session) { this.reset(); return session.on('hit', this._onHit); }
  summary() { return summarize(this.values, this.n); }
}

/**
 * Robust summary of n timing errors (ms).
 * @param {ArrayLike<number>} values @param {number} [n]
 * @returns {{ n: number, median: number, spread: number }}
 */
export function summarize(values, n = values.length) {
  if (!(n > 0)) return { n: 0, median: 0, spread: 0 };
  const a = Float64Array.from({ length: n }, (_, i) => values[i]).sort();
  const median = medianOfSorted(a);
  for (let i = 0; i < n; i++) a[i] = Math.abs(a[i] - median);
  a.sort();
  return { n, median, spread: 1.4826 * medianOfSorted(a) };
}

function medianOfSorted(a) {
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/** 'early' | 'late' | 'ok' for a median (ms). */
export function tendencyOf(medianMs) {
  return Math.abs(medianMs) < AUTO_TIMING.deadZone ? 'ok' : medianMs < 0 ? 'early' : 'late';
}

/**
 * The per-song policy for one finished run.
 * @param {{ summary: { n, median, spread }, songOffsetMs: number, autoplay?: boolean }} o  songOffsetMs = the song's
 *        offset the run was played with
 * @returns {{ qualifies: boolean, reason: 'ok'|'bot'|'few'|'scattered'|'unsure'|'small'|'cap', tendency: string,
 *             stepMs: number, newOffsetMs: number }}  stepMs = the change to apply (0 = none)
 */
export function decideSongCorrection({ summary, songOffsetMs = 0, autoplay = false }) {
  const C = AUTO_TIMING;
  const s = summary || { n: 0, median: 0, spread: 0 };
  const cur = Number(songOffsetMs) || 0;
  const out = (qualifies, reason, stepMs = 0) => ({ qualifies, reason, tendency: tendencyOf(s.median), stepMs, newOffsetMs: cur + stepMs });
  if (autoplay) return out(false, 'bot');
  if (s.n < C.minHits) return out(false, 'few');
  if (!(s.spread <= C.maxSpread)) return out(false, 'scattered');
  const se = 1.2533 * Math.max(s.spread, 1) / Math.sqrt(s.n);
  if (Math.abs(s.median) < C.minZ * se) return out(false, 'unsure');
  if (Math.abs(s.median) < C.deadZone) return out(true, 'small');
  const want = Math.max(-C.maxStep, Math.min(C.maxStep, C.gain * s.median));
  const next = Math.round(Math.max(-C.maxSong, Math.min(C.maxSong, cur + want)));
  return next === cur ? out(true, 'cap') : out(true, 'ok', next - cur);
}

/**
 * Remember one qualifying run (returns a new array; the newest last).
 * @param {Array<{ songId: string, at: number, need: number }>} runs
 * @param {{ songId: string, at: number, need: number }} entry  need = the effective offset this run asks for
 *        (global + song offset used + median, ms)
 */
export function recordRun(runs, entry) {
  const list = Array.isArray(runs) ? runs.filter((r) => r && typeof r.songId === 'string' && Number.isFinite(r.need)) : [];
  list.push({ songId: entry.songId, at: entry.at, need: Math.round(entry.need * 10) / 10 });
  return list.slice(-AUTO_TIMING.globalRecent);
}

/**
 * The global suggestion: the latest qualifying run of each song (recent ones only) says how far the global offset is
 * from what that song needs; when ≥ globalSongs songs agree, the common amount (rounded). null when there is none.
 * @param {Array<{ songId, at, need }>} runs @param {number} nowMs @param {number} globalMs  current audioOffsetMs
 * @returns {{ amountMs: number, songs: number } | null}
 */
export function suggestGlobal(runs, nowMs, globalMs) {
  const C = AUTO_TIMING;
  if (!Array.isArray(runs)) return null;
  const latest = new Map();
  const oldest = nowMs - C.globalMaxAgeDays * 86400e3;
  for (const r of runs) if (r && Number.isFinite(r.need) && r.at >= oldest) latest.set(r.songId, r);
  if (latest.size < C.globalSongs) return null;
  const d = [...latest.values()].map((r) => r.need - (Number(globalMs) || 0)).sort((a, b) => a - b);
  if (!(d[0] >= C.globalMin || d[d.length - 1] <= -C.globalMin)) return null;      // not all one direction
  if (d[d.length - 1] - d[0] > C.globalAgree) return null;                          // not similar
  const amountMs = Math.round(medianOfSorted(d) / C.globalRound) * C.globalRound;
  if (Math.abs(amountMs) < C.globalMin) return null;
  return { amountMs, songs: latest.size };
}

/** A song's own offset after the global one moved by amountMs: the same-direction part is taken back out (never flipped). */
export function shiftForGlobal(songOffsetMs, amountMs) {
  const o = Number(songOffsetMs) || 0, a = Number(amountMs) || 0;
  if (!o || !a || Math.sign(o) !== Math.sign(a)) return o;
  return Math.sign(o) * Math.max(0, Math.abs(o) - Math.abs(a));
}

/**
 * A settings view for the audio engine: audioOffsetMs reads as the global value + the current song's offset; every
 * other key and all 'change' events pass through. setExtraMs(ms) emits a 'change' for audioOffsetMs.
 * @param {{ get(key): any, on(type, fn): Function }} settings
 */
export function offsetSettings(settings) {
  const view = new Emitter();
  let extra = 0;
  settings.on('change', (e) => view.emit('change', e));
  view.get = (key) => (key === 'audioOffsetMs' ? (Number(settings.get(key)) || 0) + extra : settings.get(key));
  view.set = (key, value) => settings.set(key, value);
  view.setExtraMs = (ms) => {
    const v = Number(ms) || 0;
    if (v === extra) return;
    extra = v;
    view.emit('change', { key: 'audioOffsetMs', value: view.get('audioOffsetMs') });
  };
  view.extraMs = () => extra;
  return view;
}
