// tests/offline.mjs — proof that the PUBLISHED build is playable with no network at all, after ONE online visit,
// and never needs a third-party host (CDN) at run time.
//   node tests/offline.mjs            (needs `npm ci`)
// tools/build.mjs (exactly what site/build.mjs runs) → a temp folder → served under /lab/aetherwalk/ like GitHub
// Pages → desktop play in headless Chromium while every request is logged → wait until the service worker has
// cached every precache entry → browser offline AND server stopped → reload → the game starts (real modules,
// no stubs) and the player walks. Asserts: no third-party request online; zero failed page requests and no
// page / game errors offline.
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = fs.mkdtempSync(path.join(process.env.OFFLINE_TMP || os.tmpdir(), 'aw-offline-'));
const dist = path.join(work, 'aetherwalk');
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) ok = false; };

const build = execFileSync(process.execPath, [path.join(root, 'tools', 'build.mjs'), dist], { encoding: 'utf8' }).trim().split('\n').pop();
const swText = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
const precache = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(swText)[1]);
console.log(`build ${build}: ${precache.length} precache entries`);
check(precache.every((u) => !/^https?:/.test(u)), `every precache entry is on the own origin${precache.filter((u) => /^https?:/.test(u)).map((u) => '\n       ' + u).join('')}`);
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const imports = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports;
for (const [k, v] of Object.entries(imports)) check(!/^https?:/.test(v), `import map "${k}" → ${v} is local`);
// every js module of the build (incl. vendored three.js add-ons and their own imports) is precached
const js = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(m?js|glb)$/.test(e.name)) js.push(path.relative(dist, p).split(path.sep).join('/')); } };
walk(path.join(dist, 'v'));
const pre = new Set(precache);
const missing = js.filter((f) => !pre.has(f));
check(missing.length === 0, `all ${js.length} modules / models of v/${build}/ are precached${missing.length ? ' — missing: ' + missing.join(', ') : ''}`);

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u.endsWith('/')) u += 'index.html';
  const p = u.startsWith('/lab/') ? path.join(work, u.slice(5)) : null;
  if (!p || !p.startsWith(work) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const url = `${origin}/lab/aetherwalk/`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } });
const page = await ctx.newPage();
let phase = 'online';
const log = { online: { own: 0, third: new Set(), failed: [], sw: [], media: [] }, offline: { own: 0, third: new Set(), failed: [], sw: [], media: [] } };
const errors = { online: [], offline: [] };
ctx.on('request', (q) => { const h = new URL(q.url()); if (!/^https?:$/.test(h.protocol)) return; if (h.origin === origin) log[phase].own++; else log[phase].third.add(h.host); });
// the worker's own network-first tries (page, version.json) fail offline by design and are answered from the
// cache: listed apart; so is a media download the browser cancels itself once it has what it needs
// (<audio preload="metadata">: checked separately below). Every other request of the PAGE must succeed.
ctx.on('requestfailed', (q) => {
  if (q.url().startsWith('data:')) return;
  const err = (q.failure() && q.failure().errorText) || '';
  const kind = q.serviceWorker() ? 'sw' : q.resourceType() === 'media' && err === 'net::ERR_ABORTED' ? 'media' : 'failed';
  log[phase][kind].push(`${q.url()} (${err})`);
});
page.on('pageerror', (e) => errors[phase].push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors[phase].push('console: ' + m.text()); });

// desktop play: the world loads with the real modules, simulated steps walk the player
async function play() {
  await page.waitForFunction(() => window.AW && window.AW.ready, null, { timeout: 120000 });
  const s0 = await page.evaluate(() => AW.debug.state());
  await page.evaluate(() => AW.debug.simulateSteps(140, 5));
  await page.waitForTimeout(6000);
  const s1 = await page.evaluate(() => AW.debug.state());
  const res = await page.evaluate(() => ({ errors: (AW.errors || []).slice(), voices: performance.getEntriesByType('resource').filter((r) => r.name.includes('/audio/')).length }));
  return { steps: s1.steps, moved: Math.hypot(s1.x - s0.x, s1.z - s0.z), region: s1.region, ...res };
}

