// tests/chart.mjs — the chart generator on many synthetic songs: every difficulty × 8 loadouts × 12 seeds (each seed is
// another song), plus degenerate analyses. Checks the contract of DESIGN.md §5.2 and the playability rules of
// js/chart/rules.js with geometry computed here from js/core/constants.js. Run: node tests/chart.mjs   (< 60 s)
import { generateChart } from '../js/chart/generate.js';
import { makeSong, degenerateAnalyses } from './chart-synth.mjs';
import { repeatAndDynamicsChecks, perturb } from './chart-repeat.mjs';
import { readFileSync, existsSync } from 'node:fs';
import * as R from '../js/chart/rules.js';
import { DIFFICULTIES, DIR, DIR_VECTORS, dirDelta, SCORE, laneX, laneY, shotX, shotY, HIT_Z, DEFAULT_EYE_HEIGHT } from '../js/core/constants.js';
import { kindForHand, normalizeLoadout, loadoutKey } from '../js/core/weapons.js';

const LOADOUTS = [['blade', 'blade'], ['shield', 'blade'], ['staff', 'staff'], ['hammer', 'hammer'], ['gauntlet', 'gauntlet'], ['blaster', 'blaster'], ['blaster', 'blade'], ['shield', 'hammer']]
  .map(([left, right]) => normalizeLoadout({ left, right }));
const SEEDS = 12;
const SRC = new Set(['kick', 'snare', 'hat', 'perc', 'vocal', 'melody', 'beat']);
const EVENT_TYPES = new Set(['beat', 'section', 'drop', 'build', 'accent']);
const started = performance.now();

// ---- bookkeeping -------------------------------------------------------------------------------------------------
const tally = new Map();
function check(name, cond, detail) {
  let c = tally.get(name);
  if (!c) tally.set(name, c = { n: 0, fail: 0, samples: [] });
  c.n++;
  if (!cond) { c.fail++; if (c.samples.length < 3) c.samples.push(detail()); }
}

// ---- geometry, independent of the generator ----------------------------------------------------------------------
const mDist = (a, b) => Math.hypot(laneX(a.x) - laneX(b.x), laneY(a.y) - laneY(b.y));
const sDeg = (a, b) => {
  const e = DEFAULT_EYE_HEIGHT, u = [shotX(a.x), shotY(a.y) - e, HIT_Z.shot], v = [shotX(b.x), shotY(b.y) - e, HIT_Z.shot];
  const c = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v));
  return Math.acos(Math.min(1, c)) * 180 / Math.PI;
};
/** distance (m) from p to the swing of note n: ± reach metres along its direction (a point for ANY) */
const swingDist = (p, n, reach) => {
  const v = n.kind === 'slash' && n.dir < 8 ? DIR_VECTORS[n.dir] : [0, 0];
  const ax = laneX(n.x) - v[0] * reach, ay = laneY(n.y) - v[1] * reach, dx = 2 * v[0] * reach, dy = 2 * v[1] * reach;
  const X = laneX(p.x) - ax, Y = laneY(p.y) - ay, l2 = dx * dx + dy * dy;
  const u = l2 > 0 ? Math.max(0, Math.min(1, (X * dx + Y * dy) / l2)) : 0;
  return Math.hypot(X - u * dx, Y - u * dy);
};
function maxScore(notes, beads) {
  const items = [...notes.map((n) => [n.t, 0]), ...beads.map((b) => [b.t, 1])].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let combo = 0, score = 0;
  for (const [, bead] of items) {
    combo++;
    let mult = 1;
    SCORE.comboSteps.forEach((s, i) => { if (combo >= s) mult = 1 + i; });
    score += (bead ? SCORE.bead : SCORE.noteBase) * mult;
  }
  return score;
}
const median = (arr) => { const s = arr.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0.5; };

