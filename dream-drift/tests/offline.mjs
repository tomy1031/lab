// tests/offline.mjs — the published game must work with no network at all and never touch a third-party host:
//   bundle (tools/bundle.mjs) → serve on a free port → open → the service worker caches every precache entry
//   ONLINE : title → race with the keyboard; the camera-gesture path with a fake camera (MediaPipe + model load);
//            every request of the context goes to the local server (no CDN, no Google Fonts / storage).
//   OFFLINE: browser context offline AND server stopped → reload → title → race with the keyboard (render loop runs,
//            the karts move), gesture path again (wasm + model from the cache), the model fetch answers 200 —
//            with zero failed page requests, no page errors and no DD.errors.
//   node tests/offline.mjs          (temp files in $DD_TMP or the OS temp folder)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { bundle } from '../tools/bundle.mjs';

const require = createRequire(import.meta.url);
const serve = require('./serve.cjs');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = fs.mkdtempSync(path.join(process.env.DD_TMP || os.tmpdir(), 'dd-offline-'));
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) ok = false; };

const dist = path.join(work, 'dist');
const { build, files, mb } = bundle(root, dist);
console.log(`bundle: build ${build}, ${files} precache entries, ${mb} MB`);
const swText = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
const precache = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(swText)[1]);
check(precache.length === files && precache[0] === './' && swText.includes(`'${build}'`), `sw.js filled: build ${build}, ${precache.length} entries`);
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
check(html.indexOf('window.DREAMDRIFT_BUILD') > 0 && html.indexOf('window.DREAMDRIFT_BUILD') < html.indexOf('js/main.js'), 'index.html carries DREAMDRIFT_BUILD before main.js');
check(!/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'index.html references no external URL');
const MODEL = 'js/vendor/mediapipe/models/hand_landmarker.task';
check(precache.includes(MODEL) && precache.includes('js/vendor/mediapipe/wasm/vision_wasm_internal.wasm'), 'MediaPipe wasm and the hand model are precached');

const srv = await serve(0, dist);
const port = srv.address().port;
const base = `http://127.0.0.1:${port}/`;
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required',
    '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } });
await ctx.grantPermissions(['camera'], { origin: base.slice(0, -1) });

const log = { requests: [], failed: [], swFailed: [], bad: [], errors: [] };
ctx.on('request', (r) => log.requests.push(r.url()));
ctx.on('requestfailed', (r) => {
  const entry = `${r.url()} (${r.failure()?.errorText})`;
  (r.serviceWorker() ? log.swFailed : log.failed).push(entry); // the worker's own network-first try is expected to fail offline
});
ctx.on('response', (r) => { if (r.status() >= 400 && !r.request().serviceWorker()) log.bad.push(`${r.status()} ${r.url()}`); });
const watch = (page) => {
  page.on('pageerror', (e) => log.errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push('console: ' + m.text()); });
  return page;
};
const reset = () => { for (const k of Object.keys(log)) log[k] = []; };
const ready = (page) => page.waitForFunction(() => window.DD && window.DD.ready, null, { timeout: 120000 });
const waitScreen = (page, id) => page.waitForFunction((s) => window.DD.debug.state().screen === s, id, { timeout: 60000 });

/** title → control (keyboard) → setup → racer → race; drive 2 s of game time with ↑. */
async function race(page) {
  await page.keyboard.press('Enter'); await waitScreen(page, 's-control');
  await page.keyboard.press('Enter'); await waitScreen(page, 's-setup');
  await page.click('[data-act="setup-ok"]'); await waitScreen(page, 's-char');
  await page.click('[data-act="char-ok"]'); await waitScreen(page, 'race');
  await page.waitForFunction(() => { window.DD.debug.skipIntro(); return window.DD.debug.state().phase === 'race'; }, null, { timeout: 120000, polling: 500 });
  const s0 = await page.evaluate(() => window.DD.debug.state());
  const raf0 = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => (++n, performance.now() - t0 < 1000 ? requestAnimationFrame(f) : r(n)); requestAnimationFrame(f); }));
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => window.DD.debug.state().raceTime > 2, null, { timeout: 180000 });
  const s1 = await page.evaluate(() => window.DD.debug.state());
  await page.keyboard.up('ArrowUp');
  const others = s1.karts.filter((k, i) => i !== s1.karts.findIndex((q) => q.place === s1.me.place) && k.dist > s0.karts[i].dist + 1).length;
  return { moved: s1.me.raceDist - s0.me.raceDist, speed: s1.me.speed, others, karts: s1.karts.length, frames: raf0, drawCalls: s1.drawCalls };
}

/** title → control → ハンドジェスチャー: the camera starts (fake device) and MediaPipe + the model load. */
async function gestures(page) {
  await page.keyboard.press('Enter'); await waitScreen(page, 's-control');
  await page.click('[data-act="ctl-hands"]');
  await page.waitForFunction(() => !document.getElementById('hands-ok').disabled || /使えません/.test(document.getElementById('hand-status').textContent), null, { timeout: 180000 });
  return page.evaluate(() => (document.getElementById('hands-ok').disabled ? 'error: ' : 'ready (hand tracker running): ') + document.getElementById('hand-status').textContent);
}

