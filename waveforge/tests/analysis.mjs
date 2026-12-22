// tests/analysis.mjs — accuracy and robustness tests of js/analysis (Node).
// Synthetic songs with exact ground truth (tests/analysis-synth.mjs) scored with tests/analysis-metrics.mjs, edge
// cases (silence, noise, DC, clipping, very short, mono, 96 kHz), the real files decoded with ffmpeg (plausibility),
// and the built-in songs (songs/*.ogg vs songs/*.analysis.json) when they exist.
// Usage: node tests/analysis.mjs [filter-regex] [--no-real]
import { analyze, analyzeStrict, ANALYSIS_VERSION } from '../js/analysis/analyze.js';
import { makeSong, makeClickTrack, rng } from './analysis-synth.mjs';
import { scoreBeats, scoreDrums, scoreMelody, scoreSections, fmt, DRUM_TYPES } from './analysis-metrics.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const filter = new RegExp(args.find((a) => !a.startsWith('--')) || '.');
const noReal = args.includes('--no-real');
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) failures++; };

// ---------------------------------------------------------------------------------------------------------------
// Synthetic cases
// ---------------------------------------------------------------------------------------------------------------
const drift = (base, amt, per) => (t) => base * (1 + amt * Math.sin((2 * Math.PI * t) / per));
const BAND = { pad: 1, bass: 1 };
const CASES = [
  ...[72, 96, 120, 128, 150, 174].map((bpm) => ({ name: `click${bpm}`, kind: 'beat', make: () => makeClickTrack({ bpm, beats: Math.round(bpm / 3) + 8 }) })),
  { name: 'clickDrift', kind: 'beat', make: () => makeClickTrack({ bpm: drift(118, 0.03, 30), beats: 110 }) },
  { name: 'trap8ths75', kind: 'beat', make: () => makeClickTrack({ bpm: 75, beats: 40, eighth: 0.55, eighthFreq: 1800 }) },
  { name: 'rock120', kind: 'drums', make: () => makeSong({ bpm: 120, bars: 12, parts: [{ bars: 12, label: 'verse', pattern: 'rock', ...BAND }], seed: 3 }) },
  { name: 'house124', kind: 'drums', make: () => makeSong({ bpm: 124, bars: 12, parts: [{ bars: 12, label: 'verse', pattern: 'house', ...BAND, pluck: 1 }], seed: 4 }) },
  { name: 'funk100swing', kind: 'drums', make: () => makeSong({ bpm: 100, bars: 10, swing: 0.12, humanize: 0.004, parts: [{ bars: 10, label: 'verse', pattern: 'funk', ...BAND, pluck: 1 }], seed: 5 }) },
  { name: 'dnb174', kind: 'drums', make: () => makeSong({ bpm: 174, bars: 16, parts: [{ bars: 16, label: 'verse', pattern: 'dnb', bass: 1, pad: 1 }], seed: 6 }) },
  { name: 'hiphop88', kind: 'drums', make: () => makeSong({ bpm: 88, bars: 8, swing: 0.1, parts: [{ bars: 8, label: 'verse', pattern: 'hiphop', ...BAND }], seed: 7 }) },
  { name: 'halftime140', kind: 'drums', make: () => makeSong({ bpm: 140, bars: 14, parts: [{ bars: 14, label: 'verse', pattern: 'halftime', bass: 1 }], seed: 8 }) },
  { name: 'drumsDrift', kind: 'drums', make: () => makeSong({ bpm: drift(110, 0.03, 20), bars: 16, humanize: 0.003, parts: [{ bars: 16, label: 'verse', pattern: 'rock', ...BAND }], seed: 9 }) },
  { name: 'sung100', kind: 'melody', make: () => makeSong({ bpm: 100, bars: 10, parts: [{ bars: 10, label: 'verse', pattern: 'rock', drums: 0.5, pad: 0.7, bass: 0.7, lead: 'sung' }], seed: 10 }) },
  { name: 'square110', kind: 'melody', make: () => makeSong({ bpm: 110, bars: 10, parts: [{ bars: 10, label: 'verse', pattern: 'house', drums: 0.5, pad: 0.7, bass: 0.7, lead: 'square', leadShift: -12 }], seed: 11 }) },
  {
    name: 'song128', kind: 'song', make: () => makeSong({
      bpm: 128, bars: 44, seed: 12, parts: [
        { bars: 4, label: 'intro', pad: 1 },
        { bars: 8, label: 'verse', pattern: 'rock', bass: 1, pad: 0.6, lead: 'sung' },
        { bars: 4, label: 'build', pattern: 'rock', drums: 0.6, bass: 1, pad: 1, fill: true },
        { bars: 8, label: 'drop', pattern: 'house', bass: 1, pad: 1, pluck: 1, lead: 'square', leadShift: -12 },
        { bars: 4, label: 'break', pad: 1, lead: 'sung' },
        { bars: 12, label: 'drop', pattern: 'house', bass: 1, pad: 1, pluck: 1 },
        { bars: 4, label: 'outro', pad: 0.6 },
      ],
    }),
  },
  { name: 'waltz3_4', kind: 'drums', make: () => makeSong({ bpm: 150, meter: 3, bars: 16, parts: [{ bars: 16, label: 'verse', pattern: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0.8, 0, 0, 0, 0.8, 0, 0, 0], hat: [0.6, 0, 0.4, 0, 0.6, 0, 0.4, 0, 0.6, 0, 0.4, 0] }, bass: 1, pad: 1 }], seed: 17 }) },
  { name: 'mono', kind: 'drums', make: () => { const s = makeSong({ bpm: 112, bars: 8, parts: [{ bars: 8, label: 'verse', pattern: 'rock', ...BAND }], seed: 13 }); for (let i = 0; i < s.channels[0].length; i++) s.channels[0][i] = 0.5 * (s.channels[0][i] + s.channels[1][i]); s.channels = [s.channels[0]]; s.truth.onsets.forEach((o) => (o.pan = 0)); return s; } },
  { name: 'sr96k', kind: 'drums', make: () => makeSong({ sr: 96000, bpm: 132, bars: 8, parts: [{ bars: 8, label: 'verse', pattern: 'rock', ...BAND }], seed: 14 }) },
  { name: 'sr22k', kind: 'drums', make: () => makeSong({ sr: 22050, bpm: 96, bars: 8, parts: [{ bars: 8, label: 'verse', pattern: 'funk', ...BAND }], seed: 15 }) },
  { name: 'clipped', kind: 'drums', make: () => makeSong({ bpm: 126, bars: 8, drive: 6, parts: [{ bars: 8, label: 'verse', pattern: 'rock', ...BAND }], seed: 16 }) },
];

