// js/audio/sfx.js — every sound effect of WAVEFORGE, synthesised from code (pure: Node, workers, pages).
//
// renderSfx(sampleRate) renders the whole bank once at game start (the engine turns each Float32Array into an
// AudioBuffer). Character (DESIGN §2): forged — metal, glass, crystal, weight. The recipes are simple, well
// understood layers: modal partials (exponentially decaying sines), shaped / band-passed noise, pitch glides.
//
// Mixing rules the recipes follow (checked by tests/sfx.mjs):
//   · hits put their energy at 1.5–8 kHz and leave 80–300 Hz to the song's kick and bass (only `smash` thumps,
//     `punch` knocks a little); they reach full level within 1 ms and decay fast;
//   · the hit family has the same loudness over its first 50 ms (A-weighted); `*_perfect` is ≈ +1 dB and brighter;
//   · UI sounds sit ≈ 10 dB under the hits; every sound fades to an exact zero at both ends, peak < 0.9.
// The building blocks live in js/audio/sfx-dsp.js.

import { Dsp } from './sfx-dsp.js';

/** A-weighted RMS targets (see Dsp.loudness / Dsp.finish). */
const HIT = 0.095;                 // first 50 ms of every hit
const PERFECT = HIT * 1.12;       // ≈ +1 dB
const UI = HIT * 0.316;           // −10 dB
const PEAK = 1.05;                // gain cap on the raw peak; the soft knee of finish() bends it under 0.89

/**
 * A pitched tone as modal partials: harm = flat [ratio, amp, …]; higher partials die faster (T60 / √ratio).
 * @param {Dsp} d @param {Float32Array} out
 */
function tone(d, out, at, f, harm, gain, t60, attack = 0) {
  const list = [];
  for (let k = 0; k + 1 < harm.length; k += 2) list.push(f * harm[k], harm[k + 1], t60 / Math.sqrt(harm[k]));
  d.modes(out, at, list, gain, 1, attack);
}

/** Church-bell-like partials (hum, prime, tierce, quint, nominal, …) relative to the prime. */
const BELL = [0.5, 0.35, 1, 1, 1.19, 0.45, 1.5, 0.35, 2, 0.6, 2.51, 0.22, 2.66, 0.18, 3.01, 0.15, 4.1, 0.08];
/** A clear, glass-like timbre: mostly fundamental, a few slightly stretched partials. */
const GLASS = [1, 1, 2.02, 0.35, 3.05, 0.14, 4.6, 0.06];
/** A soft, warm timbre. */
const WARM = [1, 1, 2, 0.32, 3, 0.12, 4, 0.05];

// ---------------------------------------------------------------------------------------------------------------
// Recipes. Each draws into `out` (already sized to its duration); finish() then sets level and edges.
// ---------------------------------------------------------------------------------------------------------------

function slash(d, o) {
  d.burst(o, 0, 4200, 1.6, 0.55, 0.022, 2);                                       // the bright cut
  d.burst(o, 0, 8000, 1.2, 0.18, 0.012);                                          // a hair of air on top
  d.modes(o, 0.0005, [1900, 0.30, 0.11, 2710, 0.24, 0.10, 4130, 0.17, 0.08, 5320, 0.11, 0.06]); // crystal ring
  d.sweep(o, 0.004, 0.13, [0, 6500, 0.12, 2600], 7, [0, 0, 0.006, 1, 0.05, 0.45, 0.125, 0], 0.07); // falling "shing"
  d.hp(o, 900, 0.7, 2);
}
function slashPerfect(d, o) {
  slash(d, o);
  d.modes(o, 0.012, [3800, 0.10, 0.20, 5420, 0.08, 0.17, 8260, 0.05, 0.12, 10640, 0.03, 0.09], 1, 1, 0.004);
  d.grains(o, 0.01, 0.17, 22, 0.0025, 9000, 1.5, 0.10, 0.2, 1.4);              // shimmer
  d.hp(o, 900, 0.7, 1);
}

