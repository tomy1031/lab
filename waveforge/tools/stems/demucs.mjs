// tools/stems/demucs.mjs — feasibility study only (docs/STEMS.md); NOT part of the game.
// HT-Demucs v4 4-stem separation (ONNX export htdemucs_embedded.onnx, MIT) with the demucs-web pre/post-processing
// (STFT / iSTFT / overlap-add in JS) on onnxruntime-node (native CPU) or onnxruntime-web (browser WASM build).
// The runtime packages and the model live in a "lab" directory outside the repository (see README.md).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

export const MODEL_URL = 'https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx';
export const MODEL_FILE = 'htdemucs_embedded.onnx';
export const STEMS = ['drums', 'bass', 'other', 'vocals'];
export const defaultLab = () => process.env.WF_STEMS_LAB || path.join(os.homedir(), '.waveforge-stems');

/** ffmpeg decode → { sampleRate: 44100, channels: [L, R] } (ffmpeg's default decoder: the project's time reference) */
export function decode44k(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], { maxBuffer: 2 ** 31 - 1 });
  const all = new Float32Array(raw.buffer, raw.byteOffset, raw.length >> 2), n = all.length >> 1;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
  return { sampleRate: 44100, channels: [L, R] };
}

async function ensureModel(lab, log) {
  const f = path.join(lab, 'models', MODEL_FILE);
  if (existsSync(f)) return f;
  mkdirSync(path.dirname(f), { recursive: true });
  log(`downloading the model (≈180 MB, once) from ${MODEL_URL}`);
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`model download failed: HTTP ${res.status}`);
  writeFileSync(f, Buffer.from(await res.arrayBuffer()));
  return f;
}

/**
 * Separate a 44.1 kHz stereo signal. Returns { stems: {drums,bass,other,vocals: {sampleRate, channels:[L,R]}}, loadSec, sepSec }.
 * @param {{sampleRate:number, channels:Float32Array[]}} input  must be 44.1 kHz
 */
export async function separate(input, { lab = defaultLab(), backend = 'node', threads = Math.min(4, os.cpus().length), lowMem = false, log = () => {}, onProgress = () => {} } = {}) {
  if (input.sampleRate !== 44100) throw new Error('separate() needs 44.1 kHz input');
  const req = createRequire(path.join(lab, 'package.json'));
  const imp = async (m) => {
    try { return await import(pathToFileURL(req.resolve(m)).href); }
    catch { throw new Error(`module "${m}" not found in ${lab} — run: cd "${lab}" && npm install onnxruntime-node@1.31.1 onnxruntime-web@1.31.1 demucs-web@1.0.2`); }
  };
  const [L0, R0] = input.channels, n = L0.length, R1 = R0 || L0;
  // demucs apply_model normalisation (demucs-web omits it): (mix − mean(mono)) / std(mono), undone on the outputs
  let m = 0; for (let i = 0; i < n; i++) m += (L0[i] + R1[i]) / 2; m /= n || 1;
  let v = 0; for (let i = 0; i < n; i++) { const d = (L0[i] + R1[i]) / 2 - m; v += d * d; }
  const sd = Math.sqrt(v / (n || 1)) || 1;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = (L0[i] - m) / sd; R[i] = (R1[i] - m) / sd; }
  let ort;
  const so = { graphOptimizationLevel: 'all' };
  if (lowMem) { so.enableCpuMemArena = false; so.enableMemPattern = false; }
  if (backend === 'web') {
    ort = await imp('onnxruntime-web');
    ort.env.wasm.numThreads = threads; ort.env.wasm.simd = true;
    so.executionProviders = ['wasm'];
  } else {
    ort = await imp('onnxruntime-node');
    so.intraOpNumThreads = threads; so.executionProviders = ['cpu'];
  }
  const { DemucsProcessor } = await imp('demucs-web');
  const modelFile = await ensureModel(lab, log);
  const t0 = performance.now();
  const buf = readFileSync(modelFile);
  const proc = new DemucsProcessor({ ort, sessionOptions: so, onProgress: (p) => onProgress(p.progress) });
  await proc.loadModel(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  const t1 = performance.now();
  const res = await proc.separate(L, R);
  const t2 = performance.now();
  const stems = {};
  for (const s of STEMS) {
    const a = res[s].left, b = res[s].right;
    for (let i = 0; i < n; i++) { a[i] = a[i] * sd + m; b[i] = b[i] * sd + m; }
    stems[s] = { sampleRate: 44100, channels: [a, b] };
  }
  if (proc.session && proc.session.release) await proc.session.release();
  return { stems, loadSec: (t1 - t0) / 1000, sepSec: (t2 - t1) / 1000 };
}
