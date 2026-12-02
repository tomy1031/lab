// tests/offline.mjs — the bundled game must work with no network at all:
// bundle → serve → open (the service worker caches every file) → go offline and stop the server → reload → the page
// loads from the cache, a built-in song's analysis and audio load (also with a Range request), no page errors.
// Tests the REAL project when index.html and js/main.js exist (waits for window.WF.ready); otherwise a stand-in
// project (a minimal page + the real sw.js / manifest / img / songs) so that the packaging itself is still proven.
//   node tests/offline.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundle } from '../tools/bundle.mjs';
import { serve } from '../tools/serve.mjs';
import { launch } from './browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRATCH = '/tmp/claude-0/-home-user-lab/471c2093-dfbe-5ae1-b0b6-35fb55e5e445/scratchpad/infra';
fs.mkdirSync(SCRATCH, { recursive: true });
const work = fs.mkdtempSync(path.join(SCRATCH, 'offline-'));
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) ok = false; };

// ---- the project to test ----
const real = fs.existsSync(path.join(root, 'index.html')) && fs.existsSync(path.join(root, 'js', 'main.js'));
let srcDir = root;
if (!real) {
  srcDir = path.join(work, 'src');
  fs.mkdirSync(path.join(srcDir, 'js'), { recursive: true });
  fs.mkdirSync(path.join(srcDir, 'css'), { recursive: true });
  for (const f of ['sw.js', 'manifest.webmanifest']) fs.copyFileSync(path.join(root, f), path.join(srcDir, f));
  if (fs.existsSync(path.join(root, 'img'))) fs.cpSync(path.join(root, 'img'), path.join(srcDir, 'img'), { recursive: true });
  if (fs.existsSync(path.join(root, 'songs')) && fs.readdirSync(path.join(root, 'songs')).length) fs.cpSync(path.join(root, 'songs'), path.join(srcDir, 'songs'), { recursive: true });
  fs.writeFileSync(path.join(srcDir, 'index.html'),
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><link rel="manifest" href="manifest.webmanifest"><link rel="stylesheet" href="css/app.css"><title>stand-in</title></head>' +
    '<body><h1 id="h">WAVEFORGE stand-in</h1>\n<script type="module" src="js/main.js"></script></body></html>\n');
  fs.writeFileSync(path.join(srcDir, 'css', 'app.css'), 'body{background:#070a14;color:#fff}\n');
  fs.writeFileSync(path.join(srcDir, 'js', 'util.js'), 'export const answer = 42;\n');
  fs.writeFileSync(path.join(srcDir, 'js', 'main.js'),
    "import { answer } from './util.js';\n" +
    "window.__standin = { answer };\n" +
    "if (window.WAVEFORGE_BUILD) navigator.serviceWorker.register('sw.js');\n");
  // a short real Ogg song when the project has none yet, so that the song path is exercised too
  if (!fs.existsSync(path.join(srcDir, 'songs', 'index.json'))) {
    fs.mkdirSync(path.join(srcDir, 'songs'), { recursive: true });
    try {
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-ac', '2', '-c:a', 'libvorbis', '-q:a', '3', path.join(srcDir, 'songs', 'test.ogg')]);
      fs.writeFileSync(path.join(srcDir, 'songs', 'test.analysis.json'), JSON.stringify({ version: 1, beats: [0.5, 1, 1.5] }));
      fs.writeFileSync(path.join(srcDir, 'songs', 'index.json'), JSON.stringify([{ id: 'test', title: 'test', file: 'test.ogg', analysis: 'test.analysis.json' }]));
    } catch { /* no ffmpeg: the song checks are skipped */ }
  }
}
console.log(`testing the ${real ? 'REAL project' : 'STAND-IN page (index.html / js/main.js do not exist yet)'}`);

