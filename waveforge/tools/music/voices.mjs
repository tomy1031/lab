// tools/music/voices.mjs — the instruments of the WAVEFORGE offline synth.
// Every factory takes a parameter object and returns an instrument { render(ctx, ev), mono?, vocal? }.
//   ctx: { L, R (Float32Array, whole song), lo, hi (dirty range), noise (Noise), cut(i) → octaves of filter
//          automation at sample i, beatAt(i) → song position in beats }
//   ev : { i0 (start sample), vel 0..1, pan −1..1, pitch (MIDI), dur (s), gate (samples),
//          notes: [{ off (samples from i0), pitch, vel, dur (samples) }] }   — one note, or a legato phrase for mono instruments
// A voice starts sounding exactly at ev.i0 (the ground truth depends on it) and fades out on its own.
import { SR, TAU, mtof, clamp, Biquad, SVF } from './dsp.mjs';

const CR = 16;                                   // control-rate block (samples)
/** Velocity → amplitude. */
export const velGain = (v) => Math.pow(clamp(v, 0, 1.3), 1.5);

/** Add a mono block to the stereo context with an equal-power pan (centre = −3 dB per side). */
export function mixMono(ctx, b, n, i0, gain, pan) {
  const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = gain * Math.cos(a), gr = gain * Math.sin(a);
  const L = ctx.L, R = ctx.R, m = Math.min(n, L.length - i0);
  for (let i = 0; i < m; i++) { const v = b[i]; L[i0 + i] += v * gl; R[i0 + i] += v * gr; }
  if (m > 0) { if (i0 < ctx.lo) ctx.lo = i0; if (i0 + m > ctx.hi) ctx.hi = i0 + m; }
}
/** Add a stereo block to the context; pan works as a balance control. */
export function mixStereo(ctx, bl, br, n, i0, gain, pan) {
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  const L = ctx.L, R = ctx.R, m = Math.min(n, L.length - i0);
  for (let i = 0; i < m; i++) { L[i0 + i] += bl[i] * gl; R[i0 + i] += br[i] * gr; }
  if (m > 0) { if (i0 < ctx.lo) ctx.lo = i0; if (i0 + m > ctx.hi) ctx.hi = i0 + m; }
}
function fadeOut(b, n, f) { f = Math.min(f, n); for (let i = 0; i < f; i++) b[n - 1 - i] *= i / f; }
function fadeIn(b, n, f) { f = Math.min(f, n); for (let i = 0; i < f; i++) b[i] *= i / f; }
/** Per-sample ADSR for one note: linear attack, exponential decay to `s`, exponential release after `gate`. */
function adsr(n, gate, a, d, s, r) {
  const e = new Float32Array(n), ai = 1 / Math.max(8, a * SR), dk = Math.exp(-1 / Math.max(8, d * SR / 3)), rk = Math.exp(-1 / Math.max(8, r * SR / 4));
  let lv = 0, st = 0;
  for (let i = 0; i < n; i++) {
    if (i >= gate) lv *= rk; else if (st === 0) { lv += ai; if (lv >= 1) { lv = 1; st = 1; } } else lv = s + (lv - s) * dk;
    e[i] = lv;
  }
  fadeOut(e, n, 64);
  return e;
}
/** Control-rate ADSR over a phrase; notes retrigger the attack unless `legato`. */
function phraseEnv(nc, notes, gate, A, legato) {
  const out = new Float32Array(nc), dt = CR / SR;
  const ai = dt / Math.max(A[0], 4e-4), dk = Math.exp(-dt / Math.max(A[1] / 3, 1e-4)), rk = Math.exp(-dt / Math.max(A[3] / 4, 1e-4)), s = A[2];
  let lv = 0, st = 0, k = 0;
  for (let c = 0; c < nc; c++) {
    const i = c * CR;
    while (k < notes.length && notes[k].off <= i) { if (k === 0 || !legato) st = 0; k++; }
    if (i >= gate) lv *= rk; else if (st === 0) { lv += ai; if (lv >= 1) { lv = 1; st = 1; } } else lv = s + (lv - s) * dk;
    out[c] = lv;
  }
  return out;
}
function pb(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }
const WAVES = {
  saw: (ph, dt) => 2 * ph - 1 - pb(ph, dt),
  square: (ph, dt, pw) => { let p2 = ph - pw; if (p2 < 0) p2 += 1; return (ph < pw ? 1 : -1) + pb(ph, dt) - pb(p2, dt); },
  tri: (ph) => 4 * Math.abs(ph - 0.5) - 1,
  sine: (ph) => Math.sin(TAU * ph),
};
function lfoValue(l, beat) {
  let ph = beat * l.rate + (l.phase || 0); ph -= Math.floor(ph);
  switch (l.shape) {
    case 'saw': return 1 - 2 * ph;                 // falling ramp: opens at the start of every cycle
    case 'sq': return ph < 0.5 ? 1 : -1;
    case 'tri': return 1 - 4 * Math.abs(ph - 0.5);
    default: return Math.sin(TAU * ph);
  }
}

