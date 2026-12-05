// tests/offline.mjs — KHMER GT must start and play with no network at all, and never needs a third-party host:
// bundle (tools/bundle.mjs, as site/build.mjs does) → serve on a free port → open in headless Chromium → title →
// race (throttle held) → every precache entry is in the service worker's cache → context offline AND server stopped →
// reload → title → race again, and the hand-tracking model (MediaPipe JS + wasm + hand_landmarker.task) loads from the
// cache (no camera needed). Checks: zero failed requests offline, no page errors, no third-party request at all.
//   npm install && node tests/offline.mjs
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { bundle } from '../tools/bundle.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'khmergt-offline-'));
const dist = path.join(work, 'dist');
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) ok = false; };

const { build, files } = bundle(root, dist, 'offlinetest1');
const precache = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8'))[1]);
console.log(`bundle: build ${build}, ${files} precache entries`);
for (const f of ['js/vendor/three/three.module.js', 'js/vendor/three/three.core.js', 'js/vendor/three/addons/utils/BufferGeometryUtils.js',
  'js/vendor/mediapipe/vision_bundle.mjs', 'js/vendor/mediapipe/wasm/vision_wasm_internal.wasm', 'js/vendor/mediapipe/hand_landmarker.task',
  'css/fonts/orbitron-latin-900-normal.woff2']) check(precache.includes(f), `precached: ${f}`);
const shipped = fs.readFileSync(path.join(dist, 'index.html'), 'utf8') + fs.readFileSync(path.join(dist, 'css', 'style.css'), 'utf8');
check(!/https?:\/\/(?!www\.w3\.org)/.test(shipped.replace(/<a [^>]*>/g, '')), 'index.html / style.css reference no external host');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
let phase = 'online';
const thirdParty = []; const failed = { online: [], offline: [] }; const errors = [];
ctx.on('request', (q) => { const u = q.url(); if (/^https?:/.test(u) && !u.startsWith(base)) thirdParty.push(`${phase} ${u}`); });
ctx.on('requestfailed', (q) => failed[phase].push(`${q.url()} ${q.failure()?.errorText}`));
page.on('pageerror', (e) => errors.push(`${phase} pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`${phase} console: ${m.text()}`); });

async function play() {
  await page.waitForFunction(() => window.KHMER_GT?.ready, null, { timeout: 90000 });
  await page.evaluate(() => window.KHMER_GT.startRace());
  await page.waitForFunction(() => window.KHMER_GT.getRaceInfo().raceState === 'racing', null, { timeout: 60000 });
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => window.KHMER_GT.getRaceInfo().playerKmh > 20, null, { timeout: 60000 }).catch(() => {});
  await page.keyboard.up('ArrowUp');
  return page.evaluate(() => window.KHMER_GT.getRaceInfo());
}

try {
  await page.goto(base, { waitUntil: 'load' });
  let info = await play();
  check(info.raceState === 'racing' && info.playerKmh > 20, `online: race runs (${info.courseId}, ${info.carCount} cars, ${info.playerKmh.toFixed(0)} km/h)`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async ([name, urls]) => {
    const have = new Set((await (await caches.open(name)).keys()).map((r) => r.url));
    return urls.every((u) => have.has(u));
  }, [`khmergt-${build}`, precache.map((u) => new URL(u, base).href)], { timeout: 120000 });
  check(true, `cache khmergt-${build} holds all ${precache.length} precache entries`);

  phase = 'offline';
  await ctx.setOffline(true);
  await new Promise((r) => { srv.close(r); srv.closeAllConnections(); });
  let gone = false;
  try { await fetch(base, { signal: AbortSignal.timeout(1500) }); } catch { gone = true; }
  check(gone, 'the server is really gone');
  await page.reload({ waitUntil: 'load' });
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline reload: served by the service worker');
  info = await play();
  check(info.raceState === 'racing' && info.playerKmh > 20, `offline: race runs (${info.playerKmh.toFixed(0)} km/h)`);
  check(await page.evaluate(() => document.fonts.check('900 20px Orbitron')), 'offline: the Orbitron font is loaded');
  const hands = await page.evaluate(async () => {
    try {
      const { HandTracker } = await import('./js/engine/hands.js');
      const lm = await HandTracker.createLandmarker();
      const ok = typeof lm.detectForVideo === 'function'; lm.close(); return ok ? 'ok' : 'no landmarker';
    } catch (e) { return 'error ' + (e?.message || e); }
  });
  check(hands === 'ok', `offline: MediaPipe hand landmarker (JS + wasm + model) loads from the cache (${hands})`);
} catch (e) {
  check(false, `test aborted in ${phase}: ${e?.stack || e}`);
}
check(failed.offline.length === 0, `offline: zero failed requests${failed.offline.length ? ': ' + failed.offline.join(' | ') : ''}`);
check(thirdParty.length === 0, `no request to a third-party host${thirdParty.length ? ': ' + thirdParty.join(' | ') : ''}`);
check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
try { srv.close(); } catch { /* closed */ }
fs.rmSync(work, { recursive: true, force: true });
console.log(ok ? 'ALL OK' : 'FAILED');
process.exit(ok ? 0 : 1);
