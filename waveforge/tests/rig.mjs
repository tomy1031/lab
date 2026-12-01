// tests/rig.mjs — the XR rig (js/xr/rig.js, js/xr/desktop.js) in Meta's WebXR emulator (IWER, Quest 3) and in
// desktop mode, through dev/rig.html.
//   node tests/rig.mjs
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

const fails = [];
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };

const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const t0 = Date.now();

/** Wait until the rig has run n more frames. */
const frames = (page, n = 3) => page.evaluate((n) => new Promise((res) => {
  const f = window.__rig.frames + n;
  const w = () => (window.__rig.frames >= f ? res() : setTimeout(w, 4));
  w();
}), n);

/** Install a recorder in the loop: edge counters per hand, dt values, and an optional per-frame probe. */
const installRecorder = (page) => page.evaluate(() => {
  const z = () => ({ down: 0, up: 0, sq: 0, a: 0, b: 0, st: 0 });
  window.__rec = { hands: [z(), z()], dts: [], probe: null, probeOut: [] };
  window.__record = (dt) => {
    const R = window.__rec;
    R.dts.push(dt);
    if (R.dts.length > 400) R.dts.shift();
    for (const h of window.__rig.hands) {
      const c = R.hands[h.index];
      if (h.triggerDown) c.down++;
      if (h.triggerUp) c.up++;
      if (h.squeezeDown) c.sq++;
      if (h.aDown) c.a++;
      if (h.bDown) c.b++;
      if (h.stickDown) c.st++;
    }
    if (R.probe) R.probeOut.push(R.probe());
  };
});
const resetCounts = (page) => page.evaluate(() => { for (const c of window.__rec.hands) for (const k in c) c[k] = 0; });
const counts = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__rec.hands)));

