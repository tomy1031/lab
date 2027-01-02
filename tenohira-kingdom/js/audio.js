// てのひら王国 — procedural audio (Web Audio only: no files, no dependencies)
//
//   const audio = createAudio();
//   addEventListener('pointerdown', () => audio.resume());      // needs a user gesture
//   audio.setDay(t01); audio.setMood('quake'); audio.sfx.place();
//
// Nothing is created (no AudioContext) until resume() is called.
// Signal flow:
//   music voices → pan L/C/R → lowpass(day) → duck(mood) → gain(on/off) ┐
//   ambience (wind, birds, crickets) ───────────────────────────────────┼→ mix → 24 Hz highpass → compressor → soft-clip → mute → out
//   sfx ────────────────────────────────────────────────────────────────┘        (+ small procedural convolver reverb)

const MAJ = [0, 2, 4, 5, 7, 9, 11];
const PENT = [0, 2, 4, 7, 9];
const KEYS = [0, 2, 5, -3, -2];                      // C D F A Bb — changed only after a quiet section
const PROG_DAY = [[0, 5, 3, 4], [0, 3, 0, 4], [0, 4, 5, 3], [3, 4, 2, 5], [0, 2, 3, 4], [3, 0, 4, 5], [0, 5, 1, 4], [3, 0, 1, 4]];
const PROG_NIGHT = [[5, 3, 0, 4], [5, 2, 3, 0], [3, 0, 5, 4], [0, 5, 3, 3], [5, 3, 0, 0]];
const PROG_BREATH = [[0, 3, 0, 3], [0, 0, 3, 3], [3, 0, 3, 0], [5, 3, 0, 0]];
const RH = ['x.x.x...', 'x..x..x.', 'x.xx..x.', '..x.x.x.', 'x...x.xx', 'x.x...x.', 'xx.x....', 'x..x.x..', 'x...x...'];
const RH_END = ['x.......', 'x...x...', 'x.x.....', '..x.....'];
const ARP_DAY = ['x.xx.xx.', 'x.x.x.x.', 'x..x..x.', 'xxx.x.x.', '.x.x.xx.'];
const ARP_NIGHT = ['x..x..x.', 'x...x...', 'x.....x.', '..x...x.'];
const ARP_ORDER = [[0, 1, 2, 1], [0, 2, 1, 2], [2, 1, 0, 1], [0, 1, 2, 3], [0, 2, 3, 2]];
const STEPS = [-2, -1, -1, -1, 1, 1, 1, 2, 0];

// FM pluck presets: ratio = modulator/carrier, beta = initial modulation index, it = index decay (s)
const KAL = { ratio: 5.02, beta: 0.8, it: 0.05, att: 0.003, dec: 0.95 };   // kalimba
const KAL_SOFT = { ratio: 5.02, beta: 0.5, it: 0.05, att: 0.004, dec: 1.25 };
const BOX = { ratio: 4.003, beta: 0.6, it: 0.28, att: 0.002, dec: 1.5 };  // music box
const MAR = { ratio: 4.0, beta: 0.6, it: 0.045, att: 0.004, dec: 0.6 };    // soft marimba (bass)
const SPK = { ratio: 4.003, beta: 0.4, it: 0.12, att: 0.001, dec: 0.42 };  // sfx sparkle
const DING = { ratio: 4.003, beta: 0.55, it: 0.2, att: 0.001, dec: 0.7 };  // coin

const K_PAD = 0, K_BASS = 1, K_ARP = 2, K_LEAD = 3, K_BELL = 4, K_SHK = 5, K_DRUM = 6;
const LOOK = 0.35;            // scheduler lookahead (s)
const MAX_VOICES = 48;        // hard cap on simultaneously scheduled voices
const MUSIC_VOICES = 40;      // music stops adding notes above this
const SFX_GAP = 0.04;         // identical sfx closer than this are dropped