const dist = path.join(work, 'dist');
const { build, files, mb } = bundle(srcDir, dist);
console.log(`bundle: build ${build}, ${files} precache entries, ${mb} MB`);
const swText = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
check(!swText.includes('__PRECACHE__') && swText.includes(`'${build}'`), 'sw.js placeholders are filled');
const precache = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(swText)[1]);
check(precache.length === files && precache[0] === './', `precache list has ${precache.length} entries`);
check(!precache.some((u) => u === 'index.html' || u.endsWith('.LICENSE')), 'index.html (as ./) and *.LICENSE are not listed twice / at all');
if (real) {
  // every module the game may import lazily (worlds, sfx, the analysis worker) must be precached
  const want = [];
  const walk = (d) => { for (const f of fs.readdirSync(path.join(dist, d), { withFileTypes: true })) { const r = d + '/' + f.name; if (f.isDirectory()) walk(r); else if (/\.m?js$/.test(f.name)) want.push(r); } };
  walk('js');
  const pre = new Set(precache);
  const missing = want.filter((f) => !pre.has(f) && !pre.has('./' + f));
  check(want.length > 0 && missing.length === 0, `all ${want.length} js modules of the bundle are precached${missing.length ? ' — missing: ' + missing.join(', ') : ''}`);
}
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
check(html.indexOf('window.WAVEFORGE_BUILD') > 0 && html.indexOf('window.WAVEFORGE_BUILD') < html.indexOf('js/main.js'), 'index.html carries WAVEFORGE_BUILD before main.js');

let song = null; // first built-in song of the bundle: { audio, analysis }
try {
  const idx = JSON.parse(fs.readFileSync(path.join(dist, 'songs', 'index.json'), 'utf8'));
  if (idx.length) song = { audio: 'songs/' + idx[0].file, analysis: idx[0].analysis ? 'songs/' + idx[0].analysis : null };
} catch { /* no songs */ }
if (!song) console.log('skip no built-in songs in the bundle: song checks are skipped');

const srv = await serve(0, dist);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });

const pageReady = async () => {
  if (real) {
    await page.waitForFunction(() => !!window.WF, null, { timeout: 90000 });
    await page.evaluate(() => Promise.race([Promise.resolve(window.WF.ready), new Promise((_, rej) => setTimeout(() => rej(new Error('WF.ready timeout')), 90000))]));
  } else {
    await page.waitForFunction(() => !!window.__standin, null, { timeout: 15000 });
  }
};

