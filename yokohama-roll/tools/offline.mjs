// tools/offline.mjs — proof that the PUBLISHED game is playable with no network at all, after ONE online visit.
//   node tools/offline.mjs            (needs `npm ci`; uses the working tree of yokohama-roll/)
// Publishes the game like site/build.mjs block 01 (v/<build>/js, rewritten index.html, version.json, sw.js filled in)
// into a temp folder → serves it under /lab/yokohama-roll/ like GitHub Pages → plays it in headless Chromium while
// logging every request → waits until the service worker has cached every precache entry → sets the browser offline
// AND stops the server → reloads → the title screen appears and a story run actually plays.
// Asserts: no request to any third-party host (CDN, Google Fonts) online; zero failed requests and no page errors offline.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = fs.mkdtempSync(path.join(process.env.OFFLINE_TMP || os.tmpdir(), 'hamakoro-offline-'));
const site = path.join(work, 'site');
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) ok = false; };

// ---- publish like site/build.mjs block 01 ----
const dest = path.join(site, 'yokohama-roll');
const build = 'off' + Date.now().toString(36);
const copy = (a, b) => fs.cpSync(a, b, { recursive: true });
copy(path.join(src, 'js'), path.join(dest, 'v', build, 'js'));
copy(path.join(src, 'img'), path.join(dest, 'img'));
if (fs.existsSync(path.join(src, 'nexmax'))) copy(path.join(src, 'nexmax'), path.join(dest, 'nexmax'));
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
const tag = '<script type="module" src="js/main.js"></script>';
if (!html.includes(tag)) throw new Error('index.html: main.js script tag not found');
html = html.replace(tag, `<script>window.HAMAKORO_BUILD = '${build}';</script>\n<script type="module" src="v/${build}/js/main.js"></script>`);
html = html.replace(/(["'(])\.\/js\//g, `$1./v/${build}/js/`); // as block 01: import map + @font-face → the build folder
fs.writeFileSync(path.join(dest, 'index.html'), html);
fs.writeFileSync(path.join(dest, 'version.json'), JSON.stringify({ build }) + '\n');
copy(path.join(src, 'manifest.webmanifest'), path.join(dest, 'manifest.webmanifest'));
const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(path.relative(dest, p).split(path.sep).join('/')); } };
walk(dest);
const precache = ['./', ...files.filter((f) => f !== 'version.json' && f !== 'index.html' && !f.startsWith('nexmax/'))];
fs.writeFileSync(path.join(dest, 'sw.js'), fs.readFileSync(path.join(src, 'sw.js'), 'utf8').replace("'__BUILD__'", `'${build}'`).replace('__PRECACHE__', JSON.stringify(precache)));
console.log(`published build ${build}: ${precache.length} precache entries`);
// the import map must point at files of the build (no CDN), and each mapped file must be precached
const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports;
for (const [k, v] of Object.entries(map)) check(!/^https?:/.test(v) && precache.includes(v.replace(/^\.\//, '')), `import map "${k}" → ${v} is local and precached`);

// ---- serve under /lab/ like GitHub Pages ----
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  let p = u.startsWith('/lab/') ? path.join(site, u.slice(5)) : null;
  if (p && fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!p || !p.startsWith(site) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const url = `${origin}/lab/yokohama-roll/`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 640, height: 400 }, serviceWorkers: 'allow' });
const page = await ctx.newPage();
let phase = 'online';
const log = { online: { own: 0, third: new Set(), failed: [], sw: [] }, offline: { own: 0, third: new Set(), failed: [], sw: [] } };
const errors = { online: [], offline: [] };
ctx.on('request', (q) => { const h = new URL(q.url()); if (!/^https?:$/.test(h.protocol)) return; if (h.origin === origin) log[phase].own++; else log[phase].third.add(h.host); });
// the worker's own network-first tries (page, version.json) fail offline by design and are answered from the cache:
// they are listed apart; every request of the PAGE must succeed
ctx.on('requestfailed', (q) => { if (!q.url().startsWith('data:')) log[phase][q.serviceWorker() ? 'sw' : 'failed'].push(`${q.url()} (${q.failure() && q.failure().errorText})`); });
page.on('pageerror', (e) => errors[phase].push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|Automatic fallback/.test(m.text())) errors[phase].push('console: ' + m.text()); });

// title → story → roll the ball for a few seconds; returns what happened
async function play() {
  await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 180000 });
  await page.click('#mode-story');
  await page.waitForFunction(() => window.__game.state === 'play', null, { timeout: 60000 });
  const before = await page.evaluate(() => ({ x: window.__game.ball.pos.x, z: window.__game.ball.pos.z }));
  await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(5000);
  await page.keyboard.up('ArrowUp'); await page.keyboard.up('ArrowLeft');
  return page.evaluate((b) => {
    const g = window.__game;
    return { state: g.state, moved: Math.hypot(g.ball.pos.x - b.x, g.ball.pos.z - b.z), count: g.stats.count, font: [...document.fonts].filter((f) => f.family.includes('M PLUS Rounded 1c') && f.status === 'loaded').map((f) => f.weight).join('+') || 'none' };
  }, before);
}

try {
  await page.goto(url + '?noshadow&lowres');
  const on = await play();
  check(on.state === 'play' && on.moved > 1, `online: story run plays (ball moved ${on.moved.toFixed(1)} m, picked up ${on.count})`);
  await page.waitForFunction(() => navigator.serviceWorker.ready.then((r) => !!r.active), null, { timeout: 60000 });
  await page.waitForFunction(async ([name, urls]) => {
    const have = new Set((await (await caches.open(name)).keys()).map((r) => r.url));
    return urls.every((u) => have.has(u));
  }, [`hamakoro-${build}`, precache.map((u) => new URL(u, url).href)], { timeout: 60000 }).then(() => check(true, `cache hamakoro-${build} holds all ${precache.length} precache entries`))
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
  const off = await play().catch((e) => ({ state: 'did not start: ' + e.message.split('\n')[0], moved: 0, count: 0 }));
  check(off.state === 'play' && off.moved > 1, `offline reload: title → story run plays (${off.state}, ball moved ${off.moved.toFixed(1)} m, picked up ${off.count})`);
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline: the page is served by the service worker');
  check(log.offline.failed.length === 0, `offline: zero failed requests${log.offline.failed.map((s) => '\n       ' + s).join('')}`);
  check(errors.offline.length === 0, `offline: no page errors${errors.offline.map((s) => '\n       ' + s).join('')}`);
  check(off.font !== 'none', `offline: the self-hosted font M PLUS Rounded 1c is loaded (weights ${off.font})`);
  console.log(`info: the worker's network-first tries that fell back to the cache offline: ${log.offline.sw.length}`);
} catch (e) {
  check(false, 'test aborted: ' + (e && e.stack || e));
}
await browser.close();
server.close();
fs.rmSync(work, { recursive: true, force: true });
console.log(ok ? 'ALL OK' : 'FAILED');
process.exit(ok ? 0 : 1);
