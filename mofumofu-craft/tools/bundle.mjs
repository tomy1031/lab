#!/usr/bin/env node
// tools/bundle.mjs — Assemble offline-ready PWA build for GitHub Pages (used by site/build.mjs).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const INCLUDE = ['index.html', 'manifest.webmanifest', 'css', 'js', 'img', 'audio', 'docs/DESIGN.md'];
const SKIP_NAMES = new Set(['.DS_Store', 'Thumbs.db']);
const MAIN_TAG = '<script type="module" src="js/main.js"></script>';

function walk(dir, base, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}

function shippingFiles(srcDir) {
  const out = [];
  for (const top of INCLUDE) {
    const p = path.join(srcDir, top);
    if (!fs.existsSync(p)) continue;
    if (fs.statSync(p).isDirectory()) out.push(...walk(p, srcDir));
    else out.push(top);
  }
  return out.filter((f) => !SKIP_NAMES.has(path.posix.basename(f)));
}

export function bundle(srcDir, outDir, buildId) {
  srcDir = path.resolve(srcDir);
  outDir = path.resolve(outDir);
  const list = shippingFiles(srcDir);
  if (!list.includes('index.html')) throw new Error('mofumofu-craft/index.html not found');
  let html = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');
  if (!html.includes(MAIN_TAG)) throw new Error(`mofumofu-craft/index.html: ${MAIN_TAG} missing`);
  const sw = fs.readFileSync(path.join(srcDir, 'sw.js'), 'utf8');

  let build = buildId;
  if (!build) {
    const h = crypto.createHash('sha1');
    for (const f of list) {
      h.update(f + '\0');
      h.update(fs.readFileSync(path.join(srcDir, f)));
    }
    h.update(sw);
    build = h.digest('hex').slice(0, 12);
  }

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  let bytes = 0;
  for (const f of list) {
    const to = path.join(outDir, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(srcDir, f), to);
    bytes += fs.statSync(to).size;
  }

  html = html.replace(MAIN_TAG, () => `<script>window.MOFUMOFU_BUILD = '${build}';</script>\n${MAIN_TAG}`);
  fs.writeFileSync(path.join(outDir, 'index.html'), html);

  const precache = ['./', ...list.filter((f) => f !== 'index.html' && !f.endsWith('.LICENSE') && !f.startsWith('docs/'))];
  const filled = sw.replace("'__BUILD__'", () => `'${build}'`).replace('__PRECACHE__', () => JSON.stringify(precache));
  fs.writeFileSync(path.join(outDir, 'sw.js'), filled);

  return { build, files: precache.length, mb: Math.round((bytes / 1048576) * 100) / 100 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const out = path.resolve(process.argv[2] || path.join(src, 'dist'));
  const r = bundle(src, out);
  console.log(`mofumofu-craft build ${r.build}: ${r.files} files to precache, ${r.mb} MB -> ${out}`);
}
