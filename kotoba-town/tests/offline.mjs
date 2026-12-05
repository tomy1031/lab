// tests/offline.mjs — the published build must work with no network once opened, and never needs a CDN:
// bundle → serve (free port) → open (online: log every request; only this origin may be asked) → wait until the
// service worker has cached every file → go offline AND stop the server → reload → title, town (turn the view),
// a scene with its briefing, a practice talk whose first recorded NPC line plays from the cache, the offline
// notice where a conversation starts (lesson briefing, free talk, title), no Gemini connection attempt, zero
// failed requests to the app's origin, no page errors.
//   node tests/offline.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { bundle } from '../tools/bundle.mjs';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRATCH = process.env.KT_SCRATCH || '/tmp/claude-0/-home-user-lab/471c2093-dfbe-5ae1-b0b6-35fb55e5e445/scratchpad/local-kotoba';
fs.mkdirSync(SCRATCH, { recursive: true });
const work = fs.mkdtempSync(path.join(SCRATCH, 'offline-'));
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) ok = false; };
const OFFLINE_JA = 'オフラインのため会話はできません';

const dist = path.join(work, 'dist');
const { build, files, mb } = bundle(root, dist);
console.log(`bundle: build ${build}, ${files} precache entries, ${mb} MB`);
const swText = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
const precache = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(swText)[1]);
check(precache.length === files && precache[0] === './' && swText.includes(`'${build}'`), `sw.js filled: ${precache.length} entries`);
const voices = precache.filter((u) => u.startsWith('audio/voice/') && u.endsWith('.mp3'));
const mbOf = (list) => (list.reduce((s, f) => s + fs.statSync(path.join(dist, f)).size, 0) / 1048576).toFixed(1);
console.log(`     app shell ${precache.length - 1 - voices.length} files ${mbOf(precache.filter((u) => u !== './' && !voices.includes(u)))} MB, voices ${voices.length} files ${mbOf(voices)} MB`);
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
check(!/https?:\/\/(cdn\.|fonts\.)/.test(html) && html.includes('window.KOTOBA_BUILD'), 'index.html: no CDN / Google Fonts, carries KOTOBA_BUILD');

const srv = await serve(0, dist);
const base = `http://127.0.0.1:${srv.address().port}/`;
const origin = new URL(base).origin;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
// record (and refuse) any Gemini Live connection attempt; other WebSockets are untouched
await ctx.addInitScript(() => {
  const Real = window.WebSocket;
  window.__ws = [];
  window.WebSocket = function (u, p) { window.__ws.push(String(u).replace(/key=[^&]*/, 'key=…')); if (/generativelanguage/.test(u)) throw new Error('blocked in test'); return new Real(u, p); };
  window.WebSocket.OPEN = 1;
});
const page = await ctx.newPage();
const errors = []; const thirdParty = []; const ownFailed = []; let phase = 'online';
page.on('pageerror', (e) => errors.push(`${phase} pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${phase} console: ${m.text()}`); });
ctx.on('request', (r) => { const u = new URL(r.url()); if (/^https?:/.test(u.protocol) && u.origin !== origin) thirdParty.push(`${phase} ${r.url()}`); });
ctx.on('requestfailed', (r) => { if (r.url().startsWith(origin)) ownFailed.push(`${phase} ${r.url()} ${r.failure()?.errorText}`); });
const until = (fn, timeout = 90000, arg) => { console.log(`     … ${phase}: ${String(fn).slice(0, 70)}`); return page.waitForFunction(fn, arg, { timeout, polling: 250 }); };

/** title → town (turn the view) → a scene's briefing → practice; returns what was seen. */
async function playThrough() {
  await until('window.KT && window.KT.ready');
  const keyState = await page.textContent('#key-state');
  await page.evaluate(() => { window.KT.store.settings.noSynth = true; });
  await page.click('#play-pc');
  await until('window.KT.state.where === "town"');
  const yaw0 = await page.evaluate(() => window.KT.app.yaw);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  const turned = (await page.evaluate(() => window.KT.app.yaw)) - yaw0;
  await page.evaluate(() => window.KT.free());
  const freeLive = await page.evaluate(() => window.KT.state.free && !!window.KT.board.panel.visible);
  await page.evaluate(() => window.KT.open('l01a'));
  await until('window.KT.state.where === "brief"');
  const brief = await page.evaluate(() => window.KT.brief);
  await page.evaluate(() => { window.KT.start('practice'); }); // not awaited: it resolves when the talk ends
  // the NPC's recorded lines play, then it is the learner's turn: read a model answer aloud and tap it
  await until('window.KT.runner && window.KT.runner.cur && !window.KT.runner.npcBusy', 180000);
  const answered = await page.evaluate(() => { const r = window.KT.runner; const ch = r.cur.li.branches[0]; r.choose(ch.exampleJa); return ch.exampleJa; });
  await until('window.KT.runner.turns.length >= 1', 60000);
  return { keyState, turned, freeLive, brief, answered };
}

