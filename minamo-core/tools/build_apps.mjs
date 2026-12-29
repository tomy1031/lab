#!/usr/bin/env node
// tools/build_apps.mjs — apps.mjs と ひな型から、../minamo-<id>/ の index.html・manifest・sw.js を 書き出す。ファイルを 直した ときは もう一度。
//   それぞれの sw.js には、その アプリが つかう 声・音楽だけを 入れる（ほかの アプリの 分は 読みこまない）
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { APPS } from '../apps.mjs'; import { linesOf, musicOf } from './uses.mjs';
const core = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), lab = path.dirname(core), T = (f) => fs.readFileSync(path.join(core, 'tools', f), 'utf8'), HTML = T('app.template.html'), SW = T('sw.template.js');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), fill = (s, o) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in o)) throw new Error(`no {{${k}}}`); return o[k]; });
const walk = (d, o = []) => { for (const e of fs.readdirSync(path.join(core, d), { withFileTypes: true })) { const p = path.posix.join(d, e.name); if (e.isDirectory()) walk(p, o); else if (!/LICENSE|\.md$/.test(e.name)) o.push(p); } return o; }, voices = JSON.parse(fs.readFileSync(path.join(core, 'audio/voice/index.json'), 'utf8')), memo = new Map();
const sha = (f) => { if (!memo.has(f)) { const b = fs.readFileSync(f); memo.set(f, [crypto.createHash('sha1').update(b).digest('hex').slice(0, 10), b.length]); } return memo.get(f); };
for (const A of APPS) {
  const dir = path.join(lab, `minamo-${A.id}`); fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
  const o = { id: A.id, theme: A.theme, bg: A.bg, veil: A.veil, h1: A.id === 'yoga' ? '' : ' class="go"', titleJa: esc(A.title[0]), titleEn: esc(A.title[1]), nameJa: esc(A.name[0]), nameEn: esc(A.name[1]), shortJa: esc(A.short[0]), leadJa: esc(A.lead[0]), leadEn: esc(A.lead[1]), descJa: esc(A.lead[0] + '（日本語・英語、Meta Quest・PC・スマホ、オフライン対応）'), care: A.care.map(([a, b]) => `    <li data-ja="${esc(a)}" data-en="${esc(b)}"></li>`).join('\n') };
  fs.writeFileSync(path.join(dir, 'index.html'), fill(HTML, o));
  const shots = [['img/preview.jpg', '1280x720', 'wide'], ['img/preview-tall.jpg', '720x1280', 'narrow']].filter(([f]) => fs.existsSync(path.join(dir, f)));
  for (const [l, f] of [[0, 'manifest.webmanifest'], [1, 'manifest.en.webmanifest']]) fs.writeFileSync(path.join(dir, f), JSON.stringify({ name: A.name[l], short_name: A.short[l], description: A.lead[l], lang: ['ja', 'en'][l], start_url: './', scope: './', display: 'standalone', orientation: 'any', theme_color: A.theme, background_color: A.bg, categories: ['health', 'fitness', 'lifestyle'],
    icons: [...[192, 512].map((n) => ({ src: `img/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })), { src: 'img/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }], ...(shots.length ? { screenshots: shots.map(([src, sizes, form_factor]) => ({ src, sizes, type: 'image/jpeg', form_factor, label: A.name[l] })) } : {}) }, null, 2) + '\n');
  // その アプリが つかう ファイル
  const lines = linesOf(A.id), v = Object.entries(voices).filter(([k]) => lines.has(k.slice(3))).map(([, m]) => `audio/voice/${m.file}`), c = [...walk('js'), ...walk('img'), ...walk('models'), 'CREDITS.txt', 'audio/voice/index.json', ...v, ...musicOf(A.id).map((n) => `audio/music/${n}.mp3`)].sort();
  const files = [...['index.html', 'manifest.webmanifest', 'manifest.en.webmanifest', 'img/apple-touch-icon.png', 'img/icon-192.png', 'img/icon-512.png', 'img/icon-maskable-512.png'].map((f) => [f, path.join(dir, f)]), ...c.map((f) => [`../minamo-core/${f}`, path.join(core, f)])], H = {}; let size = 0; for (const [n, f] of files) { const [h, b] = sha(f); H[n] = h; size += b; }
  const list = JSON.stringify(H), version = crypto.createHash('sha1').update(SW + list).digest('hex').slice(0, 12); fs.writeFileSync(path.join(dir, 'sw.js'), fill(SW, { id: A.id, ja: A.name[0], version, files: list })); console.log(`minamo-${A.id}: ${files.length} files, ${v.length} voices, ${(size / 1e6).toFixed(1)} MB, version ${version}`);
}