function smash(d, o) {
  d.chirp(o, 0, 0.11, 115, 55, 0.025, 0.55, 0.075);                              // the weight: 110 → 55 Hz
  d.burst(o, 0, 2600, 1.1, 0.32, 0.018);                                         // impact
  d.modes(o, 0.0005, [430, 0.13, 0.12, 697, 0.13, 0.10, 1157, 0.12, 0.09, 1733, 0.11, 0.08, 2381, 0.08, 0.06, 2963, 0.06, 0.05]); // anvil
  d.grains(o, 0.003, 0.1, 46, 0.004, 2600, 0.9, 0.3, 0.13, 2);                   // rock crunch
  d.grains(o, 0.01, 0.14, 24, 0.002, 5200, 1.2, 0.12, 0.13, 1.6);                // small debris
  d.hp(o, 40, 0.7, 1);
}
function smashPerfect(d, o) {
  smash(d, o);
  tone(d, o, 0.004, 1480, BELL, 0.1, 0.24, 0.002);                               // bright bell
  d.grains(o, 0.004, 0.16, 36, 0.003, 4400, 0.8, 0.16, 0.16, 1.5);               // wider crunch
  d.grains(o, 0.008, 0.18, 20, 0.002, 8500, 1.2, 0.08, 0.18, 1.3);
}

function punch(d, o) {
  d.chirp(o, 0, 0.06, 180, 90, 0.012, 0.26, 0.045);                              // rounded knock 180 → 90 Hz
  d.burst(o, 0, 1700, 1.3, 0.42, 0.018, 2);                                      // snappy mid transient
  d.modes(o, 0.0005, [1240, 0.08, 0.035, 2050, 0.06, 0.03]);
  d.burst(o, 0.002, 5200, 0.9, 0.16, 0.04);                                      // short airy burst
  d.hp(o, 70, 0.7, 1);
}
function punchPerfect(d, o) {
  punch(d, o);
  d.modes(o, 0.003, [2640, 0.12, 0.13, 4170, 0.08, 0.10, 6090, 0.05, 0.07, 8100, 0.03, 0.05]); // glassy ping
  d.burst(o, 0.002, 7500, 1.2, 0.08, 0.03);
}

function guard(d, o) {
  d.burst(o, 0, 3400, 1.2, 0.3, 0.012);                                          // contact
  d.sweep(o, 0, 0.13, [0, 1200, 0.09, 6000], 4, [0, 0, 0.002, 1, 0.05, 0.55, 0.125, 0], 0.11, 2); // deflection sweep up
  d.modes(o, 0.0005, [1870, 0.15, 0.14, 2890, 0.13, 0.12, 4250, 0.10, 0.10, 5810, 0.06, 0.08]);  // shield ring
  d.hp(o, 700, 0.7, 2);
}
function guardPerfect(d, o) {
  guard(d, o);
  d.modes(o, 0.006, [3520, 0.11, 0.16, 7040, 0.03, 0.1], 1, 1, 0.002);          // rising chime: A7 …
  d.modes(o, 0.05, [4699, 0.10, 0.15, 9398, 0.03, 0.1], 1, 1, 0.002);           // … D8
  d.burst(o, 0.002, 7800, 1.4, 0.08, 0.05);
  d.hp(o, 700, 0.7, 1);
}

function shotFire(d, o) {
  d.burst(o, 0, 5200, 0.8, 0.32, 0.007);                                         // noise click
  d.chirp(o, 0, 0.105, 2500, 400, 0.022, 0.40, 0.09);                             // the bolt: 2.5 kHz → 400 Hz
  d.chirp(o, 0, 0.08, 5000, 800, 0.02, 0.12, 0.06);                               // its octave
  d.hp(o, 380, 0.7, 2);
}

function shotHit(d, o) {
  d.burst(o, 0, 5200, 1.0, 0.36, 0.018);                                         // the crack
  d.modes(o, 0.0005, [2350, 0.12, 0.09, 3810, 0.11, 0.08, 5170, 0.09, 0.07, 6930, 0.06, 0.06]); // glass
  d.grains(o, 0.002, 0.11, 36, 0.003, 6000, 1.1, 0.28, 0.11, 1.5);              // shards falling
  d.hp(o, 900, 0.7, 2);
}
function shotPerfect(d, o) {
  shotHit(d, o);
  d.modes(o, 0.015, [7040, 0.07, 0.18, 9390, 0.05, 0.15, 11830, 0.03, 0.1], 1, 1, 0.004); // sparkle
  d.grains(o, 0.02, 0.17, 20, 0.0025, 10500, 1.5, 0.09, 0.2, 1.3);
  d.hp(o, 900, 0.7, 1);
}

