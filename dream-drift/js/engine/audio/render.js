// engine/audio/render.js — makes one sound by its key: { sr, ch: [Float32Array…], loop: [from, to] | null }
//   i:<instrument>:<midi>   x:<effect>:<version>   l:<loop>   v:<racer>.<mood>   r:<seconds>:<dark>  (the impulse of a room)
import { Sig, fall, hash, level, mtof, rand } from './dsp.js';
import { INSTRUMENTS } from './instruments.js';
import { EFFECTS } from './effects.js';
import { LOOPS } from './loops.js';
import { VOICES } from './voices.js';

const chans = (r) => (Array.isArray(r) ? r : [r]).map((s) => s.d);
export function render(key) {
  const [kind, name, arg] = key.split(':'), rnd = rand(hash(key));
  if (kind === 'i') {
    const I = INSTRUMENTS[name], z = Number(arg), ch = chans(I.make(mtof(z), z, rnd, I.sr));
    if (I.loop) { // the held part closes on itself: its last 0.25 s melt into what comes before its beginning
      const [a, b] = I.loop.map((t) => Math.round(t * I.sr)), x = Math.round(0.25 * I.sr);
      for (const c of ch) for (let i = 0; i < x; i++) { const u = (i + 1) / x * Math.PI / 2; c[b - x + i] = c[b - x + i] * Math.cos(u) + c[a - x + i] * Math.sin(u); }
      return { sr: I.sr, ch: level(ch.map((c) => c.subarray(0, b + 64).slice()), I.sr), loop: I.loop };
    }
    return { sr: I.sr, ch: level(ch, I.sr), loop: null };
  }
  if (kind === 'x') { const e = EFFECTS[name], r = e.make(rnd, Number(arg) || 0), s = Array.isArray(r) ? r[0] : r; return { sr: s.sr, ch: level(chans(r), s.sr, e.lv), loop: null }; }
  if (kind === 'l') { const l = LOOPS[name], r = l.make(rnd), s = Array.isArray(r) ? r[0] : r; return { sr: s.sr, ch: level(chans(r), s.sr, l.lv, 0.9), loop: [0, s.n / s.sr] }; }
  if (kind === 'v') { const [id, mood] = name.split('.'), [sec, make] = VOICES[id][mood], r = make(sec, rnd), s = Array.isArray(r) ? r[0] : r; return { sr: s.sr, ch: level(chans(r), s.sr, 0.2), loop: null }; }
  if (kind === 'r') { // a room: a few early reflections, then a tail that darkens; energy 1
    const sec = Number(name), dark = Number(arg), sr = 32000, ch = [0, 1].map((c) => {
      const T = new Sig(sec, sr).noise((t) => (t < 0.018 ? 0 : fall(t, sec)), rnd).lp((t) => (dark ? 2600 : 6500) * Math.exp(-t * 2.4 / sec) + 500, 0.6).hp(180);
      for (let i = 0; i < 9; i++) T.d[Math.round((0.007 + rnd() * 0.045) * sr)] += (rnd() - 0.5) * 1.6; return T.d; });
    let e = 0; for (const c of ch) for (const x of c) e += x * x; const g = 1 / Math.sqrt(e / 2); for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g; return { sr, ch, loop: null };
  }
  throw new Error(`no sound ${key}`);
}
