// js/chart/select.js — step 3 of the chart pipeline (pure): where the walls go, which sustained lead notes become bead
// chains, which candidates become notes (density curve met greedily by musical weight) and which hand plays each.
import { clamp, upperBound, MEL_FLOOR } from './timeline.js';
import { FIRST_NOTE, END_CLEAR, WALL_CLEAR, PEAK_WINDOW, CHAIN_OTHER_CLEAR, CHAIN_MIN, chainClear, hash01 } from './rules.js';

/** How well each note kind suits each sound (used to split the music between two different weapons). */
const AFFINITY = {
  smash: { kick: 1, snare: 0.7, perc: 0.3, hat: 0, vocal: 0.1, melody: 0.1, beat: 0.5 },
  slash: { kick: 0.5, snare: 0.6, perc: 0.5, hat: 0.6, vocal: 0.6, melody: 0.6, beat: 0.5 },
  punch: { kick: 0.7, snare: 0.7, perc: 0.5, hat: 0.4, vocal: 0.4, melody: 0.4, beat: 0.5 },
  shot: { kick: 0.2, snare: 0.7, perc: 0.5, hat: 0.3, vocal: 0.8, melody: 0.8, beat: 0.5 },
  guard: { kick: 0.3, snare: 0.4, perc: 0.4, hat: 0.3, vocal: 0.9, melody: 0.9, beat: 0.5 },
};
const DBL_SPACING = [99, 4, 2, 1];        // least beats between doubles, by difficulty
const DBL_SHARE = [1, 0.06, 0.1, 0.14];   // about this share of the notes may be part of a double
const CHAIN_REST = [8, 6, 4, 3];          // beats of rest between bead chains outside calm parts
const TEACH = 10;                         // seconds after the first possible note in which the chart teaches
const GAP_BEATS = 2;                      // hard / expert: longest gap (beats) in a section with energy ≥ 0.5
// easy / normal: a quiet intro still gives a beginner something to do, and nothing to wait for
const OPEN_END = 16;                      // seconds the opening lasts
const OPEN_FLOOR = [0.62, 0.5];           // its least density, as a share of the difficulty's nps
const OPEN_FIRST = 4;                     // the first thing to hit comes within the first two bars, and before this (s)
const CALM_GAP = [[2.2, 3.2], [1.6, 2.4]]; // longest wait (s) in the opening / after it, by difficulty

/** Density of a section relative to the difficulty's nps: breaks open up, drops and choruses peak. */
export function sectionFactor(s) {
  let f = 0.4 + 0.6 * s.energy;
  if (s.label === 'break') f *= 0.6;
  else if (s.label === 'intro' || s.label === 'outro') f *= 0.8;
  else if (s.label === 'build') f *= 0.92;
  else if (s.label === 'drop' || s.label === 'chorus') f = Math.max(f, 0.95);
  if (s.energy >= 0.5 && s.label !== 'break') f = Math.max(f, 0.92);   // a part that plays out loud is never thin
  return clamp(f, 0.15, 1);
}
const QUIET = 0.35;        // dynamics: sections below this intensity (0 = the song's quietest) are thinned …
const THIN = 0.4;          // … by up to this share (at intensity 0) …
const LOUD = 0.6;          // … and the notes they give up go to the sections above this intensity
const PEAK_F = 1.1;        // the most any section's factor may reach (the per-difficulty peak cap still applies on top)

/** Mean of the analysis energy curve over [a, b) (null without a curve). */
function meanEnergy(tl, a, b) {
  if (tl.energyAt(a) === null) return null;
  const n = Math.max(1, Math.ceil((b - a) / 0.25));
  let s = 0;
  for (let k = 0; k < n; k++) s += tl.energyAt(a + (k + 0.5) * (b - a) / n);
  return s / n;
}

/**
 * Density factor of every section. Without dynamics: sectionFactor. With dynamics (cfg.dyn): each section gets an
 * intensity 0..1 relative to the rest of the song (section energy, the energy curve over it, its label); the quiet
 * ones are thinned and what they give up goes to the loudest, so the whole song keeps its number of notes.
 * @returns {{f: number[], intensity: number[]|null}}
 */
