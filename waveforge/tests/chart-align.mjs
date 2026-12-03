// tests/chart-align.mjs — do the notes of charts generated from the ANALYSER's output sit on real sounds?
// For each built-in song (songs/wf-*.ogg with its exact ground truth) the analyser runs on the audio, charts are
// generated for every difficulty with two loadouts, and every chart note and bead-chain head is compared with the truth:
//   al    share within ±25 ms of a true drum onset or a true lead-note onset ("aligned"); notes the generator
//         inferred (debug tiers ≥ 2: drum pattern, grid positions with an onset, gap closing) also count when they lie
//         within ±25 ms of the true quarter-beat grid
//   det   aligned share of the detected notes (tiers 0–1) · fill  share of inferred notes · f:on  share of those on a
//         true onset · f:grd  share of those only on the true grid
//   src   share whose src (kick / snare / hat / perc / vocal|melody) has a true event of that type within ±25 ms
//   beat  share of fallback src 'beat' notes
//   head  aligned share of bead-chain heads (n = number of chains)
//   nps   notes per second (×tc = against the chart generated from the ground-truth analysis)
//   cov   expert only: share of the true kicks + snares (in the playable span) that carry a note
// and per song the signed median offset (ms) of aligned notes against the nearest true event of their own type.
// Exits non-zero when an aligned share < 0.97, a |median offset| > 5 ms (with ≥ 10 notes), a density (sections with
// energy ≥ 0.5) < 0.85 × the scaled nps, or a gap > 2.5 beats in such a section on hard / expert.
// Usage: node tests/chart-align.mjs [song-filter] [--cache dir] [--truth] [--file audio ...] [--spot n]
//   --truth  run on the ground-truth analyses instead (reference: must be 1.00)
//   --file   also run on any audio file without truth: counts per source, density, and a spot check of --spot (20)
//            notes against the waveform (energy rise around the note)
import { analyze } from '../js/analysis/analyze.js';
import { generateChart } from '../js/chart/generate.js';
import { decodeAudio } from './analysis-metrics.mjs';
import { scaledNps } from '../js/chart/rules.js';
import { difficultyById } from '../js/core/constants.js';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const cache = opt('--cache') || process.env.WF_BENCH_CACHE || null;
const useTruth = args.includes('--truth');
const spotN = Number(opt('--spot') || 20);
const extra = args.flatMap((a, i) => (i > 0 && args[i - 1] === '--file' ? [a] : []));
const filterArg = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const filter = new RegExp(filterArg || '.');
const songDir = path.join(ROOT, 'songs');
const DIFFS = ['easy', 'normal', 'hard', 'expert'];
const LOADOUTS = [{ left: 'blade', right: 'blade' }, { left: 'hammer', right: 'shield' }];
const TOL = 0.025;

// the analyser's output is cached next to the decoded audio, keyed by the analyser's source code
const srcHash = createHash('sha1');
for (const f of readdirSync(path.join(ROOT, 'js/analysis')).sort()) srcHash.update(readFileSync(path.join(ROOT, 'js/analysis', f)));
const aKey = srcHash.digest('hex').slice(0, 10);
function analysisOf(file, input) {
  const cf = cache && path.join(cache, `${path.basename(file)}.${aKey}.analysis.json`);
  if (cf && existsSync(cf)) return { a: JSON.parse(readFileSync(cf, 'utf8')), ms: NaN };
  const t0 = performance.now();
  const a = analyze(input());
  const ms = performance.now() - t0;
  if (cf) { mkdirSync(cache, { recursive: true }); writeFileSync(cf, JSON.stringify(a)); }
  return { a, ms };
}

