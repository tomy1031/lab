// js/audio/engine.js — the game's audio: one AudioContext, song transport, the song clock (`songTime`),
// synthesised sound effects, the menu preview and a small spectrum analyser for the visuals (DESIGN.md §5.7).
//
// Graph
//   song source ─┐
//                ├─ musicBus (gain 1) ─┬─ musicGain (settings.musicVolume²) ─ muffleFilter ─ muffleGain ─┐
//   <audio> → previewGain (fades) ─┘   └─ analyser (bands())                                             ├─ limiter ─ output ─ destination
//   sfx voice → gain → (StereoPanner) → sfxGain (settings.sfxVolume²) ─────────────────────────────────┘
//
// muffleFilter is a low-pass biquad that rests at the Nyquist frequency, where it is an exact pass-through
// (b0 = 1, no other terms: no delay, no colour); muffle() sweeps it down for a moment on a miss (js/audio/muffle.js).
// An IIR biquad has no look-ahead, so the song clock below is unaffected.
//
// The clock (the important part)
//   The source is started so that the song position `from` enters the graph at context time `startCtx`.
//   A sample that enters the graph at context time T reaches the speakers when the HEARD context clock H equals
//   T + graphDelay (graphDelay = the limiter's look-ahead, measured once with an OfflineAudioContext, 6 ms in
//   Chromium). So:
//     songTime = from + (Ĥ(now) − startCtx) − graphDelay − settings.audioOffsetMs / 1000
//   Ĥ(now) = a smoothed estimate (ContextClock below) of the context time being heard at performance.now():
//     • observation, preferred: ctx.getOutputTimestamp() → contextTime + (now − performanceTime) / 1000. That pair
//       is by definition the sample the output device plays at that instant, i.e. ctx.currentTime minus the
//       real output latency (Bluetooth included) — measured ≈ 0.05 ms rms noise in Chromium.
//     • fallback (no / stale / zero timestamp, e.g. before the first render callback, other browsers):
//       ctx.currentTime − L, where L = the running mean of (currentTime − timestamp clock) once timestamps have
//       been seen, else ctx.outputLatency when finite > 0, else ctx.baseLatency, else 0 (re-read every second).
//     ctx.currentTime itself moves in bursts (≈ 10 ms in desktop Chromium, larger on Android), so it is never
//     used raw: the loop extrapolates with performance.now() and slews gently towards the observations.
//   `latency` (getter) = L + graphDelay, so songTime ≡ from + (Ĉ(now) − startCtx) − latency − offset with Ĉ the
//   smoothed currentTime: the formula of the contract.
//   Output guard while playing: each value is kept within ±10 % of real-time speed of the previous one (gaps
//   ≤ 0.1 s are slewed away; larger backward gaps freeze the clock until caught up, larger forward gaps snap),
//   so songTime never runs backwards and has no visible steps. play / resume / an offset change re-anchor at once.
import { Emitter } from '../core/events.js';
import { MuffleEnvelope } from './muffle.js';

/** The message shown to the player when a file cannot be decoded. */
export const DECODE_ERROR_MESSAGE = 'この形式の音声は読みこめませんでした';

const MAX_VOICES = 24;
const LIMITER = { threshold: -4, knee: 4, ratio: 12, attack: 0.002, release: 0.15 };
const DEFAULT_GRAPH_DELAY = 0.006;          // Chromium / Firefox DynamicsCompressor look-ahead
const LATENCY_REREAD_MS = 1000;
const SLEW = 0.1;                           // the output may run at 0.9…1.1 × real time to absorb small gaps
const SLEW_MAX_GAP = 0.1;                   // larger gaps: freeze (behind) or snap (ahead)
const PREVIEW_FADE_IN = 0.4, PREVIEW_FADE_OUT = 0.25, PREVIEW_SWITCH = 0.15, PREVIEW_LOOP_FADE = 0.3;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const isPos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * Smoothed estimate of an audio clock as a function of performance.now().
 * A type-2 loop (phase + rate): every update predicts the clock from the last estimate, compares it with the
 * observation and moves a fraction (1 − e^(−dt/τ)) of the error; the rate term absorbs the drift between the audio
 * and the system clock. The loop adapts to the observation: `grain` is the mean absolute deviation of each
 * observation step from real time (≈ 0.05 ms for output timestamps, ≈ 0.4 × the burst for the ctx.currentTime
 * staircase: 4 ms for 10 ms bursts); τ = clamp(250 × grain, tau, 2 s) and the re-anchor threshold is
 * max(resetErr, 6 × grain). Errors above it (a glitch, a long stall) re-anchor at once. Pure: no browser APIs.
 */
