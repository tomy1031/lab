// tools/music/songs/wf-ignition.mjs — 「Ignition」, the flagship song: electro house / complextro, 128 BPM, A minor.
// intro 8 · verse 8 · build 8 · drop 16 · break 12 · build 4 · final chorus 16 · outro 4 (+ ring-out) = 76 bars, 2:26.
// The hook (a 3-3-2 figure: mi mi re do la) is hinted by the koto in the intro, played by the synth lead in the drop
// and sung by the vocal lead in the final chorus; the break is one long vocal melody over IV–V–iii–vi.
import { Song, inst } from '../engine.mjs';

const P_INTRO = 'Am F C G', P_VERSE = 'Am Am F G Am Am F E', P_BUILD = 'F G Am Am F G E E';
const P_DROP = 'Am F C G Am F Dm E', P_BREAK = 'F G Em Am F G Am Am F G Em Am', P_BUILD2 = 'F G E E';

// The hook, eight bars each. A note without ~ is detached; ~ slurs into the next one (glide on the leads).
const H1 = 'e5:.75 e5:.75~ d5:.5~ c5:1~ a4:1 | c5:.75 c5:.75~ d5:.5~ c5:1~ a4:1 | e5:.75 e5:.75~ g5:.5~ e5:1~ d5:1 | d5:.75 d5:.75~ e5:.5~ d5:1.5~ b4:.5 | ';
const H2 = 'e5:.75 e5:.75~ d5:.5~ c5:1~ a4:1 | c5:.75 c5:.75~ d5:.5~ f5:1~ e5:1 | f5:.75 f5:.75~ e5:.5~ d5:1~ f5:1 | e5:1.5~ g#5:1.5~ e5:1 | ';
const H3 = 'e5:.75 e5:.75~ d5:.5~ c5:1~ a4:.5~ c5:.5 | c5:.75 c5:.75~ d5:.5~ c5:1~ a4:1 | e5:.75 e5:.75~ g5:.5~ e5:1~ g5:1 | a5:.75~ g5:.75~ e5:.5~ d5:1.5~ b4:.5 | ';
const H4 = 'a5:.75 a5:.75~ g5:.5~ e5:1~ c5:1 | a5:.75 a5:.75~ g5:.5~ f5:1~ c5:1 | f5:.75 f5:.75~ e5:.5~ d5:1~ f5:1 | e5:1~ g#5:1~ b5:2 | ';
const VERSE = 'a4:1 c5:.5 e5:1 d5:.5 c5:1 | b4:.5 c5:.5 a4:2 _:1 | a4:1 c5:.5 f5:1 e5:.5 c5:1 | d5:.5 e5:.5 d5:2 _:1 | '
  + 'a4:1 c5:.5 e5:1 d5:.5 c5:1 | e5:.5 g5:.5 e5:2 _:1 | f5:1 e5:.5 c5:1 a4:.5 c5:1 | b4:1.5 g#4:1.5 _:1 |';
const BUILD_VOX = 'a4:4~ | b4:4~ | c5:4~ | e5:3 _:1 | f5:4~ | g5:4~ | g#5:4~ | g#5:2~ b5:1 _:1 |';
const BREAK_VOX = 'c5:2~ a4:1~ c5:1 | d5:3~ b4:1 | e5:2~ g5:1~ e5:1 | e5:1~ d5:1~ c5:2 | a5:2~ g5:1~ f5:1 | g5:2~ d5:2 | e5:3~ c5:1 | a4:3 _:1 | '
  + 'c5:1~ d5:1~ e5:1~ f5:1 | g5:3~ f5:.5~ g5:.5 | g5:2~ e5:1~ b4:1 | c5:1~ b4:1~ a4:2 |';
const BUILD2_VOX = 'a4:2~ c5:2 | b4:2~ d5:2 | e5:2~ g#5:2~ | b5:2 _:2 |';
const COUNTER = 'c6:4~ | a5:4~ | g5:4~ | b5:2~ d6:2 | c6:4~ | a5:4~ | a5:2~ f5:2~ | g#5:2~ b5:2 |';
// the sub walks: three beats on the root, then a chord tone that steps into the next root (Am/G → F/A → C/A → G/B → …, E/G# → Am)
const SUB_DROP = 'a1:3 g1:1 | f1:3 a1:1 | c2:3 a1:1 | g1:3 b1:1 | a1:3 g1:1 | f1:3 c2:1 | d2:3 f1:1 | e1:3 g#1:1 |';
const BASS_DROP = "R:.5 R:.25 R:.25 _:.5 R':.5 R:.25 R:.25 _:.5 F:.5 R':.25 R:.25 |";
const TALK_DROP = "_:1 T':.25 R':.25 _:1 R':.25 F:.25 _:1 |";

