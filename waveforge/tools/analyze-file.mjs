// tools/analyze-file.mjs — decode any audio file with ffmpeg, run the song analyser, write the JSON, print a summary.
// Usage: node tools/analyze-file.mjs <audio> [out.json]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { analyze } from '../js/analysis/analyze.js';

const [file, out] = process.argv.slice(2);
if (!file) { console.error('usage: node tools/analyze-file.mjs <audio> [out.json]'); process.exit(2); }
const SR = 48000;
const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 2 ** 31 });
const all = new Float32Array(buf.buffer, buf.byteOffset, buf.length >> 2);
const n = all.length >> 1, L = new Float32Array(n), R = new Float32Array(n);
for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
const t0 = performance.now();
let lastStage = '';
const a = analyze({ sampleRate: SR, channels: [L, R] }, (p, stage) => {
  if (stage !== lastStage) { lastStage = stage; process.stderr.write(`\r${(p * 100).toFixed(0).padStart(3)}% ${stage.padEnd(10)}`); }
});
const ms = performance.now() - t0;
process.stderr.write('\r' + ' '.repeat(20) + '\r');
if (out) writeFileSync(out, JSON.stringify(a));
const counts = { kick: 0, snare: 0, hat: 0, perc: 0 };
for (const o of a.onsets) counts[o.type]++;
const vd = a.melody.reduce((s, m) => s + m.vocal * m.dur, 0), md = a.melody.reduce((s, m) => s + m.dur, 0);
const fmtT = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
console.log(`file      ${file}`);
console.log(`duration  ${fmtT(a.duration)} (${a.duration.toFixed(2)} s)`);
console.log(`tempo     ${a.bpm} BPM, confidence ${a.bpmConfidence}, meter ${a.meter}, ${a.beats.length} beats, ${a.downbeats.length} bars, first beat ${a.beats[0].toFixed(3)} s`);
console.log(`onsets    ${a.onsets.length}: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`melody    ${a.melody.length} notes, ${md.toFixed(1)} s voiced, vocal share ${(md ? vd / md : 0).toFixed(2)}, pitch ${a.melody.length ? Math.min(...a.melody.map((m) => m.pitch)).toFixed(0) + '–' + Math.max(...a.melody.map((m) => m.pitch)).toFixed(0) : '-'}`);
const confident = (list) => list.filter((e) => (e.confidence ?? 1) >= 0.8).length;
console.log(`confident ${confident(a.onsets)} of ${a.onsets.length} onsets, ${confident(a.melody)} of ${a.melody.length} lead notes (confidence ≥ 0.8: may carry chart notes)`);
console.log(`sections  ${a.sections.map((s) => `${fmtT(s.t0)} ${s.label} (${s.energy.toFixed(2)})`).join(' | ')}`);
console.log(`time      ${(ms / 1000).toFixed(2)} s analysis${out ? `, written ${out}` : ''}`);
