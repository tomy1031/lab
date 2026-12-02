// tools/music/songs/wf-abyss.mjs — 「Abyssal Bloom」: liquid drum & bass, 172 BPM, E minor.
// intro 8 · verse 16 · build 8 · drop 16 · break 16 · build 4 · final chorus 16 · outro 8 (+ ring-out) = 92 bars.
// Two-bar chords (i9 – VImaj9 – iv9 – V7sus4 V7), a half-time melody over a two-step break: the flute sings the verse,
// the vocal lead the drop hook; the break is a lone flute, then a lone voice; the final chorus adds a flute counter-melody.
import { Song, inst } from '../engine.mjs';

const P_INTRO = 'Em9:8 Cmaj9:8 Am9:8 B7sus4:4 B7:4', P_VERSE = P_INTRO;
const P_BUILD = 'Am9:8 Cmaj9:8 D:8 B7sus4:4 B7:3', P_DROP = 'Cmaj9:8 D6:8 Bm7:8 Em9:8 Am9:8 D:8 B7sus4:4 B7:4 Em9:8';
const P_BREAK = 'Am9:8 Cmaj9:8 Gmaj7:8 B7sus4:4 B7:4', P_BUILD2 = 'D:8 B7:7', P_OUTRO = 'Cmaj9:8 Am9:8 Em9:16';

const VERSE_A = 'e5:1.5 g5:.5~ b5:2 | a5:1~ g5:1~ f#5:2 | e5:1.5 g5:.5~ b5:1~ a5:1 | g5:4 | c5:1.5 e5:.5~ g5:2 | f#5:1~ e5:1~ b4:2 | e5:2~ f#5:2 | d#5:3 _:1 |';
const VERSE_B = 'e5:1.5 g5:.5~ b5:2 | d6:1~ b5:1~ a5:2 | g5:1.5 e5:.5~ g5:1~ b5:1 | a5:2~ g5:2 | c5:1.5 e5:.5~ a5:2 | g5:1~ f#5:1~ e5:2 | f#5:2~ a5:2 | f#5:3 _:1 |';
// the hook: an eight-bar question that settles on E, an answer that climbs to B5 and comes home with a long E
const HOOK = 'g5:2~ e5:1~ g5:1 | b5:3 a5:1 | f#5:2~ d5:1~ f#5:1 | a5:3 f#5:1 | d5:2~ f#5:1~ a5:1 | b5:2~ a5:1~ f#5:1 | g5:3~ f#5:1~ | e5:3 _:1 | '
  + 'a5:2~ g5:1~ e5:1 | c5:3~ e5:1 | f#5:2~ a5:2 | b5:3~ a5:1 | b5:2~ a5:2 | f#5:2~ d#5:2 | e5:4~ | e5:3 _:1 |';
const COUNTER = 'e6:4~ | d6:2~ b5:2 | d6:4~ | b5:2~ a5:2 | b5:2~ d6:2 | f#6:2~ e6:2 | e6:4~ | d6:2~ b5:2 | '
  + 'c6:4~ | b5:2~ a5:2 | a5:2~ d6:2 | f#6:4 | e6:4 | d#6:4 | e6:4~ | e6:3 _:1 |';
