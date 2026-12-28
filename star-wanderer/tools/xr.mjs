// tools/xr.mjs — the real WebXR code path in Meta's emulator (IWER, Meta Quest 3 profile):
// enter VR → grip the lantern on its post → grip a sprout and pull your hand up 30 cm (all five) →
// stand in the volcano's updraft: point at ユラ's sign with the laser + trigger → spread both arms wide →
// take off: the rig never turns; tilt your arms (right hand up) → you slide left; both hands up → you rise →
// a comet's tail → land on ユラ → swing an arm at a 凪: a wave of wind hits it → grip the bell rope and pull
// it down 3 times → Y: the menu board, laser + trigger on 「つづける」 → right stick: a snap turn → leave VR.
//   npm i && node tools/xr.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { browser, serveApp } from './pw.mjs';

const require = createRequire(import.meta.url);
const IWER = process.env.IWER_PATH || require.resolve('iwer/build/iwer.min.js');
const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });
const shot = async (page, name) => { if (out) await page.screenshot({ path: path.join(out, name) }); };

const { srv, base } = await serveApp();
const b = await browser();
const page = await b.newPage({ viewport: { width: 1000, height: 560 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript({ path: IWER });
await page.addInitScript(() => {
  if (!sessionStorage.getItem('keep')) localStorage.clear();
  const d = new window.IWER.XRDevice(window.IWER.metaQuest3);
  d.installRuntime({ forceInstall: true });
  d.position.set(0, 1.6, 0);
  d.controllers.left.position.set(-0.25, 1.1, -0.3);
  d.controllers.right.position.set(0.25, 1.1, -0.3);
  window.__xrd = d;
});
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok ' : 'BAD'} ${msg}`); ok = ok && !!cond; };
const until = (fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 50 });
const ev = (fn, arg) => page.evaluate(fn, arg);

await page.goto(base, { waitUntil: 'load' });
await until(() => window.__app && !document.getElementById('btn-vr').disabled && document.getElementById('loading').classList.contains('hidden'), null, 60000);
await page.click('#btn-vr');
await until(() => window.__app.xrActive && window.__app.state === 'planet');
await ev(() => {
  const app = window.__app, d = window.__xrd;
  const V = app.camera.position.constructor, Q = app.camera.quaternion.constructor;
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const ctl = (s) => d.controllers[s === 'L' ? 'left' : 'right'];
  Object.assign(window, { __V: V, __Q: Q, __frame: frame, __ctl: ctl });
  window.__frames = async (n) => { for (let i = 0; i < n; i++) await frame(); };
  // put a controller at a world point (the play space = the rig: dolly position + its yaw)
  window.__handTo = (side, w) => {
    const l = w.clone().sub(app.dolly.position).applyQuaternion(app.dolly.quaternion.clone().invert());
    ctl(side).position.set(l.x, l.y, l.z);
  };
  window.__handLocal = (side, x, y, z) => ctl(side).position.set(x, y, z);
  window.__aimAt = async (side, target) => {
    const c = ctl(side);
    for (let i = 0; i < 4; i++) {
      await frame();
      const h = app.hands.find((x) => x.side === (side === 'L' ? 'left' : 'right'));
      const m = h.ray.matrixWorld;
      const o = new V().setFromMatrixPosition(m), dir = new V(0, 0, -1).transformDirection(m);
      const fix = new Q().setFromUnitVectors(dir, target.clone().sub(o).normalize());
      const dq = new Q().setFromRotationMatrix(app.dolly.matrixWorld);
      const fixLocal = dq.clone().invert().multiply(fix).multiply(dq);
      const q = new Q(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w).premultiply(fixLocal);
      c.quaternion.set(q.x, q.y, q.z, q.w);
    }
    await frame();
  };
  window.__btn = async (side, id, v = 1) => { ctl(side).updateButtonValue(id, v); await frame(); await frame(); };
  window.__press = async (side, id) => { await window.__btn(side, id, 1); await window.__btn(side, id, 0); };
});
await ev(() => window.__frames(6));
check(await ev(() => window.__app.hands.filter((h) => h.connected).length === 2), 'entered VR: two controllers, a hand on each');
await shot(page, 'xr-home.png');
await ev(() => window.__frames(90));
check(await ev(() => window.__app.guideBoard.mesh.visible && window.__app.marker.visible), `the first hint is there without anybody speaking: 「${await ev(() => window.__app.guideBoard.text)}」`);

// grip the lantern
const lantern = await ev(async () => {
  const app = window.__app;
  const w = app.lantern.group.getWorldPosition(new window.__V());
  window.__handTo('R', w);
  await window.__frames(3);
  await window.__btn('R', 'squeeze', 1);
  await window.__frames(3);
  await window.__btn('R', 'squeeze', 0);
  window.__handLocal('R', 0.25, 1.1, -0.3);
  await window.__frames(30);
  return { lit: app.lantern.lit, onPost: app.planet.status().lanternOnPost };
});
check(lantern.lit && !lantern.onPost, 'reached for the lantern and gripped: ぽう lights up and floats by your body');

// pull the five sprouts: grip at the tip, raise the hand 30 cm
const pulls = await ev(async () => {
  const app = window.__app, p = app.planet;
  const res = [];
  for (const [i, sp] of p.debug.sprouts.entries()) {
    const x = sp.x, z = sp.z;
    app.test.goTo(x, z + 0.6, x, z);
    await window.__frames(3);
    const tip = p.debug.sprouts[i].m.localToWorld(new window.__V(0, 0.88, 0));
    window.__handTo('R', tip);
    await window.__frames(2);
    await window.__btn('R', 'squeeze', 1);
    for (let k = 1; k <= 8; k++) { window.__handTo('R', tip.clone().add(new window.__V(0, 0.04 * k, 0))); await window.__frame(); }
    await window.__btn('R', 'squeeze', 0);
    await window.__frames(2);
    res.push(p.status().sprouts);
  }
  window.__handLocal('R', 0.25, 1.1, -0.3);
  return { res, home: app.save.home };
});
check(pulls.res.join() === '1,2,3,4,5' && pulls.home === 1, `gripped each sprout and pulled up 32 cm: ${pulls.res.join(' → ')} (the one on the rock too)`);

// the volcano: point at ユラ, trigger, spread the arms
const toff = await ev(async () => {
  const app = window.__app, [vx, vz] = app.planet.debug.volcano;
  app.test.goTo(vx + 0.6, vz + 0.5, vx, vz - 6);
  await window.__frames(8);
  const shown = app.signGroup.visible;
  const s = app.signs.find((x) => x.id === 'wind');
  await window.__aimAt('R', s.group.getWorldPosition(new window.__V()));
  await window.__press('R', 'trigger');
  const chosen = app.chosen?.id;
  window.__handLocal('L', -0.75, 1.35, -0.1);
  window.__handLocal('R', 0.75, 1.35, -0.1);
  for (let i = 0; i < 60 && !app.flight; i++) await window.__frame();
  return { shown, chosen, flying: !!app.flight };
});
check(toff.shown && toff.chosen === 'wind' && toff.flying, 'in the updraft: laser + trigger on ユラ, both arms spread wide → took off');
await ev(() => { window.__app.timeScale = 3; });
await until(() => window.__app.flight && window.__app.flight.phase === 'cruise', null, 30000);
await shot(page, 'xr-flight.png');

// arm-wings: right hand up / left hand down → slide left; both hands up → rise. The rig never turns.
const steer = await ev(async () => {
  const app = window.__app, f = app.flight;
  const o0 = f.off.clone();
  window.__handLocal('L', -0.7, 1.15, -0.1);
  window.__handLocal('R', 0.7, 1.65, -0.1);
  await window.__frames(40);
  const left = f.off.x - o0.x;
  const o1 = f.off.clone();
  window.__handLocal('L', -0.7, 1.75, -0.1);
  window.__handLocal('R', 0.7, 1.75, -0.1);
  await window.__frames(40);
  const up = f.off.y - o1.y;
  window.__handLocal('L', -0.3, 1.0, -0.2);
  window.__handLocal('R', 0.3, 1.0, -0.2);
  const q = app.dolly.quaternion;
  return { left, up, turned: Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z), vig: app.vignette.material.uniforms.uS.value };
});
check(steer.left < -1 && steer.up > 1, `arm-wings: right hand up → slid ${steer.left.toFixed(1)} m (left); both hands up → rose ${steer.up.toFixed(1)} m`);
check(steer.turned < 1e-6 && steer.vig > 0.05, `the view was never turned or rolled (${steer.turned}); comfort vignette on (${steer.vig.toFixed(2)})`);
await until(() => window.__app.state === 'planet' && window.__app.planet.id === 'wind', null, 120000);
const landed = await ev(() => ({ dust: window.__app.save.dust }));
check(true, `landed on ユラ (${landed.dust} star dust in the lantern)`);
await ev(() => { window.__app.timeScale = 1; });

// swing an arm at a 凪
const swing = await ev(async () => {
  const app = window.__app, p = app.planet, m = p.debug.mills[0];
  const l = Math.hypot(m.x, m.z);
  app.test.goTo(m.x - (m.x / l) * 6, m.z - (m.z / l) * 6, m.x, m.z);
  await window.__frames(4);
  const hits0 = p.status().nagi[0];
  // a fast forward swing (about 3 m/s)
  for (let k = 0; k < 8; k++) { window.__handLocal('R', 0.3, 1.3, 0.3 - k * 0.16); await new Promise((r) => requestAnimationFrame(r)); }
  for (let i = 0; i < 90 && p.status().nagi[0] === hits0; i++) await window.__frame();
  return { hits0, hits: p.status().nagi[0] };
});
check(swing.hits > swing.hits0, `swung the right arm toward a 凪: a wave of wind hit it (${swing.hits0} → ${swing.hits} of 4)`);
await shot(page, 'xr-wind.png');

// the bell rope: grip and pull down 30 cm, three times
const bell = await ev(async () => {
  const app = window.__app, p = app.planet, d = p.debug;
  for (const n of d.nagi) { n.m.hits = 3; }
  for (const n of d.nagi) { n.m.hits = 4; d.clearNagi(n); }
  await window.__frames(2);
  const [rx, rz] = d.rope;
  app.test.goTo(rx, rz + 0.5, rx, rz - 3);
  await window.__frames(4);
  for (let k = 0; k < 3; k++) {
    const kw = d.knot.getWorldPosition(new window.__V());
    window.__handTo('L', kw);
    await window.__frames(2);
    await window.__btn('L', 'squeeze', 1);
    for (let j = 1; j <= 8; j++) { window.__handTo('L', kw.clone().add(new window.__V(0, -0.04 * j, 0))); await window.__frame(); }
    await window.__btn('L', 'squeeze', 0);
    window.__handLocal('L', -0.25, 1.1, -0.3);
    await window.__frames(20);
  }
  return p.status().rings;
});
check(bell === 3, `gripped the bell rope and pulled it down three times: rang ${bell}`);

// Y: the menu; laser + trigger on つづける
const menu = await ev(async () => {
  const app = window.__app;
  await window.__press('L', 'y-button');
  const open = app.paused && app.menuBoard.mesh.visible;
  const bb = app.menuBoard.buttons.find((x) => x.id === 'resume');
  const p = app.menuBoard;
  const w = p.mesh.localToWorld(new window.__V(((bb.x + bb.w / 2) / p.w - 0.5) * p.wm, (0.5 - (bb.y + bb.h / 2) / p.h) * p.hm, 0));
  await window.__aimAt('R', w);
  await window.__press('R', 'trigger');
  return { open, after: app.paused };
});
check(menu.open && !menu.after, 'Y: the menu board floats in front; laser + trigger on 「つづける」 closes it');

// snap turn
const snap = await ev(async () => {
  const app = window.__app;
  const y0 = app.dolly.rotation.y;
  window.__ctl('R').updateAxes('thumbstick', 1, 0);
  await window.__frames(4);
  window.__ctl('R').updateAxes('thumbstick', 0, 0);
  await window.__frames(2);
  return (app.dolly.rotation.y - y0) * 57.2958;
});
check(Math.abs(Math.abs(snap) - 30) < 0.5, `right stick: one snap turn of ${snap.toFixed(0)}° (no smooth turning)`);

// leave VR
await ev(() => window.__app.renderer.xr.getSession().end());
await until(() => !window.__app.xrActive && window.__app.state === 'title', null, 10000);
check(await page.isVisible('#title'), 'left VR: back to the title page');
check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''}`);
await b.close();
srv.close();
process.exit(ok ? 0 : 1);
