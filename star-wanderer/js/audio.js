// js/audio.js — every sound is made here with Web Audio (no files). Each planet has its own instrument and
// scale so you can tell where you are with your eyes closed; collecting and fitting sounds always come from
// the scale of the place, so they never clash.
//   ふたば星: music box · 宇宙: harp (one more voice for every light you carry) · ユラ: silence → wind and bells
//   みずかがみ: glass bells and water · とけい坂: a waltz that stops halfway → plays through · えんとつ: muffled → open
const PENTA = [0, 2, 4, 7, 9];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// ふたば星: C  G/B  Am  F | C/E  F  Dm7  G | F  F/A  Dm  C/G | Am  F  G  C
const HOME_TUNE = [
  76, 0, 0, 79, 0, 81, 79, 0, 0, 0, 74, 0, 76, 0, 0, 72, 0, 74, 69, 0, 0, 0, 0, 0,
  72, 0, 0, 76, 0, 79, 77, 0, 0, 76, 0, 72, 74, 0, 0, 0, 67, 0, 71, 0, 74, 0, 0, 0,
  81, 0, 0, 79, 0, 76, 77, 0, 0, 0, 72, 0, 74, 0, 76, 77, 0, 81, 79, 0, 0, 0, 0, 0,
  84, 0, 0, 83, 0, 79, 81, 0, 0, 77, 0, 74, 71, 0, 0, 74, 0, 76, 72, 0, 0, 0, 0, 0,
];
const HOME_CHORDS = [[48, 64, 67], [47, 62, 67], [45, 60, 64], [41, 60, 65], [52, 60, 67], [41, 60, 65], [50, 60, 65], [43, 59, 65], [41, 60, 65], [45, 60, 65], [50, 57, 65], [43, 60, 64], [45, 60, 64], [41, 57, 65], [43, 59, 65], [48, 64, 67]];
// between the stars: G  D/F#  Em  C | G/B  C  Am  D | Em  Bm  C  G/B | Am  C  D  G   (bass, then the chord)
const SKY_CHORDS = [[43, 55, 59, 62], [42, 54, 57, 62], [40, 52, 55, 59], [36, 52, 55, 60], [47, 55, 59, 62], [36, 52, 55, 60], [45, 52, 57, 60], [38, 54, 57, 62], [40, 55, 59, 64], [47, 54, 59, 62], [36, 55, 60, 64], [47, 55, 59, 62], [45, 57, 60, 64], [36, 55, 60, 64], [38, 54, 57, 62], [43, 55, 59, 62]];
const SKY_TUNE = [
  74, 0, 0, 0, 0, 0, 71, 0, 69, 0, 0, 0, 0, 0, 0, 0, 71, 0, 0, 0, 74, 0, 79, 0, 76, 0, 0, 0, 0, 0, 0, 0,
  74, 0, 0, 0, 71, 0, 74, 0, 76, 0, 0, 0, 79, 0, 0, 0, 81, 0, 0, 0, 0, 0, 79, 0, 78, 0, 0, 0, 0, 0, 0, 0,
  79, 0, 0, 0, 0, 0, 83, 0, 81, 0, 0, 0, 78, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0,
  72, 0, 0, 0, 76, 0, 81, 0, 79, 0, 0, 0, 76, 0, 72, 0, 74, 0, 0, 0, 0, 0, 69, 0, 71, 0, 0, 0, 0, 0, 0, 0,
];
// a third below, inside G major
const thirdBelow = (m) => { for (let k = 0; k < 2;) { m--; if ([0, 2, 4, 6, 7, 9, 11].includes(m % 12)) k++; } return m; };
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
    this.air = this.noiseBed(1500, 0.9);     // the thin whistle past your ears: moves to the side you slide to
    this.stream = this.noiseBed(4200, 2.2);  // the river of stars: a bright, trickling hiss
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
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(f).connect(g);
    if (p) g.connect(p).connect(this.master); else g.connect(this.master);
    src.start(0, Math.random());
    return { f, g, pan: p?.pan };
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
  noise(dur, { t = this.t, freq = 1200, q = 1, vol = 0.2, type = 'bandpass', pan = 0, sweep = 1 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (sweep !== 1) { f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur); }
    s.connect(f).connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(this.master); } else g.connect(this.master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---------- sounds the game asks for ----------
  pou() { this.partials(880, [[1, 1], [1.5, 0.4, 0.5]], { dec: 0.18, vol: 0.12, verb: 0.2 }); }
  pop() { this.partials(520, [[1, 1], [2, 0.3]], { dec: 0.25, vol: 0.2, verb: 0.2 }); this.noise(0.15, { freq: 900, vol: 0.12 }); }
  tick() { this.partials(2400, [[1, 1]], { dec: 0.05, vol: 0.07, verb: 0 }); }
  click() { this.partials(1500, [[1, 1], [2.3, 0.4]], { dec: 0.08, vol: 0.12, verb: 0.1 }); }
  wrong() { this.partials(196, [[1, 1], [1.5, 0.3]], { dec: 0.4, vol: 0.14, type: 'triangle' }); }
  whoosh(v = 0.25) { this.noise(0.6, { freq: 900, q: 0.6, vol: v }); }
  // something close goes by (x: -1 left … 1 right)
  pass(x = 0, vol = 0.1) { this.noise(0.55, { freq: 620, q: 0.8, vol, pan: x, sweep: 0.45 }); }
  // one beat of the wings: a soft low push of air, then feathers
  wingbeat(k = 0.7) { this.noise(0.5, { freq: 420, q: 0.5, vol: 0.34 * k, sweep: 0.5 }); this.noise(0.35, { t: this.t + 0.05, freq: 2600, q: 0.7, vol: 0.05 * k, sweep: 0.6 }); this.partials(70, [[1, 1]], { dec: 0.25, vol: 0.2 * k, verb: 0.1 }); }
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
  // per frame: p = { air (flight: speed, bank, river, ride, gust), wing (0..1), lights (count), clear (bool), muffled (0..1) }
  update(dt, p = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime, m = this.mode;
    const set = (param, v, tc = 0.6) => param.setTargetAtTime(v, now, tc);
    // beds
    // in flight the wind answers you: it rises with speed, opens with your wings, whistles on the side you slide to
    const a = m === 'space' ? p.air : null, v = a ? Math.min(1.3, a.speed / 22) : 0, wing = p.wing || 0;
    set(this.air.g.gain, a ? v * v * (0.02 + 0.05 * Math.abs(a.bank) + 0.05 * a.ride + 0.05 * a.gust) : 0, 0.25);
    set(this.air.f.frequency, a ? 900 + v * 1100 + 500 * Math.abs(a.bank) + 700 * a.ride : 1500, 0.25);
    if (this.air.pan) set(this.air.pan, a ? a.bank * 0.75 : 0, 0.15);
    set(this.stream.g.gain, a ? a.river * (0.012 + 0.014 * v) * (0.7 + 0.3 * Math.sin(now * 9) * Math.sin(now * 3.7)) : 0, 0.2);
    const windV = m === 'space' ? 0.03 + v * (0.1 + 0.07 * wing) + (a ? a.gust * 0.05 : 0) : m === 'wind' ? (p.clear ? 0.14 + 0.05 * Math.sin(now * 0.4) : 0.0) : m === 'home' ? 0.015 : 0;
    set(this.wind.g.gain, windV, 1);
    set(this.wind.f.frequency, m === 'space' ? 260 + v * 640 + (a ? a.ride * 260 : 0) : 500 + Math.sin(now * 0.3) * 150, 0.5);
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
      // the lullaby of ふたば星 (written for this game): 16 bars of three, eighth notes; 0 = the note rings on
      const n = HOME_TUNE[s % HOME_TUNE.length], bar = Math.floor(s / 6) % 16, b = s % 6;
      if (n) this.musicBox(mtof(n), { t, vol: 0.095 });
      const c = HOME_CHORDS[bar];
      if (b === 0) this.musicBox(mtof(c[0]), { t, vol: 0.075, dec: 2.2 });
      else if (b === 2 || b === 4) this.musicBox(mtof(c[b / 2]), { t, vol: 0.038, dec: 1.6 });
      if (m === 'home' && rnd() < 0.08) this.partials(140 + rnd() * 40, [[1, 1]], { t, dec: 0.12, vol: 0.06, verb: 0.1 }); // volcano ぽこ
      dt = 0.34;
    } else if (m === 'space') {
      // the song of the river: 16 bars, about as long as a flight. Harp and a soft bed at first; the tune comes in
      // with the third bar. Every light you carry adds a voice (bass, high bells, a second harp, a harmony).
      const L = p.lights || 0, bar = Math.floor(s / 8) % 16, b = s % 8, c = SKY_CHORDS[bar];
      const arp = [0, 1, 2, 3, 4, 3, 2, 1][b], up = c[1 + (arp % 3)] + 12 * Math.floor(arp / 3);
      this.harp(mtof(up), { t, vol: b === 0 ? 0.062 : 0.045 });
      if (b === 0) this.pad([mtof(c[1]), mtof(c[2]), mtof(c[3])], { t, dur: 3.1, vol: 0.02, cutoff: 700 + 500 * Math.min(1, (p.air?.speed || 0) / 22) });
      const mel = SKY_TUNE[bar * 8 + b];
      if (mel && s >= 16) {
        let len = 1; while (len < 8 && !SKY_TUNE[(bar * 8 + b + len) % 128]) len++;
        this.flute(mtof(mel), { t, dur: Math.max(0.5, len * 0.33), vol: 0.062, verb: 0.8 });
        if (L >= 4) this.flute(mtof(thirdBelow(mel) - 12), { t, dur: len * 0.33, vol: 0.02, verb: 0.8 });
      }
      if (L >= 1 && (b === 0 || b === 5)) this.pluck(mtof(c[0]), { t, vol: 0.09, dec: 1.4 });
      if (L >= 2 && (b === 2 || b === 6)) this.celesta(mtof(c[1 + (s % 3)] + 24), { t, vol: 0.035, pan: b === 2 ? -0.5 : 0.5 });
      if (L >= 3 && b % 2 === 1) this.harp(mtof(c[1 + ((s + 1) % 3)] + 12), { t, vol: 0.028, pan: 0.4 });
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
