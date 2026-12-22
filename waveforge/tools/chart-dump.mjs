// tools/chart-dump.mjs — look at a generated chart as text.
//   node tools/chart-dump.mjs <analysis.json | demo[:seed]> [difficulty] [loadout like blade+shield] [--seed n] [--from s] [--to s] [--json]
//     [--no-repeats] [--no-dynamics]   (both: the chart of the generator before these options)
// Prints the stats and an ASCII timeline per bar: one cell per 16th, a line per hand.
//   cell = glyph + column (0–3) + row (_ low, - middle, ^ high)
//   glyph: ↑ ↗ → ↘ ↓ ↙ ← ↖ cut / punch direction · ● any direction · ◎ shot target · ◆ shield bolt · ■ hammer (▼ = downward blow)
//          ∘ bead · ✹ mine · ▓ barrier (L / R / T)        a trailing + means more than one thing fell into that 16th
import { readFileSync } from 'node:fs';
import { generateChart } from '../js/chart/generate.js';
import { prepare, upperBound } from '../js/chart/timeline.js';
import { scaledNps, diffIndex } from '../js/chart/rules.js';
import { difficultyById } from '../js/core/constants.js';
import { normalizeLoadout, loadoutKey } from '../js/core/weapons.js';

const args = process.argv.slice(2), flags = {}, pos = [];
for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) { const k = args[i].slice(2); flags[k] = k === 'json' || k.startsWith('no-') ? true : args[++i]; } else pos.push(args[i]); }
if (!pos.length) { console.log('usage: node tools/chart-dump.mjs <analysis.json | demo[:seed]> [difficulty] [left+right] [--seed n] [--from s] [--to s] [--json]'); process.exit(1); }
let analysis;
if (pos[0].startsWith('demo')) { const { makeSong } = await import('../tests/chart-synth.mjs'); analysis = makeSong(pos[0].split(':')[1] || 1); }
else analysis = JSON.parse(readFileSync(pos[0], 'utf8'));
const difficulty = pos[1] || 'hard';
const [left, right] = (pos[2] || 'blade+blade').split('+');
const loadout = normalizeLoadout({ left, right: right || left });
const debug = {};
const t0 = performance.now();
const chart = generateChart(analysis, { difficulty, loadout, seed: flags.seed === undefined ? 1 : flags.seed, debug, repeats: !flags['no-repeats'], dynamics: !flags['no-dynamics'] });
const ms = performance.now() - t0;
if (flags.json) { console.log(JSON.stringify(chart)); process.exit(0); }

const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖', '●'];
const ROWS = ['_', '-', '^'];
const glyph = (n) => (n.kind === 'shot' ? '◎' : n.kind === 'guard' ? '◆' : n.kind === 'smash' ? (n.dir === 4 ? '▼' : '■') : ARROWS[n.dir]);
const count = (arr, f) => { const m = {}; for (const x of arr) { const k = f(x); m[k] = (m[k] || 0) + 1; } return Object.entries(m).map(([k, v]) => `${k} ${v}`).join(' · '); };
const s = chart.stats, diff = difficultyById(chart.difficulty), full = scaledNps(diff, loadout);
let doubles = 0;
for (let i = 1; i < chart.notes.length; i++) if (chart.notes[i].t === chart.notes[i - 1].t) doubles++;
console.log(`${pos[0]} · ${chart.difficulty} · ${loadoutKey(loadout)} · ${chart.duration.toFixed(1)} s · ${(analysis.bpm || 0).toFixed ? (analysis.bpm || 0).toFixed(1) : '?'} BPM · generated in ${ms.toFixed(1)} ms`);
console.log(`notes ${s.notes} (L ${chart.notes.filter((n) => n.hand === 0).length} / R ${chart.notes.filter((n) => n.hand === 1).length}, doubles ${doubles}) · beads ${s.beads} · walls ${chart.walls.length} · mines ${chart.mines.length} · maxScore ${s.maxScore}`);
console.log(`nps ${s.nps} avg · ${s.peakNps} peak · target ${full.toFixed(2)} in a full-energy section · dropped ${debug.dropped} · relaxed ${debug.relaxed} · candidates ${debug.candidates}`);
console.log(`src: ${count(chart.notes, (n) => n.src)}`);
console.log(`dir: ${count(chart.notes, (n) => ARROWS[n.dir])}`);
console.log(`cues: ${count(chart.events.filter((e) => e.type !== 'beat'), (e) => e.type)}`);
if (debug.repeats) console.log(`repeats: ${debug.repeats.filter((b) => b >= 0).length} of ${debug.repeats.length} bars repeat an earlier bar`);

