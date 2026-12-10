// tests/analysis-file.mjs — js/store/analysis-file.js in Node: the analysis-file validator (valid files, every kind of
// broken or hostile input), the export builder, and the offset auto-alignment on synthetic click tracks and on the
// built-in songs (when ffmpeg is installed).
//   node tests/analysis-file.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  validateAnalysisFile, buildAnalysisFile, analysisFileName, onsetEnvelope, estimateOffset, alignPulses, shiftAnalysis, LIMITS,
} from '../js/store/analysis-file.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const check = (name, cond, extra) => {
  if (cond) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 400) : '')); }
};
const t0 = Date.now();
const clone = (x) => JSON.parse(JSON.stringify(x));
const jp = /[ぁ-んァ-ン一-龯]/;

/** A small valid analysis file of `dur` seconds. */
function sample(dur = 30) {
  const beats = []; for (let t = 0.5; t < dur; t += 0.5) beats.push(Math.round(t * 1e4) / 1e4);
  const onsets = beats.map((t, i) => ({ t, type: i % 2 ? 'snare' : 'kick', strength: 0.8, pan: 0 }));
  return {
    format: 'waveforge-analysis', formatVersion: 1, title: 'テスト', artist: 'Forge',
    audio: { fileName: 'test.ogg', bytes: 12345, duration: dur },
    analyzer: { name: 'pc-tool', version: '3', createdAt: '2026-12-01T00:00:00Z' },
    analysis: {
      version: 1, duration: dur, bpm: 120, bpmConfidence: 0.9, beats, downbeats: [0, 4, 8], meter: 4, onsets,
      melody: [{ t: 1, dur: 0.5, pitch: 64, strength: 0.7, vocal: 0.2, confidence: 0.9 }],
      sections: [{ t0: 0, t1: dur, energy: 0.5, label: 'verse' }],
      energy: { step: 0.25, values: new Array(Math.ceil(dur / 0.25)).fill(0.4) },
    },
  };
}

// ----------------------------------------------------------------------------------------------------- valid
{
  const f = sample();
  const v = validateAnalysisFile(f);
  check('valid file: ok, no problems', v.ok && v.problems.length === 0, v.problems);
  check('valid file: analysis identical to the input', JSON.stringify(v.analysis) === JSON.stringify(f.analysis));
  check('valid file: title / artist / analyzer name / audio', v.title === 'テスト' && v.artist === 'Forge' && v.analyzerName === 'pc-tool'
    && v.audio.duration === 30 && v.audio.bytes === 12345 && v.audio.fileName === 'test.ogg', v);
  check('valid file: JSON text accepted too', validateAnalysisFile(JSON.stringify(f)).ok);
  const g = sample(); g.extra = { anything: 1 }; g.analysis.somethingNew = [1, 2]; delete g.title; delete g.analyzer;
  const vg = validateAnalysisFile(g);
  check('unknown fields ignored, optional ones may be missing', vg.ok && !('somethingNew' in vg.analysis) && vg.title === '' && vg.analyzerName === '', vg.problems);
  const h = sample(); h.analysis.onsets[0].strength = 7; h.analysis.onsets[1].pan = -3; h.analysis.melody[0].confidence = 2; h.analysis.melody[0].vocal = -1;
  h.analysis.onsets.reverse(); h.title = 'x'.repeat(500);
  const vh = validateAnalysisFile(h);
  check('out-of-range values clamped, unsorted onsets sorted, long title cut', vh.ok && vh.analysis.onsets.some((o) => o.strength === 1) && vh.analysis.onsets.some((o) => o.pan === -1)
    && vh.analysis.melody[0].confidence === 1 && vh.analysis.melody[0].vocal === 0 && vh.analysis.onsets[0].t === 0.5 && vh.title.length === 200, vh.problems);
  const k = sample(); delete k.analysis.downbeats; delete k.analysis.meter; delete k.analysis.energy;
  const vk = validateAnalysisFile(k);
  check('missing downbeats / meter / energy get defaults', vk.ok && vk.analysis.meter === 4 && vk.analysis.downbeats[1] === 4 && vk.analysis.energy.values.length === 120, vk.problems);
}

