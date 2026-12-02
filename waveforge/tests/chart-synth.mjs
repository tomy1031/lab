// tests/chart-synth.mjs — synthetic Analyses for the chart tests and for tools/chart-dump.mjs (no audio involved):
// a small "composer" that writes beats, drum onsets, a lead line, sections and an energy curve from a description,
// plus degenerate analyses that a real analyser might produce on difficult input.
import { makeRng } from '../js/core/rng.js';

const STYLES = {
  // positions in 16ths of a 4/4 bar → [type, strength, pan]
  rock: { kick: [0, 8, 10], snare: [4, 12] },
  four: { kick: [0, 4, 8, 12], snare: [4, 12] },
  dnb: { kick: [0, 10], snare: [4, 12] },
  half: { kick: [0], snare: [8] },
  none: { kick: [], snare: [] },
};
const SCALE = [0, 2, 4, 7, 9];                        // major pentatonic
const RHYTHMS = [[0, 2, 4, 6, 8, 12], [0, 3, 6, 8, 10, 12], [0, 4, 6, 8, 11, 14], [2, 4, 6, 10, 12, 14], [0, 2, 3, 6, 8, 12, 14]];
export const DEFAULT_FORM = [
  { label: 'intro', bars: 4, energy: 0.35, drums: 'half', hats: 8, melody: 'phrase' },
  { label: 'verse', bars: 8, energy: 0.6, drums: 'rock', hats: 8, melody: 'phrase' },
  { label: 'build', bars: 4, energy: 0.75, drums: 'four', hats: 16, melody: 'long', roll: true },
  { label: 'drop', bars: 8, energy: 1, drums: 'four', hats: 16, melody: 'vocal' },
  { label: 'break', bars: 8, energy: 0.3, drums: 'none', hats: 0, melody: 'long' },
  { label: 'verse', bars: 8, energy: 0.65, drums: 'dnb', hats: 16, melody: 'phrase' },
  { label: 'build', bars: 4, energy: 0.8, drums: 'four', hats: 16, melody: 'long', roll: true },
  { label: 'chorus', bars: 8, energy: 1, drums: 'rock', hats: 16, melody: 'vocal' },
  { label: 'outro', bars: 4, energy: 0.4, drums: 'half', hats: 8, melody: 'phrase' },
];

/**
 * Compose a valid Analysis.
 * @param {number|string} seed
 * @param {{bpm?: number, meter?: number, form?: object[], offset?: number, jitter?: number, drift?: number, repeat?: number}} [o]
 *   form: sections { label, bars, energy, drums, hats (0 | 8 | 16), melody ('none'|'phrase'|'long'|'vocal'), roll }
 * @returns {import('../js/core/types.js').Analysis}
 */
export function makeSong(seed = 1, o = {}) {
  const rng = makeRng(`song-${seed}`);
  const bpm = o.bpm || rng.pick([92, 104, 120, 128, 140, 150, 168, 174]);
  const meter = o.meter || 4, offset = o.offset === undefined ? 0.35 : o.offset, jit = o.jitter === undefined ? 0.006 : o.jitter;
  let form = o.form || DEFAULT_FORM;
  if (o.repeat) { const f = []; for (let i = 0; i < o.repeat; i++) f.push(...form.slice(i ? 1 : 0, i === o.repeat - 1 ? form.length : form.length - 1)); form = f; }
  const beats = [], downbeats = [], onsets = [], melody = [], sections = [], values = [];
  const J = () => (jit ? rng.range(-jit, jit) : 0);
  let t = offset, root = 62 + rng.int(6), deg = 5 + rng.int(4);
  const pitchOf = (d) => root + 12 * Math.floor(d / 5) + SCALE[((d % 5) + 5) % 5];
  for (const sec of form) {
    const t0 = sections.length ? t : 0;
    const style = STYLES[sec.drums] || STYLES.none, rhythm = rng.pick(RHYTHMS);
    for (let bar = 0; bar < sec.bars; bar++) {
      const bl = 60 / (bpm * (1 + (o.drift || 0) * Math.sin(beats.length / 23))), six = bl / 4, n16 = meter * 4;
      downbeats.push(beats.length);
      for (let b = 0; b < meter; b++) beats.push(t + b * bl);
      const lastBar = bar === sec.bars - 1;
      for (let s = 0; s < n16; s++) {
        const ts = t + s * six;
        if (sec.roll && lastBar && s >= n16 / 2) { onsets.push({ t: ts + J(), type: 'snare', strength: 0.5 + 0.5 * (s - n16 / 2) / (n16 / 2), pan: 0.1 }); continue; }
        if (style.kick.includes(s)) onsets.push({ t: ts + J(), type: 'kick', strength: s === 0 ? 1 : 0.86, pan: 0 });
        if (style.snare.includes(s)) onsets.push({ t: ts + J(), type: 'snare', strength: 0.9, pan: 0.1 });
        if (sec.hats && s % (16 / sec.hats) === 0) onsets.push({ t: ts + J(), type: 'hat', strength: s % 4 === 0 ? 0.6 : s % 2 === 0 ? 0.45 : 0.3, pan: s % 4 < 2 ? -0.4 : 0.4 });
        if (lastBar && !sec.roll && sec.drums !== 'none' && s >= n16 - 4 && s % 2 === 1) onsets.push({ t: ts + J(), type: 'perc', strength: 0.55, pan: s % 4 === 1 ? -0.6 : 0.6 });
      }
      // lead line
      const vocal = sec.melody === 'vocal' ? 1 : 0;
      if (sec.melody === 'phrase' || (sec.melody === 'vocal' && bar % 2 === 0)) {
        const steps = rhythm.filter((s) => s < n16);
        steps.forEach((s, i) => {
          deg = Math.max(0, Math.min(14, deg + rng.pick([-2, -1, -1, 1, 1, 2])));
          const next = i + 1 < steps.length ? steps[i + 1] : n16;
          melody.push({ t: t + s * six + J(), dur: (next - s) * six * 0.85, pitch: pitchOf(deg), strength: i === 0 ? 0.9 : 0.7, vocal });
        });
      } else if (sec.melody === 'vocal') {             // answer bar: two short notes and a held one
        for (const [s, len] of [[0, 2], [2, 2], [4, 9]]) {
          deg = Math.max(0, Math.min(14, deg + rng.pick([-2, -1, 1, 2])));
          melody.push({ t: t + s * six + J(), dur: len * six * 0.95, pitch: pitchOf(deg), strength: 0.85, vocal });
        }
      } else if (sec.melody === 'long') {
        for (const [s, len] of bar % 2 ? [[0, 12]] : [[0, 7], [8, 7]]) {
          if (s >= n16) continue;
          deg = Math.max(0, Math.min(14, deg + rng.pick([-3, -2, -1, 1, 2, 3])));
          melody.push({ t: t + s * six + J(), dur: Math.min(len, n16 - s) * six * 0.95, pitch: pitchOf(deg), strength: 0.8, vocal: rng.chance(0.5) ? 1 : 0.2 });
        }
      }
      t += meter * bl;
    }
    sections.push({ t0, t1: t, energy: sec.energy, label: sec.label });
  }
  const duration = t + 2.5;
  sections[sections.length - 1].t1 = duration;
  for (let x = 0; x < duration; x += 0.25) { const s = sections.find((q) => x < q.t1) || sections[sections.length - 1]; values.push(Math.max(0, Math.min(1, s.energy + rng.range(-0.05, 0.05)))); }
  onsets.sort((a, b) => a.t - b.t); melody.sort((a, b) => a.t - b.t);
  return { version: 1, duration, bpm, bpmConfidence: 0.9, beats, downbeats, meter, onsets, melody, sections, energy: { step: 0.25, values } };
}

