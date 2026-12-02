// js/chart/write.js — step 4–5 of the chart pipeline (pure): give every chosen note a position and a direction that
// its weapon can play (slash flow with parity, staff turns, hammer blows, punch combinations, aimed shots, carried
// shield), and lay the bead chains along the lead line. Everything is written in time order with a small model of
// where each hand is and how it last moved.
import { DIR, DIR_VECTORS } from '../core/constants.js';
import { clamp } from './timeline.js';
import { travelOk, travelLimit, travelAmount, meleeDist, segDist, RESET_GAP, COL_M, ROW_M, hash01 } from './rules.js';

const ZONE = [[1, 1, 0.45, -9], [-9, 0.45, 1, 1]];          // comfort of each column per hand (left 0–2, right 1–3)
const HOME_COL = { kick: [1, 2], snare: [0, 3], hat: [1, 2], perc: [0, 3], beat: [1, 2] };
const HOME_ROW = { kick: 0, snare: 1, hat: 2, perc: 2, beat: 1 };
const DIR_SETS = [                                          // how welcome each cut direction is, by difficulty
  [1, 0, 0, 0, 1, 0, 0, 0],
  [1, 0.25, 0.55, 0.25, 1, 0.25, 0.55, 0.25],
  [1, 0.9, 0.7, 0.9, 1, 0.9, 0.7, 0.9],
  [1, 1, 0.8, 1, 1, 1, 0.8, 1],
];
const NEAR_FLOW = [0.5, 0.5, 0.8, 0.95];                    // how welcome a cut 45° off the exact return stroke is
const STAFF_DIAG = [0, 0.2, 0.6, 0.8];
const PUNCH_TPL = [                                         // 0 straight · 1 hook · 2 uppercut
  [[0, 0, 0, 0], [0, 0, 1, 0]],
  [[0, 0, 1, 0], [0, 0, 0, 1], [0, 1, 0, 0]],
  [[0, 0, 1, 2], [0, 0, 2, 1], [0, 1, 0, 2], [0, 0, 1, 1], [0, 2, 0, 1]],
  [[0, 0, 1, 2], [0, 0, 2, 1], [0, 1, 0, 2], [0, 0, 1, 1], [0, 2, 0, 1]],
];
const steps = (a, b) => { const d = Math.abs(a - b) % 8; return d > 4 ? 8 - d : d; };
const r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * Write positions and directions.
 * @param {object} tl        timeline from prepare()
 * @param {object} cfg       generator configuration (difficulty index, kinds, seed …)
 * @param {object[]} assigned notes from selectNotes(): { t, hand, c, dbl }
 * @param {object[]} chains  bead chains from planChains()
 * @returns {{notes: import('../core/types.js').ChartNote[], beads: import('../core/types.js').ChartBead[]}}
 */
