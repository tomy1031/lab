// tools/shots.mjs — the pictures in docs/: preview.jpg (the lab page card: flying down the river of star dust
// toward とけい坂の星, the little town on its planet ahead) and vr-view.jpg (what you see in the headset, from
// Meta's emulator: みずかがみ星 at dusk, the boat keeper, the lantern by your side, a wisp over the water).
//   node tools/shots.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { browser, serveApp } from './pw.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { srv, base } = await serveApp();
const b = await browser();

// 1. the card picture
{
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '?star=wind&fly=clock', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__app && window.__app.flight && window.__app.flight.dest, null, { timeout: 60000 });
  await page.evaluate(async () => {
    const app = window.__app, f = app.flight;
    document.getElementById('hud').style.display = 'none';
    app.timeScale = 4;
    while (f.s < f.L - 175) await new Promise((r) => requestAnimationFrame(r));
    app.timeScale = 0.0001;
    app.input.pitch = -0.12;
    f.off.set(-1.2, -2.5);
    for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
  });
  await page.screenshot({ path: path.join(root, 'docs', 'preview.jpg'), type: 'jpeg', quality: 86 });
  console.log('wrote docs/preview.jpg');
  await page.close();
}

// 2. the view in the headset
{
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript({ path: require.resolve('iwer/build/iwer.min.js') });
  await page.addInitScript(() => {
    localStorage.clear();
    const d = new window.IWER.XRDevice(window.IWER.metaQuest3);
    d.installRuntime({ forceInstall: true });
    d.position.set(0, 1.6, 0);
    d.controllers.left.position.set(-0.3, 1.05, -0.35);
    d.controllers.right.position.set(0.32, 1.15, -0.4);
    window.__xrd = d;
  });
  await page.goto(base + '?star=lake', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__app && window.__app.state === 'planet', null, { timeout: 60000 });
  await page.evaluate(() => window.__app.startVR());
  await page.waitForFunction(() => window.__app.xrActive && window.__app.state === 'planet');
  await page.evaluate(async () => {
    const app = window.__app, d = window.__xrd, p = app.planet;
    const raf = () => new Promise((res) => requestAnimationFrame(res));
    app.test.goTo(1.2, 0.6, 2.8, -2.6);
    const q = new app.camera.quaternion.constructor().setFromAxisAngle(new app.camera.position.constructor(1, 0, 0), 0.08);
    d.quaternion.set(q.x, q.y, q.z, q.w);
    for (let i = 0; i < 120; i++) await raf();
    void p;
  });
  await page.screenshot({ path: path.join(root, 'docs', 'vr-view.jpg'), type: 'jpeg', quality: 84 });
  console.log('wrote docs/vr-view.jpg');
  await page.close();
}
await b.close();
srv.close();