function bead(d, o) {
  d.chirp(o, 0, 0.06, 1500, 2100, 0.008, 0.40, 0.045, 0.0006);                  // droplet: a short rising sine
  d.modes(o, 0.0005, [4200, 0.07, 0.025]);
  d.burst(o, 0, 6000, 1.2, 0.05, 0.004);
  d.hp(o, 700, 0.7, 2);
}

function bad(d, o) {
  d.chirp(o, 0, 0.16, 170, 120, 0.04, 0.35, 0.13);                                // dull thud
  const t = d.tmp(o.length);
  d.modes(t, 0.001, [311, 0.25, 0.17, 330, 0.25, 0.17, 466, 0.1, 0.12], 1, 1, 0.004); // dissonant buzz
  d.sat(t, 4);
  d.mix(o, 0, t, 0.6);
  d.burst(o, 0, 900, 1, 0.18, 0.04);
  d.lp(o, 2600, 0.7, 1);
  d.hp(o, 60, 0.7, 1);
}

function miss(d, o) {
  d.sweep(o, 0, 0.2, [0, 2200, 0.18, 450], 2, [0, 0, 0.025, 1, 0.09, 0.6, 0.195, 0], 0.22, 2); // falling whiff
  d.chirp(o, 0, 0.2, 900, 380, 0.07, 0.07, 0.18, 0.02);
  d.hp(o, 150, 0.7, 1);
}

function mine(d, o) {
  d.burst(o, 0, 1300, 0.7, 0.4, 0.3);
  d.modes(o, 0.001, [370, 0.2, 0.32, 392, 0.2, 0.32, 740, 0.12, 0.26, 784, 0.12, 0.26, 1109, 0.06, 0.2]); // minor seconds
  d.sat(o, 3);
  d.crush(o, 3800, 10);                                                          // bit-crushed
  d.shape(o, [0, 1, 0.055, 1, 0.06, 0.15, 0.085, 0.15, 0.09, 1, 0.15, 1, 0.155, 0.25, 0.17, 0.25, 0.175, 0.9, 0.35, 0.5]); // stutter
  d.burst(o, 0, 4500, 1, 0.12, 0.03);
  d.lp(o, 7000, 0.7, 1);
  d.hp(o, 90, 0.7, 1);
}

function wall(d, o) {
  const t = d.tmp(o.length);
  d.modes(t, 0, [100, 0.3, 0.6, 200, 0.22, 0.5, 300, 0.12, 0.45, 400, 0.08, 0.4], 1, 1, 0.012); // hum
  d.sat(t, 2.5);
  d.mix(o, 0, t, 1);
  d.arcs(o, 0, 0.28, 120, 0.3, 2800, 0.9, 0.25, 0.22);                          // zap crackle at the mains rate
  d.burst(o, 0, 3500, 1, 0.2, 0.02);
  d.shape(o, [0, 1, 0.2, 1, 0.3, 0], 1);
  d.hp(o, 60, 0.7, 1);
}

function swing(d, o) {
  d.sweep(o, 0, 0.18, [0, 600, 0.075, 2000, 0.18, 800], 1.6, [0, 0, 0.07, 1, 0.178, 0], 0.3, 2);
  d.hp(o, 250, 0.7, 1);
}

function comboUp(d, o) {
  tone(d, o, 0, 1568, GLASS, 0.22, 0.22, 0.001);                                 // G6
  tone(d, o, 0.085, 2349, GLASS, 0.24, 0.28, 0.001);                             // D7
  d.modes(o, 0.085, [4698 * 1.003, 0.04, 0.12, 7047, 0.025, 0.1], 1, 1, 0.003);
  d.burst(o, 0, 6000, 1.2, 0.05, 0.01);
  d.hp(o, 500, 0.7, 1);
}

