// tests/analysis-bench.mjs — benchmark of the song analyser on the built-in songs (songs/wf-*.ogg vs their exact
// ground truth). One compact table per run; exits non-zero only on a regression of the hard requirements
// (beats F20 ≥ 0.95 with the right tempo, any-onset precision ≥ 0.9, no throw).
// Usage: node tests/analysis-bench.mjs [song-filter] [--cache dir] [--diag kick|snare|hat|perc|melody]
import { analyze } from '../js/analysis/analyze.js';
import { scoreBeats, scoreDrums, scoreMelody, scoreSections, matchTimes, fmt } from './analysis-metrics.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const cache = opt('--cache') || process.env.WF_BENCH_CACHE || null;
const diag = opt('--diag');
const filter = new RegExp(args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) || '.');
const songDir = path.join(ROOT, 'songs');

function decode(file) {
  let buf;
  const cf = cache && path.join(cache, path.basename(file) + '.f32');
  if (cf && existsSync(cf)) buf = readFileSync(cf);
  else {
    buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], { maxBuffer: 1 << 30 });
    if (cf) { mkdirSync(cache, { recursive: true }); writeFileSync(cf, buf); }
  }
  const all = new Float32Array(buf.buffer, buf.byteOffset, buf.length >> 2);
  const n = all.length >> 1, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
  return { sampleRate: 48000, channels: [L, R] };
}

const sel = (os, ty) => os.filter((o) => o.type === ty).map((o) => o.t);
const files = existsSync(songDir) ? readdirSync(songDir).filter((x) => /^wf-.*\.ogg$/.test(x) && filter.test(x)).sort() : [];
let fail = 0;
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
console.log(fail ? `\n${fail} FAILED` : '\nbench ok');
process.exit(fail ? 1 : 0);