// ----------------------------------------------------------------------------------------------- drums
/** Kick: pitch-swept sine + click, saturated. p: { f, sweep, sweepT, punch, punchT, hold, decay, len, click, drive }. */
export function kick(p = {}) {
  const o = { f: 55, sweep: 170, sweepT: 0.035, punch: 600, punchT: 0.005, hold: 0.04, decay: 0.16, len: 0.45, click: 0.35, drive: 1.5, ...p };
  return { render(ctx, ev) {
    const n = Math.floor(o.len * SR), b = new Float32Array(n), nz = ctx.noise, nd = 1 / Math.tanh(o.drive);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      ph += (o.f + o.sweep * Math.exp(-t / o.sweepT) + o.punch * Math.exp(-t / o.punchT)) / SR;
      let v = Math.sin(TAU * ph) * (t < o.hold ? 1 : Math.exp(-(t - o.hold) / o.decay));
      if (i < 240) v += nz.next() * o.click * Math.exp(-t / 0.0012);
      b[i] = Math.tanh(v * o.drive) * nd;
    }
    fadeOut(b, n, 480);
    mixMono(ctx, b, n, ev.i0, velGain(ev.vel), ev.pan);
  } };
}
/** Snare: two swept sines + band-limited noise. p: { f, tone, toneDecay, noise, decay, hp, lp, snap, len }. */
export function snare(p = {}) {
  const o = { f: 195, tone: 0.6, toneDecay: 0.055, noise: 0.8, decay: 0.11, hp: 1500, lp: 9500, snap: 0.6, len: 0.34, ...p };
  return { render(ctx, ev) {
    const n = Math.floor(o.len * SR), b = new Float32Array(n), nz = ctx.noise;
    for (let i = 0; i < n; i++) { const t = i / SR; b[i] = nz.next() * (o.noise * Math.exp(-t / o.decay) + o.snap * Math.exp(-t / 0.004)); }
    new Biquad('hp', o.hp, 0.8).run(b); new Biquad('lp', o.lp, 0.7).run(b);
    let p1 = 0, p2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, f = o.f * (1 + 0.6 * Math.exp(-t / 0.012));
      p1 += f / SR; p2 += f * 1.78 / SR;
      b[i] = Math.tanh((b[i] + (Math.sin(TAU * p1) + 0.45 * Math.sin(TAU * p2)) * o.tone * Math.exp(-t / o.toneDecay)) * 1.4) * 0.8;
    }
    fadeOut(b, n, 240);
    mixMono(ctx, b, n, ev.i0, velGain(ev.vel), ev.pan);
  } };
}
/** Clap: band-passed noise, three quick bursts then a tail. p: { f, q, decay, spread, len }. */
export function clap(p = {}) {
  const o = { f: 1250, q: 1.3, decay: 0.1, spread: 0.0105, len: 0.36, ...p };
  return { render(ctx, ev) {
    const n = Math.floor(o.len * SR), b = new Float32Array(n), h = new Float32Array(n), nz = ctx.noise;
    for (let i = 0; i < n; i++) { const v = nz.next(); b[i] = v; h[i] = v; }
    new Biquad('bp', o.f, o.q).run(b); new Biquad('hp', 2600, 0.7).run(h);
    for (let i = 0; i < n; i++) {
      const t = i / SR, k = Math.floor(t / o.spread);
      const e = k < 3 ? Math.exp(-(t - k * o.spread) / 0.0035) : Math.exp(-(t - 3 * o.spread) / o.decay);
      b[i] = (b[i] * 1.6 + h[i] * 0.45) * e;
    }
    fadeOut(b, n, 240);
    mixMono(ctx, b, n, ev.i0, velGain(ev.vel), ev.pan);
  } };
}
const METAL = [1, 1.4826, 1.8003, 2.546, 2.6303, 3.8967];       // the six square oscillators of a TR-808 cymbal
function metalNoise(b, n, f, tone, noise, nz) {
  const ph = new Float64Array(6);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let k = 0; k < 6; k++) { let x = ph[k] + f * METAL[k] / SR; if (x >= 1) x -= 1; ph[k] = x; v += x < 0.5 ? 1 : -1; }
    b[i] = v * tone / 6 + nz.next() * noise;
  }
}
/**
 * Hi-hat / ride family: six inharmonic squares + noise through a band-pass and a high-pass.
 * p: { f, decay, len, bp, hp, tone, noise, attack, bell }. Closed: defaults. Open: decay 0.16, len 0.5 (cut at ev.dur by a
 * choke group). Ride: bp 6500, hp 4200, decay 0.4, len 1.1, bell 0.3.
 */
