// js/audio/music.js — a score that is played by you: the sequencer is clocked by GAME time. Move and the music runs;
// stop and the note hangs; take time back and it runs the other way. Each world has its own scale and root.
// It fills up as you get further into a world (level 0 … 3), and every figure you shatter rings the next note of the scale: the
// last of a scene comes home to the root. All of it stays in key, whatever you do.
const SCALES = { blank: [0, 3, 5, 7, 10], bamboo: [0, 2, 5, 7, 9], station: [0, 3, 5, 6, 10], roof: [0, 2, 3, 7, 8], clock: [0, 1, 5, 7, 8], upside: [0, 2, 4, 6, 9], snow: [0, 2, 3, 7, 11], sea: [0, 2, 5, 7, 10], night: [0, 1, 5, 6, 10], sky: [0, 2, 4, 7, 9] };
const ROOT = { blank: 49, bamboo: 52, station: 46, roof: 45, clock: 41, upside: 49, snow: 44, sea: 43, night: 42, sky: 50 };
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const TUNE = [[0, 2, 4, 1, 3, 2, 4, 0], [0, 1, 2, 4, 2, 1, 3, 2], [4, 3, 2, 0, 1, 2, 0, 3]];
export class Music {
  constructor(sfx) { this.sfx = sfx; this.t = 0; this.i = 0; this.world = 'blank'; this.level = 0; this.on = true; }
  set(world) { this.world = SCALES[world] ? world : 'blank'; }
  // degree n of the scale (5 to an octave), oct octaves up from the root
  note(n, oct = 0) { const sc = SCALES[this.world]; return hz(ROOT[this.world] + 12 * (oct + Math.floor(n / 5)) + sc[((n % 5) + 5) % 5]); }
  update(gdt, { foes = 0, active = true, level = 0 } = {}) {
    if (!active || !this.on) return;
    this.level += (level - this.level) * (1 - Math.exp(-Math.abs(gdt) * 1.2)); this.t += gdt; const step = 0.19;
    while (this.t >= step) { this.t -= step; this.play(this.i++, foes); } while (this.t < 0) { this.t += step; this.i = Math.max(0, this.i - 1); this.play(this.i, foes); }
  }
  play(i, foes) {
    const s = this.sfx, e = s.e; if (!e.ctx || !s.ok) return;
    const t = e.now(), bar = Math.floor(i / 16), k = i % 16, L = this.level, on = (a) => Math.min(1, Math.max(0, (L - a) * 2.5)), chord = [0, 0, 3, 2][bar % 4], o = s.out(null, 0.46);   // on(a): a layer that comes in, softly, from level a
    const sing = (type, n, oct, dur, vol) => { const f = this.note(n, oct); s.tone(o, type, f, f, t, dur, vol); };
    if (k % 8 === 0) s.tone(o, 'sine', 92, 40, t, 0.22, 0.9);                                   // a soft drum
    if (foes > 1 && k % 8 === 5) s.tone(o, 'sine', 74, 44, t, 0.13, 0.5);
    if (k % 4 === 0) sing('triangle', chord, -1, 0.34, 0.55);
    if (k % 2 === 0 || foes > 2) sing('sine', TUNE[L > 1.6 ? (bar >> 1) % 3 : 0][(k + bar * 3) % 8], 1, 0.5, 0.2);
    if (foes > 0 && k % 4 === 2) s.noise(o, t, 0.04, 0.16, 6500, 0.9, 'highpass');
    const bass = on(0.7), pad = on(1.2), high = on(1.8), roll = on(2.3);
    if (bass && [3, 6, 11, 14].includes(k)) sing('triangle', chord + (k === 14 ? 3 : 0), -1, 0.16, 0.36 * bass);              // the bass begins to walk
    if (pad && k === 0) for (const n of [chord, chord + 2, chord + 4]) sing('sine', n, 0, 2.6, 0.12 * pad);                   // a chord under each bar
    if (high && k % 4 === 1) sing('sine', TUNE[1][(k >> 1) + (bar % 2) * 2 & 7] + 2, 2, 0.4, 0.13 * high);                    // a second voice, above
    if (roll && [4, 7, 10, 12, 13, 14, 15].includes(k)) s.tone(o, 'sine', k > 11 ? 150 - (15 - k) * 14 : 110, 52, t, 0.12, (k > 11 ? 0.3 + (k - 12) * 0.08 : 0.34) * roll);   // big drums, running into the next bar
  }
  // the n-th of `of` figures is gone
  strike(n, of, pos = null) {
    const s = this.sfx; if (!s.e.ctx || !s.ok) return; const t = s.e.now(), o = s.out(pos, 0.5), sing = (type, d, oct, at, dur, vol) => { const f = this.note(d, oct); s.tone(o, type, f, f, t + at, dur, vol); };
    if (n < of) { const d = Math.min(9, n + 1); sing('triangle', d, 1, 0, 0.9, 0.42); sing('sine', d + 2, 1, 0.03, 1.1, 0.22); return; }
    [0, 2, 3, 5].forEach((d, k) => sing(k ? 'sine' : 'triangle', d, 1, k * 0.07, 2.4, 0.36)); sing('triangle', 0, -1, 0, 1.8, 0.6);
  }
}
