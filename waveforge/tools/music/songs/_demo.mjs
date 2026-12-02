// tools/music/songs/_demo.mjs — a 12-bar audition of every instrument (not a shipped song: files starting with "_"
// are skipped by `render.mjs all`). Render it with:  node tools/music/render.mjs _demo --out <some temp folder>
// It doubles as a template: copy it, rename the id, and start composing.
import { Song, inst } from '../engine.mjs';

export default function build() {
  const s = new Song({ id: '_demo', title: 'Demo', genre: 'テスト', bpm: 120, key: 'a', scale: 'minor', seed: 7, env: 'forge', hue: 30 });

  // drums — `gt` makes their hits ground-truth onsets; the kick drives the sidechain
  s.track('kick', inst.kick(), { gain: -5, gt: 'kick', sidechain: true });
  s.track('snare', inst.snare(), { gain: -9, gt: 'snare', rev: 0.12 });
  s.track('clap', inst.clap(), { gain: -11, gt: 'snare', rev: 0.2 });
  s.track('chh', inst.hat(), { gain: -17, gt: 'hat', pan: 0.15, choke: 'hh' });
  s.track('ohh', inst.hat({ decay: 0.16, len: 0.5 }), { gain: -18, gt: 'hat', pan: 0.15, choke: 'hh' });
  s.track('ride', inst.hat({ bp: 6500, hp: 4200, decay: 0.4, len: 1.1, bell: 0.3 }), { gain: -20, gt: 'hat', pan: -0.3 });
  s.track('shaker', inst.shaker(), { gain: -20, gt: 'hat', pan: -0.4 });
  s.track('rim', inst.rim(), { gain: -14, gt: 'perc', pan: 0.3, rev: 0.2 });
  s.track('tom', inst.tom(), { gain: -10, gt: 'perc', rev: 0.15 });
  s.track('crash', inst.crash(), { gain: -14, gt: 'perc', rev: 0.3 });
  // pitched
  s.track('bass', inst.synth({ mono: true, wave: 'saw', sub: 0.8, cutoff: 500, envAmt: 2.5, res: 0.25, poles: 4, filt: [0.002, 0.14, 0.15, 0.1], amp: [0.003, 0.1, 0.85, 0.06], glide: 0.03, drive: 0.4 }),
    { gain: -9, duck: 0.8 });
  s.track('pad', inst.synth({ unison: 7, detune: 28, cutoff: 1800, envAmt: 1, filt: [0.5, 1, 0.6, 0.6], amp: [0.25, 0.5, 0.8, 0.6] }), { gain: -15, duck: 0.6, rev: 0.4, chorus: true, hp: 180 });
  s.track('koto', inst.pluck({ decay: 1.4, bright: 0.8 }), { gain: -12, dly: 0.3, rev: 0.25 });
  s.track('keys', inst.fm({ ratio: 2, index: 2.2 }), { gain: -13, rev: 0.25 });
  s.track('vox', inst.vox(), { gain: -10, rev: 0.35, dly: 0.2, chorus: { mix: 0.25 } });
  s.track('flute', inst.flute(), { gain: -11, rev: 0.4 });
  // effects
  s.track('riser', inst.riser(), { gain: -12, rev: 0.2 });
  s.track('down', inst.riser({ from: 9000, to: 250, down: true, tone: 0 }), { gain: -12, rev: 0.2 });
  s.track('impact', inst.impact(), { gain: -8, rev: 0.3 });
  s.track('revcrash', inst.reverse(inst.crash()), { gain: -12 });

  s.section('silence', { bars: 1, label: 'intro', energy: 0.1 }, (b) => {
    b.hit('revcrash', 2, { dur: 2 });
  });
  s.section('drums', { bars: 3, label: 'intro', energy: 0.5 }, (b) => {
    b.hits('kick', 'X...x...x...x...');
    b.hits('snare', '....X.......X..g', { bars: [0, 2] });
    b.hits('clap', '....X.......X...', { bars: [1, 3] });
    b.hits('chh', 'x.o.x.o.x.o.x.oo');
    b.hits('ohh', '..x...x...x...x.', { bars: [1, 3] });
    b.hits('shaker', 'o.xoo.xo', { bars: [2, 3] });
    b.hits('ride', 'x...x...x...x...', { bars: [2, 3] });
    b.hits('rim', '...x..x...x..x..', { bars: [1, 2] });
    b.hits('tom', '........x.x.x.xx', { bars: [2, 3], pitch: ['c3', 'c3', 'a2', 'a2', 'f2', 'f2'], pan: [-0.4, -0.4, 0, 0, 0.4, 0.4] });
    b.hit('crash', 0);
  });
  s.section('harmony', { bars: 4, label: 'verse', energy: 0.6 }, (b) => {
    b.hits('kick', 'X...x...x...x...');
    b.hits('clap', '....X.......X...');
    b.hits('chh', 'x.o.x.o.x.o.x.oo');
    b.notes('bass', 'R:.5 _ R R\' _ R:.25 R F:.5 R\' |', { prog: 'Am F C G', fold: 28, rep: 4 });   // chord tones, roots folded into E1..D#2
    b.chords('pad', 'Am F C G');
    b.arp('koto', 'Am F C G', { rate: 0.25, pattern: [0, 1, 2, 1, 3, 2, 1, 2], octaves: 2, accent: 'X.xox.xo' });
    b.chords('keys', 'Am F C G', { rhythm: '..x...x...x..x..', oct: 4 });
    b.auto('pad', 'cut', [[0, -2], [16, 1]]);                       // the pad's filter opens over the four bars
    b.hit('crash', 0);
  });
  s.section('leads', { bars: 4, label: 'break', energy: 0.4 }, (b) => {
    b.chords('pad', 'F G Am Am');
    b.notes('vox', 'a4:2~ c5:1~ b4:1 | g4:3 _:1 | e5:1.5~ d5:.5~ c5:2 | a4:4', { lead: true, gate: 1 });
    b.notes('flute', '_:6 e5:.5 g5:.5 a5:1 | _:8 | e5:1 d5:1 c5:2', { gate: 1 });
    b.hits('shaker', 'o.xoo.xo');
    b.hit('riser', 8, { dur: 8 });
    b.hit('revcrash', 14, { dur: 2 });
  });
  s.section('end', { bars: 1, label: 'outro', energy: 0.3 }, (b) => {
    b.hit('impact', 0); b.hit('crash', 0); b.hit('down', 0, { dur: 4 });
    b.chords('pad', 'Am');
  });
  return s;
}
