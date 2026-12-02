#!/usr/bin/env node
// tools/music/inspect.mjs — "listen with numbers": a mix report for a rendered song (or any audio file).
//   node tools/music/inspect.mjs <id | file.wav | file.ogg> [analysis.json] [--spec out.png] [--from s --to s]
// With an id it reads songs/<id>.ogg and songs/<id>.analysis.json. Prints, for the whole file and for every section:
// loudness, peak, crest factor, the energy of seven frequency bands relative to the total (dB), the stereo correlation of
// the lows (< 120 Hz; 1 = mono) and of the full band, and the DC offset. --spec writes a log-frequency spectrogram.
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SR, Biquad, loudness, truePeak, gainToDb } from './dsp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** Decode any audio file to 48 kHz stereo Float32 with ffmpeg. Returns { L, R, n }. */
export function decode(file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg could not decode ${file}: ${r.stderr}`);
  const f = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength >> 2), n = f.length >> 1;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1]; }
  return { L, R, n };
}
/** The frequency bands of the report: [name, low Hz, high Hz]. */
export const BANDS = [['sub', 20, 60], ['bass', 60, 120], ['lowmid', 120, 250], ['mud', 250, 500], ['mid', 500, 2000], ['pres', 2000, 6000], ['air', 6000, 20000]];
function band(x, lo, hi) {
  const y = Float32Array.from(x);
  new Biquad('hp', lo, 0.54).run(y); new Biquad('hp', lo, 1.31).run(y); new Biquad('lp', hi, 0.54).run(y); new Biquad('lp', hi, 1.31).run(y);
  return y;
}
/** Band energies (mean square, mono sum) per 100 ms: { name: Float64Array }. */
export function bandEnergies(L, R, n) {
  const mono = new Float32Array(n), out = {};
  for (let i = 0; i < n; i++) mono[i] = (L[i] + R[i]) * 0.5;
  for (const [name, lo, hi] of BANDS) {
    const y = band(mono, lo, hi), e = new Float64Array(Math.floor(n / 4800));
    for (let b = 0; b < e.length; b++) { let s = 0; for (let i = b * 4800; i < (b + 1) * 4800; i++) s += y[i] * y[i]; e[b] = s / 4800; }
    out[name] = e;
  }
  return out;
}
function corr(a, b, i0, i1) { let ab = 0, aa = 0, bb = 0; for (let i = i0; i < i1; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; } return ab / Math.sqrt(aa * bb + 1e-30); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : null; };
  const pos = args.filter((x, i) => !x.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
  let file = pos[0], aFile = pos[1];
  if (file && !existsSync(file)) { aFile ??= path.join(ROOT, 'songs', `${file}.analysis.json`); file = path.join(ROOT, 'songs', `${file}.ogg`); }
  const { L, R, n } = decode(file), dur = n / SR;
  const an = aFile && existsSync(aFile) ? JSON.parse(readFileSync(aFile, 'utf8')) : null;
  const ld = loudness(L, R, n), tp = truePeak(L, R, n), be = bandEnergies(L, R, n);
  const lowL = band(L, 20, 120), lowR = band(R, 20, 120);
  let dcL = 0, dcR = 0; for (let i = 0; i < n; i++) { dcL += L[i]; dcR += R[i]; }
  console.log(`${file}\n  ${dur.toFixed(2)} s · ${ld.lufs.toFixed(2)} LUFS · sample peak ${gainToDb(tp.sample).toFixed(2)} dBFS · true peak ${gainToDb(tp.truePeak).toFixed(2)} dBTP · DC ${(dcL / n).toExponential(1)} / ${(dcR / n).toExponential(1)}`);
  const parts = [{ name: 'all', t0: 0, t1: dur }];
  if (opt('from') || opt('to')) parts.push({ name: 'range', t0: parseFloat(opt('from') ?? 0), t1: parseFloat(opt('to') ?? dur) });
  else if (an) for (const s of an.sections) parts.push({ name: s.label, t0: s.t0, t1: s.t1 });
  console.log(`  ${'part'.padEnd(8)} ${'time'.padEnd(15)}  LUFS   peak  crest | ${BANDS.map((b) => b[0].padStart(6)).join(' ')} | corr<120 corr`);
  for (const p of parts) {
    const a = Math.floor(p.t0 * 10), b = Math.min(ld.e.length, Math.max(a + 1, Math.floor(p.t1 * 10))), i0 = a * 4800, i1 = Math.min(n, b * 4800);
    let e = 0, pk = 0, sq = 0; for (let k = a; k < b; k++) e += ld.e[k];
    for (let i = i0; i < i1; i++) { const m = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (m > pk) pk = m; sq += L[i] * L[i] + R[i] * R[i]; }
    const tot = BANDS.reduce((s, [nm]) => { let x = 0; for (let k = a; k < b; k++) x += be[nm][k]; return s + x; }, 0);
    const bands = BANDS.map(([nm]) => { let x = 0; for (let k = a; k < b; k++) x += be[nm][k]; return (10 * Math.log10(x / tot + 1e-12)).toFixed(1).padStart(6); });
    console.log(`  ${p.name.padEnd(8)} ${`${p.t0.toFixed(1)}–${p.t1.toFixed(1)}`.padEnd(15)} ${(-0.691 + 10 * Math.log10(e / (b - a) + 1e-30)).toFixed(1).padStart(5)} ${gainToDb(pk).toFixed(1).padStart(6)} ${(gainToDb(pk) - 10 * Math.log10(sq / (2 * (i1 - i0)) + 1e-30)).toFixed(1).padStart(6)} | ${bands.join(' ')} | ${corr(lowL, lowR, i0, i1).toFixed(3).padStart(7)} ${corr(L, R, i0, i1).toFixed(2).padStart(5)}`);
  }
  if (opt('spec')) {
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-lavfi', 'showspectrumpic=s=1200x600:legend=0:fscale=log:drange=90', opt('spec')]);
    console.log(r.status === 0 ? `  spectrogram: ${opt('spec')}` : `  spectrogram failed: ${r.stderr}`);
  }
}
