// engine/audio/songs.js — the music. Every tune was written for this game (notation: score.js); no melody is taken from anywhere.
// layer: sp = joins with speed, first = while you lead, fin = only in the last lap; calm = also plays before the start.
const S = (o) => o;

// The game's own motif (e g c' b g | a … e) opens the menu tune and comes back in the winner's fanfare and the results.
const menu = S({
  gain: 1.26, bpm: 112, swing: [0.25, 0.18], room: { sec: 1.4 }, echo: 0.75, form: 'I A A2 B A3 C', loop: 1,
  inst: {
    lead: ['glock', { lu: -2, pan: 0.12, send: 0.4, echo: 0.25, oct: 1, calm: 1 }], lead2: ['flute', { lu: -3, pan: -0.12, send: 0.35 }], keys: ['epiano', { pan: -0.2, send: 0.25, mid: 62, calm: 1 }],
    bass: ['ebass', { lo: 33 }], fig: ['synpluck', { pan: 0.4, send: 0.3, echo: 0.35, lo: 60 }], str: ['strings', { send: 0.4, mid: 64, calm: 1 }], gtr: ['nylon', { pan: 0.45, mid: 60, send: 0.2 }],
  },
  grooves: {
    soft: { kickSoft: 'x.....x.x.......', rim: '....x.......x...', shaker: 'xoxoxoxoxoxoxoxo' },
    full: { kick: 'x.....x.x..x....', snare: '....x.......x..o', hat: 'x.x.x.x.x.x.x.xo', shaker: 'oxoxoxoxoxoxoxox', tamb: '....x.......x...' },
    fill: { kick: 'x.....x.x.......', snare: '....x..xx.xxxxXx' },
  },
  parts: {
    I: { ch: 'Cmaj7|Am7|Fmaj7|G7sus4', keys: '@x - - - - - x -', str: '@x - - -', lead: 'e5 - g5 c6 - b5 g5 -|a5 - - e5 - - . .|c5 - f5 a5 - g5 f5 -|g5 - - - - - . .' },
    A: { ch: 'Cmaj7|Am7|Fmaj7|G|Cmaj7|Am7|Dm7|G7sus4 G7', dr: 'soft', fill: 'fill', keys: '@x . . x . . x .', bass: '$1 . . 1 . 5 8 .', gtr: '@. . x . . x . x',
      lead: 'e5 - g5 c6 - b5 g5 -|a5 - - e5 - - c5 d5|c5 - f5 a5 - g5 f5 -|g5 - - d5 - - . g4|e5 - g5 c6 - d6 b5 -|c6 - - a5 - - g5 a5|f5 - a5 c6 - b5 a5 -|g5 - - - - - . .' },
    A2: { from: 'A', ch: 'Cmaj7|Am7|Fmaj7|G|Cmaj7|Am7|Dm7|G7sus4', dr: 'full', fig: '#0 2 1 3 2 4 3 2 0 2 1 3 2 4 3 2', lead2: '= lead', str: '@x - - - - - - -',
      lead: 'e5 - g5 c6 - b5 g5 -|a5 - - e5 - - c5 d5|c5 - f5 a5 - g5 f5 -|g5 - - d5 - - . g4|e5 - g5 c6 - d6 b5 -|c6 - - a5 - - c6 d6|e6 - c6 a5 - g5 f5 -|g5 - - - c6 - . .' },
    B: { ch: 'Am7|Em7|Fmaj7|C|Dm7|Em7|Fmaj7|G7sus4 G7', dr: 'full', fill: 'fill', keys: '@x . . x . . x .', bass: '$1 . 1 . 5 . 8 5', fig: '#4 3 2 3 4 3 2 3', str: '@x - - - - - - -',
      lead2: 'c6 - - b5 - a5 b5 -|g5 - - - - - e5 g5|a5 - - g5 - f5 g5 -|e5 - - - - - c5 e5|f5 - - a5 - - d6 -|b5 - - g5 - - e6 -|d6 - c6 - a5 - c6 -|b5 - - - d6 - - -', lead: '. . . . . . . .|. . . . b5 e6 . .|. . . . . . . .|. . . . g5 c6 . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . b5 d6' },
    A3: { from: 'A2', keys: '@x . x . . x . x' },
    C: { ch: 'Fmaj7|G|Em7|Am7|Dm7|G7|C|G7sus4', dr: 'soft', keys: '@x - - - x - - -', str: '@x - - - - - - -', bass: '$1 - - - 5 - - -', fig: '#0 1 2 3 4 3 2 1', lead: 'a5 - - - c6 - - -|b5 - - - - - g5 -|g5 - - - b5 - - -|a5 - - - - - e5 -|f5 - - - a5 - - -|g5 - - f5 - - d5 -|e5 - - - - - . .|. . . . d5 e5 f#5 g5' },
  },
});

// わたぐも: a carousel in twelve — oom-pah, glockenspiel and clarinet; the bridge turns the same bar into a real waltz
const candy = S({
  gain: 1.32, bpm: 138, key: 2, room: { sec: 1.0 }, echo: 0.6667, form: 'I A A2 B A2 C', loop: 1,
  inst: {
    lead: ['glock', { lu: -1, pan: 0.15, send: 0.35, oct: 1 }], cla: ['clarinet', { lu: -2, pan: -0.15, send: 0.25 }], bass: ['tuba', { lo: 34 }], acc: ['accordion', { pan: 0.3, mid: 64, send: 0.15 }],
    fig: ['pizz', { pan: -0.4, lo: 60, send: 0.25, calm: 1 }], box: ['musicbox', { lu: -10, pan: 0.45, send: 0.4, lo: 79, layer: 'first' }], str: ['strings', { mid: 67, send: 0.3, layer: 'sp', calm: 1 }], whi: ['whistle', { lu: -5, pan: -0.1, send: 0.35, layer: 'fin', oct: 1 }],
  },
  grooves: {
    a: { kickSoft: 'x.....x..x..', brush: 'o.xXo.o.xXo.', hat: { }, wood: '..........x.', sleigh: '' },
    b: { kick: 'x.....x..x..', snare: '...X.o...X.o', hat: 'x.xx.xx.xx.x', sleigh: 'x..x..x..x..' },
    w: { kickSoft: 'x.....x.....', brush: '..x.x...x.x.', triangle: 'x.....x.....', woodHi: '..o.o...o.o.' },
    fill: { snare: '...X..xxxXxX', wood: 'x.xx........' },
  },
  kit: { sleigh: { layer: 'sp' }, hat: { layer: 'sp' }, clap: { layer: 'fin' }, tamb: { layer: 'fin' } },
  parts: {
    I: { ch: 'C|G7|C|G7', dr: 'a', fill: 'fill', bass: '$1 . . . . . 5 . . . . .', acc: '@. . . x . x . . . x . x', fig: '#0 . 1 2 . 1 3 . 2 1 . 2', lead: '. . . . . . . . . . . .|. . . . . . g5 . a5 b5 . .|c6 . g5 e5 . g5 c6 . . . . .|. . . . . . . . . g4 a4 b4' },
    A: { ch: 'C|A7|Dm|G7|C|E7 Am|F G|C', dr: 'b', cla: '= lead', bass: '$1 . . . . . 5 . . . . .', acc: '@. . . x . x . . . x . x', fig: '#0 . 1 2 . 1 3 . 2 1 . 2', box: '#2 . . 4 . . 3 . . 5 . .', str: '@x - - - - - - - - - - -',
      lead: 'g5 - e5 c5 - e5 g5 - a5 g5 - -|e5 - c#5 a4 - c#5 e5 - f5 e5 - -|f5 - d5 a4 - d5 f5 - g5 a5 - f5|e5 - d5 b4 - d5 g5 - - . . g5|c6 - b5 c6 - g5 e5 - g5 c6 - -|b5 - g#5 e5 - g#5 a5 - - . . e5|f5 - a5 c6 - a5 b5 - g5 f5 - d5|c5 - e5 c5 - - . . . g4 a4 b4',
      whi: 'e5 - - - - - - - - - - -|c#5 - - - - - - - - - - -|d5 - - - - - f5 - - - - -|g5 - - - - - f5 - - - - -|e5 - - - - - g5 - - - - -|g#5 - - - - - a5 - - - - -|a5 - - - - - g5 - - - - -|e5 - - - - - - - - . . .' },
    A2: { from: 'A', fill: 'fill', lead: 'g5 - e5 c5 - e5 g5 - a5 g5 - -|e5 - c#5 a4 - c#5 e5 - f5 e5 - -|f5 - d5 a4 - d5 f5 - g5 a5 - f5|e5 - d5 b4 - d5 g5 - - . . g5|c6 - b5 c6 - g5 e5 - g5 c6 - -|b5 - g#5 e5 - g#5 a5 - - c6 - a5|f5 - a5 g5 - b5 d6 - b5 g5 - b5|c6 - - g5 - e5 c5 - - . . .' },
    B: { ch: 'F|Fm|C|A7|D7|D7|G7|G7', dr: 'b', fill: 'fill', bass: '$1 . . 1 . . 5 . . 5 . .', acc: '@. . x . . x . . x . . x', str: '@x - - - - - - - - - - -', box: '#3 . 2 1 . 2 3 . 2 1 . 2',
      cla: 'a5 - - - - - c6 - - - - a5|ab5 - - - - - c6 - - - - ab5|g5 - - - - e5 g5 - - a5 - -|g5 - - - - - . . . c#5 d5 e5|f#5 - - - - d5 f#5 - - a5 - -|c6 - - b5 - - a5 - - f#5 - -|g5 - - - - - b5 - a5 g5 - f5|d5 - - - - - . . . . . .',
      lead: '. . . c6 . a5 f5 . . . . .|. . . c6 . ab5 f5 . . . . .|. . . e5 . g5 c6 . . . . .|. . . . . . e6 . c#6 a5 . .|. . . a5 . f#5 d5 . . . . .|. . . . . . . . . . . .|. . . d6 . b5 g5 . . . . .|. . . g5 . a5 b5 . c6 d6 . b5' },
    C: { ch: 'Am|E7|Am|D7|Dm|G7|C|G7', dr: 'w', fill: 'fill', bass: '$1 . . . . . 5 . . . . .', acc: '@. . x . x . . . x . x .', fig: '#0 . 2 . 3 . 1 . 2 . 4 .',
      lead: 'a5 - c6 - e6 - d6 - c6 - a5 -|b5 - - - g#5 - e5 - - - . .|a5 - c6 - e6 - f#6 - e6 - c6 -|d6 - - - a5 - f#5 - - - . .|f5 - a5 - d6 - f6 - d6 - a5 -|g5 - b5 - d6 - f6 - d6 - b5 -|e6 - - - d6 - c6 - - - g5 -|b5 - - c6 - - d6 - - g6 - -',
      cla: 'c5 - - - - - e5 - - - - -|e5 - - - - - d5 - - - - -|c5 - - - - - e5 - - - - -|f#5 - - - - - a5 - - - - -|a5 - - - - - f5 - - - - -|d5 - - - - - f5 - - - - -|g5 - - - - - e5 - - - - -|d5 - - - - - g5 - - - - -' },
  },
});

