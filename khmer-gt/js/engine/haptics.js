// js/engine/haptics.js — What the car tells your hands: kerbs, grass, knocks, gear changes, sliding tyres.
// Quest controllers (left / right separately), gamepads on PC, and a phone's motor for the big knocks.
export class Haptics {
  constructor() {
    this.wait = 0;
    this.lastGear = 1;
    this.beat = 0;
  }

  // l / r = strength 0..1 per hand, ms = length
  pulse(session, l, r, ms) {
    if (session) {
      for (const src of session.inputSources) {
        const a = src.gamepad?.hapticActuators?.[0];
        const v = src.handedness === 'left' ? l : r;
        if (a && v > 0.02) a.pulse(Math.min(1, v), ms)?.catch?.(() => {});
      }
      return;
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      const v = Math.min(1, Math.max(l, r));
      if (p?.connected && v > 0.02) p.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: v * 0.8, weakMagnitude: v })?.catch?.(() => {});
    }
  }

  hit(session, intensity, side = 0, touch = false) {
    const near = 0.35 + intensity * 0.65, far = near * 0.45;
    this.pulse(session, side > 0 ? far : near, side < 0 ? far : near, 70 + intensity * 130);
    this.wait = 0.09;
    if (touch && navigator.vibrate) navigator.vibrate(20 + intensity * 50);
  }

  update(dt, session, car, throttle) {
    if (!car) return;
    const v = Math.abs(car.speed);
    if (car.gear !== this.lastGear) {
      if (car.gear > this.lastGear && v > 8) { this.pulse(session, 0.4, 0.4, 28); this.wait = 0.05; }
      this.lastGear = car.gear;
    }
    this.wait -= dt;
    if (this.wait > 0) return;

    if (car.offTrack && v > 4) { // grass and gravel: rough, uneven
      const a = 0.25 + Math.random() * 0.45;
      this.pulse(session, a, 0.25 + Math.random() * 0.45, 45);
      this.wait = 0.05;
    } else if (car.kerb && v > 6) { // one knock per painted block, on the side that is on the kerb
      const a = 0.35 + 0.4 * Math.abs(car.kerb);
      this.pulse(session, car.kerb < 0 ? a : a * 0.3, car.kerb > 0 ? a : a * 0.3, 26);
      this.wait = Math.min(0.12, Math.max(0.042, 2 / v));
    } else if (car.slip > 0.3 && v > 14) { // tyres letting go
      this.pulse(session, car.slip * 0.28, car.slip * 0.28, 40);
      this.wait = 0.055;
    } else if (car.boosting) {
      this.pulse(session, 0.16, 0.16, 45);
      this.wait = 0.06;
    } else if (v < 2 && throttle > 0.3) { // revving on the grid
      this.pulse(session, 0.12 * car.rpmNorm + 0.04, 0.12 * car.rpmNorm + 0.04, 40);
      this.wait = 0.06;
    }
  }
}