export function sectionFactors(tl, cfg) {
  const { sections, duration } = tl;
  const f = sections.map(sectionFactor);
  if (!cfg.dyn || sections.length < 2) return { f, intensity: null };
  const curve = sections.map((s) => meanEnergy(tl, s.t0, s.t1));
  const cMax = Math.max(1e-6, ...curve.map((v) => v || 0));
  const LBL = { chorus: 0.1, drop: 0.1, build: 0, verse: 0, bridge: 0, break: -0.1, intro: -0.05, outro: -0.05 };
  const x = sections.map((s, i) => (curve[i] === null ? s.energy : 0.5 * s.energy + 0.5 * curve[i] / cMax) + (LBL[s.label] || 0));
  const lo = Math.min(...x), hi = Math.max(...x);
  if (hi - lo < 0.15) return { f, intensity: null };          // a flat song: nothing to shape
  const I = x.map((v) => (v - lo) / (hi - lo));
  const L = sections.map((s) => Math.max(0, Math.min(s.t1, duration - END_CLEAR) - Math.max(s.t0, FIRST_NOTE)));
  // what the quiet parts give up, and how much the loud parts can take below PEAK_F
  let give = 0, room = 0, wSum = 0;
  for (let i = 0; i < f.length; i++) {
    if (I[i] < QUIET) give += L[i] * f[i] * THIN * (QUIET - I[i]) / QUIET;
    else if (I[i] >= LOUD) { const w = L[i] * f[i] * I[i] * I[i]; wSum += w; room += L[i] * Math.max(0, PEAK_F - f[i]); }
  }
  if (give <= 0 || wSum <= 0) return { f, intensity: I };
  const take = Math.min(give, room), thin = take / give;      // never thin more than the peaks can carry
  let k = take / wSum;
  for (let i = 0; i < f.length; i++) if (I[i] >= LOUD && f[i] * (1 + k * I[i] * I[i]) > PEAK_F) k = Math.min(k, (PEAK_F / f[i] - 1) / (I[i] * I[i]));
  // k was lowered for a section that hit the ceiling: share what is left among the others
  let placed = 0;
  for (let i = 0; i < f.length; i++) if (I[i] >= LOUD) placed += L[i] * f[i] * k * I[i] * I[i];
  let rest = take - placed, extra = 0, openW = 0;
  for (let i = 0; i < f.length; i++) if (I[i] >= LOUD && f[i] * (1 + k * I[i] * I[i]) < PEAK_F - 1e-6) openW += L[i] * f[i];
  if (rest > 1e-6 && openW > 0) extra = rest / openW;
  return {
    f: f.map((v, i) => {
      if (I[i] < QUIET) return clamp(v * (1 - thin * THIN * (QUIET - I[i]) / QUIET), 0.1, 1);
      if (I[i] < LOUD) return v;
      const u = v * (1 + k * I[i] * I[i]);
      return Math.min(PEAK_F, u < PEAK_F - 1e-6 ? u + v * extra : u);
    }),
    intensity: I,
  };
}

/** The first seconds teach rather than test: density ramps from 55 % to 100 %. */
export function teachFactor(t) { return t < FIRST_NOTE + TEACH ? 0.55 + 0.45 * Math.max(0, t - FIRST_NOTE) / TEACH : 1; }

const overlaps = (reserved, a, b) => { for (const r of reserved) if (a < r[1] && b > r[0]) return true; return false; };

/**
 * Barriers: in breaks and calm bars, and sometimes as the hush right before a drop. Each wall reserves its time plus
 * WALL_CLEAR on both sides: nothing else is placed there.
 * @returns {{walls: import('../core/types.js').ChartWall[], reserved: number[][]}}
 */
export function planWalls(tl, cfg, rng) {
  const walls = [], reserved = [];
  if (!cfg.walls) return { walls, reserved };
  const { g, starts, sections, duration, beatLen } = tl;
  const base = clamp(beatLen < 0.4 ? beatLen * 2 : beatLen, 0.4, 1.4);
  const props = [];
  let run = 0;
  for (let b = 0; b < starts.length; b++) {
    const t = g[starts[b]];
    if (t < 0 || t >= duration) continue;
    const s = sections[tl.secOf(t + 0.01)];
    if (!(s.label === 'break' || s.energy <= 0.45)) { run = 0; continue; }
    run++;
    if (run % 4 === 3) props.push({ t, long: true });
  }
  for (const d of tl.drops) {
    if (sections[d.k - 1].energy > 0.6 || !rng.chance(0.6)) continue;
    const i = upperBound(g, d.t - WALL_CLEAR - 0.06 - base) - 1;   // the latest beat that leaves the landing clear
    if (i > 0) props.push({ t: g[i], long: false });
  }
  props.sort((x, y) => x.t - y.t);
  let side = rng.chance(0.5) ? 'left' : 'right', lastEnd = -99;
  for (const p of props) {
    const dur = p.long && cfg.di === 3 && base <= 0.7 && rng.chance(0.35) ? base * 2 : base;
    const a = p.t - WALL_CLEAR - 0.03, b = p.t + dur + WALL_CLEAR + 0.03;
    if (p.t < FIRST_NOTE + 4 || b > duration - END_CLEAR - 0.5 || a < lastEnd + 3) continue;
    const type = walls.length % 4 === 2 ? 'top' : side;
    if (type !== 'top') side = side === 'left' ? 'right' : 'left';
    walls.push({ t: p.t, dur: Math.round(dur * 1000) / 1000, type });
    reserved.push([a, b]);
    lastEnd = b;
  }
  return { walls, reserved };
}