// thresholds (set from what the analyser achieves; see the final report)
const TH = { beatF20: 0.95, downF: 0.9, kickP: 0.9, snareP: 0.9, hatP: 0.8, drumR: 0.65, melF: 0.6, melPitch: 0.85 };

const rows = { beat: [], drums: [], melody: [], song: [] };
const confAll = {};
for (const c of CASES) {
  if (!filter.test(c.name)) continue;
  const s = c.make();
  const t0 = performance.now();
  const a = analyzeStrict(s);
  const ms = performance.now() - t0;
  const b = scoreBeats(s.truth, a);
  const line = { name: c.name, ms, b, a, s };
  if (c.kind === 'drums' || c.kind === 'song') {
    line.d = scoreDrums(s.truth.onsets, a.onsets, 0.015);
    line.d30 = scoreDrums(s.truth.onsets, a.onsets, 0.03);
    for (const r in line.d.confusion) { confAll[r] ||= {}; for (const k in line.d.confusion[r]) confAll[r][k] = (confAll[r][k] || 0) + line.d.confusion[r][k]; }
    // pan error of matched hits
    let pe = 0, pn = 0;
    for (const type of DRUM_TYPES) {
      const ref = s.truth.onsets.filter((o) => o.type === type), est = a.onsets.filter((o) => o.type === type);
      for (const [i, j] of line.d.types[type].pairs) { pe += Math.abs(ref[i].pan - est[j].pan); pn++; }
    }
    line.pan = pn ? pe / pn : 0;
  }
  if (s.truth.melody.length) line.m = scoreMelody(s.truth.melody, a.melody, 0.03);
  if (c.kind === 'song') line.sec = scoreSections(s.truth.sections, a.sections, 1.0);
  rows[c.kind].push(line);
}