// ほたるの森: D dorian; a marimba that never quite repeats, a low flute, hand percussion, the bridge slips up a semitone
const forest = S({
  gain: 1.32, bpm: 126, swing: [0.25, 0.22], room: { sec: 1.9 }, echo: 0.75, form: 'I A A2 B C A2', loop: 1,
  inst: {
    lead: ['flute', { lu: 0, pan: 0.1, send: 0.45, echo: 0.2 }], mar: ['marimba', { lu: -6, pan: -0.25, send: 0.3, lo: 50, calm: 1 }], mar2: ['marimba', { lu: -1, pan: 0.25, send: 0.35, oct: 0 }], cel: ['celesta', { lu: -4, pan: 0.35, send: 0.5, echo: 0.3 }],
    bass: ['upright', { lo: 33 }], pad: ['strings', { mid: 60, send: 0.4, calm: 1 }], cho: ['choir', { mid: 64, send: 0.5 }], har: ['harp', { lu: -10, pan: 0.45, lo: 62, send: 0.4, layer: 'first' }], cla: ['clarinet', { lu: -8, pan: -0.35, send: 0.35, layer: 'fin' }],
  },
  grooves: {
    a: { kickSoft: 'x.......x..x....', rim: '....x.......x...', conga: 'x..x......x...x.', congaHi: '..x..x.x.x..x..x', shaker: 'xoxoxoxoxoxoxoxo', triangle: '......x.......x.' },
    b: { kickSoft: 'x..x....x..x..x.', rim: '....x..x....x...', conga: 'x..x..x...x...x.', congaHi: '..x.x..x.x.xx..x', shaker: 'XoxoXoxoXoxoXoxo', snare: '....o.......o...', wood: 'x.....x...x.....' },
    c: { kickSoft: 'x...............', triangle: 'x.......x.......', shaker: 'o.o.o.o.o.o.o.o.', woodHi: '....x.........x.' },
    fill: { conga: 'x..x..x.x.x.xxxx', congaHi: '..x..x.x.x.x....', wood: '........x..x..x.' },
  },
  kit: { conga: { layer: '' }, congaHi: { layer: 'sp' }, shaker: { layer: 'sp' }, snare: { layer: 'fin' } },
  parts: {
    I: { ch: 'Dm7|G/D|Dm7|G/D', dr: 'c', mar: 'd3 a3 d4 f4 a3 e4 d4 a3|d3 b3 d4 g4 b3 e4 d4 b3|d3 a3 d4 f4 a3 e4 d4 a3|d3 b3 d4 g4 b3 a4 g4 e4', pad: '@x - - - - - - -' },
    A: { ch: 'Dm7|G/D|Dm7|G/D|Bbmaj7|C|Am7|Dm', dr: 'a', bass: '$1 . . 1 . . 5 .', pad: '@x - - - - - - -', har: '#0 1 2 3 4 3 2 1 0 1 2 3 4 5 4 2',
      mar: 'd3 a3 d4 f4 a3 e4 d4 a3|d3 b3 d4 g4 b3 e4 d4 b3|d3 a3 d4 f4 a3 e4 d4 a3|d3 b3 d4 g4 b3 a4 g4 e4|bb2 f3 bb3 d4 f3 c4 bb3 f3|c3 g3 c4 e4 g3 d4 c4 g3|a2 e3 a3 c4 e3 b3 a3 e3|d3 a3 d4 f4 a3 e4 d4 a3',
      lead: '. a4 d5 e5 f5 - e5 d5|g5 - - d5 b4 - - -|. a4 d5 e5 f5 - g5 a5|b5 - - a5 g5 - d5 -|f5 - - d5 a5 - - f5|g5 - e5 - c5 - e5 g5|a5 - - - g5 e5 c5 e5|d5 - - - - - . .',
      cla: 'd5 - - - a4 - - -|b4 - - - d5 - - -|f5 - - - d5 - - -|d5 - - - g5 - - -|d5 - - - f5 - - -|e5 - - - g5 - - -|e5 - - - c5 - - -|a4 - - - - - . .' },
    A2: { from: 'A', ch: 'Dm7|G/D|Dm7|G/D|Bbmaj7|C|A7sus4 A7|Dm', dr: 'b', fill: 'fill', cel: '. . . . . . . .|. . . . . . g5 b5|. . . . . . . .|. . . . . . b5 d6|. . . . . . . .|. . . . . . g5 c6|. . . . . . . .|. . a5 d6 . f6 . .',
      lead: '. a4 d5 e5 f5 - e5 d5|g5 - - d5 b4 - - -|. a4 d5 e5 f5 - g5 a5|b5 - - a5 g5 - d5 -|f5 - - d5 a5 - - c6|c6 - g5 - e5 - g5 a5|a5 - g5 - e5 - c#5 e5|d5 - - - - - . .' },
    B: { ch: 'F|C/E|Dm|Bb|F|C|Bb|A7', dr: 'b', fill: 'fill', bass: '$1 . 5 . 8 . 5 3', mar: '#0 2 4 2 3 2 4 2', pad: '@x - - - - - - -', har: '#4 3 2 1 4 3 2 1 5 4 3 2 5 4 3 2',
      mar2: 'a5 - c6 - f5 - - g5|g5 - c6 - e5 - - f5|f5 - a5 - d5 - - e5|d5 - - f5 bb5 - a5 g5|a5 - c6 - f6 - - e6|d6 - c6 - g5 - - a5|bb5 - a5 - g5 - f5 d5|e5 - - - c#5 - e5 a5', lead: 'c5 - - - - - a4 -|c5 - - - - - - -|d5 - - - - - f5 -|f5 - - - d5 - - -|f5 - - - a5 - - -|g5 - - - e5 - - -|d5 - - - f5 - - -|e5 - - - - - . .',
      cla: 'a4 - - - - - - -|g4 - - - - - - -|a4 - - - - - - -|bb4 - - - - - - -|c5 - - - - - - -|c5 - - - - - - -|bb4 - - - - - - -|c#5 - - - - - . .' },
    C: { ch: 'Ebmaj7|Dm|Ebmaj7|Dm|Gm7|Am7|Bbmaj7|A7sus4 A7', dr: 'c', fill: 'fill', bass: '$1 - - - . . 5 .', cho: '@x - - - - - - -', mar: '#0 . 2 . 1 . 3 .',
      cel: 'g5 - - - - - f5 g5|a5 - - - - - . d5|bb5 - - a5 g5 - f5 g5|a5 - - - - - - .|g5 - bb5 - d6 - - c6|c6 - a5 - e5 - - -|d5 - f5 - bb5 - d6 -|e6 - d6 - c#6 - a5 -', lead: '. . . . . . . .|. . . . a4 - d5 -|. . . . . . . .|. . . . f5 - e5 d5|d5 - - - - - - -|e5 - - - - - - -|f5 - - - - - g5 -|a5 - - - - - - -' },
  },
});

