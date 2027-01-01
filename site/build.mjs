#!/usr/bin/env node
// site/build.mjs — assemble the GitHub Pages site: the lab link page plus every project, from their branches.
//
//   node site/build.mjs [outDir]          (default: .site at the repository root)
//
// Where each project comes from (git refs; override with environment variables):
//   YOKOHAMA_REF  ハマころ！ (yokohama-roll/)                 default: HEAD
//   FILMS_REF     NEXTMAKE Films (nextmake-mv/output)          default: origin/claude/nextmake-investment-video-jaigyl
//   AIC_REF       NEXTMAKE AI COMPANY (ai-company/)            default: origin/claude/ai-employee-3d-visualization-bgkso0
//   UNDOKAI_REF   運動会 絆 reel (undokai-reel/output)         default: origin/claude/ecstatic-thompson-v7ve2u (then FILMS_REF)
//   STARLIGHT_REF Starlight Lake (starlight-lake/)              default: origin/claude/jolly-faraday-yhmee4 (then FILMS_REF)
//   STARWEAVER_REF STAR WEAVER (star-weaver/)                  default: origin/claude/upbeat-wozniak-itsh33 (then FILMS_REF)
//   AETHERWALK_REF AETHERWALK (aetherwalk/)                    default: origin/claude/determined-newton-ki8tfm (then FILMS_REF)
//   KOTOBA_REF    ことばタウン (kotoba-town/)                   default: HEAD if it has kotoba-town/, else origin/claude/vr-japanese-practice-app-qqna1o
//   OFFBEAT_REF   OFFBEAT GROVE (offbeat-grove/)              default: HEAD
//   DREAMDRIFT_REF DREAM DRIFT (dream-drift/)                  default: HEAD if it has dream-drift/, else origin/claude/happy-turing-uknqds
//   RALLY_REF     RALLY COURT (rally-court/)                   default: HEAD if it has rally-court/, else origin/claude/ecstatic-euler-zw060e
//   ISLAND_REF    ひとつだけ島 (island-survival/)               default: HEAD if it has island-survival/, else origin/claude/deserted-island-survival-game-7tg6jw
//   SKYATLAS_REF  SKY ATLAS (sky-atlas/)                      default: HEAD if it has sky-atlas/, else origin/claude/nifty-hamilton-jfagze
//   ANAKATA_REF   ANAKATA (anakata/)                           default: HEAD if it has anakata/, else origin/claude/determined-turing-o80o1n
//   POWDER_REF    POWDER LINE (powder-line/)                   default: HEAD if it has powder-line/, else origin/claude/stoic-maxwell-eaq1nw
//   KOTEI_REF     KOTEI DUEL (kotei-duel/)                      default: HEAD if it has kotei-duel/, else origin/claude/it-manufacturing-card-game-2qkhxb
//   SELFINTRO_REF じこしょうかい (self-intro/output)               default: HEAD if it has self-intro/, else origin/claude/great-sagan-2ophg4
//   SPINTABLE_REF SPIN TABLE (spin-table/)                      default: HEAD if it has spin-table/, else origin/claude/gallant-cori-y69hp8
//   STARWANDERER_REF ほしわたり (star-wanderer/)               default: HEAD if it has star-wanderer/, else origin/claude/little-prince-vr-game-6d3c61-97wxou
//   PROJECTZEN_REF Project ZEN (project-zen/)                   default: HEAD if it has project-zen/, else origin/claude/super-hot-vr-immersion-f5b98c-mplqvh
//   WAVEFORGE_REF  WAVEFORGE (waveforge/)  default: HEAD if it has waveforge/, else origin/claude/intelligent-maxwell-lwvwnn
//   TENOHIRA_REF   てのひら王国 (tenohira-kingdom/)  default: HEAD
//   OUCHI_REF      むくもの おうち建国記 (ouchi-kenkoku/)  default: HEAD
//   MINAMO_REF     Minamo の 5 つの アプリ (minamo-yoga/ qigong/ taichi/ pilates/ calm/ と minamo-core/)  default: HEAD
//   TOKINONE_REF   トキノネ (tokinone/)  default: HEAD
//   TALKSNAP_REF   Mimi List (talk-snap-list/, link page には 載せていない)  default: HEAD
// The site pages themselves (site/*.html, site/img) are taken from the working tree.
// SKIP_AIC=1 skips the AI COMPANY build (it needs `npm ci`), leaving a page that links to GitHub.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const sh = (cmd, opts = {}) => (execSync(cmd, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', ...opts }) ?? '').trim();
const root = sh('git rev-parse --show-toplevel');
const siteSrc = path.join(root, 'site');
const out = path.resolve(process.argv[2] || path.join(root, '.site'));
const refs = {
  yokohama: process.env.YOKOHAMA_REF || 'HEAD',
  films: process.env.FILMS_REF || 'origin/claude/nextmake-investment-video-jaigyl',
  aic: process.env.AIC_REF || 'origin/claude/ai-employee-3d-visualization-bgkso0',
  undokai: process.env.UNDOKAI_REF || 'origin/claude/ecstatic-thompson-v7ve2u',
  starlight: process.env.STARLIGHT_REF || 'origin/claude/jolly-faraday-yhmee4',
  starweaver: process.env.STARWEAVER_REF || 'origin/claude/upbeat-wozniak-itsh33',
  aetherwalk: process.env.AETHERWALK_REF || 'HEAD',
  kotoba: process.env.KOTOBA_REF || 'HEAD',
  offbeat: process.env.OFFBEAT_REF || 'HEAD',
  dreamdrift: process.env.DREAMDRIFT_REF || 'HEAD',
  rally: process.env.RALLY_REF || 'HEAD',
  island: process.env.ISLAND_REF || 'HEAD',
  skyatlas: process.env.SKYATLAS_REF || 'HEAD',
  anakata: process.env.ANAKATA_REF || 'HEAD',
  powder: process.env.POWDER_REF || 'HEAD',
  kotei: process.env.KOTEI_REF || 'HEAD',
  selfintro: process.env.SELFINTRO_REF || 'HEAD',
  khmergt: process.env.KHMERGT_REF || 'HEAD',
  matrixcosmos: process.env.MATRIX_COSMOS_REF || 'HEAD',
  spintable: process.env.SPINTABLE_REF || 'HEAD',
  starwanderer: process.env.STARWANDERER_REF || 'HEAD',
  projectzen: process.env.PROJECTZEN_REF || 'HEAD',
  waveforge: process.env.WAVEFORGE_REF || 'HEAD',
  mofumofucraft: process.env.MOFUMOFU_REF || 'HEAD',
  tenohira: process.env.TENOHIRA_REF || 'HEAD',
  ouchi: process.env.OUCHI_REF || 'HEAD',
  minamo: process.env.MINAMO_REF || 'HEAD',
  tokinone: process.env.TOKINONE_REF || 'HEAD',
  talksnap: process.env.TALKSNAP_REF || 'HEAD',
};
// once the reel's branch is merged and deleted, take it from the films branch it was merged into
const hasRef = (ref) => { try { sh(`git -C "${root}" rev-parse --verify --quiet "${ref}^{commit}"`); return true; } catch { return false; } };
if (!process.env.UNDOKAI_REF && !hasRef(refs.undokai)) refs.undokai = refs.films;
if (!process.env.STARLIGHT_REF && !hasRef(refs.starlight)) refs.starlight = refs.films;
if (!process.env.STARWEAVER_REF && !hasRef(refs.starweaver)) refs.starweaver = refs.films;
const hasDir = (ref, dir) => { try { sh(`git -C "${root}" cat-file -e "${ref}:${dir}"`); return true; } catch { return false; } };
if (!process.env.AETHERWALK_REF && !hasDir(refs.aetherwalk, 'aetherwalk')) refs.aetherwalk = hasRef('origin/claude/determined-newton-ki8tfm') ? 'origin/claude/determined-newton-ki8tfm' : refs.films;
if (!process.env.KOTOBA_REF && !hasDir(refs.kotoba, 'kotoba-town')) refs.kotoba = 'origin/claude/vr-japanese-practice-app-qqna1o';
if (!process.env.DREAMDRIFT_REF && !hasDir(refs.dreamdrift, 'dream-drift')) refs.dreamdrift = 'origin/claude/happy-turing-uknqds';
if (!process.env.RALLY_REF && !hasDir(refs.rally, 'rally-court')) refs.rally = 'origin/claude/ecstatic-euler-zw060e';
if (!process.env.ISLAND_REF && !hasDir(refs.island, 'island-survival')) refs.island = 'origin/claude/deserted-island-survival-game-7tg6jw';
if (!process.env.SKYATLAS_REF && !hasDir(refs.skyatlas, 'sky-atlas')) refs.skyatlas = 'origin/claude/nifty-hamilton-jfagze';
if (!process.env.ANAKATA_REF && !hasDir(refs.anakata, 'anakata')) refs.anakata = 'origin/claude/determined-turing-o80o1n';
if (!process.env.POWDER_REF && !hasDir(refs.powder, 'powder-line')) refs.powder = 'origin/claude/stoic-maxwell-eaq1nw';
if (!process.env.KOTEI_REF && !hasDir(refs.kotei, 'kotei-duel')) refs.kotei = 'origin/claude/it-manufacturing-card-game-2qkhxb';
if (!process.env.SELFINTRO_REF && !hasDir(refs.selfintro, 'self-intro')) refs.selfintro = 'origin/claude/great-sagan-2ophg4';
if (!process.env.SPINTABLE_REF && !hasDir(refs.spintable, 'spin-table')) refs.spintable = 'origin/claude/gallant-cori-y69hp8';
if (!process.env.STARWANDERER_REF && !hasDir(refs.starwanderer, 'star-wanderer')) refs.starwanderer = 'origin/claude/little-prince-vr-game-6d3c61-97wxou';
if (!process.env.PROJECTZEN_REF && !hasDir(refs.projectzen, 'project-zen')) refs.projectzen = 'origin/claude/super-hot-vr-immersion-f5b98c-mplqvh';
if (!process.env.WAVEFORGE_REF && !hasDir(refs.waveforge, 'waveforge')) refs.waveforge = 'origin/claude/intelligent-maxwell-lwvwnn';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-site-'));
// extract <dir> of <ref> into a fresh temp folder and return its path
function exportDir(ref, dir) {
  const dest = fs.mkdtempSync(path.join(tmp, 'x-'));
  sh(`git -C "${root}" archive --format=tar "${ref}" "${dir}" | tar -x -C "${dest}"`, { shell: '/bin/bash' });
  return path.join(dest, dir);
}
const copy = (from, to) => fs.cpSync(from, to, { recursive: true });

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, '.nojekyll'), '');

