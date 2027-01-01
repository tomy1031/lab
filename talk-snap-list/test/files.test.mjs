// The Excel file and the backup file, without the screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import 'fake-indexeddb/auto';
import { createCanvas } from '@napi-rs/canvas';
import { buildXlsx } from '../js/xlsx.js';
import { ZipWriter, readZip } from '../js/zip.js';
import { Store } from '../js/store.js';
import { makeBackup, readBackup } from '../js/backup.js';
import { WORDS } from '../js/i18n.js';

const OUT = process.env.OUT || '/tmp/mimi-out';
fs.mkdirSync(OUT, { recursive: true });
const jpg = (w, h, color, text) => { const c = createCanvas(w, h), g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `700 ${h / 3}px sans-serif`; g.textAlign = 'center'; g.fillText(text, w / 2, h * 0.6); return { blob: new Blob([c.toBuffer('image/jpeg', 85)], { type: 'image/jpeg' }), w, h, thumb: c.toDataURL('image/jpeg', 50) }; };

const ROWS = {
  en: [
    { name: 'strawberry hair clip', features: ['pink with little pearls on it', 'still in its box'], qty: 3, photo: jpg(1000, 900, '#e0507f', '1') },
    { name: 'Tom & Jerry <cup> "big"', features: [], qty: 12, photo: null },
    { name: '=SUM(A1)', features: ['a tall one', 'x'.repeat(300)], qty: 1, photo: jpg(600, 1200, '#4f93d8', '3') },
    { name: 'broken \u0001 char \ud800 end 🎀', features: ['+1', '-2', '@x'], qty: 99999, photo: jpg(1600, 500, '#3f9d6e', '4') },
  ],
  ja: [
    { name: 'いちごのヘアクリップ', features: ['ピンクで小さいパールがついてて', '箱つき'], qty: 3, photo: jpg(900, 900, '#e0507f', '1') },
    { name: '青いマグカップ', features: ['取っ手が少し欠けてる'], qty: 2, photo: jpg(900, 700, '#4f93d8', '2') },
    { name: '𠮷野家の丼', features: ['とても長い説明です。'.repeat(20)], qty: 4, photo: jpg(700, 900, '#8a5a3a', '3') },
  ],
};

for (const lang of ['en', 'ja']) test(`Excel (${lang}): text, numbers and photos sit in the right rows`, async () => {
  const file = `${OUT}/list-${lang}.xlsx`;
  fs.writeFileSync(file, Buffer.from(await (await buildXlsx(ROWS[lang], WORDS[lang].xlsx)).arrayBuffer()));
  const py = `
import json,sys,openpyxl
wb=openpyxl.load_workbook(sys.argv[1]); ws=wb.active
print(json.dumps({'title':ws.title,'rows':[[c.value for c in r] for r in ws.iter_rows()],'types':[c.data_type for c in ws['C']],'imgs':sorted([[i.anchor._from.row,i.anchor._from.col,i.anchor.to.row,i.anchor.to.col,i.width,i.height] for i in ws._images]),'h':[ws.row_dimensions[r].height for r in range(1,ws.max_row+1)],'freeze':ws.freeze_panes}))`;
  const got = JSON.parse(execFileSync('python3', ['-I', '-c', py, file], { encoding: 'utf8' }));
  const L = WORDS[lang].xlsx;
  assert.equal(got.title, L.sheet);
  assert.deepEqual(got.rows[0], [L.no, L.photo, L.name, L.features, L.qty]);
  ROWS[lang].forEach((r, i) => {
    const row = got.rows[i + 1];
    assert.equal(row[0], i + 1);
    assert.equal(row[2], r.name.replace('\u0001', '').replace('\ud800 ', ' '));
    assert.equal(row[3] || '', r.features.join('\n'));
    assert.equal(row[4], r.qty);
  });
  assert.ok(got.types.every((t) => t === 's'), 'names stay text, never formulas');
  const withPhoto = ROWS[lang].map((r, i) => (r.photo ? i + 1 : 0)).filter(Boolean);
  assert.deepEqual(got.imgs.map((i) => i[0]), withPhoto);
  for (const i of got.imgs) { assert.equal(i[0], i[2]); assert.equal(i[1], 1); assert.equal(i[3], 1); }
  assert.equal(got.freeze, 'A2');
});