// 海底神殿: a slow swell under a quick bossa; steel pans, nylon guitar, the middle part sinks chord by chord
const coral = S({
  gain: 1.13, bpm: 144, room: { sec: 2.0, dark: 1 }, echo: 0.75, form: 'I A A2 B A2 C', loop: 1,
  inst: {
    lead: ['pan', { lu: 0, pan: 0.12, send: 0.4 }], gtr: ['nylon', { pan: -0.35, mid: 59, send: 0.2 }], bass: ['upright', { lo: 33 }], pad: ['pad', { mid: 62, send: 0.5, calm: 1 }], fl: ['flute', { lu: 0, pan: -0.1, send: 0.45 }],
    vib: ['vibes', { lu: -9, pan: 0.4, lo: 65, send: 0.45, calm: 1 }], pan2: ['pan', { pan: -0.45, send: 0.4, lo: 65, layer: 'first' }], cho: ['choir', { mid: 67, send: 0.5 }], whi: ['whistle', { lu: -7, pan: 0.3, send: 0.5, layer: 'fin', oct: 1 }],
  },
  grooves: {
    a: { kickSoft: 'x..xx..x', rim: 'x..x..x.|..x..x..', shaker: 'xoXoxoXoxoXoxoXo', conga: '......xx', triangle: '' },
    b: { kick: 'x..xx..x', rim: 'x..x..x.|..x..x..', shaker: 'xoXoxoXoxoXoxoXo', hat: '..x...x.', conga: 'x.....xx', congaHi: '..xx.x..', triangle: '..x.....' },
    c: { kickSoft: 'x.......', shaker: 'o.o.o.o.', triangle: '....x...' },
    fill: { snare: '....o.xx', conga: 'x.x.xxxx', congaHi: '.x.x....' },
  },
  kit: { congaHi: { layer: 'sp' }, hat: { layer: 'sp' }, conga: { layer: '' }, snare: {}, tamb: { layer: 'fin' } },
  parts: {
    I: { ch: 'Fmaj7|Bbmaj7|Fmaj7|Gm7 C7', dr: 'a', pad: '@x - - - - - - -', vib: '#0 . 2 . 3 . 2 .', gtr: '@x . x . . x . x|. x . . x . x .' },
    A: { ch: 'Fmaj7|Em7b5 A7|Dm7|Cm7 F7|Bbmaj7|Bbm6|Am7 D7|Gm7 C7', dr: 'a', bass: '$1 . . 5 5 . . 1', gtr: '@x . x . . x . x|. x . . x . x .', pad: '@x - - - - - - -', pan2: '#3 . 4 . 5 4 . 3',
      lead: 'c6 - - a5 - g5 a5 -|bb5 - - g5 - e5 c#5 -|d5 - f5 - - a5 - -|g5 - - eb5 - f5 a5 -|d6 - - bb5 - a5 bb5 -|db6 - - bb5 - g5 f5 -|c6 - - a5 - f#5 a5 -|bb5 - a5 g5 - e5 . .', whi: 'a5 - - - - - - -|g5 - - - - - - -|f5 - - - - - - -|eb5 - - - - - - -|f5 - - - - - - -|g5 - - - - - - -|e5 - - - f#5 - - -|g5 - - - - - . .' },
    A2: { from: 'A', ch: 'Fmaj7|Em7b5 A7|Dm7|Cm7 F7|Bbmaj7|Bbm6|Am7 Gm7|F6', dr: 'b', fill: 'fill', whi: 'a5 - - - - - - -|g5 - - - - - - -|f5 - - - - - - -|eb5 - - - - - - -|f5 - - - - - - -|g5 - - - - - - -|e5 - - - d5 - - -|c5 - - - - - . .', vib: '. . . . . . . .|. . . . . . . .|. . . . . . a4 d5|f5 - - - . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . c5 f5 a5 c6 - -',
      lead: 'c6 - - a5 - g5 a5 -|bb5 - - g5 - e5 c#5 -|d5 - f5 - - a5 - -|g5 - - eb5 - f5 a5 -|d6 - - bb5 - a5 bb5 -|db6 - - bb5 - g5 f5 -|a5 - - g5 - e5 g5 -|f5 - - - - - . .' },
    B: { ch: 'Am7|D9|Gmaj7|Em7|Gm7|C9|Fmaj7|Gm7 C7', dr: 'b', fill: 'fill', bass: '$1 . . 5 8 . . 5', gtr: '@x . x . . x . x|. x . . x . x .', pad: '@x - - - - - - -', pan2: '#5 . 4 . 3 . 4 .', vib: '#0 . 2 . 3 . 2 .',
      fl: 'e5 - - - g5 - a5 -|f#5 - - - - e5 f#5 a5|b5 - - - a5 - g5 -|d5 - - - - - e5 g5|bb5 - - a5 - - g5 -|e5 - - - - d5 e5 g5|a5 - - g5 - - f5 -|bb5 - - - g5 - c6 -' },
    C: { ch: 'Bbmaj7|Am7|Abmaj7|Gm7|Gbmaj7|Fmaj7|Gm7|C7sus4', dr: 'c', fill: 'fill', bass: '$1 - - - - - 5 -', cho: '@x - - - - - - -', vib: '#0 1 2 3 4 3 2 1', pad: '@x - - - - - - -',
      lead: 'd6 - - - c6 - a5 -|c6~ - - - - - . .|c6 - - - bb5 - g5 -|bb5~ - - - - - . .|bb5 - - - ab5 - f5 -|a5~ - - - - - c6 -|d6 - bb5 - g5 - d5 -|f5 - - g5 - - bb5 -' },
  },
});

