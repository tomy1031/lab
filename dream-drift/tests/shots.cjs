// tests/shots.cjs — the pictures used by the page and the docs:
//   img/course-<id>.jpg  (course select cards, 640×360) and docs/preview.jpg (lab site card, 1280×720)
//   node tests/shots.cjs [courseNumbers...]     e.g. node tests/shots.cjs 2 3
const { chromium } = require('playwright');
const serve = require('./serve.cjs');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const IDS = ['candy', 'forest', 'coral', 'galaxy', 'angkor', 'phnompenh', 'bokor', 'battambang', 'angkorneon'];
// lap seconds to fast-forward before the shot, per course (karts spread out, scenery in view)
const AT = { 1: 2.6, 2: 33, 3: 39, 4: 39, 5: 1.6, 6: 1.6, 7: 39, 8: 2, 9: 1.6 };

(async () => {
  const which = process.argv.slice(2).map(Number).filter(Boolean);
  const list = which.length ? which : [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  // the night of Angkor: driving towards the Bayon while its eyes sweep the road
  const EYES = () => { const D = window.DD.debug; for (let i = 0; i < 400; i++) { D.simulate(0.25); const k = D.race.karts.find((q) => q.isHuman) || D.race.karts[0], f = (((k.prog / D.race.track.N) % 1) + 1) % 1; if (D.race.raceTime > 10 && f > 0.645 && f < 0.7) break; } for (const h of D.hazards()) if (h.gazes) h.hold = [3, 1.9]; D.setKart({ boost: 0, giant: 0, item: null }); D.simulate(0.05); D.freeze(true); D.hud(false); const p = D.race.karts.find((q) => q.isHuman)?.pos || D.race.karts[0].pos; D.camAt([p.x + 11, 2.6, p.z + 1.5], [p.x - 60, 17, p.z + 2], 54); };
  for (const c of list) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(`${base}?course=${c}&autoplay&nosound&quality=high&seed=${c === 9 ? 11 : 5}&skipintro${c === 7 ? '&cpu=0' : ''}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.DD && window.DD.ready && window.DD.debug.state().phase === 'countdown', null, { timeout: 120000 });
    await page.evaluate((t) => { window.DD.debug.simulate(3.2 + t); window.DD.debug.hud(false); }, AT[c]);
    if (c === 9) await page.evaluate(EYES);
    await page.waitForTimeout(6000);
    const file = path.join(root, 'img', `course-${IDS[c - 1]}.jpg`);
    const buf = await page.screenshot({ type: 'jpeg', quality: 88, timeout: 120000 });
    if (c === 1) fs.writeFileSync(path.join(root, 'docs', 'preview.jpg'), buf);
    // smaller copy for the course cards
    await page.setViewportSize({ width: 640, height: 360 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: file, type: 'jpeg', quality: 85, timeout: 120000 });
    console.log('wrote', path.relative(root, file));
    await page.close();
  }
  await browser.close();
  srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
