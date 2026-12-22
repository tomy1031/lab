// tests/db.mjs — js/store/db.js in headless Chromium through dev/db.html.
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

let failed = 0;
function check(name, cond, extra) {
  if (cond) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); }
}

const srv = await serve(0);
const url = `http://127.0.0.1:${srv.address().port}/dev/db.html`;
const browser = await launch();
try {
  const { page, errors } = await openPage(browser, url);
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(() => window.__deleteDatabase());

  // every store: put / get / getAll / keys / delete / clear
  const r = await page.evaluate(async () => {
    const db = window.__db; const out = {};
    for (const s of ['audio', 'analysis', 'scores', 'kv']) {
      await db.put(s, { n: 1, s }, 'k1'); await db.put(s, { n: 2 }, 'k2');
      out[s] = {
        get: await db.get(s, 'k1'), missing: await db.get(s, 'nope'), keys: (await db.keys(s)).sort(), all: (await db.getAll(s)).length,
      };
      await db.delete(s, 'k1'); out[s].afterDelete = await db.get(s, 'k1'); out[s].left = (await db.keys(s)).length;
      await db.delete(s, 'never-existed');
      await db.clear(s); out[s].afterClear = (await db.getAll(s)).length;
    }
    await db.put('songs', { id: 'a', title: 'A' }); await db.put('songs', { id: 'b', title: 'B' }); await db.put('songs', { id: 'a', title: 'A2' });
    out.songs = { get: await db.get('songs', 'a'), keys: (await db.keys('songs')).sort(), all: (await db.getAll('songs')).length };
    await db.delete('songs', 'a'); out.songs.left = await db.keys('songs');
    await db.clear('songs'); out.songs.afterClear = (await db.getAll('songs')).length;
    return out;
  });
  for (const s of ['audio', 'analysis', 'scores', 'kv']) {
    check(`${s}: put/get`, r[s].get.n === 1 && r[s].get.s === s);
    check(`${s}: missing key is undefined`, r[s].missing === undefined);
    check(`${s}: keys / getAll`, r[s].keys.join() === 'k1,k2' && r[s].all === 2);
    check(`${s}: delete`, r[s].afterDelete === undefined && r[s].left === 1);
    check(`${s}: clear`, r[s].afterClear === 0);
  }
  check('songs: keyPath put overwrites', r.songs.get.title === 'A2' && r.songs.keys.join() === 'a,b' && r.songs.all === 2);
  check('songs: delete / clear', r.songs.left.join() === 'b' && r.songs.afterClear === 0);

  // batch: several stores in one transaction, all or nothing
  const bt = await page.evaluate(async () => {
    const db = window.__db;
    await db.put('analysis', { v: 1 }, 's1'); await db.put('songs', { id: 's1', title: 'old' });
    await db.batch([{ store: 'analysis', value: { v: 1 }, key: 's1#prev' }, { store: 'analysis', value: { v: 2 }, key: 's1' }, { store: 'songs', value: { id: 's1', title: 'new' } }]);
    const ok = { cur: (await db.get('analysis', 's1')).v, prev: (await db.get('analysis', 's1#prev')).v, title: (await db.get('songs', 's1')).title };
    let err = null;
    // the last write is invalid (a 'songs' record without its keyPath): nothing of the batch may land
    try { await db.batch([{ store: 'analysis', value: { v: 3 }, key: 's1' }, { store: 'analysis', delete: 's1#prev' }, { store: 'songs', value: { title: 'no id' } }]); } catch (e) { err = e.message; }
    const after = { cur: (await db.get('analysis', 's1')).v, prev: (await db.get('analysis', 's1#prev')).v, title: (await db.get('songs', 's1')).title };
    await db.clear('analysis'); await db.clear('songs');
    return { ok, err, after };
  });
  check('batch: writes across stores together', bt.ok.cur === 2 && bt.ok.prev === 1 && bt.ok.title === 'new', bt);
  // update ops: read-modify-write in the batch's transaction; undefined = no write; a throwing function rolls back
  const up = await page.evaluate(async () => {
    const db = window.__db; const out = {};
    await db.put('songs', { id: 'u1', title: 'T', bpm: 1 });
    out.ret = await db.update('songs', 'u1', (s) => ({ ...s, title: 'T2' }));
    out.song = await db.get('songs', 'u1');
    out.none = await db.update('scores', 'x|n', (s) => (s ? undefined : { score: 5 }));
    out.keep = await db.update('scores', 'x|n', (s) => (s && s.score >= 3 ? undefined : { score: 3 }));
    out.score = (await db.get('scores', 'x|n')).score;
    try { await db.batch([{ store: 'analysis', value: { v: 9 }, key: 'z' }, { store: 'songs', key: 'u1', update: () => { throw new Error('boom'); } }]); } catch (e) { out.err = e.message; }
    out.z = await db.get('analysis', 'z');
    return out;
  });
  check('update: read-modify-write (keyPath store), undefined leaves the record, a throw rolls the batch back', up.ret.title === 'T2' && up.song.title === 'T2' && up.song.bpm === 1
    && up.none.score === 5 && up.keep === undefined && up.score === 5 && up.err === 'boom' && up.z === undefined, up);
  check('batch: a failing write rolls the whole batch back',!!bt.err && bt.after.cur === 2 && bt.after.prev === 1 && bt.after.title === 'new', bt);

  // a 10 MB blob round-trip, bytes and type identical; also a pattern check
  const blobRes = await page.evaluate(async () => {
    const db = window.__db;
    const bytes = new Uint8Array(10 * 1024 * 1024);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31 + (i >> 8)) & 255;
    await db.put('audio', new Blob([bytes], { type: 'audio/ogg' }), 'blob1');
    const b = await db.get('audio', 'blob1');
    const back = new Uint8Array(await b.arrayBuffer());
    let same = back.length === bytes.length;
    for (let i = 0; same && i < bytes.length; i++) if (back[i] !== bytes[i]) same = false;
    return { isBlob: b instanceof Blob, type: b.type, size: b.size, same };
  });
  check('10 MB blob round-trip', blobRes.isBlob && blobRes.type === 'audio/ogg' && blobRes.size === 10 * 1024 * 1024 && blobRes.same, blobRes);

  // 80 MB blob
  const big = await page.evaluate(async () => {
    const db = window.__db;
    const bytes = new Uint8Array(80 * 1024 * 1024);
    for (let i = 0; i < bytes.length; i += 4096) bytes[i] = (i >> 12) & 255;
    await db.put('audio', new Blob([bytes], { type: 'audio/mpeg' }), 'big');
    const b = await db.get('audio', 'big');
    const back = new Uint8Array(await b.arrayBuffer());
    let same = back.length === bytes.length;
    for (let i = 0; same && i < bytes.length; i += 4096) if (back[i] !== bytes[i]) same = false;
    await db.delete('audio', 'big');
    return { size: b.size, same };
  });
  check('80 MB blob round-trip', big.size === 80 * 1024 * 1024 && big.same, big);

  // concurrent puts
  const conc = await page.evaluate(async () => {
    const db = window.__db;
    await Promise.all(Array.from({ length: 100 }, (_, i) => db.put('kv', { i }, 'c' + i)));
    const keys = await db.keys('kv');
    const vals = await Promise.all(Array.from({ length: 100 }, (_, i) => db.get('kv', 'c' + i)));
    return { n: keys.filter((k) => k.startsWith('c')).length, ok: vals.every((v, i) => v && v.i === i) };
  });
  check('100 concurrent puts', conc.n === 100 && conc.ok, conc);

  // estimate / persist
  const est = await page.evaluate(async () => ({ e: await window.__db.estimate(), p: await window.__db.persisted(), q: await window.__db.persist() }));
  check('estimate() returns numbers', typeof est.e.usage === 'number' && typeof est.e.quota === 'number' && est.e.usage >= 0 && est.e.quota >= 0, est.e);
  check('persisted() / persist() return booleans', typeof est.p === 'boolean' && typeof est.q === 'boolean', est);

  // errors
  const errs = await page.evaluate(async () => {
    const db = window.__db; const out = {};
    for (const op of ['get', 'put', 'getAll', 'keys', 'clear', 'delete']) {
      try { await (op === 'put' ? db.put('nope', 1, 'k') : db[op]('nope', 'k')); out[op] = 'resolved'; } catch (e) { out[op] = e instanceof Error ? e.message : 'not an Error'; }
    }
    try { await db.put('kv', 1); out.nokey = 'resolved'; } catch (e) { out.nokey = e instanceof Error ? e.message : 'not an Error'; }
    try { await db.put('songs', { title: 'no id' }); out.noid = 'resolved'; } catch (e) { out.noid = e instanceof Error ? e.message : 'not an Error'; }
    return out;
  });
  check('unknown store rejects with an Error (all ops)', Object.entries(errs).filter(([k]) => !['nokey', 'noid'].includes(k)).every(([, v]) => v !== 'resolved' && v !== 'not an Error' && v.length > 0), errs);
  check('missing key on kv rejects', errs.nokey !== 'resolved' && errs.nokey !== 'not an Error', errs.nokey);
  check('songs without id rejects', errs.noid !== 'resolved' && errs.noid !== 'not an Error', errs.noid);

  // survives a reload
  await page.evaluate(async () => { await window.__db.put('kv', { keep: true }, 'persisted'); await window.__db.put('songs', { id: 'keep', title: 'K' }); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready);
  const after = await page.evaluate(async () => ({ kv: await window.__db.get('kv', 'persisted'), song: await window.__db.get('songs', 'keep'), blob: (await window.__db.get('audio', 'blob1'))?.size }));
  check('data survives a page reload', after.kv?.keep === true && after.song?.title === 'K' && after.blob === 10 * 1024 * 1024, after);

  // reopen after the connection was closed from outside (versionchange) — simulate by deleting the db in another call
  const del = await page.evaluate(async () => {
    const db = window.__db;
    await window.__deleteDatabase();
    const gone = await db.get('kv', 'persisted');
    const keys = await db.keys('songs');
    await db.put('kv', 'again', 'x');
    return { gone, keys, x: await db.get('kv', 'x') };
  });
  check('deleteDatabase wipes the data and the wrapper reopens', del.gone === undefined && del.keys.length === 0 && del.x === 'again', del);
  await page.evaluate(() => window.__deleteDatabase());

  // IndexedDB unavailable → code 'unavailable'
  const page2 = await browser.newPage();
  await page2.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); });
  await page2.goto(url, { waitUntil: 'load' });
  await page2.waitForFunction(() => window.__ready);
  const un = await page2.evaluate(async () => { try { await window.__db.get('kv', 'a'); return null; } catch (e) { return { code: e.code, msg: e.message }; } });
  check('indexedDB unavailable → code unavailable + Japanese message', un && un.code === 'unavailable' && un.msg === 'このブラウザでは曲を保存できません', un);

  // quota error mapping (simulated: a fake indexedDB that throws QuotaExceededError on put)
  const page3 = await browser.newPage();
  await page3.addInitScript(() => {
    const real = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () { throw new DOMException('quota', 'QuotaExceededError'); };
    window.__restore = () => { IDBObjectStore.prototype.put = real; };
  });
  await page3.goto(url, { waitUntil: 'load' });
  await page3.waitForFunction(() => window.__ready);
  const qu = await page3.evaluate(async () => { try { await window.__db.put('kv', 1, 'a'); return null; } catch (e) { return { code: e.code, msg: e.message }; } });
  check('QuotaExceededError → code quota + Japanese message', qu && qu.code === 'quota' && qu.msg === '保存する場所がいっぱいです。使わない曲を削除してください', qu);

  check('no console errors', errors.length === 0, errors);
} catch (e) {
  failed++; console.log('FAIL exception', e);
} finally {
  await browser.close();
  srv.close();
}
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
