// score.js — the music written down: one little piece per stage, as chords, melodies, bass lines and
// drum patterns. No sound and no three.js in here: audio.js plays it, chart.js puts the stars on it.
//
// One tune holds the course together: 5–1–2–3–5, a climb that reaches up like an arm. The warm-up hums it,
// the lake's verse and the pauses bring it back, the last stage sings it out loud, the cool-down slows it down.
//
// How to read a part (one string = one bar of 16 sixteenths):
//   mel   'r2 G4.2 E5.4'  note.length, r = rest; every bar adds up to 16
//   ch    chords, one per bar (A7 C69 GM7 Csus E/G#); a part repeats when its section is longer
//   drums X strong  x normal  o soft  . nothing — k kick, c clap, s snare, r rim, h hat, H open hat, z shaker, t tom
//   bass  0 root, 5 fifth, 8 octave, '-' holds, '.' rests;  comp: x a chord hit, '-' holds
//   arp   digits = steps up the chord
// Sections: I intro, V verse, B build, C chorus, K break, O outro.
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], 69: [0, 2, 4, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], add9: [0, 2, 4, 7], sus: [0, 5, 7, 10] };
const LOW = 53, BASS = 36; // chords are voiced inside F3–E4 (so voices move by small steps), roots inside C2–B2