// ---- one chart ------------------------------------------------------------------------------------------------------
function verify(chart, a, info) {
  const { di, loadout, ctx } = info;
  const ok = (name, cond, detail) => check(name, cond, () => `${ctx}: ${typeof detail === 'function' ? detail() : detail}`);
  const { notes, beads, walls, mines, events } = chart, diff = DIFFICULTIES[di];
  const kinds = [kindForHand(loadout, 0), kindForHand(loadout, 1)], staff = loadout.left === 'staff';
  const sameSpace = (p, q) => (p.kind === 'shot') === (q.kind === 'shot');
  ok('structure', chart.version === 1 && chart.difficulty === diff.id && chart.speed === diff.speed && chart.lead === diff.lead
    && loadoutKey(chart.loadout) === loadoutKey(loadout) && Number.isFinite(chart.duration) && [notes, beads, walls, mines, events].every(Array.isArray), 'bad header');
  for (const [nm, arr] of [['notes', notes], ['beads', beads], ['walls', walls], ['mines', mines], ['events', events]]) {
    let sorted = true;
    for (let i = 1; i < arr.length; i++) if (!(arr[i].t >= arr[i - 1].t)) sorted = false;
    ok('sorted', sorted, `${nm} not sorted by t`);
  }

  // fields and ranges, kinds match the loadout, each weapon's own writing rules
  let bad = null;
  for (const n of notes) {
    const base = Number.isFinite(n.t) && (n.hand === 0 || n.hand === 1) && n.kind === kinds[n.hand] && Number.isInteger(n.dir) && n.dir >= 0 && n.dir <= 8
      && n.x >= 0 && n.x <= 3 && n.y >= 0 && n.y <= 2 && n.strength >= 0 && n.strength <= 1 && SRC.has(n.src);
    let rule = n.hand === 0 ? n.x <= (di < 2 ? 1 : 2) : n.x >= (di < 2 ? 2 : 1);     // each hand keeps to its side (strictly on easy / normal)
    if (n.kind === 'shot' || n.kind === 'guard') rule = rule && n.dir === 8;
    if (n.kind === 'smash') rule = rule && (n.dir === 8 || n.dir === DIR.S) && n.y <= 1;
    if (n.kind === 'punch') rule = rule && (n.dir === 8 ? (n.x === 1 || n.x === 2) && n.y >= 1 : n.dir === DIR.N ? n.y === 0 : n.dir === (n.hand ? DIR.W : DIR.E) && n.x === (n.hand ? 3 : 0));
    if (n.kind === 'slash' && staff) rule = rule && n.dir !== DIR.E && n.dir !== DIR.W;
    if (n.kind === 'slash' && di === 0) rule = rule && [DIR.N, DIR.S, 8].includes(n.dir);
    if (!base || !rule) { bad = n; break; }
  }
  ok('note-fields', !bad, () => JSON.stringify(bad));

  // per-hand minimum gap, any-gap, no duplicates
  const minGap = [R.handMinGap(loadout.left, di), R.handMinGap(loadout.right, di)];
  { const last = [null, null]; let why = '', why2 = '', prevT = -99;
    for (const n of notes) {
      const p = last[n.hand];
      if (p && n.t - p.t < minGap[n.hand] - 1e-6) why = `hand ${n.hand}: ${p.t.toFixed(3)} → ${n.t.toFixed(3)} (< ${minGap[n.hand].toFixed(3)})`;
      last[n.hand] = n;
      if (n.t !== prevT) { if (n.t - prevT < R.anyGapFor(loadout, di) - 1e-6) why2 = `${prevT.toFixed(3)} → ${n.t.toFixed(3)}`; prevT = n.t; }
    }
    ok('hand-min-gap', !why, why); ok('any-gap', !why2, why2); }

  // hand travel: notes and beads of one hand in time order
  const items = [0, 1].map((h) => [...notes.filter((n) => n.hand === h).map((n) => ({ ...n, bead: false })), ...beads.filter((b) => b.hand === h).map((b) => ({ ...b, bead: true }))].sort((p, q) => p.t - q.t || p.bead - q.bead));
  { let why = '';
    for (let h = 0; h < 2; h++) {
      const lim = kinds[h] === 'shot' ? R.SHOT_DEG[di] : R.MELEE_SPEED[di] * R.KIND_SPEED[kinds[h]];
      for (let i = 1; i < items[h].length; i++) {
        const p = items[h][i - 1], q = items[h][i], dt = q.t - p.t, d = kinds[h] === 'shot' ? sDeg(p, q) : mDist(p, q);
        if (!(dt > 0) || d > lim * dt + 1e-6) why = `hand ${h} ${kinds[h]}: ${d.toFixed(2)} in ${dt.toFixed(3)} s at ${q.t.toFixed(2)} (limit ${lim}/s)`;
      }
    }
    ok('travel', !why, why); }

  // slash flow
  { let why = '', sane = '';
    if (!staff) {
      for (let h = 0; h < 2; h++) {
        if (kinds[h] !== 'slash') continue;
        let prev = null;
        for (const n of items[h]) {
          if (n.bead) { prev = null; continue; }
          if (prev && n.t - prev.t < R.RESET_GAP && prev.dir < 8 && n.dir < 8 && dirDelta(prev.dir, n.dir) < 0.75 * Math.PI - 1e-9) why = `hand ${h} at ${n.t.toFixed(2)}: dir ${prev.dir} → ${n.dir}`;
          if (n.dir < 8) { const v = DIR_VECTORS[n.dir], inward = h ? -v[0] : v[0], side = h ? 1.5 - n.x : n.x - 1.5; if (side > 0 && inward > 0.5) sane = `hand ${h} cuts across at ${n.t.toFixed(2)}`; }
          prev = n;
        }
      }
    } else {                                                   // one rod: every cut turns it; turns must alternate
      const all = [...items[0], ...items[1]].sort((p, q) => p.t - q.t);
      const sense = (n) => (n.dir < 8 ? (n.hand ? -1 : 1) * Math.sign(DIR_VECTORS[n.dir][1]) : 0);
      let prev = null;
      for (let i = 0; i < all.length; i++) {
        const n = all[i];
        if (n.bead) { prev = null; continue; }
        const s = sense(n);
        if (prev && n.t === prev.t) { if (s !== prev.s) why = `double at ${n.t.toFixed(2)} turns the rod both ways`; continue; }
        if (prev && n.t - prev.t < R.RESET_GAP && s !== 0 && prev.s !== 0 && s === prev.s) why = `rod turns the same way twice at ${n.t.toFixed(2)}`;
        prev = { t: n.t, s };
      }
    }
    ok('slash-parity', !why, why); ok('direction-sanity', !sane, sane); }

  // simultaneous notes: no tangles; vision blocks (soft)
  const beatLen = median((a && Array.isArray(a.beats) ? a.beats : []).filter(Number.isFinite).map((b, i, arr) => (i ? b - arr[i - 1] : NaN)).filter((d) => d > 0.12));
  const blockWin = Math.min(0.9 * beatLen, 0.6);
  let hidden = 0, doubles = 0;
  { let why = '', crossed = '';
    for (let i = 0; i < notes.length; i++) {
      const p = notes[i];
      for (let j = i + 1; j < notes.length && notes[j].t - p.t <= blockWin; j++) {
        const q = notes[j];
        if (!sameSpace(p, q)) { if (q.t === p.t) doubles++; continue; }
        if (q.t === p.t) {
          doubles++;
          const L = p.hand === 0 ? p : q, Rn = p.hand === 0 ? q : p;
          if (L.hand === Rn.hand) why = `two notes of one hand at ${p.t.toFixed(2)}`;
          else if (Rn.x - L.x < 1 - 1e-9) why = `hands cross at ${p.t.toFixed(2)}`;
          else if (p.kind !== 'shot') {
            if (swingDist(Rn, L, 0.45) < (L.kind === 'slash' && L.dir < 8 ? 0.3 : 0.4) - 1e-6 || swingDist(L, Rn, 0.45) < (Rn.kind === 'slash' && Rn.dir < 8 ? 0.3 : 0.4) - 1e-6) why = `swing through the other note at ${p.t.toFixed(2)}`;
            if (L.kind === 'slash' && Rn.kind === 'slash' && L.dir < 8 && Rn.dir < 8 && DIR_VECTORS[L.dir][0] > DIR_VECTORS[Rn.dir][0] + 1e-9) why = `cuts converge at ${p.t.toFixed(2)}`;
          }
        } else {
          if (Math.abs(p.x - q.x) < 0.5 && Math.abs(p.y - q.y) < 0.5) hidden++;
          if (p.hand !== q.hand && q.t - p.t <= (di === 3 ? 0.25 : 0.45) && (p.hand === 0 ? p.x > q.x : q.x > p.x)) crossed = `arms cross at speed at ${q.t.toFixed(2)}`;
        }
      }
    }
    ok('no-tangle', !why, why); ok('no-crossing-at-speed', !crossed, crossed);
    ok('vision-blocks<1%', hidden <= 0.01 * notes.length, () => `${hidden} hidden notes of ${notes.length}`); }

  // beads: chains of 3–12, ≥ 60 ms apart, one hand, never overlapping; no note of that hand during a chain
  { let why = '', excl = '', prevEnd = -99, prevId = -1;
    const chains = new Map();
    for (const b of beads) {
      if (!(Number.isFinite(b.t) && (b.hand === 0 || b.hand === 1) && b.x >= 0 && b.x <= 3 && b.y >= 0 && b.y <= 2 && Number.isInteger(b.chain))) why = `bad bead ${JSON.stringify(b)}`;
      if (!chains.has(b.chain)) chains.set(b.chain, []);
      chains.get(b.chain).push(b);
    }
    for (const [id, arr] of chains) {
      if (arr.length < 3 || arr.length > 12) why = `chain ${id} has ${arr.length} beads`;
      if (id <= prevId) why = 'chain ids not ascending';
      if (arr[0].t <= prevEnd) why = `chain ${id} overlaps the one before`;
      for (let i = 1; i < arr.length; i++) if (arr[i].t - arr[i - 1].t < 0.06 - 1e-9 || arr[i].hand !== arr[0].hand) why = `chain ${id}: spacing / hand`;
      prevEnd = arr[arr.length - 1].t; prevId = id;
      for (const n of notes) if ((staff || n.hand === arr[0].hand) && n.t > arr[0].t - 0.05 + 1e-9 && n.t < prevEnd + 0.15 - 1e-9) excl = `note at ${n.t.toFixed(3)} inside chain ${id} (${arr[0].t.toFixed(3)}–${prevEnd.toFixed(3)})`;
    }
    ok('bead-chains', !why, why); ok('bead-note-exclusive', !excl, excl);
    // a chain is its own phrase: its head is a bead with no note of either hand within ±80 ms; the chain's hand rests
    // max(0.6 s, a beat) before the first and after the last bead (the staff: both ends), the other hand 0.25 s;
    // no wall or mine within 0.5 s of a bead
    const C = info.saneBeats ? R.chainClear(beatLen) - 0.02 : R.chainClear(0), oc = R.CHAIN_OTHER_CLEAR, hz = R.CHAIN_HAZARD_CLEAR;
    let head = '', own = '', other = '', haz = '';
    for (const [id, arr] of chains) {
      const h = arr[0].hand, t0 = arr[0].t, t1 = arr[arr.length - 1].t;
      for (const n of notes) {
        if (Math.abs(n.t - t0) <= 0.08 + 1e-9) head = `note at ${n.t.toFixed(3)} on the head of chain ${id} (${t0.toFixed(3)})`;
        if ((staff || n.hand === h) && n.t > t0 - C + 1e-6 && n.t < t1 + C - 1e-6) own = `hand ${n.hand} note at ${n.t.toFixed(3)} within ${C.toFixed(2)} s of chain ${id} (${t0.toFixed(3)}–${t1.toFixed(3)})`;
        if (n.t > t0 - oc + 1e-6 && n.t < t1 + oc - 1e-6) other = `note (hand ${n.hand}) at ${n.t.toFixed(3)} during chain ${id} (${t0.toFixed(3)}–${t1.toFixed(3)})`;
      }
      for (const w of walls) if (w.t < t1 + hz && w.t + w.dur > t0 - hz) haz = `wall at ${w.t.toFixed(2)} by chain ${id}`;
      for (const m of mines) if (m.t > t0 - hz - 1e-9 && m.t < t1 + hz + 1e-9) haz = `mine at ${m.t.toFixed(2)} by chain ${id}`;
    }
    ok('chain-head-is-a-bead', !head, head); ok('chain-hand-clearance', !own, own); ok('chain-other-hand-rests', !other, other); ok('chain-no-hazards', !haz, haz); }

  // walls and mines
  { let why = '', prevEnd = -99;
    for (const w of walls) {
      if (!['left', 'right', 'top'].includes(w.type) || !(w.dur >= 0.3 && w.dur <= 2.9) || w.t < prevEnd) why = `bad wall ${JSON.stringify(w)}`;
      prevEnd = w.t + w.dur;
      for (const o of [...notes, ...beads, ...mines]) if (o.t > w.t - R.WALL_CLEAR - 1e-9 && o.t < w.t + w.dur + R.WALL_CLEAR + 1e-9) why = `something at ${o.t.toFixed(2)} inside / right behind the wall at ${w.t.toFixed(2)}`;
    }
    ok('walls-clear', !why, why);
    let mw = '';
    for (const m of mines) {
      if (!(Number.isInteger(m.x) && m.x >= 0 && m.x <= 3 && Number.isInteger(m.y) && m.y >= 0 && m.y <= 2)) mw = `bad mine ${JSON.stringify(m)}`;
      for (const n of notes) if (n.kind !== 'shot' && Math.abs(n.t - m.t) <= 0.4 && swingDist(m, n, 0.6) < (n.kind === 'slash' && n.dir < 8 ? 0.5 : 0.55) - 1e-6) mw = `mine at ${m.t.toFixed(2)} on the swing of the note at ${n.t.toFixed(2)}`;
      for (const b of beads) if (kinds[b.hand] !== 'shot' && Math.abs(b.t - m.t) <= 0.4 && mDist(m, b) < 0.45 - 1e-6) mw = `mine at ${m.t.toFixed(2)} on a bead chain`;
    }
    ok('mines-clear', !mw, mw);
    const allowW = di >= 2 && info.walls !== false, allowM = di >= 2 && info.mines !== false && !(kinds[0] === 'shot' && kinds[1] === 'shot') && !staff;
    ok('hazards-by-difficulty', (allowW || !walls.length) && (allowM || !mines.length), `walls ${walls.length} mines ${mines.length}`); }

  // time bounds
  ok('time-bounds', [...notes, ...beads, ...mines].every((o) => o.t >= R.FIRST_NOTE - 1e-9 && o.t <= chart.duration - R.END_CLEAR + 1e-9)
    && walls.every((w) => w.t >= R.FIRST_NOTE && w.t + w.dur <= chart.duration - R.END_CLEAR + 1e-9), () => `first ${notes[0] && notes[0].t}, last ${notes.length && notes[notes.length - 1].t}, duration ${chart.duration}`);

  // every note has a sound
  { const times = [...(Array.isArray(a && a.onsets) ? a.onsets : []), ...(Array.isArray(a && a.melody) ? a.melody : [])].filter((o) => o && Number.isFinite(o.t)).map((o) => o.t).sort((p, q) => p - q);
    let why = '';
    for (const n of notes) {
      let lo = 0, hi = times.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] < n.t) lo = mid + 1; else hi = mid; }
      const d = Math.min(lo < times.length ? Math.abs(times[lo] - n.t) : 9, lo > 0 ? Math.abs(times[lo - 1] - n.t) : 9);
      if (n.src !== 'beat' ? d > 0.010 + 1e-9 : d < 1.9 * beatLen) why = `${n.src} note at ${n.t.toFixed(3)}: nearest sound ${d.toFixed(3)} s away`;
    }
    ok('onset-match', !why, why); }

  // stats
  { let peak = 0;
    for (let i = 0, j = 0; i < notes.length; i++) { while (notes[i].t - notes[j].t >= R.PEAK_WINDOW) j++; peak = Math.max(peak, i - j + 1); }
    const s = chart.stats, span = notes.length ? Math.max(1, notes[notes.length - 1].t - notes[0].t) : 1;
    ok('stats', s && s.notes === notes.length && s.beads === beads.length && Math.abs(s.peakNps - peak / R.PEAK_WINDOW) < 1e-3 && Math.abs(s.nps - notes.length / span) < 1e-3, () => JSON.stringify(s));
    ok('max-score', s && s.maxScore === maxScore(notes, beads), () => `${s && s.maxScore} vs ${maxScore(notes, beads)}`);
    const full = R.scaledNps(diff, loadout);
    ok('peak<=1.8x', s.peakNps <= 1.8 * full + 1e-9, () => `peak ${s.peakNps} vs scaled ${full.toFixed(2)}`); }

  // events
  { const beatsEv = events.filter((e) => e.type === 'beat');
    ok('event-fields', events.every((e) => Number.isFinite(e.t) && EVENT_TYPES.has(e.type)), 'bad event');
    if (info.saneBeats) {
      const down = new Set(a.downbeats);
      ok('beat-events', beatsEv.length === a.beats.length && beatsEv.every((e, i) => e.index === i && e.t === a.beats[i] && (!info.rich || e.downbeat === down.has(i))), () => `${beatsEv.length} beat events for ${a.beats.length} beats`);
    }
    if (info.rich) {
      const sec = events.filter((e) => e.type === 'section');
      ok('section-events', sec.length === a.sections.length && sec.every((e, i) => e.label === a.sections[i].label && e.energy === a.sections[i].energy), 'sections');
      const dropsWanted = a.sections.filter((s) => s.label === 'drop').length;
      ok('drop-build-events', events.filter((e) => e.type === 'drop').length >= dropsWanted && events.some((e) => e.type === 'build') && events.some((e) => e.type === 'accent'), 'cues missing');
    } }

  // density against the target, and what the music asks for (rich synthetic songs only)
  const out = { doubles, hidden, ratios: [] };
  if (info.rich) {
    const full = R.scaledNps(diff, loadout);
    for (let k = 0; k < a.sections.length; k++) {
      const s = a.sections[k], len = s.t1 - s.t0;
      const cnt = notes.filter((n) => n.t >= s.t0 && n.t < s.t1).length;
      if (s.energy >= 0.95 && s.t0 >= 12 && len >= 8) {
        const r = cnt / len / full;
        out.ratios.push(r);
        ok('density ±25%', r >= 0.75 && r <= 1.25, () => `${s.label} at ${s.t0.toFixed(0)} s: ${(cnt / len).toFixed(2)} nps = ${r.toFixed(2)} × target ${full.toFixed(2)}`);
      }
      if (s.label === 'break') { const hot = a.sections.find((q) => q.energy >= 0.95); if (hot) ok('breaks-open-up', cnt / len < 0.7 * notes.filter((n) => n.t >= hot.t0 && n.t < hot.t1).length / (hot.t1 - hot.t0), 'break as dense as the drop'); }
      if (di >= 1 && s.label === 'drop' && s.t0 > 12) ok('drop-starts-with-double', notes.filter((n) => Math.abs(n.t - s.t0) < 0.3 * beatLen).length >= 2, () => `no double at the drop at ${s.t0.toFixed(2)}`);
    }
    ok('no-fallback-in-rich-body', notes.filter((n) => n.src === 'beat' && n.t < chart.duration - 4).length <= 4, 'beat-fallback notes in a song full of onsets');
  }
  return out;
}

