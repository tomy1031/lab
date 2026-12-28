// audio.js — the band: a small synthesiser that plays score.js, plus the game's sound effects.
// The music follows the Timeline's tempo map; the arrangement thickens as the player's combo grows.
import { midiHz, clamp } from './util.js';
import { SCORES, barAt, chord } from './score.js';

const VOLUMES = { low: 0.42, mid: 0.72, high: 1.0 };
const OPEN = 16000;
const VEL = { X: 1, x: 0.62, o: 0.34 };
// low-pass on everything but drums and tune, from → to over the section
const TONE = { calm: [9000, 9000], I: [3500, 9000], V: [9000, 9000], B: [2600, OPEN], C: [OPEN, OPEN], K: [1900, 4200], O: [9000, 3200] };
const PAD = { warm: 0.03, lake: 0.04, river: 0.07, meteor: 0.05, aurora: 0.05, cool: 0.06, menu: 0.06 };
// [start Hz, end Hz, sweep s, decay s, how far it ducks the rest]
const KICK = { dusty: [118, 50, 0.07, 0.2, 0.8], disco: [160, 48, 0.1, 0.3, 0.55], space: [140, 40, 0.16, 0.62, 0.5], drive: [170, 48, 0.09, 0.28, 0.5], anthem: [165, 46, 0.11, 0.34, 0.4] };
// [wave, wave level, sine level, cutoff, level, attack]
const BASS = { round: ['triangle', 0.9, 0.45, 800, 0.15, 0.012], disco: ['sawtooth', 0.7, 0.45, 1900, 0.21, 0.004], sub: ['sawtooth', 0.5, 0.6, 480, 0.19, 0.03], drive: ['sawtooth', 0.7, 0.4, 1600, 0.23, 0.004], full: ['sawtooth', 0.7, 0.45, 1800, 0.23, 0.005] };
// how loud each part of the song is: the chorus has to feel like stepping outside
const LOUD = { I: 0.5, V: 0.52, B: 0.56, C: 0.66, K: 0.42, O: 0.54, calm: 0.5 };
// [[wave, × pitch, detune, level]…, cutoff, resonance, level, attack, release, echo]
const LEAD = {
  flute: [[['sine', 1, 0, 1], ['triangle', 1, 4, 0.4]], 2600, 0.5, 0.17, 0.035, 0.16, 0.5],
  synth: [[['square', 1, 0, 0.55], ['sawtooth', 1, 8, 1]], 3400, 2, 0.12, 0.008, 0.1, 0.4],
  glide: [[['triangle', 1, 0, 1], ['sawtooth', 1, 6, 0.3], ['sine', 2, 0, 0.18]], 2900, 1, 0.16, 0.03, 0.3, 0.7],
  edge: [[['sawtooth', 1, -5, 1], ['square', 1, 6, 0.5]], 3600, 3, 0.125, 0.005, 0.09, 0.4],
  super: [[['sawtooth', 1, -14, 1], ['sawtooth', 1, 0, 1], ['sawtooth', 1, 14, 1]], 5000, 1, 0.095, 0.006, 0.14, 0.45],
};
// the nearest chord note at least a third under m: the tune's second voice
function below(pcs, m) { let n = m - 3; while (!pcs.includes(n % 12)) n--; return n; }

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.level = 0;
    this.tl = null;
    this.ptr = null;
    this.harmony = null;   // the chord that is sounding
    this.ticking = 0;
    this.offset = 0;       // extra delay of the player's headphones (s), from the settings
    this._off = undefined;
  }

  get ok() { return !!this.ctx && this.ctx.state !== 'closed'; }

  init(volume = 'mid') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) {
      try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { this.ctx = null; return false; }
      this._build();
    }
    this.setVolume(volume);
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  _build() {
    const c = this.ctx;
    this.master = c.createGain();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    // a soft ceiling after the compressor, so drum hits on top of a full chorus round off instead of cracking
    const trim = c.createGain(); trim.gain.value = 0.5;
    const roof = c.createWaveShaper(), curve = new Float32Array(1025);
    for (let i = 0; i <= 1024; i++) { const x = (i / 512 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.24 * Math.tanh((a - 0.75) / 0.24)); }
    roof.curve = curve;
    this.master.connect(comp).connect(trim).connect(roof).connect(c.destination);

    this.music = c.createGain(); this.music.gain.value = 0.62; this.music.connect(this.master);
    this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = OPEN; this.tone.Q.value = 0.5; this.tone.connect(this.music);
    this.pump = c.createGain(); this.pump.connect(this.tone);
    [this.left, this.right] = [-0.55, 0.55].map((x) => { const p = c.createStereoPanner(); p.pan.value = x; p.connect(this.pump); return p; });
    this.tune = c.createGain(); this.tune.connect(this.music);
    this.drums = c.createGain(); this.drums.gain.value = 0.9; this.drums.connect(this.music);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.85; this.sfx.connect(this.master);

    this.reverb = c.createConvolver();
    this.reverb.buffer = this._impulse(2.6);
    const rg = c.createGain(); rg.gain.value = 0.42;
    this.reverb.connect(rg).connect(this.master);

    this.delay = c.createDelay(1.5); this.delay.delayTime.value = 0.33;
    const fb = c.createGain(); fb.gain.value = 0.32;
    const dOut = c.createGain(); dOut.gain.value = 0.32;
    this.delay.connect(fb).connect(this.delay);
    this.delay.connect(dOut); dOut.connect(this.pump); dOut.connect(this.reverb);

    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // continuous "weaving" tone, faded in while a hand rides a comet
    this.weaveGain = c.createGain(); this.weaveGain.gain.value = 0;
    const wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 1800;
    this.weaveOsc = c.createOscillator(); this.weaveOsc.type = 'triangle'; this.weaveOsc.frequency.value = 440;
    this.weaveOsc2 = c.createOscillator(); this.weaveOsc2.type = 'sine'; this.weaveOsc2.frequency.value = 660;
    const lfo = c.createOscillator(); lfo.frequency.value = 5.5;
    const lfoG = c.createGain(); lfoG.gain.value = 6;
    lfo.connect(lfoG); lfoG.connect(this.weaveOsc.frequency); lfoG.connect(this.weaveOsc2.frequency);
    this.weaveOsc.connect(wf); this.weaveOsc2.connect(wf); wf.connect(this.weaveGain);
    this.weaveGain.connect(this.sfx);
    const ws = c.createGain(); ws.gain.value = 0.5; this.weaveGain.connect(ws).connect(this.reverb);
    this.weaveOsc.start(); this.weaveOsc2.start(); lfo.start();
  }

  _impulse(sec) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec);
    const b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
    }
    return b;
  }

  setVolume(v) {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(VOLUMES[v] ?? 0.72, this.ctx.currentTime, 0.05);
  }
  suspend() { if (this.ok && this.ctx.state === 'running') return this.ctx.suspend().catch(() => {}); return Promise.resolve(); }
  resume() { if (this.ok && this.ctx.state === 'suspended') return this.ctx.resume().catch(() => {}); return Promise.resolve(); }

  // context time of the sample that is reaching the ears right now, smoothed onto the performance clock
  // (Bluetooth headphones add a delay the browser does not know about: this.offset, set by the player)
  heardTime() {
    const c = this.ctx;
    let t;
    if (c.getOutputTimestamp) {
      const ts = c.getOutputTimestamp();
      if (ts && ts.contextTime > 0 && ts.performanceTime > 0) {
        t = ts.contextTime + (c.state === 'running' ? (performance.now() - ts.performanceTime) / 1000 : 0);
      }
    }
    if (t === undefined) t = c.currentTime - (c.outputLatency || c.baseLatency || 0);
    const p = performance.now() / 1000, off = t - p;
    if (this._off === undefined || c.state !== 'running' || Math.abs(off - this._off) > 0.06) this._off = off;
    else this._off += (off - this._off) * 0.04;
    return (c.state === 'running' ? p + this._off : t) - this.offset;
  }

  // song time that is reaching the ears now (the menu's lights follow it)
  heardSong() { return this.ok && this.tl ? this.heardTime() - this.songStart : null; }

  // ---------------- music ----------------
  startMusic(timeline, songStartCtx) {
    this.tl = timeline;
    this.songStart = songStartCtx;
    this.ptr = null; this.bar = null; this.glideFrom = 0;
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.tone.frequency.cancelScheduledValues(t); this.tone.frequency.setValueAtTime(OPEN, t);
    this.pump.gain.cancelScheduledValues(t); this.pump.gain.setValueAtTime(1, t);
    this.music.gain.cancelScheduledValues(t); this.music.gain.setValueAtTime(LOUD.V, t);
    this.toneNow = OPEN; this.loudNow = LOUD.V; this.rampEnd = 0;
  }
  stopMusic() { this.tl = null; this.ptr = null; this.bar = null; this.weave(false); }

  update() {
    if (!this.ok || !this.tl || this.ctx.state !== 'running') return;
    const c = this.ctx, horizon = c.currentTime + 0.16;
    if (!this.ptr) {
      const st = Math.max(0, c.currentTime - this.songStart + 0.02);
      const seg = this.tl.at(st);
      const step = Math.max(0, Math.ceil((st - seg.t0) / (seg.beatSec / 4)));
      this.ptr = { seg: seg.index, step };
    }
    for (let guard = 0; guard < 64; guard++) {
      const seg = this.tl.segs[this.ptr.seg];
      if (!seg) return;
      if (this.ptr.step >= seg.bars * 16) {
        if (!this.tl.segs[this.ptr.seg + 1]) return; // wait for the game to append (endless) or stop
        this.ptr = { seg: this.ptr.seg + 1, step: 0 };
        continue;
      }
      const when = this.songStart + seg.t0 + this.ptr.step * seg.beatSec / 4;
      if (when > horizon) return;
      if (when > c.currentTime - 0.02) this._step(seg, this.ptr.step, when);
      this.ptr.step++;
    }
  }

  // one sixteenth of the score (score.js); this.level (1–4, the player's combo) thickens the arrangement
  _step(seg, step, when) {
    const S = SCORES[seg.key], s = step % 16, n = Math.floor(step / 16), six = seg.beatSec / 4;
    if (!this.bar || this.bar.seg !== seg || this.bar.n0 !== n || s === 0) {
      const next = this.tl.segs[seg.index + 1];
      this.bar = Object.assign(barAt(seg, n, next && next.key, !next), { seg, n0: n });
      this.harmony = this.bar.chord;
    }
    if (this.ticking > when && s % 4 === 0) this.tick(when, s === 0);
    const b = this.bar, p = b.part, c = b.chord, calm = S.calm, L = calm ? 1 : clamp(this.level, 1, 4);
    const chorus = b.type === 'C', build = b.type === 'B', pass = Math.floor(b.i / 8);
    const breath = build && b.i === b.n - 1 && s >= 8;          // half a bar of nothing before the chorus
    const leading = b.last && !calm, at = when + (s % 2 ? S.swing * six : 0);
    if (s === 0) this._barStart(b, S, seg, when, L);
    if (breath) return;

    // ---- drums
    if (leading) {
      if (s === 0) this.kick(when, 0.9, S.kit);
      if (s >= 8 && (s % 2 === 0 || s >= 12)) this.snare(when, 0.1 + (s - 8) * 0.03, 'tight');
    } else if (p.drums) {
      for (const k in p.drums) {
        const v = VEL[p.drums[k][s]];
        if (v) this._drum(k, at, v, S.kit);
      }
      if (L >= 3 && !p.soft && !p.drums.z && s % 2 === 1) this.shaker(at, 0.25);
      const end = b.i === b.n - 1;
      if (build) { const every = [8, 4, 2, 1][Math.min(3, Math.floor((b.i / b.n) * 4))]; if (s % every === 0) this.snare(when, 0.07 + 0.2 * ((b.i + s / 16) / b.n), 'tight'); }
      else if (end && b.next && !p.soft && s >= 12) this._fill(S.kit, s - 12, when);
    }
    // ---- bass
    if (p.bass && !(leading && s)) {
      const ch = leading ? '0' : p.bass[s];
      if (ch === '0' || ch === '5' || ch === '8') {
        let len = 1;
        while (p.bass[s + len] === '-') len++;
        if (leading) len = 14; else if (p.bass[s + len] === '.') len += 0.6;
        this.bass(at, ch === '0' ? c.bass : ch === '8' ? c.bass + 12 : c.fifth, len * six, S.bassKind, L >= 4 || chorus);
      }
    }
    // ---- chords in rhythm
    if (p.comp && !leading && p.comp[s] === 'x') {
      let len = 1;
      while (p.comp[s + len] === '-') len++;
      if (S.compKind === 'keys') this.keys(at, c.tones, len * six, s ? 0.085 : 0.1);
      else if (p.soft) this.keys(at, c.tones, len * six, 0.075);
      else this.stab(at, c.tones, Math.max(len, 1.3) * six, S.compKind === 'super' ? 0.05 : chorus ? 0.05 : 0.036, S.compKind === 'super' && chorus);
    }
    // ---- arpeggio: always in the chorus and the quiet parts, elsewhere it comes in with the combo
    if (p.arp && !leading && p.arp[s] !== '.' && (chorus || calm || p.soft || b.type === 'I' || b.type === 'O' || L >= 2)) {
      const i = Number(p.arp[s]), k = c.tones.length;
      this.pluck(at, c.tones[i % k] + 12 + (i >= k ? 12 : 0), (s % 4 === 0 ? 0.062 : 0.044) * (chorus && L < 2 ? 0.7 : 1), L >= 3 && !p.soft && !calm ? 'square' : 'triangle', s % 4 < 2 ? this.left : this.right);
    }
    // ---- the tune
    for (const x of b.notes) {
      if (x.step !== s) continue;
      const dur = x.len * six, v = (chorus ? 1 : p.soft ? 0.8 : build ? 0.7 : 0.85);
      if (S.lead === 'bell') { this.bell(at, x.midi, 0.1, this.music); this.lead(at, x.midi, dur, 0.5, 'flute'); continue; }
      const kind = p.soft ? 'flute' : S.lead;
      this.lead(at, x.midi, dur, v, kind);
      if (chorus && (L >= 3 || pass || kind === 'super')) this.lead(at, x.midi + 12, dur, L >= 4 ? 0.5 : 0.34, kind === 'glide' ? 'glide' : 'edge');
      if (chorus && x.len >= 4 && (L >= 2 || pass)) this.lead(at, below(c.pcs, x.midi), dur, 0.42, kind === 'super' ? 'edge' : kind);
      if (L >= 4 || p.soft) this.bell(at, x.midi + 12, p.soft ? 0.05 : 0.07, this.music);
    }
  }

  // pads, colour of the whole mix, crashes and risers: once a bar
  _barStart(b, S, seg, when, L) {
    const p = b.part, c = b.chord, bar = seg.barSec, calm = S.calm;
    this.delay.delayTime.setValueAtTime(seg.beatSec * 0.75, when);
    if (b.i === 0) {
      const as = calm ? 'calm' : b.type, [f0, f1] = TONE[as], f = this.tone.frequency, g = this.music.gain;
      if (this.rampEnd > when + 0.05) { f.cancelScheduledValues(when); g.cancelScheduledValues(when); } // the song was cut short (COOL DOWN)
      this.rampEnd = when + b.n * bar;
      // both glide over a few hundredths of a second, so held chords do not click
      f.setValueAtTime(this.toneNow, when); f.exponentialRampToValueAtTime(f0, when + 0.04);
      if (f1 !== f0) f.exponentialRampToValueAtTime(f1, when + b.n * bar);
      g.setValueAtTime(this.loudNow, when); g.linearRampToValueAtTime(LOUD[as], when + 0.03);
      if (b.type === 'B') g.linearRampToValueAtTime(0.64, when + b.n * bar);
      this.toneNow = f1; this.loudNow = b.type === 'B' ? 0.64 : LOUD[as];
      if (b.type === 'C') { this.crash(when, 0.36); if (S.kit !== 'disco') this.boom(when, 0.5); }
      else if (seg.index > 0 || b.sectionIndex > 0) this.crash(when, p.soft || calm ? 0.1 : 0.2);
    }
    const half = b.type === 'B' && b.i === b.n - 1;
    this.pad(when, c.tones, bar * (half ? 0.45 : 0.98), PAD[seg.key] * (p.soft ? 1.35 : 1) * (b.type === 'C' ? 0.85 : 1), b.type === 'C' || L >= 3);
    if (p.strings && !b.last) {
      const v = b.type === 'B' ? 0.012 + 0.022 * (b.i / b.n) : 0.034;
      this.strings(when, [c.tones[c.tones.length - 1] + 12, c.tones[0] + 12], bar * (half ? 0.45 : 0.98), v);
    }
    if (!calm && (b.last || (b.type === 'B' && b.i === b.n - 2 && b.next))) this.riser(when, bar * (b.last ? 1 : 2), b.last ? 0.12 : 0.17);
    if (b.last && calm) c.tones.forEach((n, i) => this.bell(when + i * 0.16, n + 24, 0.07, this.music));
    if (this.weaving) this._weaveTo(when);
  }
  _drum(k, when, v, kit) {
    if (k === 'k') this.kick(when, 0.95 * v, kit);
    else if (k === 'c') this.clap(when, 0.55 * v);
    else if (k === 's') this.snare(when, 0.55 * v, kit === 'space' ? 'wide' : 'tight');
    else if (k === 'r') this.rim(when, 0.34 * v);
    else if (k === 'h') this.hat(when, (kit === 'dusty' ? 0.3 : 0.5) * v, false);
    else if (k === 'H') this.hat(when, 0.5 * v, true);
    else if (k === 'z') this.shaker(when, 0.42 * v);
    else if (k === 't') this.tom(when, 110, 0.4 * v);
  }
  // the last beat of a section
  _fill(kit, i, when) {
    if (kit === 'dusty') { if (i > 1) this.rim(when, 0.12 + i * 0.03); }
    else if (kit === 'space') this.tom(when, [150, 125, 100, 80][i], 0.32);
    else if (kit === 'drive') this.tom(when, [190, 150, 120, 95][i], 0.42);
    else this.snare(when, 0.16 + i * 0.07, 'tight');
  }

  // ---------------- instruments ----------------
  _env(g, when, vel, a, d) {
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vel, when + a);
    g.gain.exponentialRampToValueAtTime(0.0001, when + a + d);
  }
  _noise(when, dur) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.start(when, Math.random() * 0.3, Math.min(1.69, dur + 0.05));
    return s;
  }
  _osc(type, hz, when, end, det = 0) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = hz; if (det) o.detune.value = det;
    o.start(when); o.stop(end);
    return o;
  }
  _gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  _filter(type, hz, q = 0.7) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; }
  // hold at vel, then let go: the shape of every sustained voice
  _hold(g, when, vel, a, dur, rel) {
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vel, when + a);
    g.gain.setValueAtTime(vel, when + Math.max(a, dur));
    g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(a, dur) + rel);
  }

  kick(when, vel = 0.9, kit = 'disco') {
    const [hi, lo, sweep, dec, duck] = KICK[kit] || KICK.disco;
    const o = this._osc('sine', hi, when, when + dec + 0.1), g = this.ctx.createGain();
    o.frequency.setValueAtTime(hi, when);
    o.frequency.exponentialRampToValueAtTime(lo, when + sweep);
    this._env(g, when, vel, 0.002, dec);
    o.connect(g).connect(this.drums);
    if (kit !== 'dusty') { const n = this._noise(when, 0.02), f = this._filter('bandpass', 3200, 0.8), k = this.ctx.createGain(); this._env(k, when, vel * 0.16, 0.001, 0.02); n.connect(f).connect(k).connect(this.drums); }
    if (vel < 0.4) return;
    this.pump.gain.setValueAtTime(duck, when);
    this.pump.gain.linearRampToValueAtTime(1, when + 0.24);
  }
  snare(when, vel = 0.3, kind = 'tight') {
    const wide = kind === 'wide', d = wide ? 0.34 : 0.15;
    const s = this._noise(when, d), f = this._filter('bandpass', wide ? 1500 : 1900, 0.6), g = this.ctx.createGain();
    this._env(g, when, vel, 0.001, d);
    s.connect(f).connect(g).connect(this.drums);
    const o = this._osc('triangle', 215, when, when + 0.16), b = this.ctx.createGain();
    o.frequency.setValueAtTime(215, when); o.frequency.exponentialRampToValueAtTime(165, when + 0.09);
    this._env(b, when, vel * 0.7, 0.001, 0.11);
    o.connect(b).connect(this.drums);
    if (wide) { const send = this._gain(0.8); g.connect(send).connect(this.reverb); }
  }
  rim(when, vel = 0.3) {
    const o = this._osc('triangle', 1650, when, when + 0.06), g = this.ctx.createGain();
    this._env(g, when, vel, 0.001, 0.035);
    o.connect(g).connect(this.drums);
    const n = this._noise(when, 0.04), f = this._filter('bandpass', 2600, 1.2), k = this.ctx.createGain();
    this._env(k, when, vel, 0.001, 0.045);
    n.connect(f).connect(k).connect(this.drums);
    const send = this._gain(0.25); k.connect(send).connect(this.reverb);
  }
  tom(when, hz, vel = 0.4) {
    const o = this._osc('sine', hz * 1.6, when, when + 0.36), g = this.ctx.createGain();
    o.frequency.setValueAtTime(hz * 1.6, when); o.frequency.exponentialRampToValueAtTime(hz, when + 0.09);
    this._env(g, when, vel, 0.002, 0.28);
    o.connect(g).connect(this.drums);
    const send = this._gain(0.2); g.connect(send).connect(this.reverb);
  }
  clap(when, vel = 0.4) {
    const c = this.ctx, f = this._filter('bandpass', 1300, 1.1), g = c.createGain();
    g.gain.setValueAtTime(0.0001, when);
    for (let i = 0; i < 3; i++) {
      g.gain.linearRampToValueAtTime(vel, when + i * 0.011 + 0.001);
      g.gain.exponentialRampToValueAtTime(vel * 0.3, when + i * 0.011 + 0.009);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.26);
    const s = this._noise(when, 0.3);
    s.connect(f).connect(g); g.connect(this.drums);
    const send = this._gain(0.3); g.connect(send).connect(this.reverb);
  }
  hat(when, vel = 0.12, open = false) {
    const s = this._noise(when, open ? 0.3 : 0.06), f = this._filter('highpass', open ? 6400 : 7200, 1), g = this.ctx.createGain();
    this._env(g, when, vel, 0.001, open ? 0.2 : 0.04);
    s.connect(f).connect(g).connect(this.drums);
  }
  shaker(when, vel = 0.06) {
    const s = this._noise(when, 0.1), f = this._filter('bandpass', 6200, 0.9), g = this.ctx.createGain();
    this._env(g, when, vel, 0.018, 0.05);
    s.connect(f).connect(g).connect(this.right);
  }
  // a low swell under the first beat of a chorus
  boom(when, vel = 0.5) {
    const o = this._osc('sine', 90, when, when + 1.3), g = this.ctx.createGain();
    o.frequency.setValueAtTime(90, when); o.frequency.exponentialRampToValueAtTime(34, when + 0.8);
    this._env(g, when, vel, 0.01, 1.1);
    o.connect(g).connect(this.drums);
  }
  bass(when, midi, dur, kind = 'disco', open = false) {
    const [wave, saw, sub, cut, vel, a] = BASS[kind], c = this.ctx, hz = midiHz(midi), end = when + dur + 0.12;
    const f = this._filter('lowpass', cut, 3), g = c.createGain(), top = cut * (open ? 1.35 : 1);
    f.frequency.setValueAtTime(top * 0.4, when);
    f.frequency.exponentialRampToValueAtTime(top, when + a + 0.015);
    f.frequency.exponentialRampToValueAtTime(top * 0.35, when + Math.max(0.09, dur));
    this._hold(g, when, vel, a, dur * 0.8, 0.07);
    const w = this._gain(saw), u = this._gain(sub);
    this._osc(wave, hz, when, end).connect(w).connect(f);
    this._osc('sine', hz, when, end).connect(u).connect(g);
    if (kind === 'sub' || kind === 'drive') this._osc('sawtooth', hz * 2, when, end, 6).connect(this._gain(saw * 0.4)).connect(f);
    f.connect(g).connect(this.pump);
  }
  // electric piano: one sine bending another, softer as it rings
  keys(when, notes, dur, vel = 0.06) {
    const c = this.ctx, out = c.createGain(), end = when + dur + 0.5;
    this._env(out, when, 1, 0.004, dur + 0.45);
    out.connect(this.pump);
    const send = this._gain(0.4); out.connect(send).connect(this.reverb);
    notes.forEach((n, i) => {
      const hz = midiHz(n), o = this._osc('sine', hz, when + i * 0.006, end), m = this._osc('sine', hz, when, end), idx = c.createGain(), g = this._gain(vel);
      idx.gain.setValueAtTime(hz * 1.7, when); idx.gain.exponentialRampToValueAtTime(hz * 0.25, when + 0.5);
      m.connect(idx).connect(o.frequency);
      o.connect(g).connect(out);
    });
  }
  // short chord: a plucked guitar chop, or (wide) a stack of saws for the anthem
  stab(when, notes, dur, vel = 0.04, wide = false) {
    const c = this.ctx, end = when + dur + 0.1, f = this._filter('lowpass', 2000, 1.5), g = c.createGain();
    f.frequency.setValueAtTime(wide ? 5200 : 3400, when); f.frequency.exponentialRampToValueAtTime(wide ? 1600 : 700, when + dur + 0.05);
    this._hold(g, when, vel, 0.004, dur * 0.6, 0.09);
    f.connect(g).connect(this.pump);
    const send = this._gain(0.35); g.connect(send).connect(this.reverb);
    for (const n of notes) for (const d of wide ? [-13, 12] : [5]) this._osc('sawtooth', midiHz(n + 12), when, end, d).connect(f);
  }
  strings(when, notes, dur, vel = 0.03) {
    const f = this._filter('lowpass', 3400, 0.5), g = this.ctx.createGain(), end = when + dur + 0.5;
    this._hold(g, when, vel, Math.min(0.3, dur * 0.3), dur, 0.4);
    f.connect(g).connect(this.pump);
    const send = this._gain(0.8); g.connect(send).connect(this.reverb);
    for (const n of notes) for (const d of [-9, 9]) this._osc('sawtooth', midiHz(n), when, end, d).connect(f);
  }
  pad(when, notes, dur, vel = 0.08, bright = false) {
    const c = this.ctx, a = Math.min(0.5, dur * 0.3), end = when + dur + 0.6;
    const send = this._gain(0.7); send.connect(this.reverb);
    for (const [det, side] of [[-7, this.left], [7, this.right]]) {
      const f = this._filter('lowpass', bright ? 2400 : 1300, 0.4), g = c.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(vel, when + a);
      g.gain.setValueAtTime(vel, when + Math.max(a, dur - 0.05));
      g.gain.linearRampToValueAtTime(0.0001, when + dur + 0.5);
      for (const n of notes) this._osc('sawtooth', midiHz(n), when, end, det).connect(f);
      f.connect(g).connect(side); g.connect(send);
    }
  }
  pluck(when, midi, vel = 0.06, type = 'triangle', out = this.pump) {
    const o = this._osc(type, midiHz(midi), when, when + 0.32), f = this._filter('lowpass', type === 'square' ? 2400 : 3600, 1), g = this.ctx.createGain();
    this._env(g, when, type === 'square' ? vel * 0.55 : vel, 0.003, 0.24);
    o.connect(f).connect(g).connect(out);
    const send = this._gain(0.5); g.connect(send).connect(this.delay);
  }
  // the tune's voice, one per stage; vel is relative to the voice's own level
  lead(when, midi, dur, vel = 1, kind = 'synth') {
    const [waves, cut, q, level, a, rel, wet] = LEAD[kind], c = this.ctx, hz = midiHz(midi), end = when + dur + rel + 0.05;
    const f = this._filter('lowpass', cut, q), g = c.createGain(), v = vel * level;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(v, when + a);
    g.gain.exponentialRampToValueAtTime(v * 0.6, when + Math.max(a + 0.01, dur * 0.92));
    g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(a + 0.02, dur * 0.92) + rel);
    let vib = null;
    if (dur > 0.4) { // long notes start straight, then sing
      vib = c.createGain();
      vib.gain.setValueAtTime(0, when); vib.gain.setValueAtTime(0, when + 0.22); vib.gain.linearRampToValueAtTime(9, when + 0.55);
      this._osc('sine', 5.3, when, end).connect(vib);
    }
    for (const [type, mul, det, lv] of waves) {
      const o = this._osc(type, hz * mul, when, end, det);
      if (kind === 'glide' && this.glideFrom && Math.abs(this.glideFrom - midi) < 13) { o.frequency.setValueAtTime(midiHz(this.glideFrom) * mul, when); o.frequency.exponentialRampToValueAtTime(hz * mul, when + 0.07); }
      if (vib) vib.connect(o.detune);
      if (lv === 1) o.connect(f); else o.connect(this._gain(lv)).connect(f);
    }
    if (kind === 'glide') this.glideFrom = midi;
    f.connect(g).connect(this.tune);
    const send = this._gain(wet);
    g.connect(send); send.connect(this.delay); send.connect(this.reverb);
  }
  bell(when, midi, vel = 0.3, out = this.sfx) {
    const c = this.ctx, g = c.createGain();
    this._env(g, when, vel, 0.002, 1.1);
    g.connect(out);
    const send = c.createGain(); send.gain.value = 0.45; g.connect(send).connect(this.reverb);
    [[1, 1], [2, 0.32], [3.01, 0.14], [4.2, 0.06]].forEach(([m, v]) => {
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.value = midiHz(midi) * m; og.gain.value = v;
      o.connect(og).connect(g); o.start(when); o.stop(when + 1.2);
    });
  }
  // wind rising into the next part (the noise loops, so it can be longer than the buffer)
  riser(when, dur, vel = 0.16) {
    const c = this.ctx, s = c.createBufferSource(), f = this._filter('bandpass', 300, 3), g = c.createGain();
    s.buffer = this.noise; s.loop = true;
    f.frequency.setValueAtTime(300, when); f.frequency.exponentialRampToValueAtTime(7000, when + dur);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vel, when + dur * 0.95);
    g.gain.linearRampToValueAtTime(0.0001, when + dur + 0.02);
    s.connect(f).connect(g).connect(this.music);
    s.start(when); s.stop(when + dur + 0.05);
  }
  crash(when, vel = 0.2) {
    const s = this._noise(when, 1.6), f = this._filter('highpass', 3500, 1), g = this.ctx.createGain();
    this._env(g, when, vel, 0.002, 1.5);
    s.connect(f).connect(g); g.connect(this.music);
    const send = this._gain(0.6); g.connect(send).connect(this.reverb);
  }

  // four soft sticks before the downbeat
  countIn(songStart, beatSec, n = 4) {
    if (!this.ok) return;
    for (let i = n; i >= 1; i--) {
      const when = songStart - i * beatSec;
      if (when < this.ctx.currentTime) continue;
      this.hat(when, i === n ? 0.22 : 0.14, false);
      this.pluck(when, i === 1 ? 84 : 79, 0.05, 'sine');
    }
  }
  // a clear tick on every beat for a while: for setting the sound timing in the menu
  tickFor(sec) { if (this.ok) this.ticking = this.now + sec; }
  tick(when, first = false) { this.rim(when, 0.5); this.pluck(when, first ? 91 : 84, 0.08, 'sine', this.sfx); }

  // ---------------- sound effects ----------------
  get now() { return this.ctx.currentTime; }
  // a touched star rings the note of the tune it was sitting on (note, at = its song time);
  // a hand that is a hair early waits for the beat, so good timing sounds like playing along
  hit(judge, combo, note = 0, at = null) {
    if (!this.ok) return;
    let t = this.now, n = note || 72 + this.harmonyPcs()[combo % 3];
    while (n < 77) n += 12;
    if (at !== null && this.tl) { const w = this.songStart + at; if (w > t && w - t < 0.07) t = w; }
    this.bell(t, n, judge === 'perfect' ? 0.32 : 0.24);
    if (judge === 'perfect') this.bell(t + 0.035, n + 12, 0.08);
  }
  harmonyPcs() { return (this.harmony || (this.harmony = chord('C'))).pcs; }
  chord(notesUp = 3, vel = 0.22) {
    if (!this.ok) return;
    const pcs = this.harmonyPcs(), t = this.now;
    let n = 71;
    for (let i = 0; i < notesUp; i++) { do n++; while (!pcs.includes(n % 12)); this.bell(t + i * 0.07, n, vel); }
  }
  miss() {
    if (!this.ok) return;
    const c = this.ctx, t = this.now, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.18);
    this._env(g, t, 0.16, 0.004, 0.22);
    o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.3);
  }
  whoosh(vel = 0.22) {
    if (!this.ok) return;
    const c = this.ctx, t = this.now, s = this._noise(t, 0.5), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(350, t + 0.45);
    this._env(g, t, vel, 0.04, 0.42);
    s.connect(f).connect(g).connect(this.sfx);
  }
  click() {
    if (!this.ok) return;
    const c = this.ctx, t = this.now, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.05);
    this._env(g, t, 0.18, 0.002, 0.07);
    o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.1);
  }
  // the humming of a comet under the hand: two notes of the chord, moving on with the music
  weave(on) {
    if (!this.ok) return;
    const t = this.now;
    this.weaving = on;
    this.weaveGain.gain.setTargetAtTime(on ? 0.075 : 0, t, on ? 0.04 : 0.12);
    if (on) this._weaveTo(t);
  }
  _weaveTo(t) {
    this.harmonyPcs();
    const c = this.harmony, a = c.tones[0] + 12;
    this.weaveOsc.frequency.setTargetAtTime(midiHz(a), t, 0.06);
    this.weaveOsc2.frequency.setTargetAtTime(midiHz(c.tones[Math.min(2, c.tones.length - 1)] + 12), t, 0.06);
  }
  fanfare() {
    if (!this.ok) return;
    this.chord(6, 0.26);
    this.pad(this.now + 0.05, this.harmony.tones, 3, 0.07, true);
  }
}
