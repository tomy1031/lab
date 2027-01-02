// tests/all.mjs — every check, in parts that do not depend on each other, a few at a time (npm test).
//   node tests/all.mjs [--jobs=3] [--offline]      --offline adds tests/offline.mjs (bundles the game first)
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const jobs = Number(process.argv.find((a) => a.startsWith('--jobs='))?.slice(7) || 3);
const PARTS = [
  ['vr', 'xr.cjs'],
  ['menus', 'smoke.cjs', '--only=menus,motion'],
  ['courses 1-3', 'smoke.cjs', '--only=course1,course2,course3'],
  ['courses 4-6', 'smoke.cjs', '--only=course4,course5,course6'],
  ['courses 7-9', 'smoke.cjs', '--only=course7,course8,course9'],
  ['drift, phone, tuning', 'smoke.cjs', '--only=drift,phone,tuning'],
  ['items', 'items.cjs'],
  ['sound', 'audio.cjs'],
  ['gestures', 'gestures.mjs'],
  ...(process.argv.includes('--offline') ? [['offline', 'offline.mjs']] : []),
];
const run = ([name, file, ...args]) => new Promise((resolve) => {
  const t0 = Date.now(), p = spawn(process.execPath, [path.join(here, file), ...args], { cwd: path.join(here, '..') });
  let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => { console.log(`\n=== ${name}: ${code ? 'FAILED' : 'passed'} (${Math.round((Date.now() - t0) / 1000)} s)\n${out.trim()}`); resolve({ name, code }); });
});
const queue = [...PARTS], results = [];
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) results.push(await run(queue.shift())); }));
const bad = results.filter((r) => r.code);
console.log(bad.length ? `\n${bad.length} part(s) failed: ${bad.map((r) => r.name).join(', ')}` : `\nall ${results.length} parts passed`);
process.exit(bad.length ? 1 : 0);
