// tests/chart-repeat.mjs — the two shaping options of the chart generator (DESIGN.md §5.2): `repeats` (the same music
// gets the same moves) and `dynamics` (density follows the music). Checked as properties, so that the bundled analyses
// may be regenerated: repeated bars are found here by their own tolerant signature, not by fixed counts.
//   node tests/chart-repeat.mjs            run alone (tests/chart.mjs also runs these checks)
//   node tests/chart-repeat.mjs --fingerprint <generate.js>   print the options-off fingerprint of a generator
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { generateChart } from '../js/chart/generate.js';
import { prepare, upperBound } from '../js/chart/timeline.js';
import { scaledNps } from '../js/chart/rules.js';
import { DIFFICULTIES } from '../js/core/constants.js';
import { normalizeLoadout } from '../js/core/weapons.js';
import { makeRng, hashString } from '../js/core/rng.js';
import { makeSong, degenerateAnalyses } from './chart-synth.mjs';

const OFF = { repeats: false, dynamics: false };
const LOADOUTS = [['blade', 'blade'], ['staff', 'staff'], ['hammer', 'blaster'], ['gauntlet', 'gauntlet'], ['shield', 'blade']]
  .map(([left, right]) => normalizeLoadout({ left, right }));
const SONGS = ['ignition', 'aurora', 'abyss', 'lantern', 'crystal'];

/** The charts of the identity check: synthetic songs and degenerate analyses (not the bundled files, which may change). */
function identityCases() {
  const cases = [];
  for (let s = 1; s <= 4; s++) for (let di = 0; di < 4; di++) for (const lo of LOADOUTS) cases.push([makeSong(s), { difficulty: DIFFICULTIES[di].id, loadout: lo, seed: s }]);
  for (const a of Object.values(degenerateAnalyses())) for (const d of ['normal', 'expert']) cases.push([a, { difficulty: d, loadout: LOADOUTS[0], seed: 1 }]);
  return cases;
}
/** One hash over all identity charts generated with both options off. */
export function fingerprint(gen) {
  let h = '';
  for (const [a, o] of identityCases()) h = String(hashString(h + JSON.stringify(gen(a, { ...o, ...OFF }))));
  return h;
}
/** Recorded from the generator before `repeats` and `dynamics` existed (node tests/chart-repeat.mjs --fingerprint <its generate.js>),
 *  then re-recorded on purpose once: select.js repairGaps (hard / expert: close again the gaps > GAP_BEATS that the
 *  hand assignment opened by leaving a pick out) changed 46 of 800 options-off reference charts, all hard / expert.
 *  … and once more for the openings of easy / normal (select.js OPEN_*, CALM_GAP); hard / expert stayed the same to the byte.
 *  It changes only when the generator itself is changed on purpose, never because of the bundled analyses. */
const BEFORE = '3236955353';

/** A copy of an analysis with the small differences two hearings of one phrase have in a real detection. */
export function perturb(a, seed) {
  const rng = makeRng(seed), b = JSON.parse(JSON.stringify(a));
  b.onsets = b.onsets.filter(() => !rng.chance(0.04)).map((o) => ({ ...o, t: o.t + rng.range(-0.012, 0.012), strength: Math.min(1, o.strength * rng.range(0.85, 1.15)) }));
  for (let i = 0; i < a.onsets.length * 0.02; i++) b.onsets.push({ t: rng.range(0, a.duration), type: 'perc', strength: rng.range(0.2, 0.5), pan: 0 });
  b.onsets.sort((x, y) => x.t - y.t);
  b.melody = b.melody.map((m) => ({ ...m, t: m.t + rng.range(-0.012, 0.012), pitch: m.pitch + rng.range(-0.3, 0.3) }));
  return b;
}

/** Pairs [earlier bar, later bar] whose sounds match (16th slot × type, lead notes by rounded pitch; overlap ≥ 0.9). */
function repeatedBars(a) {
  const tl = prepare(a, 2), bars = new Map();
  for (const c of tl.cands) {
    if (c.tier || c.src === 'beat') continue;
    if (!bars.has(c.bar)) bars.set(c.bar, new Set());
    const q = Math.round(c.slot / 3), s = bars.get(c.bar);
    for (const ty of ['kick', 'snare', 'hat', 'perc']) if (c[ty]) s.add(ty + q);
    if (c.mi >= 0) s.add('m' + q + ':' + Math.round(tl.mel[c.mi].pitch));
  }
  const list = [...bars].filter(([, s]) => s.size >= 3).sort((x, y) => x[0] - y[0]), pairs = [];
  for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
    const A = list[i][1], B = list[j][1];
    let n = 0;
    for (const k of A) if (B.has(k)) n++;
    if (n / (A.size + B.size - n) >= 0.9) { pairs.push([list[j][0], list[i][0]]); break; }
  }
  return { tl, pairs };
}
/** Mean similarity of the notes of repeated bars: |same (16th, hand, x, y, dir)| / |either|. */
function repeatSimilarity(chart, tl, pairs) {
  const bars = new Map();
  for (const n of chart.notes) {
    let i = Math.max(0, Math.min(tl.g.length - 2, upperBound(tl.g, n.t) - 1)), q = Math.round((n.t - tl.g[i]) / (tl.g[i + 1] - tl.g[i]) * 4);
    if (q >= 4) { q = 0; i++; }
    const b = tl.barOf[i];
    if (!bars.has(b)) bars.set(b, new Set());
    bars.get(b).add(`${tl.posInBar[i] * 4 + q}|${n.hand}|${n.x}|${n.y}|${n.dir}`);
  }
  let sum = 0, cnt = 0;
  for (const [p, q] of pairs) {
    const A = bars.get(p) || new Set(), B = bars.get(q) || new Set();
    let n = 0;
    for (const k of A) if (B.has(k)) n++;
    const u = A.size + B.size - n;
    if (u) { sum += n / u; cnt++; }
  }
  return cnt ? sum / cnt : null;
}

