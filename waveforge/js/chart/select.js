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
  const quota = sections.map((s) => 1.05 * cfg.fullNps * sectionFactor(s) * Math.max(0, Math.min(s.t1, duration - END_CLEAR) - Math.max(s.t0, FIRST_NOTE)));
  const slotsIn = (a, b) => upperBound(slots, b) - upperBound(slots, a);
  let lastEnd = -99, hand = rng.chance(0.5) ? 1 : 0;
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
    chains.push({ hand, mi: k, t0: m.t, t1, step, n, clear, rowNext, sweep: rng.chance(0.5) ? 1 : -1 });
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
  const wins = [];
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
      const per = cfg.fullNps * sectionFactor(sections[sec]) * teachFactor(tc);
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

  // hard / expert: no gap longer than GAP_BEATS in a section with energy ≥ 0.5 (closed from the candidates, the grid
  // positions of tier 5 included)
  const gapSecs = di >= 2 ? sections.map((s, i) => i).filter((i) => sections[i].energy >= 0.5) : [];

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
      for (const i of w.idx) {
        if (need < 0.5) break;
        if (taken.has(i)) continue;
        const c = cands[i];
        let dbl = c.dbl && need >= 1.5 && c.t >= teachEnd && (c.force || !dblNear(c.t));
        let p = tryInsert(c.t, dbl);
        if (p < 0 && dbl) { dbl = false; p = tryInsert(c.t, false); }
        if (p < 0) continue;
        ct.splice(p, 0, c.t); ci.splice(p, 0, i); cd.splice(p, 0, dbl);
        need -= dbl ? 2 : 1;
      }
      carry = clamp(need, -1, 0.5);
    }
    if (gapSecs.length) fillGaps(ct, ci, cd, tryInsert);
    return { ci, cd };
  };

  /** Close the gaps longer than GAP_BEATS (sections with energy ≥ 0.5): the best candidate near each gap's middle. */
  const fillGaps = (ct, ci, cd, tryInsert) => {
    const taken = new Set(ci);
    const busyIv = [...reserved, ...chains.map((ch) => [ch.t0, ch.t1])];
    for (let pass = 0; pass < 8; pass++) {
      let added = 0;
      for (const si of gapSecs) {
        const s = sections[si];
        const a0 = Math.max(s.t0, FIRST_NOTE), a1 = Math.min(s.t1, duration - END_CLEAR);
        if (a1 - a0 < GAP_BEATS * beatLen) continue;
        // occupied instants and spans inside the section
        const occ = [[a0, a0], [a1, a1]];
        for (let i = upperBound(ct, a0 - 1e-9); i < ct.length && ct[i] <= a1; i++) occ.push([ct[i], ct[i]]);
        for (const r of busyIv) if (r[1] > a0 && r[0] < a1) occ.push([Math.max(a0, r[0]), Math.min(a1, r[1])]);
        occ.sort((x, y) => x[0] - y[0]);
        let prev = occ[0][1];
        for (let q = 1; q < occ.length; q++) {
          const nx = occ[q][0];
          if (nx - prev > GAP_BEATS * beatLen * 1.05) {
            const mid = (prev + nx) / 2, opts = [];
            for (let k = 0; k < cands.length; k++) {
              const c = cands[k];
              if (c.t <= prev + 0.05 || c.t >= nx - 0.05 || !usable[k] || taken.has(k)) continue;
              opts.push([-2 * c.tier + c.w - Math.abs(c.t - mid) / beatLen, k]);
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
    const notes = [], last = [-99, -99], cnt = [0, 0];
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
    const notes = capPeak(assign(pickPass()));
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
