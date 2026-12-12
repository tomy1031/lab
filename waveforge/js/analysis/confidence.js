// js/analysis/confidence.js — how sure the analyser is that an onset / a lead-note onset is a real, audible event at
// exactly that instant (pure). `confidence` 0..1 is calibrated on the built-in songs against their exact ground truth:
// among the events with confidence ≥ c, about a share c (or more) lies within ±25 ms of a true drum hit or a true lead-
// note onset (tests/analysis-bench.mjs prints the calibration).
// Cues: the position on the metrical grid (16ths, and 8th / 16th triplets when the song uses them — a drum hit between
// the grid lines is nearly always a false detection or a second detection of one sound), how far the flux rose over
// its adaptive threshold, the relative strength. Lead notes take their onset time from a coinciding percussive onset
// (±30 ms), else from a coinciding spectral-flux event (refined to the attack); a lead note with no energy onset at
// its start (a pitch that only takes over, a glide, a tail) gets a low confidence and keeps its time.
import { clamp, percentile } from './dsp.js';
import { refineAttacks } from './onsets.js';

/** Window (s) in which a lead note and an energy onset are the same event. */
const MEL_SNAP = 0.03;

/**
 * Distance (s) of t to the song's rhythmic grid, from the beat times; the triplet grid joins when the drums use it.
 * @returns {(t:number)=>number}
 */
export function gridDistance(beats, onsets) {
  const n = beats.length;
  const lower = (t) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (beats[m] <= t) lo = m + 1; else hi = m; } return lo - 1; };
  const phase = (t) => {
    let i = lower(t);
    if (i < 0) i = 0;
    if (i > n - 2) i = n - 2;
    const iv = beats[i + 1] - beats[i];
    return { f: (t - beats[i]) / iv, iv };
  };
  const dq = (f, q) => Math.abs(f * q - Math.round(f * q)) / q;
  // triplets: a clear share of the drum hits sits on the 1/3 or 1/6 grid and off the 1/4 grid
  let on4 = 0, on3 = 0;
  if (n >= 2) {
    for (const o of onsets) {
      const { f, iv } = phase(o.t);
      const d4 = dq(f, 4) * iv, d6 = dq(f, 6) * iv;
      if (d4 < 0.012) on4++;
      else if (d6 < 0.012) on3++;
    }
  }
  const trip = on3 > 0.12 * (on3 + on4);
  const dist = (t) => {
    if (n < 2) return 0;
    const { f, iv } = phase(t);
    let d = dq(f, 4) * iv;
    if (trip) d = Math.min(d, dq(f, 6) * iv);
    return d;
  };
  // how tight the playing is: a quantised track sits within a few ms of the grid, a live drummer spreads wider — the
  // on-grid width follows (from the 70th percentile of the hits' distances)
  const ds = onsets.map((o) => dist(o.t)).filter((d) => d < 0.06);
  dist.width = clamp(1.5 * (percentile(ds, 0.7) || 0), 0.014, 0.035);
  return dist;
}

/** 1 on the grid, falling to 0 between grid lines. `soft` 0..1: the beat is uncertain, the grid says less (→ 1: no
 *  evidence either way, so a song without a steady beat keeps its hits). */
function onGrid(d, soft, width = 0.014) {
  const g = 1 - clamp((d - width) / 0.012, 0, 1);
  return soft + (1 - soft) * g;
}

const DRUM_BASE = { kick: 0.995, snare: 0.99, hat: 0.985, perc: 0.6 };
const DRUM_OFF = { kick: 0.25, snare: 0.6, hat: 0.8, perc: 0.3 };

/**
 * Attach `confidence` to every onset (in place).
 * @param {Array<{t:number,type:string,strength:number,ev?:object}>} onsets
 * @param {(t:number)=>number} grid   gridDistance()
 * @param {number} bpmConf 0..1
 */
export function onsetConfidence(onsets, grid, bpmConf) {
  const soft = clamp(1 - bpmConf / 0.5, 0, 1);
  for (const o of onsets) {
    const base = DRUM_BASE[o.type] ?? 0.6, off = DRUM_OFF[o.type] ?? 0.3;
    const g = onGrid(grid(o.t), soft, grid.width);
    let c = off + (base - off) * g;
    const r = o.ev ? o.ev.rmax : 3;
    if (o.type === 'hat') {
      // soft hats barely over the threshold: shakers, noise, a cymbal's swell
      if (r < 2.5) c *= o.ev && o.ev.nr && o.ev.nr[4] < 0.06 ? 0.75 : 0.95;   // … and far softer than the song's hats
      if (o.strength < 0.5) c *= 0.96;
    } else if (o.type === 'kick' && r < 4) c *= 0.95;
    o.confidence = clamp(c, 0, 1);
  }
}

