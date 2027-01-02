// js/audio/muffle.js — the "the music muffles on a miss" envelope (pure; the engine turns it into automation).
//
// depth 0 = open music, 1 = fully muffled (low-pass at MUFFLE.floorHz, level × MUFFLE.dip).
// One miss: down in `down` s, held `hold` s, back up in `up` s (≈ 0.5 s in all). Misses never stack: depth is
// capped at 1, a miss while going down or held only extends the hold, a miss while coming back goes down again
// from where it is. A RUN of misses (each within `runGap` s of the previous one) holds the music muffled until
// `runHold` s after the last miss, then it recovers once — it does not pump with every miss.

export const MUFFLE = Object.freeze({
  floorHz: 700,       // cutoff at full depth (< 1 kHz)
  openHz: 20000,      // cutoff the ramps start from / return to (the engine then sets Nyquist = an exact bypass)
  dip: 0.84,          // music level at full depth (≈ −1.5 dB)
  down: 0.04,         // s, open → full depth
  hold: 0.22,         // s at full depth after a single miss (misses up to ≈ 4 per second never let it go)
  up: 0.26,           // s, full depth → open
  runGap: 0.65,       // s: misses closer than this are one run …
  runHold: 0.6,       // … held at full depth until this long after its last miss (≥ runGap - down: no pumping)
});

export class MuffleEnvelope {
  constructor(p = MUFFLE) { this.p = p; this.reset(); }

  /** Open at once, forget every miss. */
  reset() {
    this.t0 = -Infinity;      // start of the current down-ramp
    this.d0 = 0;              // depth at t0
    this.downEnd = -Infinity; // full depth from here …
    this.holdEnd = -Infinity; // … to here, then the up-ramp
    this.last = -Infinity;    // time of the last miss
    this.triggers = 0;        // misses seen (tests)
    this.dips = 0;            // times the depth started to go down (tests)
  }

  /** Depth 0..1 at time t. */
  depthAt(t) {
    const p = this.p;
    if (t < this.t0) return 0;
    if (t < this.downEnd) return this.d0 + (1 - this.d0) * (t - this.t0) / (this.downEnd - this.t0);
    if (t <= this.holdEnd) return 1;
    const u = (t - this.holdEnd) / p.up;
    return u >= 1 ? 0 : 1 - u;
  }

  /** Low-pass cutoff (Hz) at depth d (exponential between openHz and floorHz). */
  cutoff(d) { return this.p.openHz * Math.pow(this.p.floorHz / this.p.openHz, d); }
  /** Music level factor at depth d. */
  level(d) { return 1 - (1 - this.p.dip) * d; }

  /**
   * A miss at time t. Returns true when the envelope changed its course (the caller re-schedules its automation
   * from the knots: t0/d0 → downEnd (1) → holdEnd (1) → holdEnd + up (0)).
   */
  trigger(t) {
    const p = this.p;
    const run = t - this.last <= p.runGap;
    this.last = t;
    this.triggers++;
    const hold = run ? p.runHold : p.hold;
    const d = this.depthAt(t);
    if (t <= this.holdEnd) {                       // still going down or held: only hold longer
      this.holdEnd = Math.max(this.holdEnd, Math.max(t, this.downEnd) + hold);
      return true;
    }
    // open or coming back up: go (back) down from the current depth
    this.dips++;
    this.t0 = t;
    this.d0 = d;
    this.downEnd = t + p.down * (1 - d);
    this.holdEnd = this.downEnd + hold;
    return true;
  }

  /** Time at which the music is fully open again (−Infinity when idle). */
  get endTime() { return this.holdEnd + this.p.up; }
}
