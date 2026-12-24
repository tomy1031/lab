// js/audio/sfx.js — DESIGN §6.4: every sound is synthesised. Clay knocks, a dull block, the bright parry,
// cracks and the kintsugi bell, the drum, the finishing chord. Each is placed where it happens.
export class Sfx {
  constructor(engine) { this.e = engine; }
  // no more than a handful of new sounds per audio clock tick
  get ok() {
    const c = this.e.ctx;
    if (!c) return false;
    if (c.currentTime !== this.tick) { this.tick = c.currentTime; this.n = 0; }
    return ++this.n <= 6;
  }

  // clear: past the filter that muffles the world when it stands still (a warning must stay readable)
  out(pos, gainV, clear = false) {
    const e = this.e, ctx = e.ctx, to = clear ? e.dry : e.master;
    const g = ctx.createGain(); g.gain.value = gainV;
    if (pos) { const p = e.panner(); e.place(p, pos); g.connect(p).connect(to); }
    else g.connect(to);
    return g;
  }
  tone(dest, type, f0, f1, t0, dur, vol, detune = true) {
    const ctx = this.e.ctx;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    if (detune) o.detune.value = this.e.detune;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g).connect(dest); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  noise(dest, t0, dur, vol, freq, q = 1, type = 'bandpass') {
    const ctx = this.e.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.e.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    s.connect(f).connect(g).connect(dest); s.start(t0, Math.random()); s.stop(t0 + dur + 0.02);
    return f;
  }

