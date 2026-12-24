// tools/blender/racers/shot.cjs — pictures of racers without starting the game (same materials, same animation).
//   node tools/blender/racers/shot.cjs spec.json          needs playwright (npm install); view.html is the page
// spec: [{ "size": [w, h], "eval": "js, may return a data URL or a value", "out": "x.png" }, …]; in the page V is the studio:
//   await V.cast(['luna']); V.pose({ speed: 20, steer: 1 }, { secs: 1, expr: 'happy' }); V.look([1.5, 2, 4], [0, 1.4, 0], 26); V.render();
//   return V.sheet([{ pose: [{}, { expr: 'sad' }], look: [[0, 1.8, 3], [0, 1.6, 0], 20], label: 'sad' }, …], 4, 480, 360)
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
(async () => {
  const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(180000); const logs = [];
  p.on('pageerror', (e) => logs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 1500)); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/tools/blender/racers/view.html`);
  try { await p.waitForFunction(() => window.ready); } catch { logs.push('not ready'); }
  for (const s of spec) {
    if (s.size) await p.setViewportSize({ width: s.size[0], height: s.size[1] });
    try { const v = await p.evaluate(`(async () => { ${s.eval} })()`); if (typeof v === 'string' && v.startsWith('data:image')) { const buf = Buffer.from(v.split(',')[1], 'base64'); fs.writeFileSync(s.out, buf); console.log(s.out, buf.length); } else { if (v !== undefined && v !== null) console.log(JSON.stringify(v).slice(0, 3000)); if (s.out) { await p.screenshot({ path: s.out }); console.log(s.out); } } } catch (e) { console.log('failed:', e.message.slice(0, 1500)); }
  }
  if (logs.length) console.log([...new Set(logs)].slice(0, 12).join('\n'));
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