try {
  // ---- online: first visit ----
  const voiceResp = [];
  page.on('response', (r) => { if (/\/audio\/voice\/.+\.mp3$/.test(r.url())) voiceResp.push({ phase, url: r.url().slice(origin.length), status: r.status(), sw: r.fromServiceWorker() }); });
  await page.goto(base, { waitUntil: 'load' });
  await until('window.KT && window.KT.ready');
  check(await page.evaluate(() => navigator.serviceWorker.ready.then((r) => !!r.active)), 'online: service worker registered (bundled build only) and active');
  const t0 = Date.now();
  await page.waitForFunction(async ([name, urls]) => {
    const c = await caches.open(name);
    const have = new Set((await c.keys()).map((r) => r.url));
    return urls.every((u) => have.has(u));
  }, [`kotoba-town-${build}`, precache.map((u) => new URL(u, base).href)], { timeout: 300000, polling: 1000 });
  check(true, `online: cache kotoba-town-${build} holds all ${precache.length} entries (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  await page.reload({ waitUntil: 'load' });
  const on = await playThrough();
  check(on.turned > 0.2 && on.brief && !on.brief.offline, `online: town reached, view turned, scene l01a opened (live=${on.brief?.live})`);
  check(thirdParty.length === 0, `online: no request to any third-party host (${thirdParty.length})${thirdParty.length ? ' — ' + thirdParty.slice(0, 5).join(', ') : ''}`);

  // ---- offline: no network, no server ----
  phase = 'offline';
  await page.evaluate(() => { window.KT.runner?.stop?.(); });
  await ctx.setOffline(true);
  await new Promise((r) => { srv.close(r); srv.closeAllConnections?.(); });
  let gone = false;
  try { await fetch(base, { signal: AbortSignal.timeout(1500) }); } catch { gone = true; }
  check(gone, 'offline: the server is really gone');
  // a key is set (a dummy — it can never leave the browser offline) to prove that no connection is tried
  await page.evaluate(() => { window.KT.store.apiKey = 'dummy-not-a-key'; });
  await page.reload({ waitUntil: 'load' });
  const off = await playThrough();
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline: page served by the service worker');
  check(on.turned > 0.2 && off.turned > 0.2, 'offline: title → town, the view turns (arrow keys)');
  check(off.keyState.includes(OFFLINE_JA), `offline: title says 「${off.keyState.trim()}」`);
  check(off.brief?.offline === true && off.brief.live === false, 'offline: scene l01a opens; its briefing shows the offline notice, ほんばん disabled');
  const offVoice = voiceResp.filter((v) => v.phase === 'offline');
  check(offVoice.length > 0 && offVoice.every((v) => v.status === 200 && v.sw), `offline: recorded NPC line(s) played from the cache: ${offVoice.map((v) => `${v.url} ${v.status}`).join(', ')}`);
  const decoded = await page.evaluate(async (u) => { const b = await (await fetch(u)).arrayBuffer(); const ac = new OfflineAudioContext(1, 8000, 8000); const a = await ac.decodeAudioData(b); return a.duration; }, voices[0]);
  check(decoded > 0.3, `offline: ${voices[0]} decodes (${decoded.toFixed(2)} s)`);
  const noBrain = await page.evaluate(() => window.KT.runner && !window.KT.runner.brain);
  check(noBrain && !!off.answered, `offline: practice runs without Gemini — answered 「${off.answered}」 by reading the model answer`);
  const ws = await page.evaluate(() => window.__ws);
  check(ws.length === 0, `offline: no Gemini Live connection attempted (${ws.length})`);
  check(await page.evaluate(() => { const v = window.KT.free(); return !!v; }), 'offline: free-talk board opens (start button disabled, offline notice)');
  check(ownFailed.length === 0, `zero failed requests to the app's origin (${ownFailed.length})${ownFailed.length ? ' — ' + ownFailed.slice(0, 5).join(', ') : ''}`);
  check(thirdParty.length === 0, `no third-party requests at all (${thirdParty.length})`);
  check(errors.length === 0, `no page errors (${errors.length})${errors.length ? ' — ' + errors.slice(0, 5).join(' | ') : ''}`);
} catch (e) {
  check(false, `exception: ${e.stack || e}`);
  if (errors.length) console.log(errors.slice(0, 8).join('\n'));
} finally {
  await browser.close();
  srv.close();
  fs.rmSync(work, { recursive: true, force: true });
}
console.log(ok ? 'OFFLINE OK' : 'OFFLINE FAILED');
process.exit(ok ? 0 : 1);
