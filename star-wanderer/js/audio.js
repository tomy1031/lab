// js/audio.js — every sound is made here with Web Audio (no files). Each planet has its own instrument and
// scale so you can tell where you are with your eyes closed; collecting and fitting sounds always come from
// the scale of the place, so they never clash.
//   ふたば星: music box · 宇宙: harp (one more voice for every light you carry) · ユラ: silence → wind and bells
//   みずかがみ: glass bells and water · とけい坂: a waltz that stops halfway → plays through · えんとつ: muffled → open
const PENTA = [0, 2, 4, 7, 9];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const scaleNote = (root, i) => mtof(root + PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5));

export class Audio {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
    this.mode = 'title';
    this.state = {};
    this.next = 0;
    this.step = 0;
  }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.muffle.Q.value = 0.4;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(this.muffle).connect(comp).connect(ctx.destination);
    // reverb send
    this.verb = ctx.createConvolver();
    this.verb.buffer = this.impulse(3.2);
    this.verbIn = ctx.createGain();
    this.verbIn.gain.value = 0.5;
    this.verbIn.connect(this.verb).connect(this.master);
    // shared noise
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    // the wind bed (used in space and on ユラ)
    this.wind = this.noiseBed(600, 0.7);
    this.water = this.noiseBed(380, 1.2);
    this.hum = ctx.createOscillator();
    this.hum.type = 'sawtooth';
    this.hum.frequency.value = 55;
    const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 160;
    this.humGain = ctx.createGain(); this.humGain.gain.value = 0;
    this.hum.connect(hf).connect(this.humGain).connect(this.master);
    this.hum.start();
    this.next = ctx.currentTime + 0.2;
  }
  impulse(sec) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    return b;
  }
  noiseBed(freq, q) {
    const ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(this.master);
    src.start();
    return { f, g };
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  // ---------- voices ----------
  env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  partials(freq, list, { t = this.t, vol = 0.2, dec = 1.5, type = 'sine', verb = 0.4, attack = 0.004, pan = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, out = ctx.createGain();
    out.gain.value = 1;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan; out.connect(p); p.connect(this.master); } else out.connect(this.master);
    if (verb) { const s = ctx.createGain(); s.gain.value = verb; out.connect(s).connect(this.verbIn); }
    for (const [mul, amp, dmul = 1] of list) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq * mul;
      this.env(g, t, attack, vol * amp, dec * dmul);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + attack + dec * dmul + 0.1);
    }
  }
  musicBox(f, o = {}) { this.partials(f, [[1, 1], [4, 0.25, 0.3], [3, 0.12, 0.5]], { dec: 1.6, vol: 0.16, ...o }); }
  bell(f, o = {}) { this.partials(f, [[1, 1], [2.01, 0.5, 0.7], [2.76, 0.35, 0.5], [5.4, 0.2, 0.3], [0.5, 0.3, 1.2]], { dec: 4.5, vol: 0.22, verb: 0.6, ...o }); }
  glass(f, o = {}) { this.partials(f, [[1, 1], [3.01, 0.3, 0.4], [5.98, 0.1, 0.25]], { dec: 3, vol: 0.14, verb: 0.9, ...o }); }
  harp(f, o = {}) { this.partials(f, [[1, 1], [2, 0.3, 0.6], [3, 0.12, 0.4]], { dec: 2.2, vol: 0.11, type: 'triangle', verb: 0.6, ...o }); }
  pluck(f, o = {}) { this.partials(f, [[1, 1], [2, 0.4, 0.4], [3, 0.2, 0.3]], { dec: 0.7, vol: 0.13, type: 'triangle', verb: 0.25, ...o }); }
  celesta(f, o = {}) { this.partials(f, [[1, 1], [4, 0.3, 0.25]], { dec: 1.2, vol: 0.15, verb: 0.5, ...o }); }
  clank(f, o = {}) { this.partials(f, [[1, 1], [2.63, 0.6, 0.5], [4.1, 0.4, 0.3]], { dec: 0.5, vol: 0.12, type: 'square', verb: 0.3, ...o }); }
  flute(f, { t = this.t, dur = 0.8, vol = 0.09, verb = 0.5 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    lfo.frequency.value = 5; lg.gain.value = f * 0.008;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.12);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    const s = ctx.createGain(); s.gain.value = verb; g.connect(s).connect(this.verbIn);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }
  pad(freqs, { t = this.t, dur = 2, vol = 0.05, cutoff = 1400 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(this.master);
    for (const fr of freqs) for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  noise(dur, { t = this.t, freq = 1200, q = 1, vol = 0.2, type = 'bandpass' } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---------- sounds the game asks for ----------
  pou() { this.partials(880, [[1, 1], [1.5, 0.4, 0.5]], { dec: 0.18, vol: 0.12, verb: 0.2 }); }
  pop() { this.partials(520, [[1, 1], [2, 0.3]], { dec: 0.25, vol: 0.2, verb: 0.2 }); this.noise(0.15, { freq: 900, vol: 0.12 }); }
  tick() { this.partials(2400, [[1, 1]], { dec: 0.05, vol: 0.07, verb: 0 }); }
  click() { this.partials(1500, [[1, 1], [2.3, 0.4]], { dec: 0.08, vol: 0.12, verb: 0.1 }); }
  wrong() { this.partials(196, [[1, 1], [1.5, 0.3]], { dec: 0.4, vol: 0.14, type: 'triangle' }); }
  whoosh(v = 0.25) { this.noise(0.6, { freq: 900, q: 0.6, vol: v }); }
  thud() { this.partials(90, [[1, 1], [1.6, 0.3]], { dec: 0.3, vol: 0.25 }); }
  sip() { this.noise(0.5, { freq: 2400, q: 3, vol: 0.06 }); }
  // the scale of the current place
  root() { return { home: 72, space: 67, wind: 69, lake: 74, clock: 65, smoke: 57 }[this.mode] ?? 67; }
  note(i, o = {}) {
    const f = scaleNote(this.root(), i);
    const m = this.mode;
    if (m === 'home') this.musicBox(f, o);
    else if (m === 'wind') this.flute(f, { dur: 0.5, ...o });
    else if (m === 'lake') this.glass(f, o);
    else if (m === 'clock') this.celesta(f, o);
    else if (m === 'smoke') this.clank(f, o);
    else this.harp(f, o);
  }
  // collecting star dust: climbs the pentatonic, the 8th of a run plays a chord
  dust(run, color = 'space') {
    const r = { wind: 69, lake: 74, clock: 65, smoke: 62, home: 72 }[color] ?? 67;
    const i = (run - 1) % 8;
    const f = scaleNote(r, i + 3);
    if (color === 'wind') this.flute(f, { dur: 0.35, vol: 0.07 });
    else if (color === 'lake') this.glass(f, { vol: 0.1, dec: 1.6 });
    else if (color === 'clock') this.celesta(f, { vol: 0.11 });
    else if (color === 'smoke') this.harp(f, { vol: 0.1, dec: 1 });
    else this.musicBox(f, { vol: 0.12 });
    if (i === 7) for (const k of [0, 2, 4, 7]) this.harp(scaleNote(r, k), { t: this.t + 0.05, vol: 0.08, dec: 2.5 });
  }
  chord(root = this.root(), o = {}) { for (const k of [0, 2, 4, 5]) this.note(k, { t: this.t + k * 0.06, ...o }); }
  fanfare() { const r = this.root(); [0, 2, 4, 5, 7, 9].forEach((k, i) => this.bell(scaleNote(r, k), { t: this.t + i * 0.18, vol: 0.12 })); }

  // ---------- the ambient bed of each place ----------
  setMode(mode, state = {}) {
    if (!this.ctx) { this.mode = mode; this.state = state; return; }
    this.mode = mode;
    this.state = state;
    this.step = 0;
    this.next = this.ctx.currentTime + 0.4;
  }
  // per frame: p = { speed (flight), lights (count), clear (bool), muffled (0..1) }
  update(dt, p = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime, m = this.mode;
    const set = (param, v, tc = 0.6) => param.setTargetAtTime(v, now, tc);
    // beds
    const windV = m === 'space' ? 0.05 + Math.min(1, (p.speed || 0) / 22) * 0.16 : m === 'wind' ? (p.clear ? 0.14 + 0.05 * Math.sin(now * 0.4) : 0.0) : m === 'home' ? 0.015 : 0;
    set(this.wind.g.gain, windV, 1);
    set(this.wind.f.frequency, m === 'space' ? 300 + (p.speed || 0) * 45 : 500 + Math.sin(now * 0.3) * 150, 0.8);
    set(this.water.g.gain, m === 'lake' ? 0.05 : 0, 1);
    set(this.humGain.gain, m === 'smoke' ? 0.05 : m === 'wind' && !p.clear ? 0.025 : 0, 1);
    set(this.muffle.frequency, p.muffled ? 20000 * Math.pow(0.02, p.muffled) : 20000, p.muffled ? 0.3 : 1.2);
    // sequencer
    while (this.next < now + 0.25) {
      this.tickMusic(this.next, p);
    }
  }
  tickMusic(t, p) {
    const m = this.mode, s = this.step++;
    const r = this.root();
    const rnd = Math.random;
    let dt = 0.5;
    if (m === 'title' || m === 'home') {
      // a slow music box tune
      const tune = [4, 3, 2, 3, 4, 4, 4, -1, 3, 3, 3, -1, 4, 6, 6, -1, 4, 3, 2, 3, 4, 4, 4, 4, 3, 3, 4, 3, 2, -1, -1, -1];
      const n = tune[s % tune.length];
      if (n >= 0) this.musicBox(scaleNote(r, n + 2), { t, vol: 0.1 });
      if (s % 8 === 0) this.musicBox(scaleNote(r - 12, 0), { t, vol: 0.07 });
      if (m === 'home' && rnd() < 0.08) this.partials(140 + rnd() * 40, [[1, 1]], { t, dec: 0.12, vol: 0.06, verb: 0.1 }); // volcano ぽこ
      dt = 0.55;
    } else if (m === 'space') {
      const voices = 1 + (p.lights || 0);
      const chords = [[0, 2, 4], [3, 5, 7], [1, 3, 5], [2, 4, 6]];
      const ch = chords[Math.floor(s / 8) % chords.length];
      for (let v = 0; v < Math.min(voices, 5); v++) {
        if ((s + v * 3) % (4 + v) === 0) this.harp(scaleNote(r - 12 + v * 5, ch[(s + v) % 3] + v), { t, vol: 0.06 });
      }
      dt = 0.32;
    } else if (m === 'wind') {
      if (p.clear) {
        if (s % 16 === 0) this.bell(scaleNote(r - 12, [0, 2, 4][Math.floor(s / 16) % 3]), { t, vol: 0.06 });
        if (s % 4 === 0 && rnd() < 0.5) this.flute(scaleNote(r, Math.floor(rnd() * 7)), { t, dur: 1.2, vol: 0.05 });
      }
      dt = 0.5;
    } else if (m === 'lake') {
      if (rnd() < (p.clear ? 0.7 : 0.35)) this.glass(scaleNote(r, Math.floor(rnd() * 8)), { t, vol: 0.07, pan: rnd() * 1.4 - 0.7 });
      if (p.clear && s % 6 === 0) this.glass(scaleNote(r - 12, [0, 2, 4][s % 3]), { t, vol: 0.06 });
      dt = 0.6 + rnd() * 0.5;
    } else if (m === 'clock') {
      // a waltz in 3/4. Until the tower clock runs again, it stops after bar 6 and starts over.
      const bars = p.clear ? 16 : 6;
      const beat = s % (bars * 3 + (p.clear ? 0 : 6));
      const bar = Math.floor(beat / 3), b = beat % 3;
      if (bar < bars) {
        const prog = [0, 3, 4, 0, 5, 3, 4, 0, 0, 3, 4, 5, 3, 4, 0, 0];
        const deg = prog[bar % 16];
        if (b === 0) this.pluck(scaleNote(r - 12, deg), { t, vol: 0.12 });
        else this.pluck(scaleNote(r, deg) , { t, vol: 0.05 }), this.pluck(scaleNote(r, deg + 2), { t, vol: 0.04 });
        const mel = [4, 5, 7, 6, 4, 2, 3, 4, 5, 4, 2, 1, 2, 3, 2, 0];
        if (b === 0) this.flute(scaleNote(r + 12, mel[bar % 16]), { t, dur: 0.9, vol: 0.04, verb: 0.3 });
        if (p.clear) this.tick();
      }
      dt = 0.42;
    } else if (m === 'smoke') {
      if (s % 8 === 0) this.pad([mtof(r - 24), mtof(r - 17)], { t, dur: 4.4, vol: 0.05, cutoff: 500 });
      if (rnd() < 0.15) this.clank(scaleNote(r, Math.floor(rnd() * 6)), { t, vol: 0.06, pan: rnd() - 0.5 });
      if (rnd() < 0.03) this.flute(mtof(r - 5), { t, dur: 1.8, vol: 0.05 }); // a far whistle
      if (rnd() < 0.05) this.noise(1.2, { t, freq: 3000, q: 0.5, vol: 0.04 }); // steam
      if (p.clear && rnd() < 0.4) this.glass(scaleNote(r + 12, Math.floor(rnd() * 8)), { t, vol: 0.05 });
      dt = 0.55;
    }
    this.next = t + dt;
  }
}
