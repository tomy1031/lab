// js/audio/sfx.js — synthesized effects: footsteps per surface, swings, hits, telegraph risers, hurt, tools (§9) (OPUS-B)
import { midi } from './synth.js';

// footstep color per surface: [filter type, center Hz, Q, gain, length s, extra]
const SURF = {
  grass: ['bandpass', 2600, 0.7, 0.22, 0.09], dirt: ['lowpass', 900, 0.8, 0.3, 0.07], sand: ['bandpass', 3800, 0.6, 0.18, 0.12],
  rock: ['bandpass', 1500, 2.2, 0.28, 0.05], stone: ['bandpass', 1800, 2.6, 0.3, 0.05], snow: ['lowpass', 1500, 0.6, 0.3, 0.14],
  wood: ['bandpass', 600, 3.0, 0.35, 0.07], water: ['bandpass', 1100, 0.9, 0.3, 0.16], ice: ['highpass', 2400, 1.5, 0.22, 0.06],
};
// telegraph risers: each type its own rising shape (heard even when you do not look)
const TELE = {
  thornling: { f0: 700, f1: 1700, type: 'square', g: 0.06 },
  husk: { f0: 160, f1: 420, type: 'sawtooth', g: 0.08 },
  wisp: { f0: 520, f1: 1100, type: 'sine', g: 0.12, wobble: true },
  lurker: { f0: 70, f1: 240, type: 'sawtooth', g: 0.1, rumble: true },
  rimeguard: { f0: 110, f1: 330, type: 'sawtooth', g: 0.1 },
  stillheart: { f0: 90, f1: 360, type: 'sawtooth', g: 0.12 },
  shrine: { f0: 300, f1: 900, type: 'triangle', g: 0.08 },
};