/**
 * Bead chains: one hand sweeps along a sustained lead note, as a phrase of its own. The first bead sits on the note's
 * onset (never a note there); the chain's hand rests `clear` (chainClear: max(0.6 s, a beat)) before the first bead
 * and after the last, the other hand CHAIN_OTHER_CLEAR around the chain (the staff, one rod: `clear` for both ends).
 * Chain and notes compete for that time: on hard / expert the strong drums (kick / snare on a beat, the drop hit) keep
 * their notes — the chain ends before the first one it would silence and is dropped when one sits at its head or fewer
 * than CHAIN_MIN beads remain; on easy / normal the chain wins. Outside calm parts a section keeps room for its density
 * target: a chain whose silence would leave its section's sounds too few for the quota is not placed.
 * @returns {object[]} chains { hand, mi, t0 (first bead), t1 (last bead), step, n, clear, rowNext, sweep }, in time
 *   order; neither the chains nor their rest zones overlap
 */
export function planChains(tl, cfg, reserved, rng) {
  const chains = [], { mel, duration, sections, cands, beatLen } = tl, di = cfg.di;
  const minBeats = di === 0 ? 1.5 : 0.75, clear = chainClear(beatLen), oc = CHAIN_OTHER_CLEAR;
  const strong = di >= 2 ? cands.filter((c) => (c.kick || c.snare) && (c.force || (c.tier <= 1 && c.m >= 0.75))).map((c) => c.t) : [];
  // room for notes: the sounds (not bare grid positions) a greedy pick at the spacing rules could take, per section,
  // against its quota
  const slots = [], sp = Math.max(cfg.anyGap, cfg.G / 2), room = sections.map(() => 0);
  for (const c of cands) {
    if (c.tier > 2 || c.t < FIRST_NOTE || c.t > duration - END_CLEAR || overlaps(reserved, c.t, c.t) || (slots.length && c.t - slots[slots.length - 1] < sp)) continue;
    slots.push(c.t); room[c.sec]++;
  }
  const quota = sections.map((s, i) => 1.05 * cfg.fullNps * cfg.secF[i] * Math.max(0, Math.min(s.t1, duration - END_CLEAR) - Math.max(s.t0, FIRST_NOTE)));
  const slotsIn = (a, b) => upperBound(slots, b) - upperBound(slots, a);
  let lastEnd = -99, hand = rng.chance(0.5) ? 1 : 0;
  // repeats: lead note → the lead note of its twin sound, and the chain placed on each lead note
  const twinMel = cfg.rep ? new Map() : null, chainOf = new Map();
  if (twinMel) cands.forEach((c, i) => { const j = cfg.rep.twin[i]; if (c.mi >= 0 && j >= 0 && cands[j].mi >= 0) twinMel.set(c.mi, cands[j].mi); });
  for (let k = 0; k < mel.length; k++) {
    const m = mel[k];
    if (m.beats < minBeats || m.t < FIRST_NOTE + clear || m.conf < MEL_FLOOR) continue;   // the head must be a real onset
    const bl = m.dur / m.beats;
    let step = bl * 0.25;
    if (step < 0.09) step *= 2;
    if (step < 0.07) step = 0.07;
    let n = Math.min(12, Math.floor((m.dur + 0.02) / step) + 1);          // from the onset to about the note's end
    while (n > 0 && m.t + (n - 1) * step > duration - END_CLEAR - 0.05) n--;
    const si = upperBound(strong, m.t - oc - 1e-3);
    if (si < strong.length) {                                              // a strong drum it would silence
      if (strong[si] < m.t + oc + 1e-3) continue;
      n = Math.min(n, Math.floor((strong[si] - oc - 0.005 - m.t) / step) + 1);
    }
    if (n < CHAIN_MIN) continue;
    const t1 = m.t + (n - 1) * step;
    const sec = sections[tl.secOf(m.t)], calm = sec.label === 'break' || sec.energy <= 0.4;
    if (cfg.staff && !calm) continue;
    if (m.t - clear < lastEnd + (calm ? 1 : CHAIN_REST[di]) * bl) continue;
    if (overlaps(reserved, m.t - 0.1, t1 + 0.1)) continue;
    if (tl.drops.some((d) => d.t > m.t - clear - 0.05 && d.t < t1 + clear + 0.05)) continue;   // both hands are needed at a drop
    const sk = tl.secOf(m.t), cost = slotsIn(m.t - oc, t1 + oc) + 0.5 * (slotsIn(m.t - clear, t1 + clear) - slotsIn(m.t - oc, t1 + oc));
    if (!calm && room[sk] - cost < quota[sk]) continue;   // the section would fall short of its quota
    room[sk] -= cost;
    const nx = mel[k + 1];
    const rowNext = nx && nx.t - (m.t + m.dur) < 1.5 * bl ? nx.row : clamp(m.row + (m.row > 1 ? -1 : 1), 0, 2);
    let sweep = rng.chance(0.5) ? 1 : -1;
    const tw = twinMel ? twinMel.get(k) : undefined, sc = tw === undefined ? null : chainOf.get(tw);
    if (sc) { hand = sc.hand; sweep = sc.sweep; }                          // a repeated phrase: the same sweep
    const chain = { hand, mi: k, t0: m.t, t1, step, n, clear, rowNext, sweep };
    chains.push(chain);
    if (twinMel) chainOf.set(k, chain);
    lastEnd = t1 + clear;
    hand = 1 - hand;
  }
  return chains;
}