// ----------------------------------------------------------------------------------------------------- rejected
const rejects = [
  ['not an object', 42],
  ['null', null],
  ['array', [1, 2]],
  ['broken JSON text', '{"format": "waveforge-analysis", '],
  ['wrong format', (() => { const f = sample(); f.format = 'other'; return f; })()],
  ['missing formatVersion', (() => { const f = sample(); delete f.formatVersion; return f; })()],
  ['newer formatVersion', (() => { const f = sample(); f.formatVersion = 2; return f; })(), /新しい形式/],
  ['missing audio.duration', (() => { const f = sample(); delete f.audio.duration; return f; })()],
  ['duration as a string', (() => { const f = sample(); f.audio.duration = '30'; return f; })()],
  ['analysis missing', (() => { const f = sample(); delete f.analysis; return f; })()],
  ['analysis.duration ≠ audio.duration', (() => { const f = sample(); f.analysis.duration = 40; return f; })()],
  ['bpm NaN (null in JSON)', (() => { const f = sample(); f.analysis.bpm = NaN; return f; })()],
  ['bpm as a string', (() => { const f = sample(); f.analysis.bpm = '120'; return f; })()],
  ['beats not an array', (() => { const f = sample(); f.analysis.beats = { 0: 1 }; return f; })()],
  ['three beats', (() => { const f = sample(); f.analysis.beats = [1, 2, 3]; f.analysis.downbeats = [0]; return f; })()],
  ['beats not strictly increasing', (() => { const f = sample(); f.analysis.beats[5] = f.analysis.beats[4]; return f; })()],
  ['beat with Infinity', (() => { const f = sample(); f.analysis.beats[3] = Infinity; return f; })()],
  ['beat after the end', (() => { const f = sample(); f.analysis.beats.push(45); return f; })()],
  ['negative beat', (() => { const f = sample(); f.analysis.beats.unshift(-0.2); return f; })()],
  ['onset with unknown type', (() => { const f = sample(); f.analysis.onsets[2].type = 'cowbell'; return f; })()],
  ['onset time as a string', (() => { const f = sample(); f.analysis.onsets[2].t = '1.5'; return f; })()],
  ['onset strength as a string', (() => { const f = sample(); f.analysis.onsets[2].strength = 'loud'; return f; })()],
  ['onset that is a number', (() => { const f = sample(); f.analysis.onsets[2] = 5; return f; })()],
  ['melody with zero duration', (() => { const f = sample(); f.analysis.melody[0].dur = 0; return f; })()],
  ['melody pitch null', (() => { const f = sample(); f.analysis.melody[0].pitch = null; return f; })()],
  ['sections overlapping', (() => { const f = sample(); f.analysis.sections = [{ t0: 0, t1: 20, energy: 0.5, label: 'intro' }, { t0: 10, t1: 30, energy: 0.5, label: 'drop' }]; return f; })()],
  ['downbeat index out of range', (() => { const f = sample(); f.analysis.downbeats = [0, 4, 9999]; return f; })()],
  ['energy values with a string', (() => { const f = sample(); f.analysis.energy.values[3] = 'x'; return f; })()],
  ['huge beats array', (() => { const f = sample(30); f.analysis.beats = Array.from({ length: LIMITS.beats + 1 }, (_, i) => i * 0.001); return f; })(), /多すぎ/],
  ['huge onsets array', (() => { const f = sample(); f.analysis.onsets = Array.from({ length: LIMITS.onsets + 1 }, () => ({ t: 1, type: 'kick', strength: 1, pan: 0 })); return f; })(), /多すぎ/],
  ['huge melody array', (() => { const f = sample(); f.analysis.melody = new Array(LIMITS.melody + 1).fill(f.analysis.melody[0]); return f; })(), /多すぎ/],
  ['too many sections', (() => { const f = sample(); f.analysis.sections = new Array(LIMITS.sections + 1).fill({ t0: 0, t1: 1, energy: 0, label: 'verse' }); return f; })(), /多すぎ/],
];
for (const [name, input, re] of rejects) {
  let v, threw = null;
  try { v = validateAnalysisFile(input); } catch (e) { threw = e.message; }
  check(`rejected: ${name}`, !threw && v && !v.ok && !v.analysis && v.problems.length > 0 && v.problems.every((p) => jp.test(p)) && (!re || re.test(v.problems[0])),
    threw || (v && v.problems));
}

