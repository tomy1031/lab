// tests/sfx.mjs — checks the synthesised sound bank (js/audio/sfx.js): names, lengths, levels, edges,
// determinism, render time, and spectra (centroid bands, low-band share, perfect brighter, loudness consistency).
// Run: node tests/sfx.mjs   (prints ok / FAIL lines and a table; exits non-zero on failure)

import { SFX_NAMES, renderSfx } from '../js/audio/sfx.js';
import { Dsp } from '../js/audio/sfx-dsp.js';
import { hitStrength, hitGain, sparkGain, thumpGain, chimeGain, hitPulse, debrisScale, isMilestone, HIT_DB_RANGE } from '../js/game/feedback.js';
import { MuffleEnvelope, MUFFLE } from '../js/audio/muffle.js';
import { CHIME_MIDI, nearestDegree } from '../js/audio/key.js';

const REQUIRED = ['slash', 'slash_perfect', 'smash', 'smash_perfect', 'punch', 'punch_perfect', 'guard',
  'guard_perfect', 'shot_fire', 'shot_hit', 'shot_perfect', 'bead', 'bad', 'miss', 'mine', 'wall', 'swing',
  'combo_up', 'combo_break', 'ui_hover', 'ui_click', 'ui_back', 'ui_toggle', 'count', 'go', 'fail', 'clear',
  'rank', 'new_best', 'spark', 'thump', 'chime', 'milestone'];
/** Target durations of the brief (s); rendered lengths must be within ±40 %. */
const DUR = { slash: 0.14, slash_perfect: 0.22, smash: 0.22, smash_perfect: 0.22, punch: 0.12, punch_perfect: 0.12,
  guard: 0.16, guard_perfect: 0.16, shot_fire: 0.11, shot_hit: 0.15, shot_perfect: 0.2, bead: 0.06, bad: 0.18,
  miss: 0.2, mine: 0.35, wall: 0.3, swing: 0.18, combo_up: 0.26, combo_break: 0.28, ui_hover: 0.03, ui_click: 0.07,
  ui_back: 0.09, ui_toggle: 0.08, count: 0.09, go: 0.3, fail: 1.2, clear: 1.6, rank: 0.9, new_best: 1.2,
  spark: 0.1, thump: 0.22, chime: 0.3, milestone: 0.5 };
/** Spectral centroid band (Hz) of each hit, and the hits whose 80–300 Hz share must stay small. */
const BAND = { slash: [2500, 6000], smash: [500, 2500], punch: [700, 3500], guard: [2000, 5500],
  shot_fire: [1000, 4000], shot_hit: [3000, 7000], bead: [1500, 3500] };
const LOW_FREE = ['slash', 'slash_perfect', 'guard', 'guard_perfect', 'shot_fire', 'shot_hit', 'shot_perfect', 'bead'];
const HITS = ['slash', 'smash', 'punch', 'guard', 'shot_hit'];
const PERFECT = ['slash', 'smash', 'punch', 'guard', 'shot'];
const UI = ['ui_hover', 'ui_click', 'ui_back', 'ui_toggle'];

let failed = 0;
const check = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) failed++; };
const db = (x) => 20 * Math.log10(x);

/** Power spectrum of x (zero-padded radix-2 FFT, Hann window over the sound). */
function spectrum(x, sr) {
  let n = 1; while (n < x.length) n <<= 1;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < x.length; i++) re[i] = x[i];
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  const p = new Float64Array(n / 2);
  for (let k = 0; k < n / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k];
  return { p, df: sr / n };
}
function centroid({ p, df }) { let s = 0, w = 0; for (let k = 1; k < p.length; k++) { s += p[k]; w += p[k] * k * df; } return w / s; }
function share({ p, df }, lo, hi) { let s = 0, b = 0; for (let k = 1; k < p.length; k++) { s += p[k]; const f = k * df; if (f >= lo && f < hi) b += p[k]; } return b / s; }