// ---- the matrix -------------------------------------------------------------------------------------------------------
const rows = DIFFICULTIES.map((d) => ({ id: d.id, charts: 0, notes: 0, nps: 0, ratios: [], peak: 0, beads: 0, walls: 0, mines: 0, doubles: 0, hidden: 0, dropped: 0, relaxed: 0, ms: 0 }));
function run(a, di, loadout, seed, info) {
  const debug = {}, opts = { difficulty: DIFFICULTIES[di].id, loadout, seed, debug, walls: info.walls, mines: info.mines };
  const t0 = performance.now();
  let chart;
  try { chart = generateChart(a, opts); } catch (e) { check('never-throws', false, () => `${info.ctx}: ${e.stack}`); return null; }
  const ms = performance.now() - t0;
  check('never-throws', true);
  const again = generateChart(a, { ...opts, debug: undefined });
  check('deterministic', JSON.stringify(chart) === JSON.stringify(again), () => `${info.ctx}: two runs differ`);
  const out = verify(chart, a, { ...info, di, loadout });
  const r = rows[di];
  r.charts++; r.notes += chart.notes.length; r.nps += chart.stats.nps; r.peak = Math.max(r.peak, chart.stats.peakNps / R.scaledNps(DIFFICULTIES[di], loadout));
  r.beads += chart.beads.length; r.walls += chart.walls.length; r.mines += chart.mines.length; r.doubles += out.doubles; r.hidden += out.hidden;
  r.dropped += debug.dropped; r.relaxed += debug.relaxed; r.ms += ms; r.ratios.push(...out.ratios);
  return chart;
}

