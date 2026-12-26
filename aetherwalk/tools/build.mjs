#!/usr/bin/env node
// tools/build.mjs — the published, offline-capable build of AETHERWALK.
//
//   node tools/build.mjs <outDir> [--build <id>]
//
// Layout of <outDir>:
//   index.html              the page, pointing at v/<build>/ (the only file that changes URL-free)
//   v/<build>/js, fonts     code and fonts in a folder named after their content hash, so browsers and
//                           the service worker can keep them forever and never run stale code
//   img/, manifest.webmanifest   icons and the PWA manifest
//   sw.js                   the service worker, filled in with the build id and every file to store, so one
//                           online visit makes the app work offline. Nothing comes from another host: three.js
//                           r186.1, its add-ons and the hand models are self-hosted in js/vendor/
//   version.json            { build } — a running page checks it to offer updates
// Missing folders or files are skipped with a warning, so the script also runs on a half-built game.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const outArg = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--build');
const out = path.resolve(outArg || path.join(src, 'dist'));
const forced = args.includes('--build') ? args[args.indexOf('--build') + 1] : null;
const warn = (...a) => console.warn('[build] warning:', ...a);

// every file under dir (sorted, recursive); an empty list when the folder does not exist
const list = (dir) => {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else files.push(p);
    }
  };
  walk(dir);
  return files;
};
const rel = (from, p) => path.relative(from, p).split(path.sep).join('/');
const exists = (p) => fs.existsSync(p);

// 声は、目録（audio/voices/index.json）にあるものだけを配る。台本から外れた古い声は、手もとに残っていても入れない
const voiceDir = path.join(src, 'audio', 'voices');
const voiceSet = exists(path.join(voiceDir, 'index.json'))
  ? new Set(['index.json', ...Object.values(JSON.parse(fs.readFileSync(path.join(voiceDir, 'index.json'), 'utf8'))).map((e) => e.file)]) : null;
const shipsAudio = (p) => { const r = rel(voiceDir, p); return !voiceSet || r.startsWith('..') || r === '' || !/\.\w+$/.test(r) || voiceSet.has(r); };

// content hash of everything that ships
const hash = crypto.createHash('sha1');
const shipped = [...list(path.join(src, 'js')), ...list(path.join(src, 'fonts')), ...list(path.join(src, 'img')), ...list(path.join(src, 'models')), ...list(path.join(src, 'audio')).filter(shipsAudio),
  path.join(src, 'index.html'), path.join(src, 'story.html'), path.join(src, 'sw.js'), path.join(src, 'manifest.webmanifest')].filter(exists);
for (const f of shipped) { hash.update(rel(src, f)); hash.update(fs.readFileSync(f)); }
const build = forced || hash.digest('hex').slice(0, 12);

fs.rmSync(path.join(out, 'v'), { recursive: true, force: true });
const vdir = path.join(out, 'v', build);
fs.mkdirSync(vdir, { recursive: true });
if (exists(path.join(src, 'js'))) fs.cpSync(path.join(src, 'js'), path.join(vdir, 'js'), { recursive: true });
else warn('js/ folder missing');
if (exists(path.join(src, 'fonts'))) fs.cpSync(path.join(src, 'fonts'), path.join(vdir, 'fonts'), { recursive: true });
if (exists(path.join(src, 'img'))) fs.cpSync(path.join(src, 'img'), path.join(out, 'img'), { recursive: true });
else warn('img/ folder missing (run tools/icons.py)');
if (exists(path.join(src, 'models'))) fs.cpSync(path.join(src, 'models'), path.join(out, 'models'), { recursive: true });
if (exists(path.join(src, 'audio'))) fs.cpSync(path.join(src, 'audio'), path.join(out, 'audio'), { recursive: true, filter: shipsAudio });
if (exists(path.join(src, 'story.html'))) fs.copyFileSync(path.join(src, 'story.html'), path.join(out, 'story.html'));
if (exists(path.join(src, 'manifest.webmanifest'))) fs.copyFileSync(path.join(src, 'manifest.webmanifest'), path.join(out, 'manifest.webmanifest'));

// index.html → this build's folder. A page cached from before a deploy points at a folder that is gone,
// so its module script falls back to fetching the page afresh (onerror reload).
let html = exists(path.join(src, 'index.html')) ? fs.readFileSync(path.join(src, 'index.html'), 'utf8') : '';
if (!html) warn('index.html missing: writing an empty page');
const mainTag = /<script\s+type="module"\s+src="js\/main\.js"\s*><\/script>/;
if (mainTag.test(html)) {
  html = html.replace(mainTag,
    `<script>window.AW_BUILD = '${build}';</script>\n` +
    `<script type="module" src="v/${build}/js/main.js" onerror="location.replace(location.pathname + '?r=' + Date.now())"></script>`);
} else if (html) warn('index.html: <script type="module" src="js/main.js"> not found');
// local stylesheets under fonts/ move into the build folder too
html = html.replace(/href="fonts\//g, `href="v/${build}/fonts/`);
// the import map's self-hosted three.js ("./js/vendor/…") → this build's folder
html = html.replace(/(["'(])\.\/js\//g, `$1./v/${build}/js/`);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ build }) + '\n');

// run-time files must not come from another host (offline play, no CDN): warn about any that slipped in
{
  const mapMatch = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  const third = new Set(Object.values(mapMatch ? JSON.parse(mapMatch[1]).imports || {} : {}).filter((u) => /^https?:/.test(u)));
  for (const f of list(path.join(src, 'js'))) {
    if (!f.endsWith('.js') || f.includes(`${path.sep}vendor${path.sep}`)) continue;
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/['"](https:\/\/[^'"\s]+\.(?:m?js|glb|gltf|bin|ktx2|png|jpg|webp|mp3|ogg|woff2?))['"]/g)) third.add(m[1]);
  }
  for (const u of third) warn(`third-party run-time URL (not stored offline): ${u} — self-host it under js/vendor/`);
}

// everything in the output folder is stored, except the three files that are never cached, and .txt / LICENSE files
const precache = ['./', ...list(out).map((f) => rel(out, f))
  .filter((f) => !['index.html', 'version.json', 'sw.js'].includes(f) && !f.endsWith('.txt') && !/(^|\/)LICENSE(\.md)?$/.test(f))];
const swTemplate = exists(path.join(src, 'sw.js')) ? fs.readFileSync(path.join(src, 'sw.js'), 'utf8') : null;
if (!swTemplate) warn('sw.js template missing');
const sw = (swTemplate || '')
  .replace("'__BUILD__'", `'${build}'`)
  .replace('__PRECACHE__', JSON.stringify(precache));
fs.writeFileSync(path.join(out, 'sw.js'), sw);
console.log(`aetherwalk build ${build}: ${precache.length} files to store offline → ${out}`);
console.log(build);