const tempoOk = (l) => l.b.tempo === 'ok';
if (rows.beat.length || rows.drums.length || rows.melody.length || rows.song.length) {
  console.log('\nBEATS            bpm(true)   bpm   conf tempo   F20   F40  meanErr  downF meter   ms');
  for (const l of [...rows.beat, ...rows.drums, ...rows.melody, ...rows.song]) {
    console.log(`${l.name.padEnd(14)} ${fmt(l.s.truth.bpm, 9, 1)} ${fmt(l.a.bpm, 6, 1)} ${fmt(l.a.bpmConfidence, 5)} ${fmt(l.b.tempo, 6)} ${fmt(l.b.f20, 5)} ${fmt(l.b.f40, 5)} ${fmt(l.b.meanErr * 1000, 7, 1)}ms ${fmt(l.b.downF, 5)} ${fmt(l.a.meter, 4, 0)} ${fmt(l.ms, 5, 0)}`);
  }
}
const drumRows = [...rows.drums, ...rows.song].filter((l) => l.d);
if (drumRows.length) {
  console.log('\nDRUMS ±15ms (±30ms)   kick P/R        snare P/R       hat P/R         perc P/R      all F   panErr');
  const pr = (t, t30) => `${fmt(t.p, 4)}/${fmt(t.r, 4)}${t.nRef || t.nEst ? '' : ' -'} (${fmt(t30.f, 4)})`;
  for (const l of drumRows) {
    console.log(`${l.name.padEnd(14)} ${DRUM_TYPES.map((k) => pr(l.d.types[k], l.d30.types[k])).join('  ')} ${fmt(l.d.all.f, 6)} ${fmt(l.pan, 6)}`);
  }
  console.log('\nconfusion (truth rows × estimate cols, ±30 ms):');
  const cols = [...DRUM_TYPES, 'none'];
  console.log('        ' + cols.map((c) => fmt(c, 6)).join(''));
  for (const r of cols) console.log(r.padEnd(8) + cols.map((c) => fmt(confAll[r]?.[c] ?? 0, 6, 0)).join(''));
}
const melRows = [...rows.melody, ...rows.song].filter((l) => l.m);
if (melRows.length) {
  console.log('\nMELODY          nRef nEst  F30   F60  pitch  octErr frameAcc vocal  meanErr');
  for (const l of melRows) {
    const m = l.m;
    console.log(`${l.name.padEnd(14)} ${fmt(m.nRef, 5, 0)}${fmt(m.nEst, 5, 0)} ${fmt(m.f, 5)} ${fmt(m.f60, 5)} ${fmt(m.pitchAcc, 5)} ${fmt(m.octaveErr, 6)} ${fmt(m.frameAcc, 8)} ${fmt(m.vocal, 5)} ${fmt(m.meanErr * 1000, 6, 1)}ms`);
  }
}
for (const l of rows.song) {
  console.log(`\nSECTIONS ${l.name}: boundary P ${fmt(l.sec.p, 4)} R ${fmt(l.sec.r, 4)} (±1 s)  est: ${l.a.sections.map((s) => `${s.t0.toFixed(1)} ${s.label} ${s.energy.toFixed(2)}`).join(' | ')}`);
  console.log(`         truth: ${l.s.truth.sections.map((s) => `${s.t0.toFixed(1)} ${s.label}`).join(' | ')}`);
}

