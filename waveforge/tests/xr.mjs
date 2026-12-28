// tests/xr.mjs — the real WebXR path of the game in Meta's WebXR emulator (IWER, Quest 3): enter VR from the page's
// button, drive the VR menu with a controller ray and the trigger, pause with a held B, play a song with both
// controllers driven by a scripted player (hits, wrong directions, haptics), blur → pause, exit and re-enter.
//   node tests/xr.mjs
//   SHOTS=<dir> to keep screenshots (xr-lobby.png, xr-play.png)
import path from 'node:path';
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

const shots = process.env.SHOTS || '';
const fail = [];
const check = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const info = (m) => console.log(`info ${m}`);

const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const t0 = Date.now();

/** Wait until the game has run n more frames. */
const frames = (page, n = 2) => page.evaluate((n) => new Promise((res) => {
  const f = WF.frames + n;
  const w = () => (WF.frames >= f ? res() : setTimeout(w, 5));
  w();
}), n);

/** In-page helpers: aim a controller's target ray at a world point; place a grip pose through the IWER offset. */
const installHelpers = (page) => page.evaluate(() => {
  const T = WF.THREE, d = window.__xrd;
  const cfg = window.IWER.metaQuest3.controllerConfig.layout;
  const off = { left: new T.Matrix4().fromArray(cfg.left.gripOffsetMatrix), right: new T.Matrix4().fromArray(cfg.right.gripOffsetMatrix) };
  const inv = { left: off.left.clone().invert(), right: off.right.clone().invert() };
  const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
  window.__H = {
    off, inv,
    aimAt(side, from, to) {
      const c = d.controllers[side];
      const dir = new T.Vector3(to.x - from.x, to.y - from.y, to.z - from.z).normalize();
      c.position.set(from.x, from.y, from.z);
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, -1), dir);
      c.quaternion.set(q.x, q.y, q.z, q.w); // IWER's own Quaternion: copy() wants another IWER quaternion
    },
    /** Put the GRIP of a controller at (position, quaternion): target ray = grip × offset⁻¹. */
    setGrip(side, pos, quat) {
      m.compose(pos, quat, new T.Vector3(1, 1, 1)).multiply(inv[side]).decompose(p, q, s);
      const c = d.controllers[side];
      c.position.set(p.x, p.y, p.z);
      c.quaternion.set(q.x, q.y, q.z, q.w);
    },
  };
});

const press = async (page, side, id, holdMs = 0, minFrames = 3) => {
  await page.evaluate(([s, id]) => window.__xrd.controllers[s].updateButtonValue(id, 1), [side, id]);
  await frames(page, minFrames);
  if (holdMs) await page.waitForTimeout(holdMs);
  await page.evaluate(([s, id]) => window.__xrd.controllers[s].updateButtonValue(id, 0), [side, id]);
  await frames(page, 2);
};

/** Aim the right ray at a menu widget and click it with the trigger. */
const clickWidget = async (page, ref) => {
  const at = await page.evaluate((ref) => { const v = WF.menus.kit.locate(ref); return v && { x: v.x, y: v.y, z: v.z }; }, ref);
  if (!at) return false;
  await page.evaluate((at) => window.__H.aimAt('right', { x: 0.2, y: 1.3, z: -0.25 }, at), at);
  await frames(page, 3);
  await press(page, 'right', 'trigger');
  return true;
};

const fps = async (page, ms = 3000) => {
  const f0 = await page.evaluate(() => WF.frames);
  await page.waitForTimeout(ms);
  return ((await page.evaluate(() => WF.frames)) - f0) / (ms / 1000);
};