export function hat(p = {}) {
  const o = { f: 320, decay: 0.028, len: 0.11, bp: 9500, hp: 7000, tone: 0.8, noise: 0.5, attack: 0, bell: 0, ...p };
  return { render(ctx, ev) {
    let n = Math.floor(o.len * SR);
    if (ev.dur > 0 && ev.choke) n = Math.max(480, Math.min(n, Math.floor(ev.dur * SR)));
    const b = new Float32Array(n);
    metalNoise(b, n, o.f, o.tone, o.noise, ctx.noise);
    new Biquad('bp', o.bp, 0.9).run(b); new Biquad('hp', o.hp, 0.8).run(b);
    const an = o.attack * SR;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let v = b[i] * 2.2;
      if (o.bell) v += o.bell * (Math.sin(TAU * 3120 * t) + 0.6 * Math.sin(TAU * 4710 * t)) * 0.5;
      b[i] = v * Math.exp(-t / o.decay) * (i < an ? i / an : 1);
    }
    fadeOut(b, n, 384);
    mixMono(ctx, b, n, ev.i0, velGain(ev.vel), ev.pan);
  } };
}
/** Crash cymbal, stereo. p: { decay, len, hp, f }. */
export function crash(p = {}) {
  const o = { decay: 0.75, len: 2.4, hp: 3200, f: 410, ...p };
  return { render(ctx, ev) {
    const n = Math.floor(o.len * SR), bl = new Float32Array(n), br = new Float32Array(n);
    metalNoise(bl, n, o.f, 0.5, 0.7, ctx.noise); metalNoise(br, n, o.f * 1.07, 0.5, 0.7, ctx.noise);
    for (const b of [bl, br]) {
      new Biquad('hp', o.hp, 0.7).run(b); new Biquad('peak', 8000, 0.8, 4).run(b);
      for (let i = 0; i < n; i++) { const t = i / SR; b[i] *= 0.6 * Math.exp(-t / o.decay) + 0.5 * Math.exp(-t / 0.06); }
      fadeOut(b, n, 2400);
    }
    mixStereo(ctx, bl, br, n, ev.i0, velGain(ev.vel), ev.pan);
  } };
}
/** Shaker: band-passed noise with a soft attack. p: { f, q, attack, decay, len }. */
export function shaker(p = {}) {
  const o = { f: 7200, q: 1.1, attack: 0.008, decay: 0.035, len: 0.14, ...p };
  return { render(ctx, ev) {
    const n = Math.floor(o.len * SR), b = new Float32Array(n), nz = ctx.noise, an = o.attack * SR;
    for (let i = 0; i < n; i++) b[i] = nz.next();
    new Biquad('bp', o.f, o.q).run(b); new Biquad('hp', 3500, 0.7).run(b);
    for (let i = 0; i < n; i++) b[i] *= 1.8 * (i < an ? i / an : Math.exp(-(i - an) / SR / o.decay));
    fadeOut(b, n, 240);
    mixMono(ctx, b, n, ev.i0, velGain(ev.vel), ev.pan);
  } };
}
/** Tom: swept sine + a little noise; ev.pitch (MIDI) overrides p.f. p: { f, sweep, sweepT, decay, len, noise }. */
export function tom(p = {}) {
  const o = { f: 110, sweep: 0.9, sweepT: 0.035, decay: 0.17, len: 0.5, noise: 0.18, ...p };
  return { render(ctx, ev) {
    const n = Math.floor(o.len * SR), b = new Float32Array(n), nz = ctx.noise, f0 = ev.pitch ? mtof(ev.pitch) : o.f;
    let ph = 0, l1 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      ph += f0 * (1 + o.sweep * Math.exp(-t / o.sweepT)) / SR;
      l1 += (nz.next() - l1) * 0.35;
      b[i] = Math.tanh((Math.sin(TAU * ph) * Math.exp(-t / o.decay) + l1 * o.noise * Math.exp(-t / 0.02)) * 1.3) * 0.85;
    }
    fadeOut(b, n, 480);
    mixMono(ctx, b, n, ev.i0, velGain(ev.vel), ev.pan);
  } };
}
/** Rim shot / side stick: two short sine bursts + click. p: { f1, f2, decay, len, click }. */
export function rim(p = {}) {
  const o = { f1: 1720, f2: 470, decay: 0.011, len: 0.08, click: 0.6, ...p };
  return { render(ctx, ev) {
    const n = Math.floor(o.len * SR), b = new Float32Array(n), nz = ctx.noise;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      b[i] = (Math.sin(TAU * o.f1 * t) * 0.7 + Math.sin(TAU * o.f2 * t) * 0.5) * Math.exp(-t / o.decay) + nz.next() * o.click * Math.exp(-t / 0.0015);
    }
    fadeOut(b, n, 240);
    mixMono(ctx, b, n, ev.i0, velGain(ev.vel), ev.pan);
  } };
}

