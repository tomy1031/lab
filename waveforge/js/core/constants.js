// js/core/constants.js — the numbers every module agrees on (pure; no three.js, no DOM).
// Units: metres, seconds, radians. Right-handed, Y up. The player stands at the origin and faces −Z.
// Hands: 0 = left, 1 = right.

export const APP_NAME = 'WAVEFORGE';
export const VERSION = '1.0.0';
export const LEFT = 0;
export const RIGHT = 1;

// ---------------------------------------------------------------------------------------------------------------
// Play space: notes arrive on a 4 × 3 grid in front of the player.
// Chart positions are in lane units: x = column 0..3 (left → right), y = row 0..2 (low → high). Floats are allowed.
// ---------------------------------------------------------------------------------------------------------------
export const GRID = Object.freeze({ cols: 4, rows: 3, colSpacing: 0.45 });
export const DEFAULT_EYE_HEIGHT = 1.6;

/** World x (m) of lane position x (0..3). */
export function laneX(x) { return (x - 1.5) * GRID.colSpacing; }
/** World y (m) of lane row y (0..2) for a player whose eyes are at eyeHeight. Rows ≈ waist / chest / head. */
export function laneY(y, eyeHeight = DEFAULT_EYE_HEIGHT) { return eyeHeight * (0.53 + 0.26 * y); }

/** z (m, negative = in front) where a note of each kind is at its hit time `t`. Melee kinds fly through this plane. */
export const HIT_Z = Object.freeze({ slash: -0.95, smash: -0.85, punch: -0.6, guard: -0.5, shot: -9.0 });

/** Shot targets do not come to the player: they hover on a wide far wall at z = HIT_Z.shot. */
export function shotX(x) { return (x - 1.5) * 1.5; }
export function shotY(y, eyeHeight = DEFAULT_EYE_HEIGHT) { return eyeHeight * 0.75 + y * 0.95; }

/** Collider radius (m) of each thing. Views scale their meshes to match. */
export const RADIUS = Object.freeze({ slash: 0.2, smash: 0.21, punch: 0.18, guard: 0.16, shot: 0.42, bead: 0.075, mine: 0.17, head: 0.11 });

/**
 * Slash notes as cubes (settings.noteShape 'cube', the default): the drawn cube IS the collider — an oriented box of
 * half edge `half` (m), turned about Z by cubeAngle(dir) so its arrow points along the cut (diagonals: turned 45°).
 * With noteShape 'flat' the slash collider is the sphere RADIUS.slash as before.
 */
export const CUBE = Object.freeze({ half: 0.2 });
/** Note shapes of settings.noteShape. */
export const NOTE_SHAPES = Object.freeze(['cube', 'flat']);

// ---------------------------------------------------------------------------------------------------------------
// Directions: the way the weapon must travel through the note, as the player sees it (x right, y up).
// ---------------------------------------------------------------------------------------------------------------
export const DIR = Object.freeze({ N: 0, NE: 1, E: 2, SE: 3, S: 4, SW: 5, W: 6, NW: 7, ANY: 8 });
const S = Math.SQRT1_2;
/** Unit vectors [x, y] for DIR 0..7; [0, 0] for ANY. */
export const DIR_VECTORS = Object.freeze([[0, 1], [S, S], [1, 0], [S, -S], [0, -1], [-S, -S], [-1, 0], [-S, S], [0, 0]]);
/** Angle (rad) of a direction, clockwise from "up" as the player sees it. ANY → 0. */
export function dirAngle(dir) { return dir >= 8 ? 0 : dir * Math.PI / 4; }
/** Roll (rad, about +Z, counter-clockwise as the player sees it) of a slash note so that its mark (+Y) points along dir. ANY → 0. */
export function cubeAngle(dir) { return dir >= 8 ? 0 : -dirAngle(dir); }
/** The opposite direction (N ↔ S …). ANY stays ANY. */
export function dirOpposite(dir) { return dir >= 8 ? 8 : (dir + 4) % 8; }
/** Smallest angle (rad, 0..π) between two directions 0..7. */
export function dirDelta(a, b) { const d = Math.abs(a - b) % 8; return (d > 4 ? 8 - d : d) * Math.PI / 4; }

// ---------------------------------------------------------------------------------------------------------------
// Judgement, score, energy
// ---------------------------------------------------------------------------------------------------------------
/** |hit time − note.t| limits in seconds. A contact outside `window` does not count. */
export const TIMING = Object.freeze({ perfect: 0.045, great: 0.09, window: 0.16 });

export const SCORE = Object.freeze({
  noteBase: 100,                 // points for a note = round(noteBase × (0.5 + 0.5 × quality)) × multiplier, quality 0..1
  bead: 10,                      // points for a bead × multiplier
  comboSteps: [0, 8, 24, 48],    // combo needed for multiplier ×1, ×2, ×3, ×4
  ranks: [['SS', 0.95], ['S', 0.9], ['A', 0.8], ['B', 0.65], ['C', 0.5], ['D', 0]], // by score / maxScore; a failed run is 'F'
});

/**
 * Energy (life) 0..1 by difficulty. The run stops at 0 unless settings.noFail; with a `floor` it never gets that far:
 * easy never throws anyone out. Break-even share of notes hit: easy ≈ 0.6, normal ≈ 0.63, hard ≈ 0.8, expert ≈ 0.9
 * (tests/energy.mjs plays beginners of every kind against these numbers).
 */