// mix levels (tuned by measurement, see report)
const LV = { lead: 0.2, arp: 0.1, bass: 0.12, pad: 0.018, bell: 0.14, shaker: 0.5, drum: 0.22, wind: 0.13, bird: 0.03, cricket: 0.022 };

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const mod = (a, n) => ((a % n) + n) % n;
const fit = (pc, lo) => lo + mod(pc - lo, 12);
const pentOff = pi => 12 * Math.floor(pi / 5) + PENT[mod(pi, 5)];
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rr = (a, b) => a + Math.random() * (b - a);
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function createAudio(opts = {}) {
  const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
  const R = mulberry(opts.seed === undefined ? (Date.now() ^ (Math.random() * 0x7fffffff)) : opts.seed);  // music RNG
  const pick = arr => arr[(R() * arr.length) | 0];

  let ctx = null, dead = !AC;
  let muted = !!opts.muted, musicOn = opts.music !== false;
  let dayT = 0.35, bright = 1, night = 0, dayDirty = true, dayAppliedAt = -1, lastPump = -1;
  let mood = 'calm', moodUntil = Infinity;
  let live = 0, peakLive = 0, started = 0;
  let timer = null;
  const N = {};                 // persistent nodes
  const last = {};              // sfx name → last fire time

  // ───────────────────────── graph
  function build() {
    let c;
    try { c = new AC({ latencyHint: 'interactive' }); } catch { c = new AC(); }
    ctx = c;
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const pan = (p, to) => {
      if (!c.createStereoPanner) return gain(1, to);
      const n = c.createStereoPanner(); n.pan.value = p; n.connect(to); return n;
    };

    // master: mix → compressor → soft clip (hard ceiling ≈ 0.89) → mute → destination
    N.out = gain(muted ? 0 : 1, c.destination);
    N.clip = c.createWaveShaper(); N.clip.curve = softClip(); N.clip.connect(N.out);
    N.comp = c.createDynamicsCompressor();
    N.comp.threshold.value = -10; N.comp.knee.value = 8; N.comp.ratio.value = 6; N.comp.attack.value = 0.004; N.comp.release.value = 0.22;
    N.comp.connect(N.clip);
    N.hp = c.createBiquadFilter(); N.hp.type = 'highpass'; N.hp.frequency.value = 24; N.hp.Q.value = 0.7; N.hp.connect(N.comp);   // DC / sub-sonic blocker
    N.mix = gain(1, N.hp);

    // noise sources + reverb
    N.white = c.createBuffer(1, c.sampleRate, c.sampleRate);
    { const d = N.white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    N.brown = brownBuffer(3);
    N.rev = c.createConvolver(); N.rev.buffer = impulse(1.6);
    N.rev.connect(gain(0.55, N.mix));

    // music bus
    N.mGain = gain(0, N.mix);                                  // on/off + day level (fades in)
    N.mRev = gain(0.3, N.rev); N.mGain.connect(N.mRev);
    N.mDuck = gain(1, N.mGain);                                // mood ducking
    N.mLP = c.createBiquadFilter(); N.mLP.type = 'lowpass'; N.mLP.frequency.value = 4200; N.mLP.Q.value = 0.3; N.mLP.connect(N.mDuck);
    N.mC = gain(1, N.mLP); N.mL = pan(-0.38, N.mLP); N.mR = pan(0.32, N.mLP);
    N.padLP = c.createBiquadFilter(); N.padLP.type = 'lowpass'; N.padLP.frequency.value = 1000; N.padLP.Q.value = 0.2; N.padLP.connect(N.mC);

    // sfx bus (dry + a little reverb; "wet" input gets more)
    N.sfx = gain(0.9, N.mix); N.sfx.connect(gain(0.12, N.rev));
    N.sfxWet = gain(1, N.sfx); N.sfxWet.connect(gain(0.4, N.rev));

    // ambience bus
    N.amb = gain(1, N.mix);
    N.ambL = pan(-0.65, N.amb); N.ambR = pan(0.65, N.amb);
    N.ambRev = gain(0.5, N.rev); N.ambL.connect(N.ambRev); N.ambR.connect(N.ambRev);
    // wind: looping brown noise → bandpass, slowly breathing
    N.windGain = gain(LV.wind * 0.6, N.amb);
    N.windBP = c.createBiquadFilter(); N.windBP.type = 'bandpass'; N.windBP.frequency.value = 420; N.windBP.Q.value = 0.5; N.windBP.connect(N.windGain);
    N.wind = c.createBufferSource(); N.wind.buffer = N.brown; N.wind.loop = true; N.wind.connect(N.windBP); N.wind.start();
    const lfo = (rate, depth, param) => { const o = c.createOscillator(); o.frequency.value = rate; const g = gain(depth); o.connect(g); g.connect(param); o.start(); return o; };
    N.lfo1 = lfo(0.083, LV.wind * 0.3, N.windGain.gain);
    N.lfo2 = lfo(0.19, 140, N.windBP.frequency);
    // crickets: two steady carriers, gated by scheduled automation (no per-chirp nodes)
    N.crGain = gain(0, N.amb);
    N.cr = [0, 1].map(i => {
      const g = gain(0, pan(i ? 0.5 : -0.45, N.crGain));
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = i ? 4150 : 3720; o.connect(g); o.start();
      return { gate: g.gain, next: 0, rate: i ? 0.74 : 0.61 };
    });

    computeDay(); dayDirty = true;
    const now = c.currentTime;
    nextBar = now + 0.35; nextBird = now + rr(2, 5);
    N.mGain.gain.setTargetAtTime(musicLevel(), now + 0.05, 0.7);
  }

  function softClip() {            // linear to ±0.6, then tanh knee; |out| ≤ ~0.89
    const n = 2049, cv = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
      cv[i] = a <= 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
    }
    return cv;
  }
  function brownBuffer(sec) {      // loop-safe brown noise
    const n = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let x = 0, pk = 0;
    for (let i = 0; i < n; i++) { x = (x + (Math.random() * 2 - 1) * 0.02) * 0.998; d[i] = x; }
    const drift = d[n - 1] - d[0];
    for (let i = 0; i < n; i++) { d[i] -= drift * (i / (n - 1)); pk = Math.max(pk, Math.abs(d[i])); }
    for (let i = 0; i < n; i++) d[i] *= 0.9 / pk;
    return b;
  }
  function impulse(sec) {          // small warm room: decaying noise that gets darker along the tail
    const sr = ctx.sampleRate, n = (sr * sec) | 0, b = ctx.createBuffer(2, n, sr), pre = (sr * 0.012) | 0;
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = pre; i < n; i++) {
        const tt = (i - pre) / (n - pre), e = Math.pow(1 - tt, 2) * Math.exp(-3.4 * tt);
        lp += (0.5 - 0.42 * tt) * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * e;
      }
      for (let k = 0; k < 5; k++) { const i = pre + ((sr * (0.008 + 0.011 * k + 0.004 * ch)) | 0); d[i] += (k & 1 ? -0.5 : 0.5) / (k + 1); }
    }
    return b;
  }

  // ───────────────────────── voice primitives (every voice cleans itself up on 'ended')
  function track(src, tail) {
    live++; started++; if (live > peakLive) peakLive = live;
    src.onended = () => { live--; try { tail.disconnect(); } catch { /* already gone */ } };
  }
  function env(dest, t, a, peak, d, hold = 0) {
    const g = ctx.createGain(), p = g.gain; p.value = 0;
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a);
    if (hold) p.setValueAtTime(peak, t + a + hold);
    p.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
    g.connect(dest); return g;
  }
  // oscillator with pitch glide f0→f1 (over gt s) and attack/hold/decay envelope
  function tone(dest, t, type, f0, f1, a, d, vol, gt, hold = 0) {
    const end = t + a + hold + d + 0.03, g = env(dest, t, a, vol, d, hold), o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + (gt || a + hold + d));
    o.connect(g); o.start(t); o.stop(end); track(o, g);
    return o;
  }
  // filtered noise burst
  function burst(dest, t, ftype, freq, q, a, d, vol, f1, brown, hold = 0) {
    const end = t + a + hold + d + 0.03, g = env(dest, t, a, vol, d, hold), f = ctx.createBiquadFilter(), s = ctx.createBufferSource();
    f.type = ftype; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + a + hold + d);
    s.buffer = brown ? N.brown : N.white; s.loop = true;
    s.connect(f); f.connect(g); s.start(t, Math.random() * 0.9); s.stop(end); track(s, g);
    return f;
  }
  // LFO onto an AudioParam (vibrato / wobble); dies with the voice it modulates
  function wobble(param, t, end, rate, d0, d1) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = rate; lg.gain.setValueAtTime(d0, t); lg.gain.linearRampToValueAtTime(d1, end);
    l.connect(lg); lg.connect(param); l.start(t); l.stop(end + 0.02);
    l.onended = () => { try { lg.disconnect(); } catch { /* gone */ } };
  }
  // 2-operator FM pluck: kalimba / music box / marimba depending on preset
  function pluck(dest, t, f, vel, P) {
    const end = t + P.att + P.dec + 0.03, g = env(dest, t, P.att, vel, P.dec);
    const car = ctx.createOscillator(), mo = ctx.createOscillator(), mg = ctx.createGain();
    const dev = P.beta * Math.min(1, 650 / f) * f * P.ratio;       // high notes get a gentler attack
    car.frequency.value = f; mo.frequency.value = f * P.ratio;
    mg.gain.setValueAtTime(dev, t); mg.gain.exponentialRampToValueAtTime(dev * 0.02 + 0.01, t + P.it);
    mo.connect(mg); mg.connect(car.frequency); car.connect(g);
    car.start(t); mo.start(t); car.stop(end); mo.stop(end); track(car, g);
  }
  function pad(t, dur, midis, vel) {
    const end = t + dur + 1.1, g = ctx.createGain(), p = g.gain; p.value = 0;
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(vel, t + 0.7); p.setValueAtTime(vel, t + dur - 0.1); p.linearRampToValueAtTime(0, t + dur + 1.05);
    g.connect(N.padLP);
    let o;
    for (let i = 0; i < midis.length; i++) {
      o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(midis[i]); o.detune.value = (i - 1) * 5;
      o.connect(g); o.start(t); o.stop(end);
    }
    track(o, g);
  }
  // toy trumpet: saw → lowpass with a quick "wah" → envelope
  function brass(dest, t, f, dur, vol) {
    const end = t + dur + 0.12, g = ctx.createGain(), p = g.gain, lp = ctx.createBiquadFilter(), o = ctx.createOscillator();
    p.value = 0; p.setValueAtTime(0, t); p.linearRampToValueAtTime(vol, t + 0.018); p.linearRampToValueAtTime(vol * 0.85, t + dur); p.linearRampToValueAtTime(0, t + dur + 0.09);
    lp.type = 'lowpass'; lp.Q.value = 2.2; lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.linearRampToValueAtTime(Math.min(4200, f * 3.4), t + 0.03); lp.frequency.setTargetAtTime(Math.min(3000, f * 2.2), t + 0.03, 0.06);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.025);
    if (dur > 0.3) wobble(o.frequency, t + 0.15, end, 6.2, 0, f * 0.008);
    o.connect(lp); lp.connect(g); g.connect(dest); o.start(t); o.stop(end); track(o, g);
  }

  // ───────────────────────── generative music
  const queue = [];
  const sec = { n: 0, type: '', prog: PROG_DAY[0], mel: false, arp: null, order: ARP_ORDER[0], rhA: RH[0], rhB: RH[1], rhEnd: RH_END[0], stA: [], stB: [], lead: 0, lo: 2, hi: 10, theme: null };
  let bar = 0, nextBar = 0, key = 0, mi = 6, tempo = 90, nextBird = 0;

  function wpick(w) { let s = 0; for (const e of w) s += e[1]; let x = R() * s; for (const e of w) { x -= e[1]; if (x < 0) return e[0]; } return w[0][0]; }
  function steps() { const a = []; for (let i = 0; i < 8; i++) a.push(pick(STEPS)); return a; }
  function snap(pi, pcs) {         // nearest pentatonic note that is a chord tone
    for (const d of [0, 1, -1, 2, -2]) if (pcs.includes(PENT[mod(pi + d, 5)])) return pi + d;
    return pi;
  }
  function newSection() {
    const fest = mood === 'festival', prev = sec.type;
    let type = 'arp';
    if (fest) type = 'full';
    else if (sec.n > 0) {
      const w = bright > 0.5 ? [['full', 3], ['duet', 3], ['arp', 2], ['breath', 2]] : [['full', 1], ['duet', 3], ['arp', 2], ['breath', 4]];
      for (let i = 0; i < 4 && (type = wpick(w)) === prev; i++);
    }
    if (prev === 'breath' && R() < 0.6) { let k; do k = pick(KEYS); while (k === key); key = k; }
    sec.n++; sec.type = type;
    sec.prog = pick(type === 'breath' ? PROG_BREATH : (bright < 0.35 && !fest ? PROG_NIGHT : PROG_DAY));
    sec.mel = type === 'full' || type === 'duet';
    sec.arp = type === 'full' || type === 'arp' ? pick(bright < 0.35 && !fest ? ARP_NIGHT : ARP_DAY) : null;
    sec.order = pick(ARP_ORDER);
    if (sec.theme && R() < 0.45) { sec.rhA = sec.theme.rh; sec.stA = sec.theme.st; }       // the tune comes back
    else { sec.rhA = pick(RH); sec.stA = steps(); if (!sec.theme || R() < 0.3) sec.theme = { rh: sec.rhA, st: sec.stA }; }
    sec.rhB = pick(RH); sec.stB = steps(); sec.rhEnd = pick(RH_END);
    sec.lead = R() < (bright < 0.35 ? 0.3 : 0.6) ? 1 : 0;                                   // 1 = music box, 0 = kalimba
    const loM = bright < 0.35 ? 60 : 64, hiM = bright < 0.35 ? 79 : 86;
    sec.lo = -5; while (60 + key + pentOff(sec.lo) < loM) sec.lo++;
    sec.hi = 16; while (60 + key + pentOff(sec.hi) > hiM) sec.hi--;
    mi = Math.round((sec.lo + sec.hi) / 2);
  }
  function push(t, k, f, v, d, n) { queue.push({ t, k, f, v, d, n }); }

  function genBar() {
    if (bar % 8 === 0) newSection();
    const pb = bar % 4, fest = mood === 'festival', dark = bright < 0.35 && !fest;
    tempo = 78 + 14 * bright + (fest ? 12 : 0);
    const e8 = 30 / tempo, dur = e8 * 8, t0 = nextBar, from = queue.length;
    const deg = sec.prog[pb];
    const pcs = [MAJ[deg], MAJ[(deg + 2) % 7], MAJ[(deg + 4) % 7]];       // relative to key
    const at = s => t0 + s * e8 + (s & 1 ? e8 * 0.1 : 0) + (R() - 0.5) * 0.012;   // light swing + humanise
    const breath = sec.type === 'breath';

    push(t0, K_PAD, 0, breath || dark ? 1.25 : 1, dur, [fit(key + pcs[0], 52), fit(key + pcs[1], 52), fit(key + pcs[2], 52)]);

    // bass (soft marimba)
    const rootF = mtof(fit(key + pcs[0], 43));
    if (!breath || pb === 0) push(at(0), K_BASS, rootF, breath ? 0.6 : 1);
    if (!breath) {
      const r = R();
      if (r < 0.45) push(at(4), K_BASS, mtof(fit(key + pcs[2], 46)), 0.7);
      else if (r < 0.7 && !dark) { push(at(3), K_BASS, rootF, 0.55); push(at(6), K_BASS, mtof(fit(key + pcs[2], 46)), 0.6); }
    }

    // broken-chord kalimba
    if (sec.arp) {
      const r0 = fit(key + pcs[0], 58), notes = [r0, r0 + mod(pcs[1] - pcs[0], 12), r0 + mod(pcs[2] - pcs[0], 12), r0 + 12];
      let n = 0;
      for (let s = 0; s < 8; s++) {
        if (sec.arp[s] !== 'x' || R() < 0.12) continue;
        push(at(s), K_ARP, mtof(notes[sec.order[n++ % sec.order.length]]), s === 0 ? 0.9 : (s & 1 ? 0.6 : 0.75));
      }
    }

    // melody: A / B / A' / cadence, pentatonic walk anchored to chord tones
    if (sec.mel) {
      const rh = pb === 3 ? sec.rhEnd : (pb === 1 ? sec.rhB : sec.rhA), st = pb === 1 ? sec.stB : sec.stA;
      const drop = dark ? 0.3 : (fest ? 0 : 0.1);
      let first = true;
      for (let s = 0; s < 8; s++) {
        if (rh[s] !== 'x') continue;
        if (first) { mi = snap(mi + (pb === 2 ? pick([0, 1, -1]) : 0), pcs); first = false; }
        else {
          if (R() < drop) continue;
          mi += (pb === 2 && s > 4) ? -st[s] : st[s];
          if (pb === 3) mi = snap(mi, pcs);
        }
        if (mi > sec.hi) mi = sec.hi - 1; if (mi < sec.lo) mi = sec.lo + 1;
        push(at(s), K_LEAD, mtof(60 + key + pentOff(mi)), s === 0 ? 0.95 : (s & 1 ? 0.62 : 0.8), 0, sec.lead);
      }
    }

    // quiet sections: a couple of lonely music-box notes
    if (breath) {
      if (R() < 0.75) push(at(0), K_BELL, mtof(fit(key + pick(pcs), 72)), 0.8, 0, bar & 1);
      if (R() < 0.45) push(at(pick([3, 4, 5])), K_BELL, mtof(fit(key + pick(pcs), 72)), 0.55, 0, (bar + 1) & 1);
    }

    // festival percussion (only sounds while the mood is 'festival' at play time)
    for (let s = 0; s < 8; s++) push(at(s), K_SHK, 0, s & 1 ? 0.55 : (s === 2 || s === 6 ? 1 : 0.3));
    push(at(0), K_DRUM, 0, 1); push(at(4), K_DRUM, 0, 0.8);

    // keep the queue time-ordered (only the bar just generated needs sorting)
    const tail = queue.splice(from).sort((a, b) => a.t - b.t);
    for (const e of tail) queue.push(e);
    bar++; nextBar = t0 + dur;
  }

  function play(ev, now) {
    const k = ev.k, quake = mood === 'quake', fest = mood === 'festival';
    let t = ev.t;
    if (k === K_PAD) {
      if (t < now) { if (t < now - 1) return; t = now; }
      return pad(t, ev.d, ev.n, LV.pad * ev.v);
    }
    if (t < now - 0.03 || live > MUSIC_VOICES) return;      // late (throttled tab) or overloaded → skip
    if (t < now) t = now;
    if (k === K_BASS) return pluck(N.mC, t, ev.f, LV.bass * ev.v, MAR);
    if (quake) return;                                        // hold your breath during the quake
    if (k === K_ARP) return pluck(N.mL, t, ev.f, LV.arp * ev.v, bright < 0.35 ? KAL_SOFT : KAL);
    if (k === K_LEAD) {
      pluck(N.mR, t, ev.f, LV.lead * ev.v * (ev.n ? 0.85 : 1), ev.n ? BOX : KAL);
      if (fest && ev.f < 700) pluck(N.mL, t + 0.01, ev.f * 2, LV.lead * ev.v * 0.3, BOX);
      return;
    }
    if (k === K_BELL) return pluck(ev.n ? N.mL : N.mR, t, ev.f, LV.bell * ev.v, BOX);
    if (!fest) return;
    if (k === K_SHK) return burst(N.mR, t, 'highpass', 6500, 0.7, 0.002, ev.v > 0.9 ? 0.07 : 0.03, LV.shaker * 0.16 * ev.v);
    if (k === K_DRUM) return tone(N.mC, t, 'sine', 135, 70, 0.003, 0.16, LV.drum * ev.v, 0.08);
  }

  // ───────────────────────── ambience
  function bird(t) {
    const dest = Math.random() < 0.5 ? N.ambL : N.ambR, base = rr(2300, 4100), vol = LV.bird * rr(0.5, 1);
    const trill = Math.random() < 0.3, n = trill ? 4 + ((Math.random() * 4) | 0) : 2 + ((Math.random() * 3) | 0);
    const g = ctx.createGain(), p = g.gain, o = ctx.createOscillator(), fq = o.frequency; p.value = 0; o.type = 'sine';
    let tt = t;
    for (let i = 0; i < n; i++) {
      const len = trill ? 0.035 : rr(0.05, 0.09), f0 = trill ? base : base * rr(0.9, 1.25), f1 = trill ? base * 1.12 : base * rr(0.75, 1.4);
      p.setValueAtTime(0, tt); p.linearRampToValueAtTime(vol, tt + len * 0.25); p.linearRampToValueAtTime(0, tt + len);
      fq.setValueAtTime(f0, tt); fq.exponentialRampToValueAtTime(f1, tt + len);
      tt += len + (trill ? 0.02 : rr(0.02, 0.07));
    }
    g.connect(dest); o.connect(g); o.start(t); o.stop(tt + 0.02); track(o, g);
  }
  function cricket(c, now) {
    if (c.next < now) c.next = now + rr(0.05, 0.6);
    while (c.next < now + LOOK) {
      let t = c.next; const a = rr(0.6, 1);
      for (let i = 0; i < 3; i++) { c.gate.setValueAtTime(0, t); c.gate.linearRampToValueAtTime(a, t + 0.006); c.gate.linearRampToValueAtTime(0, t + 0.022); t += 0.034; }
      c.next += c.rate * rr(0.93, 1.07) + (Math.random() < 0.08 ? rr(1.2, 3.5) : 0);       // occasional pause
    }
  }

  // ───────────────────────── scheduler (driven by a timer, and opportunistically by setDay)
  function pump() {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime; lastPump = now;
    if (mood !== 'calm' && now > moodUntil) setMood('calm');
    if (now - dayAppliedAt > 0.25) applyDay(now);
    if (musicOn) {
      if (nextBar < now - 0.5) { queue.length = 0; nextBar = now + 0.15; }        // fell far behind → restart cleanly
      let guard = 0;
      while (nextBar < now + LOOK + 0.05 && guard++ < 3) genBar();
      while (queue.length && queue[0].t < now + LOOK) play(queue.shift(), now);
    }
    if (now >= nextBird) {
      const act = 1 - night;
      if (act > 0.25 && live < MUSIC_VOICES && Math.random() < act) bird(now + 0.05);
      nextBird = now + rr(3.5, 10) * (dayT < 0.22 ? 0.6 : 1);                      // dawn chorus is a bit busier
    }
    if (night > 0.04) { cricket(N.cr[0], now); cricket(N.cr[1], now); }
  }

  function computeDay() {
    const n = sstep(0.8, 0.94, dayT), b = (1 - n) * (1 - 0.4 * (1 - sstep(0, 0.2, dayT)));
    if (Math.abs(b - bright) > 0.004 || Math.abs(n - night) > 0.004) dayDirty = true;
    bright = b; night = n;
  }
  const musicLevel = () => (musicOn ? 0.76 + 0.24 * bright : 0);
  function applyDay(now) {
    computeDay(); dayAppliedAt = now;
    if (!dayDirty) return;
    dayDirty = false;
    N.mLP.frequency.setTargetAtTime(mood === 'quake' ? 650 : 1300 * Math.pow(4, bright), now, 0.9);       // 1.3 kHz night … 5.2 kHz noon
    N.padLP.frequency.setTargetAtTime(650 + 450 * bright, now, 0.9);
    N.mGain.gain.setTargetAtTime(musicLevel(), now, 0.5);
    N.crGain.gain.setTargetAtTime(LV.cricket * night, now, 1.5);
    N.windBP.frequency.setTargetAtTime(340 + 120 * bright, now, 2);
  }

  // ───────────────────────── public controls
  function resume() {
    if (dead) return false;
    if (!ctx) { try { build(); } catch { ctx = null; dead = true; return false; } }
    if (ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ } }
    if (timer === null) timer = setInterval(pump, 90);
    return true;
  }
  function suspend() {
    if (timer !== null) { clearInterval(timer); timer = null; }
    if (ctx && ctx.state === 'running') { try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ } }
  }
  function setMuted(m) {
    muted = !!m;
    if (!ctx) return;
    const p = N.out.gain, now = ctx.currentTime;
    p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.linearRampToValueAtTime(muted ? 0 : 1, now + 0.1);
  }
  function setMusic(on) {
    on = !!on;
    if (on === musicOn) return;
    musicOn = on;
    if (!ctx) return;
    const now = ctx.currentTime;
    queue.length = 0;
    if (on) nextBar = now + 0.2;
    N.mGain.gain.setTargetAtTime(musicLevel(), now, on ? 0.4 : 0.12);
  }
  function setDay(t) {
    t = +t; dayT = t >= 0 ? (t <= 1 ? t : 1) : 0;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - lastPump > 0.06) pump();          // keeps the music scheduled even if timers are throttled
  }
  function setMood(m, seconds) {
    if (m !== 'quake' && m !== 'festival') m = 'calm';
    if (!ctx || ctx.state !== 'running') { if (m === 'calm') mood = m; return; }
    const now = ctx.currentTime, hold = seconds > 0 ? seconds : (m === 'quake' ? 5 : 10);
    if (m === mood) { if (m !== 'calm') moodUntil = Math.max(moodUntil, now + hold); return; }
    mood = m; dayDirty = true; dayAppliedAt = -1;
    if (m === 'calm') { moodUntil = Infinity; N.mDuck.gain.setTargetAtTime(1, now, 0.5); return; }
    moodUntil = now + hold;
    if (m === 'quake') {
      N.mDuck.gain.setTargetAtTime(0.3, now, 0.07);
      if (!muted && live < MAX_VOICES) {         // low tension bed under the ducked music
        const len = Math.max(2.5, Math.min(hold, 8)), f = burst(N.amb, now, 'lowpass', 120, 0.7, 0.5, 1.6, 0.55, 70, true, len - 2.1);
        wobble(f.frequency, now, now + len, 5.5, 25, 5);
        tone(N.amb, now, 'sine', 49, 41, 0.6, 1.6, 0.16, len, len - 2.2);
      }
    } else N.mDuck.gain.setTargetAtTime(1.12, now, 0.3);
  }

  // ───────────────────────── sound effects  (t = start time, v = ±4% pitch variation)
  const D = () => N.sfx, W = () => N.sfxWet;
  const FX = {
    grab(t, v) {                 // springy "boing" pluck
      const o = tone(D(), t, 'triangle', 300 * v, 540 * v, 0.004, 0.26, 0.3, 0.07);
      wobble(o.frequency, t, t + 0.28, 23, 70, 0);
      tone(D(), t, 'sine', 1500 * v, 900 * v, 0.001, 0.03, 0.08);
    },
    place(t, v) {                // soft thump + wooden knock + sparkle
      tone(D(), t, 'sine', 165 * v, 62, 0.003, 0.15, 0.36, 0.1);
      burst(D(), t, 'bandpass', 950 * v, 3, 0.001, 0.05, 0.7);
      tone(D(), t, 'sine', 640 * v, 520 * v, 0.001, 0.06, 0.11);
      const base = 84 + [0, 2, -3][(Math.random() * 3) | 0];
      [0, 4, 7].forEach((s, i) => pluck(W(), t + 0.07 + i * 0.055, mtof(base + s) * v, 0.085, SPK));
    },
    bad(t, v) {                  // muted "bonk-bonk"
      for (let i = 0; i < 2; i++) {
        const tt = t + i * 0.13, f = (i ? 150 : 185) * v;
        tone(D(), tt, 'triangle', f * 1.18, f, 0.004, 0.12, 0.36, 0.04);
        burst(D(), tt, 'lowpass', 420, 0.7, 0.002, 0.04, 0.42);
      }
    },
    pop(t, v) {                  // bubble pop
      tone(D(), t, 'sine', 380 * v, 1500 * v, 0.002, 0.07, 0.34, 0.05);
      burst(D(), t + 0.045, 'highpass', 3000, 0.7, 0.001, 0.015, 0.12);
    },
    yelp(t, v) {                 // comical slide whistle up
      const o = tone(D(), t, 'sine', 520 * v, 1650 * v, 0.012, 0.1, 0.22, 0.2, 0.13);
      wobble(o.frequency, t + 0.1, t + 0.28, 13, 0, 45);
      tone(D(), t, 'triangle', 1040 * v, 3300 * v, 0.012, 0.1, 0.03, 0.2, 0.1);
      burst(D(), t, 'bandpass', 1200, 2, 0.01, 0.2, 0.25, 3200);
    },
    quake(t) {                   // ~2.8 s low rumble + rattles
      const len = 2.8, n = 48, cv = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = i / (n - 1); cv[i] = 0.6 * Math.min(1, x * 9) * Math.pow(1 - x, 1.3) * (0.7 + 0.3 * Math.random()); }
      cv[n - 1] = 0;
      const g = ctx.createGain(); g.gain.value = 0; g.gain.setValueCurveAtTime(cv, t, len); g.connect(D());
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170; lp.Q.value = 0.8;
      const nz = ctx.createGain(); nz.gain.value = 1.5; lp.connect(nz); nz.connect(g);
      const s = ctx.createBufferSource(); s.buffer = N.brown; s.loop = true; s.connect(lp); s.start(t, Math.random() * 2); s.stop(t + len + 0.05);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 330; bp.Q.value = 1;
      const s2 = ctx.createBufferSource(); s2.buffer = N.white; s2.loop = true; const g2 = ctx.createGain(); g2.gain.value = 0.5;
      s2.connect(bp); bp.connect(g2); g2.connect(g); s2.start(t); s2.stop(t + len + 0.05);
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(52, t); o.frequency.linearRampToValueAtTime(40, t + len);
      og.gain.value = 0.5; o.connect(og); og.connect(g); o.start(t); o.stop(t + len + 0.05);
      wobble(o.frequency, t, t + len, 6.5, 6, 2);
      track(s, g);
      for (let i = 0; i < 5; i++) burst(D(), t + rr(0.15, 2.1), 'bandpass', rr(450, 1100), 4, 0.001, 0.05, 0.45);
    },
    fanfare(t, v) {              // toy-trumpet flourish with bells
      const k = v > 1 ? 1 : 0.891;                               // C or Bb, so repeats differ
      [[0, 72, 0.09], [0.11, 76, 0.09], [0.22, 79, 0.09], [0.33, 84, 0.19], [0.55, 79, 0.08], [0.66, 84, 0.5]].forEach(n => brass(D(), t + n[0], mtof(n[1]) * k, n[2], 0.13));
      brass(D(), t + 0.66, mtof(76) * k, 0.5, 0.07); brass(D(), t + 0.66, mtof(67) * k, 0.5, 0.06);
      pluck(W(), t + 0.33, mtof(91) * k, 0.06, DING); pluck(W(), t + 0.66, mtof(96) * k, 0.07, DING); pluck(W(), t + 0.78, mtof(88) * k, 0.05, DING);
    },
    fox(t, v) {                  // sneaky pizzicato pair
      [[0, 63], [0.17, 57]].forEach(n => {
        const f = mtof(n[1]) * v, tt = t + n[0];
        tone(D(), tt, 'triangle', f * 1.03, f, 0.003, 0.17, 0.34, 0.03);
        tone(D(), tt, 'sine', f * 2, f * 2, 0.002, 0.06, 0.08);
        burst(D(), tt, 'bandpass', f * 4, 2, 0.001, 0.02, 0.5);
      });
    },
    fix(t, v) {                  // hammer tap
      burst(D(), t, 'highpass', 2500, 0.7, 0.001, 0.02, 0.2);
      tone(D(), t, 'sine', 2100 * v, 0, 0.001, 0.08, 0.08);
      tone(D(), t, 'sine', 3150 * v, 0, 0.001, 0.05, 0.04);
      tone(D(), t, 'triangle', 300 * v, 190 * v, 0.002, 0.07, 0.27, 0.05);
    },
    chop(t, v) {                 // short wood chop
      burst(D(), t, 'bandpass', 620 * v, 1.2, 0.001, 0.06, 0.75);
      burst(D(), t, 'highpass', 4000, 0.7, 0.001, 0.012, 0.16);
      tone(D(), t, 'sine', 210 * v, 95, 0.002, 0.1, 0.3, 0.07);
      tone(D(), t + 0.01, 'triangle', 480 * v, 380 * v, 0.001, 0.04, 0.1);
    },
    coin(t, v) {                 // bright ding pair
      pluck(W(), t, 988 * v, 0.17, DING); pluck(W(), t + 0.075, 1319 * v, 0.19, DING);
    },
    wake(t, v) {                 // cartoon "boing!?"
      const o = tone(D(), t, 'triangle', 240 * v, 640 * v, 0.005, 0.14, 0.3, 0.22, 0.12);
      wobble(o.frequency, t, t + 0.3, 17, 48, 8);
      tone(D(), t + 0.3, 'sine', 950 * v, 1400 * v, 0.004, 0.12, 0.17, 0.09);
    },
    sheep(t, v) {                // short "baa"
      const len = 0.42, f = 290 * v, g = env(D(), t, 0.03, 0.5, 0.14, len - 0.17), o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.1, t + 0.08); o.frequency.linearRampToValueAtTime(f * 0.86, t + len);
      [[850, 5, 1], [1500, 6, 0.7], [2700, 6, 0.25]].forEach(F => {
        const bp = ctx.createBiquadFilter(), bg = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = F[0] * v; bp.Q.value = F[1]; bg.gain.value = F[2];
        o.connect(bp); bp.connect(bg); bg.connect(g);
      });
      wobble(o.frequency, t, t + len, 12.5, 6, 20);      // the bleat
      wobble(g.gain, t + 0.05, t + len, 12.5, 0.05, 0.16);
      o.start(t); o.stop(t + len + 0.03); track(o, g);
    },
    ui(t, v) {                   // soft tick
      tone(D(), t, 'sine', 1900 * v, 1300 * v, 0.001, 0.025, 0.12, 0.02);
      burst(D(), t, 'bandpass', 3200, 1.5, 0.001, 0.012, 0.3);
    },
    firework(t, v) {             // whistle up, pop, crackle
      const o = tone(D(), t, 'sine', 800 * v, 2300 * v, 0.03, 0.1, 0.07, 0.45, 0.35);
      wobble(o.frequency, t, t + 0.5, 28, 25, 60);
      const tb = t + 0.5;
      burst(D(), tb, 'lowpass', 5200, 0.5, 0.002, 0.6, 0.22, 380);
      tone(D(), tb, 'sine', 130, 45, 0.003, 0.3, 0.34, 0.2);
      for (let i = 0; i < 7; i++) burst(W(), tb + 0.1 + Math.random() * 0.6, 'highpass', rr(4500, 7000), 0.7, 0.001, 0.02, 0.1);
    },
    rise(t) {                    // the land comes up: a deep swell with a hopeful chord on top
      const f = burst(D(), t, 'lowpass', 90, 0.8, 0.5, 1.9, 0.9, 420);
      wobble(f.frequency, t, t + 2.2, 7, 40, 10);
      tone(D(), t, 'triangle', 46, 74, 0.4, 1.4, 0.4, 2.0, 0.6);
      [48, 55, 60, 64, 67, 72].forEach((n, i) => pluck(W(), t + 1.0 + i * 0.11, mtof(n + 12), 0.08, DING));
    },
    wave(t) {                    // a wall of water rolls in and breaks
      burst(D(), t, 'bandpass', 220, 0.6, 1.6, 1.3, 0.75, 900);
      burst(D(), t + 2.5, 'lowpass', 5200, 0.5, 0.05, 1.9, 0.62, 340);
      burst(W(), t + 2.6, 'highpass', 2600, 0.6, 0.08, 1.6, 0.16);
    },
    boom(t) {                    // the meteor lands
      tone(D(), t, 'sine', 120, 28, 0.003, 1.5, 0.75, 0.5);
      burst(D(), t, 'lowpass', 1800, 0.6, 0.002, 1.6, 0.8, 70);
      for (let i = 0; i < 6; i++) burst(D(), t + rr(0.2, 1.4), 'bandpass', rr(400, 1500), 3, 0.001, 0.05, 0.3);
    },
    roar(t, v) {                 // りゅう
      const o = tone(D(), t, 'sawtooth', 92 * v, 58, 0.12, 1.1, 0.2, 1.2, 0.35);
      wobble(o.frequency, t, t + 1.4, 24, 14, 6);
      const f = burst(D(), t, 'bandpass', 420, 1.1, 0.1, 1.3, 0.6, 180);
      wobble(f.frequency, t, t + 1.4, 19, 120, 40);
    },
    whale(t, v) {                // 空とぶ くじら sings
      [[0, 196, 294, 1.3], [1.25, 294, 247, 0.9], [2.1, 247, 370, 1.4]].forEach(([d, a, b, l]) => {
        const o = tone(W(), t + d, 'sine', a * v, b * v, 0.25, l * 0.6, 0.17, l, l * 0.7);
        wobble(o.frequency, t + d, t + d + l, 5, 5, 9);
        tone(W(), t + d, 'sine', a * 2 * v, b * 2 * v, 0.3, l * 0.5, 0.035, l, l * 0.7);
      });
    },
    magic(t, v) {                // a rising shimmer
      [0, 4, 7, 11, 12, 16, 19, 24].forEach((n, i) => pluck(W(), t + i * 0.06, mtof(72 + n) * v, 0.09, DING));
    },
    lantern(t, v) {              // one soft bell for each lantern
      const n = [0, 2, 4, 7, 9, 12, 14, 16][(Math.random() * 8) | 0];
      pluck(W(), t, mtof(67 + n), 0.11, DING); pluck(W(), t + 0.02, mtof(55 + n), 0.05, DING);
    },
    drop(t, v) {                 // soft landing thud
      tone(D(), t, 'sine', 150 * v, 55, 0.004, 0.16, 0.38, 0.1);
      burst(D(), t, 'lowpass', 500, 0.7, 0.003, 0.07, 0.38);
    },
  };
  const sfx = {};
  for (const name of Object.keys(FX)) {
    sfx[name] = () => {
      if (!ctx || muted || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        if (now - (last[name] || -1) < SFX_GAP || live > MAX_VOICES) return;
        last[name] = now;
        FX[name](now + 0.004, 1 + (Math.random() * 2 - 1) * 0.04);
      } catch { /* sound must never break the game */ }
    };
  }

  return {
    resume, suspend, setMuted, setMusic, setDay, setMood, sfx,
    get muted() { return muted; },
    get music() { return musicOn; },
    get context() { return ctx; },             // null until resume()
    get output() { return ctx ? N.out : null; }, // final node before destination (for meters / recording)
    stats() { return { state: ctx ? ctx.state : 'none', live, peakLive, started, queued: queue.length, bar, section: sec.type, tempo, bright, night, mood }; },
  };
}
