// js/audio.js — every sound is made on the spot with Web Audio (no files): wind that rises with speed, the
// hiss of the edge (louder the harder you carve), balloons popping up a scale, landings, the roar of the
// avalanche, and an original driving tune per course (drums, bass, distorted guitar chords, a lead melody).

// The tunes are written as text. One character is a 16th note: 1…7 the scale, a…g the octave above,
// x y z the 5th, 6th and 7th below, '.' hold, '-' rest. `ch` is the chord of each bar (a step of the scale).
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const TUNES = {
  bright: {
    scale: MAJOR, drums: 'rock',
    A: { ch: [0, 4, 5, 3, 0, 4, 3, 4], mel: ['5...3.5.a...7.5.', '6...5.3.2.......', '3...3.5.6...5.3.', '2...3.2.1......-', '5...3.5.a...b.c.', 'b...a.7.5.......', '6...7.a.7...5.3.', '2...2.3.5......-'] },
    B: { ch: [3, 0, 5, 2, 3, 4, 1, 4], mel: ['c.c.b.a.b...a.7.', 'a.......5.......', '6.6.7.a.7...6.5.', '5.......3.......', '6.7.a.b.c...b.a.', 'b...a...7...5...', '6...a...b...7...', 'a......-5.6.7.5.'] },
  },
  cool: {
    scale: MINOR, drums: 'break',
    A: { ch: [0, 5, 2, 4, 0, 5, 2, 4], mel: ['1.3.5...7.5.3...', '6.5.3...1.......', '1.3.5...a.7.5...', '7.......5......-', '1.3.5...7.5.3...', '6.5.3...b.a.7...', '5...6.7.a...7.5.', '5......-y.1.2.3.'] },
    B: { ch: [0, 2, 5, 4, 3, 2, 5, 4], mel: ['a...7.a.c...b.a.', '7...5.7.a.......', 'a...7.a.b...a.7.', '5......-5.6.7...', 'a...b.c.d...c.b.', 'c...b.a.7.......', '6...7.a.7.5.3.2.', '2......-3.5.7.5.'] },
  },
  night: {
    scale: MINOR, drums: 'four',
    A: { ch: [0, 4, 5, 2, 0, 5, 3, 4], mel: ['5..6..5.3.......', '2..3..2.z.......', '1..2..3.5..6..7.', '5......-5.6.7.a.', 'c..b..a.7.......', '6..7..6.5.......', '4..5..6.7..a..7.', '5......-3.2.z.2.'] },
    B: { ch: [0, 6, 5, 4, 0, 6, 3, 4], mel: ['a.a.-.a.7.a.c...', 'b.b.-.a.7.5.....', '6.6.-.6.5.6.a...', '7.......5.6.7...', 'a.a.-.a.7.a.c...', 'd...c.b.a...7...', '6.7.a.c.b...a.7.', '7......-5.3.2.z.'] },
  },
  chase: {
    scale: MINOR, drums: 'gallop',
    A: { ch: [0, 0, 0, 3, 0, 5, 6, 4], mel: ['1.1.-.1.3.2.1.z.', '1.1.-.1.5.3.2...', '1.1.-.1.3.2.1.z.', '6...5...4.3.2.3.', '1.1.-.1.3.5.7.5.', '6.6.-.5.3.2.3...', '6.5.6.7.b.a.7.6.', '7...6...5.......'] },
    B: { ch: [0, 4, 5, 2, 0, 6, 5, 4], mel: ['a...c...b.a.7.a.', 'b...7...5.......', '6...a...7.6.5.6.', '7...5...3.......', 'a...c...d.c.b.a.', 'b...d...c.b.a.7.', '6.7.a.6.7.a.b.c.', 'b.......7.......'] },
  },
};
// k kick, s snare, h hat, o open hat
const DRUMS = {
  rock: ['k..hk.h.s.h.k.h.', 'k.h.k.h.s.h..kh.'], break: ['k.h.h.k.s.hkh.k.', 'k.hkh.h.s.h.k.o.'], four: ['k.o.k.o.s.o.k.o.', 'k.o.k.oks.o.k.oo'], gallop: ['k.kkh.kks.kkh.kk', 'k.kkh.kks.kkh.ks'],
};
const STEPS = '1234567abcdefg', LOW = { x: -3, y: -2, z: -1 };

