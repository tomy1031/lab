// js/feel.js — what flying feels like in your hands and ears: the pull of each wing beat, the burner's rumble, a
// jet in either palm, air shaking a wingsuit, wheels touching grass. (The steady sounds are in js/audio.js.)
export class Feel {
  constructor(app) {
    this.app = app;
    this.t = 0;
    this.k = { L: 0, R: 0 }; // the rumble in each hand now
    this.beat = false; this.fire = false; this.go = false; this.rise = false;
  }
  // a single knock; also on a phone that can vibrate
  knock(k, ms, side = '*') {
    if (this.app.state === 'vr') this.app.xin.buzz(side, k, ms);
    else if (this.app.state === 'screen' && matchMedia('(pointer: coarse)').matches) { try { navigator.vibrate?.(Math.round(ms * Math.min(1, k + 0.3))); } catch { /* not allowed */ } }
  }

  update(dt, f, inp, on) {
    const st = f.st, s = this.app.sound, m = f.mode;
    let L = 0, R = 0;
    if (on) {
      if (m === 'bird') {
        const beat = (st.flap || 0) > 0.45; // the start of a downstroke
        if (beat && !this.beat) s.air(520, 150, 0.1 + 0.07 * Math.min(3, st.flap), 0.42);
        this.beat = beat;
        L = R = Math.min(0.7, (st.flap || 0) * 0.24);
      } else if (m === 'balloon') {
        const fire = (st.burner || 0) > 0.05;
        if (fire && !this.fire) { s.air(240, 900, 0.3, 0.3); this.knock(0.6, 60); }
        this.fire = fire;
        L = R = (st.burner || 0) * 0.28;
      } else if (m === 'jetpack' && inp) {
        const go = Math.max(inp.hands.L.trigger, inp.hands.R.trigger) > 0.04;
        if (go && !this.go) s.air(500, 1700, 0.16, 0.3);
        this.go = go;
        L = inp.hands.L.trigger * 0.45; R = inp.hands.R.trigger * 0.45;
      } else if (m === 'squirrel') {
        const rise = (st.up || 0) > 0.3;
        if (rise && !this.rise) s.air(220, 700, 0.2, 0.7);
        this.rise = rise;
        L = R = Math.max(0, (st.V || 0) - 38) * 0.006 * (0.4 + 0.6 * Math.random()) + (rise ? 0.16 : 0);
      } else if (m === 'glider') {
        // the engine hums, a thermal shakes the wings, the wheel rumbles over the ground
        L = R = (st.motor || 0) * 0.16 + ((st.lift || 0) > 0.7 ? Math.min(0.3, st.lift * 0.06) * Math.random() : 0);
        if (f.onGround && st.V > 1) L = R = Math.min(0.5, st.V * 0.02) * (0.5 + 0.5 * Math.random());
      } else if (inp && (m === 'point' || m === 'broom')) {
        for (const h of ['L', 'R']) {
          const g = `go${h}`, go = inp.hands[h].trigger > 0.25;
          if (go && !this[g]) { this.knock(0.45, 45, h); s.air(260, 760, 0.1, 0.45); }
          this[g] = go;
        }
      }
      if (f.landed) {
        const { v, air } = f.landed;
        if (air > 1.2 && v > 0.4) {
          const k = Math.min(1, 0.25 + v / 14);
          s.air(170, 60, 0.35 * k, 0.28, 1.2);
          this.knock(k, 60 + 80 * k);
        }
      }
    }
    f.landed = null;
    // a rumble is a chain of short pulses
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.06;
      if (inp && L > 0.02) inp.buzz('L', L, 75);
      if (inp && R > 0.02) inp.buzz('R', R, 75);
    }
  }
}
