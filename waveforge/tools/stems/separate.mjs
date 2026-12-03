// tools/stems/separate.mjs — feasibility study only (docs/STEMS.md); NOT part of the game.
// Separates one audio file with HT-Demucs (demucs.mjs) and writes <outDir>/<base>.<stem>.f32
// (interleaved stereo float32, 44.1 kHz) for eval.mjs; prints one JSON line with timings and peak RSS.
// Usage: node tools/stems/separate.mjs <audio> <outDir> [--ort node|web] [--threads N] [--lowmem] [--lab dir]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { decode44k, separate, STEMS, defaultLab } from './demucs.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [inFile, outDir] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && /^--(ort|threads|lab)$/.test(args[i - 1])));
if (!inFile || !outDir) { console.error('usage: node separate.mjs <audio> <outDir> [--ort node|web] [--threads N] [--lowmem] [--lab dir]'); process.exit(2); }
const backend = opt('--ort', 'node'), threads = Number(opt('--threads', 4));
const input = decode44k(inFile), n = input.channels[0].length;
const { stems, loadSec, sepSec } = await separate(input, { lab: opt('--lab', defaultLab()), backend, threads, lowMem: args.includes('--lowmem'), log: console.error });
mkdirSync(outDir, { recursive: true });
const base = path.basename(inFile).replace(/\.[^.]+$/, '');
for (const s of STEMS) {
  const [a, b] = stems[s].channels, out = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) { out[2 * i] = a[i]; out[2 * i + 1] = b[i]; }
  writeFileSync(path.join(outDir, `${base}.${s}.f32`), Buffer.from(out.buffer));
}
console.log(JSON.stringify({ file: base, backend, threads, lowMem: args.includes('--lowmem'), audioSec: +(n / 44100).toFixed(1), loadSec: +loadSec.toFixed(1),
  sepSec: +sepSec.toFixed(1), xRealtime: +((n / 44100) / sepSec).toFixed(2), maxRssMB: Math.round(process.resourceUsage().maxRSS / 1024) }));
