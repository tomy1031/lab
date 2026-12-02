// tests/audio-clock.mjs — Node test of ContextClock (js/audio/engine.js): the smoothing of ctx.currentTime.
// Simulates the staircase a real context shows (bursts of render quanta, jittery callbacks, jittery frames) and checks
// that the estimate is smooth, monotonic, close to the true clock, and re-anchors on suspends / glitches.
//   node tests/audio-clock.mjs
import { ContextClock } from '../js/audio/engine.js';

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

/** Deterministic PRNG. */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/**
 * Run one scenario. The true context clock is T(p) = (p − p0) / 1000 × (1 + drift). currentTime is rendered in
 * bursts every `cbMs` (± jitter) of `burst` frames' worth; frames come every `frameMs` (± jitter).
 */
function scenario({ name, sr = 48000, cbMs = 10, cbJitter = 1, frameMs = 1000 / 72, frameJitter = 1.5, drift = 1e-4, seconds = 30, seed = 1 }) {
  const r = rng(seed);
  const clock = new ContextClock();
  // build callback instants: each callback renders exactly the audio its period needs (quantised to 128 frames)
  const cbs = [];
  let tCb = 0, rendered = 0;
  while (tCb < seconds * 1000 + 100) {
    tCb += cbMs + (r() - 0.5) * 2 * cbJitter;
    const target = (tCb / 1000) * (1 + drift) * sr;
    while (rendered + 128 <= target + 64) rendered += 128;
    cbs.push([tCb, rendered / sr]);
  }
  let ci = 0, p = 0, lastEst = -Infinity, back = 0;
  const incErr = [], absErr = [];
  let prevP = 0, prevE = 0;
  while (p < seconds * 1000) {
    p += frameMs + (r() - 0.5) * 2 * frameJitter;
    while (ci + 1 < cbs.length && cbs[ci + 1][0] <= p) ci++;
    const ct = cbs[ci][1];
    const e = clock.update(ct, p, true);
    if (e < lastEst) back++;
    lastEst = e;
    if (p > 10000) {
      const trueT = (p / 1000) * (1 + drift);
      absErr.push(e - trueT);
      incErr.push((e - prevE) * 1000 - (p - prevP));
    }
    prevP = p; prevE = e;
  }
  const mean = absErr.reduce((a, b) => a + b, 0) / absErr.length;
  const dev = Math.max(...absErr.map((x) => Math.abs(x - mean))) * 1000;
  const incMax = Math.max(...incErr.map(Math.abs));
  const incRms = Math.sqrt(incErr.reduce((a, b) => a + b * b, 0) / incErr.length);
  console.log(`     ${name}: bias ${(mean * 1000).toFixed(2)} ms (staircase mean is ≈ −half a burst), deviation max ${dev.toFixed(3)} ms, ` +
    `increment error max ${incMax.toFixed(3)} ms rms ${incRms.toFixed(3)} ms, resets ${clock.resets}`);
  check(back === 0, `${name}: never runs backwards`);
  const tol = Math.max(1.0, cbMs / 10);   // a 40 ms staircase cannot be pinned to 1 ms; real devices use output timestamps
  check(dev < tol, `${name}: within ${tol.toFixed(1)} ms of the (staircase-mean) context clock in steady state`);
  check(incMax < 1.0, `${name}: frame increments match performance.now() within 1 ms`);
  return { mean, dev, incMax, incRms };
}

scenario({ name: 'desktop 10 ms bursts @72 Hz' });
scenario({ name: 'desktop 10 ms bursts @90 Hz', frameMs: 1000 / 90, seed: 2 });
scenario({ name: 'android 21 ms bursts @72 Hz', cbMs: 21.3, cbJitter: 3, seed: 3, drift: -3e-4 });
scenario({ name: 'android 42 ms bursts @90 Hz', cbMs: 42.7, cbJitter: 4, frameMs: 1000 / 90, seed: 4 });
scenario({ name: 'quantum-exact 2.67 ms @60 Hz', cbMs: 2.6667, cbJitter: 0.2, frameMs: 1000 / 60, seed: 5 });

// re-anchoring: a suspended context (frozen currentTime) and a jump
{
  const c = new ContextClock();
  let p = 0, ct = 0;
  for (let i = 0; i < 200; i++) { p += 1000 / 72; ct = p / 1000; c.update(Math.floor(ct * 100) / 100, p, true); }
  const frozen = ct;
  for (let i = 0; i < 50; i++) { p += 1000 / 72; c.update(frozen, p, false); }
  check(Math.abs(c.est - frozen) < 1e-9, 'not running: the estimate holds the context time');
  let e = 0;
  for (let i = 0; i < 5; i++) { p += 1000 / 72; ct += 1 / 72; e = c.update(ct, p, true); }
  check(Math.abs(e - ct) < 0.003, 'after the context runs again it follows without a jump');
  ct += 0.5; p += 1000 / 72; e = c.update(ct, p, true);
  check(Math.abs(e - ct) < 1e-9 && c.resets >= 1, 'a big jump of the context clock re-anchors at once');
}

console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
