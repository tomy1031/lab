// js/groove.js — how the meadow feels the music and how well you ride it.
//
// The whole picture moves like a knee bend: everything sinks ON the beat ("ドン") and stretches up and lights
// up on the ウラ. So the offbeat can be seen, not only counted. How far it moves, how many flowers are open and
// how warm the light is depend on two things multiplied: the energy of the song (intro → chorus) and your
// own groove, which grows with good hits (offbeat ones most) and ebbs away, never abruptly, when you drift.
import { clamp, smoothstep } from './util.js';

const GAIN = { perfect: 0.1, great: 0.07, good: 0.03, weak: 0.02, dodge: 0.05, bad: -0.1, ouch: -0.1, miss: -0.13 };
const level = (e) => (e >= 3 ? 1 : e >= 2 ? 0.72 : e >= 1 ? 0.46 : e >= 0.5 ? 0.3 : 0.14);

// 1 exactly at phase 0, a short rise before it and a softer fall after it
const swell = (f, fall) => Math.max(Math.exp(-f * fall), smoothstep(0.84, 1, f));

export class Groove {
  constructor() {
    this.sway = this.dip = this.bloom = this.open = this.amp = 0;
    this.beat = 0;
    this.reset();
  }

  reset() {
    this.you = 0.25; // your groove 0..1
    this.energy = 0;
    this.peak = false; // true for one frame when the chorus opens
    this.lastE = 0;
  }

  // a judged note; returns the new level
  hit(grade, sub) {
    const g = GAIN[grade] || 0;
    if (g > 0) this.you += (1 - this.you) * g * (sub === 'on' ? 1 : 1.35);
    else this.you += this.you * g * 1.4;
    return this.you;
  }

  // beat: song position in beats, or null when no music plays; e: energy of the bar; mine: 0..1 share of `you`
  update(dt, t, beat, e, playing) {
    const k = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s));
    const on = beat !== null && beat >= 0;
    const want = playing ? (on ? level(e) : 0.14) : 0.66;
    this.peak = playing && on && e >= 3 && this.lastE < 3;
    this.lastE = playing && on ? e : 0;
    this.energy = k(this.energy, want, want > this.energy ? 0.35 : 1.4);
    const you = playing ? this.you : 0.55;
    const open = clamp(this.energy * (0.42 + 0.58 * you), 0, 1);
    this.open = k(this.open, open, open > this.open ? 0.5 : 1.6);
    this.amp = k(this.amp, on ? 0.18 + 0.82 * this.open : 0, 0.3);
    if (!on) { // no music: only the wind
      this.sway = k(this.sway, 0, 0.4); this.dip = k(this.dip, 0, 0.3); this.bloom = k(this.bloom, 0, 0.3);
      this.beat = t * 1.6;
      return;
    }
    this.beat = beat;
    const f = beat - Math.floor(beat), h = beat + 0.5 - Math.floor(beat + 0.5);
    const s = Math.cos(Math.PI * beat); // left on one beat, right on the next, upright on every ウラ
    this.sway = Math.sign(s) * Math.pow(Math.abs(s), 0.75) * this.amp;
    this.dip = swell(f, 5) * this.amp;
    this.bloom = swell(h, 4) * this.amp;
  }
}
