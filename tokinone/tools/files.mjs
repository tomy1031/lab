#!/usr/bin/env node
// tools/files.mjs — sw.js の ファイルの 一覧と 版の 名前を、いまの 中身から 書き直す
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = [], walk = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = path.posix.join(d, e.name); if (e.isDirectory()) walk(p); else if (!/LICENSE|\.md$|\.mp4$/.test(e.name)) out.push(p); } };
for (const d of ['js', 'img', 'audio', 'assets']) walk(d); const files = ['index.html', 'manifest.webmanifest', ...out.sort()];
const h = crypto.createHash('sha1'); let size = 0; for (const f of files) { const b = fs.readFileSync(path.join(root, f)); size += b.length; h.update(f).update(b); } const v = h.digest('hex').slice(0, 12), sw = path.join(root, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const VERSION = .*/, `const VERSION = '${v}'; // @version`).replace(/const FILES = .*/, `const FILES = ${JSON.stringify(files)}; // @files`)); console.log(`${files.length} files, ${(size / 1e6).toFixed(1)} MB, version ${v}`);
