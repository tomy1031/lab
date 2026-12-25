// engine/audio/score.js — reads the scores of songs.js and turns them into a list of notes in time.
//   A bar is written between | signs; its tokens share the bar evenly (4, 8, 12, 16 … of them). % repeats the bar before.
//     melody   c5  hold -  rest .  accent c5!  soft c5?  roll c5~  grace note b4/c5  together c5+e5
//     $ bass   1 3 5 6 7 8 of the chord, a = step into the next chord, 5, = the one below
//     # figure numbers count upwards through the notes of the chord
//     @ chords x, held with -
//     = name   the same as that other track of the part
//   drums      one letter each: x, X loud, o soft, . rest, r roll
import { rand, hash } from './dsp.js';
import { MIX } from './mix.js';

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], sus2: [0, 2, 7], dim: [0, 3, 6], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], 5: [0, 7, 12] };
export const midi = (s) => { const m = /^([a-g])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error(`not a note: ${s}`); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1); };
function chord(s) {
  const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(s); if (!m || !QUAL[m[3]]) throw new Error(`not a chord: ${s}`);
  const root = PC[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), bass = m[4] ? PC[m[4].toLowerCase()] + (m[5] === '#' ? 1 : m[5] === 'b' ? -1 : 0) : root;
  return { root, bass, q: QUAL[m[3]] };
}
const bars = (s) => { const o = []; for (const b of s.split('|')) { const t = b.trim(); o.push(t === '%' ? o[o.length - 1] : t); } return o; };
const INFO = new Map();

