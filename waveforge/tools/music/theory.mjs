// tools/music/theory.mjs — note names, scales, chords, progressions and the note mini-notation of the song format.

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function pcOf(name) {
  let n = PC[name[0].toLowerCase()];
  if (n === undefined) throw new Error(`bad note name "${name}"`);
  for (const ch of name.slice(1)) n += ch === '#' ? 1 : ch === 'b' ? -1 : 0;
  return ((n % 12) + 12) % 12;
}
/** Note name → MIDI number ('a4' = 69, 'c4' = 60, 'f#3', 'bb2'). Numbers pass through. */
export function note(name) {
  if (typeof name === 'number') return name;
  const m = /^([a-g][#b]*)(-?\d+)$/i.exec(name);
  if (!m) throw new Error(`bad note "${name}"`);
  const n = PC[m[1][0].toLowerCase()] + [...m[1].slice(1)].reduce((s, ch) => s + (ch === '#' ? 1 : -1), 0);
  return n + 12 * (parseInt(m[2], 10) + 1);
}
/** Scales as semitone steps from the root. */
export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
  pentMinor: [0, 3, 5, 7, 10], pentMajor: [0, 2, 4, 7, 9], hirajoshi: [0, 2, 3, 7, 8], insen: [0, 1, 5, 7, 10], yo: [0, 2, 5, 7, 9],
};
/** Scale degree (1-based; 8 = the octave, 0 and below go down) → MIDI. Degree 1 at `oct` is the key note in that octave. */
export function degree(d, key = 'a', scale = 'minor', oct = 4) {
  const sc = SCALES[scale], i = d - 1, len = sc.length, o = Math.floor(i / len);
  return 12 * (oct + 1) + pcOf(key) + sc[((i % len) + len) % len] + 12 * o;
}
const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7],
  dim: [0, 3, 6], aug: [0, 4, 8], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], '7sus4': [0, 5, 7, 10],
};
/**
 * Chord symbol → { sym, root (MIDI, in octave `oct`), notes (root position), bass (MIDI, slash bass or the root, in `oct`) }.
 * Qualities: (major) m 5 7 maj7 m7 sus2 sus4 dim aug add9 madd9 9 m9 maj9 6 m6 7sus4; slash bass: 'C/E'.
 */
export function chord(sym, oct = 4) {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(sym), q = m && QUAL[m[2]];
  if (!q) throw new Error(`bad chord "${sym}"`);
  const root = 12 * (oct + 1) + pcOf(m[1]);
  return { sym, root, notes: q.map((x) => root + x), bass: m[3] ? 12 * (oct + 1) + pcOf(m[3]) : root };
}
/**
 * Progression string → [{ chord, beat, beats }] with a `len` (beats) property. "Am F C G" = one bar each;
 * "Am:2 F:2 C:8" gives lengths in beats. An array result of an earlier call passes through.
 */
export function progression(str, per = 4, oct = 4) {
  if (typeof str !== 'string') return str;
  const out = []; let beat = 0;
  for (const tok of str.trim().split(/\s+/)) {
    if (tok === '|') continue;
    const [sym, len] = tok.split(':'), beats = len ? parseFloat(len) : per;
    out.push({ chord: chord(sym, oct), beat, beats }); beat += beats;
  }
  out.len = beat;
  return out;
}
/** The entry of a progression that sounds at `beat` (the progression repeats). */
export function chordAt(prog, beat) {
  const b = ((beat % prog.len) + prog.len) % prog.len;
  for (const c of prog) if (b < c.beat + c.beats - 1e-9) return c;
  return prog[prog.length - 1];
}
/** Fold chord notes into one octave around `center` (MIDI): smooth voice leading between chords for pads. */
export function voiceLead(notes, center = 64) {
  const lo = center - 6;
  return [...new Set(notes.map((n) => lo + ((((n - lo) % 12) + 12) % 12)))].sort((a, b) => a - b);
}
/**
 * Note mini-notation → [{ beat, dur, pitch, vel, tie }] with a `len` (beats) property. Tokens separated by spaces:
 *   pitch[:beats][flags]   e.g.  e5:.75  a4:2!  5:1  3b'  R:.5  _:1  a3+c4+e4:4
 *   pitch  : note name in lower case (a4, f#3, bb2) · scale degree 1..9 of the song key with optional b / # after the
 *            digit and ' (octave up) or , (octave down) marks · chord tone of the current chord when the call passes
 *            a progression: R root, T third, F fifth, S seventh (octave marks allowed) · _ = rest · a+b+c = chord
 *   :beats : duration in beats (decimals or a fraction like 1/3); kept for the following tokens
 *   flags  : ! accent · ? soft · ~ slur into the next note (legato / glide on mono instruments)
 *   |      : bar line — ignored, but warns when it is not on a bar boundary (catches wrong durations)
 * o: { key, scale, oct (octave of degree 1 / chord root), meter, chordAt(beat) → progression entry,
 *      fold (MIDI: chord roots are folded into [fold, fold + 12) — keeps a bass line in its sweet spot) }
 */
export function parseSeq(str, o = {}) {
  const { key = 'a', scale = 'minor', oct = 4, meter = 4 } = o, out = [];
  let pos = 0, dur = 1;
  const pitchOf = (p) => {
    if (/^[a-g][#b]*-?\d+$/.test(p)) return note(p);
    let m = /^(\d)([b#]?)([',]*)$/.exec(p);
    if (m) return degree(+m[1], key, scale, oct) + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + octMarks(m[3]);
    m = /^([RTFS])([',]*)$/.exec(p);
    if (m && o.chordAt) {
      const c = o.chordAt(pos).chord, n = c.notes;
      const sh = o.fold != null ? o.fold + ((((n[0] - o.fold) % 12) + 12) % 12) - n[0] : 12 * (oct - Math.floor(c.root / 12) + 1);
      const v = m[1] === 'R' ? n[0] : m[1] === 'T' ? n[1] : m[1] === 'F' ? (n[2] ?? n[0] + 7) : (n[3] ?? n[0] + 12);
      return v + sh + octMarks(m[2]);
    }
    throw new Error(`bad pitch "${p}" in "${str}"`);
  };
  for (const tok of str.trim().split(/\s+/)) {
    if (tok === '|') {
      if (Math.abs(pos / meter - Math.round(pos / meter)) > 1e-6) console.warn(`[seq] bar line at beat ${pos.toFixed(3)} in "${str.slice(0, 50)}…"`);
      continue;
    }
    const m = /^([^:!?~]+)(?::([\d./]+))?([!?~]*)$/.exec(tok);
    if (!m) throw new Error(`bad token "${tok}" in "${str}"`);
    if (m[2]) { const [a, b] = m[2].split('/'); dur = b ? parseFloat(a) / parseFloat(b) : parseFloat(a); }
    if (m[1] !== '_') {
      const vel = m[3].includes('!') ? 1 : m[3].includes('?') ? 0.55 : 0.8;
      for (const p of m[1].split('+')) out.push({ beat: pos, dur, pitch: pitchOf(p), vel, tie: m[3].includes('~') });
    }
    pos += dur;
  }
  out.len = pos;
  return out;
}
function octMarks(s) { let n = 0; for (const ch of s) n += ch === "'" ? 12 : -12; return n; }