function comboBreak(d, o) {
  d.burst(o, 0, 3800, 1, 0.3, 0.02);                                             // crack
  d.grains(o, 0.002, 0.18, 30, 0.003, 4000, 1, 0.18, 0.2, 1.6);
  d.modes(o, 0.001, [2794, 0.14, 0.09], 1, 1, 0.001);                            // F7 …
  d.modes(o, 0.06, [2093, 0.15, 0.1], 1, 1, 0.001);                              // C7 …
  d.modes(o, 0.12, [1480, 0.15, 0.14, 2960, 0.04, 0.08], 1, 1, 0.001);           // F#6 (a broken fall)
  d.chirp(o, 0, 0.26, 2600, 600, 0.08, 0.06, 0.24);
  d.hp(o, 400, 0.7, 2);
}

// --- feel layers (js/game/feedback.js mixes them over the hits) --------------------------------------------------

/** A strong hit's extra brightness: crystalline crackle and air, all above 5 kHz. Gain follows the hit strength. */
function spark(d, o) {
  d.burst(o, 0, 7600, 1.1, 0.3, 0.02);
  d.grains(o, 0.001, 0.07, 26, 0.0018, 9500, 1.4, 0.22, 0.08, 1.8);
  d.modes(o, 0.0005, [6270, 0.07, 0.05, 8130, 0.05, 0.04, 10550, 0.04, 0.03]);
  d.hp(o, 4000, 0.7, 2);
}

/** The hammer's heavy low thump on a strong smash (80 → 42 Hz, felt more than heard). */
function thump(d, o) {
  d.chirp(o, 0, 0.2, 88, 42, 0.03, 0.7, 0.17, 0.0008);
  d.chirp(o, 0, 0.05, 220, 110, 0.01, 0.12, 0.04);
  d.burst(o, 0, 700, 0.9, 0.08, 0.025);
  d.lp(o, 900, 0.7, 1);
  d.hp(o, 30, 0.7, 1);
}

/** The tonal layer of a hit, at CHIME_MIDI (C#6 = 1108.7 Hz); js/audio/key.js picks its playbackRate. */
function chime(d, o) {
  tone(d, o, 0, 1108.73, GLASS, 0.3, 0.32, 0.0012);
  d.modes(o, 0, [1108.73 * 4.02, 0.03, 0.08]);
  d.hp(o, 500, 0.7, 1);
}

/** Combo milestone: a short rising shimmer on root – fifth – octave – fifth – octave (fits major and minor). */
function milestone(d, o) {
  const f0 = 1046.5;                                                               // C6 (MILESTONE_MIDI = 84)
  const steps = [1, 1.4983, 2, 2.9966, 4];
  for (let k = 0; k < steps.length; k++) tone(d, o, k * 0.045, f0 * steps[k], GLASS, 0.17 * (1 - k * 0.08), 0.3 + k * 0.05, 0.002);
  d.sweep(o, 0, 0.32, [0, 3000, 0.25, 11000], 2, [0, 0, 0.06, 1, 0.22, 0.6, 0.32, 0], 0.05, 2);
  d.grains(o, 0.1, 0.25, 22, 0.002, 9500, 1.4, 0.05, 0.3, 1);
  d.hp(o, 600, 0.7, 1);
}

function uiHover(d, o) {
  d.modes(o, 0, [3200, 0.3, 0.014, 5100, 0.1, 0.01]);
  d.burst(o, 0, 6500, 1, 0.1, 0.004);
  d.hp(o, 1200, 0.7, 1);
}
function uiClick(d, o) {
  d.burst(o, 0, 2600, 1.5, 0.35, 0.008);
  d.modes(o, 0, [1250, 0.22, 0.05, 2900, 0.14, 0.04, 4700, 0.07, 0.03]);
  d.chirp(o, 0, 0.04, 520, 380, 0.01, 0.12, 0.03);
  d.hp(o, 300, 0.7, 1);
}
function uiBack(d, o) {
  d.burst(o, 0, 1500, 1.4, 0.3, 0.01);
  d.modes(o, 0, [880, 0.22, 0.07, 1980, 0.12, 0.05, 3100, 0.05, 0.03]);
  d.chirp(o, 0, 0.06, 700, 480, 0.02, 0.1, 0.05);
  d.hp(o, 250, 0.7, 1);
}
function uiToggle(d, o) {
  d.burst(o, 0, 3000, 1.5, 0.25, 0.006);
  d.modes(o, 0, [1760, 0.2, 0.03, 3600, 0.06, 0.02]);
  d.burst(o, 0.035, 3800, 1.5, 0.22, 0.006);
  d.modes(o, 0.035, [2350, 0.2, 0.035, 4800, 0.05, 0.02]);
  d.hp(o, 400, 0.7, 1);
}