export function writeChart(tl, cfg, assigned, chains) {
  const di = cfg.di, kinds = cfg.kinds, mel = tl.mel, staff = cfg.staff, dbg = cfg.dbg;
  const notes = [], beads = [], opts = [];
  const st = { x: [1, 2], y: [1, 1], t: [-99, -99], dir: [-1, -1], has: [false, false], sweep: [-1, 1], sense: 0, senseT: -99, combo: 0, lastAny: -99 };
  const recent = [];          // notes already written, in time order: vision blocks and tangles are checked against them
  let live = [];              // beads of the chain that is running
  const blockWin = Math.min(0.9 * tl.beatLen, 0.6);
  const comboGap = Math.max(0.9 * tl.beatLen, 0.5);
  let hRow = 1, hRowW = 0, hCol = 1, hColW = 0, seedA = 0, key = 0;

  /** The swing of a note at a must not pass through p (lane coordinates). */
  const swingClear = (ax, ay, dir, kind, px, py) => {
    if (kind === 'slash' && dir < 8) {
      const v = DIR_VECTORS[dir], ux = v[0] * 0.45 / COL_M, uy = v[1] * 0.45 / ROW_M;
      return segDist(px, py, ax - ux, ay - uy, ax + ux, ay + uy) >= 0.3;
    }
    return meleeDist(ax, ay, px, py) >= 0.4;
  };
  /** Two notes of different hands at (nearly) the same instant: left stays left, swings do not meet. */
  const untangled = (h, kind, x, y, dir, q) => {
    const lx = h === 0 ? x : q.x, rx = h === 0 ? q.x : x;
    if (rx - lx < 1 - 1e-6) return false;
    if (kind === 'shot') return true;
    const ld = h === 0 ? dir : q.dir, rd = h === 0 ? q.dir : dir;
    if (kind === 'slash' && q.kind === 'slash' && ld < 8 && rd < 8 && DIR_VECTORS[ld][0] > DIR_VECTORS[rd][0] + 1e-6) return false;
    return swingClear(x, y, dir, kind, q.x, q.y) && swingClear(q.x, q.y, q.dir, q.kind, x, y);
  };
  const feasible = (h, kind, t, x, y, dir, relax) => {
    if (st.has[h]) { const dt = t - st.t[h]; if (dt < 1.6 && !travelOk(kind, di, st.x[h], st.y[h], x, y, dt)) return false; }
    const shot = kind === 'shot';
    for (let i = recent.length - 1; i >= 0; i--) {
      const q = recent[i], dt = t - q.t;
      if (dt > blockWin) break;
      if ((q.kind === 'shot') !== shot) continue;
      if (dt > 1e-6 && !relax && Math.abs(q.x - x) < 0.5 && Math.abs(q.y - y) < 0.5) return false;   // it would hide behind q
      if (q.hand !== h && dt <= 0.12 && !untangled(h, kind, x, y, dir, q)) return false;
    }
    for (const b of live) {
      if (b.hand === h || Math.abs(b.t - t) > 0.15 || (kinds[b.hand] === 'shot') !== shot) continue;
      if (h === 0 ? x > b.x - 0.9 : x < b.x + 0.9) return false;
    }
    return true;
  };

  /** What the music suggests for this note: row from the pitch (or the drum), column from the contour and the pan. */
  const setHint = (n, h) => {
    const c = n.c;
    if (c.mi >= 0) { const m = mel[c.mi]; hRow = m.row; hRowW = 1; hCol = st.x[h] + m.contour; hColW = st.has[h] ? 0.5 : 0; }
    else { const ty = HOME_ROW[c.src] !== undefined ? c.src : 'beat'; hRow = HOME_ROW[ty]; hRowW = 0.55; hCol = HOME_COL[ty][h]; hColW = 0.5; }
    hCol = clamp(hCol + c.pan * 0.6, h ? 1 : 0, h ? 3 : 2);
    seedA = cfg.seedInt + c.sec * 7919;                                 // same slot of the bar in the same section →
    key = c.slot * 4 + h * 2 + (c.bar % 4 === 3 ? 1 : 0);               // same small choices: a groove can be learnt
  };

  const slashOpts = (h, n, pair, lead) => {
    const c = n.c, last = st.dir[h], gap = n.t - st.t[h], has = st.has[h] && gap < 1.6, px = st.x[h], py = st.y[h];
    const flow = st.has[h] && last >= 0 && gap < RESET_GAP;
    if (di === 0 && !pair && !lead && hash01(seedA, key, 999) < 0.3) {   // easy: some round gems, any direction
      for (let x = h ? 1 : 0; x <= (h ? 3 : 2); x++) for (let y = 0; y < 3; y++) opts.push([x, y, 8, ZONE[h][x] - hRowW * Math.abs(y - hRow) - hColW * Math.abs(x - hCol) + 0.3 * hash01(seedA, key, x * 4 + y)]);
      return;
    }
    const set = DIR_SETS[di], accent = c.kick || c.strength > 0.75;
    for (let d = 0; d < 8; d++) {
      if (!(set[d] > 0)) continue;
      const v = DIR_VECTORS[d];
      let s = set[d];
      if (flow) { const dd = steps(d, (last + 4) % 8); if (dd > 1) continue; s += dd === 0 ? 1 : NEAR_FLOW[di]; }   // parity
      else { if (last >= 0 && gap < 2 * RESET_GAP) s += 0.8 * (1 - steps(d, (last + 4) % 8) / 4); s -= v[1] * (accent ? 0.5 : 0.2); }
      if (pair && pair.kind === 'slash' && pair.dir < 8) { if (d === pair.dir) s += 1; else if (d === (8 - pair.dir) % 8) s += 0.8; }
      if (lead) s -= v[1] * 0.3;
      const inward = h ? -v[0] : v[0];
      for (let x = h ? 1 : 0; x <= (h ? 3 : 2); x++) {
        const side = h ? 1.5 - x : x - 1.5;               // > 0: on the other hand's side
        if (side > 0 && inward > 0.5) continue;           // never cut further across the body
        for (let y = 0; y < 3; y++) {
          let sc = s + ZONE[h][x] - hRowW * Math.abs(y - hRow) - hColW * Math.abs(x - hCol) + 0.45 * v[1] * (y - 1) + 0.17 * inward * side;
          if (has) { const mx = (x - px) * COL_M, my = (y - py) * ROW_M, ml = Math.hypot(mx, my); if (ml > 0.01) sc += 0.5 * (mx * v[0] + my * v[1]) / ml - 0.25 * ml; }
          if (pair && y === pair.y) sc += 0.5;
          if (lead && x > 1) sc -= 1.2 * (x - 1);
          opts.push([x, y, d, sc + (di >= 2 ? 0.5 : 0.35) * hash01(seedA, key, d * 16 + x * 4 + y)]);
        }
      }
    }
  };

  /** Staff: one rigid rod. Each cut turns it one way (sense); consecutive cuts must turn it back and forth. */
  const staffOpts = (h, n, pair, lead) => {
    const flow = st.sense !== 0 && n.t - st.senseT < RESET_GAP;
    if (di === 0 && !pair && !lead && hash01(seedA, key, 999) < 0.25) {
      for (let x = h ? 2 : 0; x <= (h ? 3 : 1); x++) for (let y = 0; y < 3; y++) opts.push([x, y, 8, (x === 0 || x === 3 ? 1 : 0.4) - 0.5 * hRowW * Math.abs(y - hRow) + 0.3 * hash01(seedA, key, x * 4 + y)]);
      return;
    }
    for (let vy = -1; vy <= 1; vy += 2) {
      const sense = h === 1 ? -vy : vy;
      if (pair ? sense !== pair.sense : flow && sense === st.sense) continue;
      const ds = vy < 0 ? [4, 3, 5] : [0, 1, 7];
      for (let k = 0; k < 3; k++) {
        const w = k === 0 ? 1 : pair || lead ? 0 : STAFF_DIAG[di];
        if (!(w > 0)) continue;
        const s = w + (flow || pair ? 0 : vy < 0 ? 0.5 : 0);
        for (let x = h ? 2 : 0; x <= (h ? 3 : 1); x++) {
          const zw = x === 0 || x === 3 ? 1 : pair || lead ? -1 : 0.4;
          for (let y = 0; y < 3; y++) opts.push([x, y, ds[k], s + zw - 0.5 * hRowW * Math.abs(y - hRow) + 0.5 * vy * (y - 1) + 0.3 * hash01(seedA, key, ds[k] * 16 + x * 4 + y)]);
        }
      }
    }
  };

  const smashOpts = (h, n, pair, lead) => {
    const c = n.c, has = st.has[h] && n.t - st.t[h] < 1.6, row = Math.min(1, hRow);
    const dir = c.kick || c.strength >= 0.75 || pair || lead ? DIR.S : DIR.ANY;
    for (let x = h ? 1 : 0; x <= (h ? 3 : 2); x++) for (let y = 0; y < 2; y++) {
      let sc = ZONE[h][x] - 0.9 * Math.abs(y - row) - hColW * Math.abs(x - hCol) - (has ? 0.5 * meleeDist(st.x[h], st.y[h], x, y) : 0);
      if (pair && y === pair.y) sc += 0.6;
      if (lead && x > 1) sc -= 1.2 * (x - 1);
      opts.push([x, y, dir, sc + 0.3 * hash01(seedA, key, x * 4 + y)]);
    }
  };

  /** Boxing combinations: straights in the middle, hooks from outside, uppercuts low. */
  const punchOpts = (h, n, pair, lead) => {
    const c = n.c;
    if (n.t - st.lastAny > comboGap) st.combo = 0;
    const tpls = PUNCH_TPL[di], tpl = tpls[Math.floor(hash01(seedA, (c.bar >> 1) & 1, 555) * tpls.length)];
    const move = pair || lead ? 0 : tpl[st.combo % tpl.length];
    const inner = h ? 2 : 1, outer = h ? 3 : 0, row = c.mi >= 0 ? clamp(hRow, 1, 2) : c.kick ? 1 : 2;
    for (let y = 1; y <= 2; y++) {
      opts.push([inner, y, DIR.ANY, (move === 0 ? 1.5 : 0.5) - 0.7 * Math.abs(y - row) + (pair && y === pair.y ? 0.6 : 0) + 0.3 * hash01(seedA, key, y)]);
      if (!pair && !lead) opts.push([outer, y, h ? DIR.W : DIR.E, (move === 1 ? 1.5 : -0.3) - 0.5 * Math.abs(y - row) + 0.3 * hash01(seedA, key, 8 + y)]);
    }
    if (di >= 1) opts.push([inner, 0, DIR.N, (move === 2 ? 1.5 : -0.5) + (pair && pair.y === 0 ? 0.6 : 0)]);
  };

  /** Targets on the far wall: sweep sideways with the contour, height from the pitch, never far at speed. */
  const shotOpts = (h, n, pair, lead) => {
    const c = n.c, has = st.has[h] && n.t - st.t[h] < 1.6, lo = h ? 1 : 0, hi = h ? 3 : 2;
    const target = clamp(has ? st.x[h] + (c.mi >= 0 && mel[c.mi].contour ? mel[c.mi].contour : st.sweep[h]) : (h ? 2 : 1), lo, hi) + c.pan * 0.5;
    for (let x = lo; x <= hi; x++) for (let y = 0; y < 3; y++) {
      let sc = ZONE[h][x] - hRowW * Math.abs(y - hRow) - 0.6 * Math.abs(x - target) + 0.15 * Math.abs(x - 1.5);
      if (pair && y === pair.y) sc += 0.5;
      if (lead && x > 1) sc -= 1.2 * (x - 1);
      opts.push([x, y, DIR.ANY, sc + 0.4 * hash01(seedA, key, x * 4 + y)]);
    }
  };

  /** Bolts for a shield that is carried, not swung: one step at a time. */
  const guardOpts = (h, n, pair, lead) => {
    const has = st.has[h] && n.t - st.t[h] < 1.6, px = st.x[h], py = st.y[h];
    for (let x = h ? 1 : 0; x <= (h ? 3 : 2); x++) {
      if (has && Math.abs(x - px) > 1) continue;
      for (let y = 0; y < 3; y++) {
        if (has && Math.abs(y - py) > 1) continue;
        let sc = ZONE[h][x] - hRowW * Math.abs(y - hRow) - hColW * Math.abs(x - hCol) - (has ? 0.6 * meleeDist(px, py, x, y) : 0);
        if (lead && x > 1) sc -= 1.2 * (x - 1);
        opts.push([x, y, DIR.ANY, sc + 0.3 * hash01(seedA, key, x * 4 + y)]);
      }
    }
  };
  const GEN = { slash: slashOpts, smash: smashOpts, punch: punchOpts, shot: shotOpts, guard: guardOpts };

  const commit = (h, n, kind, o) => {
    const x = o[0], y = o[1], dir = o[2];
    const rec = { t: n.t, hand: h, kind, x, y, dir, sense: 0 };
    if (staff) {
      const flow = st.sense !== 0 && n.t - st.senseT < RESET_GAP;
      rec.sense = dir < 8 ? (h === 1 ? -1 : 1) * Math.sign(DIR_VECTORS[dir][1]) : flow ? -st.sense : 0;
      st.sense = rec.sense; st.senseT = n.t;
    }
    if (kind === 'shot') {
      const lo = h ? 1 : 0, hi = h ? 3 : 2;
      if (x <= lo) st.sweep[h] = 1; else if (x >= hi) st.sweep[h] = -1; else if (st.has[h] && x !== st.x[h]) st.sweep[h] = x > st.x[h] ? 1 : -1;
    }
    if (kind === 'punch') st.combo++;
    st.x[h] = x; st.y[h] = y; st.t[h] = n.t; st.dir[h] = dir < 8 ? dir : -1; st.has[h] = true; st.lastAny = n.t;
    recent.push(rec);
    notes.push({ t: n.t, hand: h, kind, x, y, dir, strength: Math.round(n.c.strength * 100) / 100, src: n.c.src });
    return rec;
  };

  /** Place one note: the best-scoring option that is playable; without one the note is left out. */
  const place = (n, pair, lead) => {
    const h = n.hand, kind = kinds[h];
    setHint(n, h);
    opts.length = 0;
    (staff ? staffOpts : GEN[kind])(h, n, pair, lead);
    for (let relax = 0; relax < 2; relax++) {
      let best = null;
      for (const o of opts) if ((!best || o[3] > best[3]) && feasible(h, kind, n.t, o[0], o[1], o[2], relax === 1)) best = o;
      if (best) { if (relax) dbg.relaxed++; return commit(h, n, kind, best); }
    }
    dbg.dropped++;
    return null;
  };

  /** Beads along a sustained lead note: a smooth sweep from where the hand is towards where the melody goes next. */
  const placeChain = (ch, id) => {
    const h = ch.hand, kind = kinds[h], m = mel[ch.mi], n = ch.n, lo = h ? 1.2 : 0, hi = h ? 3 : 1.8;
    const fresh = !st.has[h] || ch.t0 + ch.step - st.t[h] > 1.6;       // otherwise the chain starts where the hand is
    const x0 = fresh ? (h ? 2.2 : 0.8) : st.x[h], y0 = fresh ? m.row : st.y[h];
    const span = Math.min(1.6, 0.3 + 0.18 * n);
    let xe = x0 + ch.sweep * span;
    if (xe < lo || xe > hi) { const alt = x0 - ch.sweep * span; xe = alt >= lo && alt <= hi ? alt : clamp(xe, lo, hi); }
    let ye = clamp(ch.rowNext, 0, 2), bulge = Math.abs(ye - y0) < 0.6 ? (y0 > 1 ? -0.5 : 0.5) : 0;
    const lim = travelLimit(kind, di) * 0.5 * ch.step;
    let pts = [];
    for (let pass = 0; pass < 3; pass++) {
      pts = [];
      let px = x0, py = y0, worst = 0;
      for (let j = 1; j <= n; j++) {
        const s = j / n, e = s * s * (3 - 2 * s);
        const x = x0 + (xe - x0) * e, y = clamp(y0 + (ye - y0) * e + bulge * Math.sin(Math.PI * s), 0, 2);
        if (j > 1 || !fresh) worst = Math.max(worst, travelAmount(kind, px, py, x, y));
        pts.push([x, y]); px = x; py = y;
      }
      if (worst <= lim) break;
      const k = 0.92 * lim / worst;
      xe = x0 + (xe - x0) * k; ye = y0 + (ye - y0) * k; bulge *= k;
    }
    live = [];
    for (let j = 0; j < n; j++) {
      const b = { t: ch.t0 + (j + 1) * ch.step, hand: h, x: r3(pts[j][0]), y: r3(pts[j][1]), chain: id };
      beads.push(b); live.push(b);
    }
    const end = live[n - 1];
    st.x[h] = end.x; st.y[h] = end.y; st.t[h] = end.t; st.dir[h] = -1; st.has[h] = true;
    if (staff) st.sense = 0;
  };

  let ni = 0, ch = 0;
  while (ni < assigned.length || ch < chains.length) {
    const nt = ni < assigned.length ? assigned[ni].t : Infinity;
    if (ch < chains.length && chains[ch].t0 + chains[ch].step < nt) { placeChain(chains[ch], ch); ch++; continue; }
    let a = assigned[ni], b = ni + 1 < assigned.length && assigned[ni + 1].t === a.t ? assigned[ni + 1] : null;
    ni += b ? 2 : 1;
    if (!b) { place(a, null, false); continue; }
    if (a.hand > b.hand) { const tmp = a; a = b; b = tmp; }
    const left = place(a, null, true);          // a double: the left note first, kept to its side …
    place(b, left, false);                      // … then the right one written to match it
  }
  return { notes, beads };
}
