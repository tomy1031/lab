// js/audio.js — sound made on the spot (no files): wind that rises with your speed, the balloon's burner
// and the jet's roar (filtered noise), and the glider's variometer (beeps that quicken and rise as you climb).
export class Sound {
  constructor() {
    this.ctx = null;
    this.on = true;
    this.t = 0;
  }
  // call from a click / tap (browsers only let a page start sound after one)
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let b = 0;
      for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6 + (Math.random() * 2 - 1) * 0.15; }
      this.noise = buf;
      const noise = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(ctx.destination);
      // wind
      this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 400; this.windF.Q.value = 0.7;
      this.windG = ctx.createGain(); this.windG.gain.value = 0;
      noise().connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.master);
      // burner / jet
      this.fireF = ctx.createBiquadFilter(); this.fireF.type = 'lowpass'; this.fireF.frequency.value = 700;
      this.fireG = ctx.createGain(); this.fireG.gain.value = 0;
      noise().connect(this.fireF); this.fireF.connect(this.fireG); this.fireG.connect(this.master);
      // variometer
      this.vario = ctx.createOscillator(); this.vario.type = 'triangle'; this.vario.frequency.value = 600;
      this.varioG = ctx.createGain(); this.varioG.gain.value = 0;
      this.vario.connect(this.varioG); this.varioG.connect(this.master); this.vario.start();
    } catch { this.ctx = null; }
  }
  // one soft bell: a sine and its overtone, ringing out
  bell(f, at = 0, vol = 0.12, len = 1.8) {
    const c = this.ctx, t = c.currentTime + at;
    for (const [m, v, l] of [[1, 1, 1], [2.76, 0.22, 0.45], [5.4, 0.07, 0.2]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len * l);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + len * l + 0.05);
    }
  }
  // arriving: 'got' a new stamp | 'all' of an area's stamps | 'soft' for the rest
  chime(kind) {
    if (!this.ctx || !this.on) return;
    if (kind === 'soft') this.bell(784, 0, 0.05, 1.2);
    else if (kind === 'got') [659.3, 987.8, 1318.5].forEach((f, i) => this.bell(f, i * 0.11, 0.1 - i * 0.015, 1.9));
    else [523.3, 659.3, 784, 987.8, 1318.5, 1568].forEach((f, i) => this.bell(f, i * 0.13, 0.09, 2.4));
  }
  // a breath of air: a wing beat, a burner catching, touching down (noise through a falling filter)
  air(from, to, vol, len, q = 0.8) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + len * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random()); s.stop(t + len + 0.05);
  }
  tick(f = 1500, vol = 0.03) { if (this.ctx && this.on) this.bell(f, 0, vol, 0.09); }

  // s = { speed (m/s), fire (0..1), fireTone ('burner' | 'jet' | 'motor'), vario (bool), climb (m/s) }
  update(dt, s) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, on = this.on ? 1 : 0;
    const k = 0.08;
    this.windG.gain.setTargetAtTime(on * 0.28 * (1 - Math.exp(-s.speed / 95)), now, k); // heard from a bird's glide on
    this.windF.frequency.setTargetAtTime(280 + Math.min(s.speed, 300) * 3.2, now, k);
    this.fireG.gain.setTargetAtTime(on * (s.fire || 0) * (s.fireTone === 'jet' ? 0.32 : s.fireTone === 'motor' ? 0.2 : 0.4), now, 0.05);
    this.fireF.frequency.setTargetAtTime(s.fireTone === 'jet' ? 1600 : s.fireTone === 'motor' ? 260 : 650, now, 0.1);
    // vario: beeps while climbing (faster and higher the faster you climb), a low tone in strong sink
    let g = 0, fq = 600;
    if (s.vario) {
      this.t += dt;
      const c = s.climb || 0;
      if (c > 0.15) {
        fq = 560 + Math.min(c, 6) * 110;
        const period = Math.max(0.16, 0.55 - c * 0.07);
        g = (this.t % period) / period < 0.55 ? 0.09 : 0;
      } else if (c < -2.5) { fq = 230; g = 0.035; }
    }
    this.vario.frequency.setTargetAtTime(fq, now, 0.02);
    this.varioG.gain.setTargetAtTime(on * g, now, 0.012);
  }
}
