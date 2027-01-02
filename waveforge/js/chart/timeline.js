// js/chart/timeline.js — steps 1–2 of the chart pipeline (pure): make any Analysis safe to read, put every onset and
// melody note on the beat grid and turn them into weighted note candidates. A candidate keeps the time of the real
// sound; the grid only says how strong its metrical position is and where the bars are.

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
/** Clamp v to [a, b]. */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** First index i with arr[i] > t (arr ascending). */
export function upperBound(arr, t) {
  let lo = 0, hi = arr.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] > t) hi = mid; else lo = mid + 1; }
  return lo;
}

const LABELS = new Set(['intro', 'verse', 'chorus', 'bridge', 'break', 'drop', 'build', 'outro']);
const DRUMS = new Set(['kick', 'snare', 'hat', 'perc']);
const TYPE_W = { kick: 1, snare: 0.95, perc: 0.5, hat: 0.36, melody: 0.7 };      // musical weight (vocal: by likelihood)
const ACCENT = { kick: 1, snare: 1, vocal: 0.9, melody: 0.8, perc: 0.7, hat: 0.5 };
const TIME_PRIO = { kick: 5, snare: 5, perc: 4, hat: 3, vocal: 1, melody: 1 };    // merged sounds keep the sharpest attack's time
const SRC_PRIO = { kick: 6, snare: 5, vocal: 4, melody: 3, perc: 2, hat: 1 };
const METRIC_FLOOR = [0.08, 0.25, 0.5, 0.62];   // how much of a weight survives on the weakest metrical position
const DBL_STRENGTH = [9, 0.9, 0.8, 0.72];       // accent needed for a double, by difficulty
const DBL_METRIC = [9, 1, 0.85, 0.75];          // … and how strong the metrical position must be
const MERGE = 0.035;                            // sounds this close (s) are one event
/** Analyser confidence (0..1, missing = 1) an event needs before it may carry a note: drums, lead notes. A lead note
 *  below its floor still shapes height / contour but never places a note (or a bead chain) of its own. */
export const DRUM_FLOOR = 0.8, MEL_FLOOR = 0.8;
const WEAK_FLOOR = 0.5;                         // … and a weaker detection that may still fill a sparse part on the grid
const RISE_MIN = 0.04;                          // grid fillers: least local onset strength (beatRise), strongest used first
const HAT_RUN = 4;                              // a lone hat carries no note: only runs of this many confident hats
const confOf = (x) => (fin(x.confidence) ? clamp(x.confidence, 0, 1) : 1);

/**
 * Read an Analysis defensively and build the timeline the other steps work on.
 * @param {import('../core/types.js').Analysis} a   may be sparse, unsorted or partly broken
 * @param {number} di   difficulty index 0..3
 * @returns {object} { duration, g (beat grid covering the song), starts (bar starts as grid indices), meter, beatLen,
 *   conf, sections, drops, secOf(t), energyAt(t), mel (lead notes with row / contour / beats), cands (time-sorted) }
 */
