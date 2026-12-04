// tools/make-analysis-file.mjs — make an analysis file (.wfa.json) for an audio file on a PC: decode with ffmpeg, run
// the song analyser (js/analysis/analyze.js), write the file in the format of js/store/analysis-file.js.
// In the game: 曲を追加 → ②「音源＋解析ファイルを追加」, choose the audio file and this file together.
// PC-side tools with their own (slower, more accurate) pipelines follow this template: same format, own analyzer name.
// Usage: node tools/make-analysis-file.mjs <audio> [out.wfa.json]     (default: next to the audio, <name>.wfa.json)
import { execFileSync } from 'node:child_process';
import { statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { analyze, ANALYSIS_VERSION } from '../js/analysis/analyze.js';
import { buildAnalysisFile, validateAnalysisFile, ANALYSIS_FILE_SUFFIX } from '../js/store/analysis-file.js';

const [file, outArg] = process.argv.slice(2);
if (!file) { console.error('usage: node tools/make-analysis-file.mjs <audio> [out.wfa.json]'); process.exit(2); }
const SR = 48000;
let pcm;
try {
  pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 2 ** 31 });
} catch (e) {
  console.error(`could not decode ${file} with ffmpeg: ${e.message.split('\n')[0]}`);
  process.exit(1);
}
const all = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length >> 2);
const n = all.length >> 1, L = new Float32Array(n), R = new Float32Array(n);
for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
const duration = n / SR;
if (!(duration > 0)) { console.error(`${file}: no audio`); process.exit(1); }

const t0 = performance.now();
const analysis = analyze({ sampleRate: SR, channels: [L, R] });
const ms = performance.now() - t0;

const base = path.basename(file);
const title = base.replace(/\.[^.]{1,6}$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim() || 'song';
const out = outArg || path.join(path.dirname(file), base.replace(/\.[^.]{1,6}$/, '') + ANALYSIS_FILE_SUFFIX);
const doc = buildAnalysisFile({
  analysis, title,
  audio: { fileName: base, bytes: statSync(file).size, duration: Math.round(duration * 1e6) / 1e6 },
  analyzer: { name: 'waveforge-dsp', version: String(ANALYSIS_VERSION), createdAt: new Date().toISOString(), notes: 'tools/make-analysis-file.mjs' },
});
const check = validateAnalysisFile(doc);
if (!check.ok) { console.error('the analysis did not pass the file check: ' + check.problems.join(' / ')); process.exit(1); }
const json = JSON.stringify(doc);
writeFileSync(out, json);
const kinds = { kick: 0, snare: 0 };
for (const o of analysis.onsets) if (o.type in kinds) kinds[o.type]++;
const fmtT = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
console.log(`${base}: ${fmtT(duration)}, ${analysis.bpm} BPM, ${analysis.beats.length} beats, ${analysis.onsets.length} onsets (kick ${kinds.kick}, snare ${kinds.snare}), ${analysis.melody.length} lead notes, ${analysis.sections.length} sections`);
console.log(`wrote ${out} (${(json.length / 1024).toFixed(0)} KB, analysis ${(ms / 1000).toFixed(1)} s)`);