const BUILD_FL = 'e5:4~ | e5:2~ g5:2 | g5:4~ | g5:2~ b5:2 | a5:4~ | a5:2~ f#5:2 | e5:4 | d#5:2 _:2 |';
const BREAK_FL = 'a4:2~ c5:2 | e5:4 | g5:2~ e5:1~ c5:1 | e5:4 | d5:2~ e5:2 | g5:4 | f#5:2~ e5:2 | d#5:3 _:1 |';
const BREAK_VOX = 'a5:2~ g5:1~ e5:1 | c5:4 | e5:2~ g5:2 | b5:4 | b5:2~ a5:1~ g5:1 | d5:4 | e5:2~ f#5:2 | d#5:3 _:1 |';
const BUILD2_VOX = 'd5:2~ f#5:2 | a5:4 | f#5:2~ a5:2 | b5:3 _:1 |';
// the sub rolls over two-bar chords: root, a glide up the fifth, the octave falling back
const SUB_V = "R:2.5 R:1~ F:.5 _:.5 R':1~ R:1.5 _:1 |";
const SUB_D = "R:1.5 R:1~ F:.5~ R':1 _:.5 S:.5~ R:2.5 _:.5 |";
const MID_D = "R:2.5 R:1.5 _:1 R:1 F:1 _:1 |";
const KICK = 'X.........X.....X.........X...x.', KICK_D = 'X.........X.....X.X.......X.....';
const SNARE = '....X..g.g..X.......X..g.g..X..g', HAT_V = 'x.o.x.oox.o.x.o.', HAT_D = 'x.oxx.ogx.oxx.og';

