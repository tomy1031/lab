// tools/sfx-preview.mjs — renders the sound bank (js/audio/sfx.js) to WAV files plus one contact-sheet
// spectrogram, so the sounds can be listened to and looked at.
// Usage: node tools/sfx-preview.mjs [outDir] [--rate 48000] [--names a,b,c] [--gap 0.25]
//   outDir default: <os temp dir>/waveforge-sfx (never inside the repo).
//   Writes <name>.wav (mono 16-bit), all.wav (every sound with gaps, in SFX_NAMES order), sheet.png (ffmpeg
//   showspectrumpic, if ffmpeg is installed) and prints a table: length, peak, applied gain.

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { SFX_NAMES, renderSfx } from '../js/audio/sfx.js';

/** Mono 16-bit PCM WAV bytes of x at sr. */
function wav(x, sr) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  return b;
}

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const outDir = args[0] && !args[0].startsWith('--') ? args[0] : join(tmpdir(), 'waveforge-sfx');
const sr = Number(opt('--rate', 48000));
const gap = Number(opt('--gap', 0.25));
const names = opt('--names', '') ? opt('--names').split(',') : SFX_NAMES;
mkdirSync(outDir, { recursive: true });

const info = {};
const t0 = performance.now();
const bank = renderSfx(sr, { names, info });
console.log(`rendered ${names.length} sounds at ${sr} Hz in ${(performance.now() - t0).toFixed(1)} ms`);

const parts = [];
let total = 0;
for (const n of names) {
  const x = bank[n];
  writeFileSync(join(outDir, `${n}.wav`), wav(x, sr));
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
  console.log(`${n.padEnd(14)} ${(x.length / sr * 1000).toFixed(0).padStart(5)} ms  peak ${pk.toFixed(3)}  gain ${info[n].gain.toFixed(3)}`);
  parts.push(x); total += x.length + Math.round(gap * sr);
}
const all = new Float32Array(total);
let at = 0;
for (const x of parts) { all.set(x, at); at += x.length + Math.round(gap * sr); }
const allPath = join(outDir, 'all.wav');
writeFileSync(allPath, wav(all, sr));
const sheet = join(outDir, 'sheet.png');
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', allPath, '-lavfi',
  'showspectrumpic=s=1600x500:legend=0:scale=log', sheet], { stdio: 'inherit' });
console.log(r.status === 0 ? `wrote ${allPath} and ${sheet}` : `wrote ${allPath} (ffmpeg failed: no sheet)`);