/** Analyses that are poor, odd or broken: name → Analysis. All must still give a valid, playable chart. */
export function degenerateAnalyses() {
  const base = () => makeSong(7, { bpm: 126 });
  const out = {};
  out['no-melody'] = { ...base(), melody: [] };
  out['no-drums'] = { ...base(), onsets: [] };
  { const a = base(); out['wrong-downbeats'] = { ...a, downbeats: a.downbeats.map((d, i) => Math.min(a.beats.length - 1, d + 1 + (i % 5 === 0 ? 1 : 0))) }; }
  { const a = makeSong(8, { bpm: 137 }); const beats = []; for (let x = 0; x < a.duration; x += 0.5) beats.push(x); out['no-tempo'] = { ...a, bpm: 120, bpmConfidence: 0, beats, downbeats: beats.map((_, i) => i).filter((i) => i % 4 === 0) }; }
  out['short-20s'] = makeSong(9, { bpm: 132, form: [{ label: 'intro', bars: 2, energy: 0.5, drums: 'half', hats: 8, melody: 'phrase' }, { label: 'chorus', bars: 7, energy: 1, drums: 'rock', hats: 16, melody: 'vocal' }] });
  out['long-10min'] = makeSong(10, { bpm: 124, repeat: 6 });
  { const a = base(); const rng = makeRng('mg'); const onsets = []; for (let x = 0.5; x < a.duration - 0.2; x += 0.03) onsets.push({ t: x, type: rng.pick(['hat', 'perc', 'kick', 'snare', 'hat']), strength: rng(), pan: rng.range(-1, 1) }); out['machine-gun'] = { ...a, onsets, melody: [] }; }
  out.empty = {};
  out['duration-only'] = { duration: 45 };
  { const a = base(); out['beats-only'] = { version: 1, duration: a.duration, bpm: a.bpm, bpmConfidence: 0.8, beats: a.beats, downbeats: a.downbeats, meter: 4, onsets: [], melody: [], sections: [], energy: { step: 0.25, values: a.energy.values.map(() => 0.5) } }; }
  { const a = base(); out.silence = { ...a, onsets: [], melody: [], bpmConfidence: 0, energy: { step: 0.25, values: a.energy.values.map(() => 0) } }; }
  {
    const a = base(), rng = makeRng('garbage');
    const onsets = a.onsets.slice().sort(() => rng() - 0.5);
    onsets.push({ t: NaN, type: 'kick', strength: 1, pan: 0 }, { t: -3, type: 'snare' }, { t: 1e9, type: 'hat' }, null, { t: 20, type: 'cowbell', strength: 7, pan: -9 });
    const melody = a.melody.map((m, i) => (i % 9 === 0 ? { ...m, dur: -1, pitch: NaN } : m)).concat([{ t: 'x' }, undefined]);
    out.garbage = { ...a, meter: 0, onsets, melody, downbeats: [-4, 2.5, 99999, 3], sections: [{ t0: 30, t1: 10 }, { t0: 5, t1: 50, energy: 4, label: 'weird' }, { t0: 40, t1: 70, energy: NaN }], energy: null, bpmConfidence: NaN };
  }
  out.waltz = makeSong(11, { bpm: 150, meter: 3 });
  out['fast-200'] = makeSong(12, { bpm: 200 });
  out['slow-62'] = makeSong(13, { bpm: 62, form: DEFAULT_FORM.map((s) => ({ ...s, bars: Math.max(2, s.bars / 2) })) });
  out.drift = makeSong(14, { bpm: 110, drift: 0.03 });
  return out;
}