// --- render ----------------------------------------------------------------------------------------------------
const SR = 48000;
renderSfx(SR);                                    // warm up the JIT once (the engine renders once per start)
const t0 = performance.now();
const bank = renderSfx(SR);
const ms = performance.now() - t0;
console.log(`render time at 48 kHz: ${ms.toFixed(1)} ms`);
check(ms < 300, `all sounds render in < 300 ms at 48 kHz (${ms.toFixed(1)} ms)`);
const tc = performance.now(); renderSfx(SR); const ms2 = performance.now() - tc;
console.log(`second render: ${ms2.toFixed(1)} ms`);

check(REQUIRED.every((n) => SFX_NAMES.includes(n)) && SFX_NAMES.length === REQUIRED.length, `SFX_NAMES = the ${REQUIRED.length} names of §5.7`);
check(REQUIRED.every((n) => bank[n] instanceof Float32Array), 'every name rendered as a Float32Array');

const again = renderSfx(SR);
check(SFX_NAMES.every((n) => bank[n].length === again[n].length && bank[n].every((v, i) => v === again[n][i])), 'deterministic across two calls');

// --- per sound -------------------------------------------------------------------------------------------------
const dsp = new Dsp(SR, 2);
const rows = [];
const stats = {};
for (const name of REQUIRED) {
  const x = bank[name];
  const dur = x.length / SR;
  let pk = 0, bad = false;
  for (const v of x) { if (!Number.isFinite(v)) bad = true; const a = Math.abs(v); if (a > pk) pk = a; }
  const tail = Math.max(...Array.from(x.subarray(x.length - Math.round(0.002 * SR)), Math.abs));
  // time to reach 50 % of the peak of the first 10 ms (attack)
  const pk10 = Math.max(...Array.from(x.subarray(0, Math.round(0.01 * SR)), Math.abs));
  let att = 0; while (att < x.length && Math.abs(x[att]) < 0.5 * pk10) att++;
  const sp = spectrum(x, SR);
  const s = { dur, pk, cen: centroid(sp), low: share(sp, 80, 300), hiShare: share(sp, 1500, 8000),
    l50: Math.sqrt(dsp.loudness(x, true)), lmax: Math.sqrt(dsp.loudness(x, false)), att: att / SR * 1000 };
  stats[name] = s;
  rows.push(`${name.padEnd(14)} ${(dur * 1000).toFixed(0).padStart(5)} ms  peak ${s.pk.toFixed(2)}  A-rms50 ${db(s.l50).toFixed(1).padStart(6)} dB  max ${db(s.lmax).toFixed(1).padStart(6)} dB  centroid ${s.cen.toFixed(0).padStart(5)} Hz  80-300 ${(s.low * 100).toFixed(1).padStart(5)} %  1.5-8k ${(s.hiShare * 100).toFixed(0).padStart(3)} %  attack ${s.att.toFixed(2)} ms`);
  const lo = DUR[name] * 0.6, hi = DUR[name] * 1.4;
  check(dur >= lo && dur <= hi, `${name}: duration ${(dur * 1000).toFixed(0)} ms within ±40 % of ${DUR[name] * 1000} ms`);
  check(!bad, `${name}: no NaN / Inf`);
  check(pk <= 0.9 && pk >= 0.25, `${name}: peak ${pk.toFixed(3)} in [0.25, 0.9]`);
  check(x[0] === 0 && Math.abs(x[1]) < 0.02 && tail < 0.002 && x[x.length - 1] === 0, `${name}: starts and ends at zero, no step (2nd sample ${Math.abs(x[1]).toFixed(4)}, last 2 ms ${tail.toFixed(5)})`);
}
console.log(rows.join('\n'));

// --- spectra and loudness ------------------------------------------------------------------------------------
for (const [name, [lo, hi]] of Object.entries(BAND)) {
  check(stats[name].cen >= lo && stats[name].cen <= hi, `${name}: centroid ${stats[name].cen.toFixed(0)} Hz in [${lo}, ${hi}]`);
}
for (const name of LOW_FREE) check(stats[name].low < 0.03, `${name}: 80–300 Hz share ${(stats[name].low * 100).toFixed(2)} % < 3 %`);
for (const name of ['slash', 'guard', 'shot_hit', 'shot_fire', 'bead']) check(stats[name].hiShare > 0.6, `${name}: ${(stats[name].hiShare * 100).toFixed(0)} % of the energy at 1.5–8 kHz`);
for (const name of [...HITS, 'bead', 'shot_fire']) check(stats[name].att < 1, `${name}: reaches half its early peak in ${stats[name].att.toFixed(2)} ms (< 1 ms)`);

