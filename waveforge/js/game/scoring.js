// js/game/scoring.js — the score rules as pure functions (no three.js, no DOM).
// The chart generator computes `stats.maxScore` with the same formula; js/game/session.js uses these helpers.
//
//   note hit : combo += 1; multiplier = multiplierForCombo(combo); points = round(noteBase × (0.5 + 0.5 × quality)) × multiplier
//   bead     : combo += 1; multiplier = multiplierForCombo(combo); points = SCORE.bead × multiplier
//   maxScore : notes and beads merged by time (notes first at equal times), every note with quality 1

import { SCORE, TIMING } from '../core/constants.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Multiplier (1..4) for a combo count: i + 1 for the largest i with combo >= SCORE.comboSteps[i].
 * @param {number} combo
 * @returns {number}
 */
export function multiplierForCombo(combo) {
  const steps = SCORE.comboSteps;
  let m = 1;
  for (let i = 0; i < steps.length; i++) if (combo >= steps[i]) m = i + 1;
  return m;
}

/**
 * Progress 0..1 from the current multiplier step towards the next one (1 at the highest multiplier).
 * @param {number} combo
 * @returns {number}
 */
export function multiplierProgress(combo) {
  const steps = SCORE.comboSteps;
  const m = multiplierForCombo(combo);
  if (m >= steps.length) return 1;
  return clamp01((combo - steps[m - 1]) / (steps[m] - steps[m - 1]));
}

/**
 * Rank for a share of the maximum score. A failed run is always 'F'.
 * @param {number} percent 0..1
 * @param {boolean} [failed]
 * @returns {string} 'SS' | 'S' | 'A' | 'B' | 'C' | 'D' | 'F'
 */
export function rankForPercent(percent, failed = false) {
  if (failed) return 'F';
  const ranks = SCORE.ranks;
  for (let i = 0; i < ranks.length; i++) if (percent >= ranks[i][1]) return ranks[i][0];
  return ranks[ranks.length - 1][0];
}

/**
 * Points of one note hit.
 * @param {number} quality 0..1
 * @param {number} multiplier the multiplier AFTER the combo was increased for this hit
 */
export function notePoints(quality, multiplier) {
  return Math.round(SCORE.noteBase * (0.5 + 0.5 * clamp01(quality))) * multiplier;
}

/** Points of one collected bead (multiplier after the combo was increased for it). */
export function beadPoints(multiplier) { return SCORE.bead * multiplier; }

/**
 * Judgement word for a timing error.
 * @param {number} absError |hit time − note.t| in seconds (must be <= TIMING.window)
 * @returns {'perfect'|'great'|'good'}
 */
export function judgementFor(absError) {
  return absError <= TIMING.perfect ? 'perfect' : absError <= TIMING.great ? 'great' : 'good';
}

/** Timing errors below this (s) count as flawless: full timing quality. */
export const TIMING_FLAT = 0.015;

/**
 * Timing part of the quality: 1 inside ±TIMING_FLAT, falling linearly to 0 at TIMING.window.
 * @param {number} absError seconds
 * @returns {number} 0..1
 */
export function timingQuality(absError) {
  if (absError <= TIMING_FLAT) return 1;
  return clamp01(1 - (absError - TIMING_FLAT) / (TIMING.window - TIMING_FLAT));
}

/**
 * The array itself when it is already sorted by `t`, otherwise a sorted copy (stable). Missing → [].
 * @template T
 * @param {T[]|undefined|null} arr
 * @returns {T[]}
 */
export function sortedByTime(arr) {
  if (!arr || arr.length === 0) return [];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i].t < arr[i - 1].t) return arr.slice().sort((a, b) => a.t - b.t);
  }
  return arr;
}

/**
 * What every note and bead is worth in a flawless run (quality 1, nothing missed).
 * The arrays are aligned with sortedByTime(chart.notes) / sortedByTime(chart.beads).
 * @param {{notes?: {t:number}[], beads?: {t:number}[]}} chart
 * @returns {{notes: number[], beads: number[], total: number}}
 */
export function idealPoints(chart) {
  const notes = sortedByTime(chart && chart.notes);
  const beads = sortedByTime(chart && chart.beads);
  const outNotes = new Array(notes.length);
  const outBeads = new Array(beads.length);
  let i = 0, j = 0, combo = 0, total = 0;
  while (i < notes.length || j < beads.length) {
    const takeNote = j >= beads.length || (i < notes.length && notes[i].t <= beads[j].t);
    combo += 1;
    const m = multiplierForCombo(combo);
    if (takeNote) { const p = SCORE.noteBase * m; outNotes[i++] = p; total += p; }
    else { const p = SCORE.bead * m; outBeads[j++] = p; total += p; }
  }
  return { notes: outNotes, beads: outBeads, total };
}

/**
 * The best possible score of a chart: all notes hit with quality 1 and all beads collected, in time order.
 * @param {{notes?: {t:number}[], beads?: {t:number}[]}} chart
 * @returns {number}
 */
export function maxScoreOf(chart) { return idealPoints(chart).total; }
