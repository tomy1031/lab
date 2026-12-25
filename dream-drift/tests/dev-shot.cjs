// tests/dev-shot.cjs — development helper: open the game once, then take as many pictures as you like.
//   node tests/dev-shot.cjs "<query>" spec.json      (DD_ROOT=/path/to/another/copy to look at that one)
//   node tests/dev-shot.cjs "<query>" out.jpg [waitMs] [evalJs]
// query: e.g. "?course=1&autoplay&nosound&skipintro&seed=5&quality=high&char=luna"
// spec.json: [{ "eval": "js run in the page (DD.debug… ; may return a value, printed)", "wait": 800, "out": "a.jpg",
//   "clip": [x,y,w,h], "size": [w,h], "scale": 1 }, …] — every field optional.
// A race opened with ?course= is waited for until its countdown. Prints page errors, draw calls and triangles.
const fs = require('fs');
const { chromium } = require('playwright');
const root = process.env.DD_ROOT;
const serve = require('./serve.cjs');
(async () => {
  const [q = '', target = 'shot.jpg', wait = '1500', evalJs = ''] = process.argv.slice(2);
  const spec = target.endsWith('.json') ? JSON.parse(fs.readFileSync(target, 'utf8')) : [{ eval: evalJs, wait: Number(wait), out: target }];
  const srv = await serve(0, ...(root ? [root] : []));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: spec[0]?.scale || 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  const logs = [];
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 600)); });
  page.on('response', (r) => { if (r.status() >= 400) logs.push(r.status() + ' ' + r.url()); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${srv.address().port}/${q}`, { waitUntil: 'load' });
  const race = /[?&]course=/.test(q);
  try {
    await page.waitForFunction((r) => window.DD && window.DD.ready && (!r || ['intro', 'countdown', 'race'].includes(window.DD.debug.state().phase)), race);
  } catch { logs.push('not ready'); }
  console.log('ready after', Date.now() - t0, 'ms');
  for (const s of spec) {
    if (s.size) await page.setViewportSize({ width: s.size[0], height: s.size[1] });
    if (s.eval) { try { const r = await page.evaluate(s.eval); if (r !== undefined && r !== null) console.log('eval:', JSON.stringify(r).slice(0, 4000)); } catch (e) { console.log('eval failed:', e.message.slice(0, 800)); } }
    await page.waitForTimeout(s.wait ?? 1200);
    if (s.out) {
      await page.screenshot({ path: s.out, type: /\.png$/.test(s.out) ? 'png' : 'jpeg', ...(/\.png$/.test(s.out) ? {} : { quality: 90 }), ...(s.clip ? { clip: { x: s.clip[0], y: s.clip[1], width: s.clip[2], height: s.clip[3] } } : {}) });
      const st = await page.evaluate(() => { const d = window.DD.debug.state(); return { dc: d.drawCalls, tri: d.triangles, q: d.quality, t: d.raceTime && +d.raceTime.toFixed(1), errors: window.DD.errors.slice(0, 3) }; });
      console.log(s.out, JSON.stringify(st));
    }
  }
  if (logs.length) console.log(logs.slice(0, 20).join('\n'));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