try {
  await page.goto(base, { waitUntil: 'load' });
  await pageReady();
  const reg = await page.evaluate(() => navigator.serviceWorker.ready.then((r) => !!r.active));
  check(reg, 'service worker registered by the page and active');
  await page.waitForFunction(async ([name, urls]) => {
    const c = await caches.open(name);
    const have = new Set((await c.keys()).map((r) => r.url));
    return urls.every((u) => have.has(u));
  }, [`waveforge-${build}`, precache.map((u) => new URL(u, base).href)], { timeout: 60000 });
  check(true, `cache waveforge-${build} holds all ${precache.length} precache entries`);
  const names = await page.evaluate(() => caches.keys());
  check(names.length === 1 && names[0] === `waveforge-${build}`, `only one waveforge cache exists (${names.join(', ')})`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: 'load' }); // now controlled by the worker
  await pageReady();
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'the page is controlled by the service worker');

  // ---- no network, no server ----
  await ctx.setOffline(true);
  await new Promise((r) => srv.close(r));
  srv.closeAllConnections?.();
  let failed = false;
  try { await fetch(base + 'index.html', { signal: AbortSignal.timeout(1500) }); } catch { failed = true; }
  check(failed, 'the server is really gone (direct fetch from node fails)');

  await page.reload({ waitUntil: 'load' });
  await pageReady();
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline reload: served by the service worker');
  check(await page.evaluate(() => document.body && document.body.innerHTML.length > 50), `offline reload: the ${real ? 'real page (window.WF.ready)' : 'stand-in page'} loads from the cache`);
  if (!real) check(await page.evaluate(() => window.__standin.answer === 42), 'offline: an ES module imported by main.js came from the cache');
  const nav = await page.evaluate(async () => { const r = await fetch('./'); return r.status; });
  check(nav === 200, 'offline: fetch of ./ answers 200');
  const miss = await page.evaluate(async () => { try { await fetch('does-not-exist.bin'); return 'ok'; } catch { return 'error'; } });
  check(miss === 'error', 'offline: a file that was never cached fails (no fake answers)');

  if (song) {
    const sizeAudio = fs.statSync(path.join(dist, song.audio)).size;
    const r = await page.evaluate(async ([a, an]) => {
      const out = {};
      const idx = await fetch('songs/index.json'); out.index = idx.status; out.entries = (await idx.json()).length;
      if (an) { const j = await (await fetch(an)).json(); out.analysisKeys = Object.keys(j).length; }
      const res = await fetch(a); out.audio = res.status; out.bytes = (await res.arrayBuffer()).byteLength;
      const rg = await fetch(a, { headers: { Range: 'bytes=100-199' } });
      out.rangeStatus = rg.status; out.rangeBytes = (await rg.arrayBuffer()).byteLength; out.contentRange = rg.headers.get('content-range');
      // an <audio> element can load and seek in it
      out.audioEl = await new Promise((resolve) => {
        const el = new Audio(); el.preload = 'auto';
        const t = setTimeout(() => resolve('timeout'), 8000);
        el.onloadedmetadata = () => { try { el.currentTime = Math.min(1, (el.duration || 2) / 2); } catch (e) { /* ignore */ } };
        el.onseeked = () => { clearTimeout(t); resolve(`duration ${el.duration.toFixed(2)} s, seeked to ${el.currentTime.toFixed(2)}`); };
        el.onerror = () => { clearTimeout(t); resolve('error ' + (el.error && el.error.code)); };
        el.src = a;
      });
      return out;
    }, [song.audio, song.analysis]);
    check(r.index === 200 && r.entries > 0, `offline: songs/index.json loads (${r.entries} songs)`);
    if (song.analysis) check(r.analysisKeys > 0, `offline: ${song.analysis} loads (${r.analysisKeys} keys)`);
    check(r.audio === 200 && r.bytes === sizeAudio, `offline: ${song.audio} loads (${r.bytes} bytes)`);
    check(r.rangeStatus === 206 && r.rangeBytes === 100 && r.contentRange === `bytes 100-199/${sizeAudio}`, `offline: Range request answered with 206 ${r.contentRange}`);
    check(/seeked/.test(r.audioEl), `offline: <audio> loads and seeks (${r.audioEl})`);
  }
  if (real && song) {
    // ---- the game itself offline: import a file (analysis worker), then play a built-in song in desktop mode
    // (stage world modules, sfx, audio and analysis all from the cache) ----
    const failedReq = [];
    page.on('requestfailed', (q) => failedReq.push(q.url()));
    const songId = await page.evaluate(() => (WF.library.list().find((s) => s.source === 'builtin' && s.status === 'ready') || {}).id);
    const tmpSong = path.join(work, 'Offline Upload.ogg');
    fs.copyFileSync(path.join(dist, song.audio), tmpSong);
    await page.setInputFiles('#file-input', tmpSong);
    const imp = await page.waitForFunction(() => {
      const s = WF.library.list().find((x) => x.source === 'user');
      return s && s.status !== 'analyzing' && { id: s.id, status: s.status, bpm: s.bpm, error: s.error || null };
    }, null, { timeout: 180000 }).then((h) => h.jsonValue()).catch((e) => ({ status: 'timeout ' + e.message }));
    check(imp.status === 'ready', `offline: a file is imported and analysed by the worker (${JSON.stringify(imp)})`);
    await page.evaluate(() => WF.rig.enter('desktop'));
    await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
    await page.evaluate((id) => WF.startSong({ songId: id, difficulty: 'normal', loadout: { left: 'blade', right: 'blade' }, envId: 'auto', autoplay: true }), songId);
    await page.waitForFunction(() => WF.state === 'playing' || WF.errors.length, null, { timeout: 120000 }).catch(() => {});
    await page.waitForFunction(() => WF.audio.songTime > 6 || WF.state !== 'playing', null, { timeout: 90000 }).catch(() => {});
    const g = await page.evaluate(() => {
      const s = WF.session && WF.session.score;
      return { state: WF.state, env: WF.env && WF.env.id, t: WF.audio.songTime, errors: WF.errors.slice(), done: s ? s.notesDone : 0, hits: s ? s.counts.perfect + s.counts.great + s.counts.good : 0 };
    });
    check(g.state === 'playing' && g.t > 6, `offline: ${songId} plays in desktop mode (${g.state}, world ${g.env}, song time ${g.t.toFixed(1)} s)`);
    check(g.hits >= g.done * 0.95, `offline: the demo bot hits (${g.hits}/${g.done})`);
    check(g.errors.length === 0 && failedReq.length === 0, `offline: no game errors and no failed requests${g.errors.length + failedReq.length ? ': ' + [...g.errors, ...failedReq].join(' | ') : ''}`);
    await page.evaluate(() => WF.quit());
  }
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
} catch (e) {
  check(false, 'test aborted: ' + (e && e.stack || e));
}
await browser.close();
try { srv.close(); } catch { /* already closed */ }
fs.rmSync(work, { recursive: true, force: true });
console.log(ok ? 'ALL OK' : 'FAILED');
process.exit(ok ? 0 : 1);
