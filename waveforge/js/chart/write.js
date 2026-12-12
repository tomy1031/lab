// js/chart/write.js — step 4–5 of the chart pipeline (pure): give every chosen note a position and a direction that
// its weapon can play (slash flow with parity, staff turns, hammer blows, punch combinations, aimed shots, carried
// shield), and lay the bead chains along the lead line. Everything is written in time order with a small model of
// where each hand is and how it last moved.
import { DIR, DIR_VECTORS } from '../core/constants.js';
import { clamp } from './timeline.js';
import { travelOk, travelLimit, travelAmount, meleeDist, segDist, segDistOff, swingOf, RESET_GAP, FIRST_NOTE, COL_M, ROW_M, hash01 } from './rules.js';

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
  const notes = [], beads = [];
  let opts = [];
  const st = { x: [1, 2], y: [1, 1], t: [-99, -99], dir: [-1, -1], has: [false, false], sweep: [-1, 1], sense: 0, senseT: -99, combo: 0, lastAny: -99, lastHand: -1 };
  const recent = [];          // notes already written, in time order: vision blocks and tangles are checked against them
  let live = [];              // beads of the chain that is running
  const blockWin = Math.min(0.9 * tl.beatLen, 0.6);
  const comboGap = Math.max(0.9 * tl.beatLen, 0.5);
  const XLO = [0, di < 2 ? 2 : 1], XHI = [di < 2 ? 1 : 2, 3];   // easy / normal: each hand stays on its own half
  const crossWin = di === 3 ? 0.25 : 0.45;       // expert may cross the arms after a quarter of a second, the others not at speed
  let hRow = 1, hRowW = 0, hCol = 1, hColW = 0, seedA = 0, key = 0;
  const twin = cfg.rep ? cfg.rep.twin : null, written = twin ? new Map() : null;   // candidate → [left, right] note written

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
  const feasible = (h, kind, t, x, y, dir, relax, extra) => {
    if (st.has[h]) { const dt = t - st.t[h]; if (dt < 1.6 && !travelOk(kind, di, st.x[h], st.y[h], x, y, dt)) return false; }
    const shot = kind === 'shot';
    if (extra && (extra.kind === 'shot') === shot && !untangled(h, kind, x, y, dir, extra)) return false;   // the other half of a double
    for (let i = recent.length - 1; i >= 0; i--) {
      const q = recent[i], dt = t - q.t;
      if (dt > blockWin) break;
      if ((q.kind === 'shot') !== shot) continue;
      if (dt > 1e-6 && !relax && Math.abs(q.x - x) < 0.5 && Math.abs(q.y - y) < 0.5) return false;   // it would hide behind q
      if (q.hand === h) continue;
      if (dt <= 0.12) { if (!untangled(h, kind, x, y, dir, q)) return false; continue; }
      if (dt <= crossWin && (h === 0 ? x > q.x : x < q.x)) return false;   // arms cross only on purpose and with time
      if (dt > 0.4 || shot) continue;
      let sw = swingOf(q.kind, q.dir);                     // where the other weapon went after its note …
      if (sw && segDistOff(x, y, q.x, q.y, sw[2], sw[3]) < 0.4) return false;
      sw = swingOf(kind, dir);                             // … and where this one comes from, while that note is still near
      if (sw && segDistOff(q.x, q.y, x, y, sw[0], sw[1]) < 0.36) return false;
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
    hCol = clamp(hCol + c.pan * 0.6, XLO[h], XHI[h]);
    seedA = cfg.seedInt + c.sec * 7919;                                 // same slot of the bar in the same section →
    key = c.slot * 4 + h * 2 + (c.bar % 4 === 3 ? 1 : 0);               // same small choices: a groove can be learnt
  };

  const slashOpts = (h, n, pair, lead) => {
    const c = n.c, last = st.dir[h], gap = n.t - st.t[h], has = st.has[h] && gap < 1.6, px = st.x[h], py = st.y[h];
    const flow = st.has[h] && last >= 0 && gap < RESET_GAP;
    if (di === 0 && !pair && !lead && hash01(seedA, key, 999) < 0.3) {   // easy: some round gems, any direction
      for (let x = XLO[h]; x <= (XHI[h]); x++) for (let y = 0; y < 3; y++) opts.push([x, y, 8, ZONE[h][x] - hRowW * Math.abs(y - hRow) - hColW * Math.abs(x - hCol) + 0.3 * hash01(seedA, key, x * 4 + y)]);
      return;
    }
    const set = n.t < FIRST_NOTE + 8 ? DIR_SETS[Math.min(di, 1)] : DIR_SETS[di], accent = c.kick || c.strength > 0.75;   // the first seconds teach: plain cuts
    for (let d = 0; d < 8; d++) {
      if (!(set[d] > 0)) continue;
      const v = DIR_VECTORS[d];
      let s = set[d];
      if (flow) { const dd = steps(d, (last + 4) % 8); if (dd > 1) continue; s += dd === 0 ? 1 : NEAR_FLOW[di]; }   // parity
      else { if (last >= 0 && gap < 4 * RESET_GAP) s += (gap < 2 * RESET_GAP ? 1.1 : 0.5) * (1 - steps(d, (last + 4) % 8) / 4); s -= v[1] * (accent ? 0.5 : 0.2); }
      if (pair && pair.kind === 'slash' && pair.dir < 8) { if (d === pair.dir) s += 1; else if (d === (8 - pair.dir) % 8) s += 0.8; }
      const inward = h ? -v[0] : v[0];
      if (lead) s -= v[1] * 0.3 + (inward > 0 ? 1.2 : 0);
      for (let x = XLO[h]; x <= (XHI[h]); x++) {
        const side = h ? 1.5 - x : x - 1.5;               // > 0: on the other hand's side
        if (side > 0 && inward > 0.5) continue;           // never cut further across the body
        for (let y = 0; y < 3; y++) {
          let sc = s + ZONE[h][x] - hRowW * Math.abs(y - hRow) - hColW * Math.abs(x - hCol) + 0.45 * v[1] * (y - 1) + 0.17 * inward * side;
          if (has) { const mx = (x - px) * COL_M, my = (y - py) * ROW_M, ml = Math.hypot(mx, my); if (ml > 0.01) sc += 0.5 * (mx * v[0] + my * v[1]) / ml - 0.25 * ml; }
          if (pair && y === pair.y) sc += 0.5;
          if (lead) sc -= 1.2 * Math.max(0, h ? 2 - x : x - 1);
          opts.push([x, y, d, sc + (di >= 2 ? 0.5 : 0.35) * hash01(seedA, key, d * 16 + x * 4 + y)]);
        }
      }
    }
  };

  /** Staff: one rigid rod. Each cut turns it one way (sense); consecutive cuts must turn it back and forth. */
  const staffOpts = (h, n, pair, lead) => {
    const flow = st.sense !== 0 && n.t - st.senseT < RESET_GAP;
    const phase = hash01(seedA, n.c.bar >> 1, 31) < 0.3 ? 1 : -1;      // mostly paddling down; some two-bar groups paddle up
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
        const s = w + (vy === phase ? 0.6 : 0) + (h !== st.lastHand ? 0.3 : 0);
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
    for (let x = XLO[h]; x <= (XHI[h]); x++) for (let y = 0; y < 2; y++) {
      let sc = ZONE[h][x] - 0.9 * Math.abs(y - row) - hColW * Math.abs(x - hCol) - (has ? 0.5 * meleeDist(st.x[h], st.y[h], x, y) : 0);
      if (pair && y === pair.y) sc += 0.6;
      if (lead) sc -= 1.2 * Math.max(0, h ? 2 - x : x - 1);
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
    const c = n.c, has = st.has[h] && n.t - st.t[h] < 1.6, lo = XLO[h], hi = XHI[h];
    const target = clamp(has ? st.x[h] + (c.mi >= 0 && mel[c.mi].contour ? mel[c.mi].contour : st.sweep[h]) : (h ? 2 : 1), lo, hi) + c.pan * 0.5;
    for (let x = lo; x <= hi; x++) for (let y = 0; y < 3; y++) {
      let sc = ZONE[h][x] - hRowW * Math.abs(y - hRow) - 0.6 * Math.abs(x - target) + 0.15 * Math.abs(x - 1.5);
      if (pair && y === pair.y) sc += 0.5;
      if (lead) sc -= 1.2 * Math.max(0, h ? 2 - x : x - 1);
      opts.push([x, y, DIR.ANY, sc + 0.4 * hash01(seedA, key, x * 4 + y)]);
    }
  };

  /** Bolts for a shield that is carried, not swung: one step at a time. */
  const guardOpts = (h, n, pair, lead) => {
    const has = st.has[h] && n.t - st.t[h] < 1.6, px = st.x[h], py = st.y[h];
    for (let x = XLO[h]; x <= (XHI[h]); x++) {
      if (has && Math.abs(x - px) > 1) continue;
      for (let y = 0; y < 3; y++) {
        if (has && Math.abs(y - py) > 1) continue;
        let sc = ZONE[h][x] - hRowW * Math.abs(y - hRow) - hColW * Math.abs(x - hCol) - (has ? 0.6 * meleeDist(px, py, x, y) : 0);
        if (lead) sc -= 1.2 * Math.max(0, h ? 2 - x : x - 1);
        opts.push([x, y, DIR.ANY, sc + 0.3 * hash01(seedA, key, x * 4 + y)]);
      }
    }
  };
  const GEN = { slash: slashOpts, smash: smashOpts, punch: punchOpts, shot: shotOpts, guard: guardOpts };

  const commit = (h, n, kind, o) => {
    const x = o[0], y = o[1], dir = o[2];
    const rec = { t: n.t, hand: h, kind, x, y, dir, sense: 0, from: st.has[h] && n.t - st.t[h] < RESET_GAP ? `${st.x[h]},${st.y[h]},${st.dir[h]}` : '' };
    if (staff) {
      const flow = st.sense !== 0 && n.t - st.senseT < RESET_GAP;
      rec.sense = dir < 8 ? (h === 1 ? -1 : 1) * Math.sign(DIR_VECTORS[dir][1]) : flow ? -st.sense : 0;
      st.sense = rec.sense; st.senseT = n.t;
    }
    if (kind === 'shot') {
      const lo = XLO[h], hi = XHI[h];
      if (x <= lo) st.sweep[h] = 1; else if (x >= hi) st.sweep[h] = -1; else if (st.has[h] && x !== st.x[h]) st.sweep[h] = x > st.x[h] ? 1 : -1;
    }
    if (kind === 'punch') st.combo++;
    st.x[h] = x; st.y[h] = y; st.t[h] = n.t; st.dir[h] = dir < 8 ? dir : -1; st.has[h] = true; st.lastAny = n.t; st.lastHand = h;
    recent.push(rec);
    if (written) { let r = written.get(n.c); if (!r) written.set(n.c, r = [null, null]); r[h] = rec; }
    notes.push({ t: n.t, hand: h, kind, x, y, dir, strength: Math.round(n.c.strength * 100) / 100, src: n.c.src });
    if (cfg.tiers) cfg.tiers.push(n.c.tier || 0);
    return rec;
  };

  const genOpts = (n, pair, lead) => {
    const h = n.hand;
    setHint(n, h); opts = []; (staff ? staffOpts : GEN[kinds[h]])(h, n, pair, lead);
    if (written) {            // a repeat: the twin's lane and direction, wherever the flow rules leave them open
      const j = twin[n.c.ci], r = j >= 0 ? written.get(tl.cands[j]) : null, q = r ? r[h] : null;
      if (q) {                // full weight when the hand comes from where it came from the first time; else the flow leads
        const from = st.has[h] && n.t - st.t[h] < RESET_GAP ? `${st.x[h]},${st.y[h]},${st.dir[h]}` : '', k = from === q.from ? 2 : 0.6;
        for (const o of opts) o[3] += k * ((o[0] === q.x && o[1] === q.y ? 1 : 0) + (o[2] === q.dir ? 1 : 0));
      }
    }
    return opts;
  };
  const bestOf = (n, list, relax, extra) => {
    const h = n.hand, kind = kinds[h];
    let best = null;
    for (const o of list) if ((!best || o[3] > best[3]) && feasible(h, kind, n.t, o[0], o[1], o[2], relax, extra)) best = o;
    return best;
  };
  /** Place one note: the best-scoring option that is playable; without one the note is left out. */
  const place = (n) => {
    if (staff) {              // either end of the rod may take a single note: the one whose cut keeps the rod turning
      let pick = null, hand = n.hand;
      for (const h of [n.hand, 1 - n.hand]) {
        if (st.has[h] && n.t - st.t[h] < cfg.minGap[h] - 1e-9) continue;
        n.hand = h;
        const o = bestOf(n, genOpts(n, null, false), false, null);
        if (o && (!pick || o[3] > pick[3])) { pick = o; hand = h; }
      }
      n.hand = hand;
      if (pick) return commit(hand, n, kinds[hand], pick);
    }
    const list = genOpts(n, null, false);
    let o = bestOf(n, list, false, null);
    if (!o) { o = bestOf(n, list, true, null); if (o) dbg.relaxed++; }
    if (!o) { dbg.dropped++; return null; }
    return commit(n.hand, n, kinds[n.hand], o);
  };
  const inFlow = (n) => (st.has[n.hand] && (staff ? st.sense !== 0 && n.t - st.senseT < RESET_GAP : st.dir[n.hand] >= 0 && n.t - st.t[n.hand] < RESET_GAP) ? 1 : 0);
  /** A double: the hand with less freedom first, the other written to match it; the best pair of the top few wins. */
  const placeDouble = (a, b) => {
    if (inFlow(b) > inFlow(a) || (inFlow(a) === inFlow(b) && cfg.minGap[b.hand] > cfg.minGap[a.hand])) { const tmp = a; a = b; b = tmp; }
    const ha = a.hand, ka = kinds[ha];
    const first = genOpts(a, null, true).filter((o) => feasible(ha, ka, a.t, o[0], o[1], o[2], false, null)).sort((p, q) => q[3] - p[3]);
    let best = null;
    for (let i = 0; i < first.length && i < 6; i++) {
      const o = first[i], sense = o[2] < 8 ? (ha === 1 ? -1 : 1) * Math.sign(DIR_VECTORS[o[2]][1]) : 0;
      const rec = { t: a.t, hand: ha, kind: ka, x: o[0], y: o[1], dir: o[2], sense };
      const p = bestOf(b, genOpts(b, rec, false), false, rec);
      if (p && (!best || o[3] + p[3] > best[2])) best = [o, p, o[3] + p[3]];
    }
    if (!best) { dbg.dropped++; place(a); return; }
    commit(ha, a, ka, best[0]);
    commit(b.hand, b, kinds[b.hand], best[1]);
  };

  /** Beads along a sustained lead note, a phrase of its own: the first on the note's onset, near the melody's row (as
   *  far as the resting hand gets there), then a smooth sweep towards where the melody goes next. */
  const placeChain = (ch, id) => {
    const h = ch.hand, kind = kinds[h], m = mel[ch.mi], n = ch.n, lo = h ? (staff ? 2.1 : 1.2) : 0, hi = h ? 3 : staff ? 0.9 : 1.8;
    let x0 = staff ? (h ? 2.7 : 0.3) : h ? 2.2 : 0.8, y0 = m.row;
    if (st.has[h] && ch.t0 - st.t[h] < 1.6) {
      const px = st.x[h], py = st.y[h], tx = x0, ty = y0, dt = 0.8 * (ch.t0 - st.t[h]);
      for (let k = 1; k >= 0; k -= 0.125) {
        x0 = px + (tx - px) * k; y0 = py + (ty - py) * k;
        if (travelOk(kind, di, px, py, x0, y0, dt)) break;
      }
    }
    const span = Math.min(1.6, 0.3 + 0.18 * n);
    let xe = x0 + ch.sweep * span;
    if (xe < lo || xe > hi) { const alt = x0 - ch.sweep * span; xe = alt >= lo && alt <= hi ? alt : clamp(xe, lo, hi); }
    let ye = clamp(ch.rowNext, 0, 2), bulge = Math.abs(ye - y0) < 0.6 ? (y0 > 1 ? -0.5 : 0.5) : 0;
    const lim = travelLimit(kind, di) * 0.5 * ch.step;
    let pts = [];
    for (let pass = 0; pass < 3; pass++) {
      pts = [];
      let px = x0, py = y0, worst = 0;
      for (let j = 0; j < n; j++) {
        const s = j / (n - 1), e = s * s * (3 - 2 * s);
        const x = x0 + (xe - x0) * e, y = clamp(y0 + (ye - y0) * e + bulge * Math.sin(Math.PI * s), 0, 2);
        if (j) worst = Math.max(worst, travelAmount(kind, px, py, x, y));
        pts.push([x, y]); px = x; py = y;
      }
      if (worst <= lim) break;
      const k = 0.92 * lim / worst;
      xe = x0 + (xe - x0) * k; ye = y0 + (ye - y0) * k; bulge *= k;
    }
    live = [];
    for (let j = 0; j < n; j++) {
      const b = { t: ch.t0 + j * ch.step, hand: h, x: r3(pts[j][0]), y: r3(pts[j][1]), chain: id };
      beads.push(b); live.push(b);
    }
    const end = live[live.length - 1];
    st.x[h] = end.x; st.y[h] = end.y; st.t[h] = end.t; st.dir[h] = -1; st.has[h] = true;
    if (staff) st.sense = 0;
  };

  let ni = 0, ch = 0, chainId = 0;
  while (ni < assigned.length || ch < chains.length) {
    const nt = ni < assigned.length ? assigned[ni].t : Infinity;
    if (ch < chains.length && chains[ch].t0 < nt) { placeChain(chains[ch], chainId++); ch++; continue; }
    let a = assigned[ni], b = ni + 1 < assigned.length && assigned[ni + 1].t === a.t ? assigned[ni + 1] : null;
    ni += b ? 2 : 1;
    if (b) placeDouble(a, b); else place(a);
  }
  return { notes, beads };
}