// rich songs: 4 difficulties × 8 loadouts × 12 seeds (a different song per seed)
for (let seed = 1; seed <= SEEDS; seed++) {
  const a = makeSong(seed);
  for (const loadout of LOADOUTS) {
    const counts = [];
    for (let di = 0; di < 4; di++) {
      const c = run(a, di, loadout, seed, { rich: true, saneBeats: true, ctx: `song${seed}@${a.bpm} ${DIFFICULTIES[di].id} ${loadoutKey(loadout)}` });
      counts.push(c ? c.notes.length : 0);
    }
    check('harder-has-more-notes', counts[0] < counts[1] && counts[1] < counts[2] && counts[2] < counts[3], () => `song${seed} ${loadoutKey(loadout)}: ${counts.join(' / ')}`);
  }
}
// options and seeds
{ const a = makeSong(3), lo = LOADOUTS[0];
  const c0 = generateChart(a, { difficulty: 'expert', loadout: lo, seed: 1 }), c1 = generateChart(a, { difficulty: 'expert', loadout: lo, seed: 2 }), c2 = generateChart(a, { difficulty: 'expert', loadout: lo, seed: 'abc' });
  check('seed-changes-chart', JSON.stringify(c0) !== JSON.stringify(c1) && JSON.stringify(c0) !== JSON.stringify(c2), () => 'seeds 1 / 2 / "abc" give the same chart');
  check('hazards-on-hard-expert', c0.walls.length > 0 && c0.mines.length > 0, () => `expert: walls ${c0.walls.length}, mines ${c0.mines.length}`);
  for (let di = 2; di < 4; di++) for (const loadout of LOADOUTS) run(a, di, loadout, 5, { walls: false, mines: false, saneBeats: true, ctx: `no-hazards ${DIFFICULTIES[di].id} ${loadoutKey(loadout)}` });
  const d = generateChart(a, { difficulty: 'nonsense', loadout: { left: 'spoon', right: 'staff' } });
  check('defaults', d.difficulty === 'normal' && d.loadout.left === 'staff' && d.loadout.right === 'staff', () => 'unknown difficulty / loadout not normalised'); }