// ----------------------------------------------------------------------------------------------- synths
/**
 * Subtractive synth: bass, pad / supersaw, pluck, lead, arp — one note per call, or a legato phrase when `mono`.
 * p: { wave 'saw'|'square'|'tri'|'sine', pw, unison 1..9, detune (cents, total), spread 0..1, sub (sine −1 oct), noise,
 *      oct, cutoff Hz, res 0..1, poles 2|4, ftype 'lp'|'bp'|'hp', envAmt (octaves), keytrack, velCut (octaves per velocity),
 *      filt [a,d,s,r], amp [a,d,s,r], drive, glide s, mono, legato, scoop [semitones, s], vib [semitones, Hz, delay s],
 *      lfo { amt (octaves), rate (cycles per beat), shape 'sin'|'saw'|'sq'|'tri', phase }, gain }
 */
export function synth(p = {}) {
  const o = { wave: 'saw', pw: 0.5, unison: 1, detune: 14, spread: 0.7, sub: 0, noise: 0, oct: 0, cutoff: 2400, res: 0.15, poles: 2,
    ftype: 'lp', envAmt: 0, keytrack: 0.3, velCut: 0.5, filt: [0.002, 0.2, 0.3, 0.2], amp: [0.004, 0.1, 0.8, 0.12], drive: 0,
    glide: 0, mono: false, legato: false, scoop: null, vib: [0, 5.5, 0.2], lfo: null, gain: 1, ...p };
  return { mono: o.mono, oct: o.oct, render(ctx, ev) {
    const notes = ev.notes, gate = ev.gate, n = gate + Math.ceil(o.amp[3] * SR) + CR, nc = Math.ceil(n / CR), U = o.unison;
    const aenv = phraseEnv(nc, notes, gate, o.amp, o.legato), fenv = phraseEnv(nc, notes, gate, o.filt, o.legato);
    const bl = new Float32Array(n), br = new Float32Array(n), wf = WAVES[o.wave], pw = o.pw, nz = ctx.noise;
    const ratio = new Float64Array(U), gl = new Float64Array(U), gr = new Float64Array(U), phs = new Float64Array(U);
    for (let u = 0; u < U; u++) {
      const x = U > 1 ? (u / (U - 1)) * 2 - 1 : 0, pn = x === 0 ? 0 : o.spread * (u & 1 ? 1 : -1) * (0.4 + 0.6 * Math.abs(x));
      ratio[u] = Math.pow(2, x * o.detune / 2400);
      gl[u] = Math.cos((pn + 1) * Math.PI / 4) / Math.sqrt(U); gr[u] = Math.sin((pn + 1) * Math.PI / 4) / Math.sqrt(U);
      phs[u] = U > 1 ? nz.next() * 0.5 + 0.5 : 0;
    }
    const f1 = new SVF(), f2 = new SVF(), f3 = new SVF(), f4 = new SVF(), q = 0.6 + o.res * 9, four = o.poles === 4;
    const mode = o.ftype === 'bp' ? 1 : o.ftype === 'hp' ? 2 : 0, dg = 1 + o.drive * 3, dn = 1 / Math.tanh(dg), outG = o.gain * 0.5;
    const kg = o.glide > 0 ? 1 - Math.exp(-(CR / SR) / (o.glide / 3)) : 1, sc = o.scoop, vib = o.vib, lfo = o.lfo;
    let k = 0, pcur = notes[0].pitch, tgt = pcur, noteStart = 0, vel = notes[0].vel, pa = 0, sph = 0;
    for (let c = 0; c < nc; c++) {
      const i = c * CR;
      while (k < notes.length && notes[k].off <= i) { tgt = notes[k].pitch; vel = notes[k].vel; noteStart = notes[k].off; k++; }
      pcur += (tgt - pcur) * kg;
      const tn = (i - noteStart) / SR;
      let pitch = pcur + o.oct * 12;
      if (sc) pitch -= sc[0] * Math.exp(-(i / SR) / sc[1]);
      if (vib[0] > 0 && tn > vib[2]) pitch += vib[0] * Math.min(1, (tn - vib[2]) / 0.25) * Math.sin(TAU * vib[1] * tn);
      const inc = mtof(pitch) / SR;
      let octs = o.envAmt * fenv[c] + o.keytrack * (pitch - 60) / 12 + ctx.cut(ev.i0 + i) + o.velCut * (vel - 1);
      if (lfo) octs += lfo.amt * lfoValue(lfo, ctx.beatAt(ev.i0 + i));
      const fc = clamp(o.cutoff * Math.pow(2, octs), 30, 19000);
      f1.set(fc, q); f2.set(fc, q); if (four) { f3.set(fc, 0.7); f4.set(fc, 0.7); }
      const a1 = aenv[c] * velGain(vel), da = (a1 - pa) / CR, m = Math.min(CR, n - i);
      for (let j = 0; j < m; j++) {
        let sl = 0, sr = 0;
        for (let u = 0; u < U; u++) {
          const d = inc * ratio[u]; let ph = phs[u] + d; if (ph >= 1) ph -= 1; phs[u] = ph;
          const v = wf(ph, d, pw); sl += v * gl[u]; sr += v * gr[u];
        }
        if (o.noise) { const s = nz.next() * o.noise; sl += s; sr += s; }
        if (mode === 0) { sl = f1.lp(sl); sr = f2.lp(sr); if (four) { sl = f3.lp(sl); sr = f4.lp(sr); } }
        else if (mode === 1) { sl = f1.bp(sl); sr = f2.bp(sr); } else { sl = f1.hp(sl); sr = f2.hp(sr); }
        if (o.sub) { sph += inc * 0.5; if (sph >= 1) sph -= 1; const s = Math.sin(TAU * sph) * o.sub * 0.7071; sl += s; sr += s; }
        if (o.drive) { sl = Math.tanh(sl * dg) * dn; sr = Math.tanh(sr * dg) * dn; }
        pa += da;
        bl[i + j] = sl * pa * outG; br[i + j] = sr * pa * outG;
      }
    }
    fadeOut(bl, n, 64); fadeOut(br, n, 64);
    mixStereo(ctx, bl, br, n, ev.i0, 1.4142, ev.pan);
  } };
}
/**
 * Two-operator FM voice (electric piano, bell, glassy pluck), slightly detuned left / right.
 * p: { ratio, index, indexDecay s, indexSus 0..1, amp [a,d,s,r], detune cents, oct, gain }
 */