const LOUD = 0.68, MUSIC = 1.1;

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicOn = true;
    this.combo = 0;
    this.comboT = 0;
    this.heat = 0;
  }

  init(ctx = null) {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC && !ctx) return;
    ctx = this.ctx = ctx || new AC();
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    this.master = gain(this.muted ? 0 : LOUD, ctx.destination);
    comp.connect(this.master);
    // levels measured with everything rendered to a buffer: the tune about −21 dB, wind and edge under it, hits on top
    this.sfx = gain(2.4, comp);
    this.amb = gain(0.5, comp); // wind, edge, boost, avalanche: always there, so never louder than the tune
    this.mus = gain(this.musicOn ? MUSIC : 0, comp);
    // guitar: chords into a clipping curve, then a speaker-like filter
    const shape = ctx.createWaveShaper(), curve = new Float32Array(513);
    for (let i = 0; i < 513; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 5.5) * 0.8; }
    shape.curve = curve; shape.oversample = '2x';
    const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 3400; cab.Q.value = 0.6;
    const thin = ctx.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = 170;
    this.gtr = ctx.createGain(); this.gtr.gain.value = 0.5; this.gtr.connect(shape); shape.connect(cab); cab.connect(thin);
    this.gtrOut = gain(0.2, this.mus); thin.connect(this.gtrOut);
    // lead: through a short echo
    this.lead = gain(1, this.mus);
    const dl = ctx.createDelay(1), fb = ctx.createGain(); dl.delayTime.value = 0.31; fb.gain.value = 0.3;
    this.lead.connect(dl); dl.connect(fb); fb.connect(dl); const wet = gain(0.32, this.mus); dl.connect(wet);
    this.echo = dl;
    // white noise
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, f, q) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
      const g = gain(0, this.amb);
      src.connect(flt); flt.connect(g); src.start();
      return { flt, g };
    };
    this.wind = loop('bandpass', 400, 0.7);
    this.carve = loop('bandpass', 1800, 1.2);
    this.roar = loop('lowpass', 140, 0.9);
    this.jet = loop('bandpass', 900, 0.5);
    this.nextNote = ctx.currentTime + 0.1;
    this.step = 0;
  }

  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : LOUD, this.ctx.currentTime, 0.05); }
  setMusic(on) { this.musicOn = on; if (this.mus) this.mus.gain.setTargetAtTime(on ? MUSIC : 0, this.ctx.currentTime, 0.1); }

  // continuous sounds from the ride
  ride(speed, edge, air, brake, active, { turbo = false, ice = false, gap = 999 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = Math.min(1, speed / 28);
    this.wind.g.gain.setTargetAtTime(active ? 0.03 + k * k * 0.42 : 0.02, t, 0.1);
    this.wind.flt.frequency.setTargetAtTime(250 + k * 1200, t, 0.1);
    const c = active && !air ? Math.min(1, speed / 12) * (0.05 + Math.min(1, Math.abs(edge) * 1.3) * 0.34 + brake * 0.42) : 0;
    this.carve.g.gain.setTargetAtTime(c, t, 0.05);
    this.carve.flt.frequency.setTargetAtTime((ice ? 3600 : 1300) + Math.abs(edge) * 1500 + brake * 900, t, 0.08);
    this.jet.g.gain.setTargetAtTime(active && turbo ? 0.42 : 0, t, turbo ? 0.04 : 0.2);
    this.jet.flt.frequency.setTargetAtTime(turbo ? 1500 : 500, t, 0.25);
    this.roar.g.gain.setTargetAtTime(gap < 120 ? Math.min(3, 26 / Math.max(6, gap)) : 0, t, 0.25);
    this.roar.flt.frequency.setTargetAtTime(90 + 3200 / Math.max(12, gap), t, 0.3);
  }

  tone(f, dur, { type = 'sine', vol = 0.3, at = 0, to = null, bus = null, vib = 0, cut = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (vib && dur > 0.25) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t + 0.14); lg.gain.linearRampToValueAtTime(f * vib, t + 0.35); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    if (dur > 0.2 && bus) g.gain.setTargetAtTime(vol * 0.6, t + 0.02, 0.12);
    if (dur > 0.2 && bus) { g.gain.setValueAtTime(vol * 0.62, t + dur - 0.03); g.gain.linearRampToValueAtTime(0.0001, t + dur); } else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let last = o;
    if (cut) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.3), t + dur); q.Q.value = 3; o.connect(q); last = q; }
    last.connect(g); g.connect(bus || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }
  burst(dur, f, { vol = 0.4, type = 'lowpass', at = 0, bus = null, q = 0.8, to = null } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + at;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(f, t); flt.Q.value = q;
    if (to) flt.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(flt); flt.connect(g); g.connect(bus || this.sfx);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  pop() { this.burst(0.12, 900, { vol: 0.35, type: 'bandpass' }); this.tone(180, 0.12, { to: 90, vol: 0.2 }); }
  land(impact, quality) {
    const v = Math.min(1, 0.35 + impact / 12);
    this.tone(110, 0.22, { to: 40, vol: 0.55 * v });
    this.burst(0.35, 1600, { vol: 0.4 * v });
    if (quality === 'sketchy') this.tone(220, 0.25, { type: 'triangle', to: 160, vol: 0.12, at: 0.05 });
    if (quality === 'perfect') [0, 7, 12].forEach((n, i) => this.tone(880 * 2 ** (n / 12), 0.2, { type: 'triangle', vol: 0.12, at: 0.03 + i * 0.05 }));
  }
  soft() { this.tone(660, 0.12, { type: 'triangle', vol: 0.15 }); this.tone(990, 0.16, { type: 'triangle', vol: 0.12, at: 0.06 }); }
  // a balloon: the snap, then a note that climbs while you keep popping them
  balloon(kind) {
    const now = this.ctx ? this.ctx.currentTime : 0;
    this.combo = now - this.comboT < 1.4 ? Math.min(this.combo + 1, 14) : 0;
    this.comboT = now;
    const f = 440 * 2 ** (([0, 2, 4, 7, 9][this.combo % 5] + 12 * Math.floor(this.combo / 5) + (kind === 'gold' ? 7 : kind === 'blue' ? 4 : 0)) / 12);
    this.burst(0.045, 2600, { vol: 0.5, type: 'bandpass', q: 0.7 });
    this.tone(f, 0.22, { type: 'triangle', vol: 0.2, at: 0.01 });
    this.tone(f * 2, 0.14, { vol: 0.07, at: 0.02 });
    if (kind === 'gold') [4, 7, 12, 16].forEach((n, i) => this.tone(f * 2 ** (n / 12), 0.35, { type: 'triangle', vol: 0.11, at: 0.06 + i * 0.055 }));
  }
  ring() { this.burst(0.5, 800, { vol: 0.3, type: 'bandpass', q: 0.6, to: 3000 }); [0, 4, 7, 12].forEach((n, i) => this.tone(523 * 2 ** (n / 12), 0.35, { type: 'triangle', vol: 0.12, at: i * 0.04 })); }
  trick(pts) { const n = Math.min(5, 1 + Math.floor(pts / 250)); for (let i = 0; i < n; i++) this.tone(587 * 2 ** ([0, 4, 7, 12, 16][i] / 12), 0.22, { type: 'square', vol: 0.06, at: i * 0.07 }); }
  mult(m) { [0, 5, 9, 12].forEach((n, i) => this.tone(659 * 2 ** ((n + m * 2) / 12), 0.16, { type: 'square', vol: 0.06, at: i * 0.045 })); }
  near() { this.burst(0.28, 500, { vol: 0.45, type: 'bandpass', q: 1.4, to: 2400 }); }
  smash() { this.burst(0.32, 1100, { vol: 0.6 }); this.tone(150, 0.16, { to: 60, vol: 0.4 }); [0, 7].forEach((n, i) => this.tone(784 * 2 ** (n / 12), 0.12, { type: 'square', vol: 0.05, at: 0.04 + i * 0.05 })); }
  hare() { [0, 5, 3, 8].forEach((n, i) => this.tone(1175 * 2 ** (n / 12), 0.07, { vol: 0.12, at: i * 0.06 })); }
  charge(level) { this.tone(level > 1 ? 988 : 740, 0.12, { type: 'square', vol: 0.05, to: level > 1 ? 1480 : 990 }); }
  carved(level) { this.burst(0.3, 700, { vol: 0.35 + level * 0.1, type: 'bandpass', q: 0.8, to: 2600 }); this.tone(330, 0.2, { to: 660 * level, vol: 0.12, type: 'triangle' }); }
  turbo() { this.burst(0.7, 400, { vol: 0.6, type: 'bandpass', q: 0.6, to: 3800 }); this.tone(110, 0.5, { to: 440, vol: 0.2, type: 'sawtooth', cut: 1600 }); }
  full() { [0, 7, 12].forEach((n, i) => this.tone(784 * 2 ** (n / 12), 0.14, { type: 'triangle', vol: 0.12, at: i * 0.07 })); }
  lead1(up) { (up ? [0, 4, 7, 12] : [7, 4, 0]).forEach((n, i) => this.tone(440 * 2 ** (n / 12), 0.14, { type: 'square', vol: 0.06, at: i * 0.06 })); }
  alarm() { for (let i = 0; i < 3; i++) this.tone(740, 0.12, { type: 'square', vol: 0.08, at: i * 0.18, to: 620 }); }
  crash() { this.tone(140, 0.5, { to: 35, vol: 0.6 }); this.burst(0.7, 700, { vol: 0.6 }); }
  graze() { this.burst(0.15, 500, { vol: 0.3 }); }
  count(n) { this.tone(n > 0 ? 660 : 1320, n > 0 ? 0.15 : 0.45, { type: 'square', vol: 0.24 }); }
  finish() { [[0, 0], [0, 0.12], [0, 0.24], [4, 0.36], [7, 0.6], [12, 0.84]].forEach(([n, at], i) => { this.tone(523 * 2 ** (n / 12), i > 4 ? 0.9 : 0.2, { type: 'square', vol: 0.09, at }); this.tone(262 * 2 ** (n / 12), i > 4 ? 0.9 : 0.2, { type: 'triangle', vol: 0.16, at }); }); }
  lost() { [7, 5, 3, 0].forEach((n, i) => this.tone(262 * 2 ** (n / 12), 0.4, { type: 'triangle', vol: 0.16, at: 0.3 + i * 0.22 })); }
  star(i = 0) { [0, 4, 7, 12, 19].forEach((n, k) => this.tone(1047 * 2 ** (n / 12), 0.3, { type: 'triangle', vol: 0.1, at: i * 0.35 + k * 0.05 })); }
  click() { this.tone(880, 0.06, { type: 'triangle', vol: 0.1 }); this.tone(1320, 0.07, { type: 'triangle', vol: 0.06, at: 0.04 }); }

  // ---- music ----
  startMusic(spec) {
    this.music = spec || null;
    this.step = 0;
    this.tune = spec && TUNES[spec.mood];
    if (this.ctx) { this.nextNote = this.ctx.currentTime + 0.1; if (spec) this.echo.delayTime.value = (60 / spec.tempo) * 0.75; }
  }
  stopMusic() { this.music = null; }
  // the longer the chain, the hotter the band plays (0…1)
  setHeat(h) { this.heat += (h - this.heat) * 0.05; if (this.ctx) this.gtrOut.gain.setTargetAtTime(0.16 + this.heat * 0.14, this.ctx.currentTime, 0.2); }
  tick() {
    if (!this.ctx || !this.music || !this.tune) return;
    if (this.nextNote < this.ctx.currentTime - 0.3) this.nextNote = this.ctx.currentTime + 0.05; // back from a hidden tab
    while (this.nextNote < this.ctx.currentTime + 0.15) { this.play(this.step, this.nextNote - this.ctx.currentTime); this.nextNote += 60 / this.music.tempo / 4; this.step++; }
  }
  // one 16th of the tune: a four-bar intro, then A A' B B' round and round
  play(step, at) {
    const m = this.music, T = this.tune, sp = 60 / m.tempo / 4, st = step % 16, intro = step < 64;
    const bar = Math.floor(step / 16), n = intro ? bar : (bar - 4) % 32, sec = intro ? T.A : T[n % 32 < 16 ? 'A' : 'B'], b8 = n % 8;
    const deg = (d) => { const o = Math.floor(d / 7); return T.scale[d - o * 7] + 12 * o; };
    const f = (semi) => 440 * 2 ** ((m.root + semi - 69) / 12);
    const mus = this.mus, ch = sec.ch[b8];
    // drums, with a roll into every eighth bar
    const roll = b8 === 7 && st >= 8 && !intro, d = DRUMS[T.drums][bar % 2][st];
    if (d === 'k' || (intro && st % 4 === 0)) { this.tone(150, 0.17, { to: 44, vol: 0.75, at, bus: mus }); this.burst(0.02, 3000, { vol: 0.16, at, bus: mus }); }
    if (d === 's' || (roll && (st % 2 === 0 || st > 12))) { this.burst(0.17, 2400, { vol: roll ? 0.2 + st * 0.015 : 0.42, type: 'bandpass', q: 0.5, at, bus: mus }); this.tone(210, 0.1, { to: 140, vol: 0.25, at, bus: mus }); }
    if (d === 'h' || d === 'o' || st % 2 === 0) this.burst(d === 'o' ? 0.13 : 0.035, 8000, { vol: st % 4 === 2 ? 0.15 : 0.09, type: 'highpass', at, bus: mus });
    if (st === 0 && (b8 === 0 || b8 === 4) && !intro) this.burst(1.2, 5200, { vol: 0.2, type: 'highpass', at, bus: mus });
    // bass: eighths on the root, stepping up at the end of a bar
    const root = deg(ch);
    if (st % 2 === 0) this.tone(f(root - 24 + (st === 14 ? 7 : st === 6 || st === 10 ? 12 : 0)), sp * 1.75, { type: 'sawtooth', vol: 0.3, at, cut: 700, bus: mus });
    // guitar: fifths, chugging
    const chug = T.drums === 'gallop' ? 'x.xxx.xxx.xxx.xx'[st] === 'x' : [0, 3, 6, 8, 11, 14].includes(st);
    if (chug && (!intro || bar > 1)) for (const q of [0, 7, 12]) this.tone(f(root - 12 + q), sp * (st === 0 ? 2.8 : 1.3), { type: 'sawtooth', vol: 0.22, at, bus: this.gtr });
    // a high arpeggio glitters behind
    const tri = [0, 2, 4, 2, 7, 4, 2, 4][st % 8];
    if (st % 2 === 0 || n >= 8) this.tone(f(deg(ch + tri) + 12), sp * 0.9, { type: 'square', vol: 0.022, at, bus: this.lead });
    if (intro) return;
    // the melody; the second time round with a harmony a third above
    const line = sec.mel[b8], c = line[st];
    if (c !== '.' && c !== '-') {
      let l = 1; while (st + l < 16 && line[st + l] === '.') l++;
      const q = c in LOW ? LOW[c] : STEPS.indexOf(c), dur = l * sp * 0.94;
      this.tone(f(deg(q)), dur, { type: 'sawtooth', vol: 0.12, at, vib: 0.008, cut: 5200, bus: this.lead });
      this.tone(f(deg(q)) * 1.005, dur, { type: 'square', vol: 0.06, at, vib: 0.008, bus: this.lead });
      if (n % 16 >= 8) this.tone(f(deg(q + 2)), dur, { type: 'square', vol: 0.045, at, vib: 0.006, bus: this.lead });
    }
  }
}
