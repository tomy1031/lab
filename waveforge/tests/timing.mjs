// tests/timing.mjs — the run-time timing chain (no systematic lateness) and the calibration.
//   (a) the game runs on display time: tDisplay = heard song time + rig.displayLead; every melee note is drawn where
//       it is at tDisplay (z − HIT_Z = −(t − tDisplay) × speed) and the demo bot's hits have timingError ≈ 0
//   (b) demo play: each hit / bead sound is scheduled on the audio clock so that it is heard exactly at note.t
//       (heard song position of the scheduled start − note.t within ±3 ms); no hit sound is played twice
//   (c) calibration maths (pure) and the calibration in the real page with synthetic taps (+60 ms late → +60 applied,
//       outliers ignored), and an early real hit's sound is held back by the right amount
//   node tests/timing.mjs [songId] [seconds]
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';
import { calibrationResult, appliedOffset, fmtMs } from '../js/audio/calibration.js';
import { Feedback, MAX_SOUND_DELAY } from '../js/game/feedback.js';

const [songId = 'wf-ignition', secondsArg = '14'] = process.argv.slice(2);
const seconds = Number(secondsArg);
const fail = [];
const check = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// ---------------------------------------------------------------------------------------------------------------
// (c) pure maths
// ---------------------------------------------------------------------------------------------------------------
{
  const late = [0.061, 0.058, 0.064, 0.057, 0.060, 0.062, 0.059, 0.060, 0.061, 0.058];
  const r = calibrationResult(late);
  check(r && near(r.ms, 60, 1.5), `calibration: +60 ms late taps → ${r && fmtMs(r.ms)}`);
  check(appliedOffset(0, r.ms) === 60, `applied to 0 → ${appliedOffset(0, r.ms)} ms`);
  const withOutliers = [0.06, 0.06, 0.4, 0.061, 0.059, -0.2, 0.06, 0.062, 0.058, 0.06];
  const r2 = calibrationResult(withOutliers);
  check(r2 && near(r2.ms, 60, 1.5) && r2.dropped >= 1, `outliers (> 150 ms off) are ignored → ${r2 && fmtMs(r2.ms)}, dropped ${r2 && r2.dropped}`);
  check(appliedOffset(40, 48) === 90 && appliedOffset(280, 100) === 300 && appliedOffset(-290, -60) === -300 && appliedOffset(0, 2.4) === 0,
    'applied value = current + measured, rounded to 5 ms, clamped ±300');
  check(calibrationResult([0.05, 0.05]) === null, 'too few taps → no result');
  // an early real hit: its sound is held back to land on the note's beat (minus what the display lead already gives)
  const fb = new Feedback({ audio: { soundDelay: 0.04 }, rig: { displayLead: 0.025, hands: [] } });
  check(near(fb.hitDelay(-0.1), 0.085, 1e-9) && fb.hitDelay(0.03) === 0 && near(fb.hitDelay(0), 0, 1e-9) && fb.hitDelay(-0.5) === MAX_SOUND_DELAY,
    `hit sound delay = clamp(−timingError + lead − soundDelay, 0, ${MAX_SOUND_DELAY}) (−100 ms hit → ${(fb.hitDelay(-0.1) * 1000).toFixed(0)} ms)`);
}