export class ContextClock {
  /** @param {{ tau?: number, driftTau?: number, resetErr?: number }} [opts] seconds. */
  constructor({ tau = 0.3, driftTau = 30, resetErr = 0.05 } = {}) {
    this.tau = tau; this.driftTau = driftTau; this.resetErr = resetErr;
    this.reset();
  }

  /** Forget everything; the next update anchors on its sample. */
  reset() { this.est = 0; this.p = 0; this.drift = 0; this.ready = false; this.resets = 0; this.grain = 0; this._obs = 0; this.n = 0; }

  /**
   * Feed one observation and get the estimate.
   * @param {number} obs observed clock (s) @param {number} p performance.now() (ms)
   * @param {boolean} running whether the clock is advancing (context state 'running'); if not, the estimate = obs
   * @returns {number} estimated clock at p (s)
   */
  update(obs, p, running) {
    if (!this.ready || !running) { this.est = obs; this.p = p; this._obs = obs; this.ready = true; return obs; }
    const dt = (p - this.p) / 1000;
    if (dt <= 0) return this.est;
    const dev = Math.abs(obs - this._obs - dt);
    this._obs = obs;
    const a = this.n === 0 ? 1 : 1 - Math.exp(-dt / 2);
    this.grain += (Math.min(dev, 0.1) - this.grain) * a;
    const pred = this.est + dt * (1 + this.drift);
    const err = obs - pred;
    this.p = p;
    // until the grain is known (first ~20 samples) only a gross error re-anchors
    const lim = this.n++ < 20 ? 0.2 : Math.max(this.resetErr, 6 * this.grain);
    if (Math.abs(err) > lim) { this.est = obs; this.resets++; return obs; }
    const k = 1 - Math.exp(-dt / clamp(250 * this.grain, this.tau, 2));
    this.est = pred + k * err;
    this.drift = clamp(this.drift + k * err / this.driftTau, -0.001, 0.001);
    return this.est;
  }
}

/**
 * Playback, clock, sound effects, preview and analyser for the game. See the file header and DESIGN.md §5.7.
 * Events: 'ended' {} — the song buffer has played to its end (not after stop / pause; at most once per play).
 */
export class AudioEngine extends Emitter {
  /**
   * @param {{ settings?: import('../core/settings.js').Settings, sfxModule?: string }} [opts]
   *   sfxModule: URL of the effect bank module (default './sfx.js' next to this file; tests point it elsewhere).
   */
  constructor({ settings = null, sfxModule = './sfx.js' } = {}) {
    super();
    this.settings = settings;
    this._sfxModule = sfxModule;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    /** @type {AudioContext} Starts suspended under the browser's autoplay policy; unlock() resumes it. */
    this.ctx = new AC({ latencyHint: 'interactive' });
    const ctx = this.ctx;

    this.musicBus = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.previewGain = ctx.createGain(); this.previewGain.gain.value = 0;
    this.sfxGain = ctx.createGain();
    this.limiter = ctx.createDynamicsCompressor();
    for (const k of Object.keys(LIMITER)) this.limiter[k].value = LIMITER[k];
    /** Final node before ctx.destination (tests may tap it). */
    this.output = ctx.createGain();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.7;
    this.analyser.minDecibels = -100; this.analyser.maxDecibels = 0;

    this.previewGain.connect(this.musicBus);
    this.musicBus.connect(this.musicGain);
    this.musicBus.connect(this.analyser);
    this.muffleFilter = ctx.createBiquadFilter();
    this.muffleFilter.type = 'lowpass';
    this.muffleFilter.Q.value = -3;                 // dB: ≈ Butterworth, no resonant bump while sweeping
    this.muffleFilter.frequency.value = ctx.sampleRate / 2;
    this.muffleGain = ctx.createGain();
    this._muffle = new MuffleEnvelope();
    this.musicGain.connect(this.muffleFilter);
    this.muffleFilter.connect(this.muffleGain);
    this.muffleGain.connect(this.limiter);
    this.sfxGain.connect(this.limiter);
    this.limiter.connect(this.output);
    this.output.connect(ctx.destination);

    // transport
    this._buffer = null;
    this._mode = 'stopped';            // 'stopped' | 'playing' (incl. count-in / resume delay) | 'paused'
    this._from = 0; this._startCtx = 0; this._pausedRaw = 0;
    this._src = null; this._finished = false;
    // clock
    this._clock = new ContextClock();
    this._estP = -1; this._est = 0;
    this._lastOut = -Infinity; this._lastOutP = 0;
    this._outLat = this._readOutputLatency(); this._latReadAt = 0;
    this._tsSeen = false; this._latN = 0;
    /** Which observation fed the clock last: 'timestamp' | 'currentTime' (debug / tests). */
    this.clockSource = 'currentTime';
    this._graphDelay = DEFAULT_GRAPH_DELAY;
    this._offset = 0;
    // sfx
    this._sfx = null; this._sfxLoading = null; this._voices = [];
    // preview
    this._el = null; this._pv = null; this._pvToken = 0; this._pvTimer = 0; this._pvSwitchTimer = 0; this._pvStopTimer = 0;
    // bands
    this._bands = { bass: 0, mid: 0, treble: 0, level: 0 };
    this._fft = new Float32Array(this.analyser.frequencyBinCount);
    this._wave = new Float32Array(this.analyser.fftSize);
    this._peak = { bass: -40, mid: -40, treble: -40, level: -30 };
    this._bandsP = 0;
    const hz = ctx.sampleRate / this.analyser.fftSize;
    const bin = (f) => clamp(Math.round(f / hz), 1, this._fft.length - 1);
    this._bandBins = { bass: [bin(30), bin(150)], mid: [bin(150) + 1, bin(2000)], treble: [bin(2000) + 1, bin(12000)] };

    this._applySettings();
    this._offSettings = settings ? settings.on('change', ({ key }) => {
      if (key === 'musicVolume' || key === 'sfxVolume' || key === 'audioOffsetMs') this._applySettings();
    }) : null;
    this._measureGraphDelay();
    this._unlockedOnce = false;
    this._disposed = false;
  }