// link page
copy(path.join(siteSrc, 'index.html'), path.join(out, 'index.html'));
copy(path.join(siteSrc, 'img'), path.join(out, 'img'));

// 01 ハマころ！ — the game is static files: page + ES modules (three.js and the font are self-hosted in js/vendor/).
// Cache-proof publishing: the code goes into v/<build>/ (a new folder for every change, so browsers can
// keep it forever and never run stale code), index.html points there, version.json names the build,
// and sw.js (service worker) is filled in with the build and its file list for the installable PWA.
{
  const src = exportDir(refs.yokohama, 'yokohama-roll');
  const dest = path.join(out, 'yokohama-roll');
  fs.mkdirSync(dest, { recursive: true });
  const build = sh(`git -C "${root}" rev-parse "${refs.yokohama}:yokohama-roll"`).slice(0, 12); // content hash of the game folder
  const vdir = path.join(dest, 'v', build);
  fs.mkdirSync(vdir, { recursive: true });
  copy(path.join(src, 'js'), path.join(vdir, 'js'));
  if (fs.existsSync(path.join(src, 'img'))) copy(path.join(src, 'img'), path.join(dest, 'img'));
  // the NexMax 3D model download page (nexmax/: viewer, nexmax.glb, preview.png) — not part of the game
  if (fs.existsSync(path.join(src, 'nexmax'))) copy(path.join(src, 'nexmax'), path.join(dest, 'nexmax'));
  let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
  const tag = '<script type="module" src="js/main.js"></script>';
  if (!html.includes(tag)) throw new Error('yokohama-roll/index.html: main.js script tag not found');
  html = html.replace(tag,
    `<script>window.HAMAKORO_BUILD = '${build}';</script>\n` +
    // a page cached from before a deploy points at a folder that is gone: fetch the page afresh
    `<script type="module" src="v/${build}/js/main.js" onerror="location.replace(location.pathname + '?r=' + Date.now())"></script>`);
  // self-hosted three.js and font (import map, @font-face): "./js/…" → the build folder, so they are precached too
  html = html.replace(/(["'(])\.\/js\//g, `$1./v/${build}/js/`);
  fs.writeFileSync(path.join(dest, 'index.html'), html);
  fs.writeFileSync(path.join(dest, 'version.json'), JSON.stringify({ build }) + '\n');
  for (const f of ['manifest.webmanifest']) if (fs.existsSync(path.join(src, f))) copy(path.join(src, f), path.join(dest, f));
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(path.relative(dest, p).split(path.sep).join('/')); } };
  walk(dest);
  // the model download is not needed to play: keep its 1+ MB out of the game's offline cache
  const precache = ['./', ...files.filter((f) => f !== 'version.json' && f !== 'index.html' && !f.startsWith('nexmax/'))];
  if (fs.existsSync(path.join(src, 'sw.js'))) {
    const sw = fs.readFileSync(path.join(src, 'sw.js'), 'utf8').replace("'__BUILD__'", `'${build}'`).replace('__PRECACHE__', JSON.stringify(precache));
    fs.writeFileSync(path.join(dest, 'sw.js'), sw);
  }
  console.log(`yokohama-roll build ${build}: ${files.length} files`);
}

// 02 NEXTMAKE Films — the 720p share versions and posters
{
  const src = exportDir(refs.films, 'nextmake-mv/output');
  const dest = path.join(out, 'nextmake-mv');
  fs.mkdirSync(path.join(dest, 'media'), { recursive: true });
  copy(path.join(siteSrc, 'films.html'), path.join(dest, 'index.html'));
  for (const f of fs.readdirSync(src)) {
    if (/_720p\.mp4$/.test(f) || /_poster\.jpg$/.test(f)) copy(path.join(src, f), path.join(dest, 'media', f));
  }
  copy(path.join(src, '01_poster.jpg'), path.join(out, 'img', 'films.jpg'));
}

// 03 NEXTMAKE AI COMPANY — only the server-free 3D office demo (client/world-preview.html) can run on Pages
{
  const dest = path.join(out, 'ai-company');
  fs.mkdirSync(dest, { recursive: true });
  const src = exportDir(refs.aic, 'ai-company');
  copy(path.join(src, 'docs', 'img', 'space_all.jpg'), path.join(out, 'img', 'ai-company.jpg'));
  let built = false;
  if (!process.env.SKIP_AIC) {
    try {
      sh('npm ci --no-audit --no-fund --ignore-scripts', { cwd: src, stdio: ['ignore', 'ignore', 'inherit'] });
      sh('npx vite build --base ./ --logLevel warn', { cwd: src, stdio: ['ignore', 'ignore', 'inherit'] });
      copy(path.join(src, 'dist'), dest);
      fs.rmSync(path.join(dest, 'index.html')); // the full app needs its server; serve the demo as the folder's page
      fs.renameSync(path.join(dest, 'world-preview.html'), path.join(dest, 'index.html'));
      built = true;
    } catch (e) {
      console.warn('ai-company demo build failed; publishing a link page instead:', e.message);
    }
  }
  if (!built) {
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>NEXTMAKE AI COMPANY</title>' +
      '<p style="font-family:sans-serif;padding:24px">3D オフィスのデモは準備中です。<a href="https://github.com/tomy1031/lab/tree/claude/ai-employee-3d-visualization-bgkso0/ai-company">ソースコード</a>・<a href="../">lab にもどる</a></p>');
  }
}

