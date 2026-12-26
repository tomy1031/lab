// js/audio/sfx.js — DESIGN §6.4: every sound is synthesised. Clay knocks, a dull block, the bright parry,
// cracks and the kintsugi bell, the drum, the finishing chord. Each is placed where it happens.
// what steel and what wood sound like when struck (see `modes`)
const STEEL = [[1870, 1.15, 0.34], [1877, 1.1, 0.28], [3140, 0.8, 0.26], [3153, 0.76, 0.2], [4960, 0.48, 0.17], [7420, 0.24, 0.1], [9900, 0.12, 0.06]], WOOD = [[612, 0.09, 0.6], [1015, 0.07, 0.42], [1693, 0.045, 0.28], [2620, 0.028, 0.18]];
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
    if (pos) { const p = e.panner(); e.place(p, pos); g.connect(p).connect(to); if (e.send) p.connect(e.send); }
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
    const t = this.e.now(), v = (0.4 + 0.6 * s) * (loud ? 1.2 : 1), o = this.out(pos, v);
    this.e.openUp();
    if (kind === 'palm') { this.tone(o, 'sine', 110, 45, t, 0.16, 0.9); this.noise(o, t, 0.08, 0.4, 300, 0.7, 'lowpass'); }
    else if (kind === 'knife') { this.modes(o, t, STEEL, 0.55); this.noise(o, t, 0.02, 0.5, 5000, 0.8, 'highpass'); }
    else if (kind === 'bokken') { this.tone(o, 'sine', 140, 50, t, 0.14, 0.9); this.modes(o, t, WOOD, 0.8); this.noise(o, t, 0.02, 0.5, 2100, 0.8); }
    else { this.tone(o, 'sine', 170, 52, t, 0.12, 1); this.noise(o, t, 0.035, 0.6, 900, 0.7, 'lowpass'); this.noise(o, t, 0.012, 0.4, 3400, 0.8); }   // a fist: weight first, skin after
  }
  // glass gives way: a snap, then the pieces, each ringing at its own height (made once in engine.js; no two breaks at the same speed)
  crack(pos, octave = 1, n = 5) {
    if (!this.ok || !this.e.glass) return;
    const c = this.e.ctx, t = this.e.now(), o = this.out(pos, 0.3 + 0.06 * Math.min(8, n)), b = c.createBufferSource(); b.buffer = this.e.glass[Math.floor(Math.random() * this.e.glass.length)];
    b.playbackRate.value = (0.86 + Math.random() * 0.24) * Math.pow(octave, 0.4); b.detune.value = this.e.detune * 0.4; b.connect(o); b.start(t);
  }
  kintsugi(pos, delay = 0.15) {
    if (!this.ok) return;
    this.modes(this.out(pos, 0.32), this.e.now() + delay, [[1320, 1.1, 0.4], [1322.6, 1.05, 0.34], [2706, 0.7, 0.16], [5180, 0.35, 0.07]], 1, 0.01);
  }
  parry(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.7);
    this.e.openUp(0.12);
    const f = this.noise(o, t, 0.14, 0.5, 800, 2.5); f.frequency.exponentialRampToValueAtTime(3000, t + 0.12);
    this.modes(o, t + 0.015, STEEL, 0.6);
  }
  block(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.75);
    this.tone(o, 'sine', 120, 62, t, 0.08, 0.8); this.modes(o, t, WOOD, 0.6); this.noise(o, t, 0.04, 0.4, 700, 0.8);
  }
  clash(pos) {
    if (!this.ok) return;
    const t = this.e.now(), o = this.out(pos, 0.8);
    this.modes(o, t, STEEL, 0.75); this.tone(o, 'sine', 240, 130, t, 0.05, 0.5); this.noise(o, t, 0.018, 0.7, 4200, 0.8);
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
    const t = this.e.now(), o = this.out(pos, 0.45);
    this.noise(o, t, 0.045, 0.5, 850, 0.8); this.tone(o, 'sine', 210, 130, t, 0.05, 0.6); this.modes(o, t + 0.02, [[1240, 0.05, 0.22], [2190, 0.035, 0.16], [3870, 0.02, 0.1]]);   // a hand closes, and the thing sits in it
  }
  catchBell(pos) {
    if (!this.ok) return;
    this.modes(this.out(pos, 0.5), this.e.now(), [[2640, 0.75, 0.42], [2646, 0.7, 0.36], [5410, 0.42, 0.16], [8870, 0.2, 0.08]]);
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
    const t = this.e.now(), g = this.e.ctx.createGain(); g.gain.value = 0.4; g.connect(this.e.dry); if (this.e.send) g.connect(this.e.send);
    this.modes(g, t, [[660, 0.9, 0.4], [661.6, 0.85, 0.34], [1782, 0.5, 0.18], [3400, 0.22, 0.08]], 1, 0.003);
  }
  // a small temple bell: inharmonic partials, a long tail (which the world's muffling cuts off when time stops)
  bell(pos, vol = 0.6, len = 3.2, f = 523) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, vol); this.e.openUp(0.25); [[1, 1], [2.02, 0.55], [2.78, 0.4], [4.1, 0.2], [5.43, 0.16]].forEach(([k, v], i) => this.tone(o, 'sine', f * k, f * k * 0.998, t, len / (1 + i * 0.6), v * 0.5)); this.noise(o, t, 0.02, 0.2, 4200, 1); }
  horn(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.5); for (const f of [311, 370, 466]) this.tone(o, 'triangle', f, f * 0.985, t, 0.9, 0.3); }
  joint(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.8); for (const d of [0, 0.11]) { this.tone(o, 'sine', 96, 46, t + d, 0.1, 0.9); this.noise(o, t + d, 0.04, 0.35, 1500, 0.8); } }
  thunder(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.9); this.noise(o, t, 0.25, 0.5, 900, 0.5, 'lowpass'); this.noise(o, t + 0.08, 2.4, 0.9, 130, 0.5, 'lowpass'); this.tone(o, 'sine', 64, 30, t, 1.6, 0.5); }
  topple(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.9); this.e.openUp(0.15); this.tone(o, 'triangle', 190, 70, t, 0.16, 0.9); this.tone(o, 'sine', 90, 40, t, 0.25, 0.8); this.noise(o, t, 0.3, 0.35, 2600, 0.7); }
  slice(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.9); this.e.openUp(0.12); const f = this.noise(o, t, 0.09, 0.8, 6800, 1.2); f.frequency.exponentialRampToValueAtTime(1800, t + 0.09); this.modes(o, t + 0.01, STEEL, 0.4); }
  drip(pos, rain) { if (!this.ok) return; const t = this.e.now(); if (t - (this.dripT || 0) < 0.03) return; this.dripT = t; const o = this.out(pos, rain ? 0.22 : 0.09), f = (rain ? 1500 : 2300) * (0.8 + Math.random() * 0.6); this.tone(o, 'sine', f, f * 0.55, t, 0.05, 0.7); }
  // a thing of some stuff, struck: it rings in several tones at once that are no harmonics of each other, and the high ones die first.
  // modes: [Hz, seconds, loudness]; warm: how long it takes to speak (0 = a blow). Pairs a few Hz apart shimmer, as real metal does
  modes(dest, t, list, vol = 1, warm = 0) {
    const c = this.e.ctx;
    for (const [f, d, k] of list) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k * vol, t + 0.0015 + warm); g.gain.exponentialRampToValueAtTime(0.0004, t + warm + d); o.connect(g).connect(dest); o.start(t); o.stop(t + warm + d + 0.02); }
  }
  // someone is about to strike: who, and from where. Every way of attacking has its own sound, so you can turn (or not) before you have
  // seen it. The direction is true; the distance is drawn in, or whoever stands far off would not be heard. seen: is he in front of you?
  ready(kind, pos, head, seen = true) {
    if (!this.ok) return; const t = this.e.now(), v = pos.clone().sub(head), d = v.length() || 1, o = this.out(head.clone().addScaledVector(v, (1.6 + 0.22 * d) / d), (seen ? 1.5 : 3) * ({ blade: 1.45, smg: 1.35, fan: 1.1, shotgun: 0.72, master: 0.62, gun: 1.1 }[kind] || (kind === 'fist' ? 0.8 : 1)), true);
    const n = (at, dur, vol, f, q, to = f, type) => { const b = this.noise(o, t + at, dur, vol, f, q, type); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + at + dur); }, m = (at, list, vol, warm) => this.modes(o, t + at, list, vol, warm), thump = (at, f0, f1, dur, vol) => this.tone(o, 'sine', f0, f1, t + at, dur, vol, false);
    const clack = (at, k, vol) => { n(at, 0.012, vol * 1.1, 5200 * k, 0.7); m(at, [[1130 * k, 0.055, 0.42], [1874 * k, 0.045, 0.36], [3120 * k, 0.03, 0.3], [4870 * k, 0.022, 0.22], [7350 * k, 0.014, 0.14]], vol); };   // a small part of steel falling into place
    switch (kind) {
      case 'blade': n(0, 0.3, 0.55, 3200, 5, 7600); n(0.02, 0.26, 0.22, 1500, 2, 3800); m(0.06, [[2114, 0.62, 0.16], [2121, 0.6, 0.13], [3392, 0.5, 0.15], [3401, 0.46, 0.12], [5020, 0.36, 0.1], [6890, 0.26, 0.07], [9120, 0.16, 0.05]], 0.8, 0.12); break;   // steel leaves the sheath, and goes on ringing
      case 'gun': clack(0, 1.12, 0.75); clack(0.105, 0.86, 1.15); thump(0.105, 210, 120, 0.05, 0.5); break;                              // the hammer: drawn, and caught
      case 'smg': for (const [at, k] of [[0, 1.5], [0.05, 1.56], [0.092, 1.62], [0.127, 1.7]]) clack(at, k, 0.62); n(0.15, 0.05, 0.5, 2400, 1.4, 4200); clack(0.2, 1.24, 1); break;   // the bolt runs over its teeth and shuts
      case 'shotgun': n(0, 0.085, 0.8, 700, 1.1, 1500); clack(0.08, 0.52, 1.1); thump(0.08, 150, 70, 0.09, 0.9); n(0.21, 0.08, 0.9, 1500, 1.1, 720); clack(0.285, 0.44, 1.35); thump(0.285, 128, 56, 0.12, 1.1); break;   // the pump: back, and forth
      case 'star': m(0, [[3180, 0.34, 0.32], [3187, 0.32, 0.28], [5290, 0.2, 0.16], [8010, 0.11, 0.09]], 1); m(0.085, [[4240, 0.4, 0.32], [4249, 0.38, 0.28], [7060, 0.2, 0.15]], 1); n(0, 0.01, 0.6, 7000, 0.8); n(0.085, 0.01, 0.6, 7600, 0.8); break;   // two thin points of steel touch
      case 'fan': { let at = 0; for (let i = 0; i < 8; i++) { m(at, [[640 * 1.13 ** i, 0.035, 0.5], [1710 * 1.13 ** i, 0.022, 0.3]], 0.75); n(at, 0.012, 0.6, 2200 * 1.1 ** i, 1); at += 0.044 * 0.88 ** i; } n(0.02, 0.24, 0.42, 900, 0.8, 3400); break; }   // the ribs run open one after another, the paper with them
      case 'master': thump(0, 140, 88, 0.07, 0.35); m(0, [[174, 1.5, 0.3], [175.1, 1.45, 0.26], [471, 1.05, 0.2], [473, 1, 0.17], [896, 0.62, 0.11], [1444, 0.34, 0.07], [2110, 0.16, 0.05]], 0.9); n(0, 0.02, 0.22, 2600, 0.7); break;   // a bowl, struck once with a padded stick
      case 'throw': this.tone(o, 'sine', 452, 372, t, 0.11, 0.9, false); m(0, [[1064, 0.045, 0.34], [1730, 0.028, 0.2]], 1); n(0, 0.009, 0.7, 2700, 0.8); n(0.05, 0.16, 0.2, 700, 0.9, 1700); break;   // the wooden fish of a temple; and a sleeve
      default: thump(0, 104, 46, 0.2, 1); n(0, 0.07, 0.6, 1100, 0.6, 300, 'lowpass'); n(0.012, 0.09, 0.26, 2600, 0.7, 1300); thump(0.15, 88, 42, 0.17, 0.7); n(0.15, 0.05, 0.4, 900, 0.6, 300, 'lowpass'); break;   // a foot is set, and the weight on it: a fist is coming
    }
  }
  // big: the shotgun. A crack, the weight of it, and the street answering
  shot(pos, big = 0) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.75 + big * 0.2); this.e.openUp(0.14); this.noise(o, t, 0.012, 1, 5200, 0.5); this.tone(o, 'sine', 230 - big * 70, 40, t, 0.17 + big * 0.12, 1); this.noise(o, t, 0.06 + big * 0.06, 0.95, 1500 - big * 500, 0.6); this.noise(o, t + 0.015, 0.26 + big * 0.2, 0.32, 420, 0.5, 'lowpass'); this.modes(o, t + 0.05, [[1460, 0.05, 0.16], [2730, 0.04, 0.12], [4310, 0.03, 0.08]]); }
  // a small cat: two tones that rise, open and fall together
  mew(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.8, true); for (const [k, v] of [[1, 0.55], [2.01, 0.34], [3.02, 0.16]]) { this.tone(o, 'triangle', 560 * k, 880 * k, t, 0.13, v * 0.7, false); this.tone(o, 'triangle', 880 * k, 610 * k, t + 0.11, 0.26, v, false); } }
  // the sea, the height of a house, about to come down
  surf(pos, k = 1) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 1); this.noise(o, t, 1.6, 0.7 * k, 260, 0.4, 'lowpass'); this.noise(o, t + 0.1, 1.2, 0.35 * k, 1500, 0.5); }
  // a hand bell in the dark
  rin(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.7, true); this.modes(o, t, [[1318, 1.5, 0.3], [1322, 1.4, 0.26], [3520, 0.7, 0.16], [6400, 0.3, 0.08]]); this.noise(o, t, 0.008, 0.4, 6200, 0.8); }
  // one syllable of the count
  beat(pos, i, last) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, last ? 1.3 : 0.9, true), k = last ? 0.62 : 1 + (i % 3) * 0.06; this.modes(o, t, [[452 * k, 0.12, 0.6], [1064 * k, 0.06, 0.34], [1730 * k, 0.03, 0.2]]); this.noise(o, t, 0.01, 0.6, 2700, 0.8); if (last) this.tone(o, 'sine', 120, 52, t, 0.3, 0.9, false); }
  // a foot in the snow
  snow(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.5); this.noise(o, t, 0.09, 0.5, 900, 0.8); this.noise(o, t + 0.05, 0.12, 0.34, 2100, 0.9); }
  click(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.5); this.noise(o, t, 0.01, 0.6, 5200, 0.8); this.modes(o, t, [[1320, 0.05, 0.36], [2260, 0.04, 0.3], [3890, 0.025, 0.2], [6100, 0.015, 0.12]]); }
  twang(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 0.6); this.modes(o, t, [[146, 0.4, 0.5], [293, 0.3, 0.36], [441, 0.22, 0.26], [590, 0.16, 0.18], [742, 0.1, 0.12]]); this.noise(o, t, 0.02, 0.5, 2600, 0.8); this.noise(o, t + 0.01, 0.14, 0.24, 1700, 1); }
  boom(pos) { if (!this.ok) return; const t = this.e.now(), o = this.out(pos, 1); this.e.openUp(0.3); this.tone(o, 'sine', 120, 28, t, 0.7, 1); this.noise(o, t, 0.5, 0.9, 420, 0.4, 'lowpass'); this.crack(pos, 1, 6); }
  wood(pos) {
    if (!this.ok) return;
    const t = this.e.now(), g = this.out(pos, 1, true);
    this.modes(g, t, WOOD, 1); this.noise(g, t, 0.012, 0.5, 2400, 0.8);
  }
}