export function createSfx(S, buses) {
  const ac = S.ac;
  const fx = {
    step({ surface = 'grass', strength = 0.6, foot = 'L', running = false, dest }) {
      const s = SURF[surface] || SURF.grass;
      const t = ac.currentTime;
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      let out = dest || buses.sfx;
      if (pan) { pan.pan.value = foot === 'L' ? -0.25 : 0.25; pan.connect(out); out = pan; }
      const len = s[4] * (running ? 0.7 : 1);
      const g = s[3] * (0.6 + 0.6 * strength) * (running ? 1.1 : 1);
      S.burst({ t, dur: len, type: s[0], freq: s[1] * (running ? 1.25 : 1) * (0.9 + Math.random() * 0.2), q: s[2], gain: g, dest: out, buf: surface === 'snow' || surface === 'grass' ? S.pink : S.noise });
      // a low body thump under every step
      S.tone(running ? 95 : 80, { t, decay: 0.07, gain: 0.08 * (0.5 + strength), dest: out, glideTo: 50, glideTime: 0.07 });
      if (surface === 'water') S.burst({ t: t + 0.03, dur: 0.12, type: 'highpass', freq: 3000, q: 0.5, gain: 0.08, dest: out });
    },
    /** 振る音：武器の重さで高さと長さが変わる。鋭い武器は、振りぬきに細い鈴のような余韻が付く */
    swing({ speed = 4, itemId = 'sword', finish = false, dest }) {
      const d = dest || buses.sfx, t = ac.currentTime, k = Math.min(1, Math.max(0, (speed - 3) / 6)), j = 0.92 + Math.random() * 0.16;
      const W = { greatsword: [0.52, 0.34, 1.35], spear: [1.25, 0.15, 0.85], twinblade: [1.5, 0.12, 0.7], torch: [0.7, 0.26, 1.0], lance: [0.8, 0.3, 1.1], boomerang: [0.9, 0.3, 0.8] }[itemId] || [1, 0.21, 1];
      const f = W[0] * j, len = W[1] * (finish ? 1.3 : 1), g = W[2] * (0.75 + 0.35 * k) * (finish ? 1.15 : 1);
      S.burst({ t, dur: len, type: 'bandpass', freq: 420 * f, sweepTo: 2300 * f, q: 1.1, gain: 0.2 * g, dest: d, attack: len * 0.35 });
      S.burst({ t: t + len * 0.25, dur: len * 0.8, type: 'bandpass', freq: 3600 * f, sweepTo: 1300 * f, q: 2.4, gain: 0.1 * g, dest: d, attack: len * 0.2 });
      if (itemId === 'greatsword') S.burst({ t, dur: len * 1.2, type: 'lowpass', freq: 160, sweepTo: 420, q: 0.8, gain: 0.3, dest: d, attack: len * 0.4, buf: S.brown });
      if (itemId === 'torch') S.burst({ t, dur: 0.34, type: 'bandpass', freq: 260, sweepTo: 900, q: 0.7, gain: 0.22, dest: d, attack: 0.08, buf: S.brown });
      if (itemId === 'sword' || itemId === 'twinblade' || itemId === 'greatsword') S.bell(2350 * f, { t: t + len * 0.45, decay: 0.32, gain: 0.012 + 0.012 * k, dest: d, partials: [1, 1.47, 2.09], amps: [1, 0.6, 0.35] });
    },
    /** 当たる音：割れる音・胴に響く音・刃がすべる音を重ねる。続けて当てるほど、上に乗る風鈴の音が一段ずつ上がる */
    hit({ type = 'slash', strong = false, itemId = '', combo = 0, finish = false, killed = false, dest }) {
      const d = dest || buses.sfx, t = ac.currentTime, j = 0.94 + Math.random() * 0.12, big = strong || finish || killed;
      if (type === 'armor') {
        S.bell(1180 * j, { t, decay: 0.4, gain: 0.12, dest: d, partials: [1, 1.52, 2.31, 3.4], amps: [1, 0.7, 0.5, 0.3] });
        S.burst({ t, dur: 0.05, type: 'highpass', freq: 3000, gain: 0.26, dest: d });
        S.tone(150, { t, decay: 0.1, gain: 0.2, dest: d, glideTo: 80, glideTime: 0.08 });
        return;
      }
      const heavy = itemId === 'greatsword' || type === 'blunt';
      S.burst({ t, dur: 0.028, type: 'highpass', freq: 2600, gain: big ? 0.42 : 0.3, dest: d });
      S.tone((heavy ? 118 : 175) * j, { t, decay: heavy ? 0.24 : 0.13, gain: heavy ? 0.5 : 0.3, dest: d, glideTo: heavy ? 38 : 58, glideTime: heavy ? 0.2 : 0.11 });
      S.burst({ t, dur: heavy ? 0.16 : 0.09, type: 'lowpass', freq: heavy ? 900 : 1500, sweepTo: 200, gain: 0.34, dest: d, buf: S.brown });
      if (type !== 'blunt') S.burst({ t: t + 0.012, dur: 0.15, type: 'bandpass', freq: 5200 * j, sweepTo: 1100, q: 1.3, gain: 0.26, dest: d });
      if (big) { S.bell(1760 * j, { t: t + 0.01, decay: 0.55, gain: 0.05, dest: d, partials: [1, 1.5, 2.25, 3.1], amps: [1, 0.6, 0.45, 0.25] }); S.tone(64, { t, decay: 0.42, gain: 0.42, dest: d, glideTo: 30, glideTime: 0.34 }); }
      if (combo > 1) { const N = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88]; S.pluck(midi(N[Math.min(N.length - 1, combo - 2)] + 12), { t: t + 0.015, decay: 0.7, gain: 0.05 + Math.min(0.04, combo * 0.004), dest: d }); }
      if (killed) { S.burst({ t: t + 0.05, dur: 0.6, type: 'bandpass', freq: 700, sweepTo: 5200, q: 0.8, gain: 0.12, dest: d, attack: 0.16, buf: S.pink }); [86, 90, 93].forEach((n, i) => S.pluck(midi(n), { t: t + 0.08 + i * 0.07, decay: 1.2, gain: 0.05, dest: d })); }
    },
    /** 技の音。id ごとに風の形を変える */
    art({ id = 'spin', dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      const gust = (t0, dur, f0, f1, g, q = 0.8) => S.burst({ t: t0, dur, type: 'bandpass', freq: f0, sweepTo: f1, q, gain: g, dest: d, attack: dur * 0.3, buf: S.pink });
      const boom = (t0, g = 0.5) => { S.tone(82, { t: t0, decay: 0.55, gain: g, dest: d, glideTo: 28, glideTime: 0.45 }); S.burst({ t: t0, dur: 0.5, type: 'lowpass', freq: 1100, sweepTo: 120, gain: g * 0.9, dest: d, buf: S.brown }); };
      const chord = (t0, notes, g = 0.05, step = 0.03) => notes.forEach((n, i) => S.pluck(midi(n), { t: t0 + i * step, decay: 1.4, gain: g, dest: d }));
      switch (id) {
        case 'issen':
          S.bell(2637, { t, decay: 1.8, gain: 0.13, dest: d, partials: [1, 1.5, 2.0, 3.02], amps: [1, 0.5, 0.5, 0.2] });
          S.burst({ t: t + 0.02, dur: 0.1, type: 'highpass', freq: 5000, gain: 0.3, dest: d }); gust(t + 0.1, 0.7, 5000, 500, 0.24); boom(t + 0.16, 0.4); break;
        case 'storm':
          boom(t, 0.55); gust(t, 1.6, 240, 3800, 0.34); gust(t + 0.4, 1.3, 1800, 700, 0.18);
          chord(t, [62, 66, 69, 74, 78, 81, 86, 90, 93], 0.075, 0.075); S.tone(midi(38), { t, type: 'triangle', attack: 0.2, decay: 1.7, gain: 0.16, dest: d }); break;
        case 'stormEnd': boom(t, 0.65); gust(t, 0.9, 4200, 260, 0.36); chord(t, [74, 78, 81, 86], 0.08, 0.01); break;
        case 'quake': boom(t, 0.62); for (let i = 0; i < 6; i++) S.burst({ t: t + 0.08 + i * 0.06 + Math.random() * 0.04, dur: 0.07, type: 'bandpass', freq: 300 + Math.random() * 700, q: 2, gain: 0.22 * (1 - i / 7), dest: d, buf: S.brown }); break;
        case 'pierce': gust(t, 0.35, 900, 5200, 0.34, 1.6); S.tone(980, { t, decay: 0.3, gain: 0.06, dest: d, glideTo: 2200, glideTime: 0.2 }); chord(t + 0.05, [81, 88], 0.05); break;
        case 'dance': for (let i = 0; i < 4; i++) gust(t + 0.07 + i * 0.13, 0.22, 900 + i * 260, 3000 + i * 500, 0.2, 1.4); chord(t, [78, 81, 85, 88], 0.04, 0.13); break;
        case 'plunge': S.tone(1500, { t, decay: 0.4, gain: 0.07, dest: d, glideTo: 500, glideTime: 0.35 }); gust(t, 0.4, 3600, 700, 0.24); break;
        case 'flurry': gust(t, 0.5, 300, 2600, 0.24); chord(t, [69, 74, 76, 81], 0.07, 0.045); break;
        case 'swap': S.bell(2093, { t, decay: 0.5, gain: 0.05, dest: d }); gust(t, 0.26, 800, 3000, 0.22); break;
        case 'dash': gust(t, 0.34, 360, 2200, 0.3); break;
        default: gust(t, 0.5, 500, 2800, 0.34); gust(t + 0.12, 0.4, 2600, 900, 0.16); chord(t, [74, 81], 0.045);
      }
    },
    charge({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; S.bell(midi(86), { t, decay: 0.7, gain: 0.09, dest: d }); S.pluck(midi(93), { t: t + 0.04, decay: 0.8, gain: 0.07, dest: d }); },
    artFull({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; [74, 78, 81, 86, 90].forEach((n, i) => S.pluck(midi(n), { t: t + i * 0.06, decay: 1.4, gain: 0.08, dest: d })); S.burst({ t, dur: 0.9, type: 'bandpass', freq: 500, sweepTo: 3600, q: 0.8, gain: 0.12, dest: d, attack: 0.3, buf: S.pink }); },
    grass({ n = 1, dest }) { const t = ac.currentTime; for (let i = 0; i < Math.min(3, n); i++) S.burst({ t: t + i * 0.03, dur: 0.09, type: 'highpass', freq: 2200 + Math.random() * 1600, q: 0.6, gain: 0.09, dest: dest || buses.sfx, buf: S.pink }); },
    sidestep({ dest }) { S.burst({ dur: 0.2, type: 'bandpass', freq: 380, sweepTo: 1500, q: 0.9, gain: 0.2, dest: dest || buses.sfx, attack: 0.05, buf: S.pink }); },
    unsheathe({ itemId = 'sword', dest }) { const d = dest || buses.sfx, t = ac.currentTime, f = { greatsword: 1100, twinblade: 2600, spear: 700 }[itemId] || 1850; S.burst({ t, dur: 0.16, type: 'bandpass', freq: f, sweepTo: f * 2.2, q: 3, gain: 0.14, dest: d, attack: 0.05 }); S.bell(f * 1.5, { t: t + 0.1, decay: 0.6, gain: 0.035, dest: d, partials: [1, 1.47, 2.09], amps: [1, 0.6, 0.35] }); },
    lockOn({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; S.pluck(midi(81), { t, decay: 0.3, gain: 0.07, dest: d }); S.pluck(midi(86), { t: t + 0.05, decay: 0.35, gain: 0.07, dest: d }); },
    seam({ dest }) { S.bell(midi(91), { decay: 0.9, gain: 0.1, dest: dest || buses.sfx }); },
    deflect({ dest }) { S.bell(1568, { decay: 0.5, gain: 0.12, dest: dest || buses.sfx }); S.burst({ dur: 0.05, type: 'highpass', freq: 4000, gain: 0.15, dest: dest || buses.sfx }); },
    block({ parry = false, dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.tone(parry ? 330 : 180, { t, type: 'triangle', decay: 0.2, gain: 0.25, dest: d, glideTo: parry ? 660 : 120, glideTime: 0.12 });
      S.burst({ t, dur: 0.07, type: 'bandpass', freq: 900, q: 1.5, gain: 0.25, dest: d });
      if (parry) { S.bell(1318, { t: t + 0.04, decay: 0.7, gain: 0.12, dest: d }); S.bell(1976, { t: t + 0.1, decay: 0.6, gain: 0.08, dest: d }); }
    },
    telegraph({ type = 'husk', duration = 1, dest }) {
      const p = TELE[type] || TELE.husk, d = dest || buses.sfx, t = ac.currentTime;
      if (!S.take(duration)) return;
      const o = ac.createOscillator();
      o.type = p.type;
      o.frequency.setValueAtTime(p.f0, t);
      o.frequency.exponentialRampToValueAtTime(p.f1, t + duration);
      const f = ac.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.setValueAtTime(p.f0 * 3, t); f.frequency.exponentialRampToValueAtTime(p.f1 * 5, t + duration);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(p.g, t + duration * 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.08);
      o.connect(f); f.connect(g); g.connect(d);
      if (p.wobble) {
        const l = ac.createOscillator(), lg = ac.createGain();
        l.frequency.value = 9; lg.gain.value = p.f0 * 0.08; l.connect(lg); lg.connect(o.frequency);
        l.start(t); l.stop(t + duration + 0.1);
      }
      o.start(t); o.stop(t + duration + 0.1);
      if (p.rumble) S.burst({ t, dur: duration, type: 'lowpass', freq: 220, gain: 0.25, dest: d, buf: S.brown });
    },
    attack({ dest }) { S.burst({ dur: 0.18, type: 'bandpass', freq: 600, sweepTo: 200, q: 1, gain: 0.2, dest: dest || buses.sfx }); },
    hurt({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.tone(110, { t, decay: 0.25, gain: 0.35, dest: d, glideTo: 55, glideTime: 0.2 });
      S.burst({ t, dur: 0.18, type: 'lowpass', freq: 500, gain: 0.3, dest: d, buf: S.brown });
    },
    dodge({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.burst({ t, dur: 0.22, type: 'bandpass', freq: 900, sweepTo: 3000, q: 1.2, gain: 0.12, dest: d, attack: 0.04 });
      S.bell(midi(91), { t: t + 0.06, decay: 0.5, gain: 0.05, dest: d });
    },
    death({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      [76, 72, 69, 64].forEach((n, i) => S.bell(midi(n), { t: t + i * 0.22, decay: 1.4, gain: 0.08, dest: d }));
      S.burst({ t, dur: 2.0, type: 'bandpass', freq: 600, sweepTo: 3000, q: 0.5, gain: 0.12, dest: d, attack: 0.6, buf: S.pink });
    },
    respawn({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; [64, 69, 72, 76].forEach((n, i) => S.pluck(midi(n), { t: t + i * 0.09, gain: 0.12, dest: d })); },
    enemyDeath({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.burst({ t, dur: 0.6, type: 'bandpass', freq: 400, sweepTo: 4000, q: 0.7, gain: 0.18, dest: d, attack: 0.02, buf: S.pink });
      S.bell(midi(84), { t: t + 0.15, decay: 0.9, gain: 0.07, dest: d }); S.bell(midi(91), { t: t + 0.25, decay: 0.9, gain: 0.05, dest: d });
    },
    explosion({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.burst({ t, dur: 0.9, type: 'lowpass', freq: 900, sweepTo: 120, gain: 0.6, dest: d, buf: S.brown });
      S.tone(70, { t, decay: 0.6, gain: 0.4, dest: d, glideTo: 35, glideTime: 0.5 });
    },
    bowDraw({ dest }) { S.burst({ dur: 0.45, type: 'bandpass', freq: 300, sweepTo: 700, q: 6, gain: 0.08, dest: dest || buses.sfx, attack: 0.2 }); },
    bowRelease({ dest }) { const d = dest || buses.sfx; S.tone(220, { type: 'triangle', decay: 0.18, gain: 0.15, dest: d, glideTo: 110, glideTime: 0.15 }); S.burst({ dur: 0.2, type: 'bandpass', freq: 1500, sweepTo: 3500, gain: 0.1, dest: d }); },
    bolt({ dest }) { S.tone(380, { type: 'sine', decay: 0.4, gain: 0.08, dest: dest || buses.sfx, glideTo: 260, glideTime: 0.4 }); },
    fireLit({ dest }) {
      const d = dest || buses.sfx;
      S.burst({ dur: 0.5, type: 'lowpass', freq: 300, sweepTo: 1600, gain: 0.35, dest: d, attack: 0.05, buf: S.brown });
      for (let i = 0; i < 6; i++) S.burst({ t: ac.currentTime + 0.1 + Math.random() * 0.6, dur: 0.02, type: 'highpass', freq: 2500, gain: 0.12, dest: d });
    },
    // ── the counter flow (DESIGN_V2 §4.2) ──
    /** perfect parry: a clear bell strike over a low tail */
    parryPerfect({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.bell(midi(88), { t, decay: 1.4, gain: 0.22, dest: d });
      S.bell(midi(76), { t: t + 0.01, decay: 0.9, gain: 0.08, dest: d });
      S.tone(98, { t, decay: 0.9, gain: 0.16, dest: d, glideTo: 82, glideTime: 0.8 });
    },
    /** 崩れ: a low hum climbing to the deadline; returns stop() (a counter or the end cuts it) */
    breakHum({ dur = 2.5, dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 700;
      o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(230, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.15);
      g.gain.setValueAtTime(0.07, t + Math.max(0.2, dur - 0.1)); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(f); f.connect(g); g.connect(d);
      o.start(t); o.stop(t + dur + 0.05);
      return () => {
        try { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + 0.08); o.stop(n + 0.12); } catch (e) { /* already stopped */ }
      };
    },
    /** 返し斬り: a heavy strike and a short rising sting */
    counter({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.burst({ t, dur: 0.14, type: 'lowpass', freq: 900, gain: 0.45, dest: d, buf: S.brown });
      S.tone(150, { t, decay: 0.22, gain: 0.3, dest: d, glideTo: 55, glideTime: 0.2 });
      for (const [i, n] of [[0, 76], [1, 81], [2, 88]]) S.tone(midi(n), { t: t + 0.06 + i * 0.06, type: 'triangle', decay: 0.25, gain: 0.07, dest: d });
    },
    /** guard broken: a dull wooden knock */
    guardBreak({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.burst({ t, dur: 0.12, type: 'lowpass', freq: 520, gain: 0.4, dest: d, buf: S.brown });
      S.tone(120, { t, type: 'triangle', decay: 0.22, gain: 0.18, dest: d, glideTo: 70, glideTime: 0.2 });
    },
    /** the last 0.25 s of a warning: one high note — "push now" */
    cue({ dest }) { S.tone(2093, { type: 'sine', decay: 0.14, gain: 0.07, dest: dest || buses.sfx }); },
    /** 見切り: a close whoosh and a light ring */
    justDodge({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.burst({ t, dur: 0.2, type: 'bandpass', freq: 2200, sweepTo: 700, q: 1.3, gain: 0.2, dest: d });
      S.tone(1568, { t: t + 0.05, decay: 0.2, gain: 0.05, dest: d });
    },
    /** a person's voice: soft "po-po-po" blips, one per syllable; pitch is per person (1 ≈ 300 Hz) */
    voice({ pitch = 1, n = 4, dest }) {
      const d = dest || buses.sfx, t = ac.currentTime, f0 = 300 * pitch;
      for (let i = 0; i < n; i++) {
        const f = f0 * (1 + 0.13 * Math.sin(i * 2.3 + pitch * 5));
        S.tone(f, { t: t + i * 0.085, type: 'triangle', decay: 0.06, gain: 0.05, dest: d, glideTo: f * 0.92, glideTime: 0.05 });
      }
    },
    /** a fire bowl catching (≈0.8 s): crackles that build, under a soft rising whoosh */
    catching({ dest }) {
      const d = dest || buses.sfx, t0 = ac.currentTime;
      S.burst({ dur: 0.85, type: 'lowpass', freq: 220, sweepTo: 900, gain: 0.16, dest: d, attack: 0.55, buf: S.brown });
      for (let i = 0; i < 14; i++) { const k = i / 13; S.burst({ t: t0 + k * 0.78 + Math.random() * 0.04, dur: 0.012 + Math.random() * 0.02, type: 'highpass', freq: 1700 + Math.random() * 2400, gain: 0.04 + 0.12 * k, dest: d }); }
    },
    /** a torch going out: a short hiss */
    fizzle({ dest }) { S.burst({ dur: 0.4, type: 'highpass', freq: 3200, sweepTo: 1400, gain: 0.1, dest: dest || buses.sfx, attack: 0.01 }); },
    crackle({ dest }) { S.burst({ dur: 0.015 + Math.random() * 0.02, type: 'highpass', freq: 1800 + Math.random() * 2000, gain: 0.05 + Math.random() * 0.06, dest: dest || buses.amb }); },
    eat({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; for (let i = 0; i < 3; i++) S.burst({ t: t + i * 0.11, dur: 0.06, type: 'bandpass', freq: 2200, q: 1.2, gain: 0.18, dest: d }); },
    drink({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; for (let i = 0; i < 3; i++) S.tone(300 + i * 40, { t: t + i * 0.16, decay: 0.1, gain: 0.12, dest: d, glideTo: 520 + i * 40, glideTime: 0.08 }); },
    heal({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; [72, 76, 79].forEach((n, i) => S.bell(midi(n), { t: t + i * 0.07, decay: 0.6, gain: 0.05, dest: d })); },
    waybell({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; for (let i = 0; i < 4; i++) S.bell(midi(88 + (i % 2) * 3), { t: t + i * 0.12, decay: 0.9, gain: 0.07, dest: d }); },
    fan({ dest }) { S.burst({ dur: 0.45, type: 'bandpass', freq: 400, sweepTo: 2200, q: 0.8, gain: 0.25, dest: dest || buses.sfx, attack: 0.05, buf: S.pink }); },
    holsterIn({ dest }) { S.burst({ dur: 0.06, type: 'bandpass', freq: 900, q: 2, gain: 0.12, dest: dest || buses.sfx }); S.tone(240, { decay: 0.05, gain: 0.06, dest: dest || buses.sfx }); },
    holsterOut({ dest }) { S.burst({ dur: 0.12, type: 'bandpass', freq: 1800, sweepTo: 3600, q: 3, gain: 0.08, dest: dest || buses.sfx }); },
    shard({ dest }) { S.bell(midi(96 + Math.floor(Math.random() * 3) * 2), { decay: 0.35, gain: 0.05, dest: dest || buses.sfx }); },
    item({ dest }) { const d = dest || buses.sfx, t = ac.currentTime; S.pluck(midi(79), { t, gain: 0.1, dest: d }); S.pluck(midi(84), { t: t + 0.08, gain: 0.1, dest: d }); },
    lift({ ratio = 0, dest }) { S.tone(220 + 440 * ratio, { type: 'triangle', decay: 0.06, gain: 0.05, dest: dest || buses.sfx }); },
    towerBell({ dest }) {
      const d = dest || buses.sfx, t = ac.currentTime;
      S.bell(midi(55), { t, decay: 5, gain: 0.3, dest: d, partials: [0.5, 1, 1.19, 1.56, 2.0, 2.66], amps: [0.6, 1, 0.5, 0.4, 0.35, 0.2] });
      S.bell(midi(67), { t: t + 0.02, decay: 3, gain: 0.1, dest: d });
    },
    bellSmall({ dest }) { S.bell(midi(84), { decay: 1.2, gain: 0.12, dest: dest || buses.sfx }); },
    miss({ dest }) { S.tone(300, { type: 'triangle', decay: 0.2, gain: 0.08, dest: dest || buses.sfx, glideTo: 200, glideTime: 0.18 }); },
    click({ dest }) { S.tone(1200, { type: 'sine', decay: 0.04, gain: 0.06, dest: dest || buses.sfx }); },
    tick({ dest }) { S.tone(1760, { type: 'sine', decay: 0.05, gain: 0.05, dest: dest || buses.sfx }); },
    beat({ strong = false, dest }) {
      const d = dest || buses.music, t = ac.currentTime;
      S.tone(strong ? 90 : 120, { t, decay: 0.16, gain: strong ? 0.22 : 0.12, dest: d, glideTo: 45, glideTime: 0.12 });
      if (!strong) S.burst({ t, dur: 0.04, type: 'highpass', freq: 7000, gain: 0.05, dest: d });
    },
  };
  return fx;
}
