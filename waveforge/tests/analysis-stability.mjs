// tests/analysis-stability.mjs — the same song must give the same analysis and (nearly) the same chart.
//  1. determinism: analyze() on A, B (longer), A cut, B cut, A again in ONE process, and through ONE reused instance
//     of js/analysis/worker.js (a Node worker thread with a `self` shim): the results for A must be byte-identical.
//  2. sensitivity: each built-in song decoded at 48 kHz (reference) and at 44.1 kHz (what decodeAudioData gives on a
//     44.1 kHz device), 6 dB quieter, with 20 ms of leading silence and as an mp3 round trip. Per variant: share of
//     beats / onsets that agree with the reference (±10 ms, after the known shift), onset counts per type and chart
//     notes per difficulty (blade+blade) relative to the reference.
// Exits non-zero when a determinism check fails, or a variant agrees on < 90 % of the beats or changes a difficulty's
// note count by more than 10 %.
// Usage: node tests/analysis-stability.mjs [song-filter] [--cache dir] [--quick]   (--quick: determinism only)
import { analyze } from '../js/analysis/analyze.js';
import { generateChart } from '../js/chart/generate.js';
import { decodeAudio, matchTimes } from './analysis-metrics.mjs';
import { Worker } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const cache = opt('--cache') || process.env.WF_BENCH_CACHE || null;
const filter = new RegExp(args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) || '.');
const songDir = path.join(ROOT, 'songs');
const files = readdirSync(songDir).filter((x) => /^wf-.*\.ogg$/.test(x) && filter.test(x)).sort();
const hash = (a) => createHash('sha1').update(JSON.stringify(a)).digest('hex').slice(0, 12);
const cut = (x, s) => ({ sampleRate: x.sampleRate, channels: x.channels.map((c) => c.slice(0, Math.round(s * x.sampleRate))) });
let fail = 0;

// ---- 1. determinism ------------------------------------------------------------------------------------------------
{
  const A = decodeAudio(path.join(songDir, files[0]), cache), B = decodeAudio(path.join(songDir, files[files.length - 1]), cache);
  const seq = [cut(A, 45), B, cut(A, 45), cut(B, 20), cut(A, 45)];
  const inProc = seq.map((x) => hash(analyze(x)));
  const okP = inProc[0] === inProc[2] && inProc[0] === inProc[4];
  // one worker instance, reused
  const src = `const { parentPort } = require('node:worker_threads');
globalThis.self = { postMessage: (m) => parentPort.postMessage(m) };
parentPort.on('message', (m) => self.onmessage({ data: m }));
import(${JSON.stringify(pathToFileURL(path.join(ROOT, 'js/analysis/worker.js')).href)}).then(() => parentPort.postMessage({ type: 'ready' }));`;
  const w = new Worker(src, { eval: true });
  await new Promise((res) => w.on('message', (m) => { if (m.type === 'ready') res(); }));
  const viaWorker = [];
  for (let k = 0; k < seq.length; k++) {
    const x = seq[k], channels = x.channels.map((c) => c.slice());
    viaWorker.push(await new Promise((res) => {
      const on = (m) => { if (m.id === k && m.type === 'done') { w.off('message', on); res(hash(m.analysis)); } if (m.id === k && m.type === 'error') { w.off('message', on); res('error'); } };
      w.on('message', on);
      w.postMessage({ type: 'analyze', id: k, sampleRate: x.sampleRate, channels }, channels.map((c) => c.buffer));
    }));
  }
  await w.terminate();
  const okW = viaWorker[0] === viaWorker[2] && viaWorker[0] === viaWorker[4] && viaWorker.every((h, k) => h === inProc[k]);
  console.log(`determinism  in-process A,B,A,b,A: ${inProc.join(' ')} → ${okP ? 'identical' : 'DIFFERENT'}`);
  console.log(`             one reused worker:     ${viaWorker.join(' ')} → ${okW ? 'identical (and = in-process)' : 'DIFFERENT'}`);
  if (!okP || !okW) fail++;
}

// ---- 2. sample rate / perturbations ----------------------------------------------------------------------------------
if (!args.includes('--quick')) {
  const DIFFS = ['easy', 'normal', 'hard', 'expert'];
  const work = cache || mkdtempSync(path.join(tmpdir(), 'wf-stab-'));
  mkdirSync(work, { recursive: true });
  const variants = [
    { id: '44.1k', shift: 0, get: (f) => decodeAudio(f, cache, 44100) },
    { id: '-6dB', shift: 0, get: (f) => decodeAudio(f, cache, 48000, 'volume=-6dB') },
    { id: '+20ms', shift: 0.02, get: (f) => decodeAudio(f, cache, 48000, 'adelay=20|20') },
    { id: 'mp3', shift: null, get: (f) => {
      const mp3 = path.join(work, path.basename(f) + '.192k.mp3');
      if (!existsSync(mp3)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-b:a', '192k', mp3]);
      return decodeAudio(mp3, cache);
    } },
  ];
  const notes = (a) => DIFFS.map((d) => generateChart(a, { difficulty: d, loadout: { left: 'blade', right: 'blade' }, seed: 1 }).notes.length);
  console.log('\nsong        variant  beats≈  onsets≈ | Δ count kick/snare/hat | notes easy/normal/hard/expert (Δ % vs 48 kHz)');
  for (const f of files) {
    const file = path.join(songDir, f);
    const ref = analyze(decodeAudio(file, cache));
    const refN = notes(ref);
    const cnt = (a) => ['kick', 'snare', 'hat'].map((ty) => a.onsets.filter((o) => o.type === ty).length);
    const rc = cnt(ref);
    console.log(`${f.replace(/\.ogg$/, '').padEnd(11)} 48k        -        - | ${rc.join('/')} | ${refN.join('/')}`);
    for (const v of variants) {
      const a = analyze(v.get(file));
      let shift = v.shift;
      if (shift === null) {   // the codec's delay: the median offset of matching onsets
        const d = [];
        for (const o of a.onsets) { let best = 1; for (const r of ref.onsets) if (Math.abs(o.t - r.t) < Math.abs(best)) best = o.t - r.t; if (Math.abs(best) < 0.06) d.push(best); }
        d.sort((x, y) => x - y);
        shift = d.length ? d[d.length >> 1] : 0;
      }
      const sh = (ts) => ts.map((t) => t - shift);
      const span = (ts) => ts.filter((t) => t > 1 && t < ref.duration - 1);
      const bm = matchTimes(span(ref.beats), span(sh(a.beats)), 0.01), om = matchTimes(ref.onsets.map((o) => o.t), sh(a.onsets.map((o) => o.t)), 0.01);
      const c = cnt(a), n = notes(a);
      const dn = n.map((x, i) => (100 * (x - refN[i]) / Math.max(1, refN[i])));
      if (bm.f < 0.9 || dn.some((x) => Math.abs(x) > 10)) fail++;
      console.log(`${''.padEnd(11)} ${v.id.padEnd(6)} ${bm.f.toFixed(3).padStart(6)} ${om.f.toFixed(3).padStart(7)} | ${c.map((x, i) => `${x - rc[i] >= 0 ? '+' : ''}${x - rc[i]}`).join('/')} | ${n.join('/')} (${dn.map((x) => `${x >= 0 ? '+' : ''}${x.toFixed(1)}`).join('/')})${Math.abs(shift) > 1e-4 ? `  shift ${(shift * 1000).toFixed(1)} ms` : ''}`);
    }
  }
}
console.log(fail ? `\n${fail} FAILED` : '\nstability ok');
process.exit(fail ? 1 : 0);