const ref = HITS.reduce((a, n) => a + db(stats[n].l50), 0) / HITS.length;
for (const n of HITS) check(Math.abs(db(stats[n].l50) - ref) <= 2, `${n}: first-50 ms loudness ${(db(stats[n].l50) - ref).toFixed(2)} dB from the hit mean (±2)`);
for (const base of PERFECT) {
  const b = base === 'shot' ? 'shot_hit' : base, p = base + '_perfect';
  const d = db(stats[p].l50) - db(stats[b].l50);
  check(stats[p].cen > stats[b].cen, `${p}: centroid ${stats[p].cen.toFixed(0)} Hz above ${b} ${stats[b].cen.toFixed(0)} Hz`);
  check(d >= -0.5 && d <= 1.6, `${p}: ${d.toFixed(2)} dB vs ${b} (0 … +1.5)`);
}
const uiMean = UI.reduce((a, n) => a + db(stats[n].lmax), 0) / UI.length;
const hitMax = HITS.reduce((a, n) => a + db(stats[n].lmax), 0) / HITS.length;
check(hitMax - uiMean >= 7 && hitMax - uiMean <= 14, `UI sounds ${(hitMax - uiMean).toFixed(1)} dB under the hits (≈ 10)`);

// --- feel: scaling curves -----------------------------------------------------------------------------------------
{
  const gs = [0, 0.25, 0.5, 0.75, 1].map(hitGain);
  check(gs.every((g, i) => i === 0 || g > gs[i - 1]) && Math.abs(db(gs[4] / gs[0]) - HIT_DB_RANGE) < 1e-9 && HIT_DB_RANGE >= 3 && HIT_DB_RANGE <= 6,
    `hit gain rises with strength over ${HIT_DB_RANGE} dB (graze ${db(gs[0]).toFixed(1)} dB: still audible)`);
  check(sparkGain(0) === 0 && sparkGain(0.3) === 0 && sparkGain(0.6) > 0 && sparkGain(1) > sparkGain(0.6) && sparkGain(1) <= 0.6, 'spark layer: none for grazes, grows to ≤ 0.6 for full hits');
  check(thumpGain('smash', 0.4) === 0 && thumpGain('smash', 1) > thumpGain('smash', 0.7) && thumpGain('slash', 1) === 0, 'thump: hammer only, strong smashes only, grows with strength');
  check(chimeGain(0) > 0 && chimeGain(1) <= 0.4, `tuned chime stays modest (${chimeGain(0).toFixed(2)}…${chimeGain(1).toFixed(2)})`);
  check(hitStrength('slash', 1, 1) === 1 && hitStrength('slash', 0.5, 0) === 0.25 && hitStrength('shot', 0.7) === 0.7 && hitStrength('guard', 0.6, 0) === 0 && hitStrength('guard', 1, 1) === 1
    && hitStrength('punch', NaN, undefined) === 0.5, 'hit strength = ½ quality + ½ power (guard: quality stretched; no power: quality; NaN safe)');
  const pw = [0, 0.5, 1].map((s) => hitPulse('smash', s, true, [0, 0]));
  check(pw[0][0] < pw[1][0] && pw[1][0] < pw[2][0] && pw[0][1] < pw[2][1] && pw[2][0] <= 1 && pw[0][0] >= 0.4, `haptics grow in strength (${pw.map((p) => p[0].toFixed(2)).join(' → ')}) and length (${pw.map((p) => p[1]).join(' → ')} ms)`);
  const d0 = debrisScale(0, [0, 0, 0]), d1 = debrisScale(1, [0, 0, 0]);
  check(d1[0] > d0[0] && d1[1] > d0[1] && d1[2] < d0[2], 'debris: more, faster and tighter along the cut for strong hits');
  const ms = []; for (let c = 1; c <= 500; c++) if (isMilestone(c)) ms.push(c);
  check(ms.join(',') === '25,50,100,200,300,400,500', `combo milestones ${ms.join(', ')}`);
}