// 星の海: A minor, four on the floor, sixteenth-note machine under a whole orchestra
const galaxy = S({
  gain: 1.0, bpm: 160, room: { sec: 1.7 }, echo: 0.75, form: 'I A A2 B A2 C B2', loop: 1,
  inst: {
    lead: ['synlead', { lu: -1, pan: 0.05, send: 0.3, echo: 0.3 }], br: ['brass', { lu: -3, pan: -0.12, send: 0.35 }], bass: ['synbass', { lu: -3, lo: 33 }], fig: ['synpluck', { lu: -9, pan: -0.38, lo: 57, send: 0.2, echo: 0.2, calm: 1 }], bell: ['bellsyn', { pan: 0.42, lo: 69, send: 0.4, layer: 'first' }],
    str: ['strings', { mid: 67, send: 0.35, calm: 1 }], hi: ['strings', { lu: -3, pan: 0.15, send: 0.4 }], cho: ['choir', { mid: 64, send: 0.45, calm: 1 }], tim: ['timpani', { lu: -6, lo: 38, send: 0.25 }], stab: ['brass', { pan: 0.25, mid: 62, send: 0.25, layer: 'fin' }],
  },
  grooves: {
    a: { kickBig: 'x...x...x...x...', snareBig: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', hatOpen: '..x...x...x...x.', shaker: 'xoxoxoxoxoxoxoxo' },
    b: { kickBig: 'x...x...x...x.x.', snareBig: '....x.......x..o', hat: 'xoxoxoxoxoxoxoxo', hatOpen: '..x...x...x...x.', clap: '....x.......x...', tamb: 'x.xxx.xxx.xxx.xx' },
    c: { kickBig: 'x.....x...x.....', tomtom: { } , ride: 'x...x...x...x...' },
    fill: { kickBig: 'x...x...x...x...', snareBig: '....x..xx.xxxxXX', swell: 'x...............' },
  },
  kit: { hatOpen: { layer: 'sp' }, shaker: { layer: 'sp' }, tamb: { layer: 'fin' }, clap: { layer: '' } },
  parts: {
    I: { ch: 'Am|F|G|E', dr: 'c', fill: 'fill', fig: '#0 1 2 3 2 1 2 3 4 3 2 3 2 1 2 1', str: '@x - - - - - - -', cho: '@x - - - - - - -', bass: '$1 - - - - - - -', br: '. . . . . . . .|. . . . . . . .|d5 - - - g5 - - -|g#5 - - - b5 - - -' },
    A: { ch: 'Am|F|G|Em|Am|F|Dm|E', dr: 'a', bass: '$1 . 1 1 8 . 1 1 1 . 1 8 5 . 7 8', fig: '#0 1 2 3 2 1 2 3 4 3 2 3 2 1 2 1', str: '@x - - - - - - -', bell: '#0 . 2 . 4 . 2 . 3 . 2 . 4 . 3 .', stab: '@x . . x . . x .',
      lead: 'a5 - - e5 - - a5 b5|c6 - - b5 - a5 a5 -|b5 - - g5 - - d5 g5|b5 - a5 - g5 - e5 -|a5 - - e5 - - a5 b5|c6 - - d6 - - e6 c6|d6 - c6 - b5 - a5 -|b5 - - - g#5 - e5 -' },
    A2: { from: 'A', ch: 'Am|F|G|Em|Am|F|F G|Am', dr: 'b', fill: 'fill', br: '= lead', hi: 'e6 - - - - - - -|f6 - - - - - - -|d6 - - - - - - -|b5 - - - - - - -|c6 - - - e6 - - -|a6 - - - g6 - f6 -|f6 - - - g6 - - -|e6 - - - - - . .',
      lead: 'a5 - - e5 - - a5 b5|c6 - - b5 - a5 a5 -|b5 - - g5 - - d5 g5|b5 - a5 - g5 - e5 -|a5 - - e5 - - a5 b5|c6 - - d6 - - e6 c6|a5 - c6 - b5 - d6 -|e6 - - - - - . .' },
    B: { ch: 'F|G|C|Am|F|G|E|E7', dr: 'b', fill: 'fill', bass: '$1 . 1 . 5 . 1 . 8 . 1 . 5 . 8 .', fig: '#4 3 2 1 4 3 2 1 5 3 2 1 5 3 2 1', str: '@x - - - - - - -', bell: '#4 . 3 . 2 . 3 . 5 . 4 . 3 . 4 .', stab: '@x - - x - - x -',
      hi: 'c6 - - - a5 - c6 -|b5 - - - g5 - d6 -|e6 - - - c6 - g5 -|a5 - - - - - e5 g5|a5 - - - c6 - f6 -|e6 - d6 - b5 - g5 -|g#5 - - b5 - - e6 -|e6 - d6 - c6 - b5 -', br: '= hi' },
    B2: { from: 'B', lead: '= hi', cho: '@x - - - - - - -', br: '. . . . f4 a4 c5 -|. . . . g4 b4 d5 -|. . . . e5 g5 c6 -|. . . . a4 c5 e5 -|. . . . f4 a4 c5 -|. . . . g4 b4 d5 -|b4 - - e5 - - g#5 -|b5 - - - - - . .' },
    C: { ch: 'Dm|Am|Bb|F|Dm|Am|Bb|E', dr: 'c', fill: 'fill', bass: '$1 . 1 1 . . 1 . 1 . 1 1 . . 5 .', cho: '@x - - - - - - -', str: '@x - - - - - - -', tim: 'd2 . . d2 . . a2 .|a2 . . a2 . . e2 .|bb2 . . bb2 . . f2 .|f2 . . f2 . . c3 .|d2 . . d2 . . a2 .|a2 . . a2 . . e2 .|bb2 . . bb2 . . f2 .|e2 e2 e2 e2 e2~ - - -', fig: '#0 2 4 2 0 2 4 2 0 2 4 2 0 2 4 2',
      lead: 'f5 - - - a5 - - -|e5 - - - c5 - - -|d5 - - - f5 - - -|c5 - - - a5 - - -|d6 - - - a5 - - -|c6 - - - e5 - - -|bb5 - a5 - f5 - d5 -|e5 - g#5 - b5 - e6 -' },
  },
});

// アンコールの夜明け: five tones (c d e g a); roneat in octaves, gong circle, finger cymbals closed on the strong beats, drums, fiddle
const angkor = S({
  gain: 1.29, bpm: 126, key: -2, room: { sec: 2.4 }, echo: 0.75, form: 'I A A2 B A3 C', loop: 1,
  inst: {
    lead: ['roneat', { lu: -1, pan: 0.18, send: 0.3 }], lead8: ['roneat', { lu: -6, pan: 0.24, send: 0.3, oct: 1 }], low: ['roneatLow', { lu: -10, pan: -0.3, send: 0.25, lo: 48 }], kong: ['kong', { lu: -7, pan: -0.2, send: 0.35, calm: 1 }], tro: ['tro', { lu: -1.5, pan: -0.1, send: 0.4 }], fl: ['flute', { lu: -1.5, pan: 0.08, send: 0.5, calm: 1 }],
    str: ['strings', { mid: 60, send: 0.4, calm: 1 }], horn: ['horn', { lu: -6, pan: -0.25, send: 0.4 }], bass: ['upright', { lo: 33 }], run: ['roneat', { pan: 0.45, send: 0.3, lo: 72, layer: 'first' }], br: ['brass', { lu: -7, pan: 0.1, send: 0.4, layer: 'fin' }],
  },
  grooves: {
    a: { skor: 'x.......x...x...', skorMid: '......x......x..', skorSlap: '....x.....x...x.', ching: 'x.......x.......', chap: '....x.......x...', shaker: 'o.o.o.o.o.o.o.o.' },
    b: { skor: 'x..x....x...x...', skorMid: '......x....x.x..', skorSlap: '..x.x...x.x...xx', ching: 'x.......x.......', chap: '....x.......x...', kickSoft: 'x.......x.......', shaker: 'xoxoxoxoxoxoxoxo', tamb: '....x.......x...' },
    c: { skor: 'x...x...x..xx...', skorMid: '..x...x...x...x.', skorSlap: '.......x.....x.x', ching: 'x...x...x...x...', chap: '..x...x...x...x.', kick: 'x...x...x...x...' },
    d: { ching: 'x.......x.......', chap: '....x.......x...', skor: 'x.......x.......' },
    fill: { skor: 'x..x..x.x.x.xxxx', skorSlap: '..x..x.x.x.x....', skorMid: '' },
  },
  kit: { shaker: { layer: 'sp' }, kickSoft: { layer: 'sp' }, tamb: { layer: 'fin' }, skorMid: { layer: '' } }, crash: false,
  parts: {
    I: { ch: 'C5|C5|F|G', dr: 'd', fill: 'fill', str: '@x - - - - - - -', kong: 'c4 . g4 . c5 . g4 .|c4 . g4 . d5 . g4 .|f4 . c5 . a4 . c5 .|g4 . d5 . g4 . a4 .', fl: 'g5 - - - - - e5 g5|a5 - - - - - - -|c6 - - a5 g5 - e5 -|d5 - - - - - . .', gong: 'c4 - - - - - - -|. . . . . . . .|. . . . . . . .|. . . . . . . .' },
    A: { ch: 'C|C|Am|G|F|C|Dm G|C', dr: 'a', lead8: '= lead', bass: '$1 . . . 5 . . .', str: '@x - - - - - - -', kong: 'c4 . g4 . e4 . g4 .|c4 . g4 . e4 . d4 .|a3 . e4 . c4 . e4 .|g4 . d4 . b3 . d4 .|f4 . c4 . a3 . c4 .|c4 . g4 . e4 . g4 .|d4 . a4 . g4 . d4 .|c4 . g4 . c5 . . .',
      lead: 'c5 - d5 e5 - - g5 -|e5 - d5 c5~ - - - -|a4 - c5 d5 - - e5 -|d5~ - - - - - . .|a5 - g5 e5 - - d5 e5|g5 - e5 d5 c5 - d5 -|a4 - c5 d5 e5 - d5 -|c5~ - - - - - . .', run: '#0 1 2 1 3 2 1 2 4 3 2 3 1 2 1 0', br: '. . . . . . . .|. . . . g4 - c5 -|. . . . . . . .|. . . . g4 - d5 -|. . . . . . . .|. . . . e5 - g5 -|. . . . . . . .|. . . . e5 - c5 -' },
    A2: { from: 'A', dr: 'b', fill: 'fill', tro: 'c5 - d5 e5 - - g5 -|e5 - d5 c5 - - - -|a4 - c5 d5 - - e5 -|d5 - - - - - . .|a5 - g5 e5 - - d5 e5|g5 - e5 d5 c5 - d5 -|a4 - c5 d5 e5 - d5 -|c5 - - - - - . .', low: '#0 . 2 . 1 . 2 .',
      lead: 'c5 d5 e5 d5 e5 g5 a5 g5|e5 g5 e5 d5 c5~ - - -|a4 c5 d5 c5 d5 e5 g5 e5|d5 e5 d5 c5 d5~ - - -|a5 g5 a5 c6 a5 g5 e5 d5|g5 a5 g5 e5 d5 c5 d5 e5|a4 c5 d5 e5 g5 e5 d5 e5|c5~ - - - - - . .' },
    A3: { from: 'A2', horn: 'c4 - - - e4 - - -|g4 - - - - - - -|a4 - - - e4 - - -|d4 - - - - - - -|c4 - - - a4 - - -|g4 - - - e4 - - -|f4 - - - g4 - - -|e4 - - - - - . .' },
    B: { ch: 'Am|Em|F|C|Dm|Am|F|G', dr: 'b', fill: 'fill', bass: '$1 . . 1 5 . . .', str: '@x - - - - - - -', low: '#0 . 2 . 3 . 2 .', kong: 'a3 . e4 . a4 . e4 .|e4 . b3 . g4 . b3 .|f4 . c4 . a4 . c4 .|c4 . g4 . e4 . g4 .|d4 . a4 . f4 . a4 .|a3 . e4 . c4 . e4 .|f4 . c4 . a4 . c4 .|g4 . d4 . b4 . d4 .', horn: '. . . . . . . .|. . . . b3 - e4 -|. . . . . . . .|. . . . g4 - e4 -|. . . . . . . .|. . . . e4 - c4 -|a4 - - - - - - -|g4 - - - - - . .',
      tro: 'a5 - - - g5 - e5 -|g5 - - - - - - -|a5 - - g5/c6 - - a5 -|g5 - - - e5 - - -|d5 - - e5 g5 - a5 -|e5 - - - c5 - a4 -|c5 - d5 e5 g5 - a5 -|g5 - - - - - . .', fl: '. . . . . . . .|. . . . d6 - b5 -|. . . . . . . .|. . . . c6 - g5 -|. . . . . . . .|. . . . a5 - e5 -|. . . . . . . .|. . . . b5 - d6 -', run: '#4 3 2 1 4 3 2 1 5 4 3 2 3 2 1 0' },
    C: { ch: 'C|G|Am|G|F|C|Dm|G', dr: 'c', fill: 'fill', bass: '$1 . 1 . 5 . 1 .', kong: 'c5 - - - g4 - - -|d5 - - - g4 - - -|e5 - - - a4 - - -|d5 - - - g4 - - -|c5 - - - a4 - - -|e5 - - - c5 - - -|d5 - - - a4 - - -|g4 - - - d5 - - -', str: '@x . x . . x . x', br: 'c5 - - - - - . .|d5 - - - - - . .|e5 - - - - - . .|d5 - - - - - . .|f5 - - - - - . .|e5 - - - - - . .|d5 - - - a5 - . .|g5 - - - - - . .', lead8: '= lead',
      lead: 'c6 a5 g5 e5 g5 e5 d5 c5 d5 e5 g5 a5 c6 . . .|. . . . . . . . g5 a5 g5 e5 d5 e5 g5 .|a5 g5 e5 d5 e5 d5 c5 a4 c5 d5 e5 g5 a5 . . .|. . . . . . . . d5 e5 g5 a5 g5 e5 d5 .|c6 a5 g5 a5 g5 e5 d5 e5 d5 c5 a4 c5 d5 e5 g5 a5|g5 . e5 . d5 . c5 . e5 . d5 . c5 . . .|d5 e5 d5 c5 a4 c5 d5 e5 g5 e5 g5 a5 c6 a5 g5 e5|d5~ - - - - - - - g5~ - - - - - - -' },
  },
});
angkor.inst.gong = ['gong', { send: 0.3, fixed: 1, calm: 1 }];

// アンコール ネオンナイト: the five tones again, now in A minor and with the lights on — roneat and gong circle riding on a machine:
// big four-to-the-floor drums, running synth bass, a saw lead that answers the bamboo; the fiddle has the bridge
const angkorneon = S({
  gain: 1.05, bpm: 144, room: { sec: 1.8 }, echo: 0.75, form: 'I A A2 B A3 C B2', loop: 1,
  inst: {
    lead: ['synlead', { lu: -1, pan: 0.05, send: 0.3, echo: 0.3 }], ron: ['roneat', { lu: -2, pan: 0.28, send: 0.3, calm: 1 }], kong: ['kong', { lu: -8, pan: -0.35, send: 0.35, calm: 1 }], tro: ['tro', { lu: -1.5, pan: -0.1, send: 0.45, echo: 0.2 }], bass: ['synbass', { lu: -3, lo: 33 }],
    fig: ['synpluck', { lu: -10, pan: -0.42, lo: 57, send: 0.2, echo: 0.25, calm: 1 }], str: ['strings', { mid: 64, send: 0.35, calm: 1 }], cho: ['choir', { mid: 62, send: 0.5, calm: 1 }], bell: ['bellsyn', { pan: 0.45, lo: 69, send: 0.4, layer: 'first' }], br: ['brass', { lu: -5, pan: -0.15, send: 0.35 }], stab: ['brass', { pan: 0.25, mid: 62, send: 0.25, layer: 'fin' }],
  },
  grooves: {
    a: { kickBig: 'x...x...x...x...', snareBig: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', hatOpen: '..x...x...x...x.', skorMid: '......x....x..x.', ching: 'x.......x.......' },
    b: { kickBig: 'x...x...x...x..x', snareBig: '....x.......x..o', hat: 'xoxoxoxoxoxoxoxo', hatOpen: '..x...x...x...x.', skor: 'x..x....x..x....', skorMid: '......x....x.x..', skorSlap: '..x.x...x.x...xx', clap: '....x.......x...', ching: 'x...x...x...x...' },
    c: { skor: 'x..x..x.x..x..x.', skorMid: '..x..x....x..x..', skorSlap: '....x..x....x..x', ching: 'x.......x.......', chap: '....x.......x...', kickBig: 'x.......x.......' },
    d: { kickBig: 'x.......x.......', ching: 'x.......x.......', chap: '....x.......x...', skor: 'x.....x.x.....x.' },
    fill: { kickBig: 'x...x...x...x...', snareBig: '....x..xx.xxxxXX', skorSlap: '..x..x.x.x.x....', swell: 'x...............' },
  },
  kit: { hatOpen: { layer: 'sp' }, skorSlap: { layer: 'sp' }, skorMid: { layer: '' }, clap: { layer: 'fin' } },
  parts: {
    I: { ch: 'Am|Am|F|G', dr: 'd', fill: 'fill', bass: '$1 - - - - - - -', cho: '@x - - - - - - -', fig: '#0 1 2 3 2 1 2 3 4 3 2 3 2 1 2 1', ron: 'a4 c5 d5 e5 g5 e5 d5 c5|a4 c5 d5 e5 a5 g5 e5 d5|c5 d5 e5 g5 a5 g5 e5 c5|d5 e5 g5 a5 c6 a5 g5 e5', kong: 'a3 . e4 . a4 . e4 .|a3 . e4 . c5 . e4 .|f4 . c5 . a4 . c5 .|g4 . d5 . b4 . d5 .' },
    A: { ch: 'Am|Am|F|G|Am|C|F G|Am', dr: 'a', bass: '$1 . 1 8 . 1 5 7', fig: '#0 1 2 3 2 1 2 3 4 3 2 3 2 1 2 1', str: '@x - - - - - - -', bell: '#0 . 2 . 4 . 2 . 3 . 2 . 4 . 3 .', stab: '@x . . x . . x .', kong: 'a3 . e4 . a4 . e4 .|a3 . e4 . c5 . e4 .|f4 . c5 . a4 . c5 .|g4 . d5 . b4 . d5 .|a3 . e4 . a4 . e4 .|c4 . g4 . e4 . g4 .|f4 . c5 . g4 . d5 .|a3 . e4 . a4 . . .',
      ron: 'a5 - e5 g5 - e5 d5 e5|c5 d5 e5 d5 c5 - a4 -|c5 - d5 e5 - g5 a5 -|g5 a5 g5 e5 d5 - - .|a5 - c6 a5 - g5 e5 g5|e5 g5 e5 d5 c5 - d5 e5|a5 - g5 e5 d5 e5 g5 e5|a5 - - - - - . .' },
    A2: { from: 'A', dr: 'b', fill: 'fill', lead: '. . . . . . . .|. . . . . a5 c6 d6|e6 - - - d6 - c6 -|d6 - - - - - . .|. . . . . . . .|. . . . . e5 g5 a5|c6 - - a5 b5 - - g5|a5 - - - - - . .' },
    A3: { from: 'A', dr: 'b', fill: 'fill', lead: '= ron', br: 'a4 - - - - - e4 -|c5 - - - - - - -|f4 - - - a4 - - -|g4 - - - b4 - - -|c5 - - - - - e5 -|g5 - - - e5 - - -|f5 - - - d5 - - -|e5 - - - - - . .', ron: 'a5 c6 a5 g5 e5 g5 a5 e5|g5 e5 d5 e5 c5 d5 e5 g5|a5 g5 e5 c5 d5 e5 g5 a5|b5 a5 g5 e5 d5 e5 g5 d5|e5 g5 a5 c6 a5 g5 e5 a5|g5 e5 c5 d5 e5 g5 a5 g5|a5 c6 a5 g5 b5 d6 b5 g5|a5~ - - - - - . .' },
    B: { ch: 'F|G|Em|Am|F|G|C|E', dr: 'b', fill: 'fill', bass: '$1 . 1 . 5 . 1 8', str: '@x - - - - - - -', fig: '#4 3 2 1 4 3 2 1 5 3 2 1 5 3 2 1', stab: '@x - - x - - x -', bell: '#4 . 3 . 2 . 3 . 5 . 4 . 3 . 4 .',
      tro: 'a5 - - - c6 - a5 g5|b5 - - - - a5 g5 -|e5 - g5 - b5 - - g5|a5 - - - - - e5 g5|a5 - - - c6 - d6 c6|b5 - d6 - - - b5 -|c6 - b5 - g5 - e5 -|g#5 - - - b5 - - -', ron: '. . . . . . . .|. . . . . . d6 b5|. . . . . . . .|. . e5 g5 a5 c6 . .|. . . . . . . .|. . . . . . d6 b5|. . . . . . . .|e5 g#5 b5 e6 d6 b5 g#5 e5' },
    B2: { from: 'B', lead: '= tro', cho: '@x - - - - - - -', br: '. . . . f4 a4 c5 -|. . . . g4 b4 d5 -|. . . . e4 g4 b4 -|. . . . a4 c5 e5 -|. . . . f4 a4 c5 -|. . . . g4 b4 d5 -|c5 - - e5 - - g5 -|g#5 - - - - - . .' },
    C: { ch: 'Am|G|F|E|Am|G|F|E', dr: 'c', fill: 'fill', bass: '$1 - - 1 . . 5 .', cho: '@x - - - - - - -', kong: 'a4 - - - e4 - - -|g4 - - - d4 - - -|f4 - - - c5 - - -|e4 - - - b4 - - -|a4 - - - c5 - - -|b4 - - - d5 - - -|c5 - - - a4 - - -|b4 - - - e4 - - -',
      ron: 'a5 g5 e5 d5 e5 d5 c5 a4 c5 d5 e5 g5 a5 . . .|. . . . . . . . b5 a5 g5 d5 e5 g5 b5 .|c6 a5 g5 e5 g5 e5 d5 c5 d5 e5 g5 a5 c6 . . .|. . . . . . . . b5 g#5 e5 d5 e5 g#5 b5 .|a5 c6 a5 g5 a5 g5 e5 d5 e5 d5 c5 d5 e5 g5 a5 c6|d6 b5 g5 d5 g5 b5 d6 g6 d6 b5 g5 d5 b4 d5 g5 b5|c6 a5 f5 c5 f5 a5 c6 f6 c6 a5 f5 c5 a4 c5 f5 a5|b5~ - - - - - - - e6~ - - - - - - -',
      lead: '. . . . . . e6 -|d6 - - - - - . .|. . . . . . c6 -|b5 - - - - - . .|e6 - - - c6 - - -|d6 - - - b5 - - -|c6 - - - a5 - - -|b5 - - - e6 - - -' },
  },
});

// プノンペンの夕ぐれ: a dance band of an evening by the river — small organ, twanging guitar, round-dance drums, roneat answering, fiddle singing
const phnompenh = S({
  gain: 1.13, bpm: 140, swing: [0.25, 0.1], room: { sec: 1.2 }, echo: 0.5, form: 'I A A2 B A2 C', loop: 1,
  inst: {
    lead: ['organ', { lu: -1, pan: 0.1, send: 0.25, echo: 0.12 }], gtr: ['twang', { lu: -5, pan: -0.3, send: 0.25, mid: 57 }], ron: ['roneat', { lu: -4, pan: 0.32, send: 0.25 }], tro: ['tro', { lu: 0, pan: -0.08, send: 0.35, echo: 0.15 }], bass: ['ebass', { lo: 31 }],
    org2: ['organ', { pan: 0.38, mid: 62, send: 0.3 }], acc: ['accordion', { lu: -10, pan: 0.35, mid: 64, send: 0.3, calm: 1 }], fig: ['roneat', { lu: -11, pan: 0.45, lo: 69, send: 0.25, layer: 'first' }], br: ['brass', { lu: -8, pan: 0.15, mid: 62, send: 0.25, layer: 'fin' }], cha: ['chapey', { lu: -9, pan: -0.42, lo: 57, send: 0.2, calm: 1 }],
  },
  grooves: {
    a: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', skorMid: '..x...x...x...x.', skorSlap: '.......x......xx', hat: 'x.x.x.x.x.x.x.x.', cowbell: 'x...x...x...x...', shaker: 'oxoxoxoxoxoxoxox' },
    b: { kick: 'x..x..x.x..x..x.', snare: '....x..x....x..o', skor: '......x.......x.', skorMid: '..x..x....x..x..', skorSlap: '.......x...x..xx', hat: 'xoxoxoxoxoxoxoxo', cowbell: 'x...x...x...x.x.', tamb: '....x.......x...', chap: '....x.......x...', ching: 'x.......x.......' },
    c: { kick: 'x...x...x...x...', skor: 'x..x..x...x.x...', skorMid: '..x..x..x..x..x.', skorSlap: '....x..x....x.xx', chap: '....x.......x...', ching: 'x.......x.......', clap: '....x.......x...' },
    d: { ching: 'x.......x.......', chap: '....x.......x...', skorMid: 'x..x..x.x..x..x.' },
    fill: { snare: '....x..xx.xxxxXx', skorSlap: '..x.xx.x........' },
  },
  kit: { cowbell: { layer: 'sp', v: 0.18 }, shaker: { layer: 'sp' }, tamb: { layer: 'fin' } },
  parts: {
    I: { ch: 'Am|Am|F|G', dr: 'd', fill: 'fill', acc: '@x - - - - - - -', cha: '#0 . 2 3 . 2 1 2', gtr: '. . . . . . . .|. . . . a3 c4 d4 e4|. . . . . . . .|g4 - e4 - d4 - b3 -', bass: '$1 . . 1 . . 5 .' },
    A: { ch: 'Am|Am|D|Am|F|G|Em|Am', dr: 'a', bass: '$1 . . 1 5 . 8 5', gtr: '@. . x . . . x x', org2: '@x . . . . . . .', cha: '#0 . 2 1 . 2 3 .', fig: '#2 1 2 3 4 3 2 3 4 5 4 3 2 1 2 1', br: '@x . . x . . . .',
      lead: 'e5 - e5 g5 . a5 g5 e5|d5 - e5 c5 - a4 . .|d5 - d5 e5 . f#5 e5 d5|e5 - c5 a4 - - . .|a5 - a5 c6 . a5 g5 a5|b5 - g5 d5 - g5 . .|e5 - g5 a5 g5 e5 d5 c5|a4 - - - . . . .',
      ron: '. . . . . . . .|. . . . . . . . . . a5 g5 e5 d5 c5 a4|. . . . . . . .|. . . . . . . . . . e5 g5 a5 g5 e5 g5|. . . . . . . .|. . . . . . . . . . d6 b5 a5 g5 a5 b5|. . . . . . . .|. . . . . . . . a4 c5 d5 e5 g5 e5 d5 c5' },
    A2: { from: 'A', ch: 'Am|Am|D|Am|F|G|F G|Am', dr: 'b', fill: 'fill', tro: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|a5 - - c6 - a5 - -|b5 - - g5 - - - -|c6 - a5 - b5 - g5 -|a5 - - - - - . .',
      lead: 'e5 - e5 g5 . a5 g5 e5|d5 - e5 c5 - a4 . .|d5 - d5 e5 . f#5 e5 d5|e5 - c5 a4 - - . .|a5 - a5 c6 . a5 g5 a5|b5 - g5 d5 - g5 . .|c6 - a5 g5 b5 - g5 d5|a5 - - - . a5 g5 .' },
    B: { ch: 'C|G|Am|Em|F|C|Dm|E7', dr: 'a', fill: 'fill', bass: '$1 . 5 . 8 . 5 3', gtr: '@. x . x . x . x', org2: '@x - - - - - - -', acc: '@x - - - - - - -', fig: '#4 3 2 1 4 3 2 1 5 4 3 2 5 4 3 2', br: '@x - - - . . . .',
      tro: 'g5 - - - e5 - g5 -|d5 - - - - - c5 d5|e5 - - - c5 - e5 -|b4 - - - d5 - e5 -|a5 - - - c6 - a5 -|g5 - - - e5 - - -|f5 - e5 - d5 - a5 -|g#5 - - - b5 - e5 -', ron: '. . . . c6 g5 e5 g5 c6 . . . . . . .|. . . . . . . . b5 g5 d5 g5 b5 . . .|. . . . a5 e5 c5 e5 a5 . . . . . . .|. . . . . . . . g5 e5 b4 e5 g5 . . .|. . . . . . . . . . . . . . . .|. . . . . . . . c6 g5 e5 g5 c6 . . .|. . . . . . . . . . . . . . . .|b5 . g#5 . e5 . g#5 . b5~ - - - - - - -' },
    C: { ch: 'Am|Am|Dm|Am|Am|Am|F|E7', dr: 'c', fill: 'fill', bass: '$1 . 1 . . 5 7 8', br: '@x . . . . . x x', org2: '@. . . . x . x .',
      gtr: 'a3 . a3 c4 . d4 . e4|. . g4 e4 d4 c4 a3 .|d4 . d4 f4 . g4 . a4|. . g4 e4 d4 c4 a3 .|a3 . a3 c4 . d4 . e4|. . a4 g4 e4 d4 c4 .|f4 . f4 a4 . c5 . a4|g#4 - - - b4 - e4 -', ron: '. . . . . . . .|a5 g5 e5 g5 e5 d5 c5 d5 c5 a4 c5 d5 e5 . . .|. . . . . . . .|e5 d5 e5 g5 a5 g5 a5 c6 a5 g5 e5 d5 e5 . . .|. . . . . . . .|c6 a5 g5 a5 g5 e5 d5 e5 d5 c5 a4 c5 a4 . . .|a5~ - - - - - - - c6~ - - - - - - -|b5~ - - - - - - - g#5 a5 b5 c6 d6 b5 g#5 e5' },
  },
});

// ボコーの霧: twelve-eight like long steps uphill; flute over harp, choir and horns, much air
const bokor = S({
  gain: 1.13, bpm: 116, key: 0, room: { sec: 2.8 }, echo: 0.6667, form: 'I A A2 B A2 C', loop: 1,
  inst: {
    lead: ['flute', { lu: 0, pan: 0.05, send: 0.5, echo: 0.2 }], har: ['harp', { pan: -0.35, lo: 50, send: 0.4, calm: 1 }], str: ['strings', { mid: 62, send: 0.45, calm: 1 }], hi: ['strings', { lu: -3, pan: 0.15, send: 0.45 }], cho: ['choir', { mid: 66, send: 0.5 }], horn: ['horn', { lu: -5, pan: -0.2, send: 0.45 }],
    vib: ['vibes', { lu: -3, pan: 0.3, send: 0.45, calm: 1 }], bass: ['upright', { lo: 33 }], tro: ['tro', { lu: -4, pan: -0.25, send: 0.5 }], kong: ['kong', { lu: -11, pan: 0.4, send: 0.45, lo: 62, layer: 'first' }], br: ['brass', { pan: 0.1, send: 0.4, mid: 62, layer: 'fin' }], gl: ['glock', { lu: -13, pan: 0.45, send: 0.5, lo: 81, layer: 'sp' }],
  },
  grooves: {
    a: { kickSoft: 'x.....x..x..', rim: '...x.....x..', ride: 'x.xx.xx.xx.x', shaker: 'xooxooxooxoo' },
    b: { kick: 'x....xx..x..', snare: '...x..o..x.o', ride: 'x.xx.xx.xx.x', shaker: 'XoxXoxXoxXox', skorMid: '..x..x..x..x', tamb: '...x.....x..' },
    c: { kickSoft: 'x...........', triangle: 'x.....x.....', shaker: 'o..o..o..o..' },
    fill: { snare: '...x..x.xxXx', skorMid: 'x..x..xxx...', skor: '......x..x..' },
  },
  kit: { shaker: { layer: 'sp' }, skorMid: { layer: 'sp', v: 0.4 }, tamb: { layer: 'fin' }, snare: { } },
  parts: {
    I: { ch: 'Dadd9|G|Dadd9|A7sus4', dr: 'c', har: '#0 1 2 3 4 5 6 5 4 3 2 1', str: '@x - - - - - - - - - - -', vib: '. . . . . . . . . . . .|d5 - - b4 - - g5 - - - - -|. . . . . . . . . . . .|e5 - - d5 - - a5 - - - - -' },
    A: { ch: 'Dadd9|Bm7|Gmaj7|A|D|F#m7|G|A7sus4 A', dr: 'a', bass: '$1 . . . . 1 5 . . . . .', har: '#0 1 2 3 4 3 2 3 4 5 4 3', str: '@x - - - - - - - - - - -', gl: '#0 . . 2 . . 1 . . 3 . .', kong: '#0 . 1 2 . 1 3 . 2 1 . 2', br: '@x - - - - - . . . . . .',
      lead: 'a5 - - - - f#5 a5 - - b5 - -|d6 - - - - b5 a5 - - f#5 - -|b5 - - - - a5 g5 - - d5 - -|e5 - - - - - - - - . f#5 g5|a5 - - - - f#5 d6 - - a5 - -|c#6 - - - - a5 f#5 - - e5 - -|g5 - - b5 - - d6 - - g5 - -|e5 - - - - - a5 - - - - -' },
    A2: { from: 'A', ch: 'Dadd9|Bm7|Gmaj7|A|D|F#m7|G A|D', dr: 'b', fill: 'fill', horn: 'd4 - - - - - f#4 - - - - -|b3 - - - - - d4 - - - - -|b3 - - - - - d4 - - - - -|c#4 - - - - - e4 - - - - -|f#4 - - - - - a4 - - - - -|e4 - - - - - c#4 - - - - -|b3 - - d4 - - e4 - - c#4 - -|d4 - - - - - - - - . . .', hi: '= lead',
      lead: 'a5 - - - - f#5 a5 - - b5 - -|d6 - - - - b5 a5 - - f#5 - -|b5 - - - - a5 g5 - - d5 - -|e5 - - - - - - - - . f#5 g5|a5 - - - - f#5 d6 - - a5 - -|c#6 - - - - a5 f#5 - - e5 - -|g5 - - b5 - - e6 - - c#6 - -|d6 - - - - - - - - . . .' },
    B: { ch: 'Bbmaj7|C|D|D|Bbmaj7|C|Em7|A7sus4 A7', dr: 'b', fill: 'fill', bass: '$1 . . 1 . . 5 . . 8 . .', har: '#0 1 2 3 4 5 6 5 4 3 2 1', cho: '@x - - - - - - - - - - -', gl: '#3 . . 2 . . 1 . . 2 . .', kong: '#3 . 2 1 . 2 3 . 2 1 . 0', br: '@x - - - - - x - - - - -',
      hi: 'f5 - - - - d5 f5 - - a5 - -|g5 - - - - e5 g5 - - c6 - -|a5 - - - - - f#5 - - - - -|. . . d5 - e5 f#5 - g5 a5 - -|d6 - - - - bb5 f5 - - d5 - -|e5 - - g5 - - c6 - - e6 - -|d6 - - b5 - - g5 - - e5 - -|a5 - - - - - c#6 - - e6 - -', horn: '= hi', tro: '. . . . . . . . . . . .|. . . . . . . . . . . .|. . . . . . a5 - - b5 - a5|f#5 - - - - - d5 - - - - -|. . . . . . . . . . . .|. . . . . . . . . . . .|. . . . . . . . . . . .|. . . . . . . . . . . .' },
    C: { ch: 'Gmaj7|F#m7|Em7|Dadd9|Gmaj7|F#m7|Em7|A7sus4', dr: 'c', fill: 'fill', bass: '$1 - - - - - - - - - - -', har: '#0 . 1 2 . 3 4 . 3 2 . 1', str: '@x - - - - - - - - - - -', lead: '. . . . . . . . . . . .|. . . . . . . . . . . .|. . . . . . . . . . . .|. . . . . . . . . . . .|d6 - - - - - b5 - - - - -|c#6 - - - - - a5 - - - - -|b5 - - - - - g5 - - e5 - -|a5 - - - - - - - - - - -',
      vib: 'b5 - - a5 - - f#5 - - d5 - -|e5 - - - - - c#5 - - - - -|g5 - - f#5 - - e5 - - b4 - -|d5 - - - - - a4 - - - - -|b5 - - a5 - - f#5 - - d5 - -|e5 - - - - - c#5 - - a5 - -|g5 - - f#5 - - e5 - - g5 - -|a5 - - b5 - - d6 - - e6 - -', tro: '. . . . . . . . . . . .|. . . . . . a4 - - c#5 - -|b4 - - - - - . . . . . .|. . . . . . f#5 - e5 d5 - -|. . . . . . . . . . . .|. . . . . . . . . . . .|. . . . . . . . . . . .|. . . . . . . . . . . .' },
  },
});

// バッタンバンの田んぼ: wheels over rail joints in the snare, lute strumming off the beat, fiddle and roneat in F with five tones
const battambang = S({
  gain: 1.29, bpm: 156, swing: [0.25, 0.08], room: { sec: 0.9 }, echo: 0.5, form: 'I A A2 B A2 C', loop: 1,
  inst: {
    lead: ['tro', { lu: 0, pan: 0.05, send: 0.25 }], ron: ['roneat', { lu: -4, pan: 0.32, send: 0.2 }], cha: ['chapey', { lu: -7, pan: -0.32, mid: 60, send: 0.15, calm: 1 }], pic: ['chapey', { lu: -9, pan: -0.42, lo: 60, send: 0.15, layer: 'sp' }], bass: ['upright', { lo: 31 }], acc: ['accordion', { lu: -8, pan: 0.38, mid: 65, send: 0.2, calm: 1 }],
    fl: ['flute', { lu: 0, pan: -0.12, send: 0.35 }], run: ['roneat', { lu: -11, pan: 0.45, lo: 72, send: 0.2, layer: 'first' }], whi: ['whistle', { lu: -6, pan: 0.2, send: 0.3, layer: 'fin', oct: 1 }],
  },
  grooves: {
    a: { kick: 'x...x...x...x...', brush: 'ooXoooXoooXoooXo', rim: '..x...x...x...x.', wood: '', shaker: 'x...x...x...x...' },
    b: { kick: 'x...x...x...x...', snare: 'ooXoooXoooXoooXx', hat: '..x...x...x...x.', skorMid: 'x..x......x..x..', skorSlap: '......x.......x.', tamb: '..x...x...x...x.', chap: '....x.......x...' },
    c: { kick: 'x...x...x...x...', snare: 'xoxoxoxoxoxoxoxo', skor: 'x.....x...x.....', skorSlap: '....x..x....x..x', wood: 'x.x...x.x.x...x.' },
    d: { brush: 'ooXoooXoooXoooXo', wood: 'x.....x.........' },
    fill: { snare: 'xxxxXxxxXxXxXXXX', skorSlap: '....x...x.x.....' },
  },
  kit: { tamb: { layer: 'fin' }, shaker: { layer: 'sp' }, snare: { }, brush: { }, hat: { layer: 'sp' } },
  parts: {
    I: { ch: 'F|F|Bb|C7', dr: 'd', fill: 'fill', bass: '$1 . 5 . 1 . 5 .', cha: '@. x . x . x . x', acc: '. . . . . . . .|c5+f5+a5 - . c5+f5+a5 - - - -|. . . . . . . .|c5+e5+bb5 - . c5+e5+bb5 - - - -' },
    A: { ch: 'F|F|Bb|F|C|Bb|F C|F', dr: 'a', bass: '$1 . 5 . 1 . 5 3', cha: '@. x . x . x . x', pic: '#0 2 1 2 0 2 1 3', run: '#1 2 3 2 4 3 2 3 5 4 3 4 2 3 2 1',
      lead: 'c5 - f5 g5 a5 - g5 f5|a5 - c6 a5 g5 - f5 -|d5 - f5 d6 - c6 a5 g5|a5 - - f5 - - c5 -|g5 - g5 a5 g5 - e5 c5|f5 - f5 g5 f5 - d5 c5|f5 - a5 g5 - e5 c5 e5|f5 - - - . . c5 d5', whi: 'a5 - - - - - - -|c6 - - - - - a5 -|bb5 - - - - - - -|a5 - - - - - - -|g5 - - - - - - -|f5 - - - - - - -|a5 - - - g5 - - -|f5 - - - - - . .' },
    A2: { from: 'A', dr: 'b', fill: 'fill', ron: 'c5 d5 f5 g5 a5 c6 a5 g5|f5 g5 a5 c6 a5 g5 f5 d5|d5 f5 g5 bb5 d6 c6 a5 g5|a5 c6 a5 g5 f5 g5 f5 d5|c5 e5 g5 a5 g5 e5 d5 e5|d5 f5 g5 a5 f5 d5 c5 d5|f5 g5 a5 f5 g5 e5 c5 e5|f5~ - - - . . . .',
      lead: 'c5 - f5 g5 a5 - g5 f5|a5 - c6 a5 g5 - f5 -|d5 - f5 d6 - c6 a5 g5|a5 - - f5 - - c5 -|g5 - g5 a5 g5 - e5 c5|f5 - f5 g5 f5 - d5 c5|a5 - c6 d6 - c6 a5 g5|f5 - - - . . . .' },
    B: { ch: 'Dm|Am|Bb|F|Gm|Dm|G7|C7', dr: 'a', fill: 'fill', bass: '$1 . 5 . 8 . 5 3', cha: '@. x . x . x . x', acc: '@x - - - - - - -', pic: '#3 2 1 2 3 2 1 2', run: '#4 3 2 1 4 3 2 1 5 4 3 2 5 4 3 2',
      fl: 'd6 - - c6 a5 - f5 -|e5 - - - c5 - e5 -|f5 - - g5 a5 - bb5 -|a5 - - - - - . .|bb5 - - a5 g5 - d5 -|f5 - - - a5 - d5 -|g5 - b5 - d6 - b5 -|c6 - - - g5 - e5 -', whi: 'f5 - - - - - - -|e5 - - - - - - -|d5 - - - - - - -|c5 - - - - - . .|d5 - - - - - - -|f5 - - - - - - -|g5 - - - - - - -|g5 - - - - - . .', ron: '. . . . . . . .|. . . . . . . . a5 g5 e5 g5 a5 . . .|. . . . . . . .|. . . . . . . . c6 a5 f5 a5 c6 . . .|. . . . . . . .|. . . . . . . . d6 a5 f5 a5 d6 . . .|. . . . . . . .|c6 bb5 g5 e5 g5 e5 c5 e5 g5 bb5 c6 . . . . .' },
    C: { ch: 'C7|C7|F|F|C7|C7|Bb|C7', dr: 'c', fill: 'fill', bass: '$1 . 1 . 1 . 1 .', cha: '@x x . x x . x .', acc: 'c5+e5+bb5 - . c5+e5+bb5 - - - .|. . . . . . . .|c5+f5+a5 - . c5+f5+a5 - - - .|. . . . . . . .|c5+e5+bb5 - . c5+e5+bb5 - - - .|. . . . . . . .|d5+f5+bb5 - . d5+f5+bb5 - - - .|c5+e5+bb5 - - - c5+e5+bb5 - - -',
      ron: '. . . . . . . .|c5 d5 e5 g5 e5 g5 a5 c6 a5 g5 e5 d5 c5 . . .|. . . . . . . .|f5 g5 a5 c6 a5 c6 d6 f6 d6 c6 a5 g5 f5 . . .|. . . . . . . .|g5 e5 g5 a5 c6 a5 g5 e5 d5 e5 g5 e5 c5 . . .|d6~ - - - - - - - bb5~ - - - - - - -|c6 a5 g5 e5 a5 g5 e5 c5 g5 e5 d5 c5 d5 e5 g5 bb5', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|e5 - - g5 - - e5 -|c5 - - - - - . .|d5 - - f5 - - bb5 -|g5 - - - e5 - - -' },
  },
});

// after the race: unhurried, the motif again
const result = S({
  gain: 1.2, bpm: 104, swing: [0.5, 0.33], room: { sec: 1.2 }, form: 'A B A2 C', loop: 0, crash: false,
  inst: { lead: ['vibes', { lu: -1, pan: 0.15, send: 0.35 }], cla: ['clarinet', { lu: -1, pan: -0.15, send: 0.3 }], keys: ['epiano', { pan: -0.25, mid: 62, send: 0.2 }], bass: ['upright', { lo: 33 }], gl: ['glock', { lu: -8, pan: 0.4, send: 0.4, oct: 1 }], str: ['strings', { mid: 65, send: 0.35 }] },
  grooves: { a: { kickSoft: 'x...x...', brush: '..X.o.X.', hat: '..x...x.', woodHi: '.......x' }, fill: { brush: '..XxoxXx', wood: 'x..x..x.' } },
  parts: {
    A: { ch: 'Cmaj7|Am7|Fmaj7|G7|Cmaj7|Am7|Dm7 G7|C6', dr: 'a', keys: '@. . x . . x . .', bass: '$1 . 5 . 8 . 5 a', lead: 'e5 - g5 c6 - b5 g5 -|a5 - - e5 - - . .|c5 - f5 a5 - g5 f5 -|g5 - - d5 - - . .|e5 - g5 c6 - d6 b5 -|c6 - - a5 - g5 e5 -|f5 - a5 - g5 - b4 -|c5 - - - . . . .', gl: '. . . . . . . .|. . . . . e5 a5 .|. . . . . . . .|. . . . . d5 g5 .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . g5 . c6 .' },
    A2: { from: 'A', fill: 'fill', cla: '= lead', str: '@x - - - - - - -' },
    B: { ch: 'Fmaj7|Em7|Dm7|Cmaj7|Fmaj7|Em7|D7|G7', dr: 'a', fill: 'fill', keys: '@x . . x . . x .', bass: '$1 . 3 . 5 . 3 a', str: '@x - - - - - - -', cla: 'a5 - - g5 - e5 c5 -|g5 - - - - - . .|f5 - - e5 - d5 a4 -|e5 - - - - - . .|a5 - - c6 - a5 g5 -|b5 - - g5 - - e5 -|f#5 - a5 - c6 - a5 -|b5 - - - g5 - - -' },
    C: { ch: 'Am7|D7|Gmaj7|Em7|Am7|D7|Dm7|G7', dr: 'a', fill: 'fill', keys: '@. . x . . x . .', bass: '$1 . 5 . 8 . 5 a', lead: 'c6 - - e5 - - c6 b5|a5 - - f#5 - - . .|b5 - - d5 - - b5 a5|g5 - - e5 - - . .|c6 - e5 - a5 - c6 -|a5 - f#5 - d5 - f#5 -|f5 - a5 - c6 - e6 -|d6 - - - b5 - g5 -' },
  },
});

// ---- short pieces, played once
const J = (o) => S({ once: true, loop: -1, crash: false, room: { sec: 1.4 }, form: 'A', ...o });
const band = {
  br: ['brass', { lu: -1, pan: -0.1, send: 0.3 }], br2: ['brass', { lu: -5, pan: 0.2, send: 0.3 }], gl: ['glock', { lu: -5, pan: 0.3, send: 0.4, oct: 1 }], str: ['strings', { lu: -7, mid: 65, send: 0.35 }], bass: ['tuba', { lo: 34 }], tim: ['timpani', { lu: -5, send: 0.2 }], har: ['harp', { pan: 0.3, send: 0.4 }], cla: ['clarinet', { send: 0.3 }], piz: ['pizz', { pan: -0.2, send: 0.25, lo: 55 }],
};
const jFinal = J({ gain: 1.2, bpm: 176, inst: band, grooves: { a: { snare: 'x.xxx.x.xxxxxxXX|X...............', kick: 'x...x...x...x...|X...............', crash: '................|x...............' } },
  parts: { A: { ch: 'F G|C5', dr: 'a', end: 1, br: 'c5 . c5 d5 . d5 e5 f5|g5! - g5 c6! - - - .', br2: 'a4 . a4 b4 . b4 c5 d5|e5 - e5 g5 - - - .', gl: 'a5 c6 f5 a5 b5 d6 g5 b5|c6 e6 g6 c6 e6 - - -', tim: 'f2 . f2 g2 . g2 g2 g2|c3! - . c3! - - . .' } } });
const jWin = J({ gain: 1.15, bpm: 138, inst: band, grooves: { a: { snare: 'x..xx.x.x.x.xxxx|X...x...X...xxxx|X...............|................', kick: 'x.......x.......|x...x...x...x...|X...............|................', crash: '................|x...............|x...............|................', tamb: 'x...x...x...x...|x.x.x.x.x.x.x.x.|................|................' } },
  parts: { A: { ch: 'C|F G|C|C', dr: 'a', end: 1, br: 'e5 . g5 c6! - b5 g5 .|a5 - c6 - b5 - d6 -|e6! - - - - - - -|- - . . . . . .', br2: 'c5 . e5 e5 - d5 e5 .|f5 - a5 - g5 - b5 -|c6 - - - g5 - - -|- - . . . . . .', str: '@x - - - - - - -', bass: '$1 . 5 . 1 . 5 .|1 . 5 . 1 . 5 .|1 - - - - - - -|- - . . . . . .', tim: 'c3 . . g2 . . c3 .|f2 . . f2 g2 . g2 g2|c3! - - . g2 . c3! -|. . . . . . . .', gl: '. . . . e5 g5 c6 e6|. . . . . . . .|c5 e5 g5 c6 e5 g5 c6 e6 g5 c6 e6 g6 c6 - - -|. . . . . . . .' } } });
const jGood = J({ gain: 1.2, bpm: 132, inst: band, grooves: { a: { snare: '..x.x.x.|X.......', kick: 'x...x...|X.......', tamb: '..x...x.|x.......' } },
  parts: { A: { ch: 'F G|C', dr: 'a', end: 1, br: 'a4 . c5 f5 - g5 - .|e5! - - - - - . .', br2: 'f4 . a4 c5 - d5 - .|c5 - - - - - . .', bass: '$1 . 5 . 1 . 5 .|1 - - - - - . .', gl: '. . . . . . . .|g5 c6 e6 g6 c7 - - -', str: '@x - - - - - - -' } } });
const jOk = J({ gain: 1.35, bpm: 116, swing: [0.5, 0.33], inst: band, grooves: { a: { wood: 'x.....x.|x..x....', brush: '..x...x.|..x.....' } },
  parts: { A: { ch: 'Dm7 G7|C6', dr: 'a', end: 1, cla: 'a4 - c5 f5 e5 - d5 b4|c5 - g4 - c5 - . .', piz: '#0 . 2 . 1 . 3 .|0 . 2 . 3 . . .', bass: '$1 . 5 . 1 . 5 .|1 . . 5 1 . . .' } } });
// while the comet, the star train or the giant doughnut lasts: four bars that turn on the spot
const comet = S({ gain: 1.07, bpm: 172, room: { sec: 1.0 }, echo: 0.5, form: 'A', loop: 0, crash: false,
  inst: { lead: ['synlead', { send: 0.25, echo: 0.25 }], gl: ['glock', { pan: 0.35, send: 0.3, lo: 79 }], fig: ['synpluck', { pan: -0.35, lo: 60, send: 0.2 }], bass: ['synbass', { lo: 33 }], br: ['brass', { mid: 63, send: 0.2 }] },
  grooves: { a: { kickBig: 'x...x...x...x...', clap: '....x.......x...', hatOpen: '..x...x...x...x.', tamb: 'xoxoxoxoxoxoxoxo' } },
  parts: { A: { ch: 'Fmaj7|G|Am7|G|Fmaj7|G|Abmaj7|Bb', dr: 'a', bass: '$1 . 8 . 1 . 8 1 1 . 8 . 1 8 5 8', fig: '#0 2 4 2 1 3 5 3 0 2 4 2 1 3 5 3', gl: '#5 . 4 . 3 . 4 .', br: '@x . . x . . x .', lead: 'a5 - c6 e6 - c6 d6 -|b5 - - g5 - - d6 b5|c6 - e6 a6 - g6 e6 -|d6 - - b5 - - g5 -|a5 - c6 e6 - c6 d6 -|b5 - - d6 - - g6 -|eb6 - c6 - g6 - eb6 -|f6 - - - d6 - f6 -' } } });

export const SONGS = { menu, candy, forest, coral, galaxy, angkor, angkorneon, phnompenh, bokor, battambang, result, comet, jFinal, jWin, jGood, jOk };
for (const s of Object.values(SONGS)) for (const g of Object.values(s.grooves)) for (const k of Object.keys(g)) if (typeof g[k] !== 'string') delete g[k];
