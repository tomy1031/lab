// tools/shots.mjs — the pictures in docs/: preview.jpg (the lab page card: a deep turn at dusk, seen from
// behind on a PC) and vr-view.jpg (what you see in the headset, from Meta's emulator: the slope ahead,
// your mittens, the clock on your wrist, the rival).
//   node tools/shots.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { browser, serveApp } from './pw.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { srv, base } = await serveApp();
const b = await browser();

// 1. the card picture: the edge dug in on なだれの尾根, snow flying, the sun going down
{
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '?course=slide&shot', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__app);
  await page.evaluate(() => {
    const app = window.__app;
    app.renderer.setAnimationLoop(null);
    app.startRun();
    app.fast(6, (a) => a.state === 'ride');
    app.jumpTo(139, 19);
    app.run.av.s = 90;
    app.keys.down.add('ArrowRight'); app.fast(0.3);
    app.keys.down.add('ShiftLeft'); app.fast(0.32);
    app.keys.down.clear();
    for (const id of ['hud', 'topbar', 'big']) document.getElementById(id).style.display = 'none';
    app.draw(1 / 60);
  });
  await page.screenshot({ path: path.join(root, 'docs', 'preview.jpg'), type: 'jpeg', quality: 88 });
  console.log('wrote docs/preview.jpg');
  await page.close();
}

// 2. the view in the headset: the rival ahead, balloons, the clock on the wrist
{
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript({ path: require.resolve('iwer/build/iwer.min.js') });
  await page.addInitScript(() => {
    localStorage.clear();
    const d = new window.IWER.XRDevice(window.IWER.metaQuest3);
    d.installRuntime({ forceInstall: true });
    d.position.set(0, 1.7, 0);
    d.controllers.left.position.set(-0.24, 1.12, -0.42);
    d.controllers.right.position.set(0.28, 1.08, -0.4);
    window.__xrd = d;
  });
  await page.goto(base + '?course=hill', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__app && !document.getElementById('btn-vr').disabled);
  await page.click('#btn-vr');
  await page.waitForFunction(() => window.__app.state === 'vrmenu');
  await page.evaluate(async () => {
    const app = window.__app, d = window.__xrd, raf = () => new Promise((res) => requestAnimationFrame(res));
    app.autopilot = true;
    app.startRun();
    while (app.state === 'calib') await raf();
    app.fast(6, (a) => a.state === 'ride');
    app.jumpTo(150, 15);
    app.rival.run.rider.reset(157, app.course.cx(157) + 1.2, 15);
    app.run.rider.fuel = 0.7;
    // look a little down, as you do when you ride
    const q = new app.camera.quaternion.constructor().setFromAxisAngle(new app.camera.position.constructor(1, 0, 0), -0.24);
    d.quaternion.set(q.x, q.y, q.z, q.w);
    d.position.set(0.06, 1.55, 0);
    app.autopilot = false; // hands and head only: straight on
    for (let i = 0; i < 6; i++) await raf();
  });
  await page.screenshot({ path: path.join(root, 'docs', 'vr-view.jpg'), type: 'jpeg', quality: 84 });
  console.log('wrote docs/vr-view.jpg');
  await page.close();
}
await b.close();
srv.close();