export function fm(p = {}) {
  const o = { ratio: 2, index: 2.5, indexDecay: 0.18, indexSus: 0.15, amp: [0.002, 0.5, 0, 0.2], detune: 5, oct: 0, gain: 1, ...p };
  return { oct: o.oct, render(ctx, ev) {
    const gate = ev.gate, n = gate + Math.ceil(o.amp[3] * SR), e = adsr(n, gate, o.amp[0], o.amp[1], o.amp[2], o.amp[3]);
    const bl = new Float32Array(n), br = new Float32Array(n), f = mtof(ev.pitch + o.oct * 12), dt = Math.pow(2, o.detune / 2400);
    const ix = o.index * (0.4 + 0.6 * ev.vel), g = velGain(ev.vel) * o.gain * 0.5;
    for (let c = 0; c < 2; c++) {
      const b = c ? br : bl, fc = TAU * f * (c ? dt : 1 / dt) / SR, fmod = fc * o.ratio;
      for (let i = 0; i < n; i++) {
        const id = ix * (o.indexSus + (1 - o.indexSus) * Math.exp(-i / SR / o.indexDecay));
        b[i] = Math.sin(fc * i + id * Math.sin(fmod * i)) * e[i] * g;
      }
    }
    mixStereo(ctx, bl, br, n, ev.i0, 1, ev.pan);
  } };
}
/**
 * Karplus-Strong plucked string (koto / shamisen / harp). p: { decay s (T60), bright 0..1, damp 0..1, pick 0..0.5,
 * buzz 0..1 (shamisen sawari), rel s (release after the gate; 0 = ring out), body dB, oct, gain }
 */
export function pluck(p = {}) {
  const o = { decay: 1.6, bright: 0.65, damp: 0.5, pick: 0.2, buzz: 0, rel: 0, body: 4, oct: 0, gain: 1, ...p };
  return { oct: o.oct, render(ctx, ev) {
    const f = mtof(ev.pitch + o.oct * 12), P = SR / f, d = clamp(o.damp, 0, 1) * 0.5, D = P - d;
    const full = Math.ceil(Math.min(o.decay * 1.3, 6) * SR), n = o.rel > 0 ? Math.min(full, ev.gate + Math.ceil(o.rel * SR)) : full;
    const M = Math.ceil(P) + 4, line = new Float32Array(M), b = new Float32Array(n), nz = ctx.noise;
    const exN = Math.ceil(P), ex = new Float32Array(exN), kb = 0.08 + 0.9 * clamp(o.bright * (0.5 + 0.5 * ev.vel), 0, 1);
    let l1 = 0;
    for (let i = 0; i < exN; i++) { l1 += (nz.next() - l1) * kb; ex[i] = l1; }
    const pk = Math.max(1, Math.round(o.pick * P));
    const g = Math.pow(10, -3 / (o.decay * f)), Di = Math.floor(D), fr = D - Di;
    let w = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      let r = w - Di; if (r < 0) r += M; let r2 = r - 1; if (r2 < 0) r2 += M;
      const y = line[r] + (line[r2] - line[r]) * fr, lpv = y * (1 - d) + prev * d;
      prev = y;
      let x = lpv * g;
      if (i < exN) x += ex[i]; if (i >= pk && i < exN + pk) x -= ex[i - pk] * 0.9;
      line[w] = x; if (++w >= M) w = 0;
      b[i] = o.buzz ? x + o.buzz * x * Math.abs(x) * 3 : x;         // the line input: the excitation sounds at once
    }
    new Biquad('hp', Math.max(60, f * 0.6), 0.7).run(b);
    if (o.body) new Biquad('peak', 1100, 1.2, o.body).run(b);
    if (o.rel > 0) { const rn = n - ev.gate; for (let i = Math.max(0, ev.gate); i < n; i++) b[i] *= 1 - (i - ev.gate) / rn; }
    fadeIn(b, n, 12); fadeOut(b, n, 960);
    mixMono(ctx, b, n, ev.i0, velGain(ev.vel) * o.gain * 0.9, ev.pan);
  } };
}

