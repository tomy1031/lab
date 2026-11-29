// js/feel/hitstop.js — DESIGN §6.1: freeze the world for a heartbeat on impact (counted in real time). Pure.
import { HITSTOP } from '../config.js';

export class Hitstop {
  constructor() { this.stop = 0; this.ease = 0; this.easeLen = 1; this.kind = null; }
  trigger(kind) {
    const [s, e] = HITSTOP[kind] || HITSTOP.weak;
    if (s >= this.stop) { this.stop = s; this.ease = e; this.easeLen = e; this.kind = kind; }
  }
  get active() { return this.stop > 0; }
  // returns hitstopScale (0 while stopped, then eases back to 1)
  update(dt) {
    if (this.stop > 0) { this.stop -= dt; if (this.stop > 0) return 0; dt = -this.stop; this.stop = 0; }
    if (this.ease > 0) {
      this.ease = Math.max(0, this.ease - dt);
      const k = 1 - this.ease / this.easeLen;
      return k * k * (3 - 2 * k);
    }
    this.kind = null;
    return 1;
  }
}
