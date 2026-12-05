// js/chart/rules.js — the playability numbers of the chart generator and the geometry that goes with them (pure).
// The generator writes to these limits; tests/chart.mjs and tools/chart-dump.mjs check against the same tables.
import { GRID, DEFAULT_EYE_HEIGHT, HIT_Z, shotX, shotY, DIFFICULTIES, SCORE, DIR_VECTORS } from '../core/constants.js';
import { WEAPONS, kindForHand } from '../core/weapons.js';

export const DIFF_IDS = Object.freeze(DIFFICULTIES.map((d) => d.id));
/** Index 0..3 of a difficulty id (unknown → normal). */
export function diffIndex(id) { const i = DIFF_IDS.indexOf(id); return i < 0 ? 1 : i; }

/** Share of the slash density each kind gets (per hand). */
export const KIND_DENSITY = Object.freeze({ slash: 1, smash: 0.6, punch: 1, shot: 0.55, guard: 0.7 });
/** Minimum time (s) between two notes of one hand holding a blade, by difficulty index. */
export const SLASH_GAP = Object.freeze([0.6, 0.36, 0.24, 0.17]);
/** Factor on SLASH_GAP for the other kinds (wind-up of a hammer, aiming time of a blaster …). */
export const KIND_GAP = Object.freeze({ slash: 1, punch: 1, guard: 1.2, smash: 1.9, shot: 1.7 });
/** Extra factor for the staff: the same end twice needs half a turn of the rod. */
export const STAFF_GAP = 1.3;
/** Minimum time (s) between any two notes that are not simultaneous, by difficulty index. */
export const ANY_GAP = Object.freeze([0.38, 0.22, 0.14, 0.095]);
/** … and for the staff, whose rod has to turn back between any two cuts. */
export const STAFF_ANY_GAP = Object.freeze([0.45, 0.28, 0.22, 0.17]);
/** The staff gets this share of the slash density: a rod cannot change its turn as fast as two blades alternate. */
export const STAFF_DENSITY = 0.75;
/** Minimum time (s) between any two non-simultaneous notes for a loadout. */
export function anyGapFor(loadout, di) { return loadout.left === 'staff' ? Math.max(ANY_GAP[di], STAFF_ANY_GAP[di]) : ANY_GAP[di]; }
/** Hand travel speed limit (m/s, lane geometry at the default eye height) between consecutive things of one hand. */
export const MELEE_SPEED = Object.freeze([1.8, 2.6, 3.6, 4.6]);
export const KIND_SPEED = Object.freeze({ slash: 1, punch: 1, smash: 0.8, guard: 0.6 });
/** Aim travel limit of a blaster hand (degrees per second, seen from the eye). */
export const SHOT_DEG = Object.freeze([35, 50, 70, 95]);
/** A hand that rests this long (s) may start its next cut in any direction. */
export const RESET_GAP = 0.6;
/** No note, bead or mine this long (s) before a wall arrives and after it has passed. */
export const WALL_CLEAR = 0.6;
/** Bead chains are their own phrase. The chain's hand rests chainClear(beatLen) s before the first bead and after the
 *  last; the other hand rests CHAIN_OTHER_CLEAR s around the chain (so nothing at all sits at the chain head); no wall
 *  or mine within CHAIN_HAZARD_CLEAR s of a bead. A chain needs CHAIN_MIN beads. */
export const CHAIN_OTHER_CLEAR = 0.25;
export const CHAIN_HAZARD_CLEAR = 0.5;
export const CHAIN_MIN = 3;
export function chainClear(beatLen) { return Math.max(0.6, beatLen); }
/** First note not before this time; nothing in the last END_CLEAR seconds. */
export const FIRST_NOTE = 2.0;
export const END_CLEAR = 0.5;
/** Window (s) of stats.peakNps. */
export const PEAK_WINDOW = 4;
export const COL_M = GRID.colSpacing;
export const ROW_M = 0.26 * DEFAULT_EYE_HEIGHT;

/** Minimum gap (s) between two notes of a hand holding `weapon` at difficulty index di. */
export function handMinGap(weapon, di) {
  const w = WEAPONS[weapon] || WEAPONS.blade;
  return SLASH_GAP[di] * KIND_GAP[w.kind] * (w.twoHanded ? STAFF_GAP : 1);
}

