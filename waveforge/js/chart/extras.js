// js/chart/extras.js — steps 6–8 of the chart pipeline (pure): mines beside the flow, cues for the world, stats.
import { upperBound } from './timeline.js';
import { FIRST_NOTE, PEAK_WINDOW, CHAIN_HAZARD_CLEAR, meleeDist, segDist, segDistOff, swingOf, maxScoreOf } from './rules.js';

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const MINE_CELLS = [[0, 2], [3, 2], [0, 0], [3, 0], [0, 1], [3, 1], [1, 2], [2, 2]];
const EVENT_ORDER = { section: 0, build: 1, drop: 2, beat: 3, accent: 4 };

/**
 * Mines: rare, on a beat, in a cell that no swing, no hand path and no bead comes near within ±0.4 s.
 * @returns {import('../core/types.js').ChartMine[]}
 */
export function placeMines(tl, cfg, notes, beads, reserved, rng) {
  const mines = [];
  if (!cfg.mines) return mines;
  const { g, starts, sections, duration } = tl;
  const melee = [cfg.kinds[0] !== 'shot', cfg.kinds[1] !== 'shot'];
  if (!melee[0] && !melee[1]) return mines;
  const nt = notes.map((n) => n.t), bt = beads.map((b) => b.t);
  const items = [[], []];
  for (const n of notes) items[n.hand].push(n);
  for (const b of beads) items[b.hand].push(b);
  for (const arr of items) arr.sort((x, y) => x.t - y.t);
  const itemT = items.map((arr) => arr.map((o) => o.t));
  const spans = [];                                  // [first, last bead] of each chain: no mine near a chain
  for (const b of beads) { const c = spans[spans.length - 1]; if (c && c[2] === b.chain) c[1] = b.t; else spans.push([b.t, b.t, b.chain]); }
  const W = 0.45, CLEAR = { slash: 0.45, punch: 0.45, smash: 0.6, guard: 0.68 };
  const clear = (x, y, t) => {
    for (let i = upperBound(nt, t - 0.72); i < notes.length && notes[i].t <= t + 0.72; i++) {
      const n = notes[i];
      if (n.kind === 'shot') continue;
      if (Math.abs(n.x - x) < 0.5 && Math.abs(n.y - y) < 0.5) return false;          // would hide a note / hide behind it
      if (n.kind === 'smash' && Math.abs(n.x - x) < 2) return false;                 // a hammer needs its whole side
      if (Math.abs(n.t - t) > W) continue;
      if (meleeDist(x, y, n.x, n.y) < (n.kind === 'guard' ? 0.68 : 0.55)) return false;
      const sw = swingOf(n.kind, n.dir);
      if (sw && segDistOff(x, y, n.x, n.y, sw[0], sw[1]) < 0.5) return false;        // the way in
      if (sw && segDistOff(x, y, n.x, n.y, sw[2], sw[3]) < 0.5) return false;        // the way out
    }
    for (let i = upperBound(bt, t - W); i < beads.length && beads[i].t <= t + W; i++) {
      const b = beads[i];
      if (melee[b.hand] && meleeDist(x, y, b.x, b.y) < 0.5) return false;
    }
    for (let h = 0; h < 2; h++) {                                                    // where each hand waits and travels
      if (!melee[h]) continue;
      const arr = items[h], k = upperBound(itemT[h], t), p = arr[k - 1], q = arr[k], lim = CLEAR[cfg.kinds[h]];
      if (p && q) { if (segDist(x, y, p.x, p.y, q.x, q.y) < lim) return false; }
      else if (p || q) { const o = p || q; if (Math.abs(o.t - t) < 4 && meleeDist(x, y, o.x, o.y) < lim) return false; }
    }
    return true;
  };
  const every = cfg.di === 3 ? 6 : 8, off = rng.int(every);
  for (let b = 0; b < starts.length; b++) {
    if (b % every !== off) continue;
    const bi = starts[b] + 1 + rng.int(Math.max(1, tl.meter - 1));
    const order = MINE_CELLS.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = rng.int(i + 1), tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
    if (bi >= g.length) continue;
    const t = g[bi];
    if (t < FIRST_NOTE + 10 || t > duration - 2) continue;
    const s = sections[tl.secOf(t)];
    if (s.label === 'break' || s.label === 'intro' || s.energy < 0.5) continue;
    let blocked = false;
    for (const r of reserved) if (t > r[0] - 0.2 && t < r[1] + 0.2) blocked = true;
    for (const c of spans) if (t > c[0] - CHAIN_HAZARD_CLEAR - 1e-6 && t < c[1] + CHAIN_HAZARD_CLEAR + 1e-6) blocked = true;
    if (blocked) continue;
    for (const [x, y] of order) if (clear(x, y, t)) { mines.push({ t, x, y }); break; }
  }
  return mines;
}

