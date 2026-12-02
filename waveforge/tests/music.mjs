// tests/music.mjs — the built-in songs and the synth that makes them (Node, < 60 s):  node tests/music.mjs
// For every song of songs/index.json: the Ogg decodes, its length matches the ground truth, true peak < −1 dBTP,
// loudness −16…−12 LUFS, no DC, silent start and end, a well-formed Analysis, and — the important one — the listed
// kick / snare times are where the energy of the decoded audio really rises (±5 ms).
// For the engine: the demo song renders twice to identical samples and its onsets sit on the sample.
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SR, Biquad, loudness, truePeak, gainToDb } from '../tools/music/dsp.mjs';
import { decode } from '../tools/music/inspect.mjs';
import { measureFile } from '../tools/music/render.mjs';
import { renderSong } from '../tools/music/engine.mjs';
import demo from '../tools/music/songs/_demo.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SONGS = path.join(ROOT, 'songs');
let failed = 0;
function check(name, ok, detail = '') { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); if (!ok) failed++; }
const sorted = (a, key = (x) => x) => a.every((v, i) => i === 0 || key(a[i - 1]) <= key(v));

/**
 * Where does the energy rise near t? The audio is first limited to the band where that drum's attack lives (kick: its
 * pitch sweep, 150–1500 Hz; snare / clap: the noise above 1 kHz) — the phase of a sustained bass note must not look like
 * an onset, and the sidechain ducks everything else at that very moment. Then: the best ratio of the energy in the 3 ms
 * after a point to the 3 ms before it, searched ±`tol` around t (a rise must exist there: a constant offset of the
 * ground truth — limiter latency, encoder delay, a wrong start — moves it out of the window).
 * Returns { offset (s, found − listed), ratio }.
 */
function riseNear(prefix, n, t, tol) {
  const W = Math.round(0.003 * SR), c = Math.round(t * SR), R = Math.round(tol * SR);
  let best = 0, at = c;
  for (let k = Math.max(W, c - R); k <= Math.min(n - W, c + R); k += 6) {
    const r = (prefix[k + W] - prefix[k] + 1e-9) / (prefix[k] - prefix[k - W] + 1e-9);
    if (r > best) { best = r; at = k; }
  }
  return { offset: (at - c) / SR, ratio: best };
}
const BAND = { kick: [150, 1500], snare: [1000, 0] };
function energyPrefix(L, R, n, [lo, hi]) {
  const m = new Float32Array(n);
  for (let i = 0; i < n; i++) m[i] = (L[i] + R[i]) * 0.5;
  new Biquad('hp', lo, 0.54).run(m); new Biquad('hp', lo, 1.31).run(m);
  if (hi) { new Biquad('lp', hi, 0.54).run(m); new Biquad('lp', hi, 1.31).run(m); }
  const p = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) p[i + 1] = p[i] + m[i] * m[i];
  return p;
}
function onsetAlignment(label, L, R, n, onsets, tol) {
  for (const type of ['kick', 'snare']) {
    const prefix = energyPrefix(L, R, n, BAND[type]);
    const all = onsets.filter((o) => o.type === type && o.strength >= 0.5), step = Math.max(1, Math.floor(all.length / 80));
    const sample = all.filter((_, i) => i % step === 0), offs = [];
    let good = 0;
    for (const o of sample) { const r = riseNear(prefix, n, o.t, tol); if (r.ratio >= 2) { good++; offs.push(Math.abs(r.offset)); } }
    offs.sort((a, b) => a - b);
    const med = offs.length ? offs[offs.length >> 1] : 1;
    check(`${label}: ${type} onsets match the audio (±${tol * 1000} ms)`, sample.length >= 4 && good >= sample.length * 0.95 && med <= tol / 2.5,
      `the energy rises at ${good}/${sample.length} listed times, median |offset| ${(med * 1000).toFixed(2)} ms`);
  }
}

