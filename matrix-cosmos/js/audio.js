// js/audio.js — Serene Spatial Acoustic & Glass-Harmonic Synth (100% Web Audio, offline)
export class ConstructAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.padOsc1 = null;
    this.padOsc2 = null;
    this.padFilter = null;
    this.padGain = null;
    this.shimmerOsc = null;
    this.shimmerGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.28;
      this.master.connect(ctx.destination);

      // Warm minimalist Construct harmonic air pad
      this.padFilter = ctx.createBiquadFilter();
      this.padFilter.type = 'lowpass';
      this.padFilter.frequency.value = 260;
      this.padFilter.Q.value = 1.4;

      this.padGain = ctx.createGain();
      this.padGain.gain.value = 0.14;

      this.padOsc1 = ctx.createOscillator();
      this.padOsc1.type = 'sine';
      this.padOsc1.frequency.value = 110; // A2

      this.padOsc2 = ctx.createOscillator();
      this.padOsc2.type = 'triangle';
      this.padOsc2.frequency.value = 164.81; // E3

      this.padOsc1.connect(this.padFilter);
      this.padOsc2.connect(this.padFilter);
      this.padFilter.connect(this.padGain);
      this.padGain.connect(this.master);
      this.padOsc1.start();
      this.padOsc2.start();

      // Crystalline high harmonic for photon freeze / stillness / headless openness
      this.shimmerOsc = ctx.createOscillator();
      this.shimmerOsc.type = 'sine';
      this.shimmerOsc.frequency.value = 528;
      this.shimmerGain = ctx.createGain();
      this.shimmerGain.gain.value = 0.0;
      this.shimmerOsc.connect(this.shimmerGain);
      this.shimmerGain.connect(this.master);
      this.shimmerOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.28, this.ctx.currentTime, 0.06);
    }
  }

  setAtmosphere({ baseFreq = 110, cutoff = 260, shimmer = 0, shimmerFreq = 528 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.padOsc1.frequency.setTargetAtTime(baseFreq, t, 0.35);
    this.padOsc2.frequency.setTargetAtTime(baseFreq * 1.498, t, 0.35);
    this.padFilter.frequency.setTargetAtTime(cutoff, t, 0.28);
    this.shimmerGain.gain.setTargetAtTime(shimmer * 0.11, t, 0.35);
    this.shimmerOsc.frequency.setTargetAtTime(shimmerFreq, t, 0.35);
  }

  // air rushing past, 0..1
  wind(level) {
    if (!this.ctx) return;
    if (!this.windGain) {
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = n; src.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass'; this.windFilter.Q.value = 0.8;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      src.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
      src.start();
    }
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(level * level * 0.5, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(220 + level * 900, t, 0.12);
  }

  click(freq = 740) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.045);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.085);
  }

  // Water droplet / clock tick whose pitch & cadence stretch with time dilation
  clockTick(rate = 1, isProper = false) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const base = isProper ? 1046.5 : Math.max(160, 680 * Math.pow(Math.max(0.05, rate), 0.6));
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.09);
    const vol = isProper ? 0.05 : 0.11 * Math.min(1, 0.25 + rate * 0.8);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  realmShift() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [293.66, 440, 587.33].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.045;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.07, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.55);
      osc.connect(g);
      g.connect(this.master);
      osc.start(st);
      osc.stop(st + 0.6);
    });
  }

  // Singing bowl crystalline chime for quantum collapse, Noos inversion, or secret unlock
  chime(freq = 528, bright = true) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const ratios = bright ? [1, 2.0, 2.756] : [1, 1.5, 2.0];
    ratios.forEach((r, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * r, t);
      const amp = 0.12 / (idx + 1);
      const dur = 1.4 / (idx * 0.5 + 1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });
  }

  quantumCollapse(observed = true) {
    this.chime(observed ? 880 : 392, observed);
  }

  photonLaunch(pitch = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(220 * pitch, t + 0.28);
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  pluckString(mode = 1, intensity = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const roots = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33]; // D major pentatonic harmonics
    const base = roots[Math.max(0, Math.min(roots.length - 1, mode - 1))];
    [1, 2, 3, 4.01].forEach((mult, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(base * mult, t);
      const amp = (0.14 * intensity) / (idx + 1);
      const dur = 1.8 / (idx * 0.65 + 1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });
  }
}
