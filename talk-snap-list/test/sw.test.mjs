// The offline copy: complete, up to date, and gone when a newer one is in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname;

test('sw.js matches the files', () => { execFileSync(process.execPath, [`${root}tools/files.mjs`, '--check']); });

test('installs everything, serves the app without the internet, clears only its own old copies', async () => {
  const base = 'https://x.test/lab/talk-snap-list/', stores = new Map([['mimi-list-old', new Map()], ['tokinone-1', new Map()]]), on = {};
  let online = true; const asked = [];
  const res = (u) => ({ status: 200, type: 'basic', url: u, clone() { return this; } });
  const ctx = vm.createContext({ URL, console, Promise, Error, Request: class { constructor(url, o) { this.url = url; Object.assign(this, o); } },
    fetch: async (r) => { const u = r.url || r; asked.push(u); if (!online) throw new Error('offline'); return fs.existsSync(root + new URL(u).pathname.replace('/lab/talk-snap-list/', '')) ? res(u) : { status: 404 }; },
    caches: { open: async (k) => { if (!stores.has(k)) stores.set(k, new Map()); const m = stores.get(k); return { put: async (u, r) => void m.set(u, r), match: async (u) => m.get(u) }; }, keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k) } });
  ctx.self = { location: { href: `${base}sw.js` }, addEventListener: (n, f) => { on[n] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  vm.runInContext(fs.readFileSync(`${root}sw.js`, 'utf8'), ctx);
  const fire = async (n, e = {}) => { let p; on[n]({ waitUntil: (x) => { p = x; }, respondWith: (x) => { p = x; }, ...e }); return p; };
  await fire('install'); await fire('activate');
  assert.deepEqual([...stores.keys()].filter((k) => !/^mimi-list-[0-9a-f]{12}$/.test(k)), ['tokinone-1']);
  online = false;
  const get = (url, mode = 'cors') => fire('fetch', { request: { url, mode, method: 'GET' } });
  assert.equal((await get(`${base}?demo`, 'navigate')).url, `${base}index.html`); assert.equal((await get(`${base}js/main.js`)).url, `${base}js/main.js`);
  assert.equal(await get('https://generativelanguage.googleapis.com/v1beta/models'), undefined); assert.equal(await get('https://x.test/lab/tokinone/index.html'), undefined);
  online = true; await get(`${base}fonts/zen-maru-700.woff2`); online = false; assert.ok(await get(`${base}fonts/zen-maru-700.woff2`));
});
