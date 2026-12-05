// tests/offline.mjs — the published build must work with no network at all and never touch a third-party host:
// bundle → serve → open once (online: a PC rally and the VR path in the emulator; every request is logged and must be
// same-origin) → wait until the service worker has cached every precache entry → go offline AND stop the server →
// reload → a PC rally is played (your racket returns the CPU's balls) and VR starts in the emulator, with zero failed
// requests and no page errors.
//   node tests/offline.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { bundle } from '../tools/bundle.mjs';
import { serve } from './serve.mjs';
import { launch } from './browser.mjs';
const require = createRequire(import.meta.url);
const IWER = require.resolve('iwer/build/iwer.min.js');

const log = (...a) => console.log('[offline]', ...a);
const fail = [];
const check = (c, m) => { log(c ? 'ok  ' : 'FAIL', m); if (!c) fail.push(m); };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'rally-court-'));
const { build, files } = bundle(root, dist);
const precache = JSON.parse(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8').match(/const PRECACHE = (\[.*\]);/)[1]);
log(`build ${build}: ${files} files, ${precache.length} to precache`);
const srv = await serve(0, dist);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1100, height: 640 } });
const reqs = [], failed = [], swTries = [], errors = [];
ctx.on('request', (r) => reqs.push(r.url()));
// the page's requests must all succeed; the worker's own network-first try for the page itself is expected to fail offline
ctx.on('requestfailed', (r) => (r.serviceWorker() ? swTries : failed).push(`${r.url()} (${r.failure()?.errorText})`));
ctx.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.url()} (${r.status()})`); });
const watch = (page) => {
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
};
const gameErrors = (page) => page.evaluate(() => [...(RC.errors || []), ...(RC.game.errors || [])]);
const PC = '?set=mode:rally,moveMode:auto,level:2&autoswing&seed=4&fast=2';

async function pcRally(page, label) {
  await page.waitForFunction(() => window.RC && window.RC.ready, null, { timeout: 60000 });
  await page.click('#play-pc');
  await page.waitForFunction(() => RC.game.sim.stats.shots >= 4, null, { timeout: 150000 }).catch(() => {});
  const st = await page.evaluate(() => ({ shots: RC.game.sim.stats.shots, mine: RC.game.events.filter((e) => e.type === 'hit' && e.who === 'p').length }));
  check(st.shots >= 4 && st.mine >= 1, `${label}: PC rally played (${st.shots} shots, ${st.mine} returned with your racket)`);
  const ge = await gameErrors(page);
  check(ge.length === 0, `${label}: no game errors ${ge.join(' | ')}`);
}
async function vr(label) {
  const page = await ctx.newPage();
  watch(page);
  await page.addInitScript({ path: IWER });
  await page.addInitScript(() => {
    const d = new window.IWER.XRDevice(window.IWER.metaQuest3);
    d.installRuntime({ forceInstall: true });
    d.position.set(0, 1.62, 0);
    window.__xrd = d;
    const xr = navigator.xr, rs = xr.requestSession.bind(xr);
    window.__xrFrames = 0;
    xr.requestSession = async (...a) => {
      const s = await rs(...a);
      const tick = () => { window.__xrFrames++; s.requestAnimationFrame(tick); };
      s.requestAnimationFrame(tick);
      return s;
    };
  });
  await page.goto(`${base}?lite&seed=7&set=mode:rally,moveMode:auto,level:1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.RC && window.RC.ready, null, { timeout: 60000 });
  await page.waitForFunction(() => !document.querySelector('#enter-vr').disabled, null, { timeout: 20000 });
  await page.click('#enter-vr');
  await page.waitForFunction(() => window.__xrFrames > 15 && RC.game.sim.phase === 'play', null, { timeout: 60000 }).catch(() => {});
  const st = await page.evaluate(() => ({ frames: window.__xrFrames, phase: RC.game.sim.phase }));
  check(st.frames > 15 && st.phase === 'play', `${label}: VR in the emulator renders and a ball is in play (${st.frames} XR frames, phase ${st.phase})`);
  await page.close();
}

// 1 — online, once
const page = await ctx.newPage();
watch(page);
await page.goto(base + PC, { waitUntil: 'load' });
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(async (n) => {
  const k = (await caches.keys()).find((x) => x.startsWith('rally-court-'));
  return k && (await (await caches.open(k)).keys()).length >= n;
}, precache.length, { timeout: 60000 });
const cached = await page.evaluate(async () => {
  const k = (await caches.keys()).find((x) => x.startsWith('rally-court-'));
  return (await (await caches.open(k)).keys()).map((r) => r.url);
});
const missing = precache.map((f) => new URL(f, base).href).filter((u) => !cached.includes(u));
check(missing.length === 0, `service worker cached all ${precache.length} precache entries${missing.length ? ' — missing ' + missing.join(', ') : ''}`);
await pcRally(page, 'online');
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
await pcRally(page, 'offline');
await vr('offline');
check(failed.length === 0, `offline: ${reqs.length - n0} requests, zero failed${failed.length ? ': ' + failed.join(', ') : ''} (the worker's network-first tries for the page: ${swTries.length}, answered from the cache)`);
check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);

await browser.close();
fs.rmSync(dist, { recursive: true, force: true });
log(fail.length ? `${fail.length} FAILED` : 'all passed');
process.exit(fail.length ? 1 : 0);