// --- feel: offline mix of a strong vs a weak hit (the layers as the game plays them) ---------------------------------
{
  const mixOf = (layers) => {
    let n = 0; for (const [name] of layers) n = Math.max(n, bank[name].length);
    const out = new Float32Array(n);
    for (const [name, g] of layers) { const x = bank[name]; for (let i = 0; i < x.length; i++) out[i] += g * x[i]; }
    return out;
  };
  for (const kind of ['slash', 'smash']) {
    const weak = mixOf([[kind, hitGain(0.1)]]);
    const strongLayers = [[kind, hitGain(1)], ['spark', sparkGain(1)]];
    if (thumpGain(kind, 1)) strongLayers.push(['thump', thumpGain(kind, 1)]);
    const strong = mixOf(strongLayers);
    const lw = db(Math.sqrt(dsp.loudness(weak, true))), ls = db(Math.sqrt(dsp.loudness(strong, true)));
    const sw = spectrum(weak, SR), ss = spectrum(strong, SR);
    // brightness of the hit itself: the share above 4 kHz of what lies above 300 Hz (the thump sits below)
    const hw = share(sw, 4000, 16000) / share(sw, 300, 24000), hs = share(ss, 4000, 16000) / share(ss, 300, 24000);
    check(ls - lw >= 3 && ls - lw <= 8, `${kind}: strong hit ${(ls - lw).toFixed(1)} dB louder than a graze (3…8)`);
    check(hs > hw * 1.1, `${kind}: strong hit brighter — ${(hs * 100).toFixed(0)} % vs ${(hw * 100).toFixed(0)} % of the energy (above 300 Hz) above 4 kHz`);
    if (kind === 'smash') check(share(ss, 30, 120) > share(sw, 30, 120) * 1.5, `smash: strong smash carries the low thump (30–120 Hz ${(share(ss, 30, 120) * 100).toFixed(1)} % vs ${(share(sw, 30, 120) * 100).toFixed(1)} %)`);
  }
}

// --- feel: the tuned chime lands on the intended pitch (played with playbackRate = linear-interpolated resampling) ---
{
  const f0 = (x) => {          // fundamental by the strongest spectral peak (parabolic interpolation) over 300–3000 Hz
    const { p, df } = spectrum(x, SR);
    let bk = 0; for (let k = Math.floor(300 / df); k < 3000 / df; k++) if (p[k] > p[bk]) bk = k;
    const a = Math.log(p[bk - 1] + 1e-30), b = Math.log(p[bk] + 1e-30), c = Math.log(p[bk + 1] + 1e-30);
    return (bk + 0.5 * (a - c) / (a - 2 * b + c)) * df;
  };
  const play = (x, rate) => { const n = Math.floor((x.length - 1) / rate), y = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i * rate, j = Math.floor(t), f = t - j; y[i] = x[j] * (1 - f) + x[j + 1] * f; } return y; };
  const base = f0(bank.chime);
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  check(Math.abs(1200 * Math.log2(base / hz(CHIME_MIDI))) < 10, `chime renders at MIDI ${CHIME_MIDI} (${base.toFixed(1)} Hz)`);
  const key = { tonic: 2, mode: 'major' };     // D major pentatonic
  let worst = 0;
  const got = [];
  for (const pitch of [62.2, 66.6, 71, 75.4, 80]) {
    const m = nearestDegree(key, pitch);
    const f = f0(play(bank.chime, Math.pow(2, (m - CHIME_MIDI) / 12)));
    worst = Math.max(worst, Math.abs(1200 * Math.log2(f / hz(m))));
    got.push(m);
  }
  const inScale = got.every((m) => [0, 2, 4, 7, 9].includes(((m - 2) % 12 + 12) % 12));
  check(inScale && worst < 15, `tuned chime on D major pentatonic degrees (MIDI ${got.join(', ')}), worst ${worst.toFixed(1)} cents off`);
}

