// tools/blender/karts/sheet.cjs — contact sheets of the karts, drawn with the game's own material in a headless browser.
//   node tools/blender/karts/sheet.cjs luna,bolt out [turn,close,far,light,chase]   → out-turn.jpg, out-close.jpg …
// turn: eight sides; close: details; far: the far version, small, as other karts look; light: day, dusk, night, brakes, boost
const path = require('path'), fs = require('fs');
const root = process.env.DD_ROOT || path.resolve(__dirname, '../../..');
const { chromium } = require(path.join(root, 'node_modules/playwright')), sharp = require(path.join(root, 'node_modules/sharp')), serve = require(path.join(root, 'tests/serve.cjs'));
const V = {
  turn: { cols: 4, w: 480, h: 400, shots: [{ az: 180 }, { az: 215 }, { az: 250 }, { az: 270 }, { az: 0 }, { az: 35 }, { az: 70 }, { az: 180, el: 75 }] },
  close: { cols: 3, w: 640, h: 500, shots: [{ az: 180, el: 10, dist: 3.6 }, { az: 205, el: 22, dist: 3.2, look: [0, 0.8, -0.6] }, { az: 235, el: 8, dist: 2.6, look: [0.5, 0.55, -0.8] }, { az: 20, el: 12, dist: 3.0, look: [0, 0.6, 0.9] }, { az: 60, el: 10, dist: 2.6, look: [0.6, 0.45, 0.8] }, { az: 190, el: 40, dist: 2.6, look: [0, 0.9, 0.1] }] },
  far: { cols: 4, w: 300, h: 220, shots: [{ dist: 14 }, { dist: 14, az: 180 }, { dist: 14, az: 270 }, { dist: 14, az: 30 }] },
  light: { cols: 3, w: 560, h: 440, shots: [{ az: 195, light: 'day' }, { az: 195, light: 'dusk', brake: 1 }, { az: 195, light: 'night', boost: 1 }, { az: 30, light: 'day' }, { az: 30, light: 'dusk' }, { az: 30, light: 'night' }] },
  chase: { cols: 3, w: 640, h: 360, shots: ['day', 'dusk', 'night'].map((light) => ({ light, fov: 68, dist: 7.0, el: 13, look: [0, 1.25, 0], az: 180 })) },
};
(async () => {
  const [ids, out, kinds = 'turn', extra = '{}'] = process.argv.slice(2);
  const srv = await serve(0, root), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 500 } }); page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 900)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/tools/blender/karts/view.html`); await page.waitForFunction('window.ready');
  for (const kind of kinds.split(',')) {
    const S = V[kind], tiles = [];
    for (const id of ids.split(',')) {
      await page.evaluate(([i, far]) => show(i, { far }), [id, kind === 'far']);
      for (const s of S.shots) {
        const [st, url] = await page.evaluate((o) => [shot(o), document.querySelector('canvas').toDataURL('image/png')], { w: S.w, h: S.h, ...s, ...JSON.parse(extra) });
        if (s === S.shots[0]) console.log(kind, id, JSON.stringify(st));
        tiles.push(Buffer.from(url.split(',')[1], 'base64'));
      }
    }
    const rows = Math.ceil(tiles.length / S.cols);
    await sharp({ create: { width: S.cols * S.w, height: rows * S.h, channels: 3, background: '#223' } }).composite(tiles.map((input, i) => ({ input, left: (i % S.cols) * S.w, top: Math.floor(i / S.cols) * S.h }))).jpeg({ quality: 92 }).toFile(`${out}-${kind}.jpg`);
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