// → { bpm, beats, length, loop, notes: [{ t, d, k: track, m: midi, v }], tracks: [{ name, inst, … }] } — times in beats
export function compile(song, id = '') {
  if (INFO.has(song)) return INFO.get(song);
  const B = song.beats || 4, notes = [], tracks = [], chords = [], byName = {}, rnd = rand(hash(id || 'song'));
  const [unit, amt] = song.swing || [0.5, 0], turn = 0.5 + amt / 2;
  const warp = (t) => { if (!amt) return t; const c = 2 * unit, k = Math.floor(t / c + 1e-6), u = t / c - k; return (k + (u < 0.5 ? u * 2 * turn : turn + (u - 0.5) * 2 * (1 - turn))) * c; };
  const track = (name, def) => { if (byName[name] === undefined) { byName[name] = tracks.length; tracks.push({ name, inst: def[0], drum: false, ...def[1] }); } return byName[name]; };
  const add = (k, t, d, m, v, late = 0) => { const a = warp(t); notes.push({ t: a + late, d: Math.max(0.02, warp(t + d) - a), k, m, v }); };
  for (const [n, d] of Object.entries(song.inst)) track(n, d);
  const part = (name) => { const p = song.parts[name]; if (!p) throw new Error(`${id}: no part ${name}`); return p.from ? { ...part(p.from), ...p } : p; };
  let at = 0, loop = 0; const form = song.form.split(' '), marks = {};
  form.forEach((name, fi) => {
    const P = part(name), cb = bars(P.ch).map((b) => b.split(/\s+/).map(chord)), N = cb.length;
    if (fi === (song.loop ?? 1)) loop = at;
    marks[name] ??= at; cb.forEach((c, b) => c.forEach((q, i) => chords.push({ t: at + b * B + i * B / c.length, name: bars(P.ch)[b].split(/\s+/)[i], pcs: q.q.map((x) => (q.root + x) % 12) })));
    const chordAt = (beat) => { const b = Math.min(N - 1, Math.floor(beat / B + 1e-6)), c = cb[b]; return c[Math.min(c.length - 1, Math.floor((beat / B - b) * c.length + 1e-6))]; };
    const next = (beat) => { const c = chordAt(beat); for (let b = beat; b < N * B; b += 0.5) if (chordAt(b) !== c) return chordAt(b); return c; };
    for (const [name2, src] of Object.entries(P)) {
      if (['ch', 'from', 'dr', 'fill', 'end'].includes(name2) || !src) continue;
      if (byName[name2] === undefined) throw new Error(`${id}.${name}: no instrument for ${name2}`);
      const k = byName[name2], T = tracks[k]; let text = src;
      if (text[0] === '=') text = P[text.slice(1).trim()];
      const kind = '$#@'.includes(text[0]) ? text[0] : '', list = bars(kind ? text.slice(1) : text);
      if (!kind && list.length !== N) throw new Error(`${id}.${name}.${name2}: ${list.length} bars instead of ${N}`);
      let last = null, prev = 0;
      for (let b = 0; b < N; b++) {
        const tok = list[b % list.length].split(/\s+/).filter(Boolean), step = B / tok.length;
        if (![1, 2, 3, 4, 6, 8, 12, 16, 24].includes(tok.length)) throw new Error(`${id}.${name}.${name2} bar ${b + 1}: ${tok.length} steps`);
        tok.forEach((x, i) => {
          const beat = b * B + i * step, t = at + beat;
          if (x === '-') { if (last) for (const o of last) o.d = Math.max(o.d, warp(t + step) - o.t0); return; }
          last = null; if (x === '.') return;
          const loud = x.includes('!') ? 1.12 : x.includes('?') ? 0.62 : 0.86, strong = i * step % 1 < 1e-6 ? 1.05 : 0.95, v = loud * strong * (0.96 + 0.08 * rnd()), roll = x.includes('~'), y = x.replace(/[!?~]/g, ''), from = notes.length, up = 12 * (T.oct || 0);
          if (!kind) {
            for (const z of y.split('+')) {
              const [g, m] = z.includes('/') ? z.split('/').map(midi) : [0, midi(z)];
              if (g) { add(k, t - 0.09, 0.09, g + up, v * 0.7); }
              add(k, t, step, m + up, v);
            }
          } else if (kind === '$') {
            const c = chordAt(beat), lo = T.lo ?? 31, r = lo + (((c.bass - lo) % 12) + 12) % 12, deg = parseInt(y, 10), low = y.includes(',') ? -12 : 0; let m;
            if (y[0] === 'a') { const n = next(beat), nr = lo + (((n.bass - lo) % 12) + 12) % 12; m = nr > prev ? nr - 2 + (n.q[1] === 3 ? 0 : 1) : nr + 2; } else m = deg === 8 ? r + 12 : deg === 5 ? r + c.q[2] : deg === 3 ? r + c.q[1] : deg === 7 ? r + (c.q[3] ?? 10) : deg === 6 ? r + 9 : r;
            add(k, t, step, prev = m + low, v);
          } else {
            const c = chordAt(beat), pcs = [...new Set(c.q.map((q) => (c.root + q) % 12))];
            if (kind === '#') { const lo = T.lo ?? 57, up2 = []; for (let m = lo; up2.length < 14; m++) if (pcs.includes(((m % 12) + 12) % 12)) up2.push(m); add(k, t, step, up2[parseInt(y, 10)], v * (i * step % 1 < 1e-6 ? 1 : 0.86)); }
            else { const mid = T.mid ?? 62, use = pcs.length > 4 ? pcs.slice(1) : pcs; for (const pc of use) add(k, t, step, mid - 6 + (((pc - mid + 6) % 12) + 12) % 12, v); }
          }
          last = notes.slice(from).filter((o) => o.d > 0.1); for (const o of last) o.t0 = o.t;
          if (roll) { last.roll = true; for (const o of last) o.roll = 1; }
        });
      }
    }
    // the groove of the part; its last bar may be a fill
    if (P.dr) for (let b = 0; b < N; b++) {
      const G = b === N - 1 && P.fill ? { ...song.grooves[P.dr], ...song.grooves[P.fill] } : song.grooves[P.dr];
      if (!G) throw new Error(`${id}.${name}: no groove ${P.dr}`);
      for (const [n, pat] of Object.entries(G)) {
        if (!pat) continue;
        const list = pat.split('|'), s = list[b % list.length].replace(/\s/g, ''), step = B / s.length, K = { ...KIT[n], ...(song.kit?.[n] || {}) }, k = track(n, [n, { drum: true, ...K }]);
        for (let i = 0; i < s.length; i++) {
          const x = s[i]; if (x === '.') continue; const v = (x === 'X' ? 1.15 : x === 'o' ? 0.5 : 0.85) * (0.94 + 0.12 * rnd()), t = at + (b * B) + i * step;
          if (x === 'r') { add(k, t, step, 60, v * 0.7); add(k, t + step / 2, step / 2, 60, v * 0.8); } else add(k, t, step, 60, v);
        }
      }
    }
    if (P.dr && fi && song.crash !== false && !P.end) { const k = track('crash', ['crash', { drum: true, ...KIT.crash }]); add(k, at, 1, 60, 0.8); }
    at += N * B;
  });
  // rolls: the note is struck again and again, as the players of the roneat hold a tone
  const every = 0.086 * song.bpm / 60, out = [];
  for (const o of notes) { if (!o.roll) { out.push(o); continue; } const n = Math.max(1, Math.round(o.d / every)); for (let i = 0; i < n; i++) out.push({ ...o, t: o.t + o.d * i / n, d: o.d / n, v: o.v * (i % 2 ? 0.62 : i ? 0.72 : 1) }); }
  for (const o of out) { o.t = Math.max(0, o.t); delete o.t0; delete o.roll; }
  out.sort((a, b) => a.t - b.t);
  for (const T of tracks) T.v = MIX[id]?.[T.name] ?? T.v;
  const res = { id, bpm: song.bpm, beats: B, length: at, loop: song.once ? -1 : loop, first: out.findIndex((o) => o.t >= loop - 1e-6), notes: out, tracks, marks, chords, calm: MIX[id]?.calm ?? 1, key: song.key || 0, room: song.room || {}, echo: song.echo ?? 0.75, gain: song.gain ?? 1 };
  INFO.set(song, res); return res;
}