/** Target notes per second of a full-energy section for this difficulty object and loadout (both hands together). */
export function scaledNps(difficulty, loadout) {
  return difficulty.nps * (KIND_DENSITY[kindForHand(loadout, 0)] + KIND_DENSITY[kindForHand(loadout, 1)]) / 2 * (loadout.left === 'staff' ? STAFF_DENSITY : 1);
}

/** Distance (m) between two lane positions of melee notes. */
export function meleeDist(ax, ay, bx, by) { return Math.hypot((ax - bx) * COL_M, (ay - by) * ROW_M); }

/** Angle (degrees) between two shot targets as seen from the eye. */
export function shotAngle(ax, ay, bx, by) {
  const e = DEFAULT_EYE_HEIGHT, z = HIT_Z.shot;
  const x1 = shotX(ax), y1 = shotY(ay) - e, x2 = shotX(bx), y2 = shotY(by) - e;
  const c = (x1 * x2 + y1 * y2 + z * z) / Math.sqrt((x1 * x1 + y1 * y1 + z * z) * (x2 * x2 + y2 * y2 + z * z));
  return Math.acos(c > 1 ? 1 : c) * 180 / Math.PI;
}

/** How far a hand travels between two positions: metres for melee kinds, degrees for shot. */
export function travelAmount(kind, ax, ay, bx, by) { return kind === 'shot' ? shotAngle(ax, ay, bx, by) : meleeDist(ax, ay, bx, by); }
/** The speed limit that goes with travelAmount (m/s or deg/s). */
export function travelLimit(kind, di) { return kind === 'shot' ? SHOT_DEG[di] : MELEE_SPEED[di] * KIND_SPEED[kind]; }
/** True when a hand can get from a to b in dt seconds. */
export function travelOk(kind, di, ax, ay, bx, by, dt) { return travelAmount(kind, ax, ay, bx, by) <= travelLimit(kind, di) * dt + 1e-6; }

/** Distance (m) from lane point p to the lane segment a–b. */
export function segDist(px, py, ax, ay, bx, by) {
  const X = (px - ax) * COL_M, Y = (py - ay) * ROW_M, dx = (bx - ax) * COL_M, dy = (by - ay) * ROW_M;
  const l2 = dx * dx + dy * dy;
  let u = l2 > 0 ? (X * dx + Y * dy) / l2 : 0;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  return Math.hypot(X - u * dx, Y - u * dy);
}

/** Distance (m) from lane point p to the segment that starts at lane point a and runs (ox, oy) metres from it. */
export function segDistOff(px, py, ax, ay, ox, oy) {
  const X = (px - ax) * COL_M, Y = (py - ay) * ROW_M, l2 = ox * ox + oy * oy;
  let u = l2 > 0 ? (X * ox + Y * oy) / l2 : 0;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  return Math.hypot(X - u * ox, Y - u * oy);
}

const SWING = [0, 0, 0, 0];
/**
 * Where a weapon comes from and goes to around its note, in metres relative to the note: [approachX, approachY,
 * exitX, exitY] (a reused array), or null when the note is not swung through (shield, shot, straight punch, round gem).
 */
export function swingOf(kind, dir) {
  if (kind === 'smash') { SWING[0] = 0; SWING[1] = 0.9; SWING[2] = 0; SWING[3] = -0.35; return SWING; }   // wind-up above, blow down
  if (dir >= 8 || (kind !== 'slash' && kind !== 'punch')) return null;
  const v = DIR_VECTORS[dir], r = kind === 'slash' ? 0.6 : 0.45;
  SWING[0] = -v[0] * r; SWING[1] = -v[1] * r; SWING[2] = v[0] * r; SWING[3] = v[1] * r;
  return SWING;
}

/** Best possible score: notes and beads merged by time (notes first at equal times), combo multiplier as in SCORE. */
export function maxScoreOf(notes, beads) {
  let i = 0, j = 0, combo = 0, score = 0;
  const steps = SCORE.comboSteps;
  while (i < notes.length || j < beads.length) {
    const isNote = j >= beads.length || (i < notes.length && notes[i].t <= beads[j].t);
    combo++;
    let mult = 1;
    for (let k = 0; k < steps.length; k++) if (combo >= steps[k]) mult = 1 + k;
    score += (isNote ? SCORE.noteBase : SCORE.bead) * mult;
    if (isNote) i++; else j++;
  }
  return score;
}

/** Deterministic hash of three integers → [0, 1). Used for choices that must repeat when the music repeats. */
export function hash01(a, b, c) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x165667b1, 0x27d4eb2f);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
