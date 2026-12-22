// tests/audio.mjs — browser test of the AudioEngine (js/audio/engine.js) through dev/audio.html in headless Chromium.
// Proves the song clock (smooth, monotonic, real-time slope, matches the context clock, matches what comes out of
// the graph), the transport (count-in, pause, resume delay, stop, ended, seek), offset / volume settings, sfx,
// the menu preview and the analyser bands. Prints jitter statistics.
//   node tests/audio.mjs
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

let failed = 0;
const check = (ok, msg, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}${extra ? '  — ' + extra : ''}`); if (!ok) failed++; };
const f2 = (x, d = 2) => Number(x).toFixed(d);

const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}`;
const browser = await launch();
const killer = setTimeout(() => { console.log('FAIL timeout'); process.exit(1); }, 110000);

try {
  const { page, errors } = await openPage(browser, `${base}/dev/audio.html?noloop=1`);
  await page.waitForFunction(() => window.__ready === true);

  // --- setup: unlock, a click-detector worklet on the engine output, wait for the clock to settle
  const setup = await page.evaluate(async () => {
    const { engine } = window.__dev;
    await engine.unlock();
    const code = `
      class Det extends AudioWorkletProcessor {
        constructor() { super(); this.quiet = 1e9; }
        process(inputs) {
          const ch = inputs[0] && inputs[0][0];
          if (ch) for (let i = 0; i < ch.length; i++) {
            if (Math.abs(ch[i]) > 0.03) { if (this.quiet > 0.1 * sampleRate) this.port.postMessage(currentFrame + i); this.quiet = 0; }
            else this.quiet++;
          }
          return true;
        }
      }
      registerProcessor('det', Det);`;
    await engine.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    const det = new AudioWorkletNode(engine.ctx, 'det');
    window.__clicks = [];
    det.port.onmessage = (e) => window.__clicks.push(e.data / engine.ctx.sampleRate);
    engine.output.connect(det);
    det.connect(engine.ctx.destination);
    // run the clock for a moment (as the lobby would) so the estimator is warm
    await new Promise((res) => { const t0 = performance.now(); (function f() { engine.songTime; engine.contextTimeEstimate; if (performance.now() - t0 < 700) requestAnimationFrame(f); else res(); })(); });
    return { state: engine.ctx.state, sr: engine.ctx.sampleRate, out: engine.ctx.outputLatency, base: engine.ctx.baseLatency, gd: engine._graphDelay, src: engine.clockSource };
  });
  console.log(`     context ${setup.state} ${setup.sr} Hz, outputLatency ${f2(setup.out * 1000, 1)} ms, baseLatency ${f2(setup.base * 1000, 1)} ms, graph delay ${f2(setup.gd * 1000, 2)} ms, clock source ${setup.src}`);
  check(setup.state === 'running', 'unlock() resumes the context');

  // --- 1. count-in + 4 s of play, sampled every animation frame
  const run = await page.evaluate(async () => {
    const { engine, makeClickTrack } = window.__dev;
    engine.setSong(makeClickTrack(engine.ctx, 8));
    window.__clicks.length = 0;
    engine.play({ delay: 1.0 });
    const startCtx = engine._startCtx, from = engine._from;
    const frames = [];
    await new Promise((res) => {
      const t0 = performance.now();
      (function f() {
        const p = performance.now(); const s = engine.songTime; const ts = engine.ctx.getOutputTimestamp();
        frames.push([p, s, engine.ctx.currentTime, engine.latency, ts.contextTime, ts.performanceTime]);
        if (p - t0 < 4000) requestAnimationFrame(f); else res();
      })();
    });
    return { frames, startCtx, from, gd: engine._graphDelay, clicks: window.__clicks.slice(), src: engine.clockSource, latency: engine.latency };
  });
  {
    const F = run.frames, n = F.length;
    const lat0 = F[0][3];
    check(Math.abs(F[0][1] - (-1.0 - lat0)) < 0.03, 'count-in: songTime starts near −1.0 − latency', `first ${f2(F[0][1], 4)} s, latency ${f2(lat0 * 1000, 1)} ms, ${n} frames`);
    // slope (regression of songTime on performance.now)
    const xs = F.map((r) => r[0] / 1000), ys = F.map((r) => r[1]);
    const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
    const slope = sxy / sxx;
    check(Math.abs(slope - 1) < 0.002, 'songTime advances at real-time rate (slope 1 ± 0.2 %)', `slope ${f2(slope, 5)}`);
    let mono = true; const inc = [];
    for (let i = 1; i < n; i++) { if (F[i][1] < F[i - 1][1]) mono = false; inc.push((F[i][1] - F[i - 1][1]) * 1000 - (F[i][0] - F[i - 1][0])); }
    check(mono, 'songTime is monotonic');
    const incMax = Math.max(...inc.map(Math.abs)), incRms = Math.sqrt(inc.reduce((a, b) => a + b * b, 0) / inc.length);
    console.log(`     JITTER (songTime increment − performance.now() increment) over ${inc.length} frames: max ${f2(incMax, 3)} ms, rms ${f2(incRms, 3)} ms`);
    check(incMax < 1.5, 'frame-to-frame increments match performance.now() within 1.5 ms', `max ${f2(incMax, 3)} ms`);
    // context clock: regression of currentTime on performance.now (currentTime itself is a ≈10 ms staircase)
    const cs = F.map((r) => r[2]); const mc = cs.reduce((a, b) => a + b) / n;
    let scy = 0; for (let i = 0; i < n; i++) scy += (xs[i] - mx) * (cs[i] - mc);
    const kc = scy / sxx;
    const ctFit = (x) => mc + kc * (x - mx);
    let dFit = 0, dRaw = 0;
    for (let i = 10; i < n; i++) {
      const ref = run.from + (ctFit(xs[i]) - run.startCtx) - F[i][3];
      const refRaw = run.from + (F[i][2] - run.startCtx) - F[i][3];
      dFit = Math.max(dFit, Math.abs(F[i][1] - ref)); dRaw = Math.max(dRaw, Math.abs(F[i][1] - refRaw));
    }
    check(dFit < 0.002, 'songTime within 2 ms of (ctx.currentTime − start − latency) [currentTime de-staircased by regression]', `max ${f2(dFit * 1000, 3)} ms (vs the raw staircase: max ${f2(dRaw * 1000, 2)} ms)`);
    // what is heard: the clicks detected at the graph output (context time E) are heard when the output-timestamp
    // clock reads E; find that moment in performance.now() via the browser's own timestamp pairs, and compare
    // the songTime there with the click's position in the song.
    const tsFit = (() => { // heard clock vs performance.now: regression of ts pairs
      const P = F.map((r) => r[5] / 1000), C = F.map((r) => r[4]);
      const mp = P.reduce((a, b) => a + b) / n, mcc = C.reduce((a, b) => a + b) / n;
      let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (P[i] - mp) * (C[i] - mcc); b += (P[i] - mp) ** 2; }
      const k = a / b; return { perfAt: (c) => mp + (c - mcc) / k };
    })();
    const songAt = (pSec) => { // interpolate the sampled songTime at a performance time
      for (let i = 1; i < n; i++) if (xs[i] >= pSec) { const u = (pSec - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] + u * (ys[i] - ys[i - 1]); }
      return NaN;
    };
    const q = 128 / setup.sr;
    let eSched = 0, eHeard = 0, count = 0;
    for (const E of run.clicks) {
      const pos = Math.round((run.from + E - run.startCtx - run.gd) * 2) / 2;    // nearest click position
      const expectE = run.startCtx + (pos - run.from) + run.gd;
      eSched = Math.max(eSched, Math.abs(E - expectE));
      const st = songAt(tsFit.perfAt(E));
      if (st === st) { eHeard = Math.max(eHeard, Math.abs(st - pos)); count++; }
    }
    check(run.clicks.length >= 6, 'clicks detected at the engine output', `${run.clicks.length}`);
    check(eSched <= q, 'each click leaves the graph at startCtx + position + graph delay (± one render quantum)', `max ${f2(eSched * 1000, 3)} ms, quantum ${f2(q * 1000, 2)} ms`);
    check(count >= 5 && eHeard <= q, 'songTime at the moment a click is heard equals its song position (± one render quantum)', `max ${f2(eHeard * 1000, 3)} ms over ${count} clicks, clock source ${run.src}`);
  }

  // --- 2. pause / resume with delay
  const pr = await page.evaluate(async () => {
    const { engine } = window.__dev;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    engine.pause();
    const P = engine.songTime; const paused = [];
    for (let i = 0; i < 15; i++) { await frame(); paused.push(engine.songTime); }
    window.__clicks.length = 0;
    engine.resume({ delay: 0.5 });
    const first = engine.songTime;
    const fr = [];
    const t0 = performance.now();
    while (performance.now() - t0 < 1600) { await frame(); fr.push([performance.now(), engine.songTime]); }
    const startCtx = engine._startCtx, from = engine._from, gd = engine._graphDelay;
    return { P, paused, first, fr, latency: engine.latency, flags: [engine.playing, engine.paused], clicks: window.__clicks.slice(), startCtx, from, gd, isPaused: true };
  });
  {
    check(pr.paused.every((v) => v === pr.P), 'paused: songTime constant', `P = ${f2(pr.P, 4)}`);
    check(Math.abs(pr.first - (pr.P - 0.5 - pr.latency)) < 0.01, 'resume({ delay: 0.5 }): songTime = paused − delay − latency at the call', `${f2(pr.first, 4)} vs ${f2(pr.P - 0.5 - pr.latency, 4)}`);
    let mono = true, incMax = 0;
    for (let i = 1; i < pr.fr.length; i++) {
      if (pr.fr[i][1] < pr.fr[i - 1][1]) mono = false;
      incMax = Math.max(incMax, Math.abs((pr.fr[i][1] - pr.fr[i - 1][1]) * 1000 - (pr.fr[i][0] - pr.fr[i - 1][0])));
    }
    check(mono && incMax < 1.5, 'after resume: monotonic and smooth through the moment sound restarts', `max increment error ${f2(incMax, 3)} ms`);
    const E = pr.clicks[0];
    const pos = Math.ceil(pr.P * 2 - 1e-6) / 2;
    const heardPos = pr.from + E - pr.startCtx - pr.gd;
    check(E !== undefined && Math.abs(heardPos - pos) <= 128 / setup.sr, 'the sound restarts at the paused position (next click at its song position)', `click ${pos} heard at song position ${f2(heardPos, 4)}`);
  }

  // --- 3. stop, ended, seek, offset, volumes
  const tr = await page.evaluate(async () => {
    const { engine, settings, makeClickTrack } = window.__dev;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = {};
    let ended = 0; engine.on('ended', () => ended++);
    engine.stop();
    out.stopped = [engine.songTime, engine.playing, engine.paused];
    // pause / stop never emit ended
    engine.play(); await sleep(200); engine.pause(); await sleep(100); engine.stop(); await sleep(100);
    out.endedAfterStop = ended;
    // a 1 s song plays to its end
    engine.setSong(makeClickTrack(engine.ctx, 1.0));
    engine.play();
    await sleep(1500);
    out.ended = ended; out.finished = engine.finished; out.afterEnd = engine.songTime; out.playingAfterEnd = engine.playing;
    await sleep(200); out.afterEnd2 = engine.songTime;
    // seek
    engine.setSong(makeClickTrack(engine.ctx, 34));
    window.__clicks.length = 0;
    engine.play({ from: 30 });
    await sleep(700);
    out.seekTime = engine.songTime; out.seekLat = engine.latency;
    out.seekClicks = window.__clicks.slice(); out.seek = [engine._startCtx, engine._from, engine._graphDelay];
    // audio offset while playing
    const a = engine.songTime, pa = performance.now();
    settings.set('audioOffsetMs', 50);
    const b = engine.songTime, pb = performance.now();
    out.offsetShift = (b - a) - (pb - pa) / 1000;
    settings.set('audioOffsetMs', 0);
    // volumes
    settings.set('musicVolume', 0.5); settings.set('sfxVolume', 0.25);
    await sleep(250);
    out.gains = [engine.musicGain.gain.value, engine.sfxGain.gain.value];
    settings.set('musicVolume', 0.8); settings.set('sfxVolume', 0.9);
    engine.stop();
    return out;
  });
  check(tr.stopped[0] === 0 && !tr.stopped[1] && !tr.stopped[2], 'stop(): songTime 0, not playing, not paused');
  check(tr.endedAfterStop === 0, "pause() / stop() do not emit 'ended'");
  check(tr.ended === 1 && tr.finished, "'ended' fires once when the buffer has played to its end", `count ${tr.ended}`);
  check(tr.afterEnd > 1.0 && tr.afterEnd2 > tr.afterEnd + 0.15 && tr.playingAfterEnd, 'after the end songTime keeps running (no clamp)', `${f2(tr.afterEnd, 3)} → ${f2(tr.afterEnd2, 3)}`);
  {
    const expect = 30 + 0.7 - tr.seekLat;
    check(Math.abs(tr.seekTime - expect) < 0.05, 'play({ from: 30 }) starts the clock at 30', `songTime ${f2(tr.seekTime, 3)} after 0.7 s`);
    const [st, from, gd] = tr.seek;
    const E = tr.seekClicks[0];
    const heardPos = from + E - st - gd;
    check(E !== undefined && Math.abs(heardPos - Math.round(heardPos * 2) / 2) <= 128 / setup.sr && heardPos >= 29.99, 'play({ from: 30 }) plays the buffer from 30 s', `first click at song position ${f2(heardPos, 4)}`);
  }
  check(Math.abs(tr.offsetShift + 0.05) < 0.0005, 'audioOffsetMs = 50 shifts songTime by exactly −50 ms', `shift ${f2(tr.offsetShift * 1000, 3)} ms`);
  check(Math.abs(tr.gains[0] - 0.25) < 0.01 && Math.abs(tr.gains[1] - 0.0625) < 0.01, 'volumes follow settings (gain = volume²)', `music ${f2(tr.gains[0], 3)}, sfx ${f2(tr.gains[1], 3)}`);

  // --- 4. sfx
  const sx = await page.evaluate(async () => {
    const { engine } = window.__dev;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = { errs: [] };
    await sleep(400);
    out.realBank = engine.sfxReady;
    const sr = engine.ctx.sampleRate;
    const tick = new Float32Array(Math.round(0.3 * sr)); for (let i = 0; i < tick.length; i++) tick[i] = 0.3 * Math.sin(i * 0.2) * Math.exp(-i / (0.05 * sr));
    if (!out.realBank) engine.setSfxBank({ slash: tick, ui_click: tick, bad: tick });
    try {
      engine.sfx('slash'); engine.sfx('slash', { gain: 0.5, pan: -0.7, rate: 1.1, delay: 0.05 }); engine.sfx('no_such_sound');
      out.voices1 = engine.voices;
      for (let i = 0; i < 60; i++) engine.sfx('slash', { gain: 0.2 + (i % 5) * 0.1, pan: (i % 3) - 1 });
      out.voicesCap = engine.voices;
    } catch (e) { out.errs.push(e.message); }
    await sleep(800);
    out.voicesLater = engine.voices;
    // an engine whose bank module is missing
    const e2 = new window.__dev.AudioEngine({ sfxModule: './missing-sfx-bank.js' });
    try { await e2.unlock(); await sleep(300); e2.sfx('slash'); e2.sfx('x'); out.missingReady = e2.sfxReady; } catch (e) { out.errs.push(e.message); }
    e2.dispose(); out.disposed = e2.ctx.state;
    return out;
  });
  console.log(`     sfx bank from js/audio/sfx.js: ${sx.realBank ? 'loaded' : 'absent (fake bank used)'}`);
  check(sx.errs.length === 0, 'sfx(): known / unknown names and options do not throw', sx.errs.join('; '));
  check(sx.voices1 === 2, 'sfx(): known names start a voice, unknown names are ignored', `voices ${sx.voices1}`);
  check(sx.voicesCap <= 24, 'sfx(): at most 24 simultaneous voices', `voices ${sx.voicesCap}`);
  check(sx.voicesLater === 0, 'sfx(): finished voices are released');
  check(sx.missingReady === false, 'sfx(): a missing bank module is silent (no throw)');
  check(sx.disposed === 'closed', 'dispose() closes the context');

  // --- 5. preview
  const pv = await page.evaluate(async () => {
    const { engine, makeWavUrl } = window.__dev;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const urls = [makeWavUrl(220, 20), makeWavUrl(330, 20), makeWavUrl(440, 6)];
    const out = { errs: [] };
    try {
      engine.startPreview(urls[0]);
      await sleep(700);
      out.a = { gain: engine.previewGain.gain.value, paused: engine._el.paused, t: engine._el.currentTime };
      let mx = 0; for (let i = 0; i < 20; i++) { await new Promise((r) => requestAnimationFrame(r)); mx = Math.max(mx, engine.bands().level); }
      out.levelDuringPreview = mx;
      for (let i = 0; i < 12; i++) { engine.startPreview(urls[i % 3], { at: 0.5, seconds: 3 }); await sleep(i % 4 === 0 ? 0 : 30); }
      engine.startPreview(urls[2], { at: 0.5, seconds: 2 });
      await sleep(1200);
      out.b = { gain: engine.previewGain.gain.value, paused: engine._el.paused, src: engine._el.getAttribute('data-url') === urls[2] };
      const ts = []; for (let i = 0; i < 30; i++) { await sleep(100); ts.push(engine._el.currentTime); }
      out.loopRange = [Math.min(...ts), Math.max(...ts)];
      engine.stopPreview();
      await sleep(450);
      out.c = { gain: engine.previewGain.gain.value, paused: engine._el.paused };
      engine.startPreview(urls[1]); await sleep(500);
      engine.setSong(window.__dev.makeClickTrack(engine.ctx, 2)); engine.play();
      await sleep(450);
      out.d = { paused: engine._el.paused, previewing: engine.previewing };
      engine.stop();
    } catch (e) { out.errs.push(e.message); }
    out.unhandled = window.__unhandled.slice();
    return out;
  });
  check(pv.errs.length === 0, 'preview: no exceptions', pv.errs.join('; '));
  check(!pv.a.paused && pv.a.gain > 0.95 && Math.abs(pv.a.t - 6.6) < 0.5, 'startPreview: plays from at × duration and fades in', `gain ${f2(pv.a.gain)}, position ${f2(pv.a.t)} s (expect ≈ 6.0 + 0.7)`);
  check(pv.levelDuringPreview > 0.2, 'bands(): the preview moves the analyser', `level ${f2(pv.levelDuringPreview)}`);
  check(!pv.b.paused && pv.b.src && pv.b.gain > 0.5, 'rapid startPreview calls settle on the last song', `gain ${f2(pv.b.gain)}`);
  check(pv.loopRange[0] >= 2.9 && pv.loopRange[1] <= 5.05, 'the excerpt loops (at 0.5 × 6 s, 2 s long)', `positions ${f2(pv.loopRange[0])}…${f2(pv.loopRange[1])} s`);
  check(pv.c.paused && pv.c.gain < 0.01, 'stopPreview: fades out and pauses');
  check(pv.d.paused && !pv.d.previewing, 'play() stops the preview');
  check(pv.unhandled.length === 0, 'no unhandled promise rejections', pv.unhandled.join('; '));

  // --- 6. bands on a loud low tone, then back to 0
  const bd = await page.evaluate(async () => {
    const { engine, makeTone } = window.__dev;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const z = engine.bands(); const zero = { ...z };
    engine.setSong(makeTone(engine.ctx, 60, 3, 0.7)); engine.play();
    let peak = { bass: 0, mid: 0, treble: 0, level: 0 };
    for (let i = 0; i < 60; i++) { await frame(); const b = engine.bands(); for (const k in peak) peak[k] = Math.max(peak[k], b[k]); }
    const steady = { ...engine.bands() };
    const same = engine.bands() === engine.bands();
    engine.stop();
    for (let i = 0; i < 120; i++) { await frame(); engine.bands(); }
    const after = { ...engine.bands() };
    // a quiet low tone still moves the bass (auto-gain)
    engine.setSong(makeTone(engine.ctx, 80, 3, 0.05)); engine.play();
    let quiet = 0; for (let i = 0; i < 90; i++) { await frame(); quiet = Math.max(quiet, engine.bands().bass); }
    engine.stop();
    return { zero, peak, steady, after, same, quiet };
  });
  check(Object.values(bd.zero).every((v) => v === 0), 'bands(): all zero before anything plays');
  check(bd.peak.bass > 0.6 && bd.steady.bass > 0.6 && bd.steady.mid < 0.35 && bd.steady.treble < 0.2 && bd.steady.level > 0.4, 'bands(): a loud 60 Hz tone raises bass (not mid / treble once the onset is past)',
    'peak ' + Object.entries(bd.peak).map(([k, v]) => `${k} ${f2(v)}`).join(' ') + ' · steady ' + Object.entries(bd.steady).map(([k, v]) => `${k} ${f2(v)}`).join(' '));
  check(Object.values(bd.after).every((v) => v === 0), 'bands(): back to 0 after stop');
  check(bd.same, 'bands(): returns the same object every call');
  check(bd.quiet > 0.25, 'bands(): a quiet (−26 dB) tone still moves the bass', `bass ${f2(bd.quiet)}`);

  // --- 6b. miss muffle: the music low-pass sweeps down and back, a run holds and recovers once, the clock is untouched
  const mf = await page.evaluate(async () => {
    const { engine, makeTone } = window.__dev;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = { errs: [] };
    try {
      const nyq = engine.ctx.sampleRate / 2;
      out.rest = [engine.muffleFilter.frequency.value, engine.muffleGain.gain.value, nyq];
      // the resting filter is an exact pass-through: an impulse comes out on the same sample, unchanged
      const oc = new OfflineAudioContext(1, 512, engine.ctx.sampleRate);
      const b = oc.createBuffer(1, 512, oc.sampleRate); b.getChannelData(0)[100] = 0.5;
      const s = oc.createBufferSource(); s.buffer = b;
      const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = -3; f.frequency.value = oc.sampleRate / 2;
      s.connect(f); f.connect(oc.destination); s.start();
      const y = (await oc.startRendering()).getChannelData(0);
      let err = 0; for (let i = 0; i < y.length; i++) err = Math.max(err, Math.abs(y[i] - (i === 100 ? 0.5 : 0)));
      out.passErr = err;
      engine.setSong(makeTone(engine.ctx, 440, 6, 0.3)); engine.play();
      await sleep(300);
      const sample = async (ms, misses = []) => {
        const tr = []; const t0 = performance.now(); let mi = 0;
        while (performance.now() - t0 < ms) {
          const t = performance.now() - t0;
          while (mi < misses.length && misses[mi] <= t) { engine.muffle(); mi++; }
          tr.push([t, engine.muffleFilter.frequency.value, engine.muffleGain.gain.value, engine.songTime, performance.now()]);
          await sleep(8);
        }
        return tr;
      };
      out.one = await sample(900, [0]);
      out.run = await sample(2200, [0, 220, 440, 660, 880, 1100]);   // a run of misses, ≈ 4.5 per second
      engine.stop();
    } catch (e) { out.errs.push(e.message); }
    return out;
  });
  check(mf.errs.length === 0, 'muffle: no exceptions', mf.errs.join('; '));
  if (!mf.errs.length) {
    check(mf.rest[0] === mf.rest[2] && mf.rest[1] === 1, 'muffle: at rest the music filter sits at Nyquist with unity gain', `${f2(mf.rest[0], 0)} Hz`);
    check(mf.passErr < 1e-6, 'muffle: the resting low-pass is an exact pass-through (no delay, no colour)', `max error ${mf.passErr.toExponential(1)}`);
    const minF = Math.min(...mf.one.map((r) => r[1])), minG = Math.min(...mf.one.map((r) => r[2]));
    const low = mf.one.filter((r) => r[1] < 1000).map((r) => r[0]);
    const last = mf.one[mf.one.length - 1];
    check(minF < 1000 && low.length && low[low.length - 1] < 600, 'muffle: one miss sweeps the music below 1 kHz and back within ≈ 0.6 s', `min ${f2(minF, 0)} Hz, below 1 kHz until ${f2(low[low.length - 1], 0)} ms`);
    check(minG < 0.9 && minG > 0.75 && last[2] === 1 && last[1] === mf.rest[2], 'muffle: small level dip, fully recovered (Nyquist, gain 1)', `dip ${f2(20 * Math.log10(minG), 1)} dB`);
    // a run: once down it stays down until the last miss, then recovers once
    let rises = 0, down = false;
    const runLow = mf.run.filter((r) => r[0] > 60 && r[0] < 1100);
    for (const r of mf.run) { if (r[1] < 1000) down = true; else if (down && r[1] > 10000) { rises++; down = false; } }
    check(runLow.every((r) => r[1] < 1000) && rises === 1 && mf.run[mf.run.length - 1][1] === mf.rest[2], 'muffle: a run of misses holds it down and it recovers once (no pumping)', `${rises} recovery`);
    const slope = (mf.run[mf.run.length - 1][3] - mf.run[0][3]) / ((mf.run[mf.run.length - 1][4] - mf.run[0][4]) / 1000);
    check(Math.abs(slope - 1) < 0.01, 'muffle: songTime runs at real-time speed through it', `slope ${f2(slope, 4)}`);
  }

  // --- 7. decode
  const dc = await page.evaluate(async () => {
    const { engine, makeWav } = window.__dev;
    const out = {};
    const wav = makeWav(220, 1);
    const b = await engine.decode(wav);
    out.ok = [b.duration, wav.byteLength];
    try { await engine.decode(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]).buffer); out.bad = 'resolved'; } catch (e) { out.bad = e.message; }
    engine.dispose();
    out.state = engine.ctx.state;
    return out;
  });
  check(Math.abs(dc.ok[0] - 1) < 0.01 && dc.ok[1] > 1000, 'decode(): decodes a WAV and leaves the caller\'s buffer intact', `duration ${f2(dc.ok[0], 3)} s`);
  check(dc.bad === 'この形式の音声は読みこめませんでした', 'decode(): unsupported data rejects with the Japanese message', dc.bad);

  const real = errors.filter((e) => !/Failed to load resource|missing-sfx-bank/.test(e));
  check(real.length === 0, 'no console errors', real.join(' | '));
} catch (e) {
  console.log('FAIL exception: ' + (e && e.stack || e));
  failed++;
} finally {
  clearTimeout(killer);
  await browser.close();
  srv.close();
}
console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
