// tools/stems/make-wfa.mjs — PC-side "high-accuracy analysis": audio → HT-Demucs stems → the game's own analyser
// (js/analysis, unmodified) on the mix and on the stems → a waveforge-analysis file (.wfa.json) that the game imports
// together with the audio. Not part of the game; see tools/stems/README.md and docs/STEMS.md.
//   beats / tempo / downbeats / sections / energy : analyser on the mix (stems did not help these)
//   onsets : mix onsets + drums-stem onsets the mix missed (same type, > 30 ms away)   [--onsets mix|union|drums]
//   melody : vocals-stem notes; mix notes fill the gaps where the vocals stem is silent [--melody mix|vocfirst|vocals]
// Decoder: ffmpeg (default decoder, resampled to 44.1 kHz by ffmpeg) — the project's time reference.
// Usage: node tools/stems/make-wfa.mjs <audio> [out.wfa.json] [--title T] [--artist A] [--threads N] [--lowmem] [--lab dir]
import { analyze, ANALYSIS_VERSION } from '../../js/analysis/analyze.js';
import { statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { decode44k, separate, defaultLab } from './demucs.mjs';

const args = process.argv.slice(2);
const VAL = /^--(title|artist|threads|lab|onsets|melody)$/;
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && VAL.test(args[i - 1])));
const inFile = pos[0];
if (!inFile) { console.error('usage: node tools/stems/make-wfa.mjs <audio> [out.wfa.json] [--title T] [--artist A] [--threads N] [--lowmem] [--lab dir]'); process.exit(2); }
const outFile = pos[1] || inFile.replace(/\.[^.\\/]+$/, '') + '.wfa.json';
const onsetMode = opt('--onsets', 'union'), melodyMode = opt('--melody', 'vocfirst');
const log = (s) => process.stderr.write(s + '\n');
const r4 = (v) => Math.round(v * 1e4) / 1e4;

const t0 = performance.now();
log(`decoding ${inFile} (ffmpeg)`);
const mix = decode44k(inFile), duration = mix.channels[0].length / 44100;
log(`analysing the mix (${duration.toFixed(1)} s)`);
const A = analyze(mix);
let last = -1;
const { stems, sepSec } = await separate(mix, {
  lab: opt('--lab', defaultLab()), threads: Number(opt('--threads', 4)), lowMem: args.includes('--lowmem'), log,
  onProgress: (p) => { const k = Math.floor(p * 10); if (k !== last) { last = k; log(`separating… ${Math.round(p * 100)}%`); } },
});
log('analysing the stems');
const D = analyze(stems.drums), V = analyze(stems.vocals);
const union = (a, b) => [...a, ...b.filter((o) => !a.some((x) => x.type === o.type && Math.abs(x.t - o.t) < 0.03))].sort((x, y) => x.t - y.t);
const vocFirst = (voc, m) => [...voc, ...m.filter((x) => !voc.some((v) => x.t + x.dur > v.t - 0.15 && x.t < v.t + v.dur + 0.15))].sort((x, y) => x.t - y.t);
const onsets = onsetMode === 'mix' ? A.onsets : onsetMode === 'drums' ? D.onsets : union(A.onsets, D.onsets);
const melody = melodyMode === 'mix' ? A.melody : melodyMode === 'vocals' ? V.melody : vocFirst(V.melody, A.melody);
const analysis = {
  version: ANALYSIS_VERSION, duration: A.duration, bpm: A.bpm, bpmConfidence: A.bpmConfidence, beats: A.beats,
  downbeats: A.downbeats, meter: A.meter, sections: A.sections, energy: A.energy,   // only the js/core/types.js keys
  onsets: onsets.map((o) => ({ t: r4(o.t), type: o.type, strength: o.strength, pan: o.pan, ...(o.confidence != null ? { confidence: o.confidence } : {}) })),
  melody: melody.map((n) => ({ t: r4(n.t), dur: n.dur, pitch: n.pitch, strength: n.strength, vocal: n.vocal, ...(n.confidence != null ? { confidence: n.confidence } : {}) })),
};
const wfa = {
  format: 'waveforge-analysis', formatVersion: 1,
  ...(opt('--title') ? { title: String(opt('--title')).slice(0, 200) } : {}),
  ...(opt('--artist') ? { artist: String(opt('--artist')).slice(0, 200) } : {}),
  audio: { fileName: path.basename(inFile), bytes: statSync(inFile).size, duration: r4(duration) },
  analyzer: {
    name: 'waveforge-stems-htdemucs', version: '1', createdAt: new Date().toISOString(),
    notes: `HT-Demucs v4 (MIT, Meta AI) stems + WaveForge analyser v${ANALYSIS_VERSION}; onsets=${onsetMode}, melody=${melodyMode}; decoder ffmpeg 44.1 kHz`,
  },
  analysis,
};
const json = JSON.stringify(wfa);
if (json.length > 5e6) throw new Error('analysis file over 5 MB');
writeFileSync(outFile, json);
log(`wrote ${outFile} (${(json.length / 1024).toFixed(0)} KB): ${analysis.onsets.length} onsets, ${analysis.melody.length} melody notes, ${analysis.bpm} BPM; separation ${sepSec.toFixed(0)} s, total ${((performance.now() - t0) / 1000).toFixed(0)} s`);
