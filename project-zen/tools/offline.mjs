// tools/offline.mjs — the published build must work with no network at all and never touch a third-party host:
// bundle → serve → open once (online: the PC bout and the VR path in the emulator; every request is logged and must be
// same-origin) → wait until the service worker has cached every precache entry → go offline AND stop the server →
// reload → PC: a scene runs (they shoot, game time passes, the city is drawn); VR starts in the emulator; docs/DESIGN.md opens — with zero failed requests and no page errors.
//   node tools/offline.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { bundle } from './bundle.mjs';
import { browser, serveApp } from './pw.mjs';
const require = createRequire(import.meta.url);
const IWER = process.env.IWER_PATH || require.resolve('iwer/build/iwer.min.js');

let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok ' : 'BAD'} ${msg}`); ok = ok && !!cond; };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'project-zen-'));
const { build, files } = bundle(root, dist);
const precache = JSON.parse(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8').match(/const PRECACHE = (\[.*\]);/)[1]);
console.log(`[offline] build ${build}: ${files} files, ${precache.length} to precache`);
const { srv, base } = await serveApp(dist);
const b = await browser();
const ctx = await b.newContext({ viewport: { width: 960, height: 560 } });
const reqs = [], failed = [], swTries = [], errors = [];
ctx.on('request', (r) => reqs.push(r.url()));
// the page's requests must all succeed; the worker's own network-first try for the page itself is expected to fail offline
ctx.on('requestfailed', (r) => (r.serviceWorker() ? swTries : failed).push(`${r.url()} (${r.failure()?.errorText})`));
ctx.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.url()} (${r.status()})`); });
const watch = (page) => {
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
};
const until = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 50 });

async function pcBout(page, label) {
  await until(page, () => window.__app && document.getElementById('loading').classList.contains('hidden'), null, 60000);
  await page.click('#btn-pc');
  const r = await page.evaluate(() => {
    const app = window.__app, g = app.game;
    g.god = true; g.play('train'); g.desktop.keys.add('Space'); app.run(72 * 6); g.desktop.keys.clear(); app.draw();
    return { state: app.state, world: g.world.name, gameTime: g.sceneT, shots: app.log.filter((l) => l.type === 'shoot').length, ...app.info() };
  });
  check(r.state === 'play' && r.gameTime > 2 && r.shots > 0, `${label}: the game runs — ${r.gameTime.toFixed(1)} s of game time, ${r.shots} shots at the player`);
  check(r.tris > 100000, `${label}: the city is there (${r.world}: ${r.tris} triangles, ${r.calls} draw calls)`);
}
async function vr(label) {
  const page = await ctx.newPage();
  watch(page);
  await page.addInitScript({ path: IWER });
  await page.addInitScript(() => {
    const d = new window.IWER.XRDevice(window.IWER.metaQuest3);
    d.installRuntime({ forceInstall: true });
    d.position.set(0, 1.6, 0);
    d.controllers.left.position.set(-0.2, 1.15, -0.3);
    d.controllers.right.position.set(0.2, 1.15, -0.3);
    window.__xrd = d;
  });
  await page.goto(base + '?test=1&seed=5', { waitUntil: 'load' });
  await until(page, () => window.__app && !document.getElementById('btn-vr').disabled, null, 60000);
  await page.click('#btn-vr');
  await until(page, () => window.__app.state === 'intro').catch(() => {});
  const st = await page.evaluate(() => { const app = window.__app, xr = app.game.renderer.xr.isPresenting, hub = app.state; app.game.stopBell(app.game.hands[1]); app.game.pick('go'); return { xr, hub, state: app.state }; });
  check(st.xr && st.hub === 'intro' && st.state === 'play', `${label}: VR in the emulator — the bell, then the first scene (${st.hub} → ${st.state})`);
  await page.close();
}

// 1 — online, once
const page = await ctx.newPage();
watch(page);
await page.goto(base + '?test=1&seed=11', { waitUntil: 'load' });
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(async (n) => {
  const k = (await caches.keys()).find((x) => x.startsWith('project-zen-'));
  return k && (await (await caches.open(k)).keys()).length >= n;
}, precache.length, { timeout: 60000 });
const cached = await page.evaluate(async () => {
  const k = (await caches.keys()).find((x) => x.startsWith('project-zen-'));
  return (await (await caches.open(k)).keys()).map((r) => r.url);
});
const missing = precache.map((f) => new URL(f, base).href).filter((u) => !cached.includes(u));
check(missing.length === 0, `service worker cached all ${precache.length} precache entries${missing.length ? ' — missing ' + missing.join(', ') : ''}`);
await pcBout(page, 'online');
await vr('online');
const foreign = [...new Set(reqs.filter((u) => /^https?:/.test(u) && new URL(u).origin !== new URL(base).origin))];
check(foreign.length === 0, `online: ${reqs.length} requests, none to a third-party host${foreign.length ? ': ' + foreign.join(', ') : ''}`);

// 2 — no network, no server
await ctx.setOffline(true);
srv.closeAllConnections?.();
await new Promise((r) => srv.close(r));
failed.length = 0; errors.length = 0;
const n0 = reqs.length;
await page.reload({ waitUntil: 'load' });
check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline: the reload is served by the service worker');
await pcBout(page, 'offline');
await vr('offline');
const md = await page.evaluate(() => fetch('docs/DESIGN.md').then((r) => (r.ok ? r.text() : '')).catch(() => ''));
check(md.length > 1000, `offline: the linked docs/DESIGN.md comes from the cache (${md.length} chars)`);
check(failed.length === 0, `offline: ${reqs.length - n0} requests, zero failed${failed.length ? ': ' + failed.join(', ') : ''} (the worker's network-first tries for the page: ${swTries.length}, answered from the cache)`);
check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);

await b.close();
fs.rmSync(dist, { recursive: true, force: true });
console.log(ok ? '[offline] all passed' : '[offline] FAILED');
process.exit(ok ? 0 : 1);