const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
try {
  const { page, errors } = await openPage(browser, base + 'index.html', { viewport: { width: 1280, height: 720 } });
  await page.waitForFunction(() => window.WF && window.WF.ready, null, { timeout: 90000 });

  // ---------------------------------------------------------------------------------------------------------------
  // (c) the page's calibration: synthetic Space presses 60 ms after each believed click
  // ---------------------------------------------------------------------------------------------------------------
  await page.click('#calib-start');
  await page.waitForFunction(() => WF.dom.calibration.scheduled > 0, null, { timeout: 20000 });
  const pageCal = await page.evaluate(async () => {
    const cal = WF.dom.calibration;
    const calls = [];
    const sfx0 = WF.audio.sfx.bind(WF.audio);
    WF.audio.sfx = (name, o = {}) => { if (name === 'count') calls.push({ ct: WF.audio.ctx.currentTime, delay: o.delay || 0 }); return sfx0(name, o); };
    const lagMs = [60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60];
    const outlier = { 3: 320 };            // one wild tap
    await new Promise((r) => setTimeout(r, 1500));   // let a few clicks be scheduled
    const k0 = Math.max(1, Math.ceil((performance.now() + 200 - cal.clickHeard(0)) / 600));
    // a busy wait (timers are late on this slow software-rendered page; real key events carry the OS time stamp)
    for (let i = 0; i < 10; i++) {
      const at = cal.clickHeard(k0 + i) + (outlier[i] || lagMs[i]);
      while (performance.now() < at) { /* spin */ }
      dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
    }
    await new Promise((r) => setTimeout(r, 50));
    const exact = calls.every((c) => Math.abs((c.ct + c.delay - cal.t0) / 0.6 - Math.round((c.ct + c.delay - cal.t0) / 0.6)) < 1e-6);
    return { state: cal.state, result: cal.result, errors: cal.errors.map((e) => Math.round(e * 1000)), text: document.getElementById('calib-result').textContent, clicks: calls.length, exact };
  });
  console.log(`     page taps (ms): ${pageCal.errors.join(' ')}  → "${pageCal.text}"`);
  check(pageCal.state === 'result' && pageCal.result && near(pageCal.result.ms, 60, 12), `page calibration measures +60 ms (${pageCal.result && fmtMs(pageCal.result.ms)}, ±12 ms)`);
  check(pageCal.clicks > 0 && pageCal.exact, `the clicks are scheduled exactly on the audio-clock grid (${pageCal.clicks} checked)`);
  await page.click('#calib-apply');
  const applied = await page.evaluate(() => WF.settings.get('audioOffsetMs'));
  check(applied >= 50 && applied <= 70 && applied % 5 === 0, `適用 sets the offset (${applied} ms)`);
  await page.evaluate(() => WF.settings.set('audioOffsetMs', 0));
  const believed = await page.evaluate(() => ({ text: document.getElementById('calib-believed').textContent, lat: WF.audio.latency, min: document.getElementById('set-audioOffsetMs').min, max: document.getElementById('set-audioOffsetMs').max }));
  check(/機器の申告/.test(believed.text) && believed.min === '-300' && believed.max === '300', `slider ±300 and "${believed.text}"`);

  // ---------------------------------------------------------------------------------------------------------------
  // (a) + (b) demo play
  // ---------------------------------------------------------------------------------------------------------------
  await page.evaluate(() => WF.rig.enter('desktop'));
  await page.waitForFunction(() => WF.state === 'lobby' && WF.menus.visible, null, { timeout: 60000 });
  await page.evaluate(() => {
    const T = (window.__timing = { sfx: [], hits: [], frames: [], beads: 0 });
    const a = WF.audio;
    const sfx0 = a.sfx.bind(a);
    a.sfx = (name, o = {}) => {
      T.sfx.push({ name, ct: a.ctx.currentTime, delay: o.delay || 0, from: a._from, startCtx: a._startCtx, lat: a.latency });
      return sfx0(name, o);
    };
    // per frame, after the session: every active melee note is where tDisplay puts it
    const nv = WF.notesView, up0 = nv.update.bind(nv);
    nv.update = (dt, t) => {
      const s = WF.session;
      if (s && WF.state === 'playing') {
        let worst = 0, n = 0;
        for (const e of s.entities) {
          if (e.type !== 'note' || e._shot || e.state !== 'active') continue;
          const want = e._hz - (e.t - WF.clock.display) * s.speed;
          worst = Math.max(worst, Math.abs(e.pos.z - want)); n++;
        }
        T.frames.push({ display: WF.clock.display, heard: WF.clock.heard, lead: WF.clock.lead, sessionT: s.songTime, viewT: t, worst, n, fi: WF.rig.frameInterval });
      }
      return up0(dt, t);
    };
  });
  await page.evaluate((id) => {
    WF.startSong({ songId: id, difficulty: 'normal', loadout: { left: 'blade', right: 'blade' }, envId: 'auto', autoplay: true });
  }, songId);
  await page.waitForFunction(() => WF.state === 'playing' && WF.session, null, { timeout: 120000 });
  await page.evaluate(() => {
    const T = window.__timing, s = WF.session;
    s.on('hit', (h) => T.hits.push({ t: h.entity.t, err: h.timingError, kind: h.entity.kind, z: h.entity.pos.z, hz: h.entity._hz, st: s.songTime, speed: s.speed, pre: !!h.entity._sfxPre }));
    s.on('collect', () => { T.beads++; });
  });
  await page.waitForFunction((sec) => WF.audio.songTime > sec || WF.state !== 'playing', seconds, { timeout: (seconds + 120) * 1000 });
  const R = await page.evaluate(() => ({ ...window.__timing, notes: WF.run.chart.notes.map((n) => n.t), beadsT: WF.run.chart.beads.map((n) => n.t), state: WF.state, errors: WF.errors.slice(), leadSource: WF.rig.leadSource }));
  await page.evaluate(() => WF.quit());

  const F = R.frames.filter((f) => f.n > 0);
  const fiMs = F.length ? F.reduce((a, f) => a + f.fi, 0) / F.length * 1000 : 0;
  const lat = R.sfx.length ? R.sfx[R.sfx.length - 1].lat : NaN;
  console.log(`     this machine: audio.latency ${(lat * 1000).toFixed(1)} ms, frame interval ${fiMs.toFixed(1)} ms, display lead ${(F.length ? F[F.length - 1].lead * 1000 : 0).toFixed(1)} ms (${R.leadSource}), ${F.length} frames with notes`);
  check(F.length > 5, `frames measured (${F.length})`);
  const clockOk = F.every((f) => near(f.display, f.heard + f.lead, 1e-9) && near(f.sessionT, f.display, 1e-9) && near(f.viewT, f.display, 1e-9) && f.lead >= 0.008 && f.lead <= 0.06);
  check(clockOk, 'session and views run on tDisplay = heard song time + display lead (8…60 ms)');
  const worst = Math.max(0, ...F.map((f) => f.worst));
  check(worst < 0.003, `drawn notes sit at their tDisplay position (worst ${(worst * 1000).toFixed(2)} mm over ${F.reduce((a, f) => a + f.n, 0)} note-frames)`);
  const H = R.hits.filter((h) => h.kind !== 'shot');
  const zOk = H.filter((h) => near(h.z - h.hz, -(h.t - h.st) * h.speed, 0.003)).length;
  check(H.length >= 5 && zOk === H.length, `at each hit event the note is drawn for that moment (${zOk}/${H.length} within 3 mm)`);
  const errs = H.map((h) => h.err * 1000).sort((a, b) => a - b);
  const medErr = errs.length ? errs[errs.length >> 1] : NaN;
  const maxErr = errs.length ? Math.max(...errs.map(Math.abs)) : NaN;
  check(Math.abs(medErr) < 3 && maxErr < 15, `demo hits are on time (median timingError ${medErr.toFixed(2)} ms, worst ${maxErr.toFixed(2)} ms)`);

  // (b) hit sounds: heard song position of each scheduled start vs the nearest note
  const HIT_NAMES = /^(slash|smash|punch|guard|shot_hit)(_perfect)?$/;
  const nearest = (arr, x) => { let b = Infinity; for (const v of arr) if (Math.abs(v - x) < Math.abs(b)) b = v - x; return -b; };
  const hitSfx = R.sfx.filter((c) => HIT_NAMES.test(c.name));
  const sErr = hitSfx.map((c) => nearest(R.notes, c.from + (c.ct + c.delay) - c.startCtx) * 1000);
  hitSfx.forEach((c, i) => { if (Math.abs(sErr[i]) > 3) console.log(`     late: ${c.name} ct ${c.ct.toFixed(3)} delay ${c.delay.toFixed(4)} err ${sErr[i].toFixed(1)} ms`); });
  const sWorst = sErr.length ? Math.max(...sErr.map(Math.abs)) : NaN;
  const sMed = sErr.length ? [...sErr].sort((a, b) => a - b)[sErr.length >> 1] : NaN;
  check(hitSfx.length >= 5 && sWorst <= 3, `hit sounds are heard on note.t (${hitSfx.length} sounds, median ${sMed.toFixed(2)} ms, worst ${sWorst.toFixed(2)} ms)`);
  const pre = R.hits.filter((h) => h.pre).length;
  check(pre === R.hits.length && hitSfx.length >= R.hits.length && hitSfx.length <= R.hits.length + 4,
    `every hit's sound was pre-scheduled, none twice (${R.hits.length} hits, ${pre} pre-scheduled, ${hitSfx.length} hit sounds incl. ≤ a few pending)`);
  const beadSfx = R.sfx.filter((c) => c.name === 'bead');
  const bWorst = beadSfx.length ? Math.max(...beadSfx.map((c) => Math.abs(nearest(R.beadsT, c.from + (c.ct + c.delay) - c.startCtx) * 1000))) : 0;
  check(bWorst <= 3, `bead sounds too (${beadSfx.length}, worst ${bWorst.toFixed(2)} ms)`);
  console.log(`     before this change the same hit sounds would have been heard ${(lat * 1000).toFixed(0)} ms (audio.latency) late and every note drawn ${(F.length ? F[F.length - 1].lead * 1000 : 0).toFixed(0)} ms (display lead) late`);

  check(R.errors.length === 0, `no game errors${R.errors.length ? ': ' + R.errors.join(' | ') : ''}`);

  // ---------------------------------------------------------------------------------------------------------------
  // the VR-side calibration mode (lobby → settings button → calibrating → result → apply), driven through Menus events
  // ---------------------------------------------------------------------------------------------------------------
  await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
  await page.evaluate(() => WF.menus.emit('calibrate', {}));
  await page.waitForFunction(() => WF.state === 'calibrating' && WF.calib.scheduled > 0, null, { timeout: 20000 });
  const vr = await page.evaluate(async () => {
    const cal = WF.calib;
    const k0 = Math.max(1, Math.ceil((performance.now() + 200 - cal.clickHeard(0)) / 600));
    for (let i = 0; i < 10; i++) cal.tap(cal.clickHeard(k0 + i) + (i === 5 ? -170 : 60));
    const r = { state: cal.state, ms: cal.result && cal.result.ms, screen: WF.menus.screen };
    WF.menus.emit('calib', { action: 'apply' });
    await new Promise((res) => setTimeout(res, 100));
    return { ...r, after: WF.state, offset: WF.settings.get('audioOffsetMs') };
  });
  check(vr.screen === 'calibrate' && vr.state === 'result' && near(vr.ms, 60, 0.5) && vr.offset === 60 && vr.after === 'lobby',
    `VR calibration mode: result ${vr.ms && fmtMs(vr.ms)}, applied ${vr.offset} ms, back to ${vr.after}`);
  await page.evaluate(() => WF.settings.set('audioOffsetMs', 0));

  const pageErrors = errors.filter((e) => !/favicon|sw\.js|manifest/.test(e));
  check(pageErrors.length === 0, `no page errors${pageErrors.length ? ': ' + pageErrors.slice(0, 6).join(' | ') : ''}`);
} catch (e) {
  check(false, 'timing test threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  srv.close();
}
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