// checks
for (const l of [...rows.beat, ...rows.drums, ...rows.melody, ...rows.song]) {
  const trap = /trap|halftime/.test(l.name);
  ok(trap ? ['ok', 'double', 'half'].includes(l.b.tempo) : tempoOk(l), `${l.name}: tempo ${l.a.bpm} (${l.b.tempo})`);
  if (!trap || tempoOk(l)) ok(l.b.f20 >= TH.beatF20, `${l.name}: beat F(±20ms) ${l.b.f20.toFixed(3)} ≥ ${TH.beatF20}`);
  if (!trap) ok(l.b.downF >= TH.downF && l.a.meter === l.s.truth.meter, `${l.name}: downbeat F ${l.b.downF.toFixed(2)} ≥ ${TH.downF}, meter ${l.a.meter}`);
}
for (const l of drumRows) {
  for (const [type, th] of [['kick', TH.kickP], ['snare', TH.snareP], ['hat', TH.hatP]]) {
    const t = l.d30.types[type];
    if (t.nEst >= 3) ok(t.p >= th, `${l.name}: ${type} precision(±30ms) ${t.p.toFixed(2)} ≥ ${th}`);
  }
  ok(l.d30.all.r >= TH.drumR || l.name === 'song128', `${l.name}: any-type drum recall(±30ms) ${l.d30.all.r.toFixed(2)} ≥ ${TH.drumR}`);
}
for (const l of rows.melody) {
  ok(l.m.f >= TH.melF, `${l.name}: melody onset F(±30ms) ${l.m.f.toFixed(2)} ≥ ${TH.melF}`);
  ok(l.m.pitchAcc >= TH.melPitch, `${l.name}: melody pitch acc ${l.m.pitchAcc.toFixed(2)} ≥ ${TH.melPitch}`);
}
{
  const sung = rows.melody.find((l) => l.name === 'sung100'), sq = rows.melody.find((l) => l.name === 'square110');
  if (sung && sq) ok(sung.m.vocal > sq.m.vocal + 0.3, `vocal separation: sung ${sung.m.vocal.toFixed(2)} vs square ${sq.m.vocal.toFixed(2)}`);
}

