// tools/music/songs/wf-lantern.mjs — 「天灯祭」: a summer festival at dusk meets four-on-the-floor. 124 BPM, D minor,
// the final chorus lifts a whole step to E minor.
// intro 8 · verse 8 · build 8 · chorus 16 · break 8 · build 4 · final chorus 16 · outro 4 (+ ring-out) = 72 bars, 2:23.
// The hook is hinted by the koto in the intro, the verse is a breathy shakuhachi line over taiko (don-don-ka), the build
// and both choruses are sung by the vocal lead; the break is koto and shakuhachi in miyako-bushi colour (the flat second).
// The san-san-nana clap (3·3·7) and short wordless shouts are the matsuri figure.
import { Song, inst } from '../engine.mjs';

const P_INTRO = 'Dm Dm Bb C', P_VERSE = 'Dm Dm Bb C Dm Dm Gm A', P_BUILD = 'Bb C Dm Dm Bb C Asus4 A';
const P_CH = 'Bb C Am Dm Gm C Asus4 A Bb C Am Dm Gm A Dm Dm';
const P_CH_E = 'C D Bm Em Am D Bsus4 B C D Bm Em Am B Em Em';
const P_BREAK = 'Gm Eb Bb Dm Gm Eb Asus4 A', P_BUILD2 = 'C D B B';

// The hook (16 bars): a question that climbs to a5 over the dominant, an answer that peaks on a5 and lands on a long d5.
const HOOK = 'd5:1.5 f5:.5~ g5:1 f5:1 | e5:1.5 d5:.5~ c5:1 a4:1 | c5:1.5 d5:.5~ e5:1 g5:.5~ e5:.5 | d5:3.5 _:.5 | '
  + 'd5:1.5 f5:.5~ g5:1 a5:1 | g5:1.5 a5:.5~ g5:1 e5:1 | d5:1 e5:1 g5:1 a5:1 | a5:2.5~ g5:.5~ e5:.5 _:.5 | '
  + 'd5:1.5 f5:.5~ g5:1 f5:1 | e5:1.5 d5:.5~ c5:1 a4:1 | c5:1.5 d5:.5~ e5:1 g5:.5~ e5:.5 | d5:3 a4:.5~ c5:.5 | '
  + 'd5:1 f5:1 g5:1 bb5:1 | a5:1.5 g5:.5~ e5:1 c#5:1 | d5:6 _:2 |';
// the shakuhachi verse: slow, breathy, minor-pentatonic with the yo second (e) as a passing colour
const VERSE = 'a4:1.5~ c5:.5~ d5:2 | f5:1~ e5:.5~ d5:.5~ c5:1~ a4:1 | d5:3 f5:1 | e5:1.5~ d5:.5~ c5:2 | '
  + 'a4:1.5~ c5:.5~ d5:1~ f5:1 | g5:1~ f5:.5~ d5:.5~ f5:2 | g5:1.5~ f5:.5~ d5:1~ bb4:1 | a4:3.5 _:.5 |';
const BUILD_VOX = 'd5:4~ | e5:4~ | f5:4~ | f5:2 _:2 | g5:4~ | g5:4~ | a5:4~ | a5:2 _:2 |';
const BREAK_FL = 'd5:2~ g5:2 | g5:3~ eb5:1 | d5:4 | a4:2~ d5:2 | g5:2~ a5:1~ bb5:1 | bb5:2~ g5:1~ eb5:1 | d5:3~ eb5:1 | e5:3 _:1 |';
const BUILD2_VOX = 'e5:4~ | f#5:4~ | f#5:2~ a5:2~ | b5:2 _:2 |';
const COUNTER = 'f6:4~ | e6:4~ | e6:4~ | d6:4 | d6:4~ | e6:4~ | e6:4~ | c#6:4 |';           // the shakuhachi above the vocal
// koto riff in the chorus: chord tones in a yo-like up-down figure, 8ths with a hold
const KOTO_RIFF = "R':.5 F:.5 T:.5 R':.5 F':.5 R':.5 F:.5 T:.5 |";
const SHAMI = "R:.5 R:.25 R:.25 F:.5 R:.5 R':.5 F:.5 T:.5 R:.5 |";

