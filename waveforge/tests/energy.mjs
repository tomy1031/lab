// tests/energy.mjs — who survives a song: players who hit a given share of the notes, against the real charts of the
// bundled songs and the energy numbers of every difficulty (js/core/constants.js ENERGY_RULES). Pure Node.
//   node tests/energy.mjs [--table]     --table: more hit rates
//
// The player: misses come in clumps (once lost, a beginner loses two or three notes in a row), a part of them are wrong
// touches (`bad`), and how well the hits are timed follows the hit rate.
import { existsSync, readFileSync } from 'node:fs';
import { DIFFICULTIES, energyRule } from '../js/core/constants.js';
import { makeRng } from '../js/core/rng.js';
import { generateChart } from '../js/chart/generate.js';

const RUNS = 120, CLUMP = 2.2;             // runs per chart; mean number of notes lost in a row
const LOADOUTS = [['blade', 'blade'], ['shield', 'blade'], ['hammer', 'hammer'], ['gauntlet', 'gauntlet'], ['blaster', 'blaster'], ['staff', 'staff']];
const songs = ['ignition', 'aurora', 'abyss', 'lantern', 'crystal'].map((id) => new URL(`../songs/wf-${id}.analysis.json`, import.meta.url)).filter((u) => existsSync(u)).map((u) => JSON.parse(readFileSync(u, 'utf8')));
let failures = 0;
const ok = (cond, label) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}`); if (!cond) failures++; };

/** One run: → the song time at which it stopped, or 0 when it reached the end. */
function play(ev, rule, hit, rng) {
  let e = rule.start, lost = false;
  const stay = 1 - 1 / CLUMP, enter = hit >= 1 ? 0 : Math.min(1, (1 - hit) / hit / CLUMP);   // Markov: the long-run share hit is `hit`
  for (const [t, note] of ev) {
    if (note) {
      lost = hit <= 0 ? true : rng.chance(lost ? stay : enter);
      if (lost) e += rng.chance(0.35) ? rule.bad : rule.miss;
      else { const p = rng(), top = 0.15 + 0.7 * Math.max(0, hit - 0.5) * 2; e += p < top ? rule.perfect : p < top + 0.6 * (1 - top) ? rule.great : rule.good; }
    } else if (!lost) e += rule.bead;
    e = Math.min(1, Math.max(rule.floor, e));
    if (e <= 1e-9) return t;
  }
  return 0;
}

const charts = DIFFICULTIES.map((d) => songs.flatMap((a, i) => LOADOUTS.map(([left, right]) => {
  const c = generateChart(a, { difficulty: d.id, loadout: { left, right }, seed: i });
  return [...c.notes.map((n) => [n.t, true]), ...c.beads.map((b) => [b.t, false])].sort((p, q) => p[0] - q[0]);
})));
function survey(di, hit) {
  const rng = makeRng(`${di}|${hit}`), rule = energyRule(DIFFICULTIES[di].id), at = [];
  let n = 0;
  for (const ev of charts[di]) for (let k = 0; k < RUNS; k++) { n++; const t = play(ev, rule, hit, rng); if (t) at.push(t); }
  at.sort((p, q) => p - q);
  return { stopped: at.length / n, median: at.length ? at[at.length >> 1] : null };
}

const RATES = process.argv.includes('--table') ? [0, 0.3, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.93, 0.95, 0.97] : [0, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95];
console.log(`runs that stop before the end (median time), ${songs.length} songs × ${LOADOUTS.length} loadouts × ${RUNS}\nnotes hit   ${DIFFICULTIES.map((d) => d.id.padEnd(14)).join('')}`);
const R = new Map();
for (const h of RATES) {
  console.log(`${String(Math.round(h * 100)).padStart(6)} %   ${DIFFICULTIES.map((d, di) => { const r = survey(di, h); R.set(`${d.id} ${h}`, r); return `${(100 * r.stopped).toFixed(0).padStart(3)} %${r.median === null ? '' : ` (${r.median.toFixed(0)} s)`}`.padEnd(14); }).join('')}`);
}
const stop = (d, h) => R.get(`${d} ${h}`).stopped, med = (d, h) => R.get(`${d} ${h}`).median;
ok(RATES.every((h) => stop('easy', h) === 0), 'easy never throws anyone out, not even someone who stands still');
ok(stop('normal', 0.7) < 0.1 && stop('normal', 0.8) < 0.01, 'normal: 7 of 10 notes are enough');
ok(stop('hard', 0.9) < 0.05 && stop('hard', 0.7) > 0.5, 'hard: 9 of 10 carry the song, 7 of 10 do not');
ok(stop('expert', 0.95) < 0.25 && stop('expert', 0.8) > 0.95, 'expert: still for people who hit nearly everything');
ok(med('normal', 0) > 15 && med('normal', 0) < 40, 'normal: standing still ends the run, but not before the player has looked round');
process.exit(failures ? 1 : 0);
