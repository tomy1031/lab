#!/usr/bin/env node
// tools/music/render.mjs — render the built-in songs.
//   node tools/music/render.mjs [id|all] [--out dir] [--solo a,b] [--mute a,b] [--spec] [--wav]
// Renders tools/music/songs/<id>.mjs → WAV (scratch folder) → Ogg Vorbis q5 → songs/<id>.ogg, writes the ground-truth
// songs/<id>.analysis.json and updates songs/index.json. `all` renders every song whose file does not start with "_".
// --out dir : write the .ogg / .analysis.json / index.json there instead of songs/ (experiments, tests)
// --solo / --mute : render only / all but the named tracks      --spec : also write a spectrogram PNG (scratch folder)
// --wav : stop after the WAV (no encoding, nothing written to songs/)
import { readdirSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { renderSong } from './engine.mjs';
import { writeWav } from './dsp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const SCRATCH = '/tmp/claude-0/-home-user-lab/471c2093-dfbe-5ae1-b0b6-35fb55e5e445/scratchpad';
/** Folder for intermediate files (WF_MUSIC_TMP, the shared scratchpad of DESIGN §1, or the OS temp folder). */
export const TMP = process.env.WF_MUSIC_TMP || (existsSync(SCRATCH) ? path.join(SCRATCH, 'music') : path.join(os.tmpdir(), 'waveforge-music'));

function ff(args) {
  const r = spawnSync(args[0], args.slice(1), { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`${args[0]} failed: ${(r.stderr || '').slice(-600)}`);
  return r;
}
/** Integrated loudness (LUFS) and true peak (dBTP) of an audio file, measured by ffmpeg's ebur128. */
export function measureFile(file) {
  const err = ff(['ffmpeg', '-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr;
  const sum = err.slice(err.lastIndexOf('Summary:'));
  return { lufs: parseFloat(/I:\s+(-?[\d.]+) LUFS/.exec(sum)?.[1]), truePeak: parseFloat(/Peak:\s+(-?[\d.]+) dBFS/.exec(sum)?.[1]) };
}
/** Duration in seconds as ffprobe reports it. */
export function probeDuration(file) {
  return parseFloat(ff(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout);
}

/** Render one song module by id. opts: { out, solo, mute, spec, wav }. Returns its index.json entry. */
export async function renderOne(id, opts = {}) {
  const t0 = Date.now(), outDir = opts.out || path.join(ROOT, 'songs');
  mkdirSync(TMP, { recursive: true }); mkdirSync(outDir, { recursive: true });
  const mod = await import(pathToFileURL(path.join(HERE, 'songs', `${id}.mjs`)).href);
  const song = typeof mod.default === 'function' ? mod.default() : mod.default, meta = song.meta;
  for (const tr of song.tracks.values()) {
    if (opts.solo && !opts.solo.includes(tr.name)) tr.mix.mute = true;
    if (opts.mute && opts.mute.includes(tr.name)) tr.mix.mute = true;
  }
  let out = renderSong(song);
  console.log(`\n== ${id} 「${meta.title}」 ${meta.bpm} BPM — synthesised in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(out.report);
  const wav = path.join(TMP, `${id}.wav`), ogg = path.join(outDir, `${id}.ogg`);
  let m = null;
  const target = song.fx.master.lufs; let lufs = target, ceiling = song.fx.master.ceiling;
  for (let pass = 0; pass < 4; pass++) {
    writeWav(wav, out.L, out.R, out.N);
    if (opts.wav) break;
    ff(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-c:a', 'libvorbis', '-q:a', '5', ogg]);
    m = measureFile(ogg);
    const dPeak = m.truePeak + 1.15, dL = target - m.lufs;
    if (dPeak <= 0 && Math.abs(dL) <= 0.25) break;
    if (pass === 3) { console.warn(`  !! could not reach the targets: ${m.lufs} LUFS, ${m.truePeak} dBTP`); break; }
    if (dPeak > 0) ceiling -= dPeak + 0.15;
    if (Math.abs(dL) > 0.25) lufs += dL;
    console.log(`  encoded file: ${m.lufs} LUFS, ${m.truePeak} dBTP → remaster (ceiling ${ceiling.toFixed(2)} dB, target ${lufs.toFixed(2)} LUFS)`);
    out = out.remaster({ lufs, ceiling });
  }
  const s = out.stats, a = out.analysis, cnt = (t) => a.onsets.filter((o) => o.type === t).length;
  console.log(`  master : ${s.lufs.toFixed(2)} LUFS, sample peak ${s.samplePeakDb.toFixed(2)} dBFS, true peak ${s.truePeakDb.toFixed(2)} dBTP, glue ${s.glueGrDb.toFixed(1)} dB, limiter ${s.limiterGrDb.toFixed(1)} dB (mix was ${s.mixLufs.toFixed(1)} LUFS)`);
  if (opts.spec) { const png = path.join(TMP, `${id}.png`); ff(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-lavfi', 'showspectrumpic=s=1200x600:legend=0', png]); console.log(`  spectrogram: ${png}`); }
  if (opts.wav) { console.log(`  wav: ${wav}`); return null; }
  const duration = probeDuration(ogg);
  if (Math.abs(duration - a.duration) > 0.02) console.warn(`  !! the encoded file is ${duration} s, the render ${a.duration} s`);
  a.duration = Math.round(duration * 1e4) / 1e4; a.sections[a.sections.length - 1].t1 = a.duration;
  writeFileSync(path.join(outDir, `${id}.analysis.json`), JSON.stringify(a));
  const entry = { id, title: meta.title, artist: meta.artist, genre: meta.genre, file: `${id}.ogg`, analysis: `${id}.analysis.json`,
    duration: Math.round(duration * 100) / 100, bpm: meta.bpm, env: meta.env, hue: meta.hue };
  const ix = path.join(outDir, 'index.json'), list = existsSync(ix) ? JSON.parse(readFileSync(ix, 'utf8')) : [];
  const at = list.findIndex((e) => e.id === id);
  if (at >= 0) list[at] = entry; else list.push(entry);
  writeFileSync(ix, `${JSON.stringify(list, null, 2)}\n`);
  console.log(`  file   : ${ogg} — ${duration.toFixed(2)} s, ${m.lufs} LUFS, ${m.truePeak} dBTP (decoded Ogg, ffmpeg ebur128)`);
  console.log(`  truth  : ${a.beats.length} beats, ${a.downbeats.length} bars, onsets kick ${cnt('kick')} snare ${cnt('snare')} hat ${cnt('hat')} perc ${cnt('perc')}, melody ${a.melody.length} notes (${a.melody.filter((n) => n.vocal).length} vocal), ${a.sections.length} sections`);
  console.log(`  total  : ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  return entry;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null; };
  const pos = args.filter((x, i) => !x.startsWith('--') && !['--out', '--solo', '--mute'].includes(args[i - 1]));
  const which = pos[0] || 'all';
  const ids = which === 'all' ? readdirSync(path.join(HERE, 'songs')).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => f.slice(0, -4)).sort() : [which];
  for (const id of ids) {
    await renderOne(id, { out: opt('out'), solo: opt('solo')?.split(','), mute: opt('mute')?.split(','), spec: args.includes('--spec'), wav: args.includes('--wav') });
  }
}
