// js/audio/music.js — a score that is played by you: the sequencer is clocked by GAME time. Move and the music runs;
// stop and the note hangs. Each world has its own scale root and pattern; more figures standing = more layers.
const SCALES = { blank: [0, 3, 5, 7, 10], bamboo: [0, 2, 5, 7, 9], station: [0, 3, 5, 6, 10], roof: [0, 2, 3, 7, 8], clock: [0, 1, 5, 7, 8], upside: [0, 2, 4, 6, 9], snow: [0, 2, 3, 7, 11] };
const ROOT = { blank: 49, bamboo: 52, station: 46, roof: 45, clock: 41, upside: 49, snow: 44 };
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export class Music {
  constructor(sfx) { this.sfx = sfx; this.t = 0; this.i = 0; this.world = 'blank'; this.level = 0; this.on = true; }
  set(world) { this.world = SCALES[world] ? world : 'blank'; }
  update(gdt, { foes = 0, active = true } = {}) {
    if (!active || !this.on) return;
    this.t += gdt; const step = 0.19;
    while (this.t >= step) { this.t -= step; this.play(this.i++, foes); }
  }
  play(i, foes) {
    const s = this.sfx, e = s.e; if (!e.ctx || !s.ok) return;
    const t = e.now(), sc = SCALES[this.world], r = ROOT[this.world], bar = Math.floor(i / 16), k = i % 16;
    const o = s.out(null, 0.32);
    if (k % 8 === 0) s.tone(o, 'sine', 92, 40, t, 0.22, 0.9);                                   // a soft drum
    if (foes > 1 && k % 8 === 5) s.tone(o, 'sine', 74, 44, t, 0.13, 0.5);
    if (k % 4 === 0) s.tone(o, 'triangle', hz(r - 12 + sc[[0, 0, 3, 2][bar % 4]]), hz(r - 12 + sc[[0, 0, 3, 2][bar % 4]]), t, 0.34, 0.55);
    const mel = [0, 2, 4, 1, 3, 2, 4, 0][(k + bar * 3) % 8];
    if (k % 2 === 0 || foes > 2) s.tone(o, 'sine', hz(r + 12 + sc[mel]), hz(r + 12 + sc[mel]), t, 0.5, 0.2);
    if (foes > 0 && k % 4 === 2) s.noise(o, t, 0.04, 0.16, 6500, 0.9, 'highpass');
  }
}