// ------------------------------------------------------------------------------------------- the engine
{
  const t0 = Date.now(), a = renderSong(demo()), b = renderSong(demo());
  let same = a.N === b.N;
  for (let i = 0; same && i < a.N; i++) if (a.L[i] !== b.L[i] || a.R[i] !== b.R[i]) same = false;
  check('engine: rendering is deterministic', same, `${a.duration.toFixed(1)} s rendered twice in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  check('engine: master hits −14 LUFS under −1 dBTP', Math.abs(a.stats.lufs + 14) < 0.3 && a.stats.truePeakDb < -1, `${a.stats.lufs.toFixed(2)} LUFS, ${a.stats.truePeakDb.toFixed(2)} dBTP`);
  onsetAlignment('engine (demo, before encoding)', a.L, a.R, a.N, a.analysis.onsets, 0.002);
}

// ------------------------------------------------------------------------------------------- the songs
const index = existsSync(path.join(SONGS, 'index.json')) ? JSON.parse(readFileSync(path.join(SONGS, 'index.json'), 'utf8')) : [];
check('songs/index.json lists at least one song', index.length >= 1, `${index.length} song(s)`);
const LABELS = ['intro', 'verse', 'chorus', 'bridge', 'break', 'drop', 'build', 'outro'], TYPES = ['kick', 'snare', 'hat', 'perc'];
for (const e of index) {
  const id = e.id, file = path.join(SONGS, e.file), aFile = path.join(SONGS, e.analysis);
  check(`${id}: index entry is complete`, ['id', 'title', 'artist', 'genre', 'file', 'analysis', 'duration', 'bpm', 'env', 'hue'].every((k) => e[k] !== undefined && e[k] !== '') && e.artist === 'WAVEFORGE');
  if (!existsSync(file) || !existsSync(aFile)) { check(`${id}: files exist`, false, `${e.file} / ${e.analysis}`); continue; }
  const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels:format=duration', '-of', 'json', file], { encoding: 'utf8' });
  const info = JSON.parse(pr.stdout || '{}'), st = info.streams?.[0] || {}, dur = parseFloat(info.format?.duration);
  check(`${id}: decodes (ffprobe)`, pr.status === 0 && st.codec_name === 'vorbis' && +st.sample_rate === 48000 && st.channels === 2, `${st.codec_name} ${st.sample_rate} Hz ${st.channels} ch ${dur} s`);
  const an = JSON.parse(readFileSync(aFile, 'utf8')), { L, R, n } = decode(file), D = n / SR;
  check(`${id}: duration matches the analysis and the index`, Math.abs(D - an.duration) < 0.02 && Math.abs(dur - an.duration) < 0.02 && Math.abs(e.duration - an.duration) < 0.02 && D >= 105 && D <= 165,
    `decoded ${D.toFixed(3)} s, analysis ${an.duration} s, index ${e.duration} s`);
  const tp = truePeak(L, R, n), m = measureFile(file), lj = loudness(L, R, n).lufs;
  check(`${id}: true peak < −1 dBTP`, gainToDb(tp.truePeak) < -1 && m.truePeak < -1, `${gainToDb(tp.truePeak).toFixed(2)} dBTP (4× oversampled), ffmpeg ${m.truePeak} dBTP, sample peak ${gainToDb(tp.sample).toFixed(2)} dBFS`);
  check(`${id}: loudness −16…−12 LUFS`, m.lufs > -16 && m.lufs < -12 && Math.abs(lj - m.lufs) < 0.4, `ffmpeg ${m.lufs} LUFS, own meter ${lj.toFixed(2)} LUFS`);
  let dl = 0, dr = 0, head = 0, tail = 0;
  for (let i = 0; i < n; i++) { dl += L[i]; dr += R[i]; }
  for (let i = 0; i < 2400; i++) { head = Math.max(head, Math.abs(L[i]), Math.abs(R[i])); tail = Math.max(tail, Math.abs(L[n - 1 - i]), Math.abs(R[n - 1 - i])); }
  check(`${id}: no DC offset`, Math.abs(dl / n) < 1e-3 && Math.abs(dr / n) < 1e-3, `${(dl / n).toExponential(1)} / ${(dr / n).toExponential(1)}`);
  check(`${id}: clean start and end`, head < 0.003 && tail < 0.003, `first 50 ms peak ${head.toExponential(1)}, last 50 ms peak ${tail.toExponential(1)}`);

  const spb = 60 / an.bpm, B = an.beats;
  check(`${id}: header`, an.version === 1 && an.bpm === e.bpm && an.bpm >= 90 && an.bpm <= 175 && an.bpmConfidence === 1 && (an.meter === 4 || an.meter === 3), `bpm ${an.bpm}, meter ${an.meter}`);
  check(`${id}: beats follow the tempo map and cover the song`, B.length > 16 && B[0] >= 0 && B[0] < spb && B[B.length - 1] <= an.duration && B[B.length - 1] > an.duration - spb - 1e-3
    && B.every((t, i) => Math.abs(t - (B[0] + i * spb)) < 2e-4), `${B.length} beats from ${B[0]} s`);
  check(`${id}: downbeats every ${an.meter} beats`, an.downbeats.length > 4 && an.downbeats.every((d, i) => d === an.downbeats[0] + i * an.meter && d < B.length) && an.downbeats[0] < an.meter, `${an.downbeats.length} bars`);
  const on = an.onsets, drums1 = on.length ? on[0].t : 0;
  check(`${id}: onsets are well-formed`, on.length > 100 && sorted(on, (o) => o.t) && on.every((o) => o.t >= 0 && o.t < an.duration && TYPES.includes(o.type) && o.strength > 0 && o.strength <= 1 && o.pan >= -1 && o.pan <= 1)
    && TYPES.every((t) => on.some((o) => o.type === t && o.strength === 1)), TYPES.map((t) => `${t} ${on.filter((o) => o.type === t).length}`).join(', '));
  check(`${id}: first drum onset ≥ 1.5 s`, drums1 >= 1.5, `${drums1} s`);
  const grid = on.filter((o) => { const g = (o.t - B[0]) / (spb / 4); return Math.abs(g - Math.round(g)) < 0.02; }).length;
  check(`${id}: onsets sit on the 16th grid of the beats`, grid >= on.length * 0.98, `${grid}/${on.length}`);
  const me = an.melody;
  check(`${id}: melody is well-formed`, me.length > 40 && sorted(me, (x) => x.t) && me.every((x) => x.t >= 1.5 && x.dur > 0.03 && x.t + x.dur <= an.duration + 1e-6 && x.pitch >= 36 && x.pitch <= 100 && x.strength > 0 && x.strength <= 1 && (x.vocal === 0 || x.vocal === 1)),
    `${me.length} notes, ${me.filter((x) => x.vocal).length} vocal, pitch ${Math.min(...me.map((x) => x.pitch))}–${Math.max(...me.map((x) => x.pitch))}, longest ${Math.max(...me.map((x) => x.dur)).toFixed(2)} s`);
  let overlap = 0; for (let i = 1; i < me.length; i++) if (me[i].t < me[i - 1].t + me[i - 1].dur - 0.06) overlap++;
  check(`${id}: the lead line is one voice (no overlapping notes)`, overlap === 0, `${overlap} overlaps`);
  const se = an.sections;
  check(`${id}: sections cover 0…duration`, se.length >= 5 && se[0].t0 === 0 && Math.abs(se[se.length - 1].t1 - an.duration) < 1e-6 && se.every((x, i) => x.t1 > x.t0 && LABELS.includes(x.label) && x.energy >= 0 && x.energy <= 1 && (i === 0 || Math.abs(x.t0 - se[i - 1].t1) < 1e-6)),
    se.map((x) => `${x.label} ${x.energy}`).join(' · '));
  const ev = an.energy.values;
  check(`${id}: energy curve`, an.energy.step === 0.25 && Math.abs(ev.length - an.duration / 0.25) <= 1 && ev.every((v) => v >= 0 && v <= 1) && Math.max(...ev) === 1, `${ev.length} values`);
  const mean = (t0, t1) => { const a = ev.slice(Math.floor(t0 * 4), Math.floor(t1 * 4)); return a.reduce((s, v) => s + v, 0) / Math.max(1, a.length); };
  const loud = se.filter((x) => x.energy >= 0.9).map((x) => mean(x.t0, x.t1)), quiet = se.filter((x) => x.energy <= 0.4).map((x) => mean(x.t0, x.t1));
  check(`${id}: loud sections are really louder than quiet ones`, loud.length > 0 && quiet.length > 0 && Math.min(...loud) > 1.4 * Math.max(...quiet), `measured energy: loud ≥ ${Math.min(...loud).toFixed(2)}, quiet ≤ ${Math.max(...quiet).toFixed(2)}`);
  onsetAlignment(id, L, R, n, on, 0.005);
}
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall music checks passed');
process.exit(failed ? 1 : 0);