export default function build() {
  const s = new Song({ id: 'wf-abyss', title: 'Abyssal Bloom', genre: 'リキッド・ドラムンベース', bpm: 172, key: 'e', scale: 'minor', seed: 41,
    env: 'abyss', hue: 205, t0: 0.1, tail: 3.6 });
  s.setFx({ reverb: { time: 3.2, damp: 0.5, predelay: 0.025 }, delay: { beats: 0.75, feedback: 0.48, lp: 3800 } });

  // ---- drums
  s.track('kick', inst.kick({ f: 52, sweep: 180, decay: 0.2, click: 0.6 }), { gain: -6, gt: 'kick', sidechain: true });
  s.track('snare', inst.snare({ f: 205, snap: 0.9, decay: 0.14 }), { gain: -8, gt: 'snare', rev: 0.18 });
  s.track('clap', inst.clap(), { gain: -11, gt: 'snare', rev: 0.2 });
  s.track('chh', inst.hat({ tone: 0.9 }), { gain: -14.5, gt: 'hat', pan: 0.25, choke: 'hh', eq: [['hs', 7000, 0.7, 2]] });
  s.track('ohh', inst.hat({ decay: 0.15, len: 0.45 }), { gain: -17, gt: 'hat', pan: 0.25, choke: 'hh' });
  s.track('ride', inst.hat({ bp: 6500, hp: 4200, decay: 0.35, len: 0.9, bell: 0.3 }), { gain: -17.5, gt: 'hat', pan: -0.35 });
  s.track('shaker', inst.shaker(), { gain: -18, gt: 'hat', pan: -0.4 });
  s.track('rim', inst.rim(), { gain: -15, gt: 'perc', pan: 0.4, rev: 0.25 });
  s.track('tom', inst.tom(), { gain: -9, gt: 'perc', rev: 0.15 });
  s.track('crash', inst.crash(), { gain: -12.5, gt: 'perc', rev: 0.3 });
  // ---- bass
  s.track('sub', inst.synth({ mono: true, wave: 'sine', keytrack: 0, cutoff: 700, amp: [0.008, 0.1, 1, 0.08], glide: 0.07 }), { gain: -6.5, duck: 0.9 });
  s.track('mid', inst.synth({ mono: true, wave: 'saw', unison: 2, detune: 9, spread: 0, cutoff: 420, envAmt: 1, res: 0.15, poles: 4,
    filt: [0.01, 0.3, 0.4, 0.1], amp: [0.006, 0.1, 0.8, 0.08], glide: 0.07, drive: 0.3 }), { gain: -12, duck: 0.75, hp: 90, eq: [['peak', 320, 1, -3]] });
  // ---- harmony
  s.track('keys', inst.fm({ ratio: 1, index: 2.1, indexDecay: 0.45, indexSus: 0.12, amp: [0.003, 1.4, 0.3, 0.5], detune: 4 }),
    { gain: -12.5, duck: 0.45, hp: 180, rev: 0.35, chorus: { mix: 0.35 }, eq: [['peak', 330, 0.9, -4.5], ['hs', 5000, 0.7, 2]] });
  s.track('pad', inst.synth({ unison: 5, detune: 18, spread: 0.8, cutoff: 1500, envAmt: 0.6, filt: [0.8, 1.5, 0.7, 1], amp: [0.6, 0.8, 0.85, 1.5] }),
    { gain: -18, duck: 0.5, hp: 280, rev: 0.55, chorus: true, eq: [['peak', 380, 1, -3]] });
  s.track('pluck', inst.pluck({ decay: 1.0, bright: 0.55, damp: 0.55, pick: 0.25 }), { gain: -12.5, duck: 0.35, dly: 0.45, rev: 0.4, hp: 300, eq: [['hs', 4000, 0.7, 3]] });
  // ---- melody
  s.track('flute', inst.flute({ breath: 0.28 }), { gain: -10.5, duck: 0.15, rev: 0.45, dly: 0.25, hp: 250 });
  s.track('vox', inst.vox({ vowels: 'ouoa', double: 0.3, scoop: [1.8, 0.08] }), { gain: -12.5, duck: 0.15, rev: 0.45, dly: 0.22, chorus: { mix: 0.25 }, hp: 180, eq: [['peak', 3000, 1, 2.5]] });
  // ---- effects
  s.track('riser', inst.riser(), { gain: -13, rev: 0.25 });
  s.track('down', inst.riser({ from: 9000, to: 250, down: true, tone: 0, curve: 1.5 }), { gain: -11, rev: 0.3 });
  s.track('impact', inst.impact({ f: 41 }), { gain: -8, rev: 0.3 });
  s.track('revcrash', inst.reverse(inst.crash({ len: 3 })), { gain: -11, rev: 0.2 });

  const arp = (b, prog, o = {}) => b.arp('pluck', prog, { rate: 0.5, pattern: [0, 2, 1, 3, 2, 4], octaves: 2, oct: 5, accent: 'x.ox', pan: [-0.5, 0.5], ...o });

  // ======================================================================================== intro (8 bars)
  s.section('intro', { bars: 8, label: 'intro', energy: 0.3 }, (b) => {
    b.chords('pad', P_INTRO).auto('pad', 'cut', [[0, -2], [32, 0]]).auto('pad', 'gain', [[0, -14], [8, 0]]);
    arp(b, P_INTRO, { bars: [1, 8], vel: 0.7 });
    b.hit('revcrash', 4, { dur: 4 });
    b.hits('ride', 'x...x...x...x...', { bars: [2, 4], vel: 0.8 }).hits('rim', '....x.......x...', { bars: [2, 4] });
    b.hits('kick', KICK, { bars: [4, 8] }).hits('snare', '....X.......X...', { bars: [4, 8] }).hits('chh', HAT_V, { bars: [4, 8] });
    b.notes('sub', SUB_V, { at: 16, rep: 2, prog: P_INTRO, fold: 28 });
    b.chords('keys', P_INTRO, { at: 16, rhythm: 'X.....x.........', dur: 1.5, vel: 0.75 });
    b.notes('flute', 'e5:2~ g5:1~ a5:1 | b5:4 | a5:2~ f#5:2 | d#5:3 _:1 |', { at: 16, lead: true, vel: 0.85 });
    b.hit('riser', 24, { dur: 8, vel: 0.55 });
  });

  // ======================================================================================== verse (16 bars)
  s.section('verse', { bars: 16, label: 'verse', energy: 0.55 }, (b) => {
    b.hit('crash', 0, { vel: 0.8 }).hit('crash', 32, { vel: 0.7 });
    b.hits('kick', KICK).hits('snare', SNARE).hits('chh', HAT_V, { vel: 0.85 }).hits('ohh', '..............x.', { bars: [8, 16] });
    b.hits('rim', '..x.......x..x..', { bars: [8, 16], vel: 0.8 });
    b.hits('snare', '..........x.xxxx', { bars: [15, 16] });
    b.notes('sub', SUB_V, { rep: 8, prog: P_VERSE, fold: 28, vel: 0.85 });
    b.chords('keys', P_VERSE, { rhythm: 'X.....x...x.....', dur: 1.4, vel: 0.7 });
    b.chords('pad', P_VERSE, { vel: 0.6 }).auto('pad', 'cut', [[0, -0.5]]);
    arp(b, P_VERSE, { vel: 0.65 });
    b.notes('flute', VERSE_A + ' ' + VERSE_B, { lead: true });
  });

  // ======================================================================================== build (8 bars)
  s.section('build', { bars: 8, label: 'build', energy: 0.7 }, (b) => {
    b.hits('kick', KICK, { bars: [0, 4] }).hits('snare', SNARE, { bars: [0, 4] }).hits('kick', 'X.......X.......', { bars: [4, 7] });
    b.hits('snare', 'x...x...x...x...', { bars: [4, 5] }).hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [5, 6] });
    b.hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [6, 7] }).hits('snare', 'xxxxxxxxX.......', { bars: [7, 8] });
    b.auto('snare', 'gain', [[0, 0], [16, -5], [30, 3]]);
    b.hits('chh', HAT_D, { bars: [0, 6] }).hits('shaker', 'x.xo', { bars: [4, 7] });
    b.notes('sub', SUB_V, { rep: 3, prog: P_BUILD, fold: 28 }).notes('sub', 'R:2 R R R |', { at: 24, prog: P_BUILD, fold: 28, rep: 1, len: 8 });
    b.chords('keys', P_BUILD, { rep: 1, rhythm: 'X.....x...x.....', dur: 1.4 });
    b.chords('pad', P_BUILD, { rep: 1 }).auto('pad', 'cut', [[0, -0.5], [30, 1.5]]);
    arp(b, P_BUILD, { bars: [0, 7] }); b.auto('pluck', 'lp', [[0, 2500], [28, 16000]]);
    b.notes('flute', BUILD_FL, { lead: true, vel: 0.9 });
    b.hit('riser', 0, { dur: 30 }).hit('revcrash', 30, { dur: 2 });
  });

  // ======================================================================================== drop / final chorus (16 bars)
  const chorus = (b, final) => {
    b.hit('crash', 0).hit('impact', 0).hit('crash', 32, { vel: 0.85 });
    if (final) b.hit('crash', 16, { vel: 0.7 }).hit('crash', 48, { vel: 0.7 });
    b.auto('snare', 'gain', [[0, 0]]).auto('pluck', 'lp', [[0, 16000]]);
    b.hits('kick', KICK_D).hits('snare', SNARE).hits('clap', '....X.......X...').hits('chh', HAT_D);
    b.hits('ride', 'x...x...x...x...', { bars: [final ? 0 : 8, 16] }).hits('shaker', 'x.ox', { bars: [8, 16] });
    if (final) b.hits('rim', '..x.....x..x....', { vel: 0.8 });
    b.hits('tom', '........x.x.x.xx', { bars: [7, 8], pitch: ['b2', 'b2', 'g2', 'g2', 'e2'], pan: [-0.4, -0.4, 0, 0, 0.4] });
    b.hits('snare', '........X.X.XXXX', { bars: [15, 16] });
    b.notes('sub', SUB_D, { rep: 8, prog: P_DROP, fold: 28 });
    b.notes('mid', MID_D, { rep: 8, prog: P_DROP, fold: 40 });
    b.chords('keys', P_DROP, { rhythm: 'X.....x...x..x..', dur: 1.2 });
    b.chords('pad', P_DROP).auto('pad', 'cut', [[0, 0.3]]);
    arp(b, P_DROP);
    b.notes('vox', HOOK, { lead: true });
    if (!final) b.notes('flute', HOOK, { transpose: 12, vel: 0.45 });
    else b.notes('flute', COUNTER, { vel: 0.7 });
  };
  s.section('drop', { bars: 16, label: 'drop', energy: 1 }, (b) => chorus(b, false));

  // ======================================================================================== break (16 bars)
  s.section('break', { bars: 16, label: 'break', energy: 0.25 }, (b) => {
    b.hit('crash', 0, { vel: 0.8 }).hit('down', 0, { dur: 8 });
    b.chords('pad', P_BREAK).auto('pad', 'cut', [[0, -1], [64, 0.3]]);
    b.chords('keys', P_BREAK, { rhythm: 'x...............', dur: 6, vel: 0.5 });
    b.notes('sub', 'R:8 |', { rep: 8, prog: P_BREAK, fold: 28, gate: 0.97, vel: 0.75, at: 0 });
    b.notes('flute', BREAK_FL, { lead: true });
    b.notes('vox', BREAK_VOX, { at: 32, lead: true });
    arp(b, P_BREAK, { bars: [8, 16], vel: 0.5 });
    b.hits('shaker', 'x.o.', { bars: [8, 16], vel: 0.7 }).hits('rim', '....x.......x...', { bars: [12, 16] });
  });

  // ======================================================================================== second build (4 bars)
  s.section('build2', { bars: 4, label: 'build', energy: 0.65 }, (b) => {
    b.hits('kick', 'X.......X.......', { bars: [0, 3] });
    b.hits('snare', 'x.x.x.x.x.x.x.x.', { bars: [0, 2] }).hits('snare', 'xxxxxxxxxxxxxxxx', { bars: [2, 3] }).hits('snare', 'xxxxxxxX........', { bars: [3, 4] });
    b.auto('snare', 'gain', [[0, -5], [12, 3]]);
    b.hits('shaker', 'x.xo', { bars: [0, 3] });
    b.notes('sub', 'R:2 R R R |', { rep: 1, prog: P_BUILD2, fold: 28 }).notes('sub', 'R:2 R R:3', { at: 8, prog: P_BUILD2, fold: 28, len: 8 });
    b.chords('keys', P_BUILD2, { rep: 1, rhythm: 'x.x.x.x.', dur: 0.4 });
    b.chords('pad', P_BUILD2, { rep: 1 }).auto('pad', 'cut', [[0, 0], [14, 1.5]]);
    b.notes('vox', BUILD2_VOX, { lead: true, vel: 0.85 });
    b.hit('riser', 0, { dur: 14 }).hit('revcrash', 14, { dur: 2 });
  });

  s.section('chorus', { bars: 16, label: 'chorus', energy: 1 }, (b) => chorus(b, true));

  // ======================================================================================== outro (8 bars + ring-out)
  s.section('outro', { bars: 8, label: 'outro', energy: 0.3 }, (b) => {
    b.hit('crash', 0).hit('impact', 0).hit('down', 0, { dur: 8, vel: 0.7 });
    b.hits('kick', 'X...............', { bars: [0, 4] }).hits('snare', '....x.......x...', { bars: [0, 2] });
    b.hits('ride', 'x...x...x...x...', { bars: [0, 4] }).auto('ride', 'gain', [[0, 0], [16, -10]]);
    b.chords('pad', P_OUTRO, { rep: 1 }).auto('pad', 'cut', [[0, 0.3], [32, -1.5]]);
    b.chords('keys', P_OUTRO, { rep: 1, rhythm: 'x...............', dur: 7, vel: 0.7 });
    b.notes('sub', 'c2:8 a1:8 e1:16', { gate: 0.97, vel: 0.85 });
    arp(b, P_OUTRO, { bars: [0, 6], vel: 0.55 });
    b.notes('vox', 'g5:4~ f#5:4 | e5:3~ d5:1~ | e5:8 |', { lead: true });
  });
  return s;
}