test('Excel: LibreOffice opens it and shows the photos', { timeout: 120000 }, () => {
  for (const lang of ['en', 'ja']) execFileSync('soffice', ['--headless', `-env:UserInstallation=file:///tmp/lo-${lang}`, '--convert-to', 'pdf', '--outdir', OUT, `${OUT}/list-${lang}.xlsx`], { stdio: 'pipe' });
  const n = execFileSync('pdfimages', ['-list', `${OUT}/list-en.pdf`], { encoding: 'utf8' }).split('\n').filter((l) => /jpeg/.test(l)).length;
  assert.equal(n, 3);
});

test('ZIP: other programs read ours, we read theirs, damage is noticed', async () => {
  const z = new ZipWriter(); await z.add('a.txt', 'hello '.repeat(200)); await z.add('写真/b.bin', new Uint8Array([1, 2, 3]));
  const blob = z.finish(); fs.writeFileSync(`${OUT}/t.zip`, Buffer.from(await blob.arrayBuffer()));
  const names = JSON.parse(execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps([[i.filename,i.file_size] for i in z.infolist()]))', `${OUT}/t.zip`], { encoding: 'utf8' }));
  assert.deepEqual(names, [['a.txt', 1200], ['写真/b.bin', 3]]);
  execFileSync('python3', ['-I', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED);z.writestr("x/list.json","hey"*100)', `${OUT}/p.zip`]);
  const r = await readZip(new Blob([fs.readFileSync(`${OUT}/p.zip`)]));
  assert.equal(await r.text('x/list.json'), 'hey'.repeat(100));
  const bad = new Uint8Array(await blob.arrayBuffer()); bad[45] ^= 255;
  await assert.rejects(async () => (await readZip(new Blob([bad]))).bytes('a.txt'));
  await assert.rejects(readZip(new Blob(['not a zip at all'])));
});

test('Backup: save, clear, bring back; twice changes nothing; the newer one wins', async () => {
  const s = await new Store('t1').open();
  const a = await s.add({ name: 'mug 青い', features: ['one', 'two'], qty: 4, said: 'a mug' });
  const b = await s.add({ name: 'plate', features: [], qty: 1 });
  const photo = jpg(800, 600, '#123456', 'A');
  await s.setPhoto(a, photo);
  const before = JSON.stringify(s.items.map(({ ref, note, ...i }) => i));
  const file = await makeBackup(s);
  await s.remove(s.items); assert.equal(s.items.length, 0);
  const s2 = await new Store('t1').open(); assert.equal(s2.items.length, 0, 'still empty after opening the app again');
  const rows = await readBackup(file);
  assert.equal(await s2.bring(rows), 2);
  assert.equal(JSON.stringify(s2.items.map(({ ref, note, ...i }) => i)), before);
  const back = await s2.photo(s2.items[0]);
  assert.deepEqual(Buffer.from(await back.blob.arrayBuffer()), Buffer.from(await photo.blob.arrayBuffer()));
  assert.equal(await s2.bring(rows), 0);
  await new Promise((r) => setTimeout(r, 5));
  await s2.change(s2.items[1], { qty: 9 });
  assert.equal(await s2.bring(rows), 0); assert.equal(s2.items[1].qty, 9);
  const s3 = await new Store('t1').open(); assert.equal(s3.items.length, 2); assert.equal(s3.items[1].qty, 9);
  const undo = await s3.remove([s3.items[0]]); assert.equal(s3.items.length, 1); await undo(); assert.equal(s3.items[0].name, 'mug 青い'); assert.ok(await s3.photo(s3.items[0]));
  assert.ok(!(await file.text()).includes('AIza'));
});

test('Backup: strange files are refused or cleaned', async () => {
  const z = new ZipWriter(); await z.add('list.json', JSON.stringify({ app: 'other', items: [] })); await assert.rejects(readBackup(z.finish()));
  const y = new ZipWriter(); await y.add('list.json', JSON.stringify({ app: 'mimi-list', items: [{ id: '../x', name: 'no' }, { id: 'abc-1', name: '<img src=x onerror=1>', qty: 'many', features: 'one', photo: { w: 1, h: 1 }, thumb: 'https://evil.test/x.png' }, { id: 'abc-1' }, null] }));
  const rows = await readBackup(y.finish());
  assert.equal(rows.length, 1); assert.equal(rows[0].item.qty, 1); assert.deepEqual(rows[0].item.features, ['one']); assert.equal(rows[0].item.thumb, ''); assert.equal(rows[0].photo, null);
});

test('200 things with big photos: Excel and backup stay quick', async () => {
  const p = jpg(1280, 1200, '#aa5577', 'big'), rows = Array.from({ length: 200 }, (_, i) => ({ name: `thing ${i}`, features: ['a', 'b'], qty: i + 1, photo: p }));
  const t = Date.now(); const f = await buildXlsx(rows, WORDS.en.xlsx);
  assert.ok(Date.now() - t < 8000); assert.ok(f.size > 1e6);
});

test('a list saved by the first version is still there, with its photos', async () => {
  const wait = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const open = indexedDB.open('old', 1); open.onupgradeneeded = () => { open.result.createObjectStore('items', { keyPath: 'id' }); open.result.createObjectStore('photos', { keyPath: 'id' }); };
  const db = await wait(open), tx = db.transaction(['items', 'photos'], 'readwrite'), p = jpg(400, 300, '#22aa88', 'old'), buf = await p.blob.arrayBuffer();
  const row = (id, order, more = {}) => ({ id, order, name: `thing ${id}`, features: ['soft'], qty: 3, said: 'soft thing', thumb: p.thumb, photo: { w: 400, h: 300 }, createdAt: order, updatedAt: order, ...more });
  for (const r of [row('b-2', 20), row('a-1', 10), row('c-3', 30, { gone: true })]) { tx.objectStore('items').put(r); tx.objectStore('photos').put({ id: r.id, buf, type: 'image/jpeg' }); }
  await new Promise((r) => { tx.oncomplete = r; }); db.close();
  const s = await new Store('old').open();
  assert.deepEqual(s.items.map((i) => [i.name, i.qty, i.features.join()]), [['thing a-1', 3, 'soft'], ['thing b-2', 3, 'soft']]);
  assert.deepEqual(Buffer.from(await (await s.photo(s.items[0])).blob.arrayBuffer()), Buffer.from(buf)); assert.deepEqual(s.log, []);
});

test('every change can be taken back later, after the app was closed, and done again', async () => {
  const open = () => new Store('log').open(), p1 = jpg(300, 300, '#ff0000', '1'), p2 = jpg(300, 300, '#0000ff', '2'), bytes = async (s, i) => Buffer.from(await (await s.photo(i)).blob.arrayBuffer());
  const b1 = Buffer.from(await p1.blob.arrayBuffer()), b2 = Buffer.from(await p2.blob.arrayBuffer());
  let s = await open();
  const a = await s.add({ name: 'mug', features: ['blue'], qty: 2, by: 'gemini' }); await s.setPhoto(a, p1); await s.add({ name: 'plate', by: 'app' });
  await s.change(a, { qty: 5, name: 'big mug' }); await s.change(a, { said: 'x' }); await s.change(a, { qty: 5 }); await s.setPhoto(a, p2);
  const first = s.log.find((e) => e.kind === 'change').id; await s.change(a, { name: 'big mugs' }, { into: first }); await s.change(a, { name: 'big mug' }, { into: first });
  assert.deepEqual(s.log.map((e) => e.kind), ['add', 'add', 'change', 'photo']);
  s = await open(); const note = (k, n = 0) => s.log.filter((e) => e.kind === k)[n], mug = () => s.find(a.id);
  assert.deepEqual(await bytes(s, mug()), b2); await s.undo(note('photo')); assert.deepEqual(await bytes(s, mug()), b1); assert.equal(mug().thumb, p1.thumb); await s.undo(note('photo')); assert.deepEqual(await bytes(s, mug()), b2);
  await s.undo(note('change')); assert.deepEqual([mug().name, mug().qty], ['mug', 2]); await s.undo(note('change')); assert.deepEqual([mug().name, mug().qty], ['big mug', 5]);
  await s.undo(note('add')); assert.equal(s.items.length, 1); assert.equal(s.canUndo(note('change')), false, 'not while the thing is off the list');
  s = await open(); assert.equal(s.items.length, 1); await s.undo(note('add')); assert.deepEqual(s.items.map((i) => i.name), ['big mug', 'plate']); assert.deepEqual(await bytes(s, mug()), b2);
  // the whole list cleared, the app closed, and back
  await s.remove(s.items); s = await open(); assert.equal(s.items.length, 0); await s.undo(note('remove')); assert.deepEqual(s.items.map((i) => i.name), ['big mug', 'plate']); assert.deepEqual(await bytes(s, mug()), b2);
  // a week later the old things are gone for good
  await s.undo(note('remove')); const real = Date.now; Date.now = () => real() + 8 * 24 * 3600e3;
  s = await open(); assert.equal(s.log.length, 0); assert.equal(s.find(a.id), null);
  Date.now = real; const left = await new Promise((r) => { const q = s.db.transaction('photos').objectStore('photos').getAllKeys(); q.onsuccess = () => r(q.result); }); assert.deepEqual(left, [], 'no photo left behind');
});
