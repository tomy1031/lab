// tools/music/songs/wf-crystal.mjs — 「Crystal Circuit」: chiptune × J-pop. 160 BPM, D major; the last chorus jumps a
// half step up to E♭ major.
// intro 8 · verse 16 · pre-chorus build 8 · chorus 16 · half-time breakdown 8 · build 4 · final chorus 16 · outro 4 = 80 bars, 2:04.
// Square / pulse leads, 32nd-note chip arpeggios, a square bass with octave jumps over a sine sub, the "royal road"
// IV–V–iii–vi chorus. The hook is 8 bars with a scalar pickup, answered by a variation that peaks on b5 and resolves.
// The breakdown is half-time: the vocal-like lead sings long notes over a sparkling FM arpeggio and a soft pad.
import { Song, inst } from '../engine.mjs';

const P_INTRO = 'G A F#m Bm G A D D', P_VERSE = 'D A/C# Bm F#m/A G D/F# Em A';
const P_VBASS = 'D C# B A G F# E A';                     // the verse bass walks down: the roots of the slash chords
const SUB_VERSE = 'd2:4 | c#2:4 | b1:4 | a1:4 | g1:4 | f#1:4 | e1:4 | a1:4 |';
const P_PRE = 'Em F#m G A Em F#m G A';
const P_CH = 'G A F#m Bm Em F#m G A G A F#m Bm Em A7 D D';
const P_CH_UP = 'Ab Bb Gm Cm Fm Gm Ab Bb Ab Bb Gm Cm Fm Bb7 Eb Eb';
const P_BREAK = 'G A F#m Bm G A Bm A', P_BUILD2 = 'G A Bb Bb';

// the hook: question (ends on a long a5 over the dominant) — answer (peaks on b5, resolves to d5)
const HOOK = 'd5:.5 e5:.5 f#5:1 f#5:.5 g5:.5 f#5:1 | e5:1.5 c#5:.5 a4:2 | c#5:.5 d5:.5 e5:1 e5:.5 f#5:.5 e5:1 | d5:1.5 c#5:.5 b4:2 | '
  + 'b4:.5 d5:.5 e5:1 g5:1 f#5:.5 e5:.5 | f#5:1.5 e5:.5 c#5:1 a4:1 | b4:1 d5:1 g5:1 b5:1 | a5:3 a4:.5 c#5:.5 | '
  + 'd5:.5 e5:.5 f#5:1 f#5:.5 g5:.5 f#5:1 | e5:1.5 c#5:.5 a4:2 | c#5:.5 d5:.5 e5:1 e5:.5 f#5:.5 e5:1 | d5:1.5 e5:.5 f#5:2 | '
  + 'g5:.5 f#5:.5 e5:1 g5:1 b5:1 | a5:1 b5:.5 a5:.5 g5:1 e5:1 | d5:.5 e5:.5 f#5:3 | a5:1 e5:1 d5:2 |';
const V8 = 'f#4:.5 g4:.5 a4:1 a4:.5 b4:.5 a4:1 | e4:.5 f#4:.5 g4:1 f#4:.5 e4:.5 c#4:1 | d4:.5 f#4:.5 b4:1 a4:.5 b4:.5 d5:1 | c#5:1.5 a4:.5 f#4:2 | '
  + 'g4:.5 a4:.5 b4:1 b4:.5 d5:.5 b4:1 | a4:.5 b4:.5 a4:1 f#4:.5 e4:.5 d4:1 | ';
const VERSE = V8 + 'e4:.5 f#4:.5 g4:.5 b4:.5 a4:1 g4:1 | a4:3 _:1 | ' + V8 + 'g4:.5 a4:.5 b4:.5 d5:.5 e5:1 d5:1 | c#5:2 e5:2 |';
const PRE = 'b4:2~ d5:2 | c#5:4 | d5:2~ e5:2 | f#5:4 | g5:2~ f#5:2 | e5:2~ c#5:2 | d5:2~ e5:2 | e5:2 _:.5 a4:.5 b4:.5 c#5:.5 |';
const BREAK_VOX = 'd5:3~ e5:1 | c#5:4 | c#5:2~ e5:2 | d5:3 _:1 | b4:2~ d5:2 | e5:3~ f#5:1 | f#5:2~ e5:1~ d5:1 | c#5:3 _:1 |';
const BUILD2_LEAD = 'd5:4 | e5:4 | f5:2 g5:2 | a5:2 _:.5 bb4:.5 c5:.5 d5:.5 |';     // ends with the pickup into E♭
// the counter-line (25 % pulse, below the hook), two bars per pair of chords
const COUNTER = 'b4:1 a4:1 g4:1 a4:1 | c#5:2 e5:2 | a4:1 c#5:1 e5:1 c#5:1 | d5:2 f#5:2 | g4:1 b4:1 e5:1 d5:1 | c#5:2 a4:2 | b4:1 d5:1 g5:1 f#5:1 | e5:2 c#5:2 |';

