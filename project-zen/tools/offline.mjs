// tools/offline.mjs — the published build must work with no network at all and never touch a third-party host:
// bundle → serve → open once (online: the PC bout and the VR path in the emulator; every request is logged and must be
// same-origin) → wait until the service worker has cached every precache entry → go offline AND stop the server →
// reload → PC: 「一 礼」 from the scroll, stand still, the bout runs (the enemy attacks, game time passes); VR starts in
// the emulator; docs/DESIGN.md opens — with zero failed requests and no page errors.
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
  await until(page, () => window.__app.state === 'menu').catch(async (e) => {
    console.log(`BAD ${label}: no menu after 「PC で遊ぶ」 (state ${await page.evaluate(() => window.__app.state)})`, errors);
    throw e;
  });
  const r = await page.evaluate(() => {
    const app = window.__app, g = app.game;
    const choose = (id) => {
      const p = app.plaques.find((x) => x.id === id), h = g.head.pos;
      const dx = p.pos[0] - h.x, dy = p.pos[1] - h.y, dz = p.pos[2] - h.z;
      app.test.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
      app.test.step(2);
      g.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
      app.test.step(3);
    };
    choose('stage1');
    const bow = app.state;
    app.test.look(0, -0.1); app.test.step(150);         // 礼: stand still
    const fight = app.state;
    const d = g.desktop, states = new Set();
    d.keys.add('Space');                                // breathe out: time runs
    for (let i = 0; i < 72 * 30 && app.state === 'fight'; i++) {
      const e = g.fight.enemies.find((x) => x.alive);
      if (e) states.add(e.state);
      app.test.run(1);
    }
    d.keys.clear();
    app.test.step(1);
    return { bow, fight, states: [...states], gameTime: app.time.gameTime, log: app.log.length, calls: g.renderer.info.render.calls };
  });
  check(r.bow === 'bow' && r.fight === 'fight', `${label}: 「一 礼」 chosen on the scroll, stood still → the bout (${r.bow} → ${r.fight})`);
  check(r.gameTime > 3 && (r.states.includes('windup') || r.states.includes('strike')),
    `${label}: the bout runs — ${r.gameTime.toFixed(1)} s of game time, the enemy went ${r.states.join(' / ')}, ${r.log} log events, ${r.calls} draw calls`);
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
  await until(page, () => window.__app.xrActive && window.__app.state === 'menu').catch(() => {});
  const st = await page.evaluate(() => {
    const app = window.__app;
    if (app.state !== 'menu') return { xr: app.xrActive, state: app.state };
    app.test.startStage(1);
    app.test.run(72 * 3);
    return { xr: app.xrActive, state: app.state, gameTime: app.time.gameTime };
  });
  check(st.xr && st.state === 'fight', `${label}: VR in the emulator — the scroll menu, then stage 一 (${st.state}, xr ${st.xr})`);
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