// loudness and place of the drums in the mix
export const KIT = {
  kick: { v: 0.95 }, kickSoft: { v: 0.8 }, kickBig: { v: 1.0 }, snare: { v: 0.6, pan: 0.05 }, snareBig: { v: 0.7 }, brush: { v: 0.4, pan: 0.12 }, rim: { v: 0.55, pan: -0.2 }, clap: { v: 0.42 },
  hat: { v: 0.2, pan: 0.28 }, hatOpen: { v: 0.2, pan: 0.28 }, crash: { v: 0.28, pan: -0.3, send: 0.2 }, ride: { v: 0.2, pan: 0.35 }, swell: { v: 0.3 }, shaker: { v: 0.18, pan: -0.35 }, tamb: { v: 0.2, pan: 0.4 }, sleigh: { v: 0.18, pan: 0.4 },
  triangle: { v: 0.12, pan: 0.45, send: 0.3 }, cowbell: { v: 0.26, pan: 0.3 }, wood: { v: 0.5, pan: -0.3, send: 0.2 }, woodHi: { v: 0.5, pan: 0.3, send: 0.2 }, conga: { v: 0.5, pan: -0.25 }, congaHi: { v: 0.42, pan: -0.15 }, bongo: { v: 0.36, pan: 0.3 },
  skor: { v: 0.85, send: 0.15 }, skorMid: { v: 0.6, pan: -0.15, send: 0.15 }, skorSlap: { v: 0.42, pan: 0.18, send: 0.15 }, ching: { v: 0.2, pan: 0.3, send: 0.3 }, chap: { v: 0.34, pan: 0.3, send: 0.15 }, gong: { v: 0.6, send: 0.3 },
};