export default function build() {
  const s = new Song({ id: 'wf-ignition', title: 'Ignition', genre: 'エレクトロ・ハウス', bpm: 128, key: 'a', scale: 'minor', seed: 11,
    env: 'nebula', hue: 265, t0: 0.1, tail: 3.4 });
  s.setFx({ reverb: { time: 2.4, damp: 0.45 }, delay: { beats: 0.75, feedback: 0.42 } });

  // ---- drums: crisp and unambiguous — they become the notes of the game
  s.track('kick', inst.kick({ f: 55, decay: 0.15, click: 0.6 }), { gain: -6, gt: 'kick', sidechain: true });
  s.track('snare', inst.snare({ snap: 0.9 }), { gain: -8, gt: 'snare', rev: 0.14 });
  s.track('clap', inst.clap(), { gain: -8.5, gt: 'snare', rev: 0.22 });
  s.track('chh', inst.hat(), { gain: -15, gt: 'hat', pan: 0.2, choke: 'hh' });
  s.track('ohh', inst.hat({ decay: 0.15, len: 0.45 }), { gain: -15.5, gt: 'hat', pan: 0.25, choke: 'hh' });
  s.track('ride', inst.hat({ bp: 6500, hp: 4200, decay: 0.35, len: 0.9, bell: 0.3 }), { gain: -19, gt: 'hat', pan: -0.35 });
  s.track('shaker', inst.shaker(), { gain: -18, gt: 'hat', pan: -0.4 });
  s.track('rim', inst.rim(), { gain: -13, gt: 'perc', pan: 0.35, rev: 0.25 });
  s.track('tom', inst.tom(), { gain: -8.5, gt: 'perc', rev: 0.15 });
  s.track('crash', inst.crash(), { gain: -12, gt: 'perc', rev: 0.3 });
  // ---- bass: a sine sub (mono, hard sidechain) under two mid-bass voices that take turns (the complextro cut-up)
  s.track('sub', inst.synth({ mono: true, wave: 'sine', keytrack: 0, cutoff: 800, amp: [0.006, 0.1, 1, 0.07], glide: 0.03 }), { gain: -6.5, duck: 0.95 });
  s.track('bass', inst.synth({ mono: true, wave: 'saw', unison: 3, detune: 16, spread: 0, cutoff: 340, envAmt: 3, res: 0.3, poles: 4, keytrack: 0.2,
    filt: [0.002, 0.15, 0.2, 0.08], amp: [0.003, 0.08, 0.9, 0.05], drive: 0.6 }), { gain: -8, duck: 0.85, hp: 70, eq: [['peak', 300, 1, -3]] });
  s.track('talk', inst.synth({ mono: true, wave: 'square', pw: 0.3, ftype: 'bp', cutoff: 700, envAmt: 2.4, res: 0.55, keytrack: 0.3,
    filt: [0.002, 0.11, 0.1, 0.06], amp: [0.003, 0.06, 0.8, 0.04], drive: 0.5 }), { gain: -4, duck: 0.6, hp: 120 });
  // ---- harmony
  s.track('stab', inst.synth({ unison: 7, detune: 34, spread: 0.9, cutoff: 6000, envAmt: 1.4, res: 0.1, filt: [0.002, 0.22, 0.35, 0.12], amp: [0.003, 0.14, 0.7, 0.1] }),
    { gain: -12, duck: 0.6, hp: 230, rev: 0.25, chorus: { mix: 0.3 }, eq: [['peak', 350, 1, -3], ['hs', 7000, 0.7, 2]] });
  s.track('saws', inst.synth({ unison: 7, detune: 30, spread: 1, cutoff: 4500, envAmt: 0.6, filt: [0.05, 0.6, 0.7, 0.3], amp: [0.02, 0.3, 0.85, 0.25] }),
    { gain: -15, duck: 0.85, hp: 250, rev: 0.3, chorus: true });
  s.track('pad', inst.synth({ unison: 5, detune: 22, spread: 0.8, cutoff: 1100, envAmt: 0.8, filt: [0.6, 1.2, 0.7, 0.8], amp: [0.3, 0.6, 0.85, 0.9] }),
    { gain: -17, duck: 0.55, hp: 200, rev: 0.45, chorus: true });
  s.track('arp', inst.fm({ ratio: 3, index: 1.5, indexDecay: 0.07, amp: [0.002, 0.16, 0, 0.08] }), { gain: -14, dly: 0.3, rev: 0.2, duck: 0.3, hp: 300 });
  // ---- melody
  s.track('lead', inst.synth({ mono: true, wave: 'saw', unison: 3, detune: 14, spread: 0.45, cutoff: 3800, envAmt: 1.5, res: 0.22,
    filt: [0.002, 0.2, 0.5, 0.15], amp: [0.004, 0.1, 0.85, 0.1], glide: 0.03, vib: [0.16, 5.8, 0.2], drive: 0.3 }), { gain: -8, duck: 0.25, dly: 0.26, rev: 0.2, hp: 200, eq: [['hs', 6000, 0.7, 2]] });
  s.track('koto', inst.pluck({ decay: 1.3, bright: 0.85, damp: 0.35, pick: 0.16, buzz: 0.08 }), { gain: -10, dly: 0.34, rev: 0.3, hp: 150 });
  s.track('vox', inst.vox({ vowels: 'aoae', double: 0.35 }), { gain: -12.5, duck: 0.15, rev: 0.38, dly: 0.22, chorus: { mix: 0.25 }, hp: 180, eq: [['peak', 3000, 1, 2]] });
  s.track('flute', inst.flute(), { gain: -10, rev: 0.45, dly: 0.2, hp: 250 });
  // ---- effects
  s.track('riser', inst.riser(), { gain: -13, rev: 0.2 });
  s.track('down', inst.riser({ from: 9000, to: 250, down: true, tone: 0, curve: 1.5 }), { gain: -10, rev: 0.25 });
  s.track('impact', inst.impact(), { gain: -8, rev: 0.3 });
  s.track('revcrash', inst.reverse(inst.crash({ len: 3 })), { gain: -11, rev: 0.2 });

  // ======================================================================================== intro (8 bars)
  s.section('intro', { bars: 8, label: 'intro', energy: 0.3 }, (b) => {
    b.hit('revcrash', 1.5, { dur: 2.5 });                                        // swells into bar 2, where the first notes are
    b.chords('pad', P_INTRO).auto('pad', 'cut', [[0, -2.5], [32, 0]]).auto('pad', 'gain', [[0, -12], [6, 0]]);
    b.hits('chh', 'x...x...x...x...', { bars: [1, 4] }).hits('rim', '............x...', { bars: [1, 4] });
    b.notes('koto', 'e5:.75 e5:.75 d5:.5 c5:1 a4:1', { at: 8, lead: true });      // the hook, one bar at a time
    b.notes('koto', 'c5:.75 c5:.75 d5:.5 c5:1 a4:1', { at: 16, lead: true });
    b.notes('koto', 'e5:.75 e5:.75 g5:.5 e5:1 d5:1 | d5:.75 d5:.75 e5:.5 d5:1.5 b4:.5', { at: 24, lead: true });
    b.hits('kick', 'X...X...X...X...', { bars: [4, 8] });
    b.hits('chh', 'x..xx..xx..xx..x', { bars: [4, 8] }).hits('ohh', '..x...x...x...x.', { bars: [6, 8] });
    b.hits('shaker', 'o.xoo.xo', { bars: [4, 8] }).hits('clap', '....X.......X...', { bars: [6, 8] });
    b.hits('snare', '............x.xx', { bars: [7, 8] }).auto('snare', 'gain', [[0, 0]]);
    b.notes('sub', 'R:4 |', { at: 16, rep: 4, prog: P_INTRO, fold: 28, gate: 0.97 });
    b.arp('arp', P_INTRO, { bars: [4, 8], pattern: [0, 2, 1, 2, 3, 2, 1, 2], octaves: 2, oct: 5, accent: 'x.oxo.xo', pan: [-0.6, 0.6] });
    b.hit('riser', 24, { dur: 8, vel: 0.7 });
  });

  // ======================================================================================== verse (8 bars)
  s.section('verse', { bars: 8, label: 'verse', energy: 0.55 }, (b) => {
    b.hit('crash', 0).hit('down', 0, { dur: 4, vel: 0.7 });
    b.hits('kick', 'X...X...X...X...').hits('clap', '....X.......X...');
    b.hits('chh', '..x...x...x...x.').hits('shaker', 'o.xoo.xo');
    b.hits('rim', '..........x..x..', { bars: [1, 2] }).hits('rim', '..........x..x..', { bars: [3, 4] }).hits('rim', '..........x..x..', { bars: [5, 6] });
    b.hits('tom', '............x.xx', { bars: [7, 8], pitch: ['c3', 'a2', 'f2'], pan: [-0.4, 0, 0.4] });
    b.notes('sub', 'R:4 |', { rep: 8, prog: P_VERSE, fold: 28, gate: 0.97 });
    b.notes('bass', "_:.5 R:.5 _ R _ R _ R' |", { rep: 8, prog: P_VERSE, fold: 40 }).auto('bass', 'cut', [[0, -0.8]]);
    b.chords('stab', P_VERSE, { rhythm: '..x...x...x...x.', dur: 0.3 }).auto('stab', 'cut', [[0, -1.6]]);
    b.chords('pad', P_VERSE).auto('pad', 'cut', [[0, 0]]);
    b.notes('koto', VERSE, { lead: true });
  });

  // ======================================================================================== build (8 bars)
  s.section('build', { bars: 8, label: 'build', energy: 0.7 }, (b) => {
    b.hits('kick', 'X...X...X...X...', { bars: [0, 7] }).hits('clap', '....X.......X...', { bars: [0, 4] });
    b.hits('snare', 'x...x...x...x...', { bars: [0, 4] }).hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [4, 6] });
    b.hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [6, 7] }).hits('snare', 'xxxxxxxxxxxX....', { bars: [7, 8] });
    b.auto('snare', 'gain', [[0, -6], [28, 3]]);
    b.hits('ohh', '..x...x...x...x.', { bars: [0, 6] }).hits('shaker', 'x.xox.xo', { bars: [0, 7] });
    b.notes('sub', 'R:4 |', { rep: 7, prog: P_BUILD, fold: 28, gate: 0.97 });
    b.notes('bass', 'R:.5 R R R R R R R |', { rep: 7, prog: P_BUILD, fold: 40 }).auto('bass', 'cut', [[0, -2], [28, 1]]);
    b.chords('stab', 'F G Am Am F G E E:3', { rep: 1, rhythm: 'x.x.x.x.', dur: 0.3 }).auto('stab', 'cut', [[0, -3], [30, 1.2]]);
    b.chords('pad', 'F G Am Am F G E E:3', { rep: 1 }).auto('pad', 'cut', [[0, 0], [30, 1.5]]);
    b.notes('vox', BUILD_VOX, { lead: true, vel: 0.85 });
    b.hit('riser', 0, { dur: 31 }).hit('revcrash', 30, { dur: 2 });
  });

  // ======================================================================================== drop / final chorus (16 bars)
  const chorus = (b, final) => {
    b.hit('crash', 0).hit('impact', 0).hit('crash', 32, { vel: 0.8 });
    b.auto('snare', 'gain', [[0, 0]]);
    if (final) b.hit('crash', 16, { vel: 0.7 }).hit('crash', 48, { vel: 0.7 });
    b.hits('kick', 'X...X...X...X...').hits('clap', '....X.......X...').hits('snare', '....X.......X...');
    b.hits('chh', 'x..xx..xx..xx..x').hits('ohh', '..X...X...X...X.');
    b.hits('shaker', 'o.xoo.xo', { bars: [8, 16] }).hits('ride', 'x...x...x...x...', { bars: [final ? 0 : 8, 16] });
    b.hits('tom', '........x.x.x.xx', { bars: [7, 8], pitch: ['d3', 'd3', 'a2', 'a2', 'f2'], pan: [-0.4, -0.4, 0, 0, 0.4] });
    b.hits('snare', '..........X.XXXX', { bars: [15, 16] });
    b.notes('sub', SUB_DROP, { rep: 2, gate: 0.97 });
    b.notes('bass', BASS_DROP, { rep: 16, prog: P_DROP, fold: 40 }).auto('bass', 'cut', [[0, 0]]);
    b.notes('talk', TALK_DROP, { rep: 16, prog: P_DROP, fold: 40 });
    b.chords('stab', P_DROP, { rhythm: 'X..x..x.X..x..x.', dur: 0.32 }).auto('stab', 'cut', [[0, 0]]);
    b.chords('saws', P_DROP, { at: final ? 0 : 32, oct: 5 });
    b.chords('pad', P_DROP).auto('pad', 'cut', [[0, 0.5]]);
    b.arp('arp', P_DROP, { pattern: [0, 2, 1, 2, 3, 2, 1, 2], octaves: 2, oct: 5, accent: 'x.oxo.xo', pan: [-0.6, 0.6] });
    if (final) {
      b.notes('vox', H1 + H2 + H3 + H4, { lead: true });                       // the hook, sung
      b.notes('lead', H1 + H2 + H3 + H4, { vel: 0.8 });
      b.notes('flute', COUNTER, { rep: 2 });
    } else {
      b.notes('lead', H1 + H2 + H3 + H2, { lead: true });
      b.notes('flute', COUNTER, { at: 32 });                                    // counter-melody the second time round
    }
  };
  s.section('drop', { bars: 16, label: 'drop', energy: 1 }, (b) => chorus(b, false));

  // ======================================================================================== break (12 bars)
  s.section('break', { bars: 12, label: 'break', energy: 0.3 }, (b) => {
    b.hit('crash', 0, { vel: 0.8 }).hit('down', 0, { dur: 8 });
    b.chords('pad', P_BREAK).auto('pad', 'cut', [[0, -1.2], [48, 0]]);
    b.notes('sub', 'R:4 |', { rep: 12, prog: P_BREAK, fold: 28, gate: 0.97, vel: 0.8 });
    b.arp('koto', P_BREAK, { rate: 0.5, pattern: [0, 2, 1, 3, 2, 1], octaves: 2, oct: 4, vel: 0.6, gate: 1 });
    b.notes('vox', BREAK_VOX, { lead: true });
    b.notes('flute', 'e5:.5~ g5:.5~ a5:1', { at: 14 }).notes('flute', 'c5:.5~ e5:.5~ a5:2', { at: 29 }).notes('flute', 'e5:1~ d5:1~ c5:2', { at: 44, vel: 0.8 });
    b.hits('shaker', 'x.o.', { bars: [4, 12] }).hits('rim', '....x.......x...', { bars: [4, 12] });
    b.hits('kick', 'X.........x.....', { bars: [8, 12] });
  });

  // ======================================================================================== second build (4 bars)
  s.section('build2', { bars: 4, label: 'build', energy: 0.65 }, (b) => {
    b.hits('kick', 'X...X...X...X...', { bars: [0, 3] });
    b.hits('snare', 'x...x...x...x...', { bars: [0, 1] }).hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [1, 2] });
    b.hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [2, 3] }).hits('snare', 'xxxxxxxX........', { bars: [3, 4] });
    b.auto('snare', 'gain', [[0, -5], [12, 3]]);
    b.hits('shaker', 'x.xox.xo', { bars: [0, 3] });
    b.notes('sub', 'R:4 |', { rep: 3, prog: P_BUILD2, fold: 28, gate: 0.97 });
    b.notes('bass', 'R:.5 R R R R R R R |', { rep: 3, prog: P_BUILD2, fold: 40 }).auto('bass', 'cut', [[0, -2], [12, 1]]);
    b.chords('stab', 'F G E E:2', { rep: 1, rhythm: 'x.x.x.x.', dur: 0.3 }).auto('stab', 'cut', [[0, -3], [14, 1.2]]);
    b.chords('pad', 'F G E E:2', { rep: 1 }).auto('pad', 'cut', [[0, 0], [14, 1.5]]);
    b.notes('vox', BUILD2_VOX, { lead: true, vel: 0.85 });
    b.hit('riser', 0, { dur: 14 }).hit('revcrash', 14, { dur: 2 });
  });

  s.section('chorus', { bars: 16, label: 'chorus', energy: 1 }, (b) => chorus(b, true));

  // ======================================================================================== outro (4 bars + ring-out)
  s.section('outro', { bars: 4, label: 'outro', energy: 0.25 }, (b) => {
    b.hit('crash', 0).hit('impact', 0).hit('down', 0, { dur: 8, vel: 0.7 });
    b.hits('kick', 'X...............', { bars: [0, 1] }).hits('kick', 'X...............', { bars: [2, 3] });
    b.hits('chh', 'x...x...x...x...', { bars: [0, 2] }).auto('chh', 'gain', [[0, 0], [8, -10]]);
    b.chords('pad', 'Am:16', { gate: 1 }).auto('pad', 'cut', [[0, 0.5], [16, -1.5]]);
    b.notes('sub', 'a1:8', { gate: 0.97 });
    b.notes('vox', 'a5:6~ e5:5', { lead: true });
    b.notes('koto', 'e5:.75 e5:.75 d5:.5 c5:1 a4:1 | a3+e4+a4+c5+e5:4', { at: 8, vel: 0.8, gate: 1 });
  });
  return s;
}