/**
 * Cues for the world: a beat per analysis beat, section starts, builds and drops, accents on the strongest hits.
 * @returns {import('../core/types.js').ChartEvent[]} sorted by time
 */
export function buildEvents(tl, analysis, assigned) {
  const ev = [], g = tl.g;
  const raw = analysis && Array.isArray(analysis.beats) ? analysis.beats : [];
  const down = (t) => {
    let i = upperBound(g, t) - 1;
    if (i < 0) i = 0;
    if (i + 1 < g.length && g[i + 1] - t < t - g[i]) i++;
    return tl.posInBar[i] === 0;
  };
  if (!tl.synthetic) {
    for (let i = 0; i < raw.length; i++) if (fin(raw[i])) ev.push({ t: raw[i], type: 'beat', index: i, downbeat: down(raw[i]) });
  } else {
    for (let i = 0, k = 0; i < g.length; i++) if (g[i] >= 0 && g[i] <= tl.duration) ev.push({ t: g[i], type: 'beat', index: k++, downbeat: tl.posInBar[i] === 0 });
  }
  for (const s of tl.sections) {
    ev.push({ t: s.t0, type: 'section', energy: s.energy, label: s.label });
    if (s.label === 'build') ev.push({ t: s.t0, type: 'build', energy: s.energy });
  }
  for (const d of tl.drops) {
    ev.push({ t: d.t, type: 'drop', energy: d.energy });
    const p = tl.sections[d.k - 1];
    const tb = Math.max(p.t0, d.t - 2 * tl.meter * tl.beatLen);
    if (p.label !== 'build' && d.t - tb >= 1) ev.push({ t: tb, type: 'build', energy: p.energy });
  }
  let lastA = -99, lastT = -99;
  for (const n of assigned) {
    const c = n.c;
    if (n.t === lastT) continue;
    lastT = n.t;
    const big = n.dbl || c.force || (c.strength >= 0.9 && c.m >= 1 && n.t - lastA >= 2 * tl.meter * tl.beatLen - 0.1);
    if (big && n.t - lastA >= 1.9 * tl.beatLen) {
      ev.push({ t: n.t, type: 'accent', strength: Math.round(c.strength * 100) / 100 });
      lastA = n.t;
    }
  }
  ev.sort((x, y) => x.t - y.t || EVENT_ORDER[x.type] - EVENT_ORDER[y.type]);
  return ev;
}

/**
 * Chart statistics. nps: average over the played span (first to last note); peakNps: busiest PEAK_WINDOW seconds;
 * maxScore: all-perfect play (see maxScoreOf in rules.js).
 */
export function computeStats(notes, beads) {
  const n = notes.length;
  let nps = 0, peak = 0;
  if (n) {
    nps = n / Math.max(1, notes[n - 1].t - notes[0].t);
    for (let i = 0, j = 0; i < n; i++) { while (notes[i].t - notes[j].t >= PEAK_WINDOW) j++; peak = Math.max(peak, i - j + 1); }
  }
  return { notes: n, beads: beads.length, nps: Math.round(nps * 1000) / 1000, peakNps: Math.round(peak / PEAK_WINDOW * 1000) / 1000, maxScore: maxScoreOf(notes, beads) };
}