export const ENERGY_RULES = Object.freeze({
  easy: Object.freeze({ start: 0.6, perfect: 0.02, great: 0.018, good: 0.015, bead: 0.003, miss: -0.03, bad: -0.02, mine: -0.06, wallPerSec: -0.08, floor: 0.26 }),
  normal: Object.freeze({ start: 0.6, perfect: 0.018, great: 0.016, good: 0.014, bead: 0.003, miss: -0.03, bad: -0.024, mine: -0.08, wallPerSec: -0.15, floor: 0 }),
  hard: Object.freeze({ start: 0.55, perfect: 0.014, great: 0.011, good: 0.008, bead: 0.002, miss: -0.052, bad: -0.042, mine: -0.1, wallPerSec: -0.2, floor: 0 }),
  expert: Object.freeze({ start: 0.5, perfect: 0.012, great: 0.008, good: 0.004, bead: 0.002, miss: -0.1, bad: -0.08, mine: -0.15, wallPerSec: -0.25, floor: 0 }),
});
/** The energy numbers of a difficulty id (unknown → normal). */
export function energyRule(id) { return ENERGY_RULES[id] || ENERGY_RULES.normal; }

/** Slash: the swing must be within this angle of the note's direction, and at least this fast at the contact point. */
export const SLASH = Object.freeze({ maxAngle: Math.PI / 3, minSpeed: 1.2, fullSpeed: 6.0 });
/** Smash: hammer head speed limits (m/s): below min = bad hit, at full = full power score. */
export const SMASH = Object.freeze({ minSpeed: 2.0, fullSpeed: 7.0 });
/** Punch: speed along the required direction (forward for ANY, sideways for E/W hooks, up for N uppercuts). */
export const PUNCH = Object.freeze({
  minSpeed: 1.0, fullSpeed: 4.5,
  // hooks (E / W) and uppercuts (N) are arcs: the fist also travels forward. The move counts when the fist is fast
  // enough overall, goes at least `minAlong` m/s the required way and is within ~78° of it (along ≥ minRatio × speed)
  minAlong: 0.4, minRatio: 0.2,
});
/** Guard: the shield face must look at the incoming bolt (dot of shield normal and −Z of the bolt path ≥ minFacing). */
export const GUARD = Object.freeze({ minFacing: 0.35, bashSpeed: 1.5 });
/** Shot: the target must be within the aim cone (degrees) when the trigger is pressed inside TIMING.window. */
export const SHOT = Object.freeze({ aimDeg: 4.0, perfectAimDeg: 1.5 });

// ---------------------------------------------------------------------------------------------------------------
// Difficulty
// ---------------------------------------------------------------------------------------------------------------
/**
 * speed: approach speed of melee notes (m/s) before settings.speedScale. lead: seconds a note is visible before its hit time.
 * nps: target notes per second (both hands together) in a full-energy section, for slash weapons.
 */
export const DIFFICULTIES = Object.freeze([
  { id: 'easy', name: 'やさしい', en: 'EASY', speed: 9, lead: 2.0, nps: 1.3 },
  { id: 'normal', name: 'ふつう', en: 'NORMAL', speed: 11, lead: 1.8, nps: 2.3 },
  { id: 'hard', name: 'むずかしい', en: 'HARD', speed: 13, lead: 1.6, nps: 3.6 },
  { id: 'expert', name: '達人', en: 'EXPERT', speed: 15.5, lead: 1.5, nps: 5.2 },
]);
export function difficultyById(id) { return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[1]; }

// ---------------------------------------------------------------------------------------------------------------
// Obstacles
// ---------------------------------------------------------------------------------------------------------------
/**
 * Wall cross-sections (world x / y in metres). `top` starts at eyeHeight × topFrac: duck under it.
 * A wall occupies z from its front face to front − dur × speed; its front face reaches z = 0 at wall.t.
 */
export const WALLS = Object.freeze({
  left: { x0: -1.25, x1: -0.2, y0: 0, y1: 3.2 },
  right: { x0: 0.2, x1: 1.25, y0: 0, y1: 3.2 },
  top: { x0: -1.25, x1: 1.25, topFrac: 0.84, y1: 3.2 },
});

// ---------------------------------------------------------------------------------------------------------------
// Colours. Left is always a warm colour, right always a cool one; hazards (mines, walls) are crimson.
// ---------------------------------------------------------------------------------------------------------------
export const HAZARD_COLOR = 0xff2a55;
export const PALETTES = Object.freeze({
  ember: { name: '琥珀と蒼', left: 0xffa033, right: 0x33ccff, accent: 0xfff1c9 },
  coral: { name: '珊瑚と氷', left: 0xff7a59, right: 0x7af0ff, accent: 0xe8fbff },
  gold: { name: '金と翠', left: 0xffb84d, right: 0x66ffcc, accent: 0xf4ffe9 },
  rose: { name: '薔薇と空', left: 0xff5c8a, right: 0x5cc8ff, accent: 0xffe3f0 },
  sun: { name: '陽と菫', left: 0xffcf40, right: 0xa98bff, accent: 0xfff7d6 },
  crimson: { name: '紅と水', left: 0xff4d6d, right: 0x4de1ff, accent: 0xffffff },
});

/** Fonts available offline on Quest (Noto Sans CJK JP is a system font there) and on desktops. Use for canvas text. */
export const FONT_STACK = '"Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", system-ui, sans-serif';
