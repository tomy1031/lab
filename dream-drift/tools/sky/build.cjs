// tools/sky/build.cjs — paint the skies: assets/sky/<course>.webp (see paint.js and recipes.js in this folder)
//   node tools/sky/build.cjs [course …] [--w=4096] [--spp=2] [--kb=340] [--out=folder] [--png]
//        [--view=sheet.png [--yaws=0,90,…] [--pitch=9] [--keep]]   also show it as the game does (--keep: don't paint, only look)
// Without a graphics card one full-size sky takes a few minutes; --w=1024 --spp=1 gives a quick look.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const sharp = require('sharp');
const ROOT = path.resolve(__dirname, '../..');
const serve = require(path.join(ROOT, 'tests/serve.cjs'));

(async () => {
  const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
  const { RECIPES } = await import('file://' + path.join(__dirname, 'recipes.js'));
  const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const w = Number(opt.w || 4096), out = path.resolve(opt.out || path.join(ROOT, 'assets/sky'));
  fs.mkdirSync(out, { recursive: true });
  const srv = await serve(0, ROOT);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
  const page = await browser.newPage();
  page.setDefaultTimeout(0);
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1500)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/tools/sky/page.html`);
  await page.waitForFunction(() => window.ready);
  for (const id of ids.length ? ids : Object.keys(RECIPES)) {
    const file = path.join(out, `${id}.${opt.png ? 'png' : 'webp'}`);
    const look = async () => {
      if (!opt.view) return;
      const url = fs.existsSync(file) ? `data:image/${opt.png ? 'png' : 'webp'};base64,${fs.readFileSync(file).toString('base64')}` : null;
      const o = { pitch: Number(opt.pitch ?? 9) }; if (opt.yaws) o.yaws = String(opt.yaws).split(',').map(Number);
      if (opt.size) [o.w, o.h] = String(opt.size).split('x').map(Number);
      fs.writeFileSync(ids.length === 1 ? opt.view : opt.view.replace(/(\.\w+)$/, `-${id}$1`), Buffer.from(await page.evaluate(([i, u, p]) => window.view(i, u, p), [id, url, o]), 'base64'));
    };
    if (opt.keep) { await look(); continue; }
    const r = await page.evaluate(([i, o]) => window.paint(i, o), [id, { w, spp: Number(opt.spp || 2) }]);
    const raw = sharp(Buffer.from(r.b64, 'base64'), { raw: { width: r.w, height: r.h, channels: 3 } });
    let buf, q = 86;
    if (opt.png) buf = await raw.png().toBuffer();
    else do { buf = await raw.clone().webp({ quality: q, effort: 6, smartSubsample: true }).toBuffer(); q -= 4; } while (buf.length > Number(opt.kb || 340) * 1024 && q > 30);
    fs.writeFileSync(file, buf);
    console.log(id, `${r.w}x${r.h}`, `${Math.round(buf.length / 1024)} KB`, opt.png ? '' : `q${q + 4}`, `${(r.ms / 1000).toFixed(1)} s`, `peak ${r.peak.toFixed(2)}`);
    await look();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