function count(d, o) {
  d.modes(o, 0, [820, 0.36, 0.06, 2260, 0.14, 0.03, 3900, 0.05, 0.02]);          // wood block
  d.burst(o, 0, 2200, 1, 0.22, 0.006);
  d.hp(o, 250, 0.7, 1);
}

function go(d, o) {
  const ch = [1047, 1319, 1568, 2093];                                           // C6 E6 G6 C7, sliding up into tune
  for (let k = 0; k < ch.length; k++) {
    const at = k * 0.012;
    d.chirp(o, at, 0.3 - at, ch[k] * 0.9, ch[k], 0.018, 0.16, 0.32, 0.002);
    d.chirp(o, at, 0.3 - at, ch[k] * 1.8, ch[k] * 2, 0.018, 0.05, 0.22, 0.002);
  }
  d.burst(o, 0, 5000, 1, 0.12, 0.06);
  d.grains(o, 0.02, 0.2, 16, 0.002, 8000, 1.4, 0.06, 0.25, 1.3);
  d.hp(o, 300, 0.7, 1);
}

function fail(d, o) {
  const notes = [659, 523, 440, 349];                                            // E5 C5 A4 F4, dimming
  for (let k = 0; k < notes.length; k++) {
    const g = 0.3 * Math.pow(0.72, k), last = k === notes.length - 1;
    tone(d, o, k * 0.2, notes[k], k < 2 ? WARM : [1, 1, 2, 0.15], g, last ? 0.75 : 0.5, 0.006);
  }
  d.lp(o, 2200, 0.7, 1);
  d.room(o, 0.35, 0.9, 3000);
  d.hp(o, 150, 0.7, 1);
}

function clear(d, o) {
  const notes = [523, 659, 784, 1047, 1319];                                     // C5 E5 G5 C6 E6
  for (let k = 0; k < notes.length; k++) tone(d, o, k * 0.1, notes[k], WARM, 0.2, 0.8, 0.004);
  tone(d, o, 0.5, 1047, BELL, 0.16, 1.05, 0.002);                                 // soft bell tail
  d.room(o, 0.35, 1.0, 5000);
  d.hp(o, 180, 0.7, 1);
}

function rank(d, o) {
  const sw = d.tmp(d.n(0.4));                                                     // a decay, reversed = the swell
  d.modes(sw, 0, [1568, 0.15, 0.4, 2349, 0.1, 0.35, 3136, 0.08, 0.3, 4700, 0.05, 0.25]);
  d.burst(sw, 0, 5000, 1, 0.12, 0.35);
  d.mixReversed(o, 0, sw, 0.8);
  tone(d, o, 0.4, 1568, BELL, 0.2, 0.5, 0.001);                                   // the bell at the reveal
  d.burst(o, 0.4, 6000, 1.2, 0.1, 0.03);
  d.room(o, 0.3, 0.8, 6000);
  d.hp(o, 250, 0.7, 1);
}

function newBest(d, o) {
  const notes = [784, 1047, 1319, 1568, 2093];                                   // G5 C6 E6 G6 C7
  for (let k = 0; k < notes.length; k++) tone(d, o, k * 0.07, notes[k], GLASS, 0.2, k === 4 ? 0.8 : 0.5, 0.002);
  tone(d, o, 0.28, 1047, [1, 0.6, 1.5, 0.4, 2, 0.35, 3, 0.15], 0.14, 0.8, 0.003); // the chord under the top
  tone(d, o, 0.28, 2093, BELL, 0.08, 0.7, 0.002);
  d.grains(o, 0.28, 0.5, 30, 0.002, 9000, 1.4, 0.05, 0.6, 1.2);                  // sparkle
  d.room(o, 0.3, 0.9, 6500);
  d.hp(o, 250, 0.7, 1);
}

/**
 * The bank: name → [duration s, recipe, level, measured on the first 50 ms?, fade-in s, fade-out s].
 * Hits fade in over 0.4 ms (full level within 1 ms, no step), soft sounds over a few ms.
 */