const thirdParty = () => [...new Set(log.requests.filter((u) => /^https?:/.test(u) && new URL(u).host !== `127.0.0.1:${port}`).map((u) => new URL(u).host))];
const modelSize = fs.statSync(path.join(dist, MODEL)).size;

try {
  // ---------------- online ----------------
  const page = watch(await ctx.newPage());
  await page.goto(base + '?nosound&quality=low', { waitUntil: 'load' });
  await ready(page);
  check(await page.evaluate(() => navigator.serviceWorker.ready.then((r) => !!r.active)), 'service worker registered by the page and active');
  await page.waitForFunction(async ([name, urls]) => {
    const have = new Set((await (await caches.open(name)).keys()).map((r) => r.url));
    return urls.every((u) => have.has(u));
  }, [`dreamdrift-${build}`, precache.map((u) => new URL(u, base).href)], { timeout: 180000, polling: 1000 });
  check(true, `cache dreamdrift-${build} holds all ${precache.length} precache entries`);
  await page.reload({ waitUntil: 'load' }); await ready(page);
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'the page is controlled by the service worker');
  check(await page.evaluate(() => document.fonts.check('900 20px "M PLUS Rounded 1c"', 'ドリフト') && [...document.fonts].some((f) => f.family.includes('M PLUS') && f.status === 'loaded')), 'M PLUS Rounded 1c loads from the vendored woff2');
  let r = await race(page);
  check(r.moved > 3 && r.others >= 5 && r.frames > 0 && r.drawCalls > 0, `online race: kart moved ${r.moved.toFixed(1)}, ${r.others}/${r.karts - 1} others moved, ${r.frames} frames in 1 s, ${r.drawCalls} draw calls`);
  const gp = watch(await ctx.newPage());
  await gp.goto(base + '?nosound&quality=low', { waitUntil: 'load' }); await ready(gp);
  let hs = await gestures(gp);
  check(/^ready/.test(hs), `online gesture path: ${hs}`);
  await gp.close();
  const tp = thirdParty();
  check(tp.length === 0, `online: ${log.requests.length} requests, third-party hosts: ${tp.length ? tp.join(', ') : 'none'}`);
  check(log.failed.length === 0 && log.bad.length === 0, `online: no failed requests ${JSON.stringify([...log.failed, ...log.bad].slice(0, 5))}`);
  check(log.errors.length === 0, `online: no page errors ${JSON.stringify(log.errors.slice(0, 5))}`);

  // ---------------- offline: no network, no server ----------------
  reset();
  await ctx.setOffline(true);
  await new Promise((res) => { srv.close(res); srv.closeAllConnections?.(); });
  let gone = false;
  try { await fetch(base, { signal: AbortSignal.timeout(1500) }); } catch { gone = true; }
  check(gone, 'the server is really gone (direct fetch from node fails)');
  await page.goto(base + '?nosound&quality=low', { waitUntil: 'load' });
  await ready(page);
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline: page served by the service worker');
  r = await race(page);
  check(r.moved > 3 && r.others >= 5 && r.frames > 0 && r.drawCalls > 0, `offline race: kart moved ${r.moved.toFixed(1)} (speed ${r.speed.toFixed(1)}), ${r.others}/${r.karts - 1} others moved, ${r.frames} frames in 1 s, ${r.drawCalls} draw calls`);
  const m = await page.evaluate(async (u) => { const res = await fetch(u); return { status: res.status, bytes: (await res.arrayBuffer()).byteLength }; }, MODEL);
  check(m.status === 200 && m.bytes === modelSize, `offline: hand model fetch ${m.status}, ${m.bytes} bytes`);
  const gp2 = watch(await ctx.newPage());
  await gp2.goto(base + '?nosound&quality=low', { waitUntil: 'load' }); await ready(gp2);
  hs = await gestures(gp2);
  check(/^ready/.test(hs), `offline gesture path (fake camera, wasm + model from the cache): ${hs}`);
  await gp2.close();
  check(log.failed.length === 0 && log.bad.length === 0, `offline: ${log.requests.length} requests, zero failed ${JSON.stringify([...log.failed, ...log.bad].slice(0, 5))}`);
  console.log(`info offline: the worker's network-first try for the page failed as expected (${log.swFailed.length}) and the cache answered`);
  const ddErr = await page.evaluate(() => window.DD.errors.slice());
  check(log.errors.length === 0 && ddErr.length === 0, `offline: no page errors ${JSON.stringify([...log.errors, ...ddErr].slice(0, 5))}`);
  check(thirdParty().length === 0, 'offline: no third-party requests');
} catch (e) {
  check(false, 'exception: ' + (e && e.stack || e));
} finally {
  await browser.close();
  srv.close();
  fs.rmSync(work, { recursive: true, force: true });
}
console.log(ok ? 'OFFLINE TEST PASSED' : 'OFFLINE TEST FAILED');
process.exit(ok ? 0 : 1);