const VOWELS = {
  a: [[800, 1150, 2900, 3900], [1, 0.7, 0.4, 0.25]], e: [[420, 2000, 2800, 3600], [1, 0.5, 0.4, 0.22]],
  i: [[300, 2250, 3000, 3900], [1, 0.4, 0.35, 0.22]], o: [[450, 800, 2830, 3800], [1, 0.65, 0.3, 0.18]],
  u: [[330, 700, 2700, 3800], [1, 0.5, 0.22, 0.14]],
};
const FQ = [4, 9, 11, 12];
/**
 * Vocal-like lead (mono, phrases): glottal saw → four morphing formant band-passes, breath noise, delayed vibrato,
 * portamento between legato notes, a scoop into the first note of a phrase.
 * p: { vowels (string cycled per note, e.g. 'aoae'), glide s, scoop [semitones, s], vib [semitones, Hz, delay s], breath,
 *      amp [a,d,s,r], tilt Hz (source brightness), bright (level of the upper formants), double 0..1 (detuned second voice),
 *      shift (formant scale; < 1 darker / bigger), body, level (RMS the voice is levelled to before its envelope), oct, gain }
 */
export function vox(p = {}) {
  const o = { vowels: 'aoae', glide: 0.07, scoop: [1.6, 0.06], vib: [0.38, 5.6, 0.22], breath: 0.05, amp: [0.03, 0.15, 0.9, 0.18],
    tilt: 4200, double: 0.3, shift: 1, bright: 1, body: 0.2, level: 0.42, oct: 0, gain: 1, ...p };
  let count = 0;
  return { mono: true, vocal: 1, oct: o.oct, render(ctx, ev) {
    const notes = ev.notes, gate = ev.gate, n = gate + Math.ceil(o.amp[3] * SR) + CR, nc = Math.ceil(n / CR), nz = ctx.noise;
    const aenv = phraseEnv(nc, notes, gate, o.amp, true), b = new Float32Array(n), ae = new Float32Array(n), dt = CR / SR;
    const kg = 1 - Math.exp(-dt / (Math.max(o.glide, 0.003) / 3)), km = 1 - Math.exp(-dt / 0.035), kt = 1 - Math.exp(-TAU * o.tilt / SR);
    const fl = [new SVF(), new SVF(), new SVF(), new SVF()], cf = new Float64Array(4), cg = new Float64Array(4);
    let vw = VOWELS[o.vowels[count % o.vowels.length]] || VOWELS.a;
    for (let f = 0; f < 4; f++) { cf[f] = vw[0][f] * o.shift; cg[f] = vw[1][f] * (f ? o.bright : 1); }
    let k = 0, pcur = notes[0].pitch, tgt = pcur, noteStart = 0, vel = notes[0].vel, pa = 0, ph = 0, ph2 = 0.37, g1 = 0, bd = 0, drift = 0, hn = 0;
    const kbody = 1 - Math.exp(-TAU * 700 / SR), det = Math.pow(2, 9 / 1200);
    for (let c = 0; c < nc; c++) {
      const i = c * CR;
      while (k < notes.length && notes[k].off <= i) {
        tgt = notes[k].pitch; vel = notes[k].vel; noteStart = notes[k].off; k++;
        vw = VOWELS[o.vowels[count++ % o.vowels.length]] || VOWELS.a;
      }
      pcur += (tgt - pcur) * kg;
      drift += (nz.next() * 0.12 - drift) * 0.02;
      const tn = (i - noteStart) / SR;
      let pitch = pcur + o.oct * 12 + drift - o.scoop[0] * Math.exp(-(i / SR) / o.scoop[1]);
      const vibA = tn > o.vib[2] ? Math.min(1, (tn - o.vib[2]) / 0.3) : 0, vs = Math.sin(TAU * o.vib[1] * tn);
      pitch += o.vib[0] * vibA * vs;
      const f0 = mtof(pitch), inc = f0 / SR;
      for (let f = 0; f < 4; f++) {
        cf[f] += (vw[0][f] * o.shift - cf[f]) * km; cg[f] += (vw[1][f] * (f ? o.bright : 1) - cg[f]) * km;
        fl[f].set(f === 0 ? Math.max(cf[0], f0 * 0.98) : cf[f], FQ[f]);
      }
      const a1 = aenv[c] * velGain(vel) * (1 + 0.08 * vibA * vs), da = (a1 - pa) / CR, m = Math.min(CR, n - i);
      const puff = o.breath * (1 + 5 * Math.exp(-tn / 0.03));
      for (let j = 0; j < m; j++) {
        ph += inc; if (ph >= 1) ph -= 1; ph2 += inc * det; if (ph2 >= 1) ph2 -= 1;
        const src = (2 * ph - 1 - pb(ph, inc)) + o.double * (2 * ph2 - 1 - pb(ph2, inc * det));
        g1 += (src - g1) * kt; bd += (g1 - bd) * kbody;
        hn += (nz.next() - hn) * 0.6;
        const x = g1 + (nz.next() - hn) * puff * (0.6 + 0.4 * (1 - ph));
        const y = fl[0].bp(x) * cg[0] + fl[1].bp(x) * cg[1] + fl[2].bp(x) * cg[2] + fl[3].bp(x) * cg[3] + bd * o.body;
        pa += da;
        b[i + j] = y; ae[i + j] = pa;
      }
    }
    // level the voice: formants make some vowel / pitch pairs 10 dB louder than others — divide by the RMS of a
    // centred 60 ms window (offline, so no pumping), then apply the amplitude envelope
    const W = 1440, ps = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) ps[i + 1] = ps[i] + b[i] * b[i];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - W), z = Math.min(n, i + W), rms = Math.sqrt((ps[z] - ps[a]) / (z - a) + 1e-9);
      b[i] *= clamp(o.level / rms, 0.2, 8) * ae[i];
    }
    fadeOut(b, n, 64);
    mixMono(ctx, b, n, ev.i0, o.gain * 1.6, ev.pan);
  } };
}
/**
 * Breathy flute / shakuhachi lead (mono, phrases): sine + two harmonics, breath noise around the 2nd harmonic,
 * a chiff on every attack, delayed vibrato with tremolo, portamento.
 * p: { breath, chiff, h2, h3, vib [semitones, Hz, delay s], glide s, scoop [semitones, s], amp [a,d,s,r], oct, gain }
 */