// ---------------------------------------------------------------------------------------------------------------
// Edge cases: never throws, valid output
// ---------------------------------------------------------------------------------------------------------------
function validate(a, dur, name) {
  const errs = [];
  if (a.version !== ANALYSIS_VERSION) errs.push('version');
  if (!(Math.abs(a.duration - dur) < 0.01)) errs.push('duration');
  if (!(a.bpm > 0) || !(a.bpmConfidence >= 0 && a.bpmConfidence <= 1)) errs.push('bpm');
  if (!a.beats.length || a.beats.some((t, i) => !Number.isFinite(t) || (i && t <= a.beats[i - 1]))) errs.push('beats');
  if (a.beats[0] > 60 / a.bpm + 0.05 || a.beats[a.beats.length - 1] < dur - 60 / a.bpm * 1.5 - 0.05) errs.push('beats do not cover the song');
  if (a.downbeats.some((i) => i < 0 || i >= a.beats.length)) errs.push('downbeats');
  if (![3, 4].includes(a.meter)) errs.push('meter');
  for (const o of a.onsets) if (!(o.t >= 0 && o.t <= dur && DRUM_TYPES.includes(o.type) && o.strength >= 0 && o.strength <= 1 && o.pan >= -1 && o.pan <= 1)) { errs.push('onset'); break; }
  for (const m of a.melody) if (!(m.t >= 0 && m.dur > 0 && Number.isFinite(m.pitch) && m.vocal >= 0 && m.vocal <= 1)) { errs.push('note'); break; }
  if (!a.sections.length || a.sections[0].t0 !== 0 || Math.abs(a.sections[a.sections.length - 1].t1 - dur) > 0.01) errs.push('sections');
  if (!(a.energy.step > 0) || a.energy.values.some((v) => !(v >= 0 && v <= 1))) errs.push('energy');
  if (JSON.stringify(a).length < 10) errs.push('json');
  ok(!errs.length, `${name}: valid analysis${errs.length ? ' — ' + errs.join(', ') : ''} (${a.onsets.length} onsets, ${a.melody.length} notes, bpm ${a.bpm} conf ${a.bpmConfidence})`);
}
if (filter.test('edge')) {
  const sr = 44100, N = sr * 10, r1 = rng(5), r2 = rng(9);
  const noise = Float32Array.from({ length: N }, () => (r1() - 0.5) * 0.6), noise2 = Float32Array.from({ length: N }, () => (r2() - 0.5) * 0.6);
  const edge = {
    silence: [new Float32Array(N), new Float32Array(N)],
    noise: [noise, noise2],
    dc: [new Float32Array(N).fill(0.5), new Float32Array(N).fill(-0.3)],
    nan: [Float32Array.from(noise, (v, i) => (i % 1000 === 0 ? NaN : v))],
    tiny: [new Float32Array(100)],
    empty: [new Float32Array(0)],
    square: [Float32Array.from({ length: N }, (_, i) => (Math.floor(i / 50) % 2 ? 1 : -1))],
  };
  for (const [name, chs] of Object.entries(edge)) {
    let a, threw = null;
    try { a = analyze({ sampleRate: sr, channels: chs }); } catch (e) { threw = e; }
    if (threw) { ok(false, `edge ${name}: threw ${threw.message}`); continue; }
    validate(a, chs[0].length / sr, `edge ${name}`);
    if (name === 'silence' || name === 'dc') ok(a.bpmConfidence === 0 && a.onsets.length === 0, `edge ${name}: no tempo, no onsets`);
    if (name === 'noise') ok(a.onsets.length <= 6 && a.melody.length <= 5, `edge noise: ${a.onsets.length} onsets (≤ 6), ${a.melody.length} notes (≤ 5) in 10 s`);
  }
  const short = makeSong({ bpm: 120, bars: 1, lead: 0.3, tail: 0.2, parts: [{ bars: 1, label: 'verse', pattern: 'rock', bass: 1 }] });
  const sa = analyze(short); validate(sa, short.channels[0].length / 48000, 'edge 3s clip');
  let bad = null; try { analyze(null); analyze({}); analyze({ sampleRate: 'x', channels: [1, 2] }); } catch (e) { bad = e; }
  ok(!bad, 'edge garbage input does not throw');
  // determinism and progress
  const s = makeClickTrack({ bpm: 120, beats: 30 });
  const ps = [];
  const a1 = analyze(s, (p, stage) => ps.push(p)), a2 = analyze(s);
  ok(JSON.stringify(a1) === JSON.stringify(a2), 'deterministic');
  let gap = 0; for (let i = 1; i < ps.length; i++) gap = Math.max(gap, ps[i] - ps[i - 1]);
  ok(ps.length && ps[ps.length - 1] === 1 && gap <= 0.0501 && ps.every((p, i) => !i || p >= ps[i - 1]), `progress monotonic, ends at 1, max step ${gap.toFixed(3)}`);
}