const BANK = {
  slash: [0.14, slash, HIT, true, 0.0004, 0.012],
  slash_perfect: [0.22, slashPerfect, PERFECT, true, 0.0004, 0.02],
  smash: [0.22, smash, HIT, true, 0.0004, 0.02],
  smash_perfect: [0.26, smashPerfect, PERFECT, true, 0.0004, 0.025],
  punch: [0.12, punch, HIT, true, 0.0004, 0.015],
  punch_perfect: [0.16, punchPerfect, PERFECT, true, 0.0004, 0.02],
  guard: [0.16, guard, HIT, true, 0.0004, 0.015],
  guard_perfect: [0.2, guardPerfect, PERFECT, true, 0.0004, 0.02],
  shot_fire: [0.11, shotFire, HIT * 0.8, true, 0.0004, 0.012],
  shot_hit: [0.15, shotHit, HIT, true, 0.0004, 0.015],
  shot_perfect: [0.22, shotPerfect, PERFECT, true, 0.0004, 0.02],
  bead: [0.06, bead, HIT * 0.6, true, 0.0004, 0.01],
  bad: [0.18, bad, HIT * 0.85, true, 0.0008, 0.02],
  miss: [0.2, miss, HIT * 1.25, false, 0.01, 0.01],
  mine: [0.35, mine, HIT * 1.2, false, 0.0008, 0.04],
  wall: [0.3, wall, HIT * 0.7, false, 0.004, 0.02],
  swing: [0.18, swing, HIT * 1.25, false, 0.02, 0.01],
  combo_up: [0.26, comboUp, HIT * 1.0, false, 0.0006, 0.03],
  combo_break: [0.28, comboBreak, HIT * 0.8, false, 0.0006, 0.03],
  spark: [0.1, spark, HIT * 0.75, true, 0.0004, 0.012],
  thump: [0.22, thump, HIT * 0.55, true, 0.0008, 0.03],
  chime: [0.3, chime, HIT * 1.15, false, 0.001, 0.04],
  milestone: [0.5, milestone, HIT * 1.2, false, 0.002, 0.08],
  ui_hover: [0.03, uiHover, UI * 1.1, false, 0.0005, 0.008],
  ui_click: [0.07, uiClick, UI, false, 0.0005, 0.012],
  ui_back: [0.09, uiBack, UI, false, 0.0005, 0.015],
  ui_toggle: [0.08, uiToggle, UI * 1.25, false, 0.0005, 0.012],
  count: [0.09, count, HIT * 0.7, false, 0.0005, 0.015],
  go: [0.3, go, HIT * 1.1, false, 0.001, 0.04],
  fail: [1.2, fail, HIT * 1.6, false, 0.004, 0.15],
  clear: [1.6, clear, HIT * 1.4, false, 0.004, 0.2],
  rank: [0.9, rank, HIT * 1.1, false, 0.01, 0.15],
  new_best: [1.2, newBest, HIT * 1.3, false, 0.002, 0.15],
};

/** Every sound name (DESIGN §5.7), in a stable order. */
export const SFX_NAMES = Object.keys(BANK);

/** Nominal duration of each sound in seconds (the rendered length at any sample rate). */
export const SFX_DURATIONS = Object.fromEntries(SFX_NAMES.map((k) => [k, BANK[k][0]]));

/**
 * Render every effect at this sample rate.
 * @param {number} sampleRate in Hz (22.05–192 kHz)
 * @param {{ names?: string[], info?: object }} [opts] render only some names; `info` receives { gain, peakIn } per name
 * @returns {{ [name: string]: Float32Array }} mono, peak < 0.9, both ends exactly zero; deterministic
 */
export function renderSfx(sampleRate, opts = {}) {
  const d = new Dsp(sampleRate, 1.7);
  const out = {};
  for (const name of opts.names || SFX_NAMES) {
    const [dur, fn, level, first, fadeIn, fadeOut] = BANK[name];
    d.seed(name);
    const buf = new Float32Array(d.n(dur));
    fn(d, buf);
    const r = d.finish(buf, level, PEAK, fadeIn, fadeOut, first);
    if (opts.info) opts.info[name] = r;
    out[name] = buf;
  }
  return out;
}
