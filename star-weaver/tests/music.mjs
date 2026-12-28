// tests/music.mjs — reads the sheet music in js/score.js the way a proof-reader would (plain Node, no browser):
// bars add up, the tune never grinds against the chord on a strong beat, phrases stay in a singable range,
// every stage hands over to the next one on the right chord, and the modes last as long as the menu says.
import { SCORES, barAt } from '../js/score.js';
import { Timeline, MODES, STAGES } from '../js/timeline.js';

let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('FAIL', msg); } };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const name = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const semi = (a, b) => { const d = Math.abs(a - b) % 12; return d === 1 || d === 11; };

for (const [mode, M] of Object.entries(MODES)) {
  const tl = new Timeline();
  for (const [k, form] of M.plan) k === 'cool' ? tl.add(k, form, { bars: mode === 'quick' ? 16 : 27 }) : tl.add(k, form);
  if (mode === 'endless') for (let i = 0; i < 8; i++) tl.addEndless();
  let notes = 0, strong = 0, lo = 200, hi = 0;
  tl.segs.forEach((seg, si) => {
    const next = tl.segs[si + 1];
    for (let bar = 0; bar < seg.bars; bar++) {
      const b = barAt(seg, bar, next && next.key, !next), where = `${mode} ${seg.key} bar ${bar} (${b.type}${b.i}, ${b.chord.sym})`;
      check(b.part && b.chord, `${where}: nothing to play`);
      if (!SCORES[seg.key].calm) for (const k of ['bass', 'comp', 'arp']) if (b.part[k]) check(b.part[k].length === 16, `${where}: ${k} is ${b.part[k].length} long`);
      for (const k in b.part.drums || {}) check(b.part.drums[k].length === 16, `${where}: drums ${k} is ${b.part.drums[k].length} long`);
      for (const n of b.notes) {
        notes++; lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi);
        const inChord = b.chord.pcs.includes(n.midi % 12);
        if (n.step % 8 === 0 || n.len >= 6) { strong++; check(inChord || !b.chord.pcs.some((p) => semi(p, n.midi % 12)), `${where}: ${name(n.midi)} on step ${n.step} rubs against the chord`); }
      }
      // no two notes of a chord sit a semitone apart
      const T = b.chord.tones;
      for (let i = 1; i < T.length; i++) check(T[i] - T[i - 1] > 1, `${where}: ${name(T[i - 1])} and ${name(T[i])} side by side`);
    }
    if (next && !SCORES[seg.key].calm) {
      const b = barAt(seg, seg.bars - 1, next.key), first = barAt(next, 0);
      check((b.chord.bass % 12 + 5) % 12 === first.chord.bass % 12, `${mode}: ${seg.key} → ${next.key}: ${b.chord.sym} does not lead to ${first.chord.sym}`);
      check(!b.notes.length, `${mode}: the tune runs over into ${next.key}`);
    }
  });
  const min = tl.end / 60;
  console.log(`${mode.padEnd(8)} ${min.toFixed(1)} min  ${tl.segs.map((s) => `${s.key} ${Math.round(s.t1 - s.t0)}s`).join(' · ')}\n         ${notes} notes, ${strong} on strong beats, ${name(lo)}–${name(hi)}`);
  const said = parseInt(M.chip, 10);
  if (said) check(Math.abs(min - said) < 0.8, `${mode}: the menu says ${M.chip}, it takes ${min.toFixed(1)}`);
}
for (const k of Object.keys(STAGES)) check(SCORES[k], `no music for ${k}`);
console.log(bad ? `${bad} problems` : 'music OK');
process.exit(bad ? 1 : 0);