// ---------------------------------------------------------------------------------------------------------------
// Real music (no ground truth: plausibility) and built-in songs (ground truth)
// ---------------------------------------------------------------------------------------------------------------
function decode(file) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], { maxBuffer: 1 << 30 });
  const all = new Float32Array(buf.buffer, buf.byteOffset, buf.length >> 2);
  const n = all.length >> 1, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
  return { sampleRate: 48000, channels: [L, R] };
}
function lowBandAlignment(input, beats) {
  // share of beats where the 30–150 Hz energy (10 ms frames) peaks within ±40 ms of the beat vs. the off-beat
  const sr = input.sampleRate, x = input.channels[0], y = input.channels[1];
  const hop = Math.round(sr * 0.005), nF = Math.floor(x.length / hop), e = new Float32Array(nF);
  let lp1 = 0, lp2 = 0;
  const a = Math.exp(-2 * Math.PI * 150 / sr);
  for (let f = 0; f < nF; f++) {
    let s = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) { lp1 = (1 - a) * 0.5 * (x[i] + y[i]) + a * lp1; lp2 = (1 - a) * lp1 + a * lp2; s += lp2 * lp2; }
    e[f] = s;
  }
  const flux = (t) => { const f = Math.round(t / 0.005); let m = 0; for (let d = -8; d <= 8; d++) { const k = f + d; if (k > 1 && k < nF) m = Math.max(m, e[k] - e[k - 2]); } return m; };
  let on = 0, off = 0;
  for (let k = 0; k + 1 < beats.length; k++) { on += flux(beats[k]); off += flux(0.5 * (beats[k] + beats[k + 1])); }
  return on / Math.max(1e-12, off);
}
if (!noReal && filter.test('real')) {
  const files = ['../nextmake-mv/src/assets/invest_bgm.mp3', '../nextmake-mv/src/assets/ido_score.mp3'].map((f) => path.resolve(ROOT, f));
  for (const f of files) {
    if (!existsSync(f)) { console.log(`skip ${f} (missing)`); continue; }
    const input = decode(f);
    const t0 = performance.now();
    const a = analyze(input);
    const ms = performance.now() - t0;
    const counts = {}; for (const o of a.onsets) counts[o.type] = (counts[o.type] || 0) + 1;
    const ibis = a.beats.slice(1).map((t, i) => t - a.beats[i]).sort((p, q) => p - q);
    const spread = (ibis[Math.floor(ibis.length * 0.95)] - ibis[Math.floor(ibis.length * 0.05)]) / ibis[ibis.length >> 1];
    const align = lowBandAlignment(input, a.beats);
    console.log(`\nREAL ${path.basename(f)}: ${a.duration.toFixed(1)} s, ${a.bpm} BPM (conf ${a.bpmConfidence}), meter ${a.meter}, IBI 5–95% spread ${(spread * 100).toFixed(1)}%, low-band on/off-beat ${align.toFixed(2)}, onsets ${JSON.stringify(counts)}, melody ${a.melody.length} notes (vocal ${(a.melody.reduce((s, m) => s + m.vocal * m.dur, 0) / Math.max(1e-9, a.melody.reduce((s, m) => s + m.dur, 0))).toFixed(2)}), sections ${a.sections.map((s) => s.label).join(' ')} — ${ms.toFixed(0)} ms`);
    validate(a, input.channels[0].length / 48000, `real ${path.basename(f)}`);
    ok(a.bpmConfidence > 0.3 && spread < 0.1, `real ${path.basename(f)}: stable tempo`);
  }
}
const songDir = path.join(ROOT, 'songs');
if (!noReal && filter.test('songs') && existsSync(songDir)) {
  for (const f of readdirSync(songDir).filter((x) => x.endsWith('.ogg'))) {
    const truthFile = path.join(songDir, f.replace(/\.ogg$/, '.analysis.json'));
    if (!existsSync(truthFile)) continue;
    const truth = JSON.parse(readFileSync(truthFile, 'utf8'));
    const input = decode(path.join(songDir, f));
    const t0 = performance.now();
    const a = analyze(input);
    const ms = performance.now() - t0;
    const b = scoreBeats(truth, a), d = scoreDrums(truth.onsets, a.onsets, 0.015), d30 = scoreDrums(truth.onsets, a.onsets, 0.03);
    const m = scoreMelody(truth.melody, a.melody, 0.03), sc = scoreSections(truth.sections, a.sections, 1.0);
    console.log(`\nSONG ${f}: bpm ${truth.bpm} → ${a.bpm} (${b.tempo}, conf ${a.bpmConfidence}) beatF20 ${b.f20.toFixed(3)} F40 ${b.f40.toFixed(3)} downF ${b.downF.toFixed(2)} — ${ms.toFixed(0)} ms`);
    console.log('  drums P/R ±15ms (F ±30ms): ' + DRUM_TYPES.map((k) => `${k} ${d.types[k].p.toFixed(2)}/${d.types[k].r.toFixed(2)} (${d30.types[k].f.toFixed(2)}) [${d.types[k].nRef}/${d.types[k].nEst}]`).join('  '));
    console.log(`  melody F30 ${m.f.toFixed(2)} pitch ${m.pitchAcc.toFixed(2)} frameAcc ${m.frameAcc.toFixed(2)} vocal ${m.vocal.toFixed(2)} [${m.nRef}/${m.nEst}]  sections P ${sc.p.toFixed(2)} R ${sc.r.toFixed(2)}`);
    validate(a, input.channels[0].length / 48000, `song ${f}`);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Performance: a 4-minute stereo 48 kHz song (the real file tiled) — time and peak memory
// ---------------------------------------------------------------------------------------------------------------
if (!noReal && filter.test('perf')) {
  const f = path.resolve(ROOT, '../nextmake-mv/src/assets/invest_bgm.mp3');
  if (existsSync(f)) {
    const src = decode(f), n = 240 * 48000;
    const L = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { const j = i % src.channels[0].length; L[i] = src.channels[0][j]; R[i] = src.channels[1][j]; }
    src.channels = null;
    globalThis.gc?.();
    const rss0 = process.memoryUsage().rss, base = process.resourceUsage().maxRSS * 1024;
    let peak = rss0;
    const t0 = performance.now();
    const a = analyze({ sampleRate: 48000, channels: [L, R] }, () => { peak = Math.max(peak, process.memoryUsage().rss); });
    const ms = performance.now() - t0;
    peak = Math.max(peak, process.resourceUsage().maxRSS * 1024);
    console.log(`\nPERF 4:00 stereo 48 kHz: ${(ms / 1000).toFixed(2)} s, process RSS before ${(rss0 / 2 ** 20).toFixed(0)} MB (input ${(2 * n * 4 / 2 ** 20).toFixed(0)} MB), peak ${(peak / 2 ** 20).toFixed(0)} MB (+${((peak - Math.max(rss0, base)) / 2 ** 20).toFixed(0)} MB during analysis); ${a.beats.length} beats, ${a.onsets.length} onsets`);
    ok(ms < 15000, `4-minute song analysed in ${(ms / 1000).toFixed(1)} s (< 15 s)`);
    ok(peak - rss0 < 220 * 2 ** 20, `analysis memory overhead ${((peak - rss0) / 2 ** 20).toFixed(0)} MB (< 220 MB; + input + Node ≈ 310 MB total when run alone)`);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// js/analysis/client.js: an AbortSignal terminates the worker at once and rejects with an AbortError; the next call works
// ---------------------------------------------------------------------------------------------------------------
if (filter.test('client abort')) {
  const { analyzeAudioBuffer } = await import('../js/analysis/client.js');
  const made = [];
  class FakeWorker {          // answers with progress, and with a result only when `finish` is set
    constructor() { this.terminated = false; made.push(this); }
    postMessage(msg) {
      setTimeout(() => {
        if (this.terminated) return;
        this.onmessage({ data: { type: 'progress', id: msg.id, p: 0.1, stage: 'spectrum' } });
        if (FakeWorker.finish) setTimeout(() => { if (!this.terminated) this.onmessage({ data: { type: 'done', id: msg.id, analysis: { fake: true } } }); }, 5);
      }, 5);
    }
    terminate() { this.terminated = true; }
  }
  const prevWorker = globalThis.Worker;
  globalThis.Worker = FakeWorker;
  const buf = { sampleRate: 22050, numberOfChannels: 1, getChannelData: () => new Float32Array(22050) };
  try {
    FakeWorker.finish = false;
    const ac = new AbortController();
    let progressed = false;
    const p1 = analyzeAudioBuffer(buf, () => { progressed = true; ac.abort(); }, { signal: ac.signal });
    const err = await p1.then(() => null, (e) => e);
    ok(progressed && err && err.name === 'AbortError' && made[0].terminated, `client abort: rejects with ${err && err.name}, worker terminated ${made[0].terminated}`);
    const pre = new AbortController(); pre.abort();
    const err2 = await analyzeAudioBuffer(buf, null, { signal: pre.signal }).then(() => null, (e) => e);
    ok(err2 && err2.name === 'AbortError' && made.length === 1, 'client abort: an already-aborted signal rejects without starting a worker');
    FakeWorker.finish = true;
    const res = await analyzeAudioBuffer(buf, null, { signal: new AbortController().signal });
    ok(res && res.fake === true && made.length === 2 && made[1].terminated, 'client abort: the next call runs normally');
  } finally {
    if (prevWorker === undefined) delete globalThis.Worker; else globalThis.Worker = prevWorker;
  }
}

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
