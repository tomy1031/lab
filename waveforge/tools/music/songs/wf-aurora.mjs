// tools/music/songs/wf-aurora.mjs — 「Aurora Veil」: uplifting melodic trance, 138 BPM, B minor.
// intro 8 · verse 16 · build 8 · drop 16 · break 12 · build 4 · final chorus 16 · outro 4 (+ ring-out) = 84 bars.
// vi–IV–I–V (Bm G D A) with suspensions; the supersaw lead carries the drop hook (a rising 3-3-2 figure that peaks on E6
// in its last phrase), a plucked arpeggio carries the verses, and the vocal lead is the "voice" of the build and breakdown.
import { Song, inst } from '../engine.mjs';

const P_INTRO = 'Bm G D A', P_VERSE = 'Bm G D Asus4:2 A:2 Bm G Em F#sus4:2 F#:2';
const P_BUILD = 'G A Bm Bm G A F#sus4 F#:3', P_DROP = 'Bm G D Asus4:2 A:2 Bm G Em F#sus4:2 F#7:2';
const P_BREAK = 'G A Bm Bm G A D F#m Em G Asus4 A', P_BUILD2 = 'G A F#sus4 F#:3';

// the hook: eight bars of question (ends on the leading tone A#), eight of answer that climbs to E6
const H_A = 'f#5:.75 d5:.75 f#5:.5 b5:1.5~ a5:.5 | g5:.75 d5:.75 g5:.5 b5:1~ a5:1 | f#5:.75 d5:.75 f#5:.5 a5:1~ f#5:1 | e5:3~ c#5:1 | ';
const H1 = H_A + 'f#5:.75 d5:.75 f#5:.5 b5:1.5~ a5:.5 | g5:.75 d5:.75 g5:.5 b5:1~ d6:1 | g5:.75 e5:.75 g5:.5 b5:1~ a5:1 | a#5:3~ f#5:1 | ';
const H2 = H_A + 'f#5:.75 d5:.75 f#5:.5 b5:1.5~ c#6:.5 | d6:1.5~ c#6:.5~ b5:1~ d6:1 | e6:1.5~ d6:.5~ b5:1~ g5:1 | f#5:1~ a#5:1~ c#6:2 | ';
// the verse: lower, talkative, stepwise
const VERSE = 'b4:1 d5:1 c#5:.5 b4:.5 a4:1 | b4:1.5 d5:.5 g5:2 | f#5:1 e5:.5 d5:.5 e5:1 f#5:1 | e5:3 _:1 | '
  + 'b4:1 d5:1 c#5:.5 b4:.5 a4:1 | b4:1.5 d5:.5 g5:1 f#5:1 | e5:1 g5:.5 f#5:.5 e5:1 d5:1 | c#5:3 _:1 |';
const VERSE2_END = 'b4:1 d5:1 c#5:.5 b4:.5 a4:1 | b4:1.5 d5:.5 g5:1 a5:1 | b5:1 g5:.5 f#5:.5 e5:1 g5:1 | f#5:2~ c#5:1 _:1 |';
const BUILD_VOX = 'd5:4~ | e5:4~ | f#5:3 _:1 | f#5:2~ a5:2 | g5:4~ | a5:4~ | b5:4~ | a#5:3 _:1 |';
const BREAK_VOX = 'b4:2~ d5:2 | c#5:2~ e5:2 | f#5:3 _:1 | f#5:1.5~ e5:.5~ d5:2 | g5:2~ d5:2 | e5:2~ c#5:2 | d5:1~ f#5:1~ a5:2 | a5:2~ f#5:2 | '
  + 'g5:3~ e5:1 | d5:1~ g5:1~ b5:2 | a5:4~ | a5:1~ e5:2 _:1 |';
const BUILD2_VOX = 'b4:2~ d5:2 | c#5:2~ e5:2 | f#5:2~ b5:2 | a#5:3 _:1 |';
const COUNTER = 'd5:4~ | d5:2~ b4:2 | a4:4~ | a4:2~ c#5:2 | d5:4~ | d5:2~ e5:2 | e5:2~ g5:2 | f#5:2~ e5:2 |';
const ROLL = '_:.25 R R R _ R R R _ R R R _ R R R |';                 // the rolling bass: three 16ths after every kick
const OFFB = '_:.5 R _ R _ R _ R |';                                  // the off-beat bass of the verse

