// The whole app in English and Japanese, and as an iPhone (see app-run.mjs).
import test from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile), here = new URL('./app-run.mjs', import.meta.url).pathname;
for (const a of [['en'], ['ja'], ['ja', 'ios']]) test(`the whole app: ${a.join(' ')}`, { timeout: 90000, concurrency: true }, async () => { await run(process.execPath, [here, ...a], { env: { ...process.env, OUT: process.env.OUT || `/tmp/mimi-out/${a.join('-')}` } }); });