/** Selection windows (about a bar each, cut at section starts) with their note quota before feedback scaling. */
function buildWindows(tl, cfg, reserved, usable, shut) {
  const { g, starts, sections, duration, beatLen, meter, cands } = tl;
  const lo = FIRST_NOTE, hi = duration - END_CLEAR;
  if (hi <= lo) return [];
  const barLen = beatLen * meter, every = barLen >= 1.5 ? 1 : barLen >= 0.75 ? 2 : 4;
  const cuts = [lo, hi];
  for (let b = 0; b < starts.length; b += every) { const t = g[starts[b]]; if (t > lo + 0.2 && t < hi - 0.2) cuts.push(t); }
  for (const s of sections) if (s.t0 > lo + 0.2 && s.t0 < hi - 0.2) cuts.push(s.t0);
  cuts.sort((x, y) => x - y);
  const wins = [], secE = cfg.dyn ? sections.map((s) => meanEnergy(tl, s.t0, s.t1)) : null;
  let p = 0;
  for (let i = 0; i + 1 < cuts.length; i++) {
    const c0 = cuts[i], c1 = cuts[i + 1];
    if (c1 - c0 < 0.05) continue;
    const parts = Math.max(1, Math.ceil((c1 - c0) / 4.5));
    for (let q = 0; q < parts; q++) {
      const t0 = wins.length ? wins[wins.length - 1].t1 : lo, t1 = q === parts - 1 ? c1 : c0 + (c1 - c0) * (q + 1) / parts;
      let len = t1 - t0;
      for (const r of reserved) len -= Math.max(0, Math.min(t1, r[1]) - Math.max(t0, r[0]));
      let free = len;                 // without the chains' silent spans: their share goes to the rest of the section
      for (const z of shut) free -= Math.max(0, Math.min(t1, z[1]) - Math.max(t0, z[0]));
      const tc = (t0 + t1) / 2, sec = tl.secOf(tc), idx = [];
      while (p < cands.length && cands[p].t < t1) { if (usable[p]) idx.push(p); p++; }
      // confident sounds first, fillers (tiers 1–4, see timeline.js) only for what they leave of the quota
      const key = (c) => (c.force ? 100 : 0) - 10 * c.tier + c.w;
      idx.sort((x, y) => key(cands[y]) - key(cands[x]) || x - y);
      let mass = 0;
      for (const k of idx) if (!cands[k].tier) mass += cands[k].w;
      let per = cfg.fullNps * cfg.secF[sec] * teachFactor(tc);
      if (cfg.dyn && secE[sec] !== null) per *= clamp(1 + 0.8 * (meanEnergy(tl, t0, t1) - secE[sec]), 0.8, 1.2);   // swells inside a part
      if (cfg.di < 2 && tc < OPEN_END && idx.length) per = Math.max(per, OPEN_FLOOR[cfg.di] * cfg.fullNps);
      wins.push({ t0, t1, sec, idx, len: Math.max(0, free), mass, base: per * Math.max(0, len), target: per * Math.max(0, free) });
    }
  }
  // busier bars (fills, pick-ups) get a little more, thin bars a little less — bursts follow the music
  const mSum = sections.map(() => 0), lSum = sections.map(() => 0), amp = cfg.di >= 2 ? 0.45 : 0.25;
  for (const w of wins) { mSum[w.sec] += w.mass; lSum[w.sec] += w.len; }
  for (const w of wins) {
    const mean = lSum[w.sec] > 0 ? mSum[w.sec] / lSum[w.sec] : 0;
    if (mean > 0 && w.len > 0.3) w.target *= clamp(1 - amp + amp * (w.mass / w.len) / mean, 1 - 0.65 * amp, 1 + 0.65 * amp);
  }
  return wins;
}

/**
 * Choose the notes and their hands.
 * @returns {object[]} [{ t, hand, c: candidate, dbl: boolean }] sorted by time (the two notes of a double: left first)
 */
