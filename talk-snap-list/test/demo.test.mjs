// Practice mode: plays by itself, with no key, and keeps away from the real list.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { phone, until } from './env.mjs';
test('practice mode fills a list by itself', { timeout: 60000 }, async () => {
  const P = phone({ query: '?demo' });
  globalThis.fetch = () => { throw new Error('practice mode must not use the internet'); }; globalThis.WebSocket = globalThis.fetch;
  await import('../js/main.js');
  await until(() => P.byText('Start')); assert.equal(P.d.querySelector('.first'), null); P.press('Start');
  const names = () => [...P.d.querySelectorAll('.list b')].map((b) => b.textContent);
  assert.equal(P.byText('Undo'), undefined, 'starts fresh'); P.press('List'); // the whole list, while the camera goes on
  await until(() => names().length === 4 && P.d.querySelectorAll('.pic img').length === 4, 45000, 'four things');
  assert.deepEqual(names(), ['vanilla candle', 'cat plate', 'blue mug', 'strawberry hair clip']); assert.deepEqual([...P.d.querySelectorAll('.num')].map((n) => n.textContent), ['×1', '×4', '×2', '×3']);
  assert.equal(localStorage.getItem('mimi-list.key'), null); assert.deepEqual(P.errors, []);
  const out = process.env.OUT || '/tmp/mimi-out'; fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/demo.html`, P.html());
  P.press('Stop'); setTimeout(() => process.exit(0), 200).unref?.();
});
