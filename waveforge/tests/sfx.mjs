// tests/sfx.mjs — checks the synthesised sound bank (js/audio/sfx.js): names, lengths, levels, edges,
// determinism, render time, and spectra (centroid bands, low-band share, perfect brighter, loudness consistency).
// Run: node tests/sfx.mjs   (prints ok / FAIL lines and a table; exits non-zero on failure)

import { SFX_NAMES, renderSfx } from '../js/audio/sfx.js';
import { Dsp } from '../js/audio/sfx-dsp.js';

const REQUIRED = ['slash', 'slash_perfect', 'smash', 'smash_perfect', 'punch', 'punch_perfect', 'guard',
  'guard_perfect', 'shot_fire', 'shot_hit', 'shot_perfect', 'bead', 'bad', 'miss', 'mine', 'wall', 'swing',
  'combo_up', 'combo_break', 'ui_hover', 'ui_click', 'ui_back', 'ui_toggle', 'count', 'go', 'fail', 'clear',
  'rank', 'new_best'];
/** Target durations of the brief (s); rendered lengths must be within ±40 %. */
const DUR = { slash: 0.14, slash_perfect: 0.22, smash: 0.22, smash_perfect: 0.22, punch: 0.12, punch_perfect: 0.12,
  guard: 0.16, guard_perfect: 0.16, shot_fire: 0.11, shot_hit: 0.15, shot_perfect: 0.2, bead: 0.06, bad: 0.18,
  miss: 0.2, mine: 0.35, wall: 0.3, swing: 0.18, combo_up: 0.26, combo_break: 0.28, ui_hover: 0.03, ui_click: 0.07,
  ui_back: 0.09, ui_toggle: 0.08, count: 0.09, go: 0.3, fail: 1.2, clear: 1.6, rank: 0.9, new_best: 1.2 };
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