export default function build() {
  const s = new Song({ id: 'wf-crystal', title: 'Crystal Circuit', genre: 'チップチューン・ポップ', bpm: 160, key: 'd', scale: 'major', seed: 41,
    env: 'crystal', hue: 190, t0: 0.1, tail: 3.4 });
  s.setFx({ reverb: { time: 1.9, damp: 0.5 }, delay: { beats: 0.75, feedback: 0.35 } });

  // ---- drums: tight and dry
  s.track('kick', inst.kick({ f: 52, decay: 0.13, click: 0.6, len: 0.38 }), { gain: -6, gt: 'kick', sidechain: true });
  s.track('snare', inst.snare({ snap: 0.95, decay: 0.1 }), { gain: -8, gt: 'snare', rev: 0.15 });
  s.track('clap', inst.clap(), { gain: -10, gt: 'snare', rev: 0.18 });
  s.track('chh', inst.hat({ decay: 0.022 }), { gain: -15.5, gt: 'hat', pan: 0.2, choke: 'hh' });
  s.track('ohh', inst.hat({ decay: 0.13, len: 0.4 }), { gain: -16, gt: 'hat', pan: 0.25, choke: 'hh' });
  s.track('tom', inst.tom({ f: 140 }), { gain: -9.5, gt: 'perc', rev: 0.12 });
  s.track('crash', inst.crash(), { gain: -12.5, gt: 'perc', rev: 0.25 });
  // ---- bass: sine sub + a square bass that jumps octaves
  s.track('sub', inst.synth({ mono: true, wave: 'sine', keytrack: 0, cutoff: 800, amp: [0.005, 0.1, 1, 0.06] }), { gain: -7.5, duck: 0.95 });
  s.track('bass', inst.synth({ mono: true, wave: 'square', pw: 0.5, cutoff: 900, envAmt: 2.2, res: 0.15, poles: 2, keytrack: 0.4,
    filt: [0.001, 0.12, 0.25, 0.06], amp: [0.002, 0.09, 0.7, 0.04], drive: 0.3 }), { gain: -10, duck: 0.7, hp: 80, eq: [['peak', 320, 1, -3]] });
  // ---- harmony
  s.track('pad', inst.synth({ unison: 5, detune: 18, spread: 0.8, cutoff: 1800, envAmt: 0.6, filt: [0.5, 1, 0.7, 0.8], amp: [0.25, 0.5, 0.85, 0.8] }),
    { gain: -18, duck: 0.5, hp: 230, rev: 0.4, chorus: true, eq: [['peak', 350, 1, -3]] });
  s.track('chip', inst.synth({ wave: 'square', pw: 0.25, cutoff: 6500, envAmt: 0.3, keytrack: 0.5, amp: [0.001, 0.05, 0.6, 0.02] }),
    { gain: -17, duck: 0.4, hp: 300, dly: 0.12, pan: 0 });                                                                 // 32nd-note arpeggios
  s.track('stab', inst.synth({ unison: 5, detune: 24, spread: 0.9, cutoff: 6000, envAmt: 1, filt: [0.002, 0.18, 0.3, 0.1], amp: [0.002, 0.12, 0.5, 0.08] }),
    { gain: -12.5, duck: 0.6, hp: 250, rev: 0.2, chorus: { mix: 0.3 }, eq: [['peak', 350, 1, -3], ['hs', 6000, 0.7, 2]] });
  s.track('bell', inst.fm({ ratio: 3, index: 1.5, indexDecay: 0.07, amp: [0.002, 0.2, 0, 0.1] }), { gain: -14, dly: 0.3, rev: 0.3, hp: 300 });
  // ---- melody
  s.track('lead', inst.synth({ mono: true, wave: 'square', pw: 0.5, unison: 2, detune: 7, spread: 0.3, cutoff: 7000, envAmt: 0.4, glide: 0.015,
    amp: [0.002, 0.1, 0.8, 0.06], vib: [0.14, 6, 0.22] }), { gain: -10.5, duck: 0.2, dly: 0.18, rev: 0.15, hp: 220 });
  s.track('lead2', inst.synth({ mono: true, wave: 'square', pw: 0.125, cutoff: 6000, envAmt: 0.3, amp: [0.002, 0.1, 0.7, 0.06], vib: [0.1, 6, 0.3] }),
    { gain: -14.5, duck: 0.2, dly: 0.2, rev: 0.15, hp: 250, pan: -0.25 });
  s.track('counter', inst.synth({ mono: true, wave: 'square', pw: 0.25, cutoff: 4000, envAmt: 0.5, amp: [0.002, 0.15, 0.6, 0.08] }),
    { gain: -15, duck: 0.3, dly: 0.15, rev: 0.2, hp: 250, pan: 0.3 });
  s.track('vox', inst.vox({ vowels: 'aoie', double: 0.3 }), { gain: -12, rev: 0.4, dly: 0.2, chorus: { mix: 0.25 }, hp: 200, eq: [['peak', 3000, 1, 2]] });
  // ---- effects
  s.track('riser', inst.riser(), { gain: -14, rev: 0.2 });
  s.track('impact', inst.impact({ f: 40 }), { gain: -9, rev: 0.3 });
  s.track('revcrash', inst.reverse(inst.crash({ len: 3 })), { gain: -12, rev: 0.2 });
  s.track('down', inst.riser({ from: 9000, to: 250, down: true, tone: 0, curve: 1.5 }), { gain: -12, rev: 0.25 });

  const chip = (b, prog, o = {}) => b.arp('chip', prog, { rate: 0.125, pattern: 'up', octaves: 2, oct: 5, gate: 0.8, ...o });

  // ======================================================================================== intro (8 bars)
  s.section('intro', { bars: 8, label: 'intro', energy: 0.35 }, (b) => {
    b.chords('pad', P_INTRO).auto('pad', 'gain', [[0, -10], [6, 0]]);
    chip(b, P_INTRO, { vel: 0.7 });
    b.auto('chip', 'lp', [[0, 800], [8, 6000]]);
    b.hit('revcrash', 5, { dur: 3 });
    b.hits('kick', 'X...X...X...X...', { bars: [2, 6] }).hits('chh', '..x...x...x...x.', { bars: [2, 6] });
    b.hits('kick', 'X...X...X...X...', { bars: [6, 8] }).hits('snare', '....X.......X...', { bars: [6, 7] });
    b.hits('chh', 'x.x.x.x.x.x.x.x.', { bars: [6, 8] }).hits('snare', '....X...X.X.XXXX', { bars: [7, 8] });
    b.notes('sub', 'R:4 |', { at: 8, rep: 6, prog: 'A F#m Bm G A D', fold: 28, gate: 0.97, vel: 0.8 });
    b.notes('lead', 'd5:.5 e5:.5 f#5:1 f#5:.5 g5:.5 f#5:1 | e5:1.5 c#5:.5 a4:2 |', { at: 16, lead: true, vel: 0.85 });
    b.notes('lead', 'b4:1 d5:1 g5:1 b5:1 | a5:3 _:1 |', { at: 24, lead: true, vel: 0.85 });
  });

  // ======================================================================================== verse (16 bars)
  s.section('verse', { bars: 16, label: 'verse', energy: 0.55 }, (b) => {
    b.hit('crash', 0, { vel: 0.8 });
    b.hits('kick', 'X.....X...X.....', { bars: [0, 8] }).hits('snare', '....X.......X...', { bars: [0, 7] }).hits('snare', '....X.......X...', { bars: [8, 16] });
    b.hits('chh', 'x.x.x.x.x.x.x.x.');
    b.hits('kick', 'X.....X...X...X.', { bars: [8, 16] }).hits('ohh', '..............x.', { bars: [8, 16] });
    b.hits('snare', '....X.......X.XX', { bars: [7, 8], vel: 1 }).hits('tom', '........X.X.XXXX', { bars: [15, 16], pitch: ['a3', 'a3', 'f#3', 'e3', 'd3', 'd3'] });
    b.notes('sub', SUB_VERSE, { rep: 2, gate: 0.95 });
    b.notes('bass', "R:.5 R':.5 _:.5 R:.5 R':.5 R:.5 R:.5 R':.5 |", { rep: 16, prog: P_VBASS, fold: 40 });
    b.chords('stab', P_VERSE, { rhythm: '..x...x...x...x.', dur: 0.25, vel: 0.65 });
    chip(b, P_VERSE, { bars: [8, 16], vel: 0.45 });
    b.auto('chip', 'lp', [[0, 6000]]);
    b.chords('pad', P_VERSE, { rep: 1 });
    b.notes('lead', VERSE, { lead: true, vel: 0.8 });
  });

  // ======================================================================================== pre-chorus build (8 bars)
  s.section('pre', { bars: 8, label: 'build', energy: 0.72 }, (b) => {
    b.hits('kick', 'X...X...X...X...', { bars: [0, 7] }).hits('kick', 'X...X...X.......', { bars: [7, 8] });
    b.hits('clap', '....X.......X...', { bars: [0, 4] }).hits('chh', 'xxxxxxxxxxxxxxxx', { bars: [0, 7], vel: 0.7 });
    b.hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [4, 6] }).hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [6, 7] }).hits('snare', 'xxxxxxxxX.......', { bars: [7, 8] });
    b.auto('snare', 'gain', [[16, -6], [30, 3]]);
    b.notes('sub', 'R:4 |', { rep: 8, prog: P_PRE, fold: 28, gate: 0.95 });
    b.notes('bass', 'R:.5 R\' R R\' R R\' R R\' |', { rep: 7, prog: P_PRE, fold: 40 });
    b.chords('stab', P_PRE, { rhythm: 'x.x.x.x.x.x.x.x.', dur: 0.22, vel: 0.75 }).auto('stab', 'cut', [[0, -2], [30, 0.5]]);
    b.chords('pad', P_PRE).auto('pad', 'cut', [[0, -1], [30, 1]]);
    chip(b, P_PRE, { vel: 0.5, bars: [0, 7] });
    b.notes('lead', PRE, { lead: true });
    b.hit('riser', 8, { dur: 22 }).hit('revcrash', 30, { dur: 2 });
  });

  // ======================================================================================== chorus (16 bars)
  const chorus = (b, up) => {
    const prog = up ? P_CH_UP : P_CH, tr = up ? 1 : 0;
    b.hit('crash', 0).hit('impact', 0).hit('crash', 32, { vel: 0.85 });
    b.auto('snare', 'gain', [[0, 0]]).auto('stab', 'cut', [[0, 0]]).auto('pad', 'cut', [[0, 0.5]]);
    b.hits('kick', 'X...X...X...X...').hits('snare', '....X.......X...', { bars: [0, 7] }).hits('snare', '....X.......X...', { bars: [8, 16] }).hits('clap', '....X.......X...');
    b.hits('chh', 'x.xxx.xxx.xxx.xx', { vel: 0.85 }).hits('ohh', '..x...x...x...x.', { bars: [8, 16] });
    b.hits('snare', '....X.....X.XXXX', { bars: [7, 8] }).hits('tom', '........X.X.XXXX', { bars: [15, 16], pitch: up ? ['bb3', 'bb3', 'g3', 'f3', 'eb3', 'eb3'] : ['a3', 'a3', 'f#3', 'e3', 'd3', 'd3'] });
    b.notes('sub', 'R:2 R:1 F:1 |', { rep: 16, prog, fold: 28, gate: 0.95 });
    b.notes('bass', "R:.5 R':.5 R:.25 R:.25 R':.5 R:.5 R':.5 F:.5 R':.5 |", { rep: 16, prog, fold: 40 });
    b.chords('stab', prog, { rhythm: '..x..x..x.x..x.x', dur: 0.25 });
    b.chords('pad', prog);
    chip(b, prog, { vel: 0.6 });
    b.notes('lead', HOOK, { lead: true, transpose: tr });
    b.notes('lead2', HOOK, { transpose: tr - 12, at: 0, vel: 0.75 });
    b.notes('counter', COUNTER, { at: up ? 0 : 32, rep: up ? 2 : 1, transpose: tr, vel: 0.8 });
  };
  s.section('chorus', { bars: 16, label: 'chorus', energy: 1 }, (b) => chorus(b, false));

  // ======================================================================================== half-time breakdown (8 bars)
  s.section('break', { bars: 8, label: 'break', energy: 0.35 }, (b) => {
    b.hit('crash', 0, { vel: 0.7 }).hit('down', 0, { dur: 8, vel: 0.6 });
    b.hits('kick', 'X...............', { bars: [2, 8] }).hits('snare', '........x.......', { bars: [2, 8], vel: 0.8 });
    b.hits('chh', 'o...o...o...o...', { bars: [2, 8] });
    b.notes('sub', 'R:4 |', { rep: 8, prog: P_BREAK, fold: 28, gate: 0.97, vel: 0.75 });
    b.chords('pad', P_BREAK).auto('pad', 'cut', [[0, -0.8], [32, 0.3]]).auto('pad', 'gain', [[0, -3]]);
    b.arp('bell', P_BREAK, { rate: 0.25, pattern: [0, 1, 2, 3, 2, 1, 2, 3], octaves: 2, oct: 5, accent: 'x.ox', pan: [-0.5, 0.5] });
    b.notes('vox', BREAK_VOX, { lead: true, vel: 0.85 });
  });

  // ======================================================================================== build into the key change (4 bars)
  s.section('build2', { bars: 4, label: 'build', energy: 0.7 }, (b) => {
    b.hits('kick', 'X...X...X...X...', { bars: [0, 3] }).hits('kick', 'X...X...........', { bars: [3, 4] });
    b.hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [0, 2] }).hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [2, 3] }).hits('snare', 'xxxxxxxX........', { bars: [3, 4] });
    b.auto('snare', 'gain', [[0, -5], [12, 3]]);
    b.notes('sub', 'R:4 |', { rep: 4, prog: P_BUILD2, fold: 28, gate: 0.95 });
    b.notes('bass', 'R:.5 R\' R R\' R R\' R R\' |', { rep: 3, prog: P_BUILD2, fold: 40 });
    b.chords('stab', 'G A Bb Bb:2', { rep: 1, rhythm: 'x.x.x.x.', dur: 0.22, vel: 0.75 }).auto('stab', 'cut', [[0, -2], [14, 0.5]]);
    b.chords('pad', P_BUILD2).auto('pad', 'cut', [[0, 0], [14, 1]]).auto('pad', 'gain', [[0, 0]]);
    chip(b, 'G A Bb Bb:2', { vel: 0.5, bars: [0, 3] });
    b.notes('lead', BUILD2_LEAD, { lead: true });
    b.hit('riser', 0, { dur: 14 }).hit('revcrash', 14, { dur: 2 });
  });

  s.section('final', { bars: 16, label: 'chorus', energy: 1 }, (b) => chorus(b, true));

  // ======================================================================================== outro (4 bars + ring-out)
  s.section('outro', { bars: 4, label: 'outro', energy: 0.25 }, (b) => {
    b.hit('crash', 0).hit('impact', 0);
    b.hits('kick', 'X.....X.X.......', { bars: [0, 1] }).hits('snare', '....X.......', { bars: [0, 1] });
    b.chords('pad', 'Ab:4 Bb:4 Eb:8', { rep: 1, gate: 1 }).auto('pad', 'cut', [[0, 0.3], [16, -1.5]]);
    b.notes('sub', 'ab1:4 bb1:4 eb1:8', { gate: 0.97 });
    chip(b, 'Ab:4 Bb:4', { vel: 0.5, bars: [0, 2] });
    b.notes('lead', 'eb5:1 f5:1 g5:2 | f5:1 d5:1 bb4:2 | eb5:7', { lead: true });
    b.notes('bell', 'eb5:1 g5:1 bb5:1 eb6:5', { at: 8, vel: 0.7, gate: 1 });
  });
  return s;
}