// degenerate analyses: always a valid, playable chart
const SANE_BEATS = new Set(['no-melody', 'no-drums', 'wrong-downbeats', 'no-tempo', 'short-20s', 'long-10min', 'machine-gun', 'beats-only', 'silence', 'waltz', 'fast-200', 'slow-62', 'drift']);
const WANT_NOTES = { 'no-melody': 100, 'no-drums': 60, 'wrong-downbeats': 100, 'no-tempo': 100, 'short-20s': 8, 'long-10min': 500, 'machine-gun': 100, 'duration-only': 15, 'beats-only': 40, silence: 40, garbage: 100, waltz: 60, 'fast-200': 60, 'slow-62': 60, drift: 100 };
for (const [name, a] of Object.entries(degenerateAnalyses())) {
  for (let di = 0; di < 4; di++) for (const loadout of LOADOUTS) {
    const c = run(a, di, loadout, 1, { saneBeats: SANE_BEATS.has(name), ctx: `${name} ${DIFFICULTIES[di].id} ${loadoutKey(loadout)}` });
    if (c && di === 1 && loadout === LOADOUTS[0]) check('degenerate-still-playable', c.notes.length >= (WANT_NOTES[name] || 0), () => `${name}: only ${c.notes.length} notes on normal`);
  }
}
for (const junk of [null, undefined, 42, 'x', [], { beats: 'no', onsets: {}, melody: 7, sections: 'abc', energy: [] }]) {
  try { const c = generateChart(junk, { difficulty: 'hard' }); check('never-throws', Array.isArray(c.notes) && c.stats.maxScore === 0, () => 'junk input gave notes'); } catch (e) { check('never-throws', false, () => `junk ${JSON.stringify(junk)}: ${e.message}`); }
}

