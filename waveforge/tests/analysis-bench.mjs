// tests/analysis-bench.mjs — benchmark of the song analyser on the built-in songs (songs/wf-*.ogg vs their exact
// ground truth). One compact table per run; exits non-zero only on a regression of the hard requirements
// (beats F20 ≥ 0.95 with the right tempo, any-onset precision ≥ 0.9, no throw). The last lines show the calibration of
// `confidence`: the share of onsets / lead notes with confidence ≥ c within ±25 ms of a true drum or lead-note onset.
// Usage: node tests/analysis-bench.mjs [song-filter] [--cache dir] [--diag kick|snare|hat|perc|melody]
import { analyze } from '../js/analysis/analyze.js';
import { scoreBeats, scoreDrums, scoreMelody, scoreSections, matchTimes, fmt, decodeAudio } from './analysis-metrics.mjs';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const cache = opt('--cache') || process.env.WF_BENCH_CACHE || null;
const diag = opt('--diag');
const filter = new RegExp(args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) || '.');
const songDir = path.join(ROOT, 'songs');

const decode = (file) => decodeAudio(file, cache);

const sel = (os, ty) => os.filter((o) => o.type === ty).map((o) => o.t);
const files = existsSync(songDir) ? readdirSync(songDir).filter((x) => /^wf-.*\.ogg$/.test(x) && filter.test(x)).sort() : [];
let fail = 0;
// calibration of `confidence`: share of the events with confidence ≥ c within ±25 ms of a true drum / lead-note onset
const CAL = [0.3, 0.5, 0.7, 0.8, 0.9];
const calib = { onset: CAL.map(() => [0, 0]), melody: CAL.map(() => [0, 0]) };
const nearAny = (list, t, tol) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m] < t) lo = m + 1; else hi = m; } return (lo < list.length && list[lo] - t <= tol) || (lo > 0 && t - list[lo - 1] <= tol); };
const H = 'song       beat  tmp  anyP  anyR | kick P/R/F      | snare P/R/F     | hat P/R   | perc P/R  | k>s s>k | mel n/true  F50  pit | secP secR | time';
console.log(H);
for (const f of files) {
  const truthFile = path.join(songDir, f.replace(/\.ogg$/, '.analysis.json'));
  if (!existsSync(truthFile)) continue;
  const truth = JSON.parse(readFileSync(truthFile, 'utf8'));
  const input = decode(path.join(songDir, f));
  const t0 = performance.now();
  let a;
  try { a = analyze(input); } catch (e) { console.log(`${f}: THROWS ${e}`); fail++; continue; }
  const ms = performance.now() - t0;
  const b = scoreBeats(truth, a), d = scoreDrums(truth.onsets, a.onsets, 0.02);
  // the analysed span: the truth only covers what the song plays, compare everywhere
  const lead = truth.melody;
  const m = scoreMelody(lead, a.melody, 0.05), sc = scoreSections(truth.sections, a.sections, 60 / truth.bpm * (truth.meter || 4));
  const T = d.types, c = d.confusion;
  const pr = (x) => `${fmt(x.p, 4)}/${fmt(x.r, 4).trim()}`;
  console.log(`${f.replace(/\.ogg$/, '').padEnd(10)} ${fmt(b.f20, 4)} ${b.tempo.padStart(4)} ${fmt(d.all.p, 5)} ${fmt(d.all.r, 5)} | ${pr(T.kick)}/${T.kick.f.toFixed(2)} | ${pr(T.snare)}/${T.snare.f.toFixed(2)} | ${pr(T.hat)} | ${pr(T.perc)} | ${fmt(c.kick.snare, 3, 0)} ${fmt(c.snare.kick, 3, 0)} | ${fmt(m.nEst, 4, 0)}/${fmt(m.nRef, 4, 0)} ${fmt(m.f, 5)} ${fmt(m.pitchAcc, 4)} | ${fmt(sc.p, 4)} ${fmt(sc.r, 4)} | ${(ms / 1000).toFixed(2)}s`);
  {
    const all = [...truth.onsets.map((o) => o.t), ...truth.melody.map((n) => n.t)].sort((x, y) => x - y);
    for (const [k, list] of [['onset', a.onsets], ['melody', a.melody]]) {
      for (const e of list) {
        const c = e.confidence ?? 1, hit = nearAny(all, e.t, 0.025);
        CAL.forEach((th, i) => { if (c >= th) { calib[k][i][0]++; if (hit) calib[k][i][1]++; } });
      }
    }
  }
  if (!(b.f20 >= 0.95 && b.tempo === 'ok')) { console.log(`  FAIL beats ${f}`); fail++; }
  if (!(d.all.p >= 0.9)) { console.log(`  FAIL any-onset precision ${f}`); fail++; }
  if (diag && f.includes(opt('--song') || '')) {
    const conf = Object.entries(c).map(([r, row]) => `${r}:${Object.entries(row).filter(([, v]) => v).map(([k, v]) => `${k}${v}`).join(',')}`).join('  ');
    console.log('  confusion ' + conf);
    if (diag === 'melody') {
      const mm = matchTimes(lead.map((n) => n.t), a.melody.map((n) => n.t), 0.05);
      const hitE = new Set(mm.pairs.map((p) => p[1])), hitR = new Set(mm.pairs.map((p) => p[0]));
      console.log('  missed lead: ' + lead.filter((_, i) => !hitR.has(i)).slice(0, 15).map((n) => `${n.t.toFixed(2)}:${n.pitch}/${n.dur.toFixed(2)}`).join(' '));
      console.log('  spurious: ' + a.melody.filter((_, j) => !hitE.has(j)).slice(0, 15).map((n) => `${n.t.toFixed(2)}:${n.pitch.toFixed(1)}/${n.dur.toFixed(2)}`).join(' '));
    } else {
      const ref = truth.onsets.filter((o) => o.type === diag), est = a.onsets.filter((o) => o.type === diag);
      const mm = matchTimes(ref.map((o) => o.t), est.map((o) => o.t), 0.02);
      const hitE = new Set(mm.pairs.map((p) => p[1])), hitR = new Set(mm.pairs.map((p) => p[0]));
      const near = (t) => truth.onsets.filter((o) => Math.abs(o.t - t) < 0.03).map((o) => `${o.type}${((o.t - t) * 1000).toFixed(0)}`).join('+') || '-';
      const nearE = (t) => a.onsets.filter((o) => Math.abs(o.t - t) < 0.03).map((o) => `${o.type}${((o.t - t) * 1000).toFixed(0)}`).join('+') || '-';
      console.log('  missed: ' + ref.filter((_, i) => !hitR.has(i)).slice(0, 14).map((o) => `${o.t.toFixed(2)}[est ${nearE(o.t)}]`).join(' '));
      console.log('  false: ' + est.filter((_, j) => !hitE.has(j)).slice(0, 14).map((o) => `${o.t.toFixed(2)}[true ${near(o.t)}]`).join(' '));
    }
  }
}
for (const k of ['onset', 'melody']) console.log(`confidence ${k.padEnd(6)} ` + CAL.map((th, i) => `≥${th}: P ${(calib[k][i][1] / Math.max(1, calib[k][i][0])).toFixed(3)} n ${calib[k][i][0]}`).join(' · '));
console.log(fail ? `\n${fail} FAILED` : '\nbench ok');
process.exit(fail ? 1 : 0);
