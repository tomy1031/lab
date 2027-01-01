// The whole app in English and Japanese, and as an iPhone (see app-run.mjs), and what happens when Gemini does not do its part (left-run.mjs).
import test from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile), file = (f) => new URL(f, import.meta.url).pathname;
test('the app', { concurrency: true, timeout: 120000 }, (s) => Promise.all([['./app-run.mjs', 'the whole app', 'en'], ['./app-run.mjs', 'the whole app', 'ja'], ['./app-run.mjs', 'the whole app', 'ja', 'ios'], ['./left-run.mjs', 'Gemini leaves things out', 'en'], ['./left-run.mjs', 'Gemini leaves things out', 'ja']].map(([f, what, ...a]) => s.test(`${what}: ${a.join(' ')}`, { timeout: 110000 }, async () => { await run(process.execPath, [file(f), ...a], { env: { ...process.env, OUT: process.env.OUT || `/tmp/mimi-out/${a.join('-')}` } }); }))));