// 04 運動会 絆 — the Instagram reel (720p to play, 1080p to download for posting) and its cover frames
{
  const dest = path.join(out, 'undokai-reel');
  fs.mkdirSync(path.join(dest, 'media'), { recursive: true });
  try {
    const src = exportDir(refs.undokai, 'undokai-reel/output');
    copy(path.join(siteSrc, 'undokai.html'), path.join(dest, 'index.html'));
    for (const f of ['undokai_2026_reel.mp4', 'undokai_2026_reel_720p.mp4', 'cover_hook.jpg', 'cover_japan.jpg', 'cover_info.jpg']) {
      if (fs.existsSync(path.join(src, f))) copy(path.join(src, f), path.join(dest, 'media', f));
    }
  } catch (e) {
    console.warn(`undokai reel not found at ${refs.undokai}; publishing a link page instead:`, e.message);
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>運動会 絆 リール</title>' +
      '<p style="font-family:sans-serif;padding:24px">映像は準備中です。<a href="https://github.com/tomy1031/lab/pull/3">プルリクエスト #3</a>・<a href="../">lab にもどる</a></p>');
  }
}

// 05 Starlight Lake — WebXR vision training; static files (page + ES modules + docs, three.js from the CDN)
{
  const dest = path.join(out, 'starlight-lake');
  try {
    const src = exportDir(refs.starlight, 'starlight-lake');
    copy(src, dest);
    copy(path.join(src, 'docs', 'preview.jpg'), path.join(out, 'img', 'starlight-lake.jpg'));
  } catch (e) {
    console.warn(`starlight-lake not found at ${refs.starlight}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Starlight Lake</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="https://github.com/tomy1031/lab/pull/5">プルリクエスト #5</a>・<a href="../">lab にもどる</a></p>');
  }
}

// 06 STAR WEAVER — WebXR rhythm fitness. Its own tools/build.mjs makes the published build: an installable,
// offline-capable PWA (code and fonts in v/<content hash>/, version.json, a service worker that stores
// everything incl. three.js). Trees from before that script are copied as plain static files.
{
  const dest = path.join(out, 'star-weaver');
  try {
    const src = exportDir(refs.starweaver, 'star-weaver');
    fs.mkdirSync(dest, { recursive: true });
    if (fs.existsSync(path.join(src, 'tools', 'build.mjs'))) {
      sh(`node "${path.join(src, 'tools', 'build.mjs')}" "${dest}"`, { stdio: ['ignore', 'inherit', 'inherit'] });
    } else {
      copy(path.join(src, 'index.html'), path.join(dest, 'index.html'));
      copy(path.join(src, 'js'), path.join(dest, 'js'));
    }
    copy(path.join(src, 'docs', 'preview.jpg'), path.join(out, 'img', 'star-weaver.jpg'));
  } catch (e) {
    console.warn(`star-weaver not found at ${refs.starweaver}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>STAR WEAVER</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="https://github.com/tomy1031/lab/pull/4">プルリクエスト #4</a>・<a href="../">lab にもどる</a></p>');
  }
}

// 07 AETHERWALK — WebXR open-world fitness (walk by stepping in place). Like STAR WEAVER, its own
// tools/build.mjs makes the published build: an installable, offline-capable PWA.
{
  const dest = path.join(out, 'aetherwalk');
  try {
    const src = exportDir(refs.aetherwalk, 'aetherwalk');
    fs.mkdirSync(dest, { recursive: true });
    sh(`node "${path.join(src, 'tools', 'build.mjs')}" "${dest}"`, { stdio: ['ignore', 'inherit', 'inherit'] });
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'aetherwalk.jpg'));
    else console.warn('aetherwalk: docs/preview.jpg not found; the lab page card has no picture');
  } catch (e) {
    console.warn(`aetherwalk not found at ${refs.aetherwalk}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AETHERWALK</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="https://github.com/tomy1031/lab/pull/8">プルリクエスト #8</a>・<a href="../">lab にもどる</a></p>');
  }
}

// 08 ことばタウン — WebXR Japanese conversation practice with Gemini Live. Its own tools/bundle.mjs copies what
// ships (page, ES modules incl. the vendored three.js, lesson data, the pre-made voices, icons) and fills sw.js
// with the build id and the file list, so the town, scenes, scripts and voices work offline once opened
// (the conversation itself needs Gemini Live). Older refs without tools/bundle.mjs are copied as plain files.
{
  const dest = path.join(out, 'kotoba-town');
  try {
    const src = exportDir(refs.kotoba, 'kotoba-town');
    if (fs.existsSync(path.join(src, 'tools', 'bundle.mjs'))) {
      const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
      const build = sh(`git -C "${root}" rev-parse "${refs.kotoba}:kotoba-town"`).slice(0, 12);
      const r = bundle(src, dest, build);
      console.log(`kotoba-town build ${r.build}: ${r.files} files, ${r.mb} MB`);
    } else {
      fs.mkdirSync(dest, { recursive: true });
      for (const f of ['index.html', 'js', 'data', 'audio']) if (fs.existsSync(path.join(src, f))) copy(path.join(src, f), path.join(dest, f));
    }
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'kotoba-town.jpg'));
  } catch (e) {
    console.warn(`kotoba-town not found at ${refs.kotoba}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ことばタウン</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 09 OFFBEAT GROVE — WebXR offbeat boxercise; static files plus an offline service worker. The game's own
// tools/bundle.mjs copies what ships and fills sw.js with the build id (the folder's content hash) and the
// list of files to cache, so the published game works with no network once opened.
{
  const dest = path.join(out, 'offbeat-grove');
  try {
    const src = exportDir(refs.offbeat, 'offbeat-grove');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.offbeat}:offbeat-grove"`).slice(0, 12);
    const r = bundle(src, dest, build);
    copy(path.join(src, 'docs', 'preview.jpg'), path.join(out, 'img', 'offbeat-grove.jpg'));
    console.log(`offbeat-grove build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`offbeat-grove not found at ${refs.offbeat}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>OFFBEAT GROVE</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="https://github.com/tomy1031/lab">リポジトリ</a>・<a href="../">lab にもどる</a></p>');
  }
}

// 10 DREAM DRIFT — kart racing (gamepad / keyboard / touch / hand gestures / VR). Its own tools/bundle.mjs copies
// what ships (page, manifest, ES modules incl. the vendored three.js / MediaPipe + hand model / fonts, images, icons)
// and fills sw.js with the build id and the file list, so it works with no network once opened.
{
  const dest = path.join(out, 'dream-drift');
  try {
    const src = exportDir(refs.dreamdrift, 'dream-drift');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.dreamdrift}:dream-drift"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'dream-drift.jpg'));
    console.log(`dream-drift build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`dream-drift not found at ${refs.dreamdrift}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DREAM DRIFT</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 11 RALLY COURT — WebXR tennis. Its own tools/bundle.mjs copies what ships (the page, manifest, icons, the ES
// modules and the vendored three.js r186) and fills sw.js with the build id and the file list, so it works offline.
{
  const dest = path.join(out, 'rally-court');
  try {
    const src = exportDir(refs.rally, 'rally-court');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.rally}:rally-court"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'rally-court.jpg'));
    console.log(`rally-court build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`rally-court not found at ${refs.rally}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>RALLY COURT</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 12 ひとつだけ島 — first-person island survival (three.js, MediaPipe, Gemini Live; WebXR). Offline PWA: the game's
// own tools/bundle.mjs copies what ships (no tests / tools / dev pages) and fills sw.js with the build id and the
// files to cache, so the published game works with no network once opened (also in a VR headset).
// Older refs without tools/bundle.mjs are copied as plain static files.
{
  const dest = path.join(out, 'island-survival');
  try {
    const src = exportDir(refs.island, 'island-survival');
    if (fs.existsSync(path.join(src, 'tools', 'bundle.mjs'))) {
      const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
      const build = sh(`git -C "${root}" rev-parse "${refs.island}:island-survival"`).slice(0, 12);
      const r = bundle(src, dest, build);
      console.log(`island-survival build ${r.build}: ${r.files} files (${r.mb} MB to cache)`);
    } else {
      const skip = new Set(['tests', 'tools', 'dev']);
      fs.cpSync(src, dest, { recursive: true, filter: (p) => !skip.has(path.relative(src, p).split(path.sep)[0]) });
    }
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'island-survival.jpg'));
  } catch (e) {
    console.warn(`island-survival not found at ${refs.island}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ひとつだけ島</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 13 SKY ATLAS — fly over the real world in VR (three.js / WebXR, open map data). Static files plus an offline
// service worker, filled in by the game's own tools/bundle.mjs (like OFFBEAT GROVE). The map tiles are not
// part of the site: each player downloads the areas they want into their own browser.
{
  const dest = path.join(out, 'sky-atlas');
  try {
    const src = exportDir(refs.skyatlas, 'sky-atlas');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.skyatlas}:sky-atlas"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'sky-atlas.jpg'));
    console.log(`sky-atlas build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`sky-atlas not found at ${refs.skyatlas}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SKY ATLAS</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 14 ANAKATA — WebXR: feel the 4th and 5th dimensions (Interstellar's bulk). Like OFFBEAT GROVE, its own
// tools/bundle.mjs copies what ships and fills sw.js with the build id and the file list, so the published
// experience works with no network once opened.
{
  const dest = path.join(out, 'anakata');
  try {
    const src = exportDir(refs.anakata, 'anakata');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.anakata}:anakata"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'anakata.jpg'));
    console.log(`anakata build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`anakata not found at ${refs.anakata}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ANAKATA</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 15 POWDER LINE — WebXR snowboarding ridden with the body. Like ANAKATA, its own tools/bundle.mjs copies what
// ships and fills sw.js with the build id and the file list, so the published game works with no network once opened.
{
  const dest = path.join(out, 'powder-line');
  try {
    const src = exportDir(refs.powder, 'powder-line');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.powder}:powder-line"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'powder-line.jpg'));
    console.log(`powder-line build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`powder-line not found at ${refs.powder}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>POWDER LINE</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 16 KOTEI DUEL — a duel card game about how systems are built at Japanese IT companies (PC and WebXR). Like the
// ones above, its own tools/bundle.mjs copies what ships and fills sw.js, so the published game works offline.
{
  const dest = path.join(out, 'kotei-duel');
  try {
    const src = exportDir(refs.kotei, 'kotei-duel');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.kotei}:kotei-duel"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'kotei-duel.jpg'));
    console.log(`kotei-duel build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`kotei-duel not found at ${refs.kotei}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>KOTEI DUEL</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 17 じこしょうかい — 11 students' self-introduction speeches cut to ~27 s each; the page gets the 720p video,
// the poster and the face thumbnails for its chapter buttons
{
  const dest = path.join(out, 'self-intro');
  fs.mkdirSync(path.join(dest, 'media'), { recursive: true });
  try {
    const src = exportDir(refs.selfintro, 'self-intro/output');
    copy(path.join(siteSrc, 'self-intro.html'), path.join(dest, 'index.html'));
    for (const f of ['self_intro_720p.mp4', 'poster.jpg']) copy(path.join(src, f), path.join(dest, 'media', f));
    copy(path.join(src, 'faces'), path.join(dest, 'media', 'faces'));
    copy(path.join(src, 'poster.jpg'), path.join(out, 'img', 'self-intro.jpg'));
  } catch (e) {
    console.warn(`self-intro not found at ${refs.selfintro}; publishing a link page instead:`, e.message);
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>じこしょうかい</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 18 KHMER GT — Gran Turismo inspired Cambodia VR & hand-gesture racing (three.js / WebXR / MediaPipe, offline PWA).
{
  const dest = path.join(out, 'khmer-gt');
  try {
    const src = exportDir(refs.khmergt, 'khmer-gt');
    if (fs.existsSync(path.join(src, 'tools', 'bundle.mjs'))) {
      const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
      const build = sh(`git -C "${root}" rev-parse "${refs.khmergt}:khmer-gt"`).slice(0, 12);
      const r = bundle(src, dest, build);
      console.log(`khmer-gt build ${r.build}: ${r.files} files`);
    } else {
      fs.mkdirSync(dest, { recursive: true });
      for (const f of ['index.html', 'css', 'js', 'img']) if (fs.existsSync(path.join(src, f))) copy(path.join(src, f), path.join(dest, f));
    }
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'khmer-gt.jpg'));
  } catch (e) {
    console.warn(`khmer-gt not found at ${refs.khmergt}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>KHMER GT</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 19 THE MATRIX : COSMOS — Matrix-styled WebXR VR physics sensory lab (Relativity, Quantum, Gravity, Higher Dimensions, Superstrings).
{
  const dest = path.join(out, 'matrix-cosmos');
  try {
    const src = exportDir(refs.matrixcosmos, 'matrix-cosmos');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.matrixcosmos}:matrix-cosmos"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'matrix-cosmos.jpg'));
    console.log(`matrix-cosmos build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`matrix-cosmos not found at ${refs.matrixcosmos}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>THE MATRIX : COSMOS</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 20 SPIN TABLE — realistic WebXR table tennis. Its own tools/bundle.mjs copies what ships (the page, the ES
// modules and the vendored three.js) and fills sw.js with the build id and the file list, so it works offline.
{
  const dest = path.join(out, 'spin-table');
  try {
    const src = exportDir(refs.spintable, 'spin-table');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.spintable}:spin-table"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'spin-table.jpg'));
    console.log(`spin-table build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`spin-table not found at ${refs.spintable}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SPIN TABLE</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 21 ほしわたり — STAR WANDERER: fly between five tiny planets with your arms as wings. Its own tools/bundle.mjs
// copies what ships (the Polyfork models too) and fills sw.js, so it works with no network once opened.
{
  const dest = path.join(out, 'star-wanderer');
  try {
    const src = exportDir(refs.starwanderer, 'star-wanderer');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.starwanderer}:star-wanderer"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'star-wanderer.jpg'));
    console.log(`star-wanderer build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`star-wanderer not found at ${refs.starwanderer}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ほしわたり</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 22 Project ZEN — a time-bending dojo sparring VR game (three.js + WebXR, no build step). Its own tools/bundle.mjs
// copies what ships (the page, manifest, icons, the ES modules with the vendored three.js, and docs/DESIGN.md, which
// the page links to) and fills sw.js with the build id and the file list, so it works with no network once opened.
{
  const dest = path.join(out, 'project-zen');
  try {
    const src = exportDir(refs.projectzen, 'project-zen');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.projectzen}:project-zen"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'project-zen.jpg'));
    console.log(`project-zen build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`project-zen not found at ${refs.projectzen}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Project ZEN</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 23 WAVEFORGE — a VR rhythm-action game with six weapons and automatic charts for your own songs (three.js + WebXR,
// no build step). Its own tools/bundle.mjs copies what ships (page, css, ES modules, built-in songs, icons) and fills
// sw.js with the build id and the file list, so it works with no network once opened.
{
  const dest = path.join(out, 'waveforge');
  try {
    const src = exportDir(refs.waveforge, 'waveforge');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.waveforge}:waveforge"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'waveforge.jpg'));
    console.log(`waveforge build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`waveforge not found at ${refs.waveforge}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>WAVEFORGE</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 24 もふもふクラフトVR — MOFUMOFU CRAFT VR: cozy floating sky-island sandbox (three.js + WebXR, no build step).
{
  const dest = path.join(out, 'mofumofu-craft');
  try {
    const src = exportDir(refs.mofumofucraft, 'mofumofu-craft');
    const { bundle } = await import(pathToFileURL(path.join(src, 'tools', 'bundle.mjs')).href);
    const build = sh(`git -C "${root}" rev-parse "${refs.mofumofucraft}:mofumofu-craft"`).slice(0, 12);
    const r = bundle(src, dest, build);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'mofumofu-craft.jpg'));
    console.log(`mofumofu-craft build ${r.build}: ${r.files} files`);
  } catch (e) {
    console.warn(`mofumofu-craft not found at ${refs.mofumofucraft}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>もふもふクラフトVR</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// 25 てのひら王国 — TENOHIRA KINGDOM: a lap-sized kingdom you grow by pinching, played seated (three.js + WebXR).
// Plain static files: no build step, no tools/bundle.mjs. What ships is copied as it is — the page, the ES
// modules (with the vendored three.js in js/vendor/three/) and the models (Polyfork GLB files and their
// CREDITS.md), plus the offline kit: sw.js (precaches every runtime file so the game plays with no network; its
// file list and VERSION are maintained by hand in that file), manifest.webmanifest and the icons in img/.
// The page, js/ and models/ are required (without them a link page is published); the offline kit is copied
// when present, so an older ref without it still publishes the game, online-only.
// README.md and docs/ stay in the repository; docs/preview.jpg becomes the lab page card's picture.
{
  const dest = path.join(out, 'tenohira-kingdom');
  try {
    const src = exportDir(refs.tenohira, 'tenohira-kingdom');
    fs.mkdirSync(dest, { recursive: true });
    for (const f of ['index.html', 'js', 'models']) copy(path.join(src, f), path.join(dest, f));
    const offlineKit = ['sw.js', 'manifest.webmanifest', 'img'];
    const absent = offlineKit.filter((f) => !fs.existsSync(path.join(src, f)));
    for (const f of offlineKit) if (!absent.includes(f)) copy(path.join(src, f), path.join(dest, f));
    if (absent.length) console.warn(`tenohira-kingdom: ${absent.join(', ')} not found; the game is published without (complete) offline support`);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'tenohira-kingdom.jpg'));
    else console.warn('tenohira-kingdom: docs/preview.jpg not found; the lab page card has no picture');
    const build = sh(`git -C "${root}" rev-parse "${refs.tenohira}:tenohira-kingdom"`).slice(0, 12);
    const count = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0);
    const files = count(dest);
    console.log(`tenohira-kingdom build ${build}: ${files} files`);
  } catch (e) {
    console.warn(`tenohira-kingdom not found at ${refs.tenohira}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>てのひら王国</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// ── むくもの おうち建国記 (ouchi-kenkoku/) ──
{
  const dest = path.join(out, 'ouchi-kenkoku');
  try {
    const src = exportDir(refs.ouchi, 'ouchi-kenkoku');
    fs.mkdirSync(dest, { recursive: true });
    for (const f of ['index.html', 'js']) copy(path.join(src, f), path.join(dest, f));
    const offlineKit = ['sw.js', 'manifest.webmanifest', 'img'];
    const absent = offlineKit.filter((f) => !fs.existsSync(path.join(src, f)));
    for (const f of offlineKit) if (!absent.includes(f)) copy(path.join(src, f), path.join(dest, f));
    if (absent.length) console.warn(`ouchi-kenkoku: ${absent.join(', ')} not found; the game is published without (complete) offline support`);
    const preview = path.join(src, 'docs', 'preview.jpg');
    if (fs.existsSync(preview)) copy(preview, path.join(out, 'img', 'ouchi-kenkoku.jpg'));
    else console.warn('ouchi-kenkoku: docs/preview.jpg not found; the lab page card has no picture');
    const build = sh(`git -C "${root}" rev-parse "${refs.ouchi}:ouchi-kenkoku"`).slice(0, 12);
    const count = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0);
    const files = count(dest);
    console.log(`ouchi-kenkoku build ${build}: ${files} files`);
  } catch (e) {
    console.warn(`ouchi-kenkoku not found at ${refs.ouchi}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>むくもの おうち建国記</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// ── Minamo：ヨガ・気功・太極拳・ピラティス・瞑想の 5 つの アプリ（minamo-<id>/）と、その 共通の 部品（minamo-core/） ──
{
  const IDS = ['yoga', 'qigong', 'taichi', 'pilates', 'calm'];
  const blank = (dir) => { const dest = path.join(out, dir); fs.rmSync(dest, { recursive: true, force: true }); fs.mkdirSync(dest, { recursive: true }); fs.writeFileSync(path.join(dest, 'index.html'),
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Minamo</title>' +
    '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>'); };
  try {
    const core = exportDir(refs.minamo, 'minamo-core'), dest = path.join(out, 'minamo-core');
    fs.mkdirSync(dest, { recursive: true });
    for (const f of ['CREDITS.txt', 'js', 'img', 'audio', 'models']) copy(path.join(core, f), path.join(dest, f));
    for (const id of IDS) {
      const dir = `minamo-${id}`, src = exportDir(refs.minamo, dir), to = path.join(out, dir);
      fs.mkdirSync(to, { recursive: true });
      for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'manifest.en.webmanifest', 'img']) copy(path.join(src, f), path.join(to, f));
      copy(path.join(src, 'img', 'preview.jpg'), path.join(out, 'img', `${dir}.jpg`));
      // every file the service worker precaches must exist with the same content, or the offline copy never becomes complete
      const list = JSON.parse(/const HASH = (\{.*?\});/.exec(fs.readFileSync(path.join(to, 'sw.js'), 'utf8'))[1]);
      const bad = Object.entries(list).filter(([f, h]) => { const p = path.join(to, f); return !fs.existsSync(p) || createHash('sha1').update(fs.readFileSync(p)).digest('hex').slice(0, 10) !== h; }).map(([f]) => f);
      if (bad.length) console.warn(`${dir}/sw.js does not match the files (run node minamo-core/tools/build_apps.mjs): ${bad.slice(0, 5).join(', ')}`);
      console.log(`${dir}: ${Object.keys(list).length} files for offline use`);
    }
  } catch (e) {
    console.warn(`Minamo apps not published from ${refs.minamo}; publishing link pages instead:`, e.message);
    for (const id of IDS) blank(`minamo-${id}`);
  }
}

// ── トキノネ (tokinone/) ──
{
  const dest = path.join(out, 'tokinone');
  try {
    const src = exportDir(refs.tokinone, 'tokinone');
    fs.mkdirSync(dest, { recursive: true });
    for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'CREDITS.txt', 'js', 'img', 'audio', 'assets']) copy(path.join(src, f), path.join(dest, f));
    copy(path.join(src, 'docs', 'preview.jpg'), path.join(out, 'img', 'tokinone.jpg'));
    // every file the service worker precaches must exist, or the offline copy never becomes complete
    const list = JSON.parse(/const FILES = (\[.*?\]);/.exec(fs.readFileSync(path.join(dest, 'sw.js'), 'utf8'))[1]);
    const absent = list.filter((f) => !fs.existsSync(path.join(dest, f)));
    if (absent.length) console.warn(`tokinone: ${absent.join(', ')} in sw.js but not published (run node tools/files.mjs)`);
    console.log(`tokinone: ${list.length} files for offline use`);
  } catch (e) {
    console.warn(`tokinone not found at ${refs.tokinone}; publishing a link page instead:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'index.html'),
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>トキノネ</title>' +
      '<p style="font-family:sans-serif;padding:24px">準備中です。<a href="../">lab にもどる</a></p>');
  }
}

// ── Mimi List (talk-snap-list/)：映して 話すと 写真つきの リストに なる スマホの アプリ。link page (site/index.html) には 載せていない ──
{
  const dest = path.join(out, 'talk-snap-list');
  try {
    const src = exportDir(refs.talksnap, 'talk-snap-list');
    fs.mkdirSync(dest, { recursive: true });
    for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'css', 'fonts', 'img', 'js']) copy(path.join(src, f), path.join(dest, f));
    // every file the service worker precaches must exist, or the offline copy never becomes complete
    const list = JSON.parse(/const FILES = (\[.*?\]);/.exec(fs.readFileSync(path.join(dest, 'sw.js'), 'utf8'))[1]);
    const absent = list.filter((f) => !fs.existsSync(path.join(dest, f)));
    if (absent.length) console.warn(`talk-snap-list: ${absent.join(', ')} in sw.js but not published (run node tools/files.mjs)`);
    console.log(`talk-snap-list: ${list.length} files for offline use`);
  } catch (e) {
    console.warn(`talk-snap-list not published from ${refs.talksnap}:`, e.message);
    fs.rmSync(dest, { recursive: true, force: true });
  }
}

fs.rmSync(tmp, { recursive: true, force: true });
const size = sh(`du -sh "${out}" | cut -f1`, { shell: '/bin/bash' });
console.log(`site built in ${out} (${size}) from yokohama=${refs.yokohama} films=${refs.films} aic=${refs.aic} undokai=${refs.undokai} starlight=${refs.starlight} starweaver=${refs.starweaver} aetherwalk=${refs.aetherwalk} kotoba=${refs.kotoba} offbeat=${refs.offbeat} dreamdrift=${refs.dreamdrift} rally=${refs.rally} island=${refs.island} skyatlas=${refs.skyatlas} anakata=${refs.anakata} powder=${refs.powder} kotei=${refs.kotei} selfintro=${refs.selfintro} khmergt=${refs.khmergt} matrixcosmos=${refs.matrixcosmos} spintable=${refs.spintable} starwanderer=${refs.starwanderer} projectzen=${refs.projectzen} waveforge=${refs.waveforge} mofumofucraft=${refs.mofumofucraft} tenohira=${refs.tenohira} ouchi=${refs.ouchi} minamo=${refs.minamo} tokinone=${refs.tokinone} talksnap=${refs.talksnap}`);