try {
  await page.goto(url + '?desktop&seed=1');
  const on = await play();
  check(on.steps > 5 && on.moved > 3 && on.errors.length === 0, `online: desktop play walks (${on.steps} steps, ${on.moved.toFixed(1)} m, ${on.region})${on.errors.map((s) => '\n       ' + s).join('')}`);
  await page.waitForFunction(async ([name, urls]) => {
    const have = new Set((await (await caches.open(name)).keys()).map((r) => r.url));
    return urls.every((u) => have.has(u));
  }, [`aetherwalk-${build}`, precache.map((u) => new URL(u, url).href)], { timeout: 120000 }).then(() => check(true, `cache aetherwalk-${build} holds all ${precache.length} precache entries`))
    .catch(() => check(false, 'not every precache entry is cached'));
  check(log.online.third.size === 0, `online: no request to a third-party host${log.online.third.size ? ' — ' + [...log.online.third].join(', ') : ''} (${log.online.own} own-origin requests)`);
  check(log.online.failed.length === 0 && errors.online.length === 0, `online: no failed requests / page errors${[...log.online.failed, ...errors.online].map((s) => '\n       ' + s).join('')}`);

  // ---- no network, no server ----
  phase = 'offline';
  await ctx.setOffline(true);
  await new Promise((r) => { server.close(r); server.closeAllConnections(); });
  let gone = false;
  try { await fetch(url, { signal: AbortSignal.timeout(1500) }); } catch { gone = true; }
  check(gone, 'the server is really gone');
  await page.reload();
  const off = await play().catch((e) => ({ steps: 0, moved: 0, errors: ['did not start: ' + e.message.split('\n')[0]] }));
  check(off.steps > 5 && off.moved > 3, `offline reload: desktop play walks (${off.steps} steps, ${off.moved.toFixed(1)} m, ${off.region})`);
  check(off.errors.length === 0, `offline: no game errors / stub modules (AW.errors)${off.errors.map((s) => '\n       ' + s).join('')}`);
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline: the page is served by the service worker');
  // a hand-tracking glove is only shown in VR: fetch both through the page like handrig.js does
  const hands = await page.evaluate(async () => {
    const { HAND_URLS } = await import(document.querySelector('script[type=module]').src.replace(/main\.js$/, 'player/handrig.js'));
    const out = [];
    for (const u of Object.values(HAND_URLS)) { try { const r = await fetch(u, { mode: 'cors' }); out.push(`${u.split('/').pop()} ${r.status} ${(await r.arrayBuffer()).byteLength} B`); } catch (e) { out.push(`${u} ${e.message}`); } }
    return out;
  });
  check(hands.every((h) => / 200 \d+ B$/.test(h)), `offline: hand models load (${hands.join(', ')})`);
  // the music plays through Web Audio (no <audio> element since #70): every track must come from the cache and decode
  const pro = await page.evaluate(async () => {
    const out = [], ac = new OfflineAudioContext(2, 48000, 48000), base = document.baseURI;
    const list = Object.values((await (await fetch(new URL('audio/tracks.json', base))).json()).tracks);
    for (const f of new Set([...list, 'prologue.mp3'])) {
      try { const b = await ac.decodeAudioData(await (await fetch(new URL('audio/' + f, base))).arrayBuffer()); out.push(`${f} ${b.duration.toFixed(1)} s`); } catch (e) { out.push(`${f} FAILED ${e.message}`); }
    }
    return out;
  });
  check(pro.length > 1 && pro.every((x) => / [1-9][\d.]* s$/.test(x)), `offline: the music loads from the cache and decodes (${pro.join(', ')})`);
  check(log.offline.failed.length === 0, `offline: zero failed requests${log.offline.failed.map((s) => '\n       ' + s).join('')}`);
  check(errors.offline.length === 0, `offline: no page errors${errors.offline.map((s) => '\n       ' + s).join('')}`);
  console.log(`info: the worker's network-first tries that fell back to the cache offline: ${log.offline.sw.length}`);
} catch (e) {
  check(false, 'test aborted: ' + (e && e.stack || e));
}
await browser.close();
server.close();
fs.rmSync(work, { recursive: true, force: true });
console.log(ok ? 'ALL OK' : 'FAILED');
process.exit(ok ? 0 : 1);