export default function build() {
  const s = new Song({ id: 'wf-aurora', title: 'Aurora Veil', genre: 'メロディック・トランス', bpm: 138, key: 'b', scale: 'minor', seed: 23,
    env: 'aurora', hue: 150, t0: 0.1, tail: 3.4 });
  s.setFx({ reverb: { time: 3.4, damp: 0.35, predelay: 0.03 }, delay: { beats: 0.75, feedback: 0.45 } });

  // ---- drums
  s.track('kick', inst.kick({ f: 58, decay: 0.16, click: 0.6 }), { gain: -6, gt: 'kick', sidechain: true });
  s.track('snare', inst.snare({ snap: 0.9 }), { gain: -8.5, gt: 'snare', rev: 0.16 });
  s.track('clap', inst.clap(), { gain: -8.5, gt: 'snare', rev: 0.22 });
  s.track('chh', inst.hat(), { gain: -16, gt: 'hat', pan: 0.2, choke: 'hh' });
  s.track('ohh', inst.hat({ decay: 0.15, len: 0.45 }), { gain: -15, gt: 'hat', pan: 0.2, choke: 'hh' });
  s.track('ride', inst.hat({ bp: 6500, hp: 4200, decay: 0.35, len: 0.9, bell: 0.3 }), { gain: -19, gt: 'hat', pan: -0.35 });
  s.track('shaker', inst.shaker(), { gain: -18.5, gt: 'hat', pan: -0.4 });
  s.track('rim', inst.rim(), { gain: -14, gt: 'perc', pan: 0.35, rev: 0.25 });
  s.track('tom', inst.tom(), { gain: -9, gt: 'perc', rev: 0.15 });
  s.track('crash', inst.crash(), { gain: -12, gt: 'perc', rev: 0.3 });
  // ---- bass: one mono voice, saw an octave above a sine sub, kept off the kick by the pattern and the sidechain
  s.track('bass', inst.synth({ mono: true, wave: 'saw', sub: 1, cutoff: 420, envAmt: 2.2, res: 0.2, poles: 4, keytrack: 0.2,
    filt: [0.002, 0.09, 0.25, 0.05], amp: [0.002, 0.08, 0.75, 0.04], drive: 0.4 }), { gain: -9.5, duck: 0.8, eq: [['peak', 300, 1, -3]] });
  // ---- harmony
  s.track('saws', inst.synth({ unison: 7, detune: 32, spread: 1, cutoff: 5000, envAmt: 0.6, filt: [0.05, 0.6, 0.7, 0.3], amp: [0.02, 0.3, 0.85, 0.3] }),
    { gain: -14.5, duck: 0.85, hp: 250, rev: 0.35, chorus: true, eq: [['peak', 350, 1, -3]] });
  s.track('stab', inst.synth({ unison: 7, detune: 30, spread: 0.9, cutoff: 5500, envAmt: 1.2, filt: [0.002, 0.2, 0.3, 0.1], amp: [0.003, 0.14, 0.6, 0.1] }),
    { gain: -15, duck: 0.6, hp: 280, rev: 0.25, eq: [['peak', 350, 1, -3]] });
  s.track('pad', inst.synth({ unison: 5, detune: 22, spread: 0.8, cutoff: 1300, envAmt: 0.8, filt: [0.6, 1.2, 0.7, 0.8], amp: [0.4, 0.6, 0.85, 1.2] }),
    { gain: -17, duck: 0.55, hp: 220, rev: 0.5, chorus: true, eq: [['peak', 360, 1, -3]] });
  s.track('arp', inst.synth({ wave: 'saw', unison: 3, detune: 12, spread: 0.6, cutoff: 750, envAmt: 3.5, res: 0.2, filt: [0.001, 0.16, 0, 0.12], amp: [0.002, 0.22, 0, 0.12] }),
    { gain: -13.5, duck: 0.4, dly: 0.3, rev: 0.25, hp: 250 });
  s.track('bell', inst.fm({ ratio: 3.5, index: 1.4, indexDecay: 0.1, amp: [0.002, 0.6, 0, 0.4] }), { gain: -17, dly: 0.4, rev: 0.5, hp: 600, pan: 0.3 });
  // ---- melody
  s.track('lead', inst.synth({ mono: true, wave: 'saw', unison: 5, detune: 18, spread: 0.5, cutoff: 4200, envAmt: 1.3, res: 0.18,
    filt: [0.002, 0.25, 0.55, 0.2], amp: [0.004, 0.1, 0.85, 0.18], glide: 0.04, vib: [0.18, 5.6, 0.25], drive: 0.25 }),
    { gain: -9, duck: 0.25, dly: 0.28, rev: 0.3, hp: 220, eq: [['hs', 6000, 0.7, 1.5]] });
  s.track('vox', inst.vox({ vowels: 'aoae', double: 0.35, scoop: [2, 0.08] }), { gain: -12.5, duck: 0.15, rev: 0.45, dly: 0.24, chorus: { mix: 0.25 }, hp: 180, eq: [['peak', 3000, 1, 2]] });
  // ---- effects
  s.track('riser', inst.riser(), { gain: -13, rev: 0.25 });
  s.track('down', inst.riser({ from: 9000, to: 250, down: true, tone: 0, curve: 1.5 }), { gain: -11, rev: 0.3 });
  s.track('impact', inst.impact({ f: 46 }), { gain: -8, rev: 0.3 });
  s.track('revcrash', inst.reverse(inst.crash({ len: 3 })), { gain: -11, rev: 0.2 });

  // ======================================================================================== intro (8 bars)
  s.section('intro', { bars: 8, label: 'intro', energy: 0.3 }, (b) => {
    b.hit('revcrash', 1.5, { dur: 2.5 });
    b.chords('pad', P_INTRO).auto('pad', 'cut', [[0, -2.5], [32, 0]]).auto('pad', 'gain', [[0, -12], [6, 0]]);
    b.arp('bell', P_INTRO, { rate: 0.5, pattern: [0, 1, 2, 3, 2, 1], octaves: 2, oct: 5, vel: 0.6, gate: 0.5, bars: [1, 8] });
    b.hits('chh', 'x.o.x.o.x.o.x.o.', { bars: [1, 4] }).hits('rim', '............x...', { bars: [2, 4] });
    b.hits('kick', 'X...X...X...X...', { bars: [4, 8] }).hits('ohh', '..x...x...x...x.', { bars: [4, 8] });
    b.hits('chh', 'x..xx..xx..xx..x', { bars: [4, 8] }).hits('clap', '....X.......X...', { bars: [6, 8] });
    b.hits('snare', '............x.xx', { bars: [7, 8] }).auto('snare', 'gain', [[0, 0]]);
    b.arp('arp', P_INTRO, { bars: [4, 8], pattern: [0, 1, 2, 1, 3, 2, 1, 2], octaves: 2, oct: 4, accent: 'x.oxo.xo', pan: [-0.5, 0.5] });
    b.auto('arp', 'cut', [[16, -1.2], [32, 0]]);
    b.notes('bass', OFFB, { at: 24, rep: 2, prog: P_INTRO, fold: 43 });
    b.hit('riser', 24, { dur: 8, vel: 0.6 });
  });

  // ======================================================================================== verse (16 bars)
  s.section('verse', { bars: 16, label: 'verse', energy: 0.55 }, (b) => {
    b.hit('crash', 0).hit('down', 0, { dur: 4, vel: 0.7 }).hit('crash', 32, { vel: 0.7 });
    b.hits('kick', 'X...X...X...X...').hits('clap', '....X.......X...', { vel: 0.85 });
    b.hits('ohh', '..x...x...x...x.', { vel: 0.8 }).hits('chh', 'x...x...x...x...', { bars: [0, 8] }).hits('chh', 'x..xx..xx..xx..x', { bars: [8, 16] });
    b.hits('shaker', 'o.xoo.xo', { bars: [8, 16] });
    for (const bar of [1, 3, 5, 9, 11, 13]) b.hits('rim', '..........x..x..', { bars: [bar, bar + 1] });
    b.hits('tom', '............x.xx', { bars: [7, 8], pitch: ['d3', 'b2', 'f#2'], pan: [-0.4, 0, 0.4] });
    b.hits('snare', '........x.x.xxxx', { bars: [15, 16] });
    b.notes('bass', OFFB, { rep: 8, prog: P_VERSE, fold: 43, vel: 0.75 }).notes('bass', ROLL, { at: 32, rep: 8, prog: P_VERSE, fold: 43, vel: 0.75 });
    b.auto('bass', 'cut', [[0, -0.6]]);
    b.arp('arp', P_VERSE, { pattern: [0, 1, 2, 1, 3, 2, 1, 2], octaves: 2, oct: 4, accent: 'x.oxo.xo', pan: [-0.5, 0.5] });
    b.auto('arp', 'cut', [[0, 0], [64, 0.6]]);
    b.chords('pad', P_VERSE, { vel: 0.7 }).auto('pad', 'cut', [[0, 0]]);
    b.chords('stab', P_VERSE, { at: 32, rhythm: '..x...x...x...x.', dur: 0.3, vel: 0.6 }).auto('stab', 'cut', [[0, -1.5]]);
    b.notes('lead', VERSE, { lead: true, vel: 0.75 }).auto('lead', 'cut', [[0, -1.3], [64, -0.6]]);
    b.notes('lead', VERSE.split('|').slice(0, 4).join('|') + '| ' + VERSE2_END, { at: 32, lead: true, vel: 0.8 });
  });

  // ======================================================================================== build (8 bars)
  s.section('build', { bars: 8, label: 'build', energy: 0.7 }, (b) => {
    b.hits('kick', 'X...X...X...X...', { bars: [0, 7] }).hits('clap', '....X.......X...', { bars: [0, 4] });
    b.hits('snare', 'x...x...x...x...', { bars: [0, 4] }).hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [4, 6] });
    b.hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [6, 7] }).hits('snare', 'xxxxxxxxxxxX....', { bars: [7, 8] });
    b.auto('snare', 'gain', [[0, -6], [28, 3]]);
    b.hits('ohh', '..x...x...x...x.', { bars: [0, 6] }).hits('shaker', 'x.xox.xo', { bars: [0, 7] });
    b.notes('bass', ROLL, { rep: 7, prog: P_BUILD, fold: 43 }).auto('bass', 'cut', [[0, -1.5], [28, 0.8]]);
    b.chords('saws', P_BUILD, { rep: 1 }).auto('saws', 'cut', [[0, -3], [30, 0.5]]);
    b.chords('pad', P_BUILD, { rep: 1 }).auto('pad', 'cut', [[0, 0], [30, 1.5]]);
    b.arp('arp', P_BUILD, { bars: [0, 7], pattern: [0, 1, 2, 1, 3, 2, 1, 2], octaves: 2, oct: 4, accent: 'x.oxo.xo', pan: [-0.5, 0.5] });
    b.auto('arp', 'cut', [[0, 0], [28, 1.5]]);
    b.notes('vox', BUILD_VOX, { lead: true, vel: 0.85 });
    b.hit('riser', 0, { dur: 31 }).hit('revcrash', 30, { dur: 2 });
  });

  // ======================================================================================== drop / final chorus (16 bars)
  const chorus = (b, final) => {
    b.hit('crash', 0).hit('impact', 0).hit('crash', 32, { vel: 0.85 });
    if (final) b.hit('crash', 16, { vel: 0.7 }).hit('crash', 48, { vel: 0.7 });
    b.auto('snare', 'gain', [[0, 0]]);
    b.hits('kick', 'X...X...X...X...').hits('clap', '....X.......X...').hits('snare', '....X.......X...');
    b.hits('chh', 'x..xx..xx..xx..x').hits('ohh', '..X...X...X...X.');
    b.hits('shaker', 'o.xoo.xo').hits('ride', 'x...x...x...x...', { bars: [final ? 0 : 8, 16] });
    b.hits('tom', '........x.x.x.xx', { bars: [7, 8], pitch: ['e3', 'e3', 'b2', 'b2', 'f#2'], pan: [-0.4, -0.4, 0, 0, 0.4] });
    b.hits('snare', '..........X.XXXX', { bars: [15, 16] });
    b.notes('bass', ROLL, { rep: 16, prog: P_DROP, fold: 43 }).auto('bass', 'cut', [[0, 0.3]]);
    b.chords('saws', P_DROP).auto('saws', 'cut', [[0, 0]]);
    b.chords('stab', P_DROP, { rhythm: '..x...x...x...x.', dur: 0.3, oct: 5 }).auto('stab', 'cut', [[0, 0]]);
    b.chords('pad', P_DROP).auto('pad', 'cut', [[0, 0.5]]);
    b.arp('arp', P_DROP, { pattern: [0, 1, 2, 1, 3, 2, 1, 2], octaves: 2, oct: 5, accent: 'x.oxo.xo', pan: [-0.6, 0.6] });
    b.auto('arp', 'cut', [[0, 0.8]]);
    b.notes('lead', H1 + H2, { lead: true }).auto('lead', 'cut', [[0, 0]]);
    if (final) b.notes('vox', COUNTER, { rep: 2, vel: 0.8 });
  };
  s.section('drop', { bars: 16, label: 'drop', energy: 1 }, (b) => chorus(b, false));

  // ======================================================================================== break (12 bars)
  s.section('break', { bars: 12, label: 'break', energy: 0.3 }, (b) => {
    b.hit('crash', 0, { vel: 0.8 }).hit('down', 0, { dur: 8 });
    b.chords('pad', P_BREAK, { vel: 0.85 }).auto('pad', 'cut', [[0, -1], [48, 0.3]]);
    b.notes('bass', 'R:4 |', { at: 16, rep: 8, prog: P_BREAK, fold: 43, gate: 0.97, vel: 0.6 }).auto('bass', 'cut', [[0, -1.5]]);
    b.arp('bell', P_BREAK, { rate: 0.5, pattern: [0, 1, 2, 3, 2, 1], octaves: 2, oct: 5, vel: 0.55, gate: 0.5 });
    b.notes('vox', BREAK_VOX, { lead: true });
    b.hits('shaker', 'x.o.', { bars: [4, 12], vel: 0.8 }).hits('rim', '....x.......x...', { bars: [4, 12] });
    b.hits('kick', 'X.......X.......', { bars: [8, 12] });
  });

  // ======================================================================================== second build (4 bars)
  s.section('build2', { bars: 4, label: 'build', energy: 0.65 }, (b) => {
    b.hits('kick', 'X...X...X...X...', { bars: [0, 3] });
    b.hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [0, 2] }).hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [2, 3] }).hits('snare', 'xxxxxxxX........', { bars: [3, 4] });
    b.auto('snare', 'gain', [[0, -5], [12, 3]]);
    b.hits('shaker', 'x.xox.xo', { bars: [0, 3] });
    b.notes('bass', ROLL, { rep: 3, prog: P_BUILD2, fold: 43 }).auto('bass', 'cut', [[0, -1.5], [12, 0.8]]);
    b.chords('saws', P_BUILD2, { rep: 1 }).auto('saws', 'cut', [[0, -2], [14, 0.5]]);
    b.chords('pad', P_BUILD2, { rep: 1 });
    b.arp('arp', P_BUILD2, { bars: [0, 3], pattern: [0, 1, 2, 1, 3, 2, 1, 2], octaves: 2, oct: 4, accent: 'x.oxo.xo', pan: [-0.5, 0.5] });
    b.auto('arp', 'cut', [[0, 0], [12, 1.5]]);
    b.notes('vox', BUILD2_VOX, { lead: true, vel: 0.85 });
    b.hit('riser', 0, { dur: 14 }).hit('revcrash', 14, { dur: 2 });
  });

  s.section('chorus', { bars: 16, label: 'chorus', energy: 1 }, (b) => chorus(b, true));

  // ======================================================================================== outro (4 bars + ring-out)
  s.section('outro', { bars: 4, label: 'outro', energy: 0.25 }, (b) => {
    b.hit('crash', 0).hit('impact', 0).hit('down', 0, { dur: 8, vel: 0.7 });
    b.hits('kick', 'X...............', { bars: [0, 1] }).hits('kick', 'X...............', { bars: [2, 3] });
    b.hits('ohh', '..x...x...x...x.', { bars: [0, 2] }).auto('ohh', 'gain', [[0, 0], [8, -10]]);
    b.chords('pad', 'Bm:16', { gate: 1 }).auto('pad', 'cut', [[0, 0.5], [16, -1.5]]);
    b.chords('saws', 'Bm:8', { gate: 1, vel: 0.55, oct: 5 }).auto('saws', 'cut', [[0, 0], [8, -2]]);
    b.notes('bass', 'b2:8', { gate: 0.97 });
    b.arp('bell', 'Bm:16', { rate: 0.5, pattern: [0, 1, 2, 3, 2, 1], octaves: 2, oct: 5, vel: 0.5, gate: 0.5 });
    b.notes('vox', 'f#5:3~ d5:3~ b4:9', { lead: true });
  });
  return s;
}
