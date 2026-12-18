// js/audio/engine.js — DESIGN §3.6: one master path (gain → lowpass → compressor → out) that follows T:
// the world goes muffled and low when still (420 Hz, −14 semitones) and opens up when you move (16 kHz, 0).
// Plus the bed: the drone of stillness, a heartbeat in 止水, wind on fast hands, and each enemy's rising hum.
import { AUDIO } from '../config.js';
import { sat } from '../time.js';

export class AudioEngine {
  constructor() {
    this.ctx = null; this.cutoff = AUDIO.cutLo; this.detune = AUDIO.detuneMax; this.volume = 0.9;
    this.hums = new Map();
    this.heartT = 0;
    this.openUntil = 0;
  }

  // must be called inside a user gesture (VR / PC button)
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = AUDIO.cutLo; this.lp.Q.value = 0.5;
    this.comp = ctx.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master.connect(this.lp).connect(this.comp).connect(ctx.destination);
    // a bus for sounds that should not be muffled (UI)
    this.dry = ctx.createGain(); this.dry.gain.value = 0.8; this.dry.connect(this.comp);
    // white noise buffer
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;
    // the drone of stillness (55 + 82.5 Hz)
    this.droneGain = ctx.createGain(); this.droneGain.gain.value = 0; this.droneGain.connect(this.master);
    this.drones = [55, 82.5].map((f, i) => {
      const o = ctx.createOscillator(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = i ? 0.5 : 1; o.connect(g).connect(this.droneGain); o.start(); return o;
    });
    // wind per hand: band-passed noise
    this.winds = [0, 1].map(() => {
      const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.value = 800;
      const g = ctx.createGain(); g.gain.value = 0;
      const pan = this.panner();
      src.connect(bp).connect(g).connect(pan).connect(this.master); src.start();
      return { bp, g, pan };
    });
  }

  get ready() { return !!this.ctx; }
  now() { return this.ctx ? this.ctx.currentTime : 0; }

  panner() {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 0.6; p.rolloffFactor = 0.8;
    return p;
  }
  place(p, v) { if (!p) return; if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }

  setListener(pos, fwd, up) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
      l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  }

  // follow T: cutoff, detune, drone; heartbeat in 止水 (real time); wind from the hand speeds
  sync(T, { dt, still, hands = [], paused = false }) {
    const Tp = sat(T, 0.04, 1);
    this.cutoff = AUDIO.cutLo * Math.pow(AUDIO.cutHi / AUDIO.cutLo, Tp);
    this.detune = AUDIO.detuneMax * Math.pow(1 - Tp, 1.5);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // schedule at most once per audio clock tick (fixed-step tests run many frames in one tick)
    if (t === this.lastSync) return;
    this.lastSync = t;
    const cut = t < this.openUntil ? AUDIO.cutHi : this.cutoff;
    this.lp.frequency.setTargetAtTime(cut, t, AUDIO.cutTau);
    this.droneGain.gain.setTargetAtTime(paused ? 0 : AUDIO.droneHi + (AUDIO.droneLo - AUDIO.droneHi) * Tp, t, 0.08);
    for (const o of this.drones) o.detune.setTargetAtTime(this.detune * 0.3, t, 0.05);
    for (const [, h] of this.hums) h.osc.detune.setTargetAtTime(this.detune, t, 0.03);
    hands.forEach((h, i) => {
      const w = this.winds[i]; if (!w || !h) return;
      const v = h.speed || 0;
      w.bp.frequency.setTargetAtTime(600 + 900 * v, t, 0.03);
      w.g.gain.setTargetAtTime(paused ? 0 : sat(v, 0.8, 4) * 0.2, t, 0.03);
      if (h.pos) this.place(w.pan, h.pos);
    });
    if (still && !paused) {
      this.heartT -= dt;
      if (this.heartT <= 0) { this.heartT = 60 / AUDIO.heartBpm; this.heart(); }
    } else this.heartT = 0.3;
  }

  heart() {
    const ctx = this.ctx, t = ctx.currentTime;
    for (const [dt, v] of [[0, 1], [0.16, 0.6]]) {
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(52, t + dt); o.frequency.exponentialRampToValueAtTime(38, t + dt + 0.12);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(0.25 * v * 1.6, t + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.16);
      o.connect(g).connect(this.dry); o.start(t + dt); o.stop(t + dt + 0.2);
    }
  }

  // the hit sound cuts through the stillness: open the lowpass for 0.08 s
  openUp(sec = AUDIO.hitOpen) { if (this.ctx) this.openUntil = this.ctx.currentTime + sec; }

  // an enemy's rising hum during its windup (k 0..1 of the windup, in game time)
  hum(id, pos, k, on) {
    if (!this.ctx) return;
    const key = id + (on ? ':on' : ':off');
    if (this.humT?.[key] === this.ctx.currentTime) return;
    (this.humT ||= {})[key] = this.ctx.currentTime;
    let h = this.hums.get(id);
    if (!on) { if (h) { h.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04); } return; }
    if (!h) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator(); osc.type = 'sawtooth';
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
      const g = ctx.createGain(); g.gain.value = 0;
      const pan = this.panner();
      osc.connect(lp).connect(g).connect(pan).connect(this.master); osc.start();
      h = { osc, g, pan }; this.hums.set(id, h);
    }
    const t = this.ctx.currentTime;
    h.osc.frequency.setTargetAtTime(70 * Math.pow(2, k), t, 0.02);
    h.g.gain.setTargetAtTime(0.07 + 0.08 * k, t, 0.03);
    this.place(h.pan, pos);
  }
  dropHum(id) { const h = this.hums.get(id); if (h) { try { h.osc.stop(); } catch { /* already stopped */ } this.hums.delete(id); } }

  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
}
