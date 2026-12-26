// engine/audio/voices.js — the racers' voices: no words, only what a throat (or a loudspeaker, a helmet full of water, a stone) does with
// a mood. A sung tone or a breath goes through moving formants; each syllable: [start, length, pitch from, pitch to, vowel from, vowel to, loudness]
import { Sig, clamp, fall, lerp, smooth } from './dsp.js';

const V = { a: [800, 1250, 2700, 3700], e: [480, 1900, 2600, 3600], i: [300, 2350, 3050, 3800], o: [470, 880, 2550, 3400], u: [330, 760, 2350, 3300], m: [260, 1050, 2200, 3100] };
// size: throat (1 = grown-up, higher = smaller), rough: rasp 0…1, air: breath, shape of the voice's own wave
function sing(sec, sr, rnd, syl, { size = 1, rough = 0, air = 0.06, vib = 5.5, dep = 0.012, sub = 0, Q = 1 } = {}) {
  const out = new Sig(sec, sr);
  for (const [at, len, p0, p1, v0, v1, a = 1, bow = 0] of syl) {
    const S = new Sig(len + 0.02, sr), A = V[v0], B = V[v1], ph = rnd() * 6;
    const F = (t) => { const u = clamp(t / len); return lerp(p0, p1, u) * (1 + bow * Math.sin(Math.PI * u)) * (1 + dep * smooth(0.12, 0.3, t) * Math.sin(6.2832 * vib * t + ph) + rough * 0.03 * Math.sin(170 * t + 3 * Math.sin(61 * t))); };
    S.osc('saw', F, 0.7).osc('sq', F, 0.25, 0, 0.3); if (sub) S.osc('saw', (t) => F(t) / 2, sub);
    if (rough) S.amp((t) => 1 - rough * 0.55 * (0.5 + 0.5 * Math.sin(6.2832 * 31 * t + 2 * Math.sin(97 * t))));
    S.noise(air, rnd);
    S.bands([0, 1, 2, 3].map((i) => [(t) => lerp(A[i], B[i], smooth(0.1, 0.8, t / len)) * size, [6, 8, 9, 9][i] * Q, [1, 0.75, 0.36, 0.16][i]]), 0.02).amp((t) => smooth(0, 0.025, t) * (1 - smooth(len - 0.05, len, t)));
    out.add(S, at, a);
  }
  return out;
}
const room = (s) => s.taps([[0.023, 0.1], [0.041, 0.07]]);
// a mouth under water: the sound goes dull and bubbles come up
const wet = (s, rnd, n) => { s.lp(1900, 0.9).amp((t) => 0.72 + 0.28 * Math.sin(6.2832 * 13 * t + Math.sin(5 * t))); for (let i = 0; i < n; i++) { const f = 320 + rnd() * 700; s.add(new Sig(0.08, s.sr).osc('sin', (t) => f * (1 + 12 * t), (t) => fall(t, 0.07) * Math.min(1, t * 400)), rnd() * (s.n / s.sr - 0.1), 0.25); } return s; };
const tv = (s, k = 47) => { const { d, sr } = s; for (let i = 0; i < d.length; i++) d[i] *= 0.6 + 0.4 * Math.sign(Math.sin(6.2832 * k * i / sr)); return s.hp(380).peak(1700, 1, 7).lp(4200).drive(2.2); };
const ghost = (s) => { const c = s.copy().warp(1.004); return [s.copy().add(c, 0.012, 0.6).taps([[0.13, 0.3], [0.27, 0.17]]), s.add(c, 0.019, 0.6).taps([[0.17, 0.3], [0.31, 0.15]])]; };
const bird = (s, rnd, at, n) => { for (let i = 0; i < n; i++) { const f = 3000 + rnd() * 1100; s.add(new Sig(0.07, s.sr).osc('sin', (t) => f * (1 + 0.35 * Math.sin(48 * t)), (t) => Math.sin(Math.PI * clamp(t / 0.065))), at + i * 0.085, 0.3); } return s; };