export function prepare(a, di) {
  a = a || {};
  const onsets = (Array.isArray(a.onsets) ? a.onsets : []).filter((o) => o && fin(o.t) && o.t >= 0).slice().sort((x, y) => x.t - y.t);
  const melSrc = (Array.isArray(a.melody) ? a.melody : []).filter((m) => m && fin(m.t) && m.t >= 0).slice().sort((x, y) => x.t - y.t);
  const rawBeats = Array.isArray(a.beats) ? a.beats : [];
  const sortedBeats = rawBeats.filter(fin).slice().sort((x, y) => x - y);
  let duration = fin(a.duration) && a.duration > 0 ? a.duration : 0;
  if (!duration) {
    for (const o of onsets) duration = Math.max(duration, o.t + 1);
    for (const m of melSrc) duration = Math.max(duration, m.t + (fin(m.dur) ? m.dur : 0) + 1);
    if (sortedBeats.length) duration = Math.max(duration, sortedBeats[sortedBeats.length - 1] + 1);
  }

  // ---- beat grid: clean, then extended so that it covers 0..duration
  let g = [];
  for (const b of sortedBeats) if (!g.length || b - g[g.length - 1] > 0.12) g.push(b);
  let synthetic = false;
  if (g.length < 2) {
    const bpm = fin(a.bpm) && a.bpm >= 40 && a.bpm <= 300 ? a.bpm : 120, iv = 60 / bpm;
    const s = g.length ? ((g[0] % iv) + iv) % iv : 0;
    g = [];
    for (let i = 0; s + i * iv <= duration + iv || i < 2; i++) g.push(s + i * iv);
    synthetic = true;
  }
  const iv0 = g[1] - g[0], ivN = g[g.length - 1] - g[g.length - 2];
  const pre = g[0] > 1e-6 ? Math.min(4000, Math.ceil(g[0] / iv0 - 1e-9)) : 0;
  if (pre) { const head = []; for (let i = pre; i >= 1; i--) head.push(g[0] - i * iv0); g = head.concat(g); }
  for (let k = 0; g[g.length - 1] < duration + ivN && k < 100000; k++) g.push(g[g.length - 1] + ivN);

  // ---- bars
  const meter = fin(a.meter) && a.meter >= 2 && a.meter <= 12 ? Math.round(a.meter) : 4;
  const nearest = (t) => { const i = upperBound(g, t); if (i <= 0) return 0; if (i >= g.length) return g.length - 1; return t - g[i - 1] <= g[i] - t ? i - 1 : i; };
  const dbIdx = (Array.isArray(a.downbeats) ? a.downbeats : []).filter((d) => Number.isInteger(d) && d >= 0 && d < rawBeats.length && fin(rawBeats[d]));
  let marks = synthetic ? [] : Array.from(new Set(dbIdx.map((d) => nearest(rawBeats[d])))).sort((x, y) => x - y);
  if (!marks.length) marks = [Math.min(pre, g.length - 1)];
  const startSet = new Set([0]);
  for (let i = marks[0]; i >= 0; i -= meter) startSet.add(i);
  for (let k = 0; k < marks.length; k++) {
    const m1 = k + 1 < marks.length ? marks[k + 1] : g.length + meter;
    for (let i = marks[k]; i < m1 - 0.6 * meter && i < g.length; i += meter) startSet.add(i);
  }
  const starts = Array.from(startSet).sort((x, y) => x - y);
  const posInBar = new Int32Array(g.length), barOf = new Int32Array(g.length);
  for (let i = 0, b = -1, s = 0; i < g.length; i++) {
    if (b + 1 < starts.length && starts[b + 1] === i) { b++; s = i; }
    posInBar[i] = i - s; barOf[i] = b;
  }
  const ivs = [];
  for (let i = 1; i < g.length; i++) ivs.push(g[i] - g[i - 1]);
  ivs.sort((x, y) => x - y);
  const beatLen = ivs[ivs.length >> 1] || 0.5;
  const conf = fin(a.bpmConfidence) ? clamp(a.bpmConfidence, 0, 1) : 1;

  /** Metrical position of time t → out { m: strength 0..1, beat: grid index, bar, slot: 12ths of a beat in the bar, bl }. */
  const metric = (t, out) => {
    let i = upperBound(g, t) - 1;
    if (i < 0) i = 0;
    if (i > g.length - 2) i = g.length - 2;
    const iv = g[i + 1] - g[i], f = (t - g[i]) / iv, tol = clamp(0.035 / iv, 0.04, 0.1);
    let m, sub, bi = i;
    if (f < tol || f > 1 - tol) { if (f > 0.5) bi = i + 1; const p = posInBar[bi]; m = p === 0 ? 1 : (meter === 4 && p === 2) ? 0.85 : 0.75; sub = 0; }
    else if (Math.abs(f - 0.5) < tol) { m = 0.5; sub = 6; }
    else if (Math.abs(f - 0.25) < tol) { m = 0.28; sub = 3; }
    else if (Math.abs(f - 0.75) < tol) { m = 0.28; sub = 9; }
    else if (Math.abs(f - 1 / 3) < tol) { m = 0.3; sub = 4; }
    else if (Math.abs(f - 2 / 3) < tol) { m = 0.3; sub = 8; }
    else { m = 0.15; sub = clamp(Math.floor(f * 12), 0, 11); }
    out.m = m; out.beat = bi; out.bar = barOf[bi]; out.slot = posInBar[bi] * 12 + sub; out.bl = iv;
    return out;
  };

  // ---- sections: contiguous, covering 0..duration
  const secSrc = (Array.isArray(a.sections) ? a.sections : [])
    .filter((s) => s && fin(s.t0) && fin(s.t1) && s.t1 > s.t0 && s.t0 < duration && s.t1 > 0).slice().sort((x, y) => x.t0 - y.t0);
  const sections = [];
  for (const s of secSrc) {
    const prev = sections[sections.length - 1];
    const t0 = prev ? Math.max(s.t0, prev.t0 + 0.01) : 0, t1 = Math.min(duration, s.t1);
    if (t1 <= t0 + 0.01) continue;
    if (prev) prev.t1 = t0;
    sections.push({ t0, t1, energy: clamp(fin(s.energy) ? s.energy : 0.6, 0, 1), label: LABELS.has(s.label) ? s.label : 'verse' });
  }
  if (!sections.length) sections.push({ t0: 0, t1: duration, energy: 0.7, label: 'verse' });
  sections[sections.length - 1].t1 = Math.max(duration, sections[sections.length - 1].t0);
  const secT0 = sections.map((s) => s.t0);
  const secOf = (t) => Math.max(0, upperBound(secT0, t) - 1);
  const drops = [];
  for (let k = 1; k < sections.length; k++) {
    const p = sections[k - 1], s = sections[k];
    if (s.label === 'drop' || s.energy - p.energy >= 0.25 || (s.label === 'chorus' && p.label === 'build')) drops.push({ t: s.t0, energy: s.energy, k });
  }

  // ---- energy curve (null when there is none, or when it is flat zero and therefore says nothing)
  const en = a.energy && fin(a.energy.step) && a.energy.step > 0 && Array.isArray(a.energy.values) && a.energy.values.length ? a.energy : null;
  let flat = true;
  if (en) for (const v of en.values) if (v > 0.05) { flat = false; break; }
  const energyAt = (t) => (en && !flat ? clamp(+en.values[Math.min(en.values.length - 1, Math.max(0, Math.floor(t / en.step)))] || 0, 0, 1) : null);

  // ---- lead line: pitch → row within the range of the phrase around it, contour against the previous note
  const M = { m: 0, beat: 0, bar: 0, slot: 0, bl: beatLen };
  const mel = melSrc.map((m) => ({
    t: m.t, dur: fin(m.dur) && m.dur > 0 ? m.dur : 0.2, pitch: fin(m.pitch) ? m.pitch : 60,
    strength: clamp(fin(m.strength) ? m.strength : 0.6, 0, 1), vocal: clamp(fin(m.vocal) ? m.vocal : 0, 0, 1), row: 1, contour: 0, beats: 0,
    conf: confOf(m),
  }));
  for (let k = 0; k < mel.length; k++) {
    const m = mel[k];
    let lo = m.pitch, hi = m.pitch;
    for (let j = Math.max(0, k - 6); j <= Math.min(mel.length - 1, k + 6); j++) {
      if (Math.abs(mel[j].t - m.t) > 8) continue;
      lo = Math.min(lo, mel[j].pitch); hi = Math.max(hi, mel[j].pitch);
    }
    if (hi - lo < 4) { const mid = (hi + lo) / 2; lo = mid - 2; hi = mid + 2; }
    m.row = clamp(2 * (m.pitch - lo) / (hi - lo), 0, 2);
    const p = mel[k - 1];
    if (p && m.t - p.t < 2.5) { const d = m.pitch - p.pitch; m.contour = d > 0.5 ? 1 : d < -0.5 ? -1 : 0; }
    m.beats = m.dur / metric(m.t, M).bl;
  }

  // ---- local onset strength on the quarter-beat grid of the analysis (analyser output only; null otherwise)
  const aBeats = rawBeats.filter(fin);
  const rise = Array.isArray(a.beatRise) && aBeats.length >= 2 && a.beatRise.length >= 4 * aBeats.length - 3 ? a.beatRise : null;
  /** beatRise at time t when t is within ±25 ms of a quarter-beat of the analysis grid (else 0) */
  const riseAt = (t) => {
    if (!rise) return 0;
    let i = upperBound(aBeats, t) - 1;
    if (i < 0) i = 0;
    if (i > aBeats.length - 2) i = aBeats.length - 2;
    const iv = aBeats[i + 1] - aBeats[i], k = Math.round((t - aBeats[i]) / iv * 4);
    if (Math.abs(aBeats[i] + k * iv / 4 - t) > 0.025) return 0;
    const v = rise[4 * i + k];
    return fin(v) ? clamp(v, 0, 1) : 0;
  };
  /** distance (s) of t to the nearest half- or quarter-beat of the grid */
  const gridDist = (t) => {
    let i = upperBound(g, t) - 1;
    if (i < 0) i = 0;
    if (i > g.length - 2) i = g.length - 2;
    const iv = g[i + 1] - g[i], k = Math.round((t - g[i]) / iv * 4);
    return Math.abs(g[i] + k * iv / 4 - t);
  };

  /**
   * Fillers for music whose confident events are too few for the density target, in the order they are used
   * (tier): 1 lower-confidence detected onsets / lead notes on the grid (±25 ms of a quarter-beat); 2 the kick /
   * snare pattern of a section, carried over to its bars where the pattern is missing but the onset strength at
   * that position shows a rise; 3 grid positions with a clear local onset (on-beat; half-beat from normal; quarter-
   * beat on expert); 5 the bare grid of a loud part (energy ≥ 0.5) without usable onsets. Tiers 2, 3 and 5 carry
   * src 'beat' (they follow the grid, not a detected sound) and need the analyser's beatRise.
   */
  function fillCandidates() {
    const busy = cands.map((c) => c.t).sort((x, y) => x - y);
    const near = (t, d) => { const k = upperBound(busy, t - d - 1e-9); return k < busy.length && busy[k] <= t + d; };
    const add = (c) => { cands.push(c); busy.splice(upperBound(busy, c.t), 0, c.t); };
    const mk = (t, src, strength, w, tier, flags = {}) => {
      metric(t, M);
      return { t, src, strength, w: w * (floor + (1 - floor) * M.m), m: M.m, slot: M.slot, beat: M.beat, bar: M.bar, bl: M.bl, pan: 0, mi: -1, sec: secOf(t), tier, ...blank, ...flags };
    };
    // 1: weak detections on the grid
    const weak = [];
    for (const o of weakOnsets) weak.push({ t: o.t, ty: DRUMS.has(o.type) ? o.type : 'perc', s: clamp(fin(o.strength) ? o.strength : 0.5, 0, 1), cf: confOf(o), mi: -1 });
    mel.forEach((m, k) => { if (m.conf < MEL_FLOOR) weak.push({ t: m.t, ty: m.vocal >= 0.5 ? 'vocal' : 'melody', s: m.strength, cf: m.conf, mi: k }); });
    weak.sort((x, y) => x.t - y.t);
    for (const r of weak) {
      if (r.cf < WEAK_FLOOR || gridDist(r.t) > 0.025 || near(r.t, MERGE)) continue;
      const tw = r.ty === 'vocal' ? 0.6 + 0.35 * mel[r.mi].vocal : TYPE_W[r.ty];
      const c = mk(r.t, r.ty, r.s * ACCENT[r.ty], tw * (0.45 + 0.55 * r.s) * (0.5 + 0.5 * r.cf), 1);
      if (r.mi >= 0) c.mi = r.mi; else c[r.ty] = true;
      add(c);
    }
    if (!rise) return;                 // an exact analysis (built-in songs): its events are all there is
    patternAndGrid(near, add, mk);
    // 5: a part that plays out loud (energy ≥ 0.5) but shows no usable onset at all still gets the grid (on-beat;
    // half-beat from normal; quarter-beat on expert), the weakest choice of all
    for (let si = 0; si < sections.length; si++) {
      const s = sections[si];
      if (s.energy < 0.5 || (s.label === 'break' && di < 2)) continue;     // hard / expert: for the gap rule
      for (let i = upperBound(g, s.t0 - 1e-9); i + 1 < g.length && g[i] < s.t1; i++) {
        for (let q = 0; q < 4; q++) {
          if ((q === 2 && di < 1) || ((q & 1) && di < 3)) continue;
          const t = g[i] + q * (g[i + 1] - g[i]) / 4;
          if (t >= s.t1 || t > duration || near(t, 0.06)) continue;
          add(mk(t, 'beat', 0.4, 0.1 * (0.5 + riseAt(t)), 5));
        }
      }
    }
  }
  /** tiers 2 and 3 (need the analyser's beatRise) */
  function patternAndGrid(near, add, mk) {
    // 2: the section's kick / snare pattern (16th slots), where the onset strength supports it
    const bars = new Map();          // bar → { sec, slots: Set('k'|'s' + slot) }
    for (const c of cands) {
      if (c.tier !== 0 || !(c.kick || c.snare) || c.slot % 3) continue;
      let b = bars.get(c.bar);
      if (!b) bars.set(c.bar, b = new Set());
      if (c.kick) b.add('k' + c.slot);
      if (c.snare) b.add('s' + c.slot);
    }
    for (let si = 0; si < sections.length; si++) {
      const s = sections[si];
      const b0 = Math.max(0, upperBound(starts.map((x) => g[x]), s.t0 - 0.05) - 1);
      const inSec = [];
      for (let b = b0; b < starts.length && g[starts[b]] < s.t1 - 0.05; b++) if (g[starts[b]] >= s.t0 - 0.05) inSec.push(b);
      const full = inSec.filter((b) => bars.has(b) && bars.get(b).size >= 2);
      if (full.length < 2) continue;
      const cnt = new Map();
      for (const b of full) for (const k of bars.get(b)) cnt.set(k, (cnt.get(k) || 0) + 1);
      const pat = Array.from(cnt).filter(([, v]) => v >= Math.max(2, 0.6 * full.length)).map(([k]) => k);
      for (const b of inSec) {
        const i0 = starts[b];
        for (const k of pat) {
          const slot = +k.slice(1), bi = i0 + Math.floor(slot / 12);
          if (bi + 1 >= g.length) continue;
          const t = g[bi] + (slot % 12) / 12 * (g[bi + 1] - g[bi]);
          if (t < s.t0 || t >= s.t1 || near(t, 0.06)) continue;
          const rv = riseAt(t);
          if (rv < 0.12) continue;
          add(mk(t, 'beat', 0.55 + 0.3 * rv, 0.55 * (0.5 + 0.5 * rv), 2, k[0] === 'k' ? { kick: true } : { snare: true }));
        }
      }
    }
    // 3: grid positions with a clear onset
    for (let i = 0; i + 1 < aBeats.length; i++) {
      const iv = aBeats[i + 1] - aBeats[i];
      for (let q = 0; q < 4; q++) {
        if ((q === 2 && di < 1) || ((q & 1) && di < 3)) continue;
        const t = aBeats[i] + q * iv / 4, rv = rise[4 * i + q];
        if (!(rv >= RISE_MIN) || t < 0 || t > duration || near(t, 0.06)) continue;
        add(mk(t, 'beat', 0.4 + 0.3 * rv, 0.3 * rv, 3));
      }
    }
  }

  // ---- candidates: every sound, sounds that coincide merged into one event
  // only confident events carry notes; a hat only inside a run of confident hats (a lone one is often a false one)
  const raw = [], heard = [];
  const hatT = onsets.filter((o) => o.type === 'hat' && confOf(o) >= DRUM_FLOOR).map((o) => o.t);
  const hatOk = new Set();
  for (let i = 0; i < hatT.length;) {
    let j = i + 1;
    while (j < hatT.length && hatT[j] - hatT[j - 1] <= 1.05 * beatLen) j++;
    if (j - i >= HAT_RUN) for (let k = i; k < j; k++) hatOk.add(hatT[k]);
    i = j;
  }
  const weakOnsets = [];
  for (const o of onsets) {
    heard.push(o.t);
    const cf = confOf(o);
    if (cf < DRUM_FLOOR || (o.type === 'hat' && !hatOk.has(o.t))) { weakOnsets.push(o); continue; }
    raw.push({ t: o.t, ty: DRUMS.has(o.type) ? o.type : 'perc', s: clamp(fin(o.strength) ? o.strength : 0.5, 0, 1), pan: clamp(fin(o.pan) ? o.pan : 0, -1, 1), mi: -1, cf });
  }
  // a weak lead note only lends its contour to a sound it coincides with
  mel.forEach((m, k) => { heard.push(m.t); raw.push({ t: m.t, ty: m.vocal >= 0.5 ? 'vocal' : 'melody', s: m.strength, pan: 0, mi: k, cf: m.conf, weak: m.conf < MEL_FLOOR }); });
  raw.sort((x, y) => x.t - y.t);
  heard.sort((x, y) => x - y);
  const floor = METRIC_FLOOR[di] + (1 - METRIC_FLOOR[di]) * 0.6 * (1 - conf);
  const blank = { kick: false, snare: false, hat: false, perc: false, dbl: false, force: false };
  const cands = [];
  for (let i = 0; i < raw.length;) {
    let j = i + 1;
    while (j < raw.length && raw[j].t - raw[i].t <= MERGE) j++;
    let lead = -1;
    for (let k = i; k < j; k++) if (!raw[k].weak) { lead = k; break; }
    if (lead < 0) { i = j; continue; }                 // nothing here but weak lead notes
    let tp = raw[lead], sp = raw[lead], base = 0, acc = 0, mi = -1, panS = 0, panW = 0, kinds = 0;
    const c = { t: 0, src: '', strength: 0, w: 0, m: 0, slot: 0, beat: 0, bar: 0, bl: beatLen, pan: 0, mi: -1, sec: 0, tier: 0, ...blank };
    for (let k = i; k < j; k++) {
      const r = raw[k];
      if (r.weak) { if (mi < 0) mi = r.mi; continue; }
      const tw = r.ty === 'vocal' ? 0.6 + 0.35 * mel[r.mi].vocal : TYPE_W[r.ty];
      base = Math.max(base, tw * (0.45 + 0.55 * r.s) * r.cf);
      acc = Math.max(acc, r.s * ACCENT[r.ty]);
      if (TIME_PRIO[r.ty] > TIME_PRIO[tp.ty] || (TIME_PRIO[r.ty] === TIME_PRIO[tp.ty] && r.s > tp.s)) tp = r;
      if (SRC_PRIO[r.ty] > SRC_PRIO[sp.ty]) sp = r;
      if (r.mi >= 0) { if (mi < 0 || mel[mi].conf < MEL_FLOOR || mel[r.mi].strength > mel[mi].strength) mi = r.mi; kinds |= 16; }
      else { panS += r.pan * (r.s + 0.1); panW += r.s + 0.1; c[r.ty] = true; kinds |= r.ty === 'kick' ? 1 : r.ty === 'snare' ? 2 : r.ty === 'hat' ? 4 : 8; }
    }
    let nk = 0;
    for (let b = kinds; b; b >>= 1) nk += b & 1;
    metric(tp.t, M);
    c.t = tp.t; c.src = sp.ty; c.mi = mi;
    c.strength = clamp(acc + ((c.kick || c.snare) && mi >= 0 ? 0.1 : 0), 0, 1);
    c.w = (base + 0.12 * Math.min(2, nk - 1)) * (floor + (1 - floor) * M.m);
    c.m = M.m; c.slot = M.slot; c.beat = M.beat; c.bar = M.bar; c.bl = M.bl;
    c.pan = panW ? panS / panW : 0; c.sec = secOf(tp.t);
    c.dbl = di >= 1 && (c.kick || c.snare) && M.m >= DBL_METRIC[di] && c.strength >= DBL_STRENGTH[di];
    cands.push(c);
    i = j;
  }

  // ---- plain beat-following fallback where the analysis has nothing (holes of 4+ beats while the music plays)
  const rt = heard, hole = Math.max(2, meter);
  for (let i = 0; i < g.length; i++) {
    const t = g[i];
    if (t < 0 || t > duration) continue;
    const k = upperBound(rt, g[Math.max(0, i - hole)] - 1e-9);
    if (k < rt.length && rt[k] <= g[Math.min(g.length - 1, i + hole)]) continue;
    const e = energyAt(t);
    if (e !== null && e < 0.1) continue;
    metric(t, M);
    cands.push({ t, src: 'beat', strength: M.m >= 1 ? 0.7 : 0.45, w: 0.3 * (floor + (1 - floor) * M.m), m: M.m, slot: M.slot, beat: i, bar: barOf[i], bl: M.bl, pan: 0, mi: -1, sec: secOf(t), tier: rise ? 4 : 0, ...blank });
  }
  fillCandidates();
  cands.sort((x, y) => x.t - y.t);

  // ---- a drop begins with a double: the strongest hit right on its first beat
  if (di >= 1) {
    for (const d of drops) {
      let best = null;
      for (const c of cands) {
        if (c.t < d.t - 0.3 * beatLen) continue;
        if (c.t > d.t + 0.3 * beatLen) break;
        if (!best || c.tier < best.tier || (c.tier === best.tier && c.w > best.w)) best = c;
      }
      if (best) { best.force = true; best.dbl = true; }
    }
  }

  return { duration, g, pre, starts, posInBar, barOf, meter, beatLen, conf, synthetic, sections, drops, secOf, energyAt, mel, cands, metric, riseAt, hasRise: !!rise };
}