const tl = prepare(analysis, diffIndex(chart.difficulty));
const { g, starts, meter } = tl, W = 4;
const from = flags.from === undefined ? -Infinity : +flags.from, to = flags.to === undefined ? Infinity : +flags.to;
/** bar and 16th slot of a time */
const slotOf = (t) => {
  let i = Math.max(0, Math.min(g.length - 2, upperBound(g, t) - 1));
  let q = Math.round((t - g[i]) / (g[i + 1] - g[i]) * 4);
  if (q >= 4) { q = 0; i = Math.min(g.length - 1, i + 1); }
  return [tl.barOf[i], tl.posInBar[i] * 4 + q];
};
const bars = new Map();
const cell = (bar, line, slot, text) => {
  if (!bars.has(bar)) bars.set(bar, { L: [], R: [], X: [] });
  const row = bars.get(bar)[line];
  row[slot] = row[slot] ? (row[slot].endsWith('+') ? row[slot] : `${row[slot].slice(0, 3)}+`) : text;
};
for (const n of chart.notes) { const [b, q] = slotOf(n.t); cell(b, n.hand ? 'R' : 'L', q, `${glyph(n)}${n.x}${ROWS[n.y]}`); }
for (const b of chart.beads) { const [bar, q] = slotOf(b.t); cell(bar, b.hand ? 'R' : 'L', q, `∘${Math.round(b.x)}${ROWS[Math.round(b.y)]}`); }
for (const m of chart.mines) { const [bar, q] = slotOf(m.t); cell(bar, 'X', q, `✹${m.x}${ROWS[m.y]}`); }
for (const w of chart.walls) for (let t = w.t; t < w.t + w.dur - 1e-6; t += tl.beatLen / 4) { const [bar, q] = slotOf(t); cell(bar, 'X', q, `▓${w.type[0].toUpperCase()}`); }
const line = (row, n) => { let out = ''; for (let q = 0; q < n; q++) out += (row[q] || (q % 4 === 0 ? '·' : ' ')).padEnd(W); return out; };
let lastSec = -1;
for (let b = 0; b < starts.length; b++) {
  const tb = g[starts[b]], n = ((b + 1 < starts.length ? starts[b + 1] : g.length) - starts[b]) * 4;
  if (tb > chart.duration || tb < from - 4 || tb > to) continue;
  const si = tl.secOf(tb + 0.01), sec = tl.sections[si];
  if (si !== lastSec) { console.log(`\n══ ${sec.label}  energy ${sec.energy.toFixed(2)}  density ×${debug.sectionFactor[si].toFixed(2)}  ${sec.t0.toFixed(1)}–${sec.t1.toFixed(1)} s ${'═'.repeat(40)}`); lastSec = si; }
  const bar = bars.get(b);
  let ruler = '';
  for (let q = 0; q < Math.min(n, meter * 4 + 16); q++) ruler += (q % 4 === 0 ? String(q / 4 + 1) : '').padEnd(W);
  console.log(`#${String(b).padStart(3)} ${tb.toFixed(2).padStart(7)}s  ${ruler}${debug.repeats && debug.repeats[b] >= 0 ? `= #${debug.repeats[b]}` : ''}`);
  if (!bar) continue;
  console.log(`              L ${line(bar.L, n)}`);
  console.log(`              R ${line(bar.R, n)}`);
  if (bar.X.length) console.log(`              ! ${line(bar.X, n)}`);
}