export default function build() {
  const s = new Song({ id: 'wf-lantern', title: '天灯祭', genre: '和風エレクトロ', bpm: 124, key: 'd', scale: 'minor', seed: 23,
    env: 'lantern', hue: 18, t0: 0.1, tail: 3.6 });
  s.setFx({ reverb: { time: 2.8, damp: 0.4 }, delay: { beats: 0.75, feedback: 0.38 } });

  // ---- drums
  s.track('kick', inst.kick({ f: 55, decay: 0.15, click: 0.6 }), { gain: -6, gt: 'kick', sidechain: true });
  s.track('clap', inst.clap(), { gain: -8.5, gt: 'snare', rev: 0.2 });
  s.track('snare', inst.snare({ snap: 0.9 }), { gain: -8.5, gt: 'snare', rev: 0.14 });
  s.track('tebyo', inst.clap({ f: 1700, decay: 0.06, spread: 0.008 }), { gain: -10, gt: 'snare', pan: -0.25, rev: 0.2 });   // the matsuri hand claps
  s.track('taiko', inst.tom({ f: 82, sweep: 0.5, sweepT: 0.06, decay: 0.32, len: 1.1, noise: 0.35 }), { gain: -12.5, gt: 'perc', rev: 0.22, eq: [['peak', 300, 1, -3]] });
  s.track('ka', inst.rim({ f1: 1450, f2: 620, decay: 0.016 }), { gain: -12, gt: 'perc', pan: 0.3, rev: 0.2 });               // the taiko's rim
  s.track('chh', inst.hat(), { gain: -14.5, gt: 'hat', pan: 0.2, choke: 'hh' });
  s.track('ohh', inst.hat({ decay: 0.15, len: 0.45 }), { gain: -15, gt: 'hat', pan: 0.25, choke: 'hh' });
  s.track('shaker', inst.shaker(), { gain: -17.5, gt: 'hat', pan: -0.4 });
  s.track('crash', inst.crash(), { gain: -12.5, gt: 'perc', rev: 0.3 });
  // ---- bass
  s.track('sub', inst.synth({ mono: true, wave: 'sine', keytrack: 0, cutoff: 800, amp: [0.006, 0.1, 1, 0.07], glide: 0.03 }), { gain: -7.5, duck: 0.95 });
  s.track('bass', inst.synth({ mono: true, wave: 'saw', unison: 2, detune: 10, spread: 0, cutoff: 420, envAmt: 2.6, res: 0.25, poles: 4, keytrack: 0.2,
    filt: [0.002, 0.14, 0.2, 0.08], amp: [0.003, 0.08, 0.85, 0.05], drive: 0.5 }), { gain: -11, duck: 0.85, hp: 70, eq: [['peak', 300, 1, -3]] });
  // ---- harmony
  s.track('stab', inst.synth({ unison: 7, detune: 30, spread: 0.9, cutoff: 6000, envAmt: 1.3, filt: [0.002, 0.2, 0.3, 0.1], amp: [0.003, 0.14, 0.6, 0.1] }),
    { gain: -11.5, duck: 0.6, hp: 230, rev: 0.25, chorus: { mix: 0.3 }, eq: [['peak', 350, 1, -3], ['hs', 7000, 0.7, 2]] });
  s.track('pad', inst.synth({ unison: 5, detune: 22, spread: 0.8, cutoff: 1300, envAmt: 0.8, filt: [0.6, 1.2, 0.7, 0.8], amp: [0.3, 0.6, 0.85, 0.9] }),
    { gain: -17, duck: 0.5, hp: 220, rev: 0.45, chorus: true, eq: [['peak', 350, 1, -4], ['hs', 5000, 0.7, 3]] });
  s.track('saws', inst.synth({ unison: 7, detune: 30, spread: 1, cutoff: 4500, envAmt: 0.6, filt: [0.05, 0.6, 0.7, 0.3], amp: [0.02, 0.3, 0.85, 0.25] }),
    { gain: -16, duck: 0.85, hp: 250, rev: 0.3, chorus: true, eq: [['peak', 350, 1, -3], ['hs', 6000, 0.7, 3]] });
  s.track('koto', inst.pluck({ decay: 1.4, bright: 0.85, damp: 0.35, pick: 0.15, buzz: 0.06 }), { gain: -10, dly: 0.3, rev: 0.3, hp: 220, pan: -0.2, eq: [['peak', 350, 1, -3]] });
  s.track('shami', inst.pluck({ decay: 0.7, bright: 0.8, damp: 0.4, buzz: 0.3, pick: 0.1 }), { gain: -13, rev: 0.15, hp: 160, pan: 0.3, duck: 0.4 });
  // ---- melody
  s.track('vox', inst.vox({ vowels: 'aoea', double: 0.35 }), { gain: -11.5, duck: 0.15, rev: 0.38, dly: 0.2, chorus: { mix: 0.25 }, hp: 180, eq: [['peak', 3000, 1, 2], ['hs', 6000, 0.7, 2]] });
  s.track('shaku', inst.flute({ breath: 0.38, chiff: 0.85, scoop: [1.5, 0.08], vib: [0.25, 4.8, 0.3] }), { gain: -10, rev: 0.45, dly: 0.2, hp: 250 });
  s.track('lead', inst.synth({ mono: true, wave: 'square', pw: 0.35, unison: 2, detune: 9, spread: 0.4, cutoff: 3600, envAmt: 1.2, glide: 0.03,
    filt: [0.002, 0.2, 0.5, 0.15], amp: [0.004, 0.1, 0.8, 0.1], vib: [0.15, 5.6, 0.25] }), { gain: -14, duck: 0.25, dly: 0.25, rev: 0.2, hp: 250 });
  s.track('yell', inst.vox({ vowels: 'oa', scoop: [3, 0.05], vib: [0, 5, 1], double: 0.5 }), { gain: -15, rev: 0.3, hp: 200, pan: 0.15 });  // wordless kakegoe
  // ---- effects
  s.track('riser', inst.riser(), { gain: -13.5, rev: 0.2 });
  s.track('down', inst.riser({ from: 9000, to: 250, down: true, tone: 0, curve: 1.5 }), { gain: -11, rev: 0.25 });
  s.track('impact', inst.impact({ f: 37 }), { gain: -8, rev: 0.3 });
  s.track('revcrash', inst.reverse(inst.crash({ len: 3 })), { gain: -11, rev: 0.2 });

  const sanSanNana = (b, bar) => b.hits('tebyo', 'xxx.xxx.xxxxxxX.', { bars: [bar, bar + 2], step: 0.5 });   // 3·3·7, two bars
  const shout = (b, beat, p = 'a4') => b.notes('yell', `${p}:.25 _:.25 d5:.5`, { at: beat, gate: 0.8 });       // "ha — sore!"

  // ======================================================================================== intro (8 bars)
  s.section('intro', { bars: 8, label: 'intro', energy: 0.3 }, (b) => {
    b.hit('revcrash', 1.5, { dur: 2.5 });
    b.chords('pad', P_INTRO).auto('pad', 'cut', [[0, -2.5], [32, 0]]).auto('pad', 'gain', [[0, -12], [6, 0]]);
    b.notes('koto', 'd5:1.5 f5:.5 g5:1 f5:1 | e5:1.5 d5:.5 c5:1 a4:1 |', { at: 4, lead: true });
    b.notes('koto', 'c5:1.5 d5:.5 e5:1 g5:.5 e5:.5 | d5:2 a4:1 c5:1 |', { at: 12, lead: true });
    b.notes('koto', 'd5:1.5 f5:.5 g5:1 a5:1 | g5:1.5 a5:.5 g5:1 e5:1 | d5:1 e5:1 g5:1 a5:1 |', { at: 20, lead: true });
    b.hits('ka', '....x.......x...', { bars: [1, 4] });
    b.hits('taiko', 'X.......X.x.....', { bars: [2, 4], pitch: ['d2', 'd2', 'a2'] });
    b.hits('taiko', 'X.....x.X.x.x.xx', { bars: [4, 7], pitch: ['d2', 'a2', 'd2', 'd2', 'a2', 'a2', 'd2'] }).hits('ka', '....x.......x...', { bars: [4, 7] });
    b.hits('shaker', 'o.xoo.xo', { bars: [4, 8] });
    sanSanNana(b, 6);
    b.hits('taiko', 'X...X...X.X.XXXX', { bars: [7, 8], pitch: ['d2', 'd2', 'a2', 'a2', 'g2', 'f2', 'd2', 'd2'] });
    b.notes('sub', 'R:4 |', { at: 16, rep: 4, prog: P_INTRO, fold: 28, gate: 0.97, vel: 0.8 });
    shout(b, 30.5);
    b.hit('riser', 24, { dur: 8, vel: 0.7 });
  });

  // ======================================================================================== verse (8 bars) — don-don-ka
  s.section('verse', { bars: 8, label: 'verse', energy: 0.55 }, (b) => {
    b.hit('crash', 0, { vel: 0.8 }).hit('down', 0, { dur: 4, vel: 0.6 });
    b.hits('kick', 'X.....x.........').hits('taiko', '........X.X.....', { bars: [0, 7], pitch: ['d2', 'a2'] }).hits('ka', '....x.......x...');
    b.hits('shaker', 'o.xoo.xo').hits('chh', '..x...x...x...x.', { bars: [4, 8] });
    b.hits('taiko', '........X.X.XXXX', { bars: [7, 8], pitch: ['d2', 'a2', 'g2', 'f2', 'd2', 'd2'] });
    b.notes('sub', 'R:3 F:1 |', { rep: 8, prog: P_VERSE, fold: 28, gate: 0.95 });
    b.notes('shami', SHAMI, { rep: 8, prog: P_VERSE, fold: 50 });
    b.chords('pad', P_VERSE).auto('pad', 'cut', [[0, -0.5]]);
    b.notes('shaku', VERSE, { lead: true });
    shout(b, 14.5); shout(b, 30.5, 'g4');
  });

  // ======================================================================================== build (8 bars)
  s.section('build', { bars: 8, label: 'build', energy: 0.7 }, (b) => {
    b.hits('kick', 'X...X...X...X...', { bars: [0, 7] }).hits('clap', '....X.......X...', { bars: [0, 4] });
    b.hits('taiko', '..X.......X.....', { bars: [0, 4], pitch: ['d2', 'a2'] });
    sanSanNana(b, 2);
    b.hits('snare', 'x...x...x...x...', { bars: [4, 5] }).hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [5, 6] });
    b.hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [6, 7] }).hits('snare', 'xxxxxxxxxxxX....', { bars: [7, 8] });
    b.auto('snare', 'gain', [[16, -6], [28, 3]]);
    b.hits('taiko', 'X.X.X.X.X.X.X.X.', { bars: [6, 7], pitch: ['d2', 'a2'] });
    b.hits('chh', 'x.x.x.x.x.x.x.x.', { bars: [0, 7] }).hits('shaker', 'x.xox.xo', { bars: [0, 7] });
    b.notes('sub', 'R:4 |', { rep: 7, prog: P_BUILD, fold: 28, gate: 0.97 });
    b.notes('bass', 'R:.5 R R R R R R R |', { rep: 7, prog: P_BUILD, fold: 40 }).auto('bass', 'cut', [[0, -2], [28, 1]]);
    b.chords('stab', 'Bb C Dm Dm Bb C Asus4 A:3', { rep: 1, rhythm: 'x.x.x.x.', dur: 0.3 }).auto('stab', 'cut', [[0, -3], [30, 1]]);
    b.chords('pad', 'Bb C Dm Dm Bb C Asus4 A:3', { rep: 1 }).auto('pad', 'cut', [[0, 0], [30, 1.5]]);
    b.arp('koto', P_BUILD, { bars: [0, 6], rate: 0.5, pattern: [0, 1, 2, 3, 2, 1], octaves: 2, oct: 4, vel: 0.6 });
    b.notes('vox', BUILD_VOX, { lead: true, vel: 0.85 });
    b.hit('riser', 0, { dur: 31 }).hit('revcrash', 30, { dur: 2 });
  });

  // ======================================================================================== chorus (16 bars)
  const chorus = (b, final) => {
    const prog = final ? P_CH_E : P_CH, tr = final ? 2 : 0;
    b.hit('crash', 0).hit('impact', 0).hit('crash', 32, { vel: 0.8 });
    b.auto('snare', 'gain', [[0, 0]]);
    b.hits('kick', 'X...X...X...X...').hits('clap', '....X.......X...');
    b.hits('taiko', '..X.......X.....', { bars: [0, 15], pitch: final ? ['e2', 'b2'] : ['d2', 'a2'], vel: 0.85 });
    b.hits('chh', 'x.xxx.xxx.xxx.xx', { vel: 0.8 }).hits('ohh', '......x.......x.');
    b.hits('ka', '...x.......x....', { bars: [8, 16] });
    sanSanNana(b, 6); sanSanNana(b, 14);
    b.hits('taiko', '........X.X.XXXX', { bars: [15, 16], pitch: final ? ['e2', 'b2', 'a2', 'g2', 'e2', 'e2'] : ['d2', 'a2', 'g2', 'f2', 'd2', 'd2'] });
    b.notes('sub', 'R:3 F:1 |', { rep: 16, prog, fold: 28, gate: 0.95 });
    b.notes('bass', "_:.5 R:.5 _:.5 R:.5 _:.5 R':.5 F:.5 R:.5 |", { rep: 16, prog, fold: 40 }).auto('bass', 'cut', [[0, 0]]);
    b.chords('stab', prog, { rhythm: '..x...x...x...x.', dur: 0.32 }).auto('stab', 'cut', [[0, 0]]);
    b.chords('pad', prog).auto('pad', 'cut', [[0, 0.5]]);
    b.chords('saws', prog, { at: final ? 0 : 32, oct: 5 });
    b.notes('koto', KOTO_RIFF, { rep: 16, prog, fold: 62, vel: 0.7 });
    b.notes('vox', HOOK, { lead: true, transpose: tr });
    if (final) b.notes('lead', HOOK, { transpose: tr, vel: 0.7 });
    b.notes('shaku', COUNTER, { at: final ? 0 : 32, rep: final ? 2 : 1, transpose: tr, vel: 0.7 });
    shout(b, 30.5, final ? 'b4' : 'a4');
  };
  s.section('chorus', { bars: 16, label: 'chorus', energy: 1 }, (b) => chorus(b, false));

  // ======================================================================================== break (8 bars) — koto and shakuhachi
  s.section('break', { bars: 8, label: 'break', energy: 0.3 }, (b) => {
    b.hit('crash', 0, { vel: 0.7 }).hit('down', 0, { dur: 8 });
    b.chords('pad', P_BREAK).auto('pad', 'cut', [[0, -1.2], [32, 0]]).auto('pad', 'gain', [[0, -2]]);
    b.notes('sub', 'R:4 |', { rep: 8, prog: P_BREAK, fold: 28, gate: 0.97, vel: 0.7 });
    b.arp('koto', P_BREAK, { rate: 0.5, pattern: [0, 2, 1, 3, 2, 1], octaves: 2, oct: 5, vel: 0.6, gate: 1 });
    b.notes('shaku', BREAK_FL, { lead: true });
    b.hits('ka', '....x.......x...', { bars: [4, 8] }).hits('taiko', 'X...............', { bars: [4, 8], pitch: 'd2', vel: 0.7 });
  });

  // ======================================================================================== second build (4 bars) — up a step
  s.section('build2', { bars: 4, label: 'build', energy: 0.65 }, (b) => {
    b.hits('kick', 'X...X...X...X...', { bars: [0, 3] });
    b.hits('snare', 'x...x...x...x...', { bars: [0, 1] }).hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [1, 2] });
    b.hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [2, 3] }).hits('snare', 'xxxxxxxX........', { bars: [3, 4] });
    b.auto('snare', 'gain', [[0, -5], [12, 3]]);
    b.hits('taiko', 'X...X...X.X.X.X.', { bars: [0, 2], pitch: ['c2', 'd2'] }).hits('shaker', 'x.xox.xo', { bars: [0, 3] });
    b.notes('sub', 'R:4 |', { rep: 3, prog: P_BUILD2, fold: 28, gate: 0.97 });
    b.notes('bass', 'R:.5 R R R R R R R |', { rep: 3, prog: P_BUILD2, fold: 40 }).auto('bass', 'cut', [[0, -2], [12, 1]]);
    b.chords('stab', 'C D B B:2', { rep: 1, rhythm: 'x.x.x.x.', dur: 0.3 }).auto('stab', 'cut', [[0, -3], [14, 1]]);
    b.chords('pad', 'C D B B:2', { rep: 1 }).auto('pad', 'cut', [[0, 0], [14, 1.5]]).auto('pad', 'gain', [[0, 0]]);
    b.notes('vox', BUILD2_VOX, { lead: true, vel: 0.85 });
    b.hit('riser', 0, { dur: 14 }).hit('revcrash', 14, { dur: 2 });
  });

  s.section('final', { bars: 16, label: 'chorus', energy: 1 }, (b) => chorus(b, true));

  // ======================================================================================== outro (4 bars + ring-out)
  s.section('outro', { bars: 4, label: 'outro', energy: 0.25 }, (b) => {
    b.hit('crash', 0).hit('impact', 0).hit('down', 0, { dur: 8, vel: 0.6 });
    b.hits('taiko', 'X.X.....', { bars: [0, 1], pitch: ['e2', 'e2'] }).hits('ka', '....x...', { bars: [0, 1] });
    b.hits('taiko', 'X...............', { bars: [2, 3], pitch: 'e2', vel: 0.7 });
    b.chords('pad', 'Em:16', { gate: 1 }).auto('pad', 'cut', [[0, 0.5], [16, -1.5]]);
    b.notes('sub', 'e1:8', { gate: 0.97 });
    b.notes('vox', 'b5:4~ a5:2~ e5:5', { lead: true });
    b.notes('koto', 'e5:1.5 g5:.5 a5:1 g5:1 | e3+b3+e4+g4+b4+e5:4', { at: 8, vel: 0.8, gate: 1 });
  });
  return s;
}