export function selectNotes(tl, cfg, reserved, chains) {
  const { cands, sections, duration, beatLen, mel } = tl;
  const di = cfg.di, gAny = cfg.anyGap, G = cfg.G, minGap = cfg.minGap, solo = cfg.solo, k0 = cfg.kinds[0], k1 = cfg.kinds[1];
  // the chains' rest zones: nothing at all from CHAIN_OTHER_CLEAR before the first bead to as long after the last (the
  // staff: within `clear`); beside that, within `clear`, only the other hand
  const oc = CHAIN_OTHER_CLEAR, E = 2e-3;
  const shut = chains.map((ch) => (cfg.staff ? [ch.t0 - ch.clear, ch.t1 + ch.clear] : [ch.t0 - oc, ch.t1 + oc]));
  const onlyHand = (t) => { for (const ch of chains) if (t > ch.t0 - ch.clear - E && t < ch.t1 + ch.clear + E) return 1 - ch.hand; return -1; };
  const usable = cands.map((c) => c.t >= FIRST_NOTE && c.t <= duration - END_CLEAR - 1e-6 && !overlaps(reserved, c.t, c.t)
    && !shut.some((z) => c.t > z[0] - E && c.t < z[1] + E));
  const wins = buildWindows(tl, cfg, reserved, usable, shut);
  const secTarget = sections.map(() => 0), secFree = sections.map(() => 0);
  for (const w of wins) { secTarget[w.sec] += w.base; secFree[w.sec] += w.target; }
  const scale = sections.map((s, i) => (secFree[i] > 0 ? clamp(secTarget[i] / secFree[i], 1, 2) : 1));
  const dblSpace = Math.max(DBL_SPACING[di] * beatLen, 2 / (DBL_SHARE[di] * cfg.fullNps)), teachEnd = FIRST_NOTE + 8;
  const altWin = Math.max(0.55 * beatLen, 1.5 * gAny);
  const cap = Math.max(3, Math.floor(1.7 * cfg.fullNps * PEAK_WINDOW));
  const kickHand = sections.map((s, i) => (hash01(cfg.seedInt, i, 77) < 0.5 ? 0 : 1));
  const twin = cfg.rep ? cfg.rep.twin : null, srcBar = cfg.rep ? cfg.rep.srcBar : null;

  // hard / expert: no gap longer than GAP_BEATS in a section with energy ≥ 0.5 (closed from the candidates, the grid
  // positions of tier 5 included)
  // easy / normal: no long wait anywhere (CALM_GAP, in whole beats), and the first note within the first two bars
  const calmGap = (t) => { const lim = CALM_GAP[di][t < OPEN_END ? 0 : 1]; return Math.max(1, Math.min(8, Math.floor(lim / beatLen + 0.05))) * beatLen; };
  const gapAt = (t) => (di < 2 ? calmGap(t) : GAP_BEATS * beatLen);
  const bar0 = tl.starts.find((i) => tl.g[i] >= -0.05) || 0;
  const firstBy = Math.max(FIRST_NOTE + 0.05, Math.min(OPEN_FIRST, tl.g[bar0] + (2 * tl.meter - 0.5) * beatLen));
  /** the stretches of the song the gap rule holds in: [from, to] */
  const gapSpans = (di < 2 ? [[firstBy - gapAt(0), duration - END_CLEAR]]
    : sections.filter((s) => s.energy >= 0.5).map((s) => [Math.max(s.t0, FIRST_NOTE), Math.min(s.t1, duration - END_CLEAR)]))
    .filter(([a, b]) => b - a >= gapAt(a));
  /** how good a candidate is for the gap around `mid` (easy / normal: on the beat) */
  const gapFit = (c, mid) => -2 * c.tier + c.w - Math.abs(c.t - mid) / beatLen + (di < 2 ? 1.5 * c.m : 0);

  /** Greedy pick by weight inside each window; spacing rules guarantee that a hand is free for every pick. */
  const pickPass = () => {
    const ct = [], ci = [], cd = [];
    const tryInsert = (t, dbl) => {
      const p = upperBound(ct, t), a = p - 1, oh = onlyHand(t);
      if (dbl && oh >= 0) return -1;
      const fh = dbl ? 2 : oh;
      /** beside a chain only one hand plays: after itself (or a double) it needs the solo gap */
      const tight = (q) => {
        const fq = cd[q] ? 2 : onlyHand(ct[q]);
        if (fh < 0 || fq < 0 || (fh === 2 && fq === 2)) return false;
        const h = fh === 2 ? fq : fq === 2 || fq === fh ? fh : -1;
        return h >= 0 && Math.abs(ct[q] - t) < solo[h] - 1e-9;
      };
      if ((a >= 0 && tight(a)) || (p < ct.length && tight(p))) return -1;
      if (a >= 0 && t - ct[a] < (dbl || cd[a] ? G : gAny)) return -1;
      if (p < ct.length && ct[p] - t < (dbl || cd[p] ? G : gAny)) return -1;
      if (a >= 1 && t - ct[a - 1] < G) return -1;
      if (p + 1 < ct.length && ct[p + 1] - t < G) return -1;
      if (a >= 0 && p < ct.length && ct[p] - ct[a] < G) return -1;
      return p;
    };
    const dblNear = (t) => {
      const p = upperBound(ct, t);
      for (let i = p - 1; i >= 0 && t - ct[i] < dblSpace; i--) if (cd[i]) return true;
      for (let i = p; i < ct.length && ct[i] - t < dblSpace; i++) if (cd[i]) return true;
      return false;
    };
    // the hit that opens a drop goes in first (as a double), so that everything around it leaves it room
    const taken = new Map();
    for (const w of wins) for (const i of w.idx) {
      const c = cands[i];
      if (!c.force) break;
      let dbl = c.dbl && c.t >= teachEnd, p = tryInsert(c.t, dbl);
      if (p < 0 && dbl) { dbl = false; p = tryInsert(c.t, false); }
      if (p < 0) continue;
      ct.splice(p, 0, c.t); ci.splice(p, 0, i); cd.splice(p, 0, dbl);
      taken.set(i, dbl ? 2 : 1);
    }
    let carry = 0;
    for (const w of wins) {
      let need = w.target * scale[w.sec] + carry;
      for (const i of w.idx) if (taken.has(i)) need -= taken.get(i); else if (!cands[i].force) break;
      // repeats: a sound whose twin (the same slot of the bar it repeats) became a note comes first, one whose twin
      // did not comes last; a twin in this same window lends its own rank
      let order = w.idx;
      if (twin) {
        const inWin = new Set(w.idx), base = (i) => (cands[i].force ? 100 : 0) - 10 * cands[i].tier + cands[i].w;
        const rank = (i) => {
          const j = twin[i];
          if (j < 0) return base(i) - (srcBar[cands[i].bar] >= 0 ? 0.5 : 0);
          if (inWin.has(j)) return base(j) - 1e-3;
          return base(i) + (taken.has(j) ? 12 : -3);
        };
        const r = new Map(w.idx.map((i) => [i, rank(i)]));
        order = w.idx.slice().sort((x, y) => r.get(y) - r.get(x) || x - y);
      }
      for (const i of order) {
        if (need < 0.5) break;
        if (taken.has(i)) continue;
        const c = cands[i];
        const tw = twin ? twin[i] : -1;
        let dbl = tw >= 0 && taken.has(tw) ? taken.get(tw) === 2 && c.t >= teachEnd
          : c.dbl && need >= 1.5 && c.t >= teachEnd && (c.force || !dblNear(c.t));
        let p = tryInsert(c.t, dbl);
        if (p < 0 && dbl) { dbl = false; p = tryInsert(c.t, false); }
        if (p < 0) continue;
        ct.splice(p, 0, c.t); ci.splice(p, 0, i); cd.splice(p, 0, dbl);
        if (twin) taken.set(i, dbl ? 2 : 1);
        need -= dbl ? 2 : 1;
      }
      carry = clamp(need, -1, 0.5);
    }
    if (gapSpans.length) fillGaps(ct, ci, cd, tryInsert);
    return { ci, cd };
  };

  /** Close the gaps the gap rule forbids: the best candidate near each gap's middle. */
  const fillGaps = (ct, ci, cd, tryInsert) => {
    const taken = new Set(ci);
    const busyIv = [...reserved, ...chains.map((ch) => [ch.t0, ch.t1])];
    for (let pass = 0; pass < 8; pass++) {
      let added = 0;
      for (const [a0, a1] of gapSpans) {
        // occupied instants and spans inside the span
        const occ = [[a0, a0], [a1, a1]];
        for (let i = upperBound(ct, a0 - 1e-9); i < ct.length && ct[i] <= a1; i++) occ.push([ct[i], ct[i]]);
        for (const r of busyIv) if (r[1] > a0 && r[0] < a1) occ.push([Math.max(a0, r[0]), Math.min(a1, r[1])]);
        occ.sort((x, y) => x[0] - y[0]);
        let prev = occ[0][1];
        for (let q = 1; q < occ.length; q++) {
          const nx = occ[q][0];
          if (nx - prev > gapAt(prev) * 1.05) {
            const mid = (prev + nx) / 2, opts = [];
            for (let k = 0; k < cands.length; k++) {
              const c = cands[k];
              if (c.t <= prev + 0.05 || c.t >= nx - 0.05 || !usable[k] || taken.has(k)) continue;
              opts.push([gapFit(c, mid), k]);
            }
            opts.sort((x, y) => y[0] - x[0] || x[1] - y[1]);
            for (const [, k] of opts) {
              const p = tryInsert(cands[k].t, false);
              if (p < 0) continue;
              ct.splice(p, 0, cands[k].t); ci.splice(p, 0, k); cd.splice(p, 0, false); taken.add(k); added++;
              break;
            }
          }
          prev = Math.max(prev, occ[q][1]);
        }
      }
      if (!added) break;
    }
  };


  /** Hands in time order: alternate in streams, follow the sound otherwise, keep each weapon's share. */
  const assign = ({ ci, cd }) => {
    const notes = [], last = [-99, -99], cnt = [0, 0], handOf = twin ? new Int8Array(cands.length).fill(-1) : null;
    let lastHand = -1, lastT = -99, cp = 0;
    const blocked = (h, t) => {
      while (cp < chains.length && chains[cp].t1 + chains[cp].clear + E <= t) cp++;
      for (let k = cp; k < chains.length && k < cp + 2; k++) {
        const ch = chains[k];
        if (t > ch.t0 - ch.clear - E && t < ch.t1 + ch.clear + E && (cfg.staff || ch.hand === h)) return true;
      }
      return false;
    };
    for (let q = 0; q < ci.length; q++) {
      const c = cands[ci[q]], t = c.t;
      const able = (h) => t - last[h] >= minGap[h] - 1e-9 && !blocked(h, t);
      const a0 = able(0), a1 = able(1);
      const f0 = a0 && !((lastHand === 0 || lastHand === 2) && t - last[0] < solo[0]), f1 = a1 && !((lastHand === 1 || lastHand === 2) && t - last[1] < solo[1]);
      // repeats: the hand the twin had (hp), and the hand the next note's twin had (hn)
      let hp = -1, hn = -1;
      if (twin && !cd[q]) {
        if (twin[ci[q]] >= 0) hp = handOf[twin[ci[q]]];
        const nq = q + 1 < ci.length && !cd[q + 1] ? ci[q + 1] : -1;
        if (nq >= 0 && twin[nq] >= 0 && hp !== handOf[twin[nq]] && cands[nq].t - t < minGap[handOf[twin[nq]]] - 1e-9) hn = handOf[twin[nq]];
        if (hn > 1) hn = -1;
        // a stream that would turn a repeated phrase round (its hands swapped from here on): leave out a weak note
        // rather — this one when its own hand is still busy, or the one before, when it would take the hand needed
        // … but never where leaving it out would open a gap the gap rule forbids (from the last note kept)
        const weak = !c.force && c.m < 0.75 && (q + 1 < ci.length ? cands[ci[q + 1]].t : duration) - lastT <= gapAt(t);
        if (weak && ((hp === 0 && !f0 && f1) || (hp === 1 && !f1 && f0))) continue;
        if (weak && hp < 0 && hn >= 0 && cands[ci[q + 1]].m >= c.m && (hn === 0 ? f0 && !f1 : f1 && !f0)) continue;
      }
      let hand;
      if (cd[q] && a0 && a1) hand = 2;
      else if (!f0 && !f1) continue;
      else if (!f1) hand = 0;
      else if (!f0) hand = 1;
      else {
        let s0 = 0, s1 = 0;
        const dt = t - lastT, alt = cfg.staff ? 4 : dt < altWin ? 2.2 : dt < 2 * altWin ? 0.9 : 0.35;
        if (lastHand === 0) s1 += alt; else if (lastHand === 1) s0 += alt;
        if (k0 !== k1) { const d = 1.3 * (AFFINITY[k0][c.src] - AFFINITY[k1][c.src]); s0 += d; s1 -= d; }
        else if (c.kick && !c.snare) { if (kickHand[c.sec]) s1 += 0.9; else s0 += 0.9; }
        else if (c.snare) { if (kickHand[c.sec]) s0 += 0.9; else s1 += 0.9; }
        else if (c.mi >= 0) { const ct = mel[c.mi].contour; if (ct > 0) s1 += 0.5; else if (ct < 0) s0 += 0.5; }
        const tot = cnt[0] + cnt[1] + 1e-6, bal = 2.5 * (cfg.share[0] - cnt[0] / tot);
        s0 += bal; s1 -= bal;
        const nt = q + 1 < ci.length ? cands[ci[q + 1]].t : Infinity, on = onlyHand(nt);   // keep the hand that must
        if (on >= 0 && onlyHand(t) < 0 && nt - t < solo[on]) { if (on) s0 += 3; else s1 += 3; }  // play beside a chain free
        if (hp === 0) s0 += 8; else if (hp === 1) s1 += 8;                                     // a repeat: the twin's hand
        if (hn === 0) s1 += 5; else if (hn === 1) s0 += 5;                                     // … and keep the next one's free
        hand = s1 > s0 ? 1 : 0;
      }
      cnt[0] *= 0.92; cnt[1] *= 0.92;
      if (hand === 2) {
        notes.push({ t, hand: 0, c, dbl: true }, { t, hand: 1, c, dbl: true });
        last[0] = last[1] = t; cnt[0]++; cnt[1]++;
      } else {
        notes.push({ t, hand, c, dbl: false });
        last[hand] = t; cnt[hand]++;
      }
      lastHand = hand; lastT = t;
      if (handOf) handOf[ci[q]] = hand;
    }
    return notes;
  };

  /**
   * The picks above keep every gap within the gap rule, but the hand assignment may still
   * have to leave a pick out (no hand free beside a double or a bead chain). Close what that opened again, now with the
   * hands known: the best candidate near the gap's middle that one hand can play against the notes around it.
   */
  const repairGaps = (notes) => {
    if (!gapSpans.length || !notes.length) return notes;
    const busyIv = [...reserved, ...chains.map((ch) => [ch.t0, ch.t1])];
    const used = new Set(notes.map((n) => n.c));
    const chainBlocks = (h, t) => chains.some((ch) => t > ch.t0 - ch.clear - E && t < ch.t1 + ch.clear + E && (cfg.staff || ch.hand === h));
    /** can hand h play a single note at t, between the notes already there? */
    const fits = (h, t) => {
      if (chainBlocks(h, t)) return false;
      const p = upperBound(notes.map((n) => n.t), t);
      const prev = p > 0 ? notes[p - 1] : null, next = p < notes.length ? notes[p] : null;
      if (prev && t - prev.t < gAny - 1e-9) return false;
      if (next && next.t - t < gAny - 1e-9) return false;
      if (prev && (prev.hand === h || prev.dbl) && t - prev.t < solo[h] - 1e-9) return false;
      if (next && (next.hand === h || next.dbl) && next.t - t < solo[h] - 1e-9) return false;
      for (let i = p - 1; i >= 0 && t - notes[i].t < solo[h] + 1e-9; i--) if (notes[i].hand === h && t - notes[i].t < minGap[h] - 1e-9) return false;
      for (let i = p; i < notes.length && notes[i].t - t < solo[h] + 1e-9; i++) if (notes[i].hand === h && notes[i].t - t < minGap[h] - 1e-9) return false;
      return true;
    };
    for (let pass = 0; pass < 8; pass++) {
      let added = 0;
      for (const [a0, a1] of gapSpans) {
        const occ = [[a0, a0], [a1, a1]];
        for (const n of notes) if (n.t >= a0 && n.t <= a1) occ.push([n.t, n.t]);
        for (const r of busyIv) if (r[1] > a0 && r[0] < a1) occ.push([Math.max(a0, r[0]), Math.min(a1, r[1])]);
        occ.sort((x, y) => x[0] - y[0]);
        let prev = occ[0][1];
        for (let q = 1; q < occ.length; q++) {
          const nx = occ[q][0];
          if (nx - prev > gapAt(prev) * 1.05) {
            const mid = (prev + nx) / 2, opts = [];
            for (let k = 0; k < cands.length; k++) {
              const c = cands[k];
              if (c.t <= prev + 0.05 || c.t >= nx - 0.05 || !usable[k] || used.has(c)) continue;
              opts.push([gapFit(c, mid), k]);
            }
            opts.sort((x, y) => y[0] - x[0] || x[1] - y[1]);
            for (const [, k] of opts) {
              const c = cands[k], hs = [0, 1].filter((h) => fits(h, c.t));
              if (!hs.length) continue;
              const hand = hs.length === 2 ? (k0 !== k1 ? (AFFINITY[k0][c.src] >= AFFINITY[k1][c.src] ? 0 : 1) : (c.kick && !c.snare) === !!kickHand[c.sec] ? 1 : 0) : hs[0];
              notes.splice(upperBound(notes.map((n) => n.t), c.t), 0, { t: c.t, hand, c, dbl: false });
              used.add(c); added++;
              break;
            }
          }
          prev = Math.max(prev, occ[q][1]);
        }
      }
      if (!added) break;
    }
    return notes;
  };

  /** Hard ceiling on the busiest PEAK_WINDOW seconds: drop the weakest notes of a window that is too full. */
  const capPeak = (notes) => {
    const kept = [];
    let from = 0;
    for (const n of notes) {
      kept.push(n);
      while (kept[from].t <= n.t - PEAK_WINDOW) from++;
      while (kept.length - from > cap) {
        let worst = from;
        for (let i = from + 1; i < kept.length; i++) if (kept[i].c.w < kept[worst].c.w) worst = i;
        const gone = kept.splice(worst, 1)[0];
        if (gone.dbl) for (const o of kept) if (o.t === gone.t && o !== gone) o.dbl = false;
      }
    }
    return kept;
  };

  // feedback: hands that were busy, doubles and rounding move the count away from the quota of a section;
  // rescale the quotas a few times and keep the pass that fits best
  let best = [], bestErr = Infinity;
  for (let iter = 0; iter < 6; iter++) {
    const notes = capPeak(repairGaps(assign(pickPass())));
    const got = sections.map(() => 0);
    for (const n of notes) got[n.c.sec]++;
    let err = 0, changed = false;
    for (let s = 0; s < sections.length; s++) {
      const want = secTarget[s];
      if (want < 3) continue;
      const dev = got[s] / want - 1;
      err += want * Math.max(0, Math.abs(dev) - 0.04) ** 2;
      if (Math.abs(dev) <= 0.04 || (dev < 0 && scale[s] >= 3)) continue;
      const next = clamp(scale[s] * clamp(want / Math.max(got[s], 0.3 * want), 0.6, 1.8) ** 0.75, 0.4, 3);
      if (next !== scale[s]) { scale[s] = next; changed = true; }
    }
    cfg.dbg.fit = (cfg.dbg.fit || '') + ' ' + err.toFixed(1);
    if (err < bestErr) { best = notes; bestErr = err; }
    if (!changed) break;
  }
  return best;
}
