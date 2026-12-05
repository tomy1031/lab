#!/usr/bin/env node
// tools/bundle.mjs — the publishable copy of ことばタウン: copies what ships (page, manifest, ES modules incl. the
// vendored three.js and controller models, scene data, recorded voices, icons), writes the build id into
// index.html and fills sw.js with the build id and the file list, so the town works offline once opened.
// site/build.mjs (the lab site) imports bundle() from here.
//   node tools/bundle.mjs [outDir=dist]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const INCLUDE = ['index.html', 'manifest.webmanifest', 'js', 'data', 'audio', 'img'];
/** Not needed at run time (the voice generator's bookkeeping). */
const SKIP_FILES = new Set(['data/voice_manifest.json']);
/** Shipped but not precached: licence / provenance notes. */
const NOT_CACHED = (f) => /(^|\/)(LICENSE(\.md)?|SOURCES\.txt)$|\.LICENSE$/.test(f);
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

/** Files of srcDir that ship (relative, forward slashes, sorted). */
function shippingFiles(srcDir) {
  const out = [];
  for (const top of INCLUDE) {
    const p = path.join(srcDir, top);
    if (!fs.existsSync(p)) continue;
    if (fs.statSync(p).isDirectory()) out.push(...walk(p, srcDir));
    else out.push(top);
  }
  return out.filter((f) => !SKIP_NAMES.has(path.posix.basename(f)) && !SKIP_FILES.has(f));
}

/**
 * Write the publishable copy of srcDir into outDir (wiped first).
 * @param {string} srcDir  the kotoba-town folder
 * @param {string} outDir  destination
 * @param {string} [buildId]  build id; default: a hash of the shipped files' names and contents
 * @returns {{ build: string, files: number, mb: number }}  files = entries to precache ('./' included), mb = total size
 */
export function bundle(srcDir, outDir, buildId) {
  srcDir = path.resolve(srcDir); outDir = path.resolve(outDir);
  const list = shippingFiles(srcDir);
  if (!list.includes('index.html')) throw new Error('kotoba-town/index.html not found');
  let html = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');
  if (!html.includes(MAIN_TAG)) throw new Error(`kotoba-town/index.html: the tag ${MAIN_TAG} is missing`);
  const sw = fs.readFileSync(path.join(srcDir, 'sw.js'), 'utf8');
  if (!sw.includes("'__BUILD__'") || !sw.includes('__PRECACHE__')) throw new Error('kotoba-town/sw.js: placeholders missing');

  let build = buildId;
  if (!build) {
    const h = crypto.createHash('sha1');
    for (const f of list) { h.update(f + '\0'); h.update(fs.readFileSync(path.join(srcDir, f))); }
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
  html = html.replace(MAIN_TAG, () => `<script>window.KOTOBA_BUILD = '${build}';</script>\n${MAIN_TAG}`);
  fs.writeFileSync(path.join(outDir, 'index.html'), html);

  const precache = ['./', ...list.filter((f) => f !== 'index.html' && !NOT_CACHED(f))];
  const filled = sw.replace("'__BUILD__'", () => `'${build}'`).replace('__PRECACHE__', () => JSON.stringify(precache));
  fs.writeFileSync(path.join(outDir, 'sw.js'), filled);
  bytes += Buffer.byteLength(filled) + Buffer.byteLength(html) - fs.statSync(path.join(srcDir, 'index.html')).size;
  return { build, files: precache.length, mb: Math.round((bytes / 1048576) * 100) / 100 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const out = path.resolve(process.argv[2] || path.join(src, 'dist'));
  const r = bundle(src, out);
  console.log(`kotoba-town build ${r.build}: ${r.files} files to precache, ${r.mb} MB -> ${out}`);
}