// hostile input: prototype pollution keys, getters that throw, deep junk
{
  const text = JSON.stringify(sample()).replace('"format":', '"__proto__": {"polluted": true}, "constructor": {"prototype": {"polluted": true}}, "format":')
    .replace('"beats":', '"__proto__": {"polluted": true}, "beats":');
  const v = validateAnalysisFile(JSON.parse(text));
  check('prototype-pollution keys: accepted, nothing polluted', v.ok && ({}).polluted === undefined && Object.prototype.polluted === undefined
    && Object.getPrototypeOf(v.analysis) === Object.prototype, v.problems);
  const evil = sample();
  Object.defineProperty(evil.analysis, 'beats', { get() { throw new Error('boom'); }, enumerable: true });
  let threw = false, ve;
  try { ve = validateAnalysisFile(evil); } catch (e) { threw = true; }
  check('a getter that throws: never throws, rejected', !threw && !ve.ok && ve.problems.length === 1, ve && ve.problems);
  const p = new Proxy({}, { get() { throw new Error('proxy'); }, has() { throw new Error('proxy'); }, getOwnPropertyDescriptor() { throw new Error('proxy'); } });
  let vp; threw = false;
  try { vp = validateAnalysisFile(p); } catch (e) { threw = true; }
  check('a hostile Proxy: never throws', !threw && !vp.ok);
  const t = Date.now();
  const big = sample(600);
  big.analysis.onsets = Array.from({ length: LIMITS.onsets }, (_, i) => ({ t: i * 0.009, type: 'hat', strength: 0.5, pan: 0 }));
  const vb = validateAnalysisFile(big);
  check(`60 000 onsets (the limit) accepted in ${Date.now() - t} ms`, vb.ok && Date.now() - t < 2000, vb.problems);
}

// ----------------------------------------------------------------------------------------------------- analysis versions
{
  const { ANALYSIS_VERSION } = await import('../js/analysis/analyze.js');
  const withV = (v) => { const f = sample(); f.analysis.version = v; return validateAnalysisFile(f); };
  const ok = [];
  for (let v = 1; v <= ANALYSIS_VERSION; v++) { const r = withV(v); ok.push(r.ok && r.analysis.version === v); }
  check(`analysis versions 1 … ${ANALYSIS_VERSION} (current) accepted and kept`, ANALYSIS_VERSION >= 2 && ok.every(Boolean), ok);
  const fut = withV(ANALYSIS_VERSION + 7);
  check('a future analysis version is handled as before (accepted, version kept as written)', fut.ok && fut.analysis.version === ANALYSIS_VERSION + 7, fut.problems);
  const none = (() => { const f = sample(); delete f.analysis.version; return validateAnalysisFile(f); })();
  check('no analysis version → 1 (oldest, so it counts as outdated on a device)', none.ok && none.analysis.version === 1, none.problems);
}

// ----------------------------------------------------------------------------------------------------- build / names
{
  const f = sample();
  const built = buildAnalysisFile({ analysis: f.analysis, title: 'A/B: "曲"?', artist: 'X', audio: { fileName: 'a.ogg', bytes: 10, duration: 30 } });
  const v = validateAnalysisFile(JSON.parse(JSON.stringify(built)));
  check('build → validate round-trip identical', v.ok && JSON.stringify(v.analysis) === JSON.stringify(f.analysis) && v.analyzerName === 'waveforge-dsp' && built.formatVersion === 1, v.problems);
  check('file names: safe characters + .wfa.json', analysisFileName('A/B: "曲"?') === 'A B 曲.wfa.json' && analysisFileName('') === 'song.wfa.json' && analysisFileName('...') === 'song.wfa.json',
    [analysisFileName('A/B: "曲"?'), analysisFileName('')]);
  for (const id of ['wf-ignition', 'wf-abyss', 'wf-aurora', 'wf-crystal', 'wf-lantern']) {
    const p = path.join(ROOT, 'songs', id + '.analysis.json');
    if (!fs.existsSync(p)) continue;
    const a = JSON.parse(fs.readFileSync(p, 'utf8'));
    const vb = validateAnalysisFile(clone(buildAnalysisFile({ analysis: a, audio: { duration: a.duration } })));
    check(`built-in ${id}: its analysis passes the check unchanged`, vb.ok && JSON.stringify(vb.analysis) === JSON.stringify(a), vb.problems);
  }
}

// ----------------------------------------------------------------------------------------------------- beatRise
{
  const f = sample(); f.analysis.beatRise = f.analysis.beats.flatMap(() => [0.9, 0.1, 0.5, 0.2]);
  const v = validateAnalysisFile(clone(f));
  check('beatRise kept (round-trip identical)', v.ok && JSON.stringify(v.analysis) === JSON.stringify(f.analysis), v.problems);
  const g = clone(f); g.analysis.beatRise[3] = 'x';
  const h = clone(f); h.analysis.beatRise = h.analysis.beatRise.concat(new Array(50).fill(0));
  check('beatRise: a string or too many values → rejected', !validateAnalysisFile(g).ok && !validateAnalysisFile(h).ok);
  const sh = shiftAnalysis(v.analysis, -0.6);
  check('shift drops 4 beatRise values per dropped beat', sh.beatRise.length === v.analysis.beatRise.length - 4);
}