/** Longest stretch (beats) with nothing to hit inside the sections with energy ≥ 0.5 (walls excluded), as tests/chart-align.mjs. */
function longestGap(chart, a) {
  const bl = 60 / (a.bpm || 120), walls = chart.walls.map((w) => [w.t - 0.65, w.t + w.dur + 0.65]);
  const things = [...chart.notes.map((x) => x.t), ...chart.beads.map((x) => x.t)].sort((x, y) => x - y);
  let gap = 0;
  for (const s of a.sections.filter((q) => q.energy >= 0.5)) {
    const t0 = Math.max(2, s.t0), t1 = Math.min(chart.duration - 0.5, s.t1);
    if (t1 <= t0) continue;
    const pts = [t0, ...things.filter((t) => t >= t0 && t < t1), t1];
    for (let i = 1; i < pts.length; i++) if (!walls.some(([w0, w1]) => pts[i - 1] < w1 && pts[i] > w0)) gap = Math.max(gap, (pts[i] - pts[i - 1]) / bl);
  }
  return gap;
}

/**
 * Run the checks through check(name, cond, detail) and return report lines.
 * @param {(name: string, cond: boolean, detail: () => string) => void} check
 */
export function repeatAndDynamicsChecks(check) {
  const lines = [], f2 = (v) => v.toFixed(2);

  // ---- identity: both options off = the generator before them
  if (BEFORE.startsWith('__')) check('options-off-identity', false, () => 'fingerprint not recorded');
  else { const fp = fingerprint(generateChart); check('options-off-identity', fp === BEFORE, () => `options off give other charts than before (${fp} ≠ ${BEFORE})`); }
  const a0 = makeSong(2), o0 = { difficulty: 'hard', loadout: LOADOUTS[0], seed: 2 };
  check('options-default-on', JSON.stringify(generateChart(a0, o0)) === JSON.stringify(generateChart(a0, { ...o0, repeats: true, dynamics: true })), () => 'defaults are not both on');

  // ---- repeats: the bundled songs contain exact repeats; also with the onsets of the repeats differing slightly
  const bundled = SONGS.map((s) => new URL(`../songs/wf-${s}.analysis.json`, import.meta.url)).filter((u) => existsSync(u)).map((u) => JSON.parse(readFileSync(u, 'utf8')));
  const agg = { clean: [0, 0, 0], jitter: [0, 0, 0] };
  bundled.forEach((a, si) => {
    for (const [kind, an] of [['clean', a], ['jitter', perturb(a, si + 1)]]) {
      const { pairs } = repeatedBars(a);
      if (pairs.length < 3) continue;
      const tl = prepare(an, 2);
      let before = 0, after = 0, n = 0;
      for (const d of ['normal', 'hard', 'expert']) for (const lo of LOADOUTS) {
        const o = { difficulty: d, loadout: lo, seed: 1 };
        const cOff = generateChart(an, { ...o, ...OFF }), cOn = generateChart(an, o);
        const sb = repeatSimilarity(cOff, tl, pairs), sa = repeatSimilarity(cOn, tl, pairs);
        if (d !== 'normal') {
          const gOn = longestGap(cOn, an), gOff = longestGap(cOff, an);
          check('repeats-open-no-gap', gOn <= Math.max(gOff, 2.55) + 1e-6, () => `${SONGS[si]} ${kind} ${d} ${lo.left}+${lo.right}: gap ${gOff.toFixed(2)} → ${gOn.toFixed(2)} beats`);
        }
        if (sb === null || sa === null) continue;
        before += sb; after += sa; n++;
      }
      if (!n) continue;
      agg[kind][0] += before / n; agg[kind][1] += after / n; agg[kind][2]++;
      check(`repeats-more-alike (${kind})`, after / n > before / n + 0.1, () => `${SONGS[si]}: repeat similarity ${f2(before / n)} → ${f2(after / n)}`);
    }
  });
  for (const k of ['clean', 'jitter']) {
    const [b, a, n] = agg[k];
    if (!n) continue;
    lines.push(`repeat similarity (${k}, ${n} songs): ${f2(b / n)} off → ${f2(a / n)} on`);
    check(`repeats-clearly-more-alike (${k})`, a / n >= b / n + 0.2 && a / n >= 1.8 * b / n, () => `mean ${f2(b / n)} → ${f2(a / n)}`);
  }
  check('repeats-measured', agg.clean[2] > 0 || !bundled.length, () => 'no bundled song with repeated bars');

  // ---- dynamics: loudest vs quietest section, and the average density per difficulty
  const songs = [...bundled, ...[1, 2, 3, 4].map((s) => makeSong(s))];
  for (let di = 0; di < 4; di++) {
    const diff = DIFFICULTIES[di];
    let nOn = 0, nOff = 0, loudOn = 0, loudOff = 0, quietOn = 0, quietOff = 0;
    songs.forEach((a, si) => {
      const secs = a.sections.filter((s) => s.t1 - s.t0 >= 6 && s.t0 >= 12 && s.t1 <= a.duration - 4);
      if (secs.length < 2) return;
      const loud = secs.reduce((p, s) => (s.energy > p.energy ? s : p)), quiet = secs.reduce((p, s) => (s.energy < p.energy ? s : p));
      for (const lo of LOADOUTS) {
        const o = { difficulty: diff.id, loadout: lo, seed: si + 1 }, on = generateChart(a, o), off = generateChart(a, { ...o, ...OFF });
        const full = scaledNps(diff, lo), dens = (c, s) => c.notes.filter((n) => n.t >= s.t0 && n.t < s.t1).length / (s.t1 - s.t0) / full;
        nOn += on.notes.length / on.duration; nOff += off.notes.length / off.duration;
        loudOn += dens(on, loud); loudOff += dens(off, loud); quietOn += dens(on, quiet); quietOff += dens(off, quiet);
        check('dynamics-peak-within-cap', on.stats.peakNps <= 1.7 * full + 1e-9, () => `${diff.id}: peak ${on.stats.peakNps} > cap ${(1.7 * full).toFixed(2)}`);
      }
    });
    const k = songs.length * LOADOUTS.length;
    lines.push(`${diff.id.padEnd(7)} nps ${(nOff / k).toFixed(3)} off → ${(nOn / k).toFixed(3)} on · loudest section ${f2(loudOff / k)} → ${f2(loudOn / k)} × target · quietest ${f2(quietOff / k)} → ${f2(quietOn / k)}`);
    check('dynamics-average-kept', nOn >= 0.95 * nOff, () => `${diff.id}: average nps ${(nOff / k).toFixed(3)} → ${(nOn / k).toFixed(3)}`);
    check('dynamics-peaks-carry', loudOn > loudOff, () => `${diff.id}: loudest section ${f2(loudOff / k)} → ${f2(loudOn / k)}`);
    check('dynamics-quiet-breathes', quietOn < 0.9 * quietOff, () => `${diff.id}: quietest section ${f2(quietOff / k)} → ${f2(quietOn / k)}`);
    check('dynamics-loud-vs-quiet', loudOn / Math.max(1e-6, quietOn) > 1.15 * loudOff / Math.max(1e-6, quietOff), () => `${diff.id}: loud / quiet ${f2(loudOff / quietOff)} → ${f2(loudOn / quietOn)}`);
  }
  return lines;
}

// ---- alone ---------------------------------------------------------------------------------------------------------
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const fpAt = process.argv.indexOf('--fingerprint');
  if (fpAt > 0) {
    const mod = await import(pathToFileURL(process.argv[fpAt + 1]).href);
    console.log(fingerprint(mod.generateChart));
    process.exit(0);
  }
  const started = performance.now(), tally = new Map();
  const check = (name, cond, detail) => {
    let c = tally.get(name);
    if (!c) tally.set(name, c = { n: 0, fail: 0, samples: [] });
    c.n++;
    if (!cond) { c.fail++; if (c.samples.length < 3) c.samples.push(detail()); }
  };
  const lines = repeatAndDynamicsChecks(check);
  let failed = 0;
  for (const [name, c] of tally) {
    if (c.fail) { failed++; console.log(`FAIL ${name}: ${c.fail} of ${c.n}`); for (const s of c.samples) console.log(`     ${s}`); }
    else console.log(`ok   ${name} (${c.n})`);
  }
  for (const l of lines) console.log(l);
  console.log(`\n${failed ? 'FAIL' : 'ok'} — repeats and dynamics in ${((performance.now() - started) / 1000).toFixed(1)} s`);
  process.exit(failed ? 1 : 0);
}