  // ---------------------------------------------------------------------------------------------------------
  // Context

  /** Resume the context (call inside a user gesture; idempotent, cheap, safe to call often). Starts loading the sfx bank. */
  unlock() {
    if (this._disposed || this.ctx.state === 'closed') return Promise.resolve();
    let p = Promise.resolve();
    if (this.ctx.state !== 'running') p = this.ctx.resume().catch(() => {});   // synchronously inside the gesture
    if (!this._unlockedOnce) {
      this._unlockedOnce = true;
      try {   // a one-sample silent buffer fully unlocks output on some mobile browsers
        const b = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.output); s.start();
      } catch { /* ignore */ }
    }
    if (!this._sfxLoading) this._sfxLoading = this._loadSfx();
    return p;
  }

  /** True while the browser holds the context (not unlocked yet, headset taken off, 'interrupted'). */
  get suspended() { return this.ctx.state !== 'running'; }

  /** The latency (s) currently subtracted from the graph position: output latency + internal graph delay. */
  get latency() { return this._outLat + this._graphDelay; }

  /**
   * Decode an encoded file. The caller's buffer is not detached (a copy is decoded).
   * @param {ArrayBuffer} data @returns {Promise<AudioBuffer>} rejects with Error(DECODE_ERROR_MESSAGE)
   */
  decode(data) {
    let copy;
    try { copy = data.slice(0); } catch (e) { return Promise.reject(new Error(DECODE_ERROR_MESSAGE, { cause: e })); }
    return new Promise((resolve, reject) => {
      const fail = (e) => reject(new Error(DECODE_ERROR_MESSAGE, { cause: e }));
      try {
        const r = this.ctx.decodeAudioData(copy, resolve, fail);
        if (r && typeof r.then === 'function') r.then(resolve, fail);
      } catch (e) { fail(e); }
    });
  }

  // ---------------------------------------------------------------------------------------------------------
  // Song transport

  /** Set (or clear with null) the song buffer. Stops the current song. */
  setSong(buffer) { this.stop(); this._buffer = buffer || null; }

  /** Length of the current song (s), 0 without one. */
  get duration() { return this._buffer ? this._buffer.duration : 0; }
  /** True from play() / resume() until pause() / stop() — also during the count-in and after the end. */
  get playing() { return this._mode === 'playing'; }
  /** True between pause() and resume() / stop(). */
  get paused() { return this._mode === 'paused'; }
  /** True once the buffer has played to its end in this run (songTime keeps running; the caller ends the run). */
  get finished() { return this._finished; }

  /**
   * Start the song so that the graph position is `from` at context time now + delay. A negative `from` adds
   * silence before the song. Without a buffer the clock runs silently. Stops the menu preview.
   * @param {{ from?: number, delay?: number }} [opts]
   */
  play({ from = 0, delay = 0 } = {}) {
    this.stopPreview();
    this.resetMuffle();
    this._bus(1);
    this._killSource();
    this._finished = false;
    this._mode = 'playing';
    this._schedule(from, this.ctx.currentTime + Math.max(0, delay));
  }

  /** Pause: the sound stops, songTime freezes at its current value. */
  pause() {
    if (this._mode !== 'playing') return;
    // the source restarts (on resume) at the position HEARD now; the ~latency of audio already queued to the
    // device when the source stops is heard again after the resume — inaudible, and the clock stays continuous
    const s = this.songTime;
    this._pausedRaw = s + this._offset;          // the song position heard now
    this._killSource();
    this._mode = 'paused';
  }

  /**
   * Continue after pause(). The source restarts at the paused (heard) position at context time now + delay. Like the
   * count-in of play(): songTime = (paused value) − (time until the restart is heard), i.e. it drops to
   * paused − delay − latency when resume() is called, rises at real-time speed, reaches the paused value exactly
   * when the restarted sound reaches the ears and runs on continuously.
   * @param {{ delay?: number }} [opts]
   */
  resume({ delay = 0 } = {}) {
    if (this._mode !== 'paused') return;
    this._mode = 'playing';
    this._schedule(this._pausedRaw, this.ctx.currentTime + Math.max(0, delay));
  }

  /** The song runs down like a tape that is let go (the run stops); call stop() afterwards. songTime means nothing then. */
  runDown(seconds = 0.9) {
    const t = this.ctx.currentTime, s = this._src;
    if (s) {
      s.playbackRate.setValueAtTime(1, t);
      s.playbackRate.linearRampToValueAtTime(0.15, t + seconds);
    }
    this._bus(0, seconds);
  }

  /** Level of the song bus: at once, or over some seconds. */
  _bus(v, seconds = 0) {
    const g = this.musicBus.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(0);
    if (seconds > 0) { g.setValueAtTime(1, t); g.linearRampToValueAtTime(v, t + seconds); } else g.setValueAtTime(v, t);
  }

  /** Stop the song. songTime becomes 0. No 'ended' event. */
  stop() {
    this.resetMuffle();
    this._killSource();
    this._bus(1);
    this._mode = 'stopped';
    this._finished = false;
  }

  /**
   * Seconds of the song that the player hears now (see the file header). Stopped: 0. Count-in: from − (time until
   * the first sample is heard) − offset, i.e. it starts at from − delay − latency − offset and rises at real-time
   * speed. Paused: constant. After the end: keeps running past duration (never clamps; the caller ends the run).
   */
  get songTime() {
    if (this._mode === 'stopped') return 0;
    if (this._mode === 'paused') return this._pausedRaw - this._offset;
    const now = performance.now();
    if (now === this._lastOutP && this._lastOut > -Infinity) return this._lastOut;
    const heard = this._tick();
    let t = this._from + (heard - this._startCtx) - this._graphDelay - this._offset;
    const last = this._lastOut;
    if (last > -Infinity) {
      if (this.ctx.state !== 'running') t = last;               // the browser holds the audio: hold the clock
      else {
        const dt = (now - this._lastOutP) / 1000;
        const lo = last + (1 - SLEW) * dt, hi = last + (1 + SLEW) * dt;
        if (t < lo) t = lo - t > SLEW_MAX_GAP ? last : lo;
        else if (t > hi && t - hi <= SLEW_MAX_GAP) t = hi;
      }
    }
    this._lastOut = t; this._lastOutP = now;
    return t;
  }

  /**
   * songTime as a function of a context time (for tests / tools): the song position that is heard when the HEARD
   * context clock reads `heardCtxTime` (no smoothing, no guard). Not meaningful while stopped or paused.
   */
  songTimeAtHeardContextTime(heardCtxTime) {
    return this._from + (heardCtxTime - this._startCtx) - this._graphDelay - this._offset;
  }

  /** Internal: start the source so that raw position `raw` plays at context time `at`. */
  _schedule(raw, at) {
    this._from = raw; this._startCtx = at;
    this._lastOut = -Infinity;
    this._tick(true);
    const buf = this._buffer;
    if (!buf) return;
    if (raw >= buf.duration) { this._markEnded(null); return; }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.musicBus);
    src.onended = () => this._markEnded(src);
    if (raw >= 0) src.start(at, raw); else src.start(at - raw, 0);
    this._src = src;
  }

  _markEnded(src) {
    if (src && src !== this._src) return;
    this._src = null;
    if (this._mode !== 'playing' || this._finished) return;
    this._finished = true;
    if (src) this.emit('ended', {}); else queueMicrotask(() => this.emit('ended', {}));
  }

  _killSource() {
    const s = this._src;
    this._src = null;
    if (!s) return;
    s.onended = null;
    try { s.stop(); } catch { /* not started */ }
    try { s.disconnect(); } catch { /* ignore */ }
  }

  /** Advance the heard-clock estimate Ĥ (once per performance.now() value). Returns Ĥ(now). */
  _tick(force = false) {
    const now = performance.now();
    if (!force && now === this._estP) return this._est;
    const dt = this._estP < 0 ? 0 : (now - this._estP) / 1000;
    this._estP = now;
    const ctx = this.ctx, ct = ctx.currentTime, running = ctx.state === 'running';
    let obs = NaN;
    if (running && ctx.getOutputTimestamp) {
      const ts = ctx.getOutputTimestamp();
      const age = now - ts.performanceTime;
      if (ts.contextTime > 0 && ts.performanceTime > 0 && age > -5 && age < 100) {
        const h = ts.contextTime + age / 1000;
        const l = ct - h;
        if (l > -0.005 && l < 0.6) {
          obs = h;
          // L follows the mean of (staircase − heard clock); first sample sets it
          // (a plain mean over the first samples, then an exponential mean with τ = 3 s)
          const k = this._tsSeen ? Math.max(1 / ++this._latN, 1 - Math.exp(-dt / 3.0)) : 1;
          if (!this._tsSeen) this._latN = 1;
          this._outLat += (l - this._outLat) * k;
          this._tsSeen = true;
        }
      }
    }
    let source = 'timestamp';
    if (obs !== obs) {
      if (!this._tsSeen && now - this._latReadAt > LATENCY_REREAD_MS) { this._latReadAt = now; this._outLat = this._readOutputLatency(); }
      obs = ct - this._outLat;
      source = 'currentTime';
    }
    if (source !== this.clockSource && running) { this.clockSource = source; this._clock.reset(); }   // re-anchor; the output guard slews the step
    this._est = this._clock.update(obs, now, running);
    return this._est;
  }

  /** Smoothed estimate of ctx.currentTime now (Ĥ + L) — for tests / debug. */
  get contextTimeEstimate() { return this._tick() + this._outLat; }

  /**
   * Seconds from starting a sound now until the game believes it is heard: latency + settings.audioOffsetMs
   * (the offset is the device delay the browser does not report). Never negative.
   */
  get soundDelay() { return Math.max(0, this.latency + this._offset); }

  /**
   * The `delay` to pass to sfx() NOW so that the effect is heard together with song position `t` (exact on the
   * audio clock: an effect started at context time T is heard with the song sample that enters the graph at T).
   * Negative when that moment can no longer be reached. Only meaningful while the song is playing.
   */
  delayFor(t) { return this._startCtx + (t - this._from) - this.ctx.currentTime; }

  /**
   * performance.now() (ms) at which the game believes a sound started at context time `ctxTime` is heard
   * (ctxTime + latency + offset on the smoothed context clock). Used by the calibration.
   */
  heardPerfTime(ctxTime) {
    const now = performance.now();
    return now + (ctxTime + this.latency + this._offset - this.contextTimeEstimate) * 1000;
  }

  _readOutputLatency() {
    const c = this.ctx;
    if (isPos(c.outputLatency)) return c.outputLatency;
    if (isPos(c.baseLatency)) return c.baseLatency;
    return 0;
  }

  async _measureGraphDelay() {
    try {
      const sr = this.ctx.sampleRate, n = 2048, at = 256;
      const oc = new OfflineAudioContext(1, n, sr);
      const b = oc.createBuffer(1, n, sr); b.getChannelData(0)[at] = 0.25;
      const s = oc.createBufferSource(); s.buffer = b;
      const c = oc.createDynamicsCompressor();
      for (const k of Object.keys(LIMITER)) c[k].value = LIMITER[k];
      s.connect(c); c.connect(oc.destination); s.start();
      const out = (await oc.startRendering()).getChannelData(0);
      let mi = 0;
      for (let i = 1; i < n; i++) if (Math.abs(out[i]) > Math.abs(out[mi])) mi = i;
      const d = (mi - at) / sr;
      if (out[mi] !== 0 && d >= 0 && d < 0.05) this._setGraphDelay(d);
    } catch { /* keep the default */ }
  }

  _setGraphDelay(d) {
    this._graphDelay = d;
    this._lastOut = -Infinity;
  }

  _applySettings() {
    const s = this.settings;
    const mv = s ? clamp(Number(s.get('musicVolume')) || 0, 0, 1) : 0.8;
    const sv = s ? clamp(Number(s.get('sfxVolume')) || 0, 0, 1) : 0.9;
    const off = s ? (Number(s.get('audioOffsetMs')) || 0) / 1000 : 0;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(mv * mv, now, 0.015);
    this.sfxGain.gain.setTargetAtTime(sv * sv, now, 0.015);
    if (now === 0) { this.musicGain.gain.value = mv * mv; this.sfxGain.gain.value = sv * sv; }
    if (off !== this._offset) { this._offset = off; this._lastOut = -Infinity; }
  }

  // ---------------------------------------------------------------------------------------------------------
  // Miss muffle

  /**
   * Muffle the music for a moment (a miss): low-pass down to < 1 kHz and back in ≈ 0.5 s with a small level dip.
   * Misses in a run hold it down and it recovers once (js/audio/muffle.js). No effect while not running.
   */
  muffle() {
    if (this.ctx.state !== 'running' || this._disposed) return;
    const env = this._muffle, now = this.ctx.currentTime;
    env.trigger(now);
    const f = this.muffleFilter.frequency, g = this.muffleGain.gain;
    const d = env.depthAt(now), nyq = this.ctx.sampleRate / 2;
    for (const prm of [f, g]) {
      if (prm.cancelAndHoldAtTime) prm.cancelAndHoldAtTime(now); else prm.cancelScheduledValues(now);
    }
    const open = env.p.openHz;
    f.setValueAtTime(Math.min(nyq, env.cutoff(d)), now);
    g.setValueAtTime(env.level(d), now);
    if (env.downEnd > now) {
      f.exponentialRampToValueAtTime(env.cutoff(1), env.downEnd);
      g.linearRampToValueAtTime(env.level(1), env.downEnd);
    }
    f.setValueAtTime(env.cutoff(1), env.holdEnd);
    g.setValueAtTime(env.level(1), env.holdEnd);
    f.exponentialRampToValueAtTime(Math.min(nyq, open), env.endTime);
    g.linearRampToValueAtTime(1, env.endTime);
    f.setValueAtTime(nyq, env.endTime + 0.002);   // back to the exact pass-through
  }

  /** Open the music at once (play / stop / setting turned off). */
  resetMuffle() {
    if (!this._muffle) return;
    this._muffle.reset();
    const now = this.ctx.currentTime;
    const f = this.muffleFilter.frequency, g = this.muffleGain.gain;
    f.cancelScheduledValues(0); g.cancelScheduledValues(0);
    f.setValueAtTime(this.ctx.sampleRate / 2, now); g.setValueAtTime(1, now);
    if (now === 0) { f.value = this.ctx.sampleRate / 2; g.value = 1; }
  }

  /** The muffle depth 0..1 the engine has scheduled for now (tests / debug). */
  get muffleDepth() { return this._muffle.depthAt(this.ctx.currentTime); }

  // ---------------------------------------------------------------------------------------------------------
  // Sound effects

  async _loadSfx() {
    try {
      const mod = await import(new URL(this._sfxModule, import.meta.url).href);
      await new Promise((r) => (globalThis.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 300 }) : setTimeout(r, 0)));
      if (this._disposed) return;
      this.setSfxBank(mod.renderSfx(this.ctx.sampleRate));
    } catch (e) {
      console.warn('[audio] sound effects unavailable:', e && e.message);
    }
  }

  /**
   * Install a bank of effects ({ name: Float32Array } mono at ctx.sampleRate). Normally done by unlock() from
   * js/audio/sfx.js; tests use it for a fake bank.
   */
  setSfxBank(bank) {
    const m = new Map();
    for (const [name, data] of Object.entries(bank || {})) {
      if (!(data instanceof Float32Array) || data.length === 0) continue;
      const b = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
      b.copyToChannel(data, 0);
      m.set(name, b);
    }
    this._sfx = m;
  }

  /** True once effect buffers are ready. */
  get sfxReady() { return !!(this._sfx && this._sfx.size); }

  /**
   * Play an effect now (+ delay), fire and forget. Unknown names, a missing bank or a suspended context: nothing.
   * @param {string} name @param {{ gain?: number, pan?: number, rate?: number, delay?: number }} [opts]
   */
  sfx(name, { gain = 1, pan = 0, rate = 1, delay = 0 } = {}) {
    const buf = this._sfx && this._sfx.get(name);
    if (!buf || this.ctx.state !== 'running' || !(gain > 0)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + Math.max(0, delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = clamp(rate || 1, 0.25, 4);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    let last = g, pn = null;
    if (pan && ctx.createStereoPanner) { pn = ctx.createStereoPanner(); pn.pan.value = clamp(pan, -1, 1); g.connect(pn); last = pn; }
    last.connect(this.sfxGain);
    const v = { src, g, pn, gain, t0: t, len: buf.duration / src.playbackRate.value };
    src.onended = () => {
      const i = this._voices.indexOf(v);
      if (i >= 0) this._voices.splice(i, 1);
      try { src.disconnect(); g.disconnect(); if (pn) pn.disconnect(); } catch { /* ignore */ }
    };
    src.start(t);
    this._voices.push(v);
    if (this._voices.length > MAX_VOICES) this._evictVoice();
  }

  /** Drop the voice that matters least: quiet and far through its sound (older wins ties). */
  _evictVoice() {
    const now = this.ctx.currentTime;
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < this._voices.length - 1; i++) {     // never the voice just started
      const v = this._voices[i];
      const left = clamp(1 - (now - v.t0) / v.len, 0, 1);
      const score = v.gain * left + i * 1e-6;
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best < 0) return;
    const v = this._voices.splice(best, 1)[0];
    try { v.g.gain.setTargetAtTime(0, now, 0.004); v.src.stop(now + 0.025); } catch { /* ignore */ }
  }

  /** Number of effect voices alive (for tests / debug). */
  get voices() { return this._voices.length; }

  // ---------------------------------------------------------------------------------------------------------
  // Menu preview (one reused <audio> element through previewGain)

  _previewEl() {
    if (!this._el) {
      const el = new Audio();
      el.preload = 'auto';
      this._el = el;
      this._elSrc = this.ctx.createMediaElementSource(el);
      this._elSrc.connect(this.previewGain);
    }
    return this._el;
  }

  _fadePreview(to, seconds) {
    const g = this.previewGain.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(to, now + seconds);
  }

  /**
   * Play a looping excerpt of a song for the menus: from at × duration, `seconds` long, fading in 400 ms; a new call
   * dips out of the current song (150 ms) and fades into the new one. Stops on play().
   * @param {string} url @param {{ at?: number, seconds?: number }} [opts]
   */
  startPreview(url, { at = 0.3, seconds = 14 } = {}) {
    if (this._disposed || !url) return;
    const el = this._previewEl();
    const token = ++this._pvToken;
    clearTimeout(this._pvSwitchTimer); clearTimeout(this._pvStopTimer); clearInterval(this._pvTimer);
    const wasActive = !!this._pv && !el.paused;
    this._pv = { url, at: clamp(at, 0, 1), seconds: Math.max(2, seconds), start: 0, end: Infinity, token, looping: false };
    if (wasActive) {
      this._fadePreview(0, PREVIEW_SWITCH);
      this._pvSwitchTimer = setTimeout(() => { if (token === this._pvToken) this._loadPreview(); }, PREVIEW_SWITCH * 1000 + 10);
    } else {
      this._fadePreview(0, 0.005);
      this._loadPreview();
    }
  }

  _loadPreview() {
    const el = this._el, pv = this._pv, token = pv.token;
    const begin = () => {
      if (token !== this._pvToken) return;
      const d = el.duration;
      if (Number.isFinite(d) && d > 0) {
        pv.start = clamp(pv.at * d, 0, Math.max(0, d - Math.min(pv.seconds, d)));
        pv.end = Math.min(d, pv.start + pv.seconds);
      } else { pv.start = 0; pv.end = pv.seconds; }
      try { el.currentTime = pv.start; } catch { /* not seekable yet */ }
      const p = el.play();
      if (p && p.catch) p.catch(() => { /* AbortError when interrupted, NotAllowedError before a gesture */ });
      this._fadePreview(1, PREVIEW_FADE_IN);
      clearInterval(this._pvTimer);
      this._pvTimer = setInterval(() => this._loopPreview(token), 50);
    };
    el.onloadedmetadata = null;
    el.onended = () => { if (token === this._pvToken) this._restartExcerpt(token); };
    if (el.getAttribute('data-url') === pv.url && el.readyState >= 1) { begin(); return; }
    el.onloadedmetadata = () => { el.onloadedmetadata = null; begin(); };
    el.setAttribute('data-url', pv.url);
    el.src = pv.url;
    try { el.load(); } catch { /* ignore */ }
  }

  _loopPreview(token) {
    const el = this._el, pv = this._pv;
    if (token !== this._pvToken || !pv || pv.looping) return;
    if (el.currentTime >= pv.end - PREVIEW_LOOP_FADE) {
      pv.looping = true;
      this._fadePreview(0, PREVIEW_LOOP_FADE);
      this._pvSwitchTimer = setTimeout(() => this._restartExcerpt(token), PREVIEW_LOOP_FADE * 1000);
    }
  }

  _restartExcerpt(token) {
    const el = this._el, pv = this._pv;
    if (token !== this._pvToken || !pv) return;
    try { el.currentTime = pv.start; } catch { /* ignore */ }
    if (el.paused) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
    this._fadePreview(1, PREVIEW_LOOP_FADE);
    pv.looping = false;
  }

  /** Fade the preview out (250 ms) and pause it. */
  stopPreview() {
    if (!this._pv) return;
    const token = ++this._pvToken;
    this._pv = null;
    clearTimeout(this._pvSwitchTimer); clearInterval(this._pvTimer); clearTimeout(this._pvStopTimer);
    if (!this._el) return;
    this._fadePreview(0, PREVIEW_FADE_OUT);
    this._pvStopTimer = setTimeout(() => { if (token === this._pvToken && this._el) this._el.pause(); }, PREVIEW_FADE_OUT * 1000 + 20);
  }

  /** True while a preview is playing or fading. */
  get previewing() { return !!this._pv; }

  // ---------------------------------------------------------------------------------------------------------
  // Analyser

  /**
   * Band levels 0..1 of the music bus (song or preview, before the music volume): bass 30–150 Hz, mid 150 Hz–2 kHz,
   * treble 2–12 kHz, level (RMS). dB mapped over a 42 dB window whose top follows a slow peak tracker (mild
   * auto-gain); attack 30 ms, release 200 ms. Returns the same object every call. All zeros when nothing plays.
   */
  bands() {
    const out = this._bands;
    const now = performance.now();
    const dt = this._bandsP ? clamp((now - this._bandsP) / 1000, 0, 2) : 0.016;   // a long gap fully releases
    this._bandsP = now;
    const sounding = this.ctx.state === 'running' && ((this._mode === 'playing' && this._src) || (this._pv && this._el && !this._el.paused));
    let tb = 0, tm = 0, tt = 0, tl = 0;
    if (sounding) {
      const f = this._fft;
      this.analyser.getFloatFrequencyData(f);
      tb = this._map('bass', this._bandDb(f, this._bandBins.bass), -12, dt);
      tm = this._map('mid', this._bandDb(f, this._bandBins.mid), -18, dt);
      tt = this._map('treble', this._bandDb(f, this._bandBins.treble), -26, dt);
      const w = this._wave;
      this.analyser.getFloatTimeDomainData(w);
      let s = 0;
      for (let i = 0; i < w.length; i++) s += w[i] * w[i];
      tl = this._map('level', 10 * Math.log10(s / w.length + 1e-12), -12, dt);
    }
    out.bass = this._smooth(out.bass, tb, dt);
    out.mid = this._smooth(out.mid, tm, dt);
    out.treble = this._smooth(out.treble, tt, dt);
    out.level = this._smooth(out.level, tl, dt);
    return out;
  }

  _bandDb(f, [a, b]) {
    let p = 0;
    for (let i = a; i <= b; i++) { const d = f[i]; if (d > -200) p += Math.pow(10, d / 10); }
    // sum of bin powers: a broadband band is louder than one bin, like the ear's loudness
    return 10 * Math.log10(p + 1e-20);
  }

  /** dB → 0..1 over a 42 dB window. Top = mix of a fixed reference and a slow peak tracker (auto-gain). */
  _map(key, db, ref, dt) {
    let pk = this._peak[key];
    pk = db > pk ? pk + (db - pk) * (1 - Math.exp(-dt / 0.5)) : pk - 1.5 * dt;
    pk = clamp(pk, ref - 24, ref + 6);
    this._peak[key] = pk;
    const top = 0.5 * ref + 0.5 * pk;
    return clamp((db - (top - 42)) / 42, 0, 1);
  }

  _smooth(v, target, dt) {
    const tau = target > v ? 0.03 : 0.2;
    v += (target - v) * (1 - Math.exp(-dt / tau));
    return v < 2e-3 && target === 0 ? 0 : v;
  }

  // ---------------------------------------------------------------------------------------------------------

  /** Stop everything and close the context. The engine is unusable afterwards. */
  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.stop();
    ++this._pvToken; this._pv = null;
    clearTimeout(this._pvSwitchTimer); clearInterval(this._pvTimer); clearTimeout(this._pvStopTimer);
    if (this._el) { try { this._el.pause(); this._el.removeAttribute('src'); this._el.load(); } catch { /* ignore */ } }
    for (const v of this._voices) { try { v.src.onended = null; v.src.stop(); } catch { /* ignore */ } }
    this._voices.length = 0;
    if (this._offSettings) this._offSettings();
    this.removeAllListeners();
    try { this.ctx.close(); } catch { /* ignore */ }
  }
}