  // s: strength 0..1, loud: +20% when there is no vibration
  hit(kind, pos, s = 1, loud = false) {
    if (!this.ok) return;
    const t = this.e.now(), v = (0.4 + 0.6 * s) * (loud ? 1.2 : 1);
    const o = this.out(pos, v);
    this.e.openUp();
    if (kind === 'palm') { this.tone(o, 'sine', 110, 45, t, 0.16, 0.9); this.noise(o, t, 0.08, 0.4, 300, 0.7, 'lowpass'); }
    else if (kind === 'knife') { this.tone(o, 'triangle', 900, 300, t, 0.05, 0.6); this.noise(o, t, 0.02, 0.5, 5000, 0.8, 'highpass'); }
    else if (kind === 'bokken' || kind === 'kettle') { this.tone(o, 'sine', 140, 50, t, 0.14, 1); this.noise(o, t, 0.05, 0.6, 1500, 1); }
    else { this.tone(o, 'sine', 180, 60, t, 0.09, 0.9); this.noise(o, t, 0.03, 0.5, 2000, 1); }
  }
  crack(pos, octave = 1, n = 5) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.5);
    for (let i = 0; i < n; i++) this.tone(o, 'sine', (2000 + Math.random() * 4000) * octave, (1800 + Math.random() * 3000) * octave, t + Math.random() * 0.04, 0.05, 0.25);
  }
  kintsugi(pos, delay = 0.15) {
    if (!this.ok) return;
    const t = this.e.now() + delay, o = this.out(pos, 0.35);
    this.tone(o, 'sine', 1320, 1320, t, 0.8, 0.5, false); this.tone(o, 'sine', 1980, 1980, t, 0.8, 0.35, false);
  }
  parry(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.7);
    this.e.openUp(0.12);
    const f = this.noise(o, t, 0.14, 0.5, 800, 2.5);
    f.frequency.exponentialRampToValueAtTime(3000, t + 0.12);
    this.tone(o, 'sine', 2640, 2640, t + 0.02, 0.6, 0.35, false);
  }
  block(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.7);
    this.tone(o, 'square', 90, 70, t, 0.06, 0.5); this.noise(o, t, 0.06, 0.4, 500, 0.8);
  }
  clash(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.8);
    this.tone(o, 'triangle', 420, 300, t, 0.08, 0.7); this.noise(o, t, 0.05, 0.5, 2400, 1.5);
  }
  whoosh(pos, v = 2) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.5);
    const f = this.noise(o, t, 0.25, 0.6, 400 + 500 * v, 1.4);
    f.frequency.exponentialRampToValueAtTime(300, t + 0.25);
  }
  graze(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.9);
    this.e.openUp(0.2);
    const f = this.noise(o, t, 0.35, 0.8, 1800, 2);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.35);
  }
  hurt(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.9);
    this.e.openUp(0.15);
    this.tone(o, 'sine', 120, 40, t, 0.3, 1); this.noise(o, t, 0.15, 0.6, 800, 0.6);
    this.crack(pos, 1.5, 4);
  }
  bead(pos) {   // the time grain without vibration: a tiny tick at the wrist
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.08);
    this.tone(o, 'sine', 3200, 2800, t, 0.03, 0.4, false);
  }
  grab(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.3);
    this.tone(o, 'square', 1400, 900, t, 0.02, 0.3);
  }
  catchBell(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.5);
    this.tone(o, 'sine', 2640, 2640, t, 0.5, 0.5, false); this.tone(o, 'sine', 3960, 3960, t, 0.4, 0.25, false);
  }
  shatterCup(pos) { this.crack(pos, 2, 8); }
  thud(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.7);
    this.tone(o, 'sine', 80, 40, t, 0.2, 0.9); this.noise(o, t, 0.1, 0.4, 200, 0.6, 'lowpass');
  }
  collapse(pos) {   // 崩れ: a low drum and a shuffle
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.9);
    this.tone(o, 'sine', 70, 40, t, 0.4, 1); this.noise(o, t + 0.05, 0.3, 0.25, 600, 0.5);
  }
  drum() {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(null, 1);
    this.tone(o, 'sine', 95, 45, t, 0.6, 1, false); this.noise(o, t, 0.08, 0.5, 300, 0.5, 'lowpass');
  }
  finish(pos) {   // とどめ: 0.15 s of silence, then a bell chord
    if (!this.ok) return;
    const e = this.e, t = e.now();
    e.master.gain.setValueAtTime(0, t); e.master.gain.setValueAtTime(e.volume, t + 0.15);
    const o = this.out(pos, 0.5);
    for (const f of [660, 990, 1320]) this.tone(o, 'sine', f, f, t + 0.15, 2, 0.35, false);
  }
  select() {
    if (!this.ok) return;
    const t = this.e.now();
    const g = this.e.ctx.createGain(); g.gain.value = 0.4; g.connect(this.e.dry);
    this.tone(g, 'sine', 660, 660, t, 0.25, 0.5, false); this.tone(g, 'sine', 990, 990, t + 0.03, 0.3, 0.3, false);
  }
  // a small temple bell: inharmonic partials, a long tail (which the world's muffling cuts off when time stops)
  bell(pos, vol = 0.6, len = 3.2, f = 523) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, vol); this.e.openUp(0.25); [[1, 1], [2.02, 0.55], [2.78, 0.4], [4.1, 0.2], [5.43, 0.16]].forEach(([k, v], i) => this.tone(o, 'sine', f * k, f * k * 0.998, t, len / (1 + i * 0.6), v * 0.5)); this.noise(o, t, 0.02, 0.2, 4200, 1); }
  horn(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.5); for (const f of [311, 370, 466]) this.tone(o, 'triangle', f, f * 0.985, t, 0.9, 0.3); }
  joint(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.8); for (const d of [0, 0.11]) { this.tone(o, 'sine', 96, 46, t + d, 0.1, 0.9); this.noise(o, t + d, 0.04, 0.35, 1500, 0.8); } }
  thunder(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.9); this.noise(o, t, 0.25, 0.5, 900, 0.5, 'lowpass'); this.noise(o, t + 0.08, 2.4, 0.9, 130, 0.5, 'lowpass'); this.tone(o, 'sine', 64, 30, t, 1.6, 0.5); }
  topple(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.9); this.e.openUp(0.15); this.tone(o, 'triangle', 190, 70, t, 0.16, 0.9); this.tone(o, 'sine', 90, 40, t, 0.25, 0.8); this.noise(o, t, 0.3, 0.35, 2600, 0.7); }
  slice(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.9); this.e.openUp(0.12); this.noise(o, t, 0.05, 0.7, 5200, 1.2); this.tone(o, 'triangle', 980, 620, t + 0.01, 0.12, 0.7); this.tone(o, 'triangle', 1460, 900, t + 0.01, 0.08, 0.35); }
  drip(pos, rain) { if (!this.ok) return; const t = this.e.now(); if (t - (this.dripT || 0) < 0.03) return; this.dripT = t; const o = this.out(pos, rain ? 0.22 : 0.09), f = (rain ? 1500 : 2300) * (0.8 + Math.random() * 0.6); this.tone(o, 'sine', f, f * 0.55, t, 0.05, 0.7); }
  // someone is about to strike: who, and from where. Every way of attacking has its own sound, so you can turn (or not) before you have
  // seen it. The direction is true; the distance is drawn in, or whoever stands far off would not be heard. seen: is he in front of you?
  ready(kind, pos, head, seen = true) {
    if (!this.ok) return; const t = this.e.now(), v = pos.clone().sub(head), d = v.length() || 1, o = this.out(head.clone().addScaledVector(v, (1.6 + 0.22 * d) / d), seen ? 1.5 : 3, true);
    const n = (at, dur, vol, f, q, to = f) => { const b = this.noise(o, t + at, dur, vol, f, q); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + at + dur); }, s = (type, f0, f1, at, dur, vol) => this.tone(o, type, f0, f1, t + at, dur, vol);
    switch (kind) {
      case 'blade': n(0, 0.34, 1, 2300, 2.2, 6400); s('triangle', 1900, 2900, 0.04, 0.3, 0.26); break;                                 // steel leaves the sheath
      case 'gun': n(0, 0.03, 1.5, 2600, 1.8); s('square', 1250, 800, 0, 0.03, 0.26); n(0.1, 0.035, 1.5, 1700, 1.8); s('square', 820, 520, 0.1, 0.05, 0.34); break;   // the hammer: two clicks
      case 'smg': for (let i = 0; i < 6; i++) { n(i * 0.036, 0.016, 1.9, 4600, 2); s('square', 2300, 1800, i * 0.036, 0.013, 0.26); } break;                        // a ratchet
      case 'shotgun': n(0, 0.1, 1, 520, 0.9); s('triangle', 170, 100, 0, 0.12, 0.6); n(0.2, 0.09, 1, 950, 0.9); s('triangle', 260, 130, 0.2, 0.12, 0.6); n(0.2, 0.02, 0.6, 3600, 1); break;   // the pump: back, and forth
      case 'star': for (const [f, at] of [[3100, 0], [4150, 0.07]]) s('sine', f, f * 0.995, at, 0.2, 0.5); break;                       // two thin rings of steel
      case 'fan': for (let i = 0; i < 4; i++) n(i * 0.07, 0.07, 1.7, 480 * 1.5 ** i, 1.1); break;                                       // the ribs open one after another
      case 'master': for (const [f, k] of [[196, 0.36], [294, 0.22], [523, 0.16]]) s('sine', f, f * 0.998, 0, 0.7, k); n(0, 0.02, 0.5, 3000, 1); break;   // a bowl, struck once
      case 'throw': s('triangle', 720, 500, 0, 0.08, 0.7); n(0, 0.03, 0.9, 2600, 0.9); break;                                           // a knock of wood
      default: s('sine', 150, 74, 0, 0.16, 0.75); n(0, 0.1, 0.5, 420, 0.7); s('sine', 120, 62, 0.13, 0.16, 0.6); n(0.13, 0.025, 0.5, 2200, 0.8); break;   // a foot planted: a fist is coming
    }
  }
  shot(pos, big = 0) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.75 + big * 0.2); this.e.openUp(0.12); this.tone(o, 'sine', 210 - big * 60, 42, t, 0.16 + big * 0.1, 1); this.noise(o, t, 0.07 + big * 0.06, 0.9, 1700 - big * 500, 0.7); this.noise(o, t + 0.02, 0.2 + big * 0.12, 0.25, 500, 0.5, 'lowpass'); }
  // a foot in the snow
  snow(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.5); this.noise(o, t, 0.09, 0.5, 900, 0.8); this.noise(o, t + 0.05, 0.12, 0.34, 2100, 0.9); }
  click(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.4); this.noise(o, t, 0.02, 0.6, 3200, 2); }
  twang(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.6); this.tone(o, 'triangle', 330, 180, t, 0.22, 0.8); this.noise(o, t, 0.12, 0.3, 2400, 1); }
  boom(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 1); this.e.openUp(0.3); this.tone(o, 'sine', 120, 28, t, 0.7, 1); this.noise(o, t, 0.5, 0.9, 420, 0.4, 'lowpass'); this.crack(pos, 1, 6); }
  wood(pos) {
    if (!this.ok) return;
    const t = this.e.now();
    const g = this.e.ctx.createGain(); g.gain.value = 0.6; g.connect(this.e.dry);
    this.tone(g, 'triangle', 720, 500, t, 0.07, 0.8, false); this.noise(g, t, 0.03, 0.4, 1600, 1.2);
  }
}
