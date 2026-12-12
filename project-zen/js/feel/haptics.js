// js/feel/haptics.js — DESIGN §3.7 / §6.3: vibration patterns, and the "grains of time": one soft pulse per
// 0.10 s of GAME time, so a still world beats slowly in your hands and a moving one trembles.
// Without vibration (hand tracking, PC) the same events go to `alt` (a wrist bead glows, a gold ring, a tick).
import { HAPTIC, PATTERNS } from '../config.js';

export class Haptics {
  constructor() {
    this.actuators = [null, null];   // per hand: a GamepadHapticActuator (or null)
    this.log = [];                   // what was played (tests read this)
    this.strength = 1;               // settings: 0.5 / 1 / 1.3
    this.grains = true;
    this.acc = 0;
    this.quiet = [0, 0];             // real seconds of silence for grains after a strike pattern
    this.holding = [false, false];
    this.alt = null;                 // (handIdx, name) → visual/sound stand-in
    this.clock = 0;
  }

  setActuator(i, a) { this.actuators[i] = a || null; }

  play(hand, name) {
    const hands = hand === 'both' ? [0, 1] : [hand];
    const pat = PATTERNS[name];
    if (!pat) return;
    for (const i of hands) {
      this.log.push({ hand: i === 0 ? 'left' : 'right', pattern: name, t: +this.clock.toFixed(3) });
      if (this.log.length > 400) this.log.splice(0, 100);
      if (name !== 'grain') this.quiet[i] = HAPTIC.quietAfterStrike;
      const a = this.actuators[i];
      if (a && typeof a.pulse === 'function') {
        let at = 0;
        for (const [s, ms, gap = 0] of pat) {
          const st = Math.min(1, s * this.strength);
          if (at === 0) { try { a.pulse(st, ms); } catch { /* not supported */ } }
          else setTimeout(() => { try { a.pulse(st, ms); } catch { /* */ } }, at);
          at += ms + gap;
        }
      } else if (this.alt) this.alt(i, name);
    }
  }

  // dt real, gdt game
  update(dt, gdt, { active = true } = {}) {
    this.clock += dt;
    this.quiet[0] = Math.max(0, this.quiet[0] - dt); this.quiet[1] = Math.max(0, this.quiet[1] - dt);
    if (!active || !this.grains) { this.acc = 0; return; }
    this.acc += gdt;
    while (this.acc >= HAPTIC.grainEvery) {
      this.acc -= HAPTIC.grainEvery;
      for (const i of [0, 1]) if (!this.holding[i] && this.quiet[i] <= 0) this.play(i, 'grain');
    }
  }
}
