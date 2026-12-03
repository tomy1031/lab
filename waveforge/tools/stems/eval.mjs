// tools/stems/eval.mjs — feasibility study only (docs/STEMS.md); NOT part of the game.
// Feeds Demucs stems (from separate.mjs) to the unmodified analyser (js/analysis) and scores them with the
// bench's metrics (tests/analysis-metrics.mjs), side by side with the no-stems baseline.
//   onsets  : analyze(drums stem).onsets               (beats / sections stay from the mix)
//   melody  : analyze(vocals | other | vocals+other | mix−drums−bass).melody
// Usage: node tools/stems/eval.mjs <stemDir> [song-filter] [--cache dir]
//   With no truth file (real recordings: pass a path to an audio file as the filter) prints event counts only.
import { analyze } from '../../js/analysis/analyze.js';
import { scoreBeats, scoreDrums, scoreMelody, fmt } from '../../tests/analysis-metrics.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const stemDir = pos[0], filt = pos[1] || '.';
const cache = opt('--cache') || process.env.WF_BENCH_CACHE || null;

const deint = (buf, sr) => {
  const all = new Float32Array(buf.buffer, buf.byteOffset, buf.length >> 2), n = all.length >> 1;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
  return { sampleRate: sr, channels: [L, R] };
};
function decodeMix(file) {
  const cf = cache && path.join(cache, path.basename(file) + '.f32');
  let buf;
  if (cf && existsSync(cf)) buf = readFileSync(cf);
  else {
    buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], { maxBuffer: 1 << 30 });
    if (cf) { mkdirSync(cache, { recursive: true }); writeFileSync(cf, buf); }
  }
  return deint(buf, 48000);
}
const stem = (base, s) => deint(readFileSync(path.join(stemDir, `${base}.${s}.f32`)), 44100);
const sum = (a, b, sb = 1) => ({ sampleRate: a.sampleRate, channels: a.channels.map((c, k) => { const o = new Float32Array(c.length); const d = b.channels[k]; for (let i = 0; i < c.length; i++) o[i] = c[i] + sb * d[i]; return o; }) });

// vocals-stem notes first; mix notes fill the gaps where the vocals stem has no note (±0.15 s)
const vocFirst = (voc, mix) => [...voc, ...mix.filter((x) => !voc.some((v) => x.t + x.dur > v.t - 0.15 && x.t < v.t + v.dur + 0.15))].sort((a, b) => a.t - b.t);
// mix onsets plus the drums-stem onsets of a type the mix has none of within ±30 ms
const union = (mix, dr) => [...mix, ...dr.filter((o) => !mix.some((x) => x.type === o.type && Math.abs(x.t - o.t) < 0.03))].sort((a, b) => a.t - b.t);
const files =filt.includes('/') ? [filt] : readdirSync(path.join(ROOT, 'songs')).filter((x) => /^wf-.*\.ogg$/.test(x) && new RegExp(filt).test(x)).sort().map((x) => path.join(ROOT, 'songs', x));
const pr = (x) => `${fmt(x.p, 4)}/${fmt(x.r, 4).trim()}/${x.f.toFixed(2)}`;
console.log('song        variant        beat  anyP  anyR | kick P/R/F     | snare P/R/F    | hat P/R/F      | mel n/true  F50  pit');
const rows = [];
for (const f of files) {
  const base = path.basename(f).replace(/\.[^.]+$/, '');
  const tf = f.replace(/\.[^.]+$/, '.analysis.json');
  const truth = existsSync(tf) ? JSON.parse(readFileSync(tf, 'utf8')) : null;
  const mix = decodeMix(f);
  const st = Object.fromEntries(['drums', 'bass', 'other', 'vocals'].map((s) => [s, stem(base, s)]));
  const A = {
    mix: analyze(mix), drums: analyze(st.drums), vocals: analyze(st.vocals), other: analyze(st.other),
    'voc+oth': analyze(sum(st.vocals, st.other)),
  };
  const variants = [
    ['baseline', A.mix.onsets, A.mix.melody, A.mix],
    ['drums-stem', A.drums.onsets, A.mix.melody, A.mix],
    ['mel:vocals', A.mix.onsets, A.vocals.melody, A.mix],
    ['mel:other', A.mix.onsets, A.other.melody, A.mix],
    ['mel:voc+oth', A.mix.onsets, A['voc+oth'].melody, A.mix],
    ['mel:voc>mix', A.mix.onsets, vocFirst(A.vocals.melody, A.mix.melody), A.mix],
    ['drums-union', union(A.mix.onsets, A.drums.onsets), A.mix.melody, A.mix],
    ['best-combo', union(A.mix.onsets, A.drums.onsets), vocFirst(A.vocals.melody, A.mix.melody), A.mix],
  ];
  for (const [name, on, mel, bt] of variants) {
    const cnt = (ty) => on.filter((o) => o.type === ty).length;
    if (!truth) {
      console.log(`${base.slice(0, 11).padEnd(11)} ${name.padEnd(13)} onsets ${on.length} (kick ${cnt('kick')} snare ${cnt('snare')} hat ${cnt('hat')} perc ${cnt('perc')}) mel ${mel.length} vocal-flag ${mel.filter((x) => x.vocal > 0.5).length} bpm ${bt.bpm}`);
      rows.push({ song: base, variant: name, onsets: on.length, kick: cnt('kick'), snare: cnt('snare'), hat: cnt('hat'), mel: mel.length });
      continue;
    }
    const b = scoreBeats(truth, bt), d = scoreDrums(truth.onsets, on, 0.02), m = scoreMelody(truth.melody, mel, 0.05), T = d.types;
    console.log(`${base.padEnd(11)} ${name.padEnd(13)} ${fmt(b.f20, 4)} ${fmt(d.all.p, 5)} ${fmt(d.all.r, 5)} | ${pr(T.kick)} | ${pr(T.snare)} | ${pr(T.hat)} | ${fmt(m.nEst, 4, 0)}/${fmt(m.nRef, 4, 0)} ${fmt(m.f, 5)} ${fmt(m.pitchAcc, 4)}`);
    rows.push({ song: base, variant: name, anyP: d.all.p, anyR: d.all.r, kickF: T.kick.f, snareF: T.snare.f, snareR: T.snare.r, hatF: T.hat.f, hatR: T.hat.r, hatP: T.hat.p, melF: m.f, pit: m.pitchAcc, nEst: m.nEst, nRef: m.nRef });
  }
}
if (rows.length && rows[0].melF !== undefined) {
  console.log('\nmean over songs:');
  for (const v of [...new Set(rows.map((r) => r.variant))]) {
    const rs = rows.filter((r) => r.variant === v), av = (k) => (rs.reduce((s, r) => s + (r[k] || 0), 0) / rs.length).toFixed(3);
    console.log(`  ${v.padEnd(13)} anyP ${av('anyP')} anyR ${av('anyR')} kickF ${av('kickF')} snareF ${av('snareF')} (R ${av('snareR')}) hatF ${av('hatF')} (P ${av('hatP')} R ${av('hatR')}) melF50 ${av('melF')} pitch ${av('pit')}`);
  }
}
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(rows, null, 1));