const lower = (arr, t) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < t) lo = m + 1; else hi = m; } return lo; };
/** nearest time in a sorted list → signed offset (t − ref), or null beyond tol */
function nearest(list, t, tol = TOL) {
  const i = lower(list, t);
  let best = null;
  for (const j of [i - 1, i]) if (j >= 0 && j < list.length && Math.abs(t - list[j]) <= tol && (best === null || Math.abs(t - list[j]) < Math.abs(best))) best = t - list[j];
  return best;
}
const med = (v) => { if (!v.length) return NaN; const s = v.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
const f2 = (v, w = 5, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '  -').padStart(w);
const SRC_TRUE = { kick: 'kick', snare: 'snare', hat: 'hat', perc: 'perc', vocal: 'melody', melody: 'melody' };

/** chain heads from the beads of a chart: one step before the first bead of every chain */
function chainHeads(beads) {
  const by = new Map();
  for (const b of beads) { if (!by.has(b.chain)) by.set(b.chain, []); by.get(b.chain).push(b.t); }
  const out = [];
  for (const ts of by.values()) if (ts.length >= 2) out.push(ts[0] - (ts[1] - ts[0]));
  return out;
}

function scoreChart(chart, truth, T, tiers) {
  const r = { n: chart.notes.length, al: 0, src: 0, beat: 0, heads: 0, headsAl: 0, off: {}, offAll: [], fill: 0, fillAl: 0, fillOn: 0 };
  chart.notes.forEach((n, i) => {
    const o = nearest(T.any, n.t);
    if (n.src === 'beat') r.beat++;
    if (tiers && tiers[i] >= 2) {      // inferred from the grid / the pattern: on a true onset, or at least on the true grid
      r.fill++;
      if (o !== null) r.fillAl++;
      else if (nearest(T.grid, n.t) !== null) r.fillOn++;
      if (o !== null || nearest(T.grid, n.t) !== null) r.al++;
      return;
    }
    if (o === null) return;
    r.al++;
    const ty = SRC_TRUE[n.src];
    const os = ty ? nearest(T[ty], n.t) : null;
    if (os !== null) r.src++;
    const k = n.src === 'vocal' ? 'melody' : n.src;
    (r.off[k] ||= []).push(os !== null ? os : o);
    r.offAll.push(o);
  });
  for (const h of chainHeads(chart.beads)) { r.heads++; if (nearest(T.any, h) !== null) r.headsAl++; }
  return r;
}

function truthSets(truth) {
  const T = { any: [], melody: truth.melody.map((m) => m.t).sort((a, b) => a - b) };
  for (const ty of ['kick', 'snare', 'hat', 'perc']) T[ty] = truth.onsets.filter((o) => o.type === ty).map((o) => o.t).sort((a, b) => a - b);
  T.any = [...truth.onsets.map((o) => o.t), ...T.melody].sort((a, b) => a - b);
  T.ks = [...T.kick, ...T.snare].sort((a, b) => a - b);
  T.grid = [];
  for (let i = 0; i + 1 < truth.beats.length; i++) for (let q = 0; q < 4; q++) T.grid.push(truth.beats[i] + q * (truth.beats[i + 1] - truth.beats[i]) / 4);
  return T;
}

/** density in the sections with energy ≥ 0.5 (of the analysis the chart was made from), × the difficulty's scaled
 *  nps; and the longest gap (beats) between things to hit (notes, beads) inside them, walls excluded */
function densityOf(chart, a, loadout) {
  const secs = (a.sections || []).filter((s) => s.energy >= 0.5);
  const lo = 2, hi = chart.duration - 0.5, bl = 60 / (a.bpm || 120);
  const walls = chart.walls.map((w) => [w.t - 0.65, w.t + w.dur + 0.65]);
  let len = 0, n = 0, gap = 0;
  const things = [...chart.notes.map((x) => x.t), ...chart.beads.map((x) => x.t)].sort((x, y) => x - y);
  for (const s of secs) {
    const t0 = Math.max(lo, s.t0), t1 = Math.min(hi, s.t1);
    if (t1 <= t0) continue;
    let l = t1 - t0;
    for (const [w0, w1] of walls) l -= Math.max(0, Math.min(t1, w1) - Math.max(t0, w0));
    len += Math.max(0, l);
    n += chart.notes.filter((x) => x.t >= t0 && x.t < t1).length;
    const pts = [t0, ...things.filter((t) => t >= t0 && t < t1), t1];
    for (let i = 1; i < pts.length; i++) {
      const g0 = pts[i - 1], g1 = pts[i];
      if (walls.some(([w0, w1]) => g0 < w1 && g1 > w0)) continue;
      gap = Math.max(gap, (g1 - g0) / bl);
    }
  }
  const full = scaledNps(difficultyById(chart.difficulty), loadout);
  return { ratio: len > 0 ? n / len / full : NaN, len, gap };
}

let fail = 0;
const files = existsSync(songDir) ? readdirSync(songDir).filter((x) => /^wf-.*\.ogg$/.test(x) && filter.test(x)).sort() : [];
const total = { n: 0, al: 0, off: {} };
const DSUM = { easy: [], normal: [], hard: [], expert: [] };
if (files.length && (!extra.length || filterArg)) {   // with --file only, the songs run only when a filter names them
  console.log(`chart alignment vs ground truth (±${TOL * 1000} ms; ${useTruth ? 'TRUTH analyses' : 'analyser output'}; loadouts blade+blade, hammer+shield summed)`);
  console.log('song       diff    notes   nps  ×tc |    al   det  fill f:on f:grd  src  beat | head al (n) | kick+snare cov | dens  gap | analysis');
  for (const f of files) {
    const truthFile = path.join(songDir, f.replace(/\.ogg$/, '.analysis.json'));
    if (!existsSync(truthFile)) continue;
    const truth = JSON.parse(readFileSync(truthFile, 'utf8'));
    const T = truthSets(truth);
    let a, ms = NaN;
    if (useTruth) a = truth;
    else ({ a, ms } = analysisOf(f, () => decodeAudio(path.join(songDir, f), cache)));
    const songOff = {};
    for (const d of DIFFS) {
      const agg = { n: 0, al: 0, src: 0, beat: 0, heads: 0, headsAl: 0, fill: 0, fillAl: 0, fillOn: 0, nTc: 0, cov: [], dens: [], gap: 0 };
      for (const lo of LOADOUTS) {
        const dbg = {};
        const ch = generateChart(a, { difficulty: d, loadout: lo, seed: 1, debug: dbg });
        const tc = generateChart(truth, { difficulty: d, loadout: lo, seed: 1 });
        const r = scoreChart(ch, truth, T, dbg.tiers);
        for (const k of ['n', 'al', 'src', 'beat', 'heads', 'headsAl', 'fill', 'fillAl', 'fillOn']) agg[k] += r[k];
        agg.nTc += tc.notes.length;
        const de = densityOf(ch, a, lo);
        agg.dens.push(de.ratio); agg.gap = Math.max(agg.gap, de.gap);
        for (const k in r.off) { (songOff[k] ||= []).push(...r.off[k]); (total.off[k] ||= []).push(...r.off[k]); }
        total.n += r.n; total.al += r.al;
        if (d === 'expert') {
          const nt = ch.notes.map((n) => n.t);
          const span = T.ks.filter((t) => t >= 2.05 && t <= truth.duration - 0.6);
          agg.cov.push(span.filter((t) => nearest(nt, t) !== null).length / Math.max(1, span.length));
        }
      }
      const al = agg.al / Math.max(1, agg.n), dur = Math.max(1, (truth.duration - 2.5)) * LOADOUTS.length;
      if (al < 0.97) fail++;
      const dens = agg.dens.reduce((x, y) => x + y, 0) / agg.dens.length;
      if (!(dens >= 0.85) || (DIFFS.indexOf(d) >= 2 && agg.gap > 2.55)) fail++;
      DSUM[d].push(dens);
      console.log(`${f.replace(/\.ogg$/, '').padEnd(10)} ${d.padEnd(6)} ${String(agg.n).padStart(6)} ${f2(agg.n / dur)} ${f2(agg.n / Math.max(1, agg.nTc), 4)} | ${f2(al, 5, 3)} ${f2((agg.al - agg.fillAl - agg.fillOn) / Math.max(1, agg.n - agg.fill), 5, 3)} ${f2(agg.fill / Math.max(1, agg.n), 4)} ${f2(agg.fillAl / Math.max(1, agg.fill), 4)} ${f2(agg.fillOn / Math.max(1, agg.fill), 4)} ${f2(agg.src / Math.max(1, agg.n), 4)} ${f2(agg.beat / Math.max(1, agg.n), 4)} | ${f2(agg.headsAl / Math.max(1, agg.heads), 4)} (${String(agg.heads).padStart(3)}) | ${agg.cov.length ? agg.cov.map((c) => c.toFixed(2)).join(' ') : '         '}      | ${f2(dens, 4)} ${f2(agg.gap, 4, 1)} | ${d === 'easy' && Number.isFinite(ms) ? (ms / 1000).toFixed(2) + ' s' : ''}`);
    }
    console.log(`  median offset ms: ${Object.entries(songOff).map(([k, v]) => `${k} ${(1000 * med(v)).toFixed(1)} (${v.length})`).join(' · ')}`);
  }
  const offs = Object.entries(total.off).map(([k, v]) => { const m = 1000 * med(v); if (v.length >= 10 && Math.abs(m) > 5) fail++; return `${k} ${m.toFixed(1)}`; });
  console.log(`density (sections with energy ≥ 0.5, × scaled nps): ${DIFFS.map((d) => `${d} ${(DSUM[d].reduce((x, y) => x + y, 0) / Math.max(1, DSUM[d].length)).toFixed(2)} (min ${Math.min(...DSUM[d]).toFixed(2)})`).join(' · ')}`);
  console.log(`ALL: aligned ${(total.al / Math.max(1, total.n)).toFixed(3)} of ${total.n} notes · median offset ms ${offs.join(' · ')}`);
}

// ---- files without truth: counts, density, spot check against the waveform -------------------------------------------
/** energy rise (dB) at t: the largest jump of 5 ms band energy within ±25 ms, against the 20 ms before it (any of 4 bands) */
function makeRise(input) {
  const sr = input.sampleRate, L = input.channels[0], R = input.channels[1] || L, n = L.length;
  const hop = Math.round(0.001 * sr), win = Math.round(0.005 * sr), nf = Math.floor(n / hop);
  // broadband, < 200 Hz (one-pole LP), > 2 kHz (one-pole HP), > 6 kHz (two one-pole HPs: hats)
  const NB = 4, E = Array.from({ length: NB }, () => new Float32Array(nf));
  let lp = 0, hpPrev = 0, hp = 0, h6p = 0, h6 = 0, h6bp = 0, h6b = 0;
  const aL = Math.exp(-2 * Math.PI * 200 / sr), aH = Math.exp(-2 * Math.PI * 2000 / sr), a6 = Math.exp(-2 * Math.PI * 6000 / sr);
  const x2 = Array.from({ length: NB }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    const x = 0.5 * (L[i] + R[i]);
    lp = (1 - aL) * x + aL * lp;
    hp = aH * (hp + x - hpPrev); hpPrev = x;
    h6 = a6 * (h6 + x - h6p); h6p = x; h6b = a6 * (h6b + h6 - h6bp); h6bp = h6;
    x2[0][i] = x * x; x2[1][i] = lp * lp; x2[2][i] = hp * hp; x2[3][i] = h6b * h6b;
  }
  for (let b = 0; b < NB; b++) {
    let acc = 0;
    const s = x2[b];
    for (let i = 0; i < n; i++) { acc += s[i]; if (i >= win) acc -= s[i - win]; if (i % hop === 0 && i / hop < nf) E[b][i / hop] = acc / win + 1e-12; }
  }
  return (t) => {
    const c = Math.round(t * 1000);
    let best = -99;
    for (let b = 0; b < NB; b++) {
      for (let k = c - 25; k <= c + 25; k++) {
        if (k - 25 < 0 || k + 5 >= nf) continue;
        let pre = 0;
        for (let q = k - 25; q < k - 5; q++) pre += E[b][q];
        pre /= 20;
        const post = Math.max(E[b][k + 2], E[b][k + 5]);
        best = Math.max(best, 10 * Math.log10(post / pre));
      }
    }
    return best;
  };
}
const RISE_DB = 6;   // built-in songs: 87–97 % of true kick / snare / lead onsets pass (hats 75–87 %), 14–19 % of instants ≥ 50 ms from any event
for (const file of extra) {
  if (!existsSync(file)) { console.log(`${file}: missing`); continue; }
  const input = decodeAudio(file, cache);
  const { a, ms } = analysisOf(file, () => input);
  console.log(`\n${path.basename(file)}: ${a.duration.toFixed(1)} s, ${a.bpm} BPM, ${a.onsets.length} onsets, ${a.melody.length} melody notes${Number.isFinite(ms) ? `, analysed in ${(ms / 1000).toFixed(2)} s` : ''}`);
  const rise = makeRise(input);
  // reference: how often a random instant "has an attack" by this test
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let rh = 0;
  for (let i = 0; i < 200; i++) if (rise(2 + rnd() * (a.duration - 3)) >= RISE_DB) rh++;
  for (const d of DIFFS) {
    const ch = generateChart(a, { difficulty: d, loadout: LOADOUTS[0], seed: 1 });
    const de = densityOf(ch, a, LOADOUTS[0]);
    const cnt = {};
    for (const n of ch.notes) cnt[n.src] = (cnt[n.src] || 0) + 1;
    const pick = [];
    const step = Math.max(1, ch.notes.length / spotN);
    for (let k = 0; k < spotN && Math.floor(k * step) < ch.notes.length; k++) pick.push(ch.notes[Math.floor(k * step)]);
    const rs = pick.map((n) => rise(n.t));
    const ok = rs.filter((v) => v >= RISE_DB).length, allOk = ch.notes.filter((n) => rise(n.t) >= RISE_DB).length;
    console.log(`  ${d.padEnd(6)} notes ${String(ch.notes.length).padStart(4)} (${Object.entries(cnt).map(([k, v]) => `${k} ${v}`).join(', ')}) · nps ${(ch.notes.length / Math.max(1, a.duration - 2.5)).toFixed(2)} · dens ${de.ratio.toFixed(2)} gap ${de.gap.toFixed(1)} · beads ${ch.beads.length} · spot ${ok}/${pick.length} with an attack ≥ ${RISE_DB} dB (all notes ${(100 * allOk / Math.max(1, ch.notes.length)).toFixed(0)} %, random instants ${(rh / 2).toFixed(0)} %)`);
    if (d === 'hard') console.log(`    rises dB: ${pick.map((n, i) => `${n.t.toFixed(2)}${n.src[0]}:${rs[i].toFixed(1)}`).join(' ')}`);
  }
}
if (!extra.length) console.log(fail ? `\n${fail} FAILED (target: aligned ≥ 0.97, |median offset| ≤ 5 ms)` : '\nalign ok');
process.exit(fail && !extra.length ? 1 : 0);
