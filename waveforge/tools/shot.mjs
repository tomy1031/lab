#!/usr/bin/env node
// tools/shot.mjs — take a screenshot of any page of this folder in headless Chromium (software WebGL).
//
//   node tools/shot.mjs <path-with-query> <out.png> [--size 1280x720] [--wait 1500] [--ready __ready]
//                       [--eval "js run in the page before the shot"] [--xr] [--scale 1]
//
//   node tools/shot.mjs "dev/env.html?env=aurora&t=4" /tmp/aurora.png
//   node tools/shot.mjs "index.html" /tmp/title.png --size 900x1400 --wait 800
//
// The page is served by a private static server on a free port (several shots can run at once).
// --ready NAME : wait until window[NAME] is truthy (default: __ready if the page ever sets it within the --wait time)
// --wait MS    : extra time after load / after ready (default 1200)
// --xr         : install the IWER Quest 3 emulator before the page loads (window.__xrd)
// Prints page errors (console.error / exceptions) to stderr; exits 1 if the page threw.
import path from 'node:path';
import { serve } from './serve.mjs';
import { launch, openPage } from '../tests/browser.mjs';

const args = process.argv.slice(2);
const pos = [];
const opt = { size: '1280x720', wait: '1200', ready: '', eval: '', scale: '1', xr: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--xr') opt.xr = true;
  else if (a.startsWith('--')) opt[a.slice(2)] = args[++i];
  else pos.push(a);
}
if (pos.length < 2) { console.error('usage: node tools/shot.mjs <path?query> <out.png> [--size WxH] [--wait ms] [--ready name] [--eval js] [--xr]'); process.exit(2); }
const [rel, out] = pos;
const [w, h] = opt.size.split('x').map(Number);

const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
let code = 0;
try {
  const { page, errors } = await openPage(browser, base + rel.replace(/^\//, ''), { xr: opt.xr, viewport: { width: w, height: h } });
  if (Number(opt.scale) !== 1) await page.evaluate((s) => { document.body.style.zoom = s; }, Number(opt.scale));
  const readyName = opt.ready || '__ready';
  try { await page.waitForFunction((n) => !!window[n], readyName, { timeout: opt.ready ? 120000 : Math.max(3000, Number(opt.wait)) }); } catch { if (opt.ready) throw new Error(`window.${readyName} never became truthy`); }
  if (opt.eval) await page.evaluate(opt.eval);
  await page.waitForTimeout(Number(opt.wait));
  await page.screenshot({ path: path.resolve(out) });
  console.log(`shot ${rel} -> ${out} (${w}x${h})`);
  if (errors.length) { console.error('page errors:\n  ' + errors.join('\n  ')); if (errors.some((e) => e.startsWith('pageerror'))) code = 1; }
} catch (e) {
  console.error('shot failed:', e.message);
  code = 1;
} finally {
  await browser.close();
  srv.close();
}
process.exit(code);
