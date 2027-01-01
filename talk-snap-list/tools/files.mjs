#!/usr/bin/env node
// Writes the version and the file list into sw.js from what is in the folder now. --check only compares.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ls = (d) => fs.readdirSync(path.join(root, d)).filter((f) => !f.startsWith('LICENSE')).sort().map((f) => `${d}/${f}`);
const all = ['index.html', 'manifest.webmanifest', ...ls('css'), ...ls('fonts'), ...ls('img'), ...ls('js')];
const hash = crypto.createHash('sha1');
for (const f of all) hash.update(f).update(fs.readFileSync(path.join(root, f)));
const version = hash.digest('hex').slice(0, 12);
const files = all.filter((f) => f !== 'fonts/zen-maru-700.woff2'); // 0.7 MB, fetched when Japanese is on the screen
const sw = path.join(root, 'sw.js'), old = fs.readFileSync(sw, 'utf8');
const now = old.replace(/const VERSION = .*/, `const VERSION = '${version}'; // @version`).replace(/const FILES = .*/, `const FILES = ${JSON.stringify(files)}; // @files`);
if (process.argv.includes('--check')) { if (now !== old) { console.error('sw.js is out of date: run node tools/files.mjs'); process.exit(1); } }
else fs.writeFileSync(sw, now);
console.log(`${files.length} files, version ${version}`);