export function flute(p = {}) {
  const o = { breath: 0.22, chiff: 0.6, h2: 0.32, h3: 0.1, vib: [0.22, 5.1, 0.25], glide: 0.05, scoop: [0.8, 0.05],
    amp: [0.045, 0.12, 0.85, 0.14], oct: 0, gain: 1, ...p };
  return { mono: true, oct: o.oct, render(ctx, ev) {
    const notes = ev.notes, gate = ev.gate, n = gate + Math.ceil(o.amp[3] * SR) + CR, nc = Math.ceil(n / CR), nz = ctx.noise;
    const aenv = phraseEnv(nc, notes, gate, o.amp, false), b = new Float32Array(n), dt = CR / SR;
    const kg = 1 - Math.exp(-dt / (Math.max(o.glide, 0.003) / 3)), bf = new SVF(), air = new SVF();
    let k = 0, pcur = notes[0].pitch, tgt = pcur, noteStart = 0, vel = notes[0].vel, pa = 0, ph = 0, flut = 0;
    for (let c = 0; c < nc; c++) {
      const i = c * CR;
      while (k < notes.length && notes[k].off <= i) { tgt = notes[k].pitch; vel = notes[k].vel; noteStart = notes[k].off; k++; }
      pcur += (tgt - pcur) * kg;
      const tn = (i - noteStart) / SR, vibA = tn > o.vib[2] ? Math.min(1, (tn - o.vib[2]) / 0.3) : 0, vs = Math.sin(TAU * o.vib[1] * tn);
      const pitch = pcur + o.oct * 12 - o.scoop[0] * Math.exp(-tn / o.scoop[1]) + o.vib[0] * vibA * vs;
      const f0 = mtof(pitch), inc = f0 / SR;
      bf.set(f0 * 2, 1.6); air.set(Math.min(9000, f0 * 6), 0.8);
      flut += (nz.next() * 0.5 - flut) * 0.05;
      const a1 = aenv[c] * velGain(vel) * (1 + 0.12 * vibA * vs + flut * 0.3), da = (a1 - pa) / CR, m = Math.min(CR, n - i);
      const br = o.breath * (1 + 4 * o.chiff * Math.exp(-tn / 0.035));
      for (let j = 0; j < m; j++) {
        ph += inc; if (ph >= 1) ph -= 1;
        const w = TAU * ph, nv = nz.next();
        const tone = Math.sin(w) + o.h2 * Math.sin(2 * w) + o.h3 * Math.sin(3 * w);
        pa += da;
        b[i + j] = (tone * 0.7 + (bf.bp(nv) * 1.6 + air.bp(nv) * 0.35) * br) * pa;
      }
    }
    fadeOut(b, n, 64);
    mixMono(ctx, b, n, ev.i0, o.gain * 0.7, ev.pan);
  } };
}