// the bundled songs (exact repeats, the choreography reused across them) and a copy whose onsets differ slightly between
// the repeats: every difficulty × loadout must still keep all the rules above
for (const id of ['ignition', 'aurora', 'abyss', 'lantern', 'crystal']) {
  const url = new URL(`../songs/wf-${id}.analysis.json`, import.meta.url);
  if (!existsSync(url)) continue;
  const a = JSON.parse(readFileSync(url, 'utf8')), b = perturb(a, 7);
  for (let di = 0; di < 4; di++) for (const loadout of LOADOUTS) {
    run(a, di, loadout, 1, { saneBeats: true, ctx: `${id} ${DIFFICULTIES[di].id} ${loadoutKey(loadout)}` });
    run(b, di, loadout, 1, { saneBeats: true, ctx: `${id} jittered ${DIFFICULTIES[di].id} ${loadoutKey(loadout)}` });
  }
}
// openings: on easy / normal there is something to hit within about the first two bars, and never a long wait
for (const id of ['ignition', 'aurora', 'abyss', 'lantern', 'crystal']) {
  const a = JSON.parse(readFileSync(new URL(`../songs/wf-${id}.analysis.json`, import.meta.url), 'utf8')), bar = a.beats[a.downbeats[1]] - a.beats[a.downbeats[0]];
  for (let di = 0; di < 2; di++) for (const loadout of LOADOUTS) {
    const c = generateChart(a, { difficulty: DIFFICULTIES[di].id, loadout, seed: 1 }), t = [...c.notes, ...c.beads].map((o) => o.t).sort((p, q) => p - q), ctx = `${id} ${DIFFICULTIES[di].id} ${loadoutKey(loadout)}`;
    let open = 0, rest = 0;
    for (let i = 1; i < t.length; i++) if (t[i] < 16) open = Math.max(open, t[i] - t[i - 1]); else if (t[i] < c.duration - 8) rest = Math.max(rest, t[i] - t[i - 1]);
    check('opening-starts-early', t[0] <= Math.max(2 * bar + 0.15, 3.4), () => `${ctx}: first at ${t[0].toFixed(2)}`);
    check('opening-no-long-wait', open <= [2.4, 2.0][di], () => `${ctx}: ${open.toFixed(2)} s`);
    check('no-long-wait', rest <= [3.4, 3.0][di], () => `${ctx}: ${rest.toFixed(2)} s`);
  }
}
// repeats and dynamics (tests/chart-repeat.mjs)
const shapeLines = repeatAndDynamicsChecks(check);

