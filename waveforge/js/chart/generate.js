// js/chart/generate.js — the chart generator (pure; Node, worker or page). Turns the analysis of any song into a
// level written for the weapons the player chose:
//   timeline.js  the sounds on the beat grid, as weighted candidates          (steps 1–2)
//   select.js    walls, bead chains, density curve → notes, hands             (steps 3, 5a, 6a)
//   write.js     per-weapon positions / directions, bead paths                (steps 4, 5b)
//   extras.js    mines, world cues, stats                                     (steps 6b–8)
//   rules.js     the playability numbers all of them (and the tests) share
import { difficultyById } from '../core/constants.js';
import { normalizeLoadout, kindForHand, loadoutKey } from '../core/weapons.js';
import { makeRng, hashString } from '../core/rng.js';
import { diffIndex, handMinGap, scaledNps, anyGapFor, KIND_DENSITY } from './rules.js';
import { prepare } from './timeline.js';
import { planWalls, planChains, selectNotes, sectionFactors } from './select.js';
import { findRepeats } from './repeat.js';
import { writeChart } from './write.js';
import { placeMines, buildEvents, computeStats } from './extras.js';

/**
 * Generate a chart. Deterministic for the same inputs; never throws on a sparse or broken analysis (where the
 * analysis has nothing, notes simply follow the beat and carry src 'beat').
 * @param {import('../core/types.js').Analysis} analysis
 * @param {{difficulty?: 'easy'|'normal'|'hard'|'expert', loadout?: import('../core/types.js').Loadout,
 *   seed?: number|string, walls?: boolean, mines?: boolean, repeats?: boolean, dynamics?: boolean, debug?: object}} [opts]
 *   walls / mines default to on (they only ever appear on hard and expert); repeats (a phrase that comes back gets the
 *   same lanes, directions and hands: repeat.js) and dynamics (quiet parts thinned, the loudest filled up by as much:
 *   select.js sectionFactors) default to on, and with both off the chart is the one of the generator before them;
 *   debug, when given, receives counters.
 * @returns {import('../core/types.js').Chart}
 */
export function generateChart(analysis, opts = {}) {
  const diff = difficultyById(opts.difficulty), di = diffIndex(diff.id);
  const loadout = normalizeLoadout(opts.loadout);
  const kinds = [kindForHand(loadout, 0), kindForHand(loadout, 1)];
  const seedStr = `${opts.seed === undefined || opts.seed === null ? 1 : opts.seed}|${diff.id}|${loadoutKey(loadout)}`;
  const rng = makeRng(seedStr);
  const minGap = [handMinGap(loadout.left, di), handMinGap(loadout.right, di)];
  const dens = [KIND_DENSITY[kinds[0]], KIND_DENSITY[kinds[1]]];
  const cfg = {
    di, diff, loadout, kinds, staff: loadout.left === 'staff', seedInt: hashString(seedStr) | 0,
    minGap, solo: [minGap[0] * 1.5, minGap[1] * 1.5], anyGap: anyGapFor(loadout, di), G: Math.max(minGap[0], minGap[1]),
    share: [dens[0] / (dens[0] + dens[1]), dens[1] / (dens[0] + dens[1])], fullNps: scaledNps(diff, loadout),
    walls: di >= 2 && opts.walls !== false,
    // no mines for two blasters (nothing would ever touch them) nor for the staff (its rod sweeps the whole plane)
    mines: di >= 2 && opts.mines !== false && !(kinds[0] === 'shot' && kinds[1] === 'shot') && loadout.left !== 'staff',
    dyn: opts.dynamics !== false, rep: null, secF: null,
    dbg: { dropped: 0, relaxed: 0 },
    tiers: opts.debug ? [] : null,
  };
  const tl = prepare(analysis, di);
  if (opts.repeats !== false) cfg.rep = findRepeats(tl);
  const shape = sectionFactors(tl, cfg);
  cfg.secF = shape.f;
  const { walls, reserved } = planWalls(tl, cfg, rng);
  const chains = planChains(tl, cfg, reserved, rng);
  const assigned = selectNotes(tl, cfg, reserved, chains);
  const { notes, beads } = writeChart(tl, cfg, assigned, chains);
  const mines = placeMines(tl, cfg, notes, beads, reserved, rng);
  const events = buildEvents(tl, analysis, assigned);
  // debug.tiers: per note, what placed it (0 a confident sound; 1 a weaker detection on the grid; 2 the section's
  // drum pattern; 3 a grid position with a clear onset; 4 beat fallback in a hole; 5 gap closing on the beat)
  if (opts.debug) {
    Object.assign(opts.debug, cfg.dbg, { candidates: tl.cands.length, chains: chains.length, tiers: cfg.tiers, sectionFactor: cfg.secF, intensity: shape.intensity });
    if (cfg.rep) opts.debug.repeats = Array.from(cfg.rep.srcBar);
  }
  return {
    version: 1, difficulty: diff.id, loadout, speed: diff.speed, lead: diff.lead, duration: tl.duration,
    notes, beads, walls, mines, events, stats: computeStats(notes, beads),
  };
}