// ----------------------------------------------------------------------------------------------- effects voices
/**
 * Noise sweep with an optional rising tone, ev.dur long, stereo. Riser: defaults. Downlifter: { from: 9000, to: 250, down: true }.
 * p: { from Hz, to Hz, q, curve (amplitude exponent), down (amplitude falls instead of rising), tone, toneUp (semitones), gain }
 */
export function riser(p = {}) {
  const o = { from: 350, to: 11000, q: 2.2, curve: 2, down: false, tone: 0.2, toneUp: 24, gain: 1, ...p };
  return { render(ctx, ev) {
    const n = Math.max(480, Math.floor(ev.dur * SR)), bl = new Float32Array(n), br = new Float32Array(n), nz = ctx.noise;
    const fl = new SVF(), fr = new SVF(), ft = new SVF(), p0 = ev.pitch || 45, g = velGain(ev.vel) * o.gain * 0.7;
    let ph = 0;
    for (let i = 0; i < n; i += CR) {
      const x = i / n, fc = o.from * Math.pow(o.to / o.from, x), amp = Math.pow(o.down ? 1 - x : x, o.curve);
      fl.set(fc, o.q); fr.set(fc * 1.06, o.q); ft.set(Math.min(fc * 0.8, 9000), 0.8);
      const inc = mtof(p0 + (o.down ? 1 - x : x) * o.toneUp) / SR, m = Math.min(CR, n - i);
      for (let j = 0; j < m; j++) {
        ph += inc; if (ph >= 1) ph -= 1;
        const t = o.tone ? ft.lp(2 * ph - 1 - pb(ph, inc)) * o.tone : 0;
        bl[i + j] = (fl.bp(nz.next()) + t) * amp * g; br[i + j] = (fr.bp(nz.next()) + t) * amp * g;
      }
    }
    fadeIn(bl, n, 240); fadeIn(br, n, 240); fadeOut(bl, n, 360); fadeOut(br, n, 360);
    mixStereo(ctx, bl, br, n, ev.i0, 1, ev.pan);
  } };
}
/** Impact: sub boom + a burst of noise closing down, stereo. p: { f, decay, noise, len, gain }. */
export function impact(p = {}) {
  const o = { f: 42, decay: 0.55, noise: 0.7, len: 2.6, gain: 1, ...p };
  return { render(ctx, ev) {
    const n = Math.floor(o.len * SR), bl = new Float32Array(n), br = new Float32Array(n), nz = ctx.noise, fl = new SVF(), fr = new SVF();
    const g = velGain(ev.vel) * o.gain;
    let ph = 0;
    for (let i = 0; i < n; i += CR) {
      const t = i / SR, fc = 180 + 7000 * Math.exp(-t / 0.35), m = Math.min(CR, n - i);
      fl.set(fc, 0.8); fr.set(fc * 0.94, 0.8);
      for (let j = 0; j < m; j++) {
        const tt = (i + j) / SR;
        ph += (o.f + 90 * Math.exp(-tt / 0.06)) / SR;
        const s = Math.tanh(Math.sin(TAU * ph) * Math.exp(-tt / o.decay) * 1.5) * 0.7, ne = o.noise * Math.exp(-tt / 0.7);
        bl[i + j] = (s + fl.lp(nz.next()) * ne) * g; br[i + j] = (s + fr.lp(nz.next()) * ne) * g;
      }
    }
    fadeOut(bl, n, 4800); fadeOut(br, n, 4800);
    mixStereo(ctx, bl, br, n, ev.i0, 1, ev.pan);
  } };
}
/**
 * Play any instrument backwards (reverse crash, reverse pluck, reverse swell): the sound grows for ev.dur and is cut
 * there, so put the event `dur` before the beat it should lead into.
 */
export function reverse(inst) {
  return { render(ctx, ev) {
    const n = Math.max(960, Math.floor(ev.dur * SR));
    const sub = { L: new Float32Array(n), R: new Float32Array(n), lo: n, hi: 0, noise: ctx.noise, cut: () => 0, beatAt: ctx.beatAt };
    inst.render(sub, { ...ev, i0: 0, pan: 0 });
    sub.L.reverse(); sub.R.reverse();
    fadeIn(sub.L, n, 480); fadeIn(sub.R, n, 480); fadeOut(sub.L, n, 240); fadeOut(sub.R, n, 240);
    mixStereo(ctx, sub.L, sub.R, n, ev.i0, 1, ev.pan);
  } };
}