try {
  // =========================================================================================== XR (IWER, Quest 3)
  {
    const { page, errors } = await openPage(browser, base + 'dev/rig.html', { xr: true, viewport: { width: 800, height: 450 } });
    await page.waitForFunction(() => window.__ready && window.__support, null, { timeout: 30000 });
    const sup = await page.evaluate(() => window.__support);
    check(sup.vr === true, `support() reports vr (${JSON.stringify(sup)})`);
    const noXr = await page.evaluate(async () => {
      const saved = Object.getOwnPropertyDescriptor(Navigator.prototype, 'xr') ? null : 1;
      const r = window.__rig;
      const nav = navigator.xr;
      try { Object.defineProperty(navigator, 'xr', { value: undefined, configurable: true }); } catch { return 'skip'; }
      const s = await r.support();
      Object.defineProperty(navigator, 'xr', { value: nav, configurable: true });
      return JSON.stringify(s) + (saved ? '' : '');
    });
    check(noXr === 'skip' || noXr === '{"vr":false,"ar":false}', `support() without navigator.xr → ${noXr}`);
    await installRecorder(page);
    await page.click('#vr');
    await page.waitForFunction(() => window.__rig.mode === 'vr' && window.__rig.renderer.xr.isPresenting, null, { timeout: 20000 });
    await frames(page, 5);
    const st = await page.evaluate(() => ({ log: window.__log.map((e) => e.ev + (e.mode ? ':' + e.mode : '')), c: window.__rig.hands.map((h) => h.connected), fb: window.__rig.renderer.xr.getFoveation(), cam: window.__rig.camera.parent === window.__rig.player }));
    check(st.log.includes('enter:vr'), `enter('vr') from a click emits enter (${st.log.join(',')})`);
    check(st.c[0] && st.c[1], `both hands connected (${st.c})`);
    check(st.cam, 'camera is a child of player');

    // ---- poses in the same frame: move both controllers continuously between frames, compare inside the loop
    const pose = await page.evaluate(async () => {
      const T = window.THREE, d = window.__xrd, R = window.__rec;
      const L = d.controllers.left, Rc = d.controllers.right;
      const cfg = window.IWER.metaQuest3.controllerConfig.layout;
      const off = [new T.Matrix4().fromArray(cfg.left.gripOffsetMatrix), new T.Matrix4().fromArray(cfg.right.gripOffsetMatrix)];
      const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
      let maxAim = 0, maxGrip = 0, maxAng = 0, moved = 0, n = 0;
      let last = null;
      R.probe = () => {
        const out = [];
        for (const [i, c] of [[0, L], [1, Rc]]) {
          const h = window.__rig.hands[i];
          const cp = new T.Vector3(c.position.x, c.position.y, c.position.z);
          const cq = new T.Quaternion(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w);
          maxAim = Math.max(maxAim, cp.distanceTo(h.aimPosition));
          maxAng = Math.max(maxAng, cq.angleTo(h.aimQuaternion));
          m.compose(cp, cq, s.set(1, 1, 1)).multiply(off[i]);
          m.decompose(p, q, s);
          maxGrip = Math.max(maxGrip, p.distanceTo(h.position));
          // grip / aim Object3D world matrices agree with the world fields
          h.grip.getWorldPosition(s);
          maxGrip = Math.max(maxGrip, s.distanceTo(h.position));
          out.push(h.position.x);
        }
        if (last !== null && Math.abs(out[1] - last) > 1e-4) moved++;
        last = out[1];
        n++;
        return 0;
      };
      const tStart = performance.now();
      const iv = setInterval(() => {
        const t = (performance.now() - tStart) / 1000;
        L.position.set(-0.25 + 0.2 * Math.sin(t * 7), 1.2 + 0.15 * Math.cos(t * 5), -0.4 + 0.1 * Math.sin(t * 3));
        Rc.position.set(0.25 + 0.25 * Math.sin(t * 6 + 1), 1.3 + 0.2 * Math.sin(t * 4), -0.5);
        const a = t * 2;
        L.quaternion.set(0, Math.sin(a / 2), 0, Math.cos(a / 2));
        Rc.quaternion.set(Math.sin(a / 3), 0, 0, Math.cos(a / 3));
      }, 3);
      await new Promise((r) => setTimeout(r, 1500));
      clearInterval(iv);
      R.probe = null;
      return { maxAim, maxGrip, maxAng, moved, n };
    });
    check(pose.n >= 10 && pose.moved >= pose.n * 0.5, `controllers moved in ${pose.moved} of ${pose.n} recorded frames`);
    check(pose.maxAim < 0.001, `aim pose = IWER controller pose in the same frame (max ${(pose.maxAim * 1000).toFixed(3)} mm, ${(pose.maxAng * 180 / Math.PI).toFixed(3)}°)`);
    check(pose.maxAng < 0.002, 'aim orientation matches');
    check(pose.maxGrip < 0.001, `grip pose = controller × grip offset, same frame (max ${(pose.maxGrip * 1000).toFixed(3)} mm)`);

    // ---- trigger edges with hysteresis
    await resetCounts(page);
    const seq = [0.6, 1, 0.5, 0.6, 0.4, 0.3, 0, 0.56, 0.2];
    const held = [];
    for (const v of seq) {
      await page.evaluate((v) => window.__xrd.controllers.right.updateButtonValue('trigger', v), v);
      await frames(page, 3);
      held.push(await page.evaluate(() => window.__rig.hands[1].triggerHeld));
    }
    let c = await counts(page);
    check(c[1].down === 2 && c[1].up === 2, `trigger: 2 downs / 2 ups for ${seq.join('→')} (got ${c[1].down} / ${c[1].up}; held ${held.map(Number).join('')})`);
    check(held.join() === [true, true, true, true, true, false, false, true, false].join(), 'trigger hysteresis: held above 0.35 once pressed');
    check(c[0].down === 0, 'left trigger untouched');
    await page.evaluate(() => window.__xrd.controllers.left.updateButtonValue('trigger', 1));
    await frames(page, 3);
    await page.evaluate(() => window.__xrd.controllers.left.updateButtonValue('trigger', 0));
    await frames(page, 3);
    c = await counts(page);
    check(c[0].down === 1 && c[0].up === 1 && c[1].down === 2, `left trigger: one press (${c[0].down}/${c[0].up})`);

    // ---- squeeze, thumbstick, buttons
    await resetCounts(page);
    const btn = async (hand, id, v) => { await page.evaluate(([h, id, v]) => window.__xrd.controllers[h].updateButtonValue(id, v), [hand, id, v]); await frames(page, 3); };
    for (const [hand, a, b] of [['left', 'x-button', 'y-button'], ['right', 'a-button', 'b-button']]) {
      await btn(hand, a, 1);
      const aH = await page.evaluate((i) => window.__rig.hands[i].aHeld, hand === 'left' ? 0 : 1);
      await btn(hand, a, 0);
      await btn(hand, b, 1);
      const bH = await page.evaluate((i) => window.__rig.hands[i].bHeld, hand === 'left' ? 0 : 1);
      await btn(hand, b, 0);
      await btn(hand, 'thumbstick', 1); await btn(hand, 'thumbstick', 0);
      await btn(hand, 'squeeze', 0.9); await btn(hand, 'squeeze', 0);
      check(aH && bH, `${hand}: ${a} / ${b} held flags`);
    }
    c = await counts(page);
    check(c[0].a === 1 && c[0].b === 1 && c[1].a === 1 && c[1].b === 1, `A/X and B/Y: one edge each per hand (L a${c[0].a} b${c[0].b}, R a${c[1].a} b${c[1].b})`);
    check(c[0].st === 1 && c[1].st === 1 && c[0].sq === 1 && c[1].sq === 1, `stick click and squeeze: one edge each (L ${c[0].st}/${c[0].sq}, R ${c[1].st}/${c[1].sq})`);
    check(c[0].down === 0 && c[1].down === 0, 'no trigger edges from other buttons');
    await page.evaluate(() => { window.__xrd.controllers.left.updateAxes('thumbstick', -0.5, -1); window.__xrd.controllers.right.updateAxes('thumbstick', 1, 0.8); });
    await frames(page, 3);
    const sticks = await page.evaluate(() => window.__rig.hands.map((h) => [h.stick.x, h.stick.y]));
    check(Math.abs(sticks[0][0] + 0.4318) < 0.01 && Math.abs(sticks[0][1] - 1) < 1e-6, `left stick: forward = +y, dead zone rescaled (${sticks[0].map((v) => v.toFixed(3))})`);
    check(Math.abs(sticks[1][0] - 1) < 1e-6 && Math.abs(sticks[1][1] + 0.7727) < 0.01, `right stick: back = −y (${sticks[1].map((v) => v.toFixed(3))})`);
    await page.evaluate(() => { window.__xrd.controllers.left.updateAxes('thumbstick', 0.1, -0.11); window.__xrd.controllers.right.updateAxes('thumbstick', 0, 0); });
    await frames(page, 3);
    const dz = await page.evaluate(() => window.__rig.hands[0].stick);
    check(dz.x === 0 && dz.y === 0, 'stick dead zone 0.12');

    // ---- head
    const head = await page.evaluate(async () => {
      const T = window.THREE, d = window.__xrd;
      d.position.set(0.3, 1.45, 0.2);
      const q = new T.Quaternion().setFromEuler(new T.Euler(-0.3, 0.6, 0, 'YXZ'));
      d.quaternion.set(q.x, q.y, q.z, q.w);
      const f = window.__rig.frames + 3;
      await new Promise((r) => { const w = () => (window.__rig.frames >= f ? r() : setTimeout(w, 4)); w(); });
      const r = window.__rig;
      const camW = new T.Vector3(); r.camera.getWorldPosition(camW);
      return { dp: r.head.position.distanceTo(new T.Vector3(0.3, 1.45, 0.2)), da: r.head.quaternion.angleTo(q), eye: r.eyeHeight, cam: camW.distanceTo(r.head.position) };
    });
    check(head.dp < 0.001 && head.da < 0.002, `head pose follows the headset (${(head.dp * 1000).toFixed(3)} mm, ${(head.da * 180 / Math.PI).toFixed(3)}°), eyeHeight ${head.eye.toFixed(3)}`);
    check(head.cam < 0.05, `rig.camera follows the head during the loop (${(head.cam * 1000).toFixed(1)} mm — three's union-frustum camera sits slightly behind the eyes)`);
    await page.evaluate(() => { window.__xrd.position.set(0, 1.6, 0); window.__xrd.quaternion.set(0, 0, 0, 1); });

    // ---- override
    await resetCounts(page);
    const ov = await page.evaluate(async () => {
      const T = window.THREE, r = window.__rig;
      const wait = (n) => new Promise((res) => { const f = r.frames + n; const w = () => (r.frames >= f ? res() : setTimeout(w, 4)); w(); });
      const pose = { position: new T.Vector3(1, 2, -1), quaternion: new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), 1), trigger: 0 };
      r.setOverride(1, pose);
      const immediate = r.hands[1].position.distanceTo(pose.position);
      await wait(3);
      const a = { d: r.hands[1].position.distanceTo(pose.position), aim: r.hands[1].aimPosition.distanceTo(pose.position), g: r.hands[1].grip.getWorldPosition(new T.Vector3()).distanceTo(pose.position), q: r.hands[1].quaternion.angleTo(pose.quaternion) };
      pose.trigger = 1; await wait(3); pose.trigger = 0.5; await wait(2); pose.trigger = 0; await wait(3);
      pose.position.set(1.2, 2, -1); await wait(2);
      const moved = r.hands[1].position.x;
      r.setOverride(1, null);
      await wait(3);
      const back = r.hands[1].aimPosition.distanceTo(new T.Vector3(window.__xrd.controllers.right.position.x, window.__xrd.controllers.right.position.y, window.__xrd.controllers.right.position.z));
      return { immediate, ...a, moved, back, conn: r.hands[1].connected };
    });
    c = await counts(page);
    check(ov.immediate < 1e-6 && ov.d < 1e-6 && ov.aim < 1e-6 && ov.g < 1e-6 && ov.q < 1e-6, 'setOverride: grip / aim / world fields take the pose (aim defaults to grip)');
    check(c[1].down === 1 && c[1].up === 1, `setOverride: trigger edges from pose.trigger (${c[1].down}/${c[1].up})`);
    check(Math.abs(ov.moved - 1.2) < 1e-6, 'setOverride: the pose object is re-read every frame');
    check(ov.back < 0.001 && ov.conn, `setOverride(null) gives the hand back to the controller (${(ov.back * 1000).toFixed(3)} mm)`);

    // ---- haptics
    const hp = await page.evaluate(async () => {
      const r = window.__rig, h = r.hands[1];
      const act = h.source.gamepad.hapticActuators[0];
      const last = () => { for (const s of Object.getOwnPropertySymbols(act)) if (act[s] && 'lastPulse' in act[s]) return act[s].lastPulse; return null; };
      let threw = false;
      try {
        h.pulse(0.5, 60);
        const a = last();
        h.pulse(0.3, 60);            // weaker while running: ignored
        const b = last();
        h.pulse(0.9, 30);            // stronger: overrides
        const c = last();
        h.pulse(NaN, -5); h.pulse(7, 1e9); r.hands[0].pulse(1, 10);
        r.settings.set('haptics', 0.5);
        await new Promise((res) => setTimeout(res, 80));
        r.hands[0].pulse(1, 20);
        const l0 = r.hands[0].source.gamepad.hapticActuators[0];
        let d = null; for (const s of Object.getOwnPropertySymbols(l0)) if (l0[s] && 'lastPulse' in l0[s]) d = l0[s].lastPulse;
        r.settings.set('haptics', 1);
        return { threw, a: a && a.value, same: a === b, c: c && c.value, d: d && d.value };
      } catch (e) { threw = String(e); return { threw }; }
    });
    check(!hp.threw && hp.a === 0.5 && hp.same && hp.c === 0.9, `pulse: does not throw, weaker pulse ignored while one runs, stronger overrides (${JSON.stringify(hp)})`);
    check(hp.d === 0.5, `pulse: scaled by settings.haptics (${hp.d})`);

    // ---- controller lost / back
    const lost = await page.evaluate(async () => {
      const r = window.__rig, L = window.__xrd.controllers.left;
      const wait = (n) => new Promise((res) => { const f = r.frames + n; const w = () => (r.frames >= f ? res() : setTimeout(w, 4)); w(); });
      L.updateButtonValue('trigger', 1); await wait(3);
      const before = r.hands[0].position.clone();
      L.connected = false; await wait(4);
      const a = { conn: r.hands[0].connected, kept: r.hands[0].position.distanceTo(before), held: r.hands[0].triggerHeld, right: r.hands[1].connected };
      L.updateButtonValue('trigger', 0);
      L.connected = true; await wait(4);
      return { ...a, back: r.hands[0].connected };
    });
    check(!lost.conn && lost.kept < 1e-9 && !lost.held && lost.right, `a lost controller: connected = false, last pose kept, buttons released (${JSON.stringify(lost)})`);
    check(lost.back, 'a controller that comes back is connected again');

    // ---- blur / focus
    const vis = await page.evaluate(async () => {
      const r = window.__rig, d = window.__xrd;
      const wait = (n) => new Promise((res) => { const f = r.frames + n; const w = () => (r.frames >= f ? res() : setTimeout(w, 4)); w(); });
      const n0 = window.__log.length;
      d.updateVisibilityState('visible-blurred'); await wait(4);
      const blurred = { conn: r.hands.map((h) => h.connected) };
      d.updateVisibilityState('visible');
      const f0 = r.frames;
      await wait(4);
      const i = window.__rec.dts.length - (r.frames - f0);
      return { ev: window.__log.slice(n0).map((e) => e.ev), blurred, dtAfter: window.__rec.dts.slice(Math.max(0, i - 1), i + 2), conn: r.hands.map((h) => h.connected) };
    });
    check(vis.ev.join() === 'blur,focus', `visibilitychange → blur, focus (${vis.ev.join()})`);
    check(!vis.blurred.conn[0] && !vis.blurred.conn[1] && vis.conn[0] && vis.conn[1], 'hands are not connected while blurred, back after focus');
    check(vis.dtAfter.includes(0), `dt = 0 on the frame after focus (${vis.dtAfter.map((v) => v.toFixed(3))})`);
    const dts = await page.evaluate(() => window.__rec.dts);
    check(dts.every((v) => v >= 0 && v <= 0.05), `dt within 0..0.05 (max ${Math.max(...dts).toFixed(3)})`);

    // ---- exit and re-enter, session ending by itself
    const ex = await page.evaluate(async () => {
      const r = window.__rig;
      const n0 = window.__log.length;
      await r.exit();
      return { ev: window.__log.slice(n0).map((e) => e.ev), mode: r.mode, pres: r.renderer.xr.isPresenting, conn: r.hands.map((h) => h.connected) };
    });
    check(ex.ev.join() === 'exit' && ex.mode === 'none' && !ex.pres && !ex.conn[0] && !ex.conn[1], `exit() → 'exit', mode none, hands off (${JSON.stringify(ex)})`);
    await frames(page, 3);
    await page.click('#vr');
    await page.waitForFunction(() => window.__rig.mode === 'vr' && window.__rig.hands[1].connected, null, { timeout: 20000 });
    check(true, 'a second enter works');
    const sys = await page.evaluate(async () => {
      const r = window.__rig;
      const n0 = window.__log.length;
      await r.renderer.xr.getSession().end();
      await new Promise((res) => setTimeout(res, 300));
      return { ev: window.__log.slice(n0).map((e) => e.ev), mode: r.mode, frames: r.frames };
    });
    check(sys.ev.join() === 'exit' && sys.mode === 'none', `session ended by the system → 'exit' (${sys.ev.join()})`);
    await frames(page, 3);
    check(true, 'the window loop keeps running after the session ends');
    // desktop ↔ vr switching
    await page.click('#desk');
    await page.waitForFunction(() => window.__rig.mode === 'desktop');
    await page.click('#vr');
    await page.waitForFunction(() => window.__rig.mode === 'vr' && window.__rig.hands[0].connected, null, { timeout: 20000 });
    const sw = await page.evaluate(async () => { await window.__rig.enter('desktop'); return { mode: window.__rig.mode, pres: window.__rig.renderer.xr.isPresenting, log: window.__log.slice(-3).map((e) => e.ev + (e.mode ? ':' + e.mode : '')) }; });
    check(sw.mode === 'desktop' && !sw.pres, `vr → desktop switches cleanly (${sw.log.join(',')})`);
    await page.click('#ar');
    await page.waitForFunction(() => window.__rig.mode === 'ar' && window.__rig.hands[1].connected, null, { timeout: 20000 });
    const ar = await page.evaluate(async () => {
      const r = window.__rig;
      const a = { alpha: r.renderer.getClearAlpha(), mode: r.renderer.xr.getSession().mode };
      await r.exit();
      return { ...a, after: r.renderer.getClearAlpha(), m: r.mode };
    });
    check(ar.alpha === 0 && ar.after === 1 && ar.m === 'none', `enter('ar'): immersive-ar with clear alpha 0, back to 1 after exit (${JSON.stringify(ar)})`);
    const lerr = await page.evaluate(() => window.__log.filter((e) => e.ev === 'error'));
    check(!errors.length && !lerr.length, `XR page: no errors ${errors.join(' | ')} ${JSON.stringify(lerr)}`);
    await page.close();
  }

  // =========================================================================================== desktop
  {
    const { page, errors } = await openPage(browser, base + 'dev/rig.html', { viewport: { width: 960, height: 540 } });
    await page.waitForFunction(() => window.__ready && window.__support, null, { timeout: 30000 });
    await installRecorder(page);
    await page.click('#desk');
    await page.waitForFunction(() => window.__rig.mode === 'desktop');
    await frames(page, 3);

    /** Distance (m) from the cursor's world point at the focus distance to the right hand's aim ray. */
    const rayErr = (x, y) => page.evaluate(([x, y]) => {
      const T = window.THREE, r = window.__rig, cam = r.camera, h = r.hands[1];
      const ndc = new T.Vector3((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1, 0.5).unproject(cam);
      const camPos = cam.getWorldPosition(new T.Vector3());
      const P = camPos.clone().add(ndc.sub(camPos).normalize().multiplyScalar(r.desktop.focus));
      const dir = new T.Vector3(0, 0, -1).applyQuaternion(h.aimQuaternion);
      const rel = P.clone().sub(h.aimPosition);
      const along = rel.dot(dir);
      const gripDir = new T.Vector3(0, 0, -1).applyQuaternion(h.quaternion);
      const gripOnRay = h.position.clone().sub(h.aimPosition).cross(dir).length();
      return { err: rel.sub(dir.clone().multiplyScalar(along)).length(), along, gripAlong: gripDir.dot(dir), gripOnRay, gripDist: h.position.distanceTo(camPos), q: h.aimQuaternion.toArray() };
    }, [x, y]);
    const pts = [[480, 270], [200, 120], [850, 470], [60, 500]];
    let worst = 0, qs = new Set(), g = null;
    for (const [x, y] of pts) {
      await page.mouse.move(x, y);
      await frames(page, 2);
      const r = await rayErr(x, y);
      worst = Math.max(worst, r.err);
      qs.add(r.q.map((v) => v.toFixed(3)).join());
      if (!g) g = r;
      if (r.along <= 0) worst = 1;
    }
    check(worst < 0.001 && qs.size === pts.length, `desktop: the aim ray passes through the cursor's world point at the focus distance (max ${(worst * 1000).toFixed(3)} mm, ${qs.size} distinct aims)`);
    check(g.gripAlong > 0.9999 && g.gripOnRay < 1e-6 && Math.abs(g.gripDist - 0.45) < 0.01, `desktop: grip on the aim ray, −Z along it, ${g.gripDist.toFixed(3)} m from the eye`);
    const st0 = await page.evaluate(() => ({ l: window.__rig.hands[0].connected, r: window.__rig.hands[1].connected }));
    check(!st0.l && st0.r, 'desktop: left hand not connected, right hand connected');

    // trigger
    await resetCounts(page);
    await page.mouse.move(480, 270);
    await page.mouse.down(); await frames(page, 3);
    const held = await page.evaluate(() => window.__rig.hands[1].triggerHeld);
    await page.mouse.up(); await frames(page, 3);
    await page.evaluate(() => { const c = window.__rig.renderer.domElement; const o = { clientX: 480, clientY: 270, button: 0, pointerId: 1, bubbles: true }; c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o)); });
    await frames(page, 3);
    let c = await counts(page);
    check(held && c[1].down === 2 && c[1].up === 2, `desktop: mouse down / up → trigger edges; a click inside one frame still counts (${c[1].down}/${c[1].up})`);

    // wheel
    await page.mouse.wheel(0, -120);
    await frames(page, 1);
    const w1 = await page.evaluate(() => window.__rig.hands[1].stick.y);
    await page.mouse.wheel(0, 240);
    await frames(page, 1);
    const w2 = await page.evaluate(() => window.__rig.hands[1].stick.y);
    await page.waitForTimeout(900);
    await frames(page, 2);
    const w3 = await page.evaluate(() => window.__rig.hands[1].stick.y);
    check(w1 > 0.2 && w2 < 0 && w3 === 0, `desktop: wheel → stick.y impulses that decay (${w1.toFixed(2)}, ${w2.toFixed(2)}, ${w3})`);

    // keys
    await resetCounts(page);
    await page.keyboard.press('Escape'); await frames(page, 2);
    await page.keyboard.press('b'); await frames(page, 2);
    await page.keyboard.down('a'); await frames(page, 2);
    const aH = await page.evaluate(() => window.__rig.hands[1].aHeld);
    await page.keyboard.up('a'); await frames(page, 2);
    c = await counts(page);
    check(c[1].b === 2 && c[1].a === 1 && aH && c[1].down === 0, `desktop: Esc / B → bDown, A → aDown (b ${c[1].b}, a ${c[1].a})`);

    // look around
    const look = await page.evaluate(() => window.__rig.head.quaternion.toArray());
    await page.mouse.move(600, 300);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(400, 250, { steps: 4 });
    await page.mouse.up({ button: 'right' });
    await frames(page, 2);
    const look2 = await page.evaluate(() => ({ yaw: window.__rig.desktop.yaw, pitch: window.__rig.desktop.pitch, q: window.__rig.head.quaternion.toArray(), trig: window.__rig.hands[1].triggerHeld }));
    c = await counts(page);
    check(look2.yaw > 0.5 && look2.pitch > 0.1 && look2.q.join() !== look.join() && c[1].down === 0, `desktop: right-drag turns the camera (yaw ${(look2.yaw * 57.3).toFixed(0)}°, pitch ${(look2.pitch * 57.3).toFixed(0)}°) without pulling the trigger`);
    const r2 = await rayErr(600, 300);
    check(r2.err < 0.001, `desktop: the ray still meets the cursor after turning (${(r2.err * 1000).toFixed(3)} mm)`);
    await page.mouse.move(100, 300);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(950, 530, { steps: 2 });
    await page.mouse.move(950, 0, { steps: 2 });
    await page.mouse.move(-2000, -2000, { steps: 2 });
    await page.mouse.up({ button: 'right' });
    const clamp = await page.evaluate(() => [window.__rig.desktop.yaw, window.__rig.desktop.pitch]);
    check(Math.abs(clamp[0]) <= 100 / 57.29 + 1e-6 && Math.abs(clamp[1]) <= 60 / 57.29 + 1e-6 && (Math.abs(clamp[0]) > 1.7 || Math.abs(clamp[1]) > 1.04), `desktop: look clamped (yaw ${(clamp[0] * 57.3).toFixed(0)}°, pitch ${(clamp[1] * 57.3).toFixed(0)}°)`);
    await page.mouse.dblclick(480, 270);
    await frames(page, 2);
    const rc = await page.evaluate(() => [window.__rig.desktop.yaw, window.__rig.desktop.pitch, window.__rig.head.position.toArray()]);
    check(rc[0] === 0 && rc[1] === 0 && Math.abs(rc[2][1] - 1.6) < 1e-9, 'desktop: double-click recentres; eye at 1.6 m');
    const menu = await page.evaluate(() => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); window.__rig.renderer.domElement.dispatchEvent(e); return e.defaultPrevented; });
    check(menu, 'desktop: no context menu on the canvas');

    // override in desktop mode, exit
    const ov = await page.evaluate(async () => {
      const T = window.THREE, r = window.__rig;
      const wait = (n) => new Promise((res) => { const f = r.frames + n; const w = () => (r.frames >= f ? res() : setTimeout(w, 4)); w(); });
      r.setOverride(0, { position: new T.Vector3(-0.3, 1, -0.4), quaternion: new T.Quaternion() });
      await wait(2);
      const a = { c: r.hands[0].connected, p: r.hands[0].position.toArray() };
      r.setOverride(0, null);
      await wait(2);
      const n0 = window.__log.length;
      await r.exit();
      await wait(2);
      return { ...a, after: r.hands[0].connected, ev: window.__log.slice(n0).map((e) => e.ev), mode: r.mode, right: r.hands[1].connected };
    });
    check(ov.c && ov.p[0] === -0.3 && !ov.after, 'desktop: setOverride drives the left hand, null releases it');
    check(ov.ev.join() === 'exit' && ov.mode === 'none' && !ov.right, `desktop: exit() → 'exit', mode none, right hand off (${ov.ev.join()})`);
    const vis = await page.evaluate(async () => {
      const r = window.__rig;
      await r.enter('desktop');
      const n0 = window.__log.length;
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      return window.__log.slice(n0).map((e) => e.ev);
    });
    check(vis.join() === 'blur,focus', `desktop: document visibility → blur / focus (${vis.join()})`);
    const perf = await page.evaluate(() => ({ fps: window.__rig.fps, frames: window.__rig.frames }));
    check(perf.fps > 0 && perf.frames > 10, `frames ${perf.frames}, fps ${perf.fps.toFixed(1)}`);
    check(!errors.length, `desktop page: no errors ${errors.join(' | ')}`);
    await page.close();
  }
} catch (e) {
  check(false, 'exception: ' + (e && e.stack || e));
} finally {
  await browser.close();
  srv.close();
}
console.log(`${fails.length ? 'FAIL' : 'ok'} rig: ${fails.length} failure(s) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(fails.length ? 1 : 0);
