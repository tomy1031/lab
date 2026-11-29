// tools/offline.mjs — the published build must work with no network at all:
// bundle → serve → open once (the service worker caches every file, the 3D models too) → go offline and stop
// the server → reload → the title page appears, all five planets load and draw from the cache, a flight starts.
//   node tools/offline.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from './bundle.mjs';
import { browser, serveApp } from './pw.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'starwanderer-'));
const { build, files } = bundle(root, dist);
console.log(`[offline] build ${build}, ${files} files to cache`);
const { srv, base } = await serveApp(dist);
const b = await browser();
const ctx = await b.newContext({ viewport: { width: 960, height: 540 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok ' : 'BAD'} ${msg}`); ok = ok && !!cond; };

await page.goto(base, { waitUntil: 'load' });
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(async () => {
  const keys = await caches.keys();
  const k = keys.find((x) => x.startsWith('starwanderer-'));
  return k && (await (await caches.open(k)).keys()).length > 0;
}, null, { timeout: 60000 });
const cached = await page.evaluate(async () => {
  const keys = await caches.keys();
  const k = keys.find((x) => x.startsWith('starwanderer-'));
  const list = k ? (await (await caches.open(k)).keys()).map((r) => r.url) : [];
  return { keys, n: list.length, glb: list.filter((u) => u.endsWith('.glb')).length };
});
check(cached.n === files, `service worker cached ${cached.n}/${files} files, ${cached.glb} of them 3D models (${cached.keys.join(', ')})`);
await page.waitForFunction(() => document.getElementById('offline').classList.contains('ok'), null, { timeout: 15000 });
check(true, `status: ${await page.textContent('#offline-text')}`);

// no network, no server
await ctx.setOffline(true);
await new Promise((r) => srv.close(r));
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__app && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 60000 });
check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline reload is served by the service worker');
check(await page.isVisible('#title'), 'the title page shows offline');
for (const id of ['home', 'wind', 'lake', 'clock', 'smoke']) {
  await page.evaluate((id) => window.__app.loadPlanet(id), id);
  await page.evaluate(() => new Promise((r) => { let k = 0; const f = () => (++k > 8 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  const info = await page.evaluate(() => ({ name: window.__app.planet.name, calls: window.__app.renderer.info.render.calls, actors: window.__app.planet.actors.length }));
  check(info.calls > 10, `offline: 「${info.name}」 draws (${info.calls} draw calls, ${info.actors} people and animals)`);
}
await page.click('#btn-play');
await page.evaluate(() => window.__app.takeOff('wind'));
await page.waitForFunction(() => window.__app.flight && window.__app.flight.dest, null, { timeout: 30000 });
check(true, 'offline: took off, the next planet was built from the cache while flying');
check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await b.close();
fs.rmSync(dist, { recursive: true, force: true });
process.exit(ok ? 0 : 1);
