// js/audio/calibration.js — "タイミングを合わせる": the player taps along with a steady click and the game learns
// how much later than it believes the sound reaches the ears (settings.audioOffsetMs; positive = later).
//
// The click (the `count` effect, 100 BPM) is scheduled ahead on the audio clock: click k starts at context time
// T_k = t0 + k · period exactly (sfx() schedules on ctx.currentTime + delay). The game believes it is heard at
// T_k + audio.latency + current offset, i.e. at performance time audio.heardPerfTime(T_k) — the same belief that
// songTime is built on. A visual pulse closes exactly on each believed click (at the moment the frame is seen).
// Each tap (performance time) is matched to the nearest click (relative to the median so far, so that even a large
// lag is matched to the right click); error = tap − believed heard click. After TAPS taps the result is the median
// of the last USE errors with outliers (more than OUTLIER s from their median) dropped. It is ADDED to the
// current offset, rounded to 5 ms and clamped to ±300 ms when the player confirms (apply()).
import { Emitter } from '../core/events.js';

export const CAL_BPM = 100;
export const CAL_PERIOD = 60 / CAL_BPM;
export const CAL_TAPS = 10;
export const CAL_USE = 8;
export const CAL_OUTLIER = 0.15;
export const CAL_MIN_KEEP = 4;
export const OFFSET_LIMIT_MS = 300;
const LOOKAHEAD = 0.3;          // s of clicks scheduled ahead
const MAX_CLICKS = 40;          // the run gives up after this many clicks

const median = (a) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Result of a list of tap errors (s, tap − believed heard click), pure.
 * @returns {{ ms: number, used: number, dropped: number } | null} ms = median of the kept errors in ms
 */
export function calibrationResult(errors, { use = CAL_USE, outlier = CAL_OUTLIER, minKeep = CAL_MIN_KEEP } = {}) {
  const last = errors.slice(-use);
  if (last.length < minKeep) return null;
  const m0 = median(last);
  const kept = last.filter((e) => Math.abs(e - m0) <= outlier);
  if (kept.length < minKeep) return null;
  return { ms: median(kept) * 1000, used: kept.length, dropped: last.length - kept.length };
}

/** New offset (ms) = current + measured, rounded to 5 ms, clamped to ±300. Pure. */
export function appliedOffset(currentMs, measuredMs) {
  const v = Math.round(((Number(currentMs) || 0) + measuredMs) / 5) * 5;
  return Math.max(-OFFSET_LIMIT_MS, Math.min(OFFSET_LIMIT_MS, v)) || 0;
}

/** "+48 ms" / "−12 ms" / "±0 ms" */
export function fmtMs(ms) {
  const v = Math.round(ms);
  return `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)} ms`;
}

/**
 * One calibration run. state: 'idle' | 'running' | 'result'.
 * Events: 'tap' { n, error }, 'result' { result } (result null when the taps did not agree), 'state' { state }.
 */
export class Calibration extends Emitter {
  /** @param {{ audio: import('./engine.js').AudioEngine, settings: import('../core/settings.js').Settings }} opts */
  constructor({ audio, settings }) {
    super();
    this.audio = audio;
    this.settings = settings;
    this.state = 'idle';
    this.errors = [];
    this.result = null;
    this.t0 = 0;
    this.scheduled = 0;
    this._timer = 0;
  }

  _set(state) { this.state = state; this.emit('state', { state }); }

  /** Start (or restart) the click and forget the taps. Call from a user gesture on the page (unlocks audio). */
  start() {
    this.stop();
    const a = this.audio;
    try { a.unlock(); } catch { /* ignore */ }
    if (a.stopPreview) a.stopPreview();
    this.errors = [];
    this.result = null;
    this.scheduled = 0;
    this.t0 = a.ctx.currentTime + 0.8;
    this._set('running');
    this._pump();
    this._timer = setInterval(() => this._pump(), 25);
  }

  /** Stop the click (the result, if any, is kept). */
  stop() {
    clearInterval(this._timer);
    this._timer = 0;
  }

  /** Stop and forget (やめる). */
  cancel() {
    this.stop();
    this.errors = [];
    this.result = null;
    this._set('idle');
  }

  /** Apply the result to settings.audioOffsetMs (適用). Returns the new value or null. */
  apply() {
    if (!this.result) return null;
    const v = appliedOffset(this.settings.get('audioOffsetMs'), this.result.ms);
    this.settings.set('audioOffsetMs', v);
    this.cancel();
    return v;
  }

  /** Context time at which click k starts. */
  clickCtx(k) { return this.t0 + k * CAL_PERIOD; }

  /** performance.now() (ms) at which the game believes click k is heard. */
  clickHeard(k) { return this.audio.heardPerfTime(this.clickCtx(k)); }

  _pump() {
    if (this.state !== 'running') return;
    const a = this.audio, ctx = a.ctx;
    if (ctx.state !== 'running' || !a.sfxReady) {
      // not able to sound yet: keep the grid ahead of the clock
      if (this.scheduled === 0 && this.t0 < ctx.currentTime + 0.3) this.t0 = ctx.currentTime + 0.5;
      return;
    }
    while (this.scheduled < MAX_CLICKS && this.clickCtx(this.scheduled) < ctx.currentTime + LOOKAHEAD) {
      const T = this.clickCtx(this.scheduled);
      const delay = T - ctx.currentTime;
      if (delay >= 0) a.sfx('count', { delay, gain: this.scheduled % 4 === 0 ? 1 : 0.8 });
      this.scheduled++;
    }
    if (this.scheduled >= MAX_CLICKS && ctx.currentTime > this.clickCtx(MAX_CLICKS - 1) + 0.5) this._finish();
  }

  /**
   * A tap at performance time `perfMs` (event.timeStamp / performance.now()). Ignored unless running.
   * @returns {number|null} the tap's error in seconds
   */
  tap(perfMs = performance.now()) {
    if (this.state !== 'running') return null;
    const h0 = this.clickHeard(0);
    const P = CAL_PERIOD * 1000;
    const bias = this.errors.length ? median(this.errors.slice(-CAL_USE)) * 1000 : 0;
    const k = Math.max(0, Math.round((perfMs - bias - h0) / P));
    const error = (perfMs - (h0 + k * P)) / 1000;
    if (Math.abs(error) > CAL_PERIOD) return null;   // before the first click
    this.errors.push(error);
    this.emit('tap', { n: this.errors.length, error });
    if (this.errors.length >= CAL_TAPS) this._finish();
    return error;
  }

  _finish() {
    this.stop();
    this.result = calibrationResult(this.errors);
    this._set('result');
    this.emit('result', { result: this.result });
  }

  /**
   * The visual pulse for a frame seen `leadSec` from now: u = 1 right after a click … 0 exactly on the next click
   * (the ring closes at u = 0), flash = 1 on a click, decaying in ~0.1 s.
   */
  pulse(leadSec = 0) {
    if (this.state !== 'running') return { u: 1, flash: 0, k: -1 };
    const P = CAL_PERIOD * 1000;
    const seen = performance.now() + leadSec * 1000;
    const x = (seen - this.clickHeard(0)) / P;
    if (x < -1) return { u: 1, flash: 0, k: -1 };
    const k = Math.floor(x);
    const since = (x - k) * CAL_PERIOD;
    return { u: 1 - (x - k), flash: k >= 0 ? Math.exp(-since / 0.1) : 0, k };
  }

  /** Taps so far / needed. */
  get taps() { return this.errors.length; }
}