// ---- report -------------------------------------------------------------------------------------------------------------
let failed = 0;
for (const [name, c] of tally) {
  if (c.fail) { failed++; console.log(`FAIL ${name}: ${c.fail} of ${c.n}`); for (const s of c.samples) console.log(`     ${s}`); }
  else console.log(`ok   ${name} (${c.n})`);
}
const f = (v, d = 2) => v.toFixed(d).padStart(7);
console.log('\ndifficulty  charts   notes     nps  density×target (min–max)  peak×   beads   walls   mines  doubles%  hidden%  dropped relaxed  ms/chart');
for (const r of rows) {
  const n = r.charts || 1, ra = r.ratios.length ? r.ratios : [0];
  console.log(`${r.id.padEnd(10)} ${String(r.charts).padStart(6)} ${f(r.notes / n, 0)} ${f(r.nps / n)} ${f(ra.reduce((p, q) => p + q, 0) / ra.length)} (${Math.min(...ra).toFixed(2)}–${Math.max(...ra).toFixed(2)})     ${f(r.peak)} ${f(r.beads / n, 0)} ${f(r.walls / n, 1)} ${f(r.mines / n, 1)} ${f(200 * r.doubles / Math.max(1, r.notes), 1)}   ${f(100 * r.hidden / Math.max(1, r.notes), 2)} ${String(r.dropped).padStart(8)} ${String(r.relaxed).padStart(7)} ${f(r.ms / n, 1)}`);
}
console.log('');
for (const l of shapeLines) console.log(l);
console.log(`\n${failed ? 'FAIL' : 'ok'} — ${[...tally.values()].reduce((p, c) => p + c.n, 0)} checks on ${rows.reduce((p, r) => p + r.charts, 0)} charts in ${((performance.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