// --- feel: the miss muffle envelope ---------------------------------------------------------------------------------
{
  const dt = 0.002;
  const sim = (misses, until) => {
    const e = new MuffleEnvelope();
    let mi = 0, minCut = Infinity, maxD = 0, recoveries = 0, low = false;
    const trace = [];
    for (let t = 0; t <= until; t += dt) {
      while (mi < misses.length && misses[mi] <= t) e.trigger(misses[mi++]);
      const d = e.depthAt(t);
      maxD = Math.max(maxD, d); minCut = Math.min(minCut, e.cutoff(d));
      if (d > 0.95) low = true;
      if (low && d === 0) { recoveries++; low = false; }
      trace.push(d);
    }
    return { e, minCut, maxD, recoveries, trace, final: trace[trace.length - 1] };
  };
  const one = sim([0.1], 1.5);
  const t95 = one.trace.findIndex((d) => d >= 0.999) * dt - 0.1, tOpen = one.trace.findLastIndex((d) => d > 0) * dt - 0.1;
  check(one.minCut < 1000 && one.minCut >= MUFFLE.floorHz - 1e-6 && one.maxD === 1, `one miss: low-pass down to ${one.minCut.toFixed(0)} Hz (< 1 kHz)`);
  check(t95 > 0 && t95 < 0.1 && tOpen > 0.35 && tOpen < 0.7 && one.final === 0 && one.recoveries === 1, `one miss: full depth after ${(t95 * 1000).toFixed(0)} ms, open again after ${(tOpen * 1000).toFixed(0)} ms (≈ 0.5 s), fully recovered`);
  check(Math.abs(db(one.e.level(1)) + 1.5) < 1 && one.e.level(0) === 1, `level dip ${db(one.e.level(1)).toFixed(1)} dB at full depth, 0 dB open`);
  const run = sim(Array.from({ length: 12 }, (_, i) => 0.1 + i * 0.25), 6);   // a run of 12 misses, 4 per second
  const lastMiss = 0.1 + 11 * 0.25;
  const held = run.trace.slice(Math.round(0.2 / dt), Math.round(lastMiss / dt)).every((d) => d === 1);
  check(run.maxD === 1 && run.minCut >= MUFFLE.floorHz - 1e-6 && held && run.recoveries === 1 && run.final === 0 && run.e.dips === 1,
    `a run of 12 misses: no stacking (min ${run.minCut.toFixed(0)} Hz), held at full depth while missing, ${run.recoveries} recovery, ${run.e.dips} dip`);
  const slow = sim([0.1, 0.65, 1.2, 1.75, 2.3], 4);   // spaced misses: the second may dip again, then it holds
  const heldSlow = slow.trace.slice(Math.round(0.75 / dt), Math.round(2.3 / dt)).every((d) => d === 1);
  check(slow.e.dips <= 2 && heldSlow && slow.recoveries <= 2 && slow.final === 0 && slow.minCut >= MUFFLE.floorHz - 1e-6, `misses 0.55 s apart: ${slow.e.dips} dips, then held while missing, recovers once at the end (no pumping)`);
  const cont = run.trace.every((d, i) => i === 0 || Math.abs(d - run.trace[i - 1]) <= dt / MUFFLE.down + 1e-9);
  check(cont, 'depth never jumps (no clicks from the filter / level)');
}

// --- other sample rates: same durations in seconds ---------------------------------------------------------------
for (const sr of [44100, 96000]) {
  const t = performance.now();
  const b = renderSfx(sr);
  const el = performance.now() - t;
  const okDur = SFX_NAMES.every((n) => Math.abs(b[n].length / sr - bank[n].length / SR) < 0.0001);
  let okPk = true; const badN = [];
  for (const n of SFX_NAMES) { let pk = 0; for (const v of b[n]) { if (!Number.isFinite(v)) okPk = false; pk = Math.max(pk, Math.abs(v)); } if (pk > 0.9 || pk < 0.25) { okPk = false; badN.push(`${n} ${pk.toFixed(2)}`); } }
  check(okDur && okPk, `${sr} Hz: same durations in seconds, peaks in range (render ${el.toFixed(1)} ms) ${badN.join(', ')}`);
}

console.log(failed ? `\n${failed} check(s) FAILED` : '\nall sfx checks passed');
process.exit(failed ? 1 : 0);