export const midiOf = (s) => { const m = /^([A-G][#b]?)(\d)$/.exec(s); if (!m) throw new Error(`score: note ${s}`); return PC[m[1]] + 12 * (Number(m[2]) + 1); };
const wrap = (pc, low) => low + ((((pc - low) % 12) + 12) % 12);

const chords = new Map();
export function chord(sym, up = 0) {
  const key = sym + up;
  if (chords.has(key)) return chords.get(key);
  const m = /^([A-G][#b]?)(add9|69|M7|m7|m|6|7|sus)?(?:\/([A-G][#b]?))?$/.exec(sym);
  if (!m) throw new Error(`score: chord ${sym}`);
  const q = m[2] || '', root = PC[m[1]] + up;
  const pcs = QUAL[q].map((i) => (root + i) % 12);
  // the bass has the root: leaving it out here keeps major sevenths from grinding against it
  const inner = QUAL[q].filter((i) => i || (q !== 'M7' && q !== '69')).map((i) => wrap(root + i, LOW));
  const c = { sym, pcs, tones: inner.sort((a, b) => a - b), bass: wrap((m[3] ? PC[m[3]] : PC[m[1]]) + up, BASS) };
  c.fifth = c.bass + (m[3] ? 12 : 7);
  chords.set(key, c);
  return c;
}

// 'r2 G4.2 …' → [{ step, midi, len }]
export function parseBar(str) {
  const out = [];
  let step = 0;
  for (const tok of (str || '').split(/\s+/).filter(Boolean)) {
    const m = /^(?:r(\d+)|([A-G][#b]?\d)\.(\d+))$/.exec(tok);
    if (!m) throw new Error(`score: ${tok}`);
    if (m[1]) { step += Number(m[1]); continue; }
    out.push({ step, midi: midiOf(m[2]), len: Number(m[3]) });
    step += Number(m[3]);
  }
  if (step && step !== 16) throw new Error(`score: "${str}" is ${step} sixteenths`);
  return out;
}

const FOUR = 'X...X...X...X...', TWOFOUR = '....X.......X...';

// ---------------------------------------------------------------- FIRST LIGHT · C major · 92, a little swing
// Morning, still sleepy: dusty kick and rim, electric piano, a flute humming the tune.
const HUM = [
  'r2 G4.2 C5.2 D5.2 E5.4 G5.4', 'E5.6 D5.2 C5.4 A4.4', 'r2 A4.2 D5.2 E5.2 F5.4 A5.4', 'F5.6 E5.2 D5.4 B4.4',
  'r2 G4.2 C5.2 D5.2 E5.4 G5.4', 'A5.6 G5.2 E5.4 C5.4', 'D5.4 C5.2 D5.2 F5.4 A5.4', 'G5.6 F5.2 D5.8',
];
const warm = {
  swing: 0.34, kit: 'dusty', bassKind: 'round', lead: 'flute', compKind: 'keys',
  I: { ch: 'C69 Am7', drums: { k: 'X.........x.....', r: '....x.......x...', h: 'x.o.x.o.x.o.x.o.' }, bass: '0-----..5-0-....', comp: 'x-----..x-----..' },
  V: { ch: 'C69 Am7 Dm7 G7 C69 Am7 F6 G7', mel: HUM, drums: { k: 'X.....o...x.....', r: '....X.......X..o', h: 'x.oox.o.x.oox.o.', z: 'o.x.o.x.o.x.o.x.' }, bass: '0-----..5-0-..8.', comp: 'x-----x-..x-....', arp: '..0.2...3...2...' },
  O: { ch: 'F6 G7 C69 C69', mel: ['A5.6 G5.2 F5.4 C5.4', 'B4.4 D5.4 G5.8', 'E5.16', ''], drums: { k: 'X.....o...x.....', r: '....X.......X...', h: 'x.o.x.o.x.o.x.o.' }, bass: '0-----..5-0-....', comp: 'x-----x-..x-....' },
};

// ---------------------------------------------------------------- STARLIT LAKE · F major · 104, disco
// A bright night out: octave bass, open hats off the beat, strings, a chorus that jumps.
const LAKE_CLIMB = ['G4.4 Bb4.4 D5.4 F5.4', 'A4.4 C5.4 E5.4 G5.4', 'Bb4.4 D5.4 F5.4 A5.4', 'C5.2 E5.2 G5.2 Bb5.2 r8'];
const lake = {
  swing: 0, kit: 'disco', bassKind: 'disco', lead: 'synth', compKind: 'stab',
  I: { ch: 'F6 Dm7 Gm7 C7', drums: { k: FOUR, h: 'x.o.x.o.x.o.x.o.', H: '..x...x...x...x.' }, bass: '0..80.8.0..80.5.', comp: '..x...x...x...x.', arp: '0.1.2.3.2.1.2.3.' },
  V: {
    ch: 'F6 Dm7 Gm7 C7 F6 Dm7 Gm7 C7',
    mel: ['r2 C5.2 F5.2 G5.2 A5.6 r2', 'F5.4 D5.4 r8', 'r2 D5.2 G5.2 A5.2 Bb5.6 r2', 'G5.4 E5.4 r8', 'r2 C5.2 F5.2 G5.2 A5.4 C6.4', 'A5.4 F5.4 D5.4 r4', 'Bb4.4 D5.4 G5.4 F5.4', 'E5.6 D5.2 C5.8'],
    drums: { k: FOUR, c: TWOFOUR, h: 'x.oox.oox.oox.oo', H: '..x...x...x...x.' }, bass: '0..80.8.0..80.5.', comp: '..x...x...x..x..', arp: '........3.2.1.2.',
  },
  B: { ch: 'Gm7 Am7 BbM7 C7', mel: LAKE_CLIMB, drums: { k: FOUR, h: 'x.x.x.x.x.x.x.x.' }, bass: '0.0.0.0.0.0.0.0.', comp: 'x-------x-------', strings: true },
  C: {
    ch: 'BbM7 C7 Am7 Dm7 Gm7 C7 F6 F6',
    mel: ['F5.4 G5.2 A5.4 C6.2 A5.4', 'G5.4 E5.2 G5.6 C5.4', 'C5.4 E5.2 G5.4 A5.2 G5.4', 'F5.6 D5.2 A4.4 r4', 'Bb4.4 D5.2 F5.4 G5.2 F5.4', 'E5.4 G5.2 Bb5.4 A5.2 G5.4', 'A5.6 G5.2 F5.4 C5.4', 'F5.12 r4'],
    drums: { k: FOUR, c: TWOFOUR, h: 'xoxoxoxoxoxoxoxo', H: '..X...X...X...X.', t: '...............o' }, bass: '0.8.0.8.0.8.0.8.', comp: 'x..x..x...x..x..', arp: '0123210101232101', strings: true,
  },
  K: { ch: 'Dm7 BbM7 Gm7 Csus', mel: ['r2 A4.2 D5.2 E5.2 F5.8', 'r2 A4.2 D5.2 E5.2 F5.4 A5.4', 'Bb5.6 A5.2 G5.4 D5.4', 'F5.4 G5.4 r8'], soft: true, drums: { h: '..o...o...o...o.' }, bass: '0---------------', comp: 'x---------------', arp: '0.1.2.3.2.1.2.3.' },
};

// ---------------------------------------------------------------- METEOR STREAM · D minor · 110, half time
// Floating: the snare falls once a bar, the bass is long and low, the tune hangs in the air.
const river = {
  swing: 0, kit: 'space', bassKind: 'sub', lead: 'glide', compKind: 'none', wide: true,
  I: { ch: 'Dm7 Dm7 BbM7 C', drums: { k: 'X...............', h: '..o...o...o...o.' }, bass: '0---------------', arp: '0...2...3...1...' },
  V: {
    ch: 'Dm7 Dm7 BbM7 BbM7 Gm7 Gm7 Asus A7',
    mel: ['r4 A4.4 D5.4 E5.4', 'F5.12 r4', 'r4 D5.4 F5.4 G5.4', 'A5.12 r4', 'r4 G5.4 F5.4 D5.4', 'Bb5.8 F5.4 G5.4', 'A5.8 E5.8', 'C#5.4 E5.4 G5.4 E5.4'],
    drums: { k: 'X.........x.....', s: '........X.......', h: 'x.o.x.oox.o.x.o.' }, bass: '0---------0-----', arp: '..2...3...1...2.',
  },
  B: { ch: 'Gm7 Am7 BbM7 A7', mel: ['G4.4 Bb4.4 D5.4 F5.4', 'A4.4 C5.4 E5.4 G5.4', 'Bb4.4 D5.4 F5.4 A5.4', 'C#5.4 E5.4 r8'], drums: { k: 'X.......X.......', h: 'x.x.x.x.x.x.x.x.' }, bass: '0-------0-------', arp: '0.1.2.3.2.1.2.3.' },
  C: {
    ch: 'Dm7 BbM7 F C Dm7 BbM7 C Dm',
    mel: ['A5.8 F5.4 A5.4', 'D6.8 C6.4 A5.4', 'C6.6 A5.2 F5.8', 'G5.8 E5.4 C5.4', 'A5.8 F5.4 A5.4', 'D6.6 C6.2 A5.4 F5.4', 'E5.4 G5.4 C6.8', 'D6.16'],
    drums: { k: 'X.....x...X.....', s: '........X.......', h: 'xoxoxoxoxoxoxoxx', z: '..x...x...x...x.' }, bass: '0-----0-..0---5-', arp: '0123012301230123', strings: true,
  },
  K: {
    ch: 'Dm7 BbM7 F C Dm7 BbM7 Gm7 A7',
    mel: ['', '', '', '', 'r2 A4.2 D5.2 E5.2 F5.8', 'F5.4 D5.4 A4.8', 'r2 D5.2 G5.2 A5.2 Bb5.8', 'A5.4 G5.4 E5.4 C#5.4'], soft: true,
    drums: { k: 'o..o............' }, bass: '0---------------', arp: '0...2...3...1...',
  },
  O: { ch: 'Dm7 BbM7 Gm7 Asus', drums: { k: 'X.........x.....', s: '........x.......', h: 'x.o.x.o.x.o.x.o.' }, bass: '0---------0-----', arp: '3...2...1...0...' },
};

// ---------------------------------------------------------------- STARFALL · E minor · 118, driving
// Wind in the face: galloping bass, sixteenths that tumble down like the stars do.
const meteor = {
  swing: 0, kit: 'drive', bassKind: 'drive', lead: 'edge', compKind: 'stab',
  I: { ch: 'Em Em CM7 D', drums: { k: FOUR, h: 'x.x.x.x.x.x.x.x.', t: '..........x..x..' }, bass: '0..0..0.0..0..5.', arp: '3.2.1.0.3.2.1.0.' },
  V: {
    ch: 'Em G D A Em G D A',
    mel: ['E5.4 G5.2 A5.2 B5.6 r2', 'B5.2 A5.2 G5.4 D5.4 r4', 'D5.4 F#5.2 G5.2 A5.6 r2', 'A5.2 G5.2 E5.4 C#5.4 r4', 'E5.4 G5.2 A5.2 B5.4 D6.4', 'D6.2 B5.2 G5.4 B5.4 r4', 'A5.4 F#5.2 A5.2 D6.6 r2', 'C#6.2 B5.2 A5.4 E5.8'],
    drums: { k: FOUR, c: TWOFOUR, h: 'xoXoxoXoxoXoxoXo' }, bass: '0..0..0.0..0..8.', arp: '........3210321.',
  },
  B: { ch: 'Am7 Bm7 CM7 D7', mel: ['A4.4 C5.4 E5.4 G5.4', 'B4.4 D5.4 F#5.4 A5.4', 'C5.4 E5.4 G5.4 B5.4', 'D5.2 F#5.2 A5.2 C6.2 r8'], drums: { k: FOUR, h: 'xoxoxoxoxoxoxoxo' }, bass: '0.0.0.0.0.0.0.0.', comp: 'x-------x-------', strings: true },
  C: {
    ch: 'CM7 D Em G CM7 D Em B7',
    mel: ['G5.4 E5.2 G5.2 C6.4 B5.4', 'A5.6 F#5.2 D5.4 F#5.4', 'G5.4 E5.2 G5.2 B5.4 A5.4', 'B5.6 A5.2 G5.4 D5.4', 'E5.2 G5.2 C6.4 E6.4 D6.4', 'D6.6 A5.2 F#5.4 A5.4', 'B5.4 G5.4 E5.8', 'D#5.4 F#5.4 A5.4 B5.4'],
    drums: { k: 'X...X...X...X.o.', c: TWOFOUR, h: 'xoxoxoxoxoxoxoxo', H: '..X...X...X...X.', t: '......x.......x.' }, bass: '0.000.000.000.05', comp: 'x..x..x.x..x..x.', arp: '3210321032103210', strings: true,
  },
  K: {
    ch: 'Em CM7 G D Em CM7 Am7 B7',
    mel: ['r2 B4.2 E5.2 F#5.2 G5.8', 'E5.4 G5.4 B5.8', 'r2 D5.2 G5.2 A5.2 B5.8', 'A5.6 G5.2 F#5.8', 'r2 B4.2 E5.2 F#5.2 G5.4 B5.4', 'C6.6 B5.2 G5.8', 'C6.4 A5.4 E5.8', 'D#5.4 F#5.4 A5.8'], soft: true,
    drums: { k: 'X...............', t: '..........o..o..', h: '..o...o...o...o.' }, bass: '0---------------', arp: '3...2...1...0...',
  },
};

// ---------------------------------------------------------------- AURORA RUSH · A major · 126, the anthem
// The tune from the warm-up, wide awake.
const down3 = (bars) => bars.map((b) => parseBar(b).map((n) => ({ ...n, midi: n.midi - 3 })));
const aurora = {
  swing: 0, kit: 'anthem', bassKind: 'full', lead: 'super', compKind: 'super',
  I: { ch: 'A E/G# F#m7 D', drums: { k: FOUR, h: '..x...x...x...x.' }, bass: '..0...0...0...0.', arp: '0.2.1.3.0.2.1.3.' },
  V: {
    ch: 'A E/G# F#m7 D A E/G# F#m7 D',
    mel: ['C#5.4 B4.2 A4.2 E5.4 C#5.4', 'B4.6 G#4.2 E4.4 r4', 'A4.4 G#4.2 F#4.2 C#5.4 A4.4', 'F#5.6 E5.2 D5.4 r4', 'E5.4 C#5.2 E5.2 A5.4 E5.4', 'G#5.6 F#5.2 E5.4 B4.4', 'C#5.4 E5.4 F#5.4 A5.4', 'F#5.8 E5.8'],
    drums: { k: FOUR, c: TWOFOUR, h: 'x.oox.oox.oox.oo', H: '..x...x...x...x.' }, bass: '..0...0...0...0.', arp: '0.2.1.3.0.2.1.3.',
  },
  B: { ch: 'Bm7 C#m7 DM7 E7', mel: ['B4.4 D5.4 F#5.4 A5.4', 'C#5.4 E5.4 G#5.4 B5.4', 'D5.4 F#5.4 A5.4 C#6.4', 'E5.2 G#5.2 B5.2 D6.2 r8'], drums: { k: FOUR, h: 'xoxoxoxoxoxoxoxo' }, bass: '0.0.0.0.0.0.0.0.', comp: 'x-------x-------', strings: true },
  C: {
    ch: 'A F#m7 Bm7 E7 A F#m7 D E7', mel: down3(HUM),
    drums: { k: FOUR, c: TWOFOUR, h: 'xoxoxoxoxoxoxoxo', H: '..X...X...X...X.' }, bass: '..00..00..00..05', comp: 'x..x..x.x..x..x.', arp: '0123012301230123', strings: true,
  },
  K: {
    ch: 'F#m7 D A E F#m7 D Bm7 E7',
    mel: ['r2 C#5.2 F#5.2 G#5.2 A5.8', 'F#5.4 A5.4 D5.8', 'r2 E5.2 A5.2 B5.2 C#6.8', 'B5.6 A5.2 G#5.8', 'r2 C#5.2 F#5.2 G#5.2 A5.4 C#6.4', 'D6.6 C#6.2 A5.8', 'B5.4 A5.4 F#5.8', 'G#5.4 B5.4 E5.8'], soft: true,
    drums: { h: '..o...o...o...o.' }, bass: '0---------------', comp: 'x---------------', arp: '0...2...1...3...',
  },
  O: { ch: 'A F#m7 D E', mel: ['r2 E5.2 A5.2 B5.2 C#6.8', 'C#6.6 B5.2 A5.8', 'F#5.8 A5.8', ''], drums: { k: FOUR, c: TWOFOUR, h: '..x...x...x...x.' }, bass: '..0...0...0...0.', arp: '3.2.1.0.3.2.1.0.' },
};

// ---------------------------------------------------------------- STARGAZE · D major · 76, no drums
const cool = {
  swing: 0, kit: 'none', bassKind: 'round', lead: 'bell', compKind: 'keys', calm: true,
  V: {
    ch: 'Dadd9 Dadd9 Bm7 Bm7 GM7 GM7 Asus A7',
    mel: ['r4 A4.4 D5.4 E5.4', 'F#5.8 A5.8', 'F#5.12 D5.4', 'D5.8 B4.8', 'B4.4 D5.4 F#5.8', 'G5.8 F#5.4 D5.4', 'E5.12 D5.4', 'E5.8 C#5.8'],
    bass: '0---------------', comp: 'x-------x-------', arp: '....2.......3...',
  },
};
// ---------------------------------------------------------------- the menu: the tune, half asleep
const menu = {
  swing: 0, kit: 'none', bassKind: 'round', lead: 'bell', compKind: 'none', calm: true,
  V: {
    ch: 'C69 Am7 F6 Gsus C69 Am7 F6 Gsus',
    mel: ['r4 G4.4 C5.4 D5.4', 'E5.16', '', '', 'r4 G4.4 C5.4 E5.4', 'G5.8 E5.8', 'F5.8 D5.8', 'C5.8 D5.8'],
    bass: '0---------------', arp: '0.....2.....3...',
  },
};

export const SCORES = { warm, lake, river, meteor, aurora, cool, menu };
// the chord that leads into a stage: whatever comes before ends on it
export const LEAD_IN = { warm: 'G7', lake: 'C7', river: 'A7', meteor: 'B7', aurora: 'E7', cool: 'A7' };

// ---------------------------------------------------------------- song forms (sections and their bars)
// short: QUICK; long: JOURNEY; loop: ENDLESS. '+2' lifts a section by a whole tone (the last chorus)
const FORMS = {
  warm: { short: 'I2 V8 O2', long: 'I4 V8 O4', loop: 'I2 V8 O2' },
  lake: { short: 'I4 V8 B4 C16', long: 'I4 V8 B4 C8 V8 B4 C8 K4 C16', loop: 'I4 V8 B4 C8 V4 B4 C8' },
  river: { short: 'I4 V8 B4 C16', long: 'I4 V16 B4 C8 K8 V8 B4 C16 O4', loop: 'I4 V8 B4 C8 V4 B4 C8' },
  meteor: { short: 'I4 V8 B4 C8', long: 'I4 V8 B4 C8 V8 B4 C8 K8 B4 C16', loop: 'I4 V8 B4 C8 V4 B4 C8' },
  aurora: { short: 'I4 V8 B4 C8 C8+2 O4+2', long: 'I8 V8 B4 C8 V8 B4 C8 K8 B4 C8 C8+2 O4+2', loop: 'I4 V8 B4 C8 V4 B4 C8' },
  cool: {}, menu: {},
};
// → [{ type, bar, n, up, part }]; without a form the verse just goes on (menu, cool-down)
export function makeForm(key, form, bars) {
  const S = SCORES[key], str = FORMS[key]?.[form];
  if (!str) return [{ type: 'V', bar: 0, n: bars, up: 0, part: S.V }];
  let bar = 0;
  return str.split(' ').map((t) => {
    const m = /^([A-Z])(\d+)(?:\+(\d))?$/.exec(t);
    const s = { type: m[1], bar, n: Number(m[2]), up: Number(m[3] || 0), part: S[m[1]] };
    bar += s.n;
    return s;
  });
}
export const formBars = (key, form) => makeForm(key, form, 0).reduce((a, s) => a + s.n, 0);

// parsed parts, once
for (const S of Object.values(SCORES)) for (const k of ['I', 'V', 'B', 'C', 'K', 'O']) {
  const p = S[k];
  if (!p) continue;
  p.chords = p.ch.split(' ');
  p.bars = p.mel ? p.mel.map((b) => (typeof b === 'string' ? parseBar(b) : b)) : null;
}

// everything about one bar of a stage: { type, i, n, section, chord, notes, last, next, up }
// i = bar inside the section; next = the section after it; last = the stage's final bar (it leads into the next stage)
export function barAt(seg, bar, nextKey = null, ends = false) {
  const form = seg.form;
  let k = 0;
  while (k < form.length - 1 && bar >= form[k + 1].bar) k++;
  const s = form[k], i = bar - s.bar, p = s.part, next = form[k + 1] || null;
  const last = bar === seg.bars - 1;
  const turn = !last && next && i === s.n - 1 && next.up !== s.up; // the bar before a lift
  let c = chord(p.chords[i % p.chords.length], s.up), notes = p.bars ? p.bars[i % p.bars.length] : NONE;
  if (last && ends) { c = chord(SCORES[seg.key].V.chords[0]); notes = NONE; }
  else if (last && nextKey) { c = chord(LEAD_IN[nextKey]); notes = NONE; }
  else if (turn) { c = chord('F#7'); notes = TURN; }
  if (s.up && notes.length) notes = notes.map((x) => ({ ...x, midi: x.midi + s.up }));
  return { type: s.type, i, n: s.n, section: s, sectionIndex: k, part: p, chord: c, notes, last, next, up: s.up };
}
const NONE = [], TURN = parseBar('F#5.6 E5.2 C#5.8');