try {
  const { page, errors } = await openPage(browser, base + 'index.html', { xr: true, viewport: { width: 1280, height: 720 } });
  await page.waitForFunction(() => window.WF && WF.ready, null, { timeout: 90000 });
  await page.waitForFunction(() => !document.getElementById('btn-vr').disabled, null, { timeout: 30000 });
  // ------------------------------------------------------------------------------------------- a. enter VR
  await page.click('#btn-vr');
  await page.waitForFunction(() => WF.rig.mode === 'vr' && WF.state === 'lobby' && WF.menus.visible, null, { timeout: 60000 });
  await installHelpers(page);
  await page.evaluate(() => { window.__H.aimAt('right', { x: 0.25, y: 1.1, z: -0.3 }, { x: 0.25, y: 0, z: -0.6 }); window.__H.aimAt('left', { x: -0.25, y: 1.1, z: -0.3 }, { x: -0.25, y: 0, z: -0.6 }); });
  await frames(page, 4);
  const a = await page.evaluate(() => ({
    mode: WF.rig.mode, state: WF.state, menu: WF.menus.visible, errors: WF.errors.slice(), presenting: WF.rig.renderer.xr.isPresenting,
    eyes: WF.rig.renderer.xr.getCamera().cameras.length, hands: WF.rig.hands.map((h) => h.connected), pageHidden: document.getElementById('page').hidden,
    lead: WF.rig.displayLead, leadSource: WF.rig.leadSource,
  }));
  check(a.lead >= 0 && a.lead <= 0.06, `display lead in XR ${(a.lead * 1000).toFixed(1)} ms (source: ${a.leadSource})`);
  check(a.mode === 'vr' && a.presenting, `the VR button enters an immersive session (mode ${a.mode})`);
  check(a.state === 'lobby' && a.menu, `lobby with the menu (${a.state})`);
  check(a.eyes === 2, `the XR camera renders two eyes (${a.eyes})`);
  check(a.hands[0] && a.hands[1], 'both controllers connected');
  check(a.pageHidden, 'the DOM page is hidden in VR');
  check(a.errors.length === 0, `no errors on entering VR${a.errors.length ? ': ' + a.errors.join(' | ') : ''}`);
  info(`lobby frame rate in XR: ${(await fps(page)).toFixed(1)} fps`);
  if (shots) await page.screenshot({ path: path.join(shots, 'xr-lobby.png') });

  // grip pose read by the game = target ray × gripOffsetMatrix
  const g = await page.evaluate(() => {
    const T = WF.THREE, c = window.__xrd.controllers.right, h = WF.rig.hands[1];
    const cp = new T.Vector3(c.position.x, c.position.y, c.position.z), cq = new T.Quaternion(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w);
    const m = new T.Matrix4().compose(cp, cq, new T.Vector3(1, 1, 1)).multiply(window.__H.off.right);
    const p = new T.Vector3(), q = new T.Quaternion(); m.decompose(p, q, new T.Vector3());
    return { dp: p.distanceTo(h.position), dq: q.angleTo(h.quaternion) * 180 / Math.PI };
  });
  check(g.dp < 0.002 && g.dq < 0.5, `rig grip = IWER target ray × gripOffsetMatrix (Δ ${(g.dp * 1000).toFixed(2)} mm, ${g.dq.toFixed(2)}°)`);

  // ------------------------------------------------------------------------------------------- d. blade vs ray
  const ang = await page.evaluate(() => {
    const T = WF.THREE, out = {};
    for (const side of ['left', 'right']) {
      const q = new T.Quaternion().setFromRotationMatrix(window.__H.off[side]);
      const deg = (v) => ({ up: Math.asin(v.y) * 180 / Math.PI, side: Math.atan2(v.x, -v.z) * 180 / Math.PI });
      const at = (tilt) => { const r = tilt * Math.PI / 180; return new T.Vector3(0, -Math.sin(r), -Math.cos(r)).applyQuaternion(q); };
      const b0 = at(0), bt = at(WF.settings.get('bladeTiltDeg'));
      out[side] = { angle: Math.acos(-b0.z) * 180 / Math.PI, tilt0: deg(b0), tiltDefault: deg(bt) };
    }
    out.tilt = WF.settings.get('bladeTiltDeg');
    return out;
  });
  for (const side of ['left', 'right']) {
    const o = ang[side];
    info(`${side}: grip −Z vs target ray ${o.angle.toFixed(1)}°; ray straight ahead → blade (tilt 0) ${o.tilt0.up.toFixed(1)}° up, ${o.tilt0.side.toFixed(1)}° sideways; at the default tilt ${ang.tilt}° → ${o.tiltDefault.up.toFixed(1)}° up, ${o.tiltDefault.side.toFixed(1)}° sideways`);
  }

  // ------------------------------------------------------------------------------------------- b. menu with the ray
  await page.evaluate(() => WF.setAutoplay(false));
  const sel = await page.evaluate(() => ({ screen: WF.menus.screen, play: !!WF.menus.kit.locate('play') }));
  check(sel.play, `the songs screen shows PLAY (${sel.screen})`);
  // watch the states the game goes through
  await page.evaluate(() => { window.__states = []; let last = ''; setInterval(() => { if (WF.state !== last) { last = WF.state; window.__states.push(last); } }, 5); });
  await clickWidget(page, 'play');
  await page.waitForFunction(() => WF.state === 'lesson' || WF.errors.length, null, { timeout: 120000 }).catch(() => {});
  const les = await page.evaluate(() => ({ state: WF.state, phrases: WF.lesson && WF.lesson.phrases.length }));
  check(les.state === 'lesson' && les.phrases === 3, `the first PLAY with a weapon opens its lesson (${les.state}, ${les.phrases} phrases)`);
  await press(page, 'right', 'b-button');
  await page.waitForFunction(() => WF.state === 'playing' || WF.errors.length, null, { timeout: 120000 }).catch(() => {});
  check(await page.evaluate(() => WF.settings.get('hintsSeen').blade === 1), 'B skips it, and it will not come by itself again');
  const b1 = await page.evaluate(() => ({ states: window.__states.slice(), state: WF.state, bot: !!WF.bot, errors: WF.errors.slice() }));
  check(b1.states.includes('loading') && b1.state === 'playing', `PLAY with the ray and the trigger → loading → playing (${b1.states.join(' → ')})`);
  check(!b1.bot, 'no demo bot in VR (autoplay off)');
  // pause: hold B (the hold counts frame dt, which is clamped to 0.05 s per frame — slow frames need longer)
  const tb = Date.now();
  await page.evaluate(() => window.__xrd.controllers.right.updateButtonValue('b-button', 1));
  await page.waitForTimeout(600);
  await page.waitForFunction(() => WF.state === 'paused', null, { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => window.__xrd.controllers.right.updateButtonValue('b-button', 0));
  const b2 = await page.evaluate(() => ({ state: WF.state, menu: WF.menus.visible }));
  check(b2.state === 'paused' && b2.menu, `holding B pauses (${b2.state}, after ${Date.now() - tb} ms of real time)`);
  await frames(page, 3);
  await page.evaluate(() => { window.__states = []; });
  await clickWidget(page, 'resume');
  await page.waitForFunction(() => WF.state === 'playing', null, { timeout: 60000 }).catch(() => {});
  const b3 = await page.evaluate(() => ({ states: window.__states.slice(), state: WF.state }));
  check(b3.states[0] === 'resuming' && b3.state === 'playing', `つづける with the ray → resuming → playing (${b3.states.join(' → ')})`);

  // ------------------------------------------------------------------------------------------- c. real controller hits
  await page.evaluate(() => WF.quit());
  await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
  await page.evaluate(() => WF.settings.set('noFail', true)); // the wrong-direction phase must not end the run
  await page.evaluate(() => WF.startSong({ songId: 'wf-ignition', difficulty: 'easy', loadout: { left: 'blade', right: 'blade' }, envId: 'auto', autoplay: false }));
  await page.waitForFunction(() => WF.state === 'playing', null, { timeout: 120000 });
  const PLAY_S = Number(process.env.XR_SECONDS || 40); // song seconds of correct cuts, then 16 s of wrong directions
  const WRONG_FROM = PLAY_S;
  await page.evaluate(async (WRONG_FROM) => {
    const T = WF.THREE;
    const C = await import('./js/core/constants.js');
    const session = WF.session, chart = WF.run.chart;
    const R = (window.__R = { hit: 0, bad: 0, miss: 0, reasons: {}, wrong: { hit: 0, bad: 0, miss: 0, reasons: {} }, pulses: [0, 0], notes: 0, samples: 0 });
    const tally = (e, k, reason) => {
      if (!e || e.type !== 'note') return;
      if (e.t >= WRONG_FROM && e.dir >= 8) return; // ANY notes have no wrong direction
      const r = e.t >= WRONG_FROM ? R.wrong : R;
      r[k]++;
      if (reason) r.reasons[reason] = (r.reasons[reason] || 0) + 1;
    };
    session.on('hit', (h) => tally(h.entity, 'hit'));
    R.badLog = [];
    const r3 = (v) => v.toArray().map((x) => +x.toFixed(3));
    const kinOf = (i) => { const k = WF.kinematics.hands[i]; return { tip: r3(k.tip), prevTip: r3(k.prevTip), vel: r3(k.velocity), base: r3(k.baseVelocity), fresh: k.fresh }; };
    session.on('bad', (b) => { tally(b.entity, 'bad', b.reason); R.badLog.push({ t: +b.entity.t.toFixed(3), at: +WF.audio.songTime.toFixed(3), hand: b.hand, noteHand: b.entity.hand, dir: b.entity.dir, reason: b.reason, v: b.velocity.toArray().map((x) => +x.toFixed(2)), k: kinOf(b.hand) }); });
    session.on('miss', (m) => tally(m.entity, 'miss'));
    // count haptic pulses that reach the emulated gamepads
    for (const h of WF.rig.hands) {
      const act = h.source && h.source.gamepad && h.source.gamepad.hapticActuators && h.source.gamepad.hapticActuators[0];
      if (!act) continue;
      const orig = act.pulse.bind(act);
      act.pulse = (v, d) => { R.pulses[h.index]++; return orig(v, d); };
    }
    const tilt = WF.settings.get('bladeTiltDeg') * Math.PI / 180;
    const axis = new T.Vector3(0, -Math.sin(tilt), -Math.cos(tilt));
    const gq = new T.Quaternion().setFromUnitVectors(axis, new T.Vector3(0, 0, -1)); // blade points forward (−Z)
    const MID = 0.14 + 1.05 / 2, D = 0.35, E = 0.12;
    const eye = session.eyeHeight;
    const notes = chart.notes.filter((n) => n.kind === 'slash');
    R.notes = notes.length;
    const lane = (n) => ({ x: C.laneX(n.x), y: C.laneY(n.y, eye), z: C.HIT_Z.slash });
    const dirOf = (n) => { const v = C.DIR_VECTORS[n.dir < 8 ? n.dir : 4]; const s = n.t >= WRONG_FROM && n.dir < 8 ? -1 : 1; return [v[0] * s, v[1] * s]; };
    const at = (n, f) => { const p = lane(n), d = dirOf(n); return new T.Vector3(p.x + d[0] * D * f, p.y + d[1] * D * f, p.z); };
    const per = [notes.filter((n) => n.hand === 0), notes.filter((n) => n.hand === 1)];
    const rest = [new T.Vector3(-0.45, 1.0, -0.95), new T.Vector3(0.45, 1.0, -0.95)];
    const mid = new T.Vector3(), grip = new T.Vector3();
    const place = (h, now) => {
      const list = per[h];
      let i = 0;
      while (i < list.length && list[i].t + E < now) i++;
      const prev = list[i - 1], next = list[i];
      if (next && now >= next.t - E) mid.lerpVectors(at(next, -1), at(next, 1), (now - (next.t - E)) / (2 * E));
      else if (next) {
        // move to the start of the next cut well before its timing window opens (frames are far apart: the game
        // interpolates between two samples, so a late move would sweep through the note in the wrong direction)
        const from = prev ? at(prev, 1) : rest[h];
        const t1 = next.t - 0.45, t0 = Math.min(t1, Math.max(prev ? prev.t + 0.2 : -Infinity, next.t - 0.65));
        const k = now >= t1 ? 1 : now <= t0 ? 0 : (now - t0) / (t1 - t0);
        mid.lerpVectors(from, at(next, -1), k);
      } else if (prev) mid.copy(at(prev, 1));
      else mid.copy(rest[h]);
      grip.copy(mid).addScaledVector(new T.Vector3(0, 0, -1), -MID);
      window.__H.setGrip(h ? 'right' : 'left', grip, gq);
    };
    window.__player = setInterval(() => { const now = WF.audio.songTime; place(0, now); place(1, now); R.samples++; }, 4);
  }, WRONG_FROM);
  const playFps = await fps(page, 4000);
  await page.waitForFunction((s) => WF.audio.songTime > s || WF.state !== 'playing', PLAY_S, { timeout: (PLAY_S + 160) * 1000 });
  if (shots) await page.screenshot({ path: path.join(shots, 'xr-play.png') });
  await page.waitForFunction((s) => WF.audio.songTime > s || WF.state !== 'playing', PLAY_S + 16, { timeout: 180000 });
  const c = await page.evaluate(() => { clearInterval(window.__player); return { R: window.__R, state: WF.state, errors: WF.errors.slice(), pulse: WF.rig.hands.map((h) => typeof h.pulse) }; });
  const R = c.R, done = R.hit + R.bad + R.miss;
  info(`frame rate while playing in XR: ${playFps.toFixed(1)} fps; ${R.notes} slash notes in the chart`);
  info(`correct cuts: hit ${R.hit}  bad ${R.bad} ${JSON.stringify(R.reasons)}  miss ${R.miss}`);
  if (process.env.XR_DEBUG) console.log(JSON.stringify(R.badLog));
  info(`wrong directions: hit ${R.wrong.hit}  bad ${R.wrong.bad} ${JSON.stringify(R.wrong.reasons)}  miss ${R.wrong.miss}`);
  check(c.state === 'playing', `still playing after ${PLAY_S + 16} s of real controller input (${c.state})`);
  check(done >= 20 && R.hit >= done * 0.7, `≥ 70 % of the notes cut with real controller poses register as hits (${R.hit}/${done})`);
  check(R.pulses[0] > 0 && R.pulses[1] > 0, `haptic pulses reach both emulated controllers (${R.pulses.join(' / ')})`);
  const wd = R.wrong.hit + R.wrong.bad + R.wrong.miss;
  check(wd >= 5 && (R.wrong.reasons.direction || 0) >= wd * 0.7 && R.wrong.hit <= wd * 0.1, `cuts in the wrong direction give bad: direction (${R.wrong.reasons.direction || 0}/${wd}, hits ${R.wrong.hit})`);
  check(c.errors.length === 0, `no errors while playing in VR${c.errors.length ? ': ' + c.errors.join(' | ') : ''}`);

  // ------------------------------------------------------------------------------------------- e. blur, exit, re-enter
  await page.evaluate(() => window.__xrd.updateVisibilityState('visible-blurred'));
  await page.waitForFunction(() => WF.state === 'paused', null, { timeout: 30000 }).catch(() => {});
  check((await page.evaluate(() => WF.state)) === 'paused', 'the headset menu (visible-blurred) pauses the song');
  await page.evaluate(() => window.__xrd.updateVisibilityState('visible'));
  await frames(page, 3);
  check((await page.evaluate(() => WF.state)) === 'paused', 'focus again: still paused until the player chooses');
  await page.evaluate(() => WF.rig.exit());
  await page.waitForFunction(() => WF.state === 'title', null, { timeout: 30000 }).catch(() => {});
  const e1 = await page.evaluate(() => ({ state: WF.state, mode: WF.rig.mode, hidden: document.getElementById('page').hidden, playing: WF.audio.playing }));
  check(e1.state === 'title' && e1.mode === 'none' && !e1.hidden, `exiting VR returns to the title page (${JSON.stringify(e1)})`);
  await page.click('#btn-vr');
  await page.waitForFunction(() => WF.rig.mode === 'vr' && WF.state === 'lobby' && WF.menus.visible, null, { timeout: 60000 }).catch(() => {});
  const e2 = await page.evaluate(() => ({ state: WF.state, mode: WF.rig.mode, presenting: WF.rig.renderer.xr.isPresenting }));
  check(e2.mode === 'vr' && e2.presenting && e2.state === 'lobby', `entering VR a second time works (${JSON.stringify(e2)})`);
  await page.evaluate(() => WF.rig.exit());
  await page.waitForFunction(() => WF.state === 'title', null, { timeout: 30000 }).catch(() => {});

  const end = await page.evaluate(() => WF.errors.slice());
  const pageErrors = errors.filter((e) => !/favicon|sw\.js|manifest/.test(e));
  check(end.length === 0 && pageErrors.length === 0, `no errors in the whole run${end.length + pageErrors.length ? ': ' + [...end, ...pageErrors].slice(0, 8).join(' | ') : ''}`);
} catch (e) {
  check(false, 'xr test threw: ' + (e.stack || e.message));
} finally {
  await browser.close();
  srv.close();
}
console.log(fail.length ? `\n${fail.length} FAILED (${((Date.now() - t0) / 1000).toFixed(0)} s)` : `\nall ok (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail.length ? 1 : 0);