// ----------------------------------------------------------------------------------------------------- shift
{
  const a = sample().analysis;
  const s = shiftAnalysis(a, -0.6);
  check('shift: times moved, events before 0 dropped, downbeats follow', s.beats[0] === 0.4 && s.beats.length === a.beats.length - 1 && s.downbeats[0] === 3
    && s.onsets[0].t === 0.4 && s.melody[0].t === 0.4 && s.sections[0].t0 === 0 && s.sections[0].t1 === 30 && a.beats[0] === 0.5, s.beats.slice(0, 3));
}

// ----------------------------------------------------------------------------------------------------- auto-alignment
{
  const sr = 22050, secs = 20, half = 0.25;
  const click = new Float32Array(sr * secs);
  for (let i = 0; i < click.length; i++) { const t = i / sr, tl = t % half; click[i] = Math.sin(2 * Math.PI * 440 * t) * (tl < 0.02 ? 0.6 : 0.05); }
  const env = onsetEnvelope([click], sr);
  const errs = [];
  for (const shift of [0.04, -0.023, 0.0137, 0.07, -0.065]) {
    const onsets = []; for (let k = 0; k * half < secs; k++) onsets.push({ t: k * half + shift, type: k % 2 ? 'snare' : 'kick', strength: 1 });
    const r = estimateOffset(env, alignPulses({ onsets, beats: [] }));
    errs.push(Math.abs(r.lag + shift) * 1000);
    check(`align: click track shifted by ${(shift * 1000).toFixed(1)} ms → lag ${(r.lag * 1000).toFixed(2)} ms, clear`, r.clear && Math.abs(r.lag + shift) < 0.003, r);
  }
  console.log(`info align: click-track error max ${Math.max(...errs).toFixed(2)} ms`);
  const on0 = []; for (let k = 0; k * half < secs; k++) on0.push({ t: k * half, type: 'kick', strength: 1 });
  const r0 = estimateOffset(env, alignPulses({ onsets: on0 }));
  check(`align: unshifted → |lag| ${(Math.abs(r0.lag) * 1000).toFixed(2)} ms < 8 ms`, Math.abs(r0.lag) < 0.008, r0);
  // ambiguous: a click every 50 ms → two equal peaks
  const dense = new Float32Array(sr * secs);
  for (let i = 0; i < dense.length; i++) { const t = i / sr; dense[i] = Math.sin(2 * Math.PI * 440 * t) * (t % 0.05 < 0.01 ? 0.6 : 0.05); }
  const on2 = []; for (let k = 0; k < secs / 0.05; k++) on2.push({ t: k * 0.05 + 0.025, type: 'kick', strength: 1 });
  check('align: periodic clicks every 50 ms → not clear', !estimateOffset(onsetEnvelope([dense], sr), alignPulses({ onsets: on2 })).clear);
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const on3 = []; for (let t = 0.3; t < secs; t += 0.2 + rnd() * 0.6) on3.push({ t, type: 'snare', strength: 1 });
  check('align: hits unrelated to the audio → not clear', !estimateOffset(env, alignPulses({ onsets: on3 })).clear);
  check('align: silence → not clear', !estimateOffset(onsetEnvelope([new Float32Array(sr * 5)], sr), alignPulses({ onsets: on0 })).clear);
  check('align: no channels → empty envelope', onsetEnvelope([], 48000).length === 0);
}

// the built-in songs, decoded by ffmpeg: shifted analyses are found again
let ffmpeg = true;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { ffmpeg = false; }
if (ffmpeg) {
  for (const id of ['wf-ignition', 'wf-lantern']) {
    const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(ROOT, 'songs', id + '.ogg'), '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], { maxBuffer: 2 ** 31 });
    const all = new Float32Array(buf.buffer, buf.byteOffset, buf.length >> 2);
    const n = all.length >> 1, L = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
    const a = JSON.parse(fs.readFileSync(path.join(ROOT, 'songs', id + '.analysis.json'), 'utf8'));
    const env = onsetEnvelope([L, R], 48000);
    const out = [];
    let ok = true;
    for (const sh of [0, 0.04, -0.03]) {
      const r = estimateOffset(env, alignPulses(shiftAnalysis(a, sh)));
      out.push(`${sh * 1000}→${(r.lag * 1000).toFixed(1)}`);
      ok = ok && r.clear && Math.abs(r.lag + sh) < 0.004;
    }
    check(`align: built-in ${id}: shifts found within ±4 ms (${out.join(', ')} ms)`, ok);
  }
} else console.log('skip built-in alignment (ffmpeg not installed)');

console.log(`${failed ? 'FAILED' : 'passed'} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(failed ? 1 : 0);
