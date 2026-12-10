// tests/key.mjs — the song-key estimator and the hit tuning (js/audio/key.js) against the five built-in songs, whose
// keys are set in tools/music/songs/*.mjs, plus old / partial / random analyses (they must fall back: confidence low).
// Run: node tests/key.mjs
import { readFileSync } from 'node:fs';
import { estimateKey, nearestDegree, HitTuning, KEY_CONFIDENT, PENTATONIC, CHIME_MIDI, TUNE_LO } from '../js/audio/key.js';

let failed = 0;
const check = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) failed++; };
const PC = { c: 0, 'c#': 1, d: 2, 'd#': 3, e: 4, f: 5, 'f#': 6, g: 7, 'g#': 8, a: 9, 'a#': 10, b: 11 };
const pentaSet = (k) => PENTATONIC[k.mode].map((d) => (k.tonic + d) % 12).sort((a, b) => a - b).join(',');

// --- the five built-in songs (ground truth: the key / scale of their score) ----------------------------------------
const root = new URL('..', import.meta.url);
const songs = ['wf-abyss', 'wf-aurora', 'wf-crystal', 'wf-ignition', 'wf-lantern'];
let right = 0, confident = 0;
for (const id of songs) {
  const src = readFileSync(new URL(`tools/music/songs/${id}.mjs`, root), 'utf8');
  const m = /key:\s*'([a-g]#?)',\s*scale:\s*'(major|minor)'/.exec(src);
  const truth = { tonic: PC[m[1]], mode: m[2] };
  const analysis = JSON.parse(readFileSync(new URL(`songs/${id}.analysis.json`, root), 'utf8'));
  const k = estimateKey(analysis);
  const ok = k.tonic === truth.tonic && k.mode === truth.mode;
  if (ok) right++;
  const tune = new HitTuning(analysis);
  if (tune.confident) confident++;
  // a confident estimate must at least share the true key's pentatonic set (else the chime plays out of key)
  check(ok || !tune.confident, `${id}: ${k.name} (truth ${m[1].toUpperCase()} ${m[2]}) confidence ${k.confidence.toFixed(2)}${tune.confident ? ' → tuned' : ' → untuned'} ${ok ? '' : '(wrong key, but not confident)'}`);
  if (tune.confident) {
    check(pentaSet(k) === pentaSet(truth), `${id}: tuned to the true pentatonic set`);
    // every melody note maps to a degree of the scale, inside the tuned octave, and the rate matches
    let good = true;
    for (const n of analysis.melody) {
      const mi = tune.midiAt(n.t + Math.min(0.02, n.dur / 2)), r = tune.rateAt(n.t + Math.min(0.02, n.dur / 2));
      const rel = (((mi - k.tonic) % 12) + 12) % 12;
      if (!PENTATONIC[k.mode].includes(rel) || mi < TUNE_LO || mi >= TUNE_LO + 12 || Math.abs(r - Math.pow(2, (mi - CHIME_MIDI) / 12)) > 1e-6) { good = false; break; }
    }
    check(good, `${id}: every hit on a melody note gets a pentatonic degree in MIDI ${TUNE_LO}…${TUNE_LO + 11}`);
    // nearest: a melody note already on the scale keeps its pitch class
    let same = 0, onScale = 0;
    for (const n of analysis.melody) {
      const rel = (((Math.round(n.pitch) - k.tonic) % 12) + 12) % 12;
      if (!PENTATONIC[k.mode].includes(rel)) continue;
      onScale++;
      if ((tune.midiAt(n.t + 0.01) - Math.round(n.pitch)) % 12 === 0) same++;
    }
    check(same / onScale > 0.9, `${id}: hits follow the melody (${same}/${onScale} on-scale melody notes keep their pitch class)`);
  }
}
console.log(`key estimator: ${right}/5 keys right, ${confident}/5 confident enough to tune`);
check(right >= 4, `at least 4 of the 5 built-in keys right (${right})`);
check(confident >= 3, `at least 3 of the 5 songs tuned (${confident})`);

// --- nearestDegree --------------------------------------------------------------------------------------------------
const am = { tonic: 9, mode: 'minor' };      // A C D E G
check(nearestDegree(am, 69) % 12 === 9 && nearestDegree(am, 70.4) % 12 === 9 && nearestDegree(am, 70.6) % 12 === 0 && nearestDegree(am, 66) % 12 === 7,
  'nearest pentatonic degree (A minor: 69 → A, 70.4 → A, 70.6 → C, 66 → G)');
check([40, 60, 85, 100].every((p) => { const x = nearestDegree(am, p); return x >= TUNE_LO && x < TUNE_LO + 12; }), 'folded into the tuned octave');

// --- old, partial, broken and random analyses: never throw, low confidence → untuned ------------------------------
let s = 7;
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const random = { bpm: 120, melody: Array.from({ length: 300 }, (_, i) => ({ t: i * 0.3, dur: 0.25, pitch: 55 + Math.floor(rnd() * 24), strength: 0.5 })) };
const cases = {
  'no analysis': null,
  'empty object': {},
  'no melody (old analysis)': { version: 1, bpm: 120, beats: [0, 0.5], onsets: [] },
  'melody not an array': { melody: 'x' },
  'empty melody': { melody: [] },
  'three notes': { melody: [{ t: 0, dur: 1, pitch: 60 }, { t: 1, dur: 1, pitch: 64 }, { t: 2, dur: 1, pitch: 67 }] },
  'broken values': { bpm: 'fast', downbeats: [99], beats: null, melody: [{ t: 'a', pitch: NaN }, null, { pitch: 1e9 }, { t: 1, pitch: 62 }, {}] },
  'notes without dur / strength': { melody: Array.from({ length: 6 }, (_, i) => ({ t: i, pitch: [57, 60, 64][i % 3] })) },
  'random pitches': random,
};
for (const [name, a] of Object.entries(cases)) {
  let k = null, tune = null, err = null;
  try { k = estimateKey(a); tune = new HitTuning(a); tune.rateAt(1); tune.midiAt(1e9); } catch (e) { err = e; }
  check(!err && k && Number.isFinite(k.confidence) && !tune.confident && tune.rateAt(3) === 0,
    `${name}: no throw, confidence ${k ? k.confidence.toFixed(2) : '—'} < ${KEY_CONFIDENT} → today's sounds${err ? ' — ' + err.message : ''}`);
}

// --- lookup between notes and outside the melody ----------------------------------------------------------------------
{
  const a = JSON.parse(readFileSync(new URL('songs/wf-ignition.analysis.json', root), 'utf8'));
  const tune = new HitTuning(a);
  const first = a.melody[0].t;
  check(tune.confident && tune.rateAt(-5) > 0 && tune.rateAt(first - 0.05) === tune.rateAt(first + 0.01) && tune.rateAt(1e4) > 0, 'before, between and after the melody: a degree (the next / last note, else the tonic)');
  const t0 = performance.now();
  let acc = 0; for (let i = 0; i < 200000; i++) acc += tune.rateAt((i * 0.0013) % a.duration);
  const us = (performance.now() - t0) / 200000 * 1000;
  check(us < 2 && acc > 0, `lookup cost ${us.toFixed(3)} µs per hit`);
}

console.log(failed ? `\n${failed} check(s) FAILED` : '\nall key checks passed');
process.exit(failed ? 1 : 0);
