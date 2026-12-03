// tools/stems/separate.mjs — feasibility study only (docs/STEMS.md); NOT part of the game.
// Separates one audio file into drums / bass / other / vocals with HT-Demucs v4 (ONNX export
// "htdemucs_embedded.onnx" from timcsy/demucs-web-onnx, MIT) using the demucs-web pre/post-processing,
// on onnxruntime-node (native CPU) or onnxruntime-web (the browser WASM build, run inside Node).
// Usage: WF_STEMS_LAB=<lab dir with node_modules + models/> node tools/stems/separate.mjs <audio> <outDir>
//          [--ort node|web] [--threads N]
// Writes <outDir>/<base>.<stem>.f32 (interleaved stereo float32, 44.1 kHz) and prints one JSON line with timings.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [inFile, outDir] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const LAB = process.env.WF_STEMS_LAB;
if (!LAB || !inFile || !outDir) { console.error('usage: WF_STEMS_LAB=dir node separate.mjs <audio> <outDir> [--ort node|web] [--threads N]'); process.exit(2); }
const backend = opt('--ort', 'node'), threads = Number(opt('--threads', 4));
const req = createRequire(path.join(LAB, 'package.json'));
const imp = (m) => import(req.resolve(m));

// decode at the model rate
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', inFile, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], { maxBuffer: 1 << 30 });
const all = new Float32Array(raw.buffer, raw.byteOffset, raw.length >> 2), n = all.length >> 1;
const L = new Float32Array(n), R = new Float32Array(n);
for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
// demucs apply_model normalisation (demucs-web omits it): (mix - mean(mono)) / std(mono), undone on the outputs
let m = 0; for (let i = 0; i < n; i++) m += (L[i] + R[i]) / 2; m /= n;
let v = 0; for (let i = 0; i < n; i++) { const d = (L[i] + R[i]) / 2 - m; v += d * d; }
const sd = Math.sqrt(v / n) || 1;
for (let i = 0; i < n; i++) { L[i] = (L[i] - m) / sd; R[i] = (R[i] - m) / sd; }

let ort;
const so = { graphOptimizationLevel: 'all' };
if (backend === 'web') {
  ort = await imp('onnxruntime-web');
  ort.env.wasm.numThreads = threads; ort.env.wasm.simd = true;
  so.executionProviders = ['wasm'];
} else {
  ort = await imp('onnxruntime-node');
  so.intraOpNumThreads = threads; so.executionProviders = ['cpu'];
}
const { DemucsProcessor, CONSTANTS } = await imp('demucs-web');
const t0 = performance.now();
const modelBuf = readFileSync(path.join(LAB, 'models', 'htdemucs_embedded.onnx'));
const proc = new DemucsProcessor({ ort, sessionOptions: so });
await proc.loadModel(modelBuf.buffer.slice(modelBuf.byteOffset, modelBuf.byteOffset + modelBuf.length));
const t1 = performance.now();
const res = await proc.separate(L, R);
const t2 = performance.now();
mkdirSync(outDir, { recursive: true });
const base = path.basename(inFile).replace(/\.[^.]+$/, '');
for (const stem of CONSTANTS.TRACKS) {
  const s = res[stem], out = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) { out[2 * i] = s.left[i] * sd + m; out[2 * i + 1] = s.right[i] * sd + m; }
  writeFileSync(path.join(outDir, `${base}.${stem}.f32`), Buffer.from(out.buffer));
}
console.log(JSON.stringify({ file: base, backend, threads, audioSec: +(n / 44100).toFixed(1), loadSec: +((t1 - t0) / 1000).toFixed(1),
  sepSec: +((t2 - t1) / 1000).toFixed(1), xRealtime: +((n / 44100) / ((t2 - t1) / 1000)).toFixed(2), maxRssMB: Math.round(process.resourceUsage().maxRSS / 1024) }));