/**
 * Lead-note onsets: move each note to the energy onset at its start and attach `confidence` (in place; the note's end
 * stays). Notes without an energy onset keep their time and get a low confidence; fast ornaments are down-weighted.
 * @param {Array<{t:number,dur:number}>} melody  time-sorted
 * @param {Array<{t:number,confidence:number}>} onsets  typed percussive onsets, time-sorted
 * @param {Array<{t:number,ratio:Float32Array}>} events  all flux events of onsets.js (time-sorted)
 * @param {(t:number)=>number} grid
 * @param {number} bpmConf
 * @param {object} src   full-rate audio for the attack refinement (as detectOnsets)
 */
export function melodyConfidence(melody, onsets, events, grid, bpmConf, src) {
  const soft = clamp(1 - bpmConf / 0.5, 0, 1);
  const nearest = (list, t) => {
    let lo = 0, hi = list.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t < t) lo = m + 1; else hi = m; }
    let best = null;
    for (const j of [lo - 1, lo]) if (j >= 0 && j < list.length && (!best || Math.abs(list[j].t - t) < Math.abs(best.t - t))) best = list[j];
    return best && Math.abs(best.t - t) <= MEL_SNAP ? best : null;
  };
  const toRefine = [];
  for (const m of melody) {
    const end = m.t + m.dur;
    const o = nearest(onsets, m.t);
    let c;
    if (o) {
      m.t = o.t;
      c = Math.min(0.99, o.confidence);
    } else {
      const e = nearest(events, m.t);
      if (e) {
        // a mid-band (300 Hz – 5 kHz) flux rise over its threshold marks a played note, not a pitch taking over
        const x = Math.max(e.ratio[2], e.ratio[3]);
        const b = x >= 1.5 ? 0.92 : x >= 1 ? 0.87 : x >= 0.7 ? 0.55 : 0.3;
        const g = onGrid(grid(e.t), soft, grid.width);
        c = b * (0.05 + 0.95 * g);
        toRefine.push({ m, ev: e });
      } else c = 0.05;
    }
    m.confidence = c;
    m._end = end;
  }
  if (toRefine.length) {
    const ref = refineAttacks(toRefine.map((q) => ({ ev: q.ev, type: 'mel' })), src);
    toRefine.forEach((q, k) => { const t = ref[k].t; q.m.t = Math.abs(t - q.ev.t) <= 0.02 ? t : q.ev.t; });
  }
  // ornaments: very short notes right before the next one
  for (let k = 0; k < melody.length; k++) {
    const m = melody[k], nx = melody[k + 1];
    m.dur = Math.max(0.02, m._end - m.t);
    delete m._end;
    if (m.dur < 0.09 && nx && nx.t - m.t < 0.13) m.confidence *= 0.6;
  }
  // snapping may have reordered two notes, or put two on one onset: keep the order, drop exact duplicates
  melody.sort((a, b) => a.t - b.t);
  for (let k = melody.length - 1; k > 0; k--) {
    if (melody[k].t - melody[k - 1].t < 0.012) {
      const a = melody[k - 1], b = melody[k], end = Math.max(a.t + a.dur, b.t + b.dur);
      const keep = b.confidence > a.confidence ? b : a;
      keep.dur = end - keep.t;
      melody.splice(keep === b ? k - 1 : k, 1);
    }
  }
}

/**
 * Local onset strength at every quarter-beat of the grid: `beatRise[4·i + q]` belongs to beats[i] + q/4 of that beat
 * (the last beat uses the interval before it). 0..1: the largest onset-envelope value within ±25 ms, over the song's
 * strong onsets (98th percentile of the envelope's peaks), with the local floor taken off. The chart generator fills
 * sparse parts from it (positions where something audibly starts even if the drum typing found nothing confident).
 * @param {number[]} beats
 * @param {Float32Array} odf  onset envelope (tempo.js), at frameRate
 */
export function beatRiseOf(beats, odf, frameRate) {
  const n = beats.length, out = new Array(Math.max(0, 4 * n)).fill(0);
  if (n < 2 || !odf || !odf.length) return out;
  const peaks = [];
  for (let i = 1; i < odf.length - 1; i++) if (odf[i] > 0 && odf[i] >= odf[i - 1] && odf[i] > odf[i + 1]) peaks.push(odf[i]);
  const ref = percentile(peaks, 0.98) || 1;
  const w = Math.max(1, Math.round(0.025 * frameRate));
  for (let i = 0; i < n; i++) {
    const iv = i + 1 < n ? beats[i + 1] - beats[i] : beats[i] - beats[i - 1];
    for (let q = 0; q < 4; q++) {
      const c = Math.round((beats[i] + (q * iv) / 4) * frameRate);
      let m = 0;
      for (let k = Math.max(0, c - w); k <= Math.min(odf.length - 1, c + w); k++) if (odf[k] > m) m = odf[k];
      out[4 * i + q] = clamp(m / ref, 0, 1);
    }
  }
  return out;
}