const SR = 32000;
export const VOICES = {
  luna: { // bright, loud, always a little too eager
    happy: [0.75, (s, r) => room(sing(s, SR, r, [[0, 0.16, 420, 560, 'i', 'a', 0.9], [0.17, 0.5, 620, 700, 'a', 'u', 1, 0.12]], { size: 1.16 }))],
    hurt: [0.7, (s, r) => room(sing(s, SR, r, [[0, 0.62, 720, 380, 'u', 'a', 1, 0.15]], { size: 1.16, rough: 0.25, dep: 0.03, vib: 9 }))],
    win: [1.3, (s, r) => room(sing(s, SR, r, [[0, 0.16, 460, 520, 'i', 'a', 0.8], [0.18, 0.2, 560, 640, 'a', 'a', 0.9], [0.4, 0.85, 700, 830, 'a', 'u', 1, 0.08]], { size: 1.16, dep: 0.02 }))],
  },
  bolt: { // a loudspeaker with a bad contact
    happy: [0.7, (s, r) => tv(sing(s, SR, r, [[0, 0.1, 196, 196, 'e', 'i'], [0.12, 0.1, 262, 262, 'i', 'e'], [0.24, 0.1, 330, 330, 'a', 'a'], [0.36, 0.28, 392, 392, 'o', 'i']], { size: 1.0, dep: 0 }).osc('sq', 1568, (t) => (t > 0.36 && t < 0.42 ? 0.1 : 0)))],
    hurt: [0.75, (s, r) => tv(sing(s, SR, r, [[0, 0.12, 330, 165, 'a', 'a'], [0.14, 0.1, 415, 208, 'i', 'a'], [0.26, 0.45, 311, 98, 'a', 'u']], { size: 0.95, dep: 0, rough: 0.6 }).noise((t) => (Math.sin(83 * t) > 0.6 ? 0.25 : 0), r), 23)],
    win: [1.2, (s, r) => tv(sing(s, SR, r, [[0, 0.1, 262, 262, 'i', 'i'], [0.12, 0.1, 330, 330, 'e', 'e'], [0.24, 0.1, 392, 392, 'a', 'a'], [0.36, 0.1, 523, 523, 'i', 'i'], [0.5, 0.6, 523, 523, 'a', 'o']], { size: 1, dep: 0.02, vib: 8 }))],
  },
  chili: { // a cackle, dry as pepper
    happy: [0.8, (s, r) => room(sing(s, SR, r, [[0, 0.11, 330, 380, 'i', 'a'], [0.14, 0.09, 400, 360, 'a', 'a', 0.9], [0.26, 0.09, 380, 340, 'a', 'a', 0.85], [0.38, 0.09, 360, 320, 'a', 'a', 0.8], [0.5, 0.2, 340, 290, 'a', 'e', 0.8]], { size: 1.08, rough: 0.7, air: 0.14 }))],
    hurt: [0.6, (s, r) => room(sing(s, SR, r, [[0, 0.12, 380, 420, 'o', 'e'], [0.16, 0.38, 460, 260, 'a', 'a', 1]], { size: 1.06, rough: 0.8, air: 0.16 }))],
    win: [1.4, (s, r) => room(sing(s, SR, r, [[0, 0.22, 300, 460, 'i', 'a'], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [0.27 + i * 0.13, 0.1, 480 - i * 24, 420 - i * 24, 'a', i % 2 ? 'a' : 'e', 1 - i * 0.07])], { size: 1.08, rough: 0.7, air: 0.14 }))],
  },
  garu: { // enormous chest, tiny courage
    happy: [0.9, (s, r) => room(sing(s, SR, r, [[0, 0.3, 105, 140, 'u', 'o', 0.9], [0.32, 0.5, 150, 118, 'o', 'a', 1, 0.1]], { size: 0.72, rough: 0.35, sub: 0.5, air: 0.1 }))],
    hurt: [1.0, (s, r) => room(sing(s, SR, r, [[0, 0.24, 190, 230, 'u', 'e', 1], [0.26, 0.66, 240, 120, 'e', 'u', 0.9, 0.05]], { size: 0.76, rough: 0.2, dep: 0.05, vib: 8, sub: 0.3 }))],
    win: [1.4, (s, r) => room(sing(s, SR, r, [[0, 0.28, 110, 130, 'u', 'a', 0.8], [0.32, 0.24, 140, 165, 'a', 'a', 0.9], [0.6, 0.75, 180, 150, 'a', 'o', 1, 0.14]], { size: 0.74, rough: 0.35, sub: 0.45 }))],
  },
  abuku: { // a captain's voice, made by a very small fish in a lot of water
    happy: [0.85, (s, r) => wet(sing(s, SR, r, [[0, 0.16, 300, 340, 'o', 'o'], [0.2, 0.16, 340, 380, 'o', 'a'], [0.4, 0.4, 420, 360, 'a', 'o', 1, 0.08]], { size: 1.25 }), r, 6)],
    hurt: [0.9, (s, r) => wet(sing(s, SR, r, [[0, 0.7, 520, 300, 'u', 'o', 1, 0.1]], { size: 1.25, dep: 0.06, vib: 10 }), r, 16)],
    win: [1.4, (s, r) => wet(sing(s, SR, r, [[0, 0.2, 330, 350, 'o', 'a'], [0.24, 0.14, 350, 350, 'o', 'o'], [0.42, 0.14, 392, 392, 'o', 'o'], [0.62, 0.7, 523, 470, 'a', 'o', 1, 0.06]], { size: 1.25, dep: 0.02 }), r, 9)],
  },
  doron: { // on the stage, and nobody there
    happy: [1.0, (s, r) => ghost(sing(s, SR, r, [[0, 0.14, 220, 260, 'o', 'o', 0.9], [0.18, 0.14, 247, 294, 'o', 'o', 0.95], [0.36, 0.42, 330, 262, 'o', 'a', 1, 0.1]], { size: 0.96, air: 0.2, dep: 0.02 }))],
    hurt: [1.0, (s, r) => ghost(sing(s, SR, r, [[0, 0.6, 440, 196, 'a', 'u', 1, 0.18]], { size: 0.96, air: 0.3, dep: 0.05, vib: 7 }))],
    win: [1.6, (s, r) => ghost(sing(s, SR, r, [[0, 0.3, 262, 330, 'u', 'a', 0.9], [0.34, 0.95, 392, 349, 'a', 'a', 1, 0.05]], { size: 0.96, air: 0.18, dep: 0.03 }))],
  },
  popo: { // po
    happy: [0.36, (s, r) => room(sing(s, SR, r, [[0, 0.17, 620, 760, 'o', 'o', 1, 0.1]], { size: 1.5, air: 0.05 }).add(new Sig(0.02, SR).noise(1, r).lp(900).perc(0.001, 0.018), 0, 0.5))],
    hurt: [0.4, (s, r) => room(sing(s, SR, r, [[0, 0.24, 1050, 700, 'o', 'u', 1]], { size: 1.55, dep: 0.05, vib: 14 }).add(new Sig(0.02, SR).noise(1, r).lp(1200).perc(0.001, 0.018), 0, 0.6))],
    win: [1.0, (s, r) => room(sing(s, SR, r, [[0, 0.13, 659, 700, 'o', 'o'], [0.24, 0.11, 784, 800, 'o', 'o', 0.9], [0.38, 0.11, 784, 800, 'o', 'o', 0.9], [0.54, 0.3, 988, 1040, 'o', 'o', 1, 0.05]], { size: 1.5 }))],
  },
  goro: { // stone: hardly a tone, very low — the bird on his head does the talking
    happy: [1.1, (s, r) => bird(room(sing(s, SR, r, [[0, 0.75, 62, 74, 'm', 'o', 1, 0.05]], { size: 0.58, rough: 0.5, sub: 0.3, air: 0.12, Q: 0.7 })), r, 0.5, 4)],
    hurt: [0.9, (s, r) => bird(room(sing(s, SR, r, [[0, 0.5, 78, 52, 'u', 'm', 1]], { size: 0.58, rough: 0.6, sub: 0.3, air: 0.16, Q: 0.7 })), r, 0.1, 8)],
    win: [1.6, (s, r) => bird(room(sing(s, SR, r, [[0, 0.4, 65, 70, 'm', 'o', 0.8], [0.45, 0.9, 82, 98, 'o', 'a', 1, 0.06]], { size: 0.6, rough: 0.45, sub: 0.3, Q: 0.7 })), r, 0.6, 9)],
  },
};
