// tests/library.mjs — js/store/library.js in headless Chromium through dev/library.html, with the real db.js / id3.js,
// a real decoder (OfflineAudioContext.decodeAudioData) and a fake analyser; plus the real analyser when it exists.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
function check(name, cond, extra) {
  if (cond) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 600) : '')); }
}
const t0 = Date.now();
const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}`;
const url = `${base}/dev/library.html`;
const browser = await launch();

// Expected console noise: 404s for songs/index.json and for js/analysis/* while those modules do not exist yet.
const unexpected = (errors) => errors.filter((e) => !/Failed to load resource|404|analysis\/(analyze|client)\.js/.test(e));

async function fresh(page) {
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(() => window.WFL.deleteDatabase());
}

try {
  const { page, errors } = await openPage(browser, url);
  await page.route('**/songs/index.json', (r) => r.fulfill({ status: 404, body: 'not found' })); // no built-ins unless a scenario says so
  await page.reload();
  await fresh(page);

  // ---------------------------------------------------------------------------------------------------------------
  // 1. import: progress order, 'analyzing' at once, 'ready' at the end, tags read
  // ---------------------------------------------------------------------------------------------------------------
  const imp = await page.evaluate(async () => {
    const { Library, makeWav, fakeAnalyze, decode } = window.WFL;
    const fake = fakeAnalyze();
    const lib = new Library({ audio: { decode }, analyze: fake });
    window.lib = lib;
    await lib.init();
    const stages = []; const statusAtSaving = [];
    let changes = 0;
    lib.on('change', () => changes++);
    lib.on('progress', (p) => { stages.push(p.stage + ':' + (Math.round(p.p * 100) / 100)); if (p.stage === 'saving') statusAtSaving.push(lib.get(p.id).status); });
    const file = new File([makeWav({ seconds: 3, title: 'テスト曲', artist: 'Forge Band' })], 'my_test_song.wav', { type: 'audio/wav' });
    let early = null;
    const off = lib.on('change', () => { if (!early) early = lib.list().map((s) => ({ id: s.id, status: s.status })); });
    const p = lib.importFile(file);
    const song = await p;
    off();
    const bytes = new Uint8Array(await file.arrayBuffer());
    let sum = 0; for (let i = 0; i < bytes.length; i++) sum = (sum * 31 + bytes[i]) >>> 0;
    window.__imported = { id: song.id, sum, size: bytes.length };
    return { early, stages, statusAtSaving, song: JSON.parse(JSON.stringify(song)), changes, listLen: lib.list().length, same: lib.get(song.id) === song };
  });
  check('import: listed as analyzing at the first change', imp.early && imp.early.length === 1 && imp.early[0].status === 'analyzing', imp.early);
  const order = imp.stages.map((s) => s.split(':')[0]).filter((s, i, a) => s !== a[i - 1]);
  check('import: progress stages in order', order.join() === 'saving,decoding,analyzing,done', imp.stages);
  check('import: analyzing progress goes 0 → 1', imp.stages.includes('analyzing:0') && imp.stages.includes('analyzing:1'), imp.stages);
  check('import: status analyzing while saving', imp.statusAtSaving[0] === 'analyzing');
  check('import: ready with bpm / duration / info', imp.song.status === 'ready' && imp.song.bpm === 123.5 && Math.abs(imp.song.duration - 3) < 0.01
    && imp.song.info.melodyNotes === 4 && imp.song.info.vocalRatio === 0.75 && imp.song.info.onsets === 3, imp.song);
  check('import: tags → title / artist', imp.song.title === 'テスト曲' && imp.song.artist === 'Forge Band', imp.song);
  check('import: id / hue / source / addedAt', /^u-[0-9a-z]+-[0-9a-z]{4}$/.test(imp.song.id) && imp.song.hue >= 0 && imp.song.hue < 360
    && imp.song.source === 'user' && Math.abs(imp.song.addedAt - Date.now()) < 60000, imp.song);
  check('import: change emitted, get() returns the live object', imp.changes >= 2 && imp.same);

  // file name fallback for the title
  const fb = await page.evaluate(async () => {
    const { makeWav } = window.WFL;
    const s = await window.lib.importFile(new File([makeWav({ seconds: 1 })], 'cool_track__name.wav', { type: 'audio/wav' }));
    return { title: s.title, artist: s.artist, first: window.lib.list()[0].id === s.id };
  });
  check('import: title from file name, artist empty, newest first', fb.title === 'cool track name' && fb.artist === '' && fb.first, fb);

  // ---------------------------------------------------------------------------------------------------------------
  // 2. reload → still there, audio bytes identical, analysis intact; object URL plays the same bytes
  // ---------------------------------------------------------------------------------------------------------------
  const before = await page.evaluate(() => window.__imported);
  await page.reload();
  await page.waitForFunction(() => window.__ready);
  const rl = await page.evaluate(async (want) => {
    const { Library, fakeAnalyze, decode } = window.WFL;
    const fake = fakeAnalyze();
    const lib = new Library({ audio: { decode }, analyze: fake });
    window.lib = lib;
    await lib.init(); await lib.init(); // idempotent
    const s = lib.get(want.id);
    const data = new Uint8Array(await lib.getAudioData(want.id));
    let sum = 0; for (let i = 0; i < data.length; i++) sum = (sum * 31 + data[i]) >>> 0;
    const a = await lib.getAnalysis(want.id);
    const url = await lib.getAudioUrl(want.id);
    const url2 = await lib.getAudioUrl(want.id);
    const viaUrl = (await (await fetch(url)).arrayBuffer()).byteLength;
    await new Promise((r) => setTimeout(r, 100));
    return { song: s && JSON.parse(JSON.stringify(s)), sum, size: data.length, analysis: { v: a.version, beats: a.beats.length, bpm: a.bpm },
      urlCached: url === url2 && url.startsWith('blob:'), viaUrl, count: lib.list().length, reanalysed: fake.log.length };
  }, before);
  check('reload: song still there, ready', rl.song && rl.song.status === 'ready' && rl.song.title === 'テスト曲' && rl.count === 2, rl.song);
  check('reload: audio bytes identical', rl.sum === before.sum && rl.size === before.size, { rl: [rl.sum, rl.size], before });
  check('reload: analysis intact', rl.analysis.v === 1 && rl.analysis.beats > 3 && rl.analysis.bpm === 123.456, rl.analysis);
  check('reload: object URL cached and serves the bytes', rl.urlCached && rl.viaUrl === before.size, rl);
  check('reload: up-to-date songs are not re-analysed', rl.reanalysed === 0, rl.reanalysed);

  // ---------------------------------------------------------------------------------------------------------------
  // 3. remove deletes all four records and revokes the URL; rename persists
  // ---------------------------------------------------------------------------------------------------------------
  const rm = await page.evaluate(async (id) => {
    const { db } = window.WFL; const lib = window.lib;
    await lib.saveResult(id, { score: 100, percent: 0.5, rank: 'C', failed: false, fullCombo: false, maxCombo: 5, difficulty: 'easy', loadout: { left: 'blade', right: 'blade' } });
    await lib.saveResult(id, { score: 200, percent: 0.5, rank: 'C', failed: false, fullCombo: false, maxCombo: 5, difficulty: 'hard', loadout: { left: 'blade', right: 'blade' } });
    const url = await lib.getAudioUrl(id);
    const pre = { song: !!(await db.get('songs', id)), audio: !!(await db.get('audio', id)), analysis: !!(await db.get('analysis', id)),
      scores: (await db.keys('scores')).filter((k) => k.startsWith(id)).length };
    await lib.remove(id);
    const post = { song: !!(await db.get('songs', id)), audio: !!(await db.get('audio', id)), analysis: !!(await db.get('analysis', id)),
      scores: (await db.keys('scores')).filter((k) => k.startsWith(id)).length, listed: !!lib.get(id) };
    let revoked = false; try { await fetch(url); } catch (e) { revoked = true; }
    let again = null; try { await lib.remove(id); } catch (e) { again = e.message; }
    return { pre, post, revoked, again };
  }, before.id);
  check('remove: records existed', rm.pre.song && rm.pre.audio && rm.pre.analysis && rm.pre.scores === 2, rm.pre);
  check('remove: song, audio, analysis, scores deleted', !rm.post.song && !rm.post.audio && !rm.post.analysis && rm.post.scores === 0 && !rm.post.listed, rm.post);
  check('remove: object URL revoked', rm.revoked);
  check('remove: unknown id rejects in Japanese', rm.again === '曲が見つかりません', rm.again);

  const rn = await page.evaluate(async () => {
    const lib = window.lib; const id = lib.list()[0].id;
    await lib.rename(id, { title: '新しい名前', artist: '誰か' });
    await lib.rename(id, { title: '  ' }); // empty title is ignored
    return id;
  });
  await page.reload(); await page.waitForFunction(() => window.__ready);
  const rn2 = await page.evaluate(async (id) => {
    const { Library, decode, fakeAnalyze } = window.WFL;
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib.init(); window.lib = lib;
    const s = lib.get(id); return { title: s.title, artist: s.artist };
  }, rn);
  check('rename persists across reload', rn2.title === '新しい名前' && rn2.artist === '誰か', rn2);

  // ---------------------------------------------------------------------------------------------------------------
  // 4. two imports started together run one after the other
  // ---------------------------------------------------------------------------------------------------------------
  await fresh(page);
  const q = await page.evaluate(async () => {
    const { Library, makeWav, fakeAnalyze, decode } = window.WFL;
    const fake = fakeAnalyze({ ms: 40 });
    let decoding = 0, maxDecoding = 0;
    const audio = { decode: async (d) => { decoding++; maxDecoding = Math.max(maxDecoding, decoding); try { return await decode(d); } finally { decoding--; } } };
    const lib = new Library({ audio, analyze: fake }); await lib.init();
    const a = lib.importFile(new File([makeWav({ seconds: 2 })], 'a.wav', { type: 'audio/wav' }));
    const b = lib.importFile(new File([makeWav({ seconds: 1.5 })], 'b.wav', { type: 'audio/wav' }));
    await new Promise((r) => setTimeout(r, 30));
    const statuses = lib.list().map((s) => s.status);
    const [sa, sb] = await Promise.all([a, b]);
    return { statuses, log: fake.log.map((l) => l.phase + ':' + l.duration), maxDecoding, ready: [sa.status, sb.status] };
  });
  check('queue: both listed as analyzing while waiting', q.statuses.length === 2 && q.statuses.every((s) => s === 'analyzing'), q.statuses);
  check('queue: analyses run one after the other', q.log.join() === 'start:2,end:2,start:1.5,end:1.5', q.log);
  check('queue: one decode at a time, both ready', q.maxDecoding === 1 && q.ready.join() === 'ready,ready', q);

  // ---------------------------------------------------------------------------------------------------------------
  // 5. undecodable file, too-large file, non-audio file, too long, analyser failure
  // ---------------------------------------------------------------------------------------------------------------
  await fresh(page);
  const bad = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, db, makeWav } = window.WFL;
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib.init();
    const out = {};
    const stages = []; lib.on('progress', (p) => stages.push(p));
    try { await lib.importFile(new File([new Uint8Array(5000).fill(7)], 'garbage.mp3', { type: 'audio/mpeg' })); out.undecodable = 'resolved'; }
    catch (e) { out.undecodable = e.message; }
    const s = lib.list()[0];
    out.status = s && s.status; out.error = s && s.error;
    out.stored = (await db.get('songs', s.id)).status;
    out.errorEvent = stages.find((p) => p.stage === 'error');
    // too large: nothing stored
    const big = new File([new Uint8Array(10)], 'big.mp3', { type: 'audio/mpeg' });
    Object.defineProperty(big, 'size', { value: 81 * 1024 * 1024 });
    const nBefore = (await db.keys('songs')).length;
    try { await lib.importFile(big); out.big = 'resolved'; } catch (e) { out.big = e.message; }
    out.bigStored = (await db.keys('songs')).length - nBefore;
    out.bigListed = lib.list().length;
    try { await lib.importFile(new File(['hello'], 'notes.txt', { type: 'text/plain' })); out.txt = 'resolved'; } catch (e) { out.txt = e.message; }
    try { await lib.importFile(new File([new Uint8Array(10)], 'photo.jpg', { type: '' })); out.jpg = 'resolved'; } catch (e) { out.jpg = e.message; }
    // longer than 12 minutes (stub decoder returning a 13-minute buffer)
    const lib2 = new Library({ audio: { decode: async () => new AudioBuffer({ length: 8000 * 60 * 13, sampleRate: 8000 }) }, analyze: fakeAnalyze() });
    await lib2.init();
    try { await lib2.importFile(new File([makeWav({ seconds: 1 })], 'long.wav', { type: 'audio/wav' })); out.long = 'resolved'; } catch (e) { out.long = e.message; }
    out.longStatus = lib2.list().find((x) => x.title === 'long').status;
    // analyser that throws
    const lib3 = new Library({ audio: { decode }, analyze: fakeAnalyze({ fail: true }) }); await lib3.init();
    try { await lib3.importFile(new File([makeWav({ seconds: 1 })], 'fails.wav', { type: 'audio/wav' })); out.anFail = 'resolved'; } catch (e) { out.anFail = e.message; }
    out.anFailStatus = lib3.list().find((x) => x.title === 'fails').status;
    return out;
  });
  check('undecodable: rejects with the decoder message', bad.undecodable === 'この形式の音声は再生できません', bad.undecodable);
  check('undecodable: status error (memory and db), error progress event', bad.status === 'error' && bad.error === bad.undecodable && bad.stored === 'error'
    && bad.errorEvent && bad.errorEvent.message === bad.undecodable, bad);
  check('too large: rejects before storing anything', bad.big === 'ファイルが大きすぎます（80 MB まで）' && bad.bigStored === 0 && bad.bigListed === 1, bad);
  check('non-audio type / extension rejected', bad.txt === '音声ファイルではないようです' && bad.jpg === '音声ファイルではないようです', [bad.txt, bad.jpg]);
  check('longer than 12 min: error status and rejects', bad.long === '12 分より長い曲は取りこめません' && bad.longStatus === 'error', bad);
  check('analyser failure: error status and rejects', /^曲の解析に失敗しました/.test(bad.anFail) && bad.anFailStatus === 'error', bad);

  // ---------------------------------------------------------------------------------------------------------------
  // 6. saveResult: best per difficulty, newBest, failed runs not stored
  // ---------------------------------------------------------------------------------------------------------------
  await fresh(page);
  const sr = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav, db } = window.WFL;
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib.init();
    const s = await lib.importFile(new File([makeWav({ seconds: 1 })], 's.wav', { type: 'audio/wav' }));
    const R = (score, difficulty, failed = false) => ({ score, maxScore: 1000, percent: score / 1000, rank: 'A', failed, fullCombo: score > 900, maxCombo: 42,
      counts: {}, beads: 0, beadsTotal: 0, notesTotal: 10, timing: {}, difficulty, loadout: { left: 'shield', right: 'blade' } });
    const out = [];
    out.push(await lib.saveResult(s.id, R(500, 'normal')));
    out.push(await lib.saveResult(s.id, R(400, 'normal')));
    out.push(await lib.saveResult(s.id, R(950, 'normal', true)));
    out.push(await lib.saveResult(s.id, R(950, 'normal')));
    out.push(await lib.saveResult(s.id, R(950, 'normal')));
    out.push(await lib.saveResult(s.id, R(100, 'expert', true)));
    out.push(await lib.saveResult(s.id, R(100, 'expert')));
    const stored = await db.get('scores', s.id + '|normal');
    const storedExpert = await db.get('scores', s.id + '|expert');
    const lib2 = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib2.init();
    return { out: out.map((o) => [o.newBest, o.best && o.best.score]), stored, storedExpert, best: lib.get(s.id).best, best2: lib2.get(s.id).best };
  });
  check('saveResult: newBest sequence', JSON.stringify(sr.out) === JSON.stringify([[true, 500], [false, 500], [false, 500], [true, 950], [false, 950], [false, null], [true, 100]]), sr.out);
  check('saveResult: SongBest stored', sr.stored.score === 950 && sr.stored.loadout === 'shield+blade' && sr.stored.fullCombo === true && sr.stored.maxCombo === 42
    && sr.stored.rank === 'A' && typeof sr.stored.date === 'number' && sr.storedExpert.score === 100, sr.stored);
  check('saveResult: song.best updated and loaded on init', sr.best.normal.score === 950 && sr.best.expert.score === 100 && sr.best2.normal.score === 950 && sr.best2.expert.score === 100, sr.best2);

  // ---------------------------------------------------------------------------------------------------------------
  // 7. background re-analysis: interrupted ('analyzing' in the db), version 0, missing analysis; no unhandled rejections
  // ---------------------------------------------------------------------------------------------------------------
  await fresh(page);
  const bg = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav, db } = window.WFL;
    const meta = (id, status, addedAt) => ({ id, title: id, artist: '', source: 'user', duration: 0, bpm: 0, hue: 10, status, addedAt });
    await db.put('songs', meta('u-interrupted-aaaa', 'analyzing', 1000));
    await db.put('audio', makeWav({ seconds: 1 }), 'u-interrupted-aaaa');
    await db.put('songs', { ...meta('u-old-bbbb', 'ready', 2000), bpm: 99 });
    await db.put('audio', makeWav({ seconds: 1.25 }), 'u-old-bbbb');
    await db.put('analysis', { version: 0, beats: [], bpm: 99 }, 'u-old-bbbb');
    await db.put('songs', meta('u-noaudio-cccc', 'analyzing', 3000)); // no Blob → becomes 'error', no unhandled rejection
    await db.put('songs', { ...meta('u-fine-dddd', 'ready', 500), bpm: 128 });
    await db.put('analysis', { version: 1, beats: [0], bpm: 128 }, 'u-fine-dddd');
    await db.put('audio', makeWav({ seconds: 0.5 }), 'u-fine-dddd');
    const fake = fakeAnalyze();
    const lib = new Library({ audio: { decode }, analyze: fake });
    await lib.init();
    const atInit = lib.list().map((s) => s.id + ':' + s.status);
    for (let i = 0; i < 100 && lib.list().some((s) => s.status === 'analyzing'); i++) await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, 50));
    const after = Object.fromEntries(lib.list().map((s) => [s.id, { status: s.status, bpm: s.bpm, error: s.error }]));
    return { atInit, after, analysed: fake.log.filter((l) => l.phase === 'start').map((l) => l.duration), newVersion: (await db.get('analysis', 'u-old-bbbb')).version,
      stored: (await db.get('songs', 'u-interrupted-aaaa')).status, unhandled: window.__unhandled.slice(),
      marks: Object.fromEntries(lib.list().map((s) => [s.id, s.analysisVersion + ':' + s.outdated])), outdatedCount: lib.outdatedCount(),
      hash: lib.get('u-fine-dddd').contentHash, hashStored: (await db.get('songs', 'u-fine-dddd')).contentHash, hashOld: lib.get('u-old-bbbb').contentHash };
  });
  check('background: order newest first at init', bg.atInit.map((s) => s.split(':')[0]).join() === 'u-noaudio-cccc,u-old-bbbb,u-interrupted-aaaa,u-fine-dddd', bg.atInit);
  check('background: interrupted song re-analysed → ready', bg.after['u-interrupted-aaaa'].status === 'ready' && bg.after['u-interrupted-aaaa'].bpm === 123.5 && bg.stored === 'ready', bg.after);
  check('background: an old-version analysis is NOT redone silently, only marked outdated', bg.after['u-old-bbbb'].status === 'ready' && bg.after['u-old-bbbb'].bpm === 99
    && bg.newVersion === 0 && bg.marks['u-old-bbbb'] === '0:true', bg);
  check('background: ready song untouched; only the interrupted import was analysed', bg.after['u-fine-dddd'].status === 'ready' && bg.after['u-fine-dddd'].bpm === 128 && bg.analysed.length === 1, bg);
  check('background: analysisVersion / outdated on the meta (version 1 < 2 is outdated, fresh analysis is not)', bg.marks['u-fine-dddd'] === '1:true'
    && bg.marks['u-interrupted-aaaa'] === '1:true' && bg.outdatedCount === 3, bg.marks);
  check('background: content hash computed for stored songs without one (and saved)', /^[0-9a-f]{16}$/.test(bg.hash) && bg.hashStored === bg.hash
    && /^[0-9a-f]{16}$/.test(bg.hashOld) && bg.hashOld !== bg.hash, bg);
  check('background: missing audio → error status, no unhandled rejection', bg.after['u-noaudio-cccc'].status === 'error' && bg.unhandled.length === 0, bg);

  // reanalyze() on demand; built-in-only operations rejected later
  const re = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode } = window.WFL;
    const fake = fakeAnalyze({ bpm: 90 });
    const lib = new Library({ audio: { decode }, analyze: fake }); await lib.init();
    const stages = []; lib.on('progress', (p) => stages.push(p.stage));
    await lib.reanalyze('u-fine-dddd');
    return { bpm: lib.get('u-fine-dddd').bpm, stages: [...new Set(stages)] };
  });
  check('reanalyze: runs the pipeline from the stored Blob', re.bpm === 90 && re.stages.join() === 'decoding,analyzing,done', re);

  // ---------------------------------------------------------------------------------------------------------------
  // 8. offline: uploads still list, play and load their analysis with the network off
  // ---------------------------------------------------------------------------------------------------------------
  await page.context().setOffline(true);
  const off = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode } = window.WFL;
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib.init();
    const data = await lib.getAudioData('u-fine-dddd'); const a = await lib.getAnalysis('u-fine-dddd');
    return { n: lib.list().length, bytes: data.byteLength, bpm: a.bpm };
  });
  await page.context().setOffline(false);
  check('offline: uploads work without network', off.n === 4 && off.bytes > 1000 && off.bpm === 90, off);

  // ---------------------------------------------------------------------------------------------------------------
  // 9. built-in songs: missing / broken index.json, a fake index via routes, and the real songs/ when present
  // ---------------------------------------------------------------------------------------------------------------
  const builtinsOnce = () => page.evaluate(async () => {
    const { Library, fakeAnalyze, decode } = window.WFL;
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze() });
    try { await lib.init(); } catch (e) { return { threw: e.message }; }
    return { builtins: lib.list().filter((s) => s.source === 'builtin').length };
  });
  check('builtin: missing index.json → none, no throw', (await builtinsOnce()).builtins === 0);
  await page.unroute('**/songs/index.json');
  await page.route('**/songs/index.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[{"id": "wf-x", oops' }));
  check('builtin: broken index.json → none, no throw', (await builtinsOnce()).builtins === 0);
  await page.unroute('**/songs/index.json');

  const wavBytes = await page.evaluate(async () => Array.from(new Uint8Array(await window.WFL.makeWav({ seconds: 1 }).arrayBuffer())));
  const fakeIndex = [
    { id: 'wf-alpha', title: 'アルファ', artist: 'WAVEFORGE', genre: 'テスト', file: 'alpha.ogg', analysis: 'alpha.analysis.json', duration: 101, bpm: 128, env: 'aurora', hue: 200 },
    { id: 'wf-beta', title: 'ベータ', artist: 'WAVEFORGE', genre: 'テスト', file: 'beta.ogg', analysis: 'beta.analysis.json', duration: 120, bpm: 96, env: 'abyss', hue: 30 },
  ];
  let analysisFetches = 0;
  await page.route('**/songs/**', (r) => {
    const u = r.request().url();
    if (u.endsWith('/songs/index.json')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fakeIndex) });
    if (u.endsWith('/songs/alpha.ogg')) return r.fulfill({ status: 200, contentType: 'audio/wav', body: Buffer.from(wavBytes) });
    if (u.endsWith('/songs/alpha.analysis.json')) { analysisFetches++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: 1, bpm: 128, beats: [0, 0.47] }) }); }
    return r.fulfill({ status: 404, body: 'nf' });
  });
  await fresh(page);
  const bi = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav } = window.WFL;
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib.init();
    await lib.importFile(new File([makeWav({ seconds: 1 })], 'mine.wav', { type: 'audio/wav' }));
    const list = lib.list().map((s) => ({ id: s.id, source: s.source, status: s.status, addedAt: s.addedAt, env: s.env, hue: s.hue, bpm: s.bpm, genre: s.genre }));
    const data = await lib.getAudioData('wf-alpha');
    const url = await lib.getAudioUrl('wf-alpha');
    const a1 = await lib.getAnalysis('wf-alpha'); const a2 = await lib.getAnalysis('wf-alpha');
    const errs = {};
    try { await lib.getAudioData('wf-beta'); } catch (e) { errs.audio = e.message; }
    try { await lib.getAnalysis('wf-beta'); } catch (e) { errs.analysis = e.message; }
    try { await lib.remove('wf-alpha'); } catch (e) { errs.remove = e.message; }
    try { await lib.rename('wf-alpha', { title: 'x' }); } catch (e) { errs.rename = e.message; }
    const saved = await lib.saveResult('wf-alpha', { score: 10, percent: 0.1, rank: 'D', failed: false, fullCombo: false, maxCombo: 1, difficulty: 'easy', loadout: { left: 'blade', right: 'blade' } });
    const lib2 = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib2.init();
    return { list, bytes: data.byteLength, url, cached: a1 === a2, bpm: a1.bpm, errs, saved: saved.newBest, best2: lib2.get('wf-alpha').best.easy?.score };
  });
  check('builtin: listed first in index order with their meta', bi.list.length === 3 && bi.list[0].id === 'wf-alpha' && bi.list[1].id === 'wf-beta' && bi.list[2].source === 'user'
    && bi.list[0].status === 'ready' && bi.list[0].addedAt === 0 && bi.list[1].addedAt === 1 && bi.list[0].env === 'aurora' && bi.list[0].hue === 200
    && bi.list[0].bpm === 128 && bi.list[0].genre === 'テスト' && bi.list[0].source === 'builtin', bi.list);
  check('builtin: audio data and URL', bi.bytes === wavBytes.length && bi.url === `${base}/songs/alpha.ogg`, bi);
  check('builtin: analysis fetched once and cached', bi.cached && bi.bpm === 128 && analysisFetches === 1, { analysisFetches });
  check('builtin: missing files → Japanese errors', bi.errs.audio === '曲の音声を読みこめませんでした' && bi.errs.analysis === '曲の解析データを読みこめませんでした', bi.errs);
  check('builtin: cannot be removed / renamed', bi.errs.remove === '付属の曲は削除できません' && bi.errs.rename === '付属の曲は変更できません', bi.errs);
  check('builtin: scores saved and reloaded', bi.saved === true && bi.best2 === 10, bi);
  await page.unroute('**/songs/**');

  const realIndex = path.join(ROOT, 'songs', 'index.json');
  if (fs.existsSync(realIndex)) {
    const idx = JSON.parse(fs.readFileSync(realIndex, 'utf8'));
    const real = await page.evaluate(async () => {
      const { Library, fakeAnalyze, decode } = window.WFL;
      const lib = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib.init();
      const out = [];
      for (const s of lib.list().filter((x) => x.source === 'builtin')) {
        const r = { id: s.id, title: s.title };
        try { r.bytes = (await lib.getAudioData(s.id)).byteLength; } catch (e) { r.audioErr = e.message; }
        try { const a = await lib.getAnalysis(s.id); r.beats = a.beats.length; r.version = a.version; } catch (e) { r.analysisErr = e.message; }
        out.push(r);
      }
      return out;
    });
    check(`real songs/index.json: ${idx.length} built-in songs listed`, real.length === idx.length, real);
    for (const r of real) check(`real song ${r.id}: audio and analysis load`, r.bytes > 10000 && r.beats > 10, r);
  } else {
    console.log('skip real songs/index.json (not present yet)');
  }

  // ---------------------------------------------------------------------------------------------------------------
  // 10. db unavailable → built-in songs only, uploads rejected with the db message, scores in memory
  // ---------------------------------------------------------------------------------------------------------------
  const un = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav } = window.WFL;
    const err = () => { const e = new Error('このブラウザでは曲を保存できません'); e.code = 'unavailable'; return Promise.reject(e); };
    const deadDb = { get: err, put: err, delete: err, getAll: err, keys: err, clear: err };
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze(), db: deadDb, readTags: () => ({}) });
    let initErr = null; try { await lib.init(); } catch (e) { initErr = e.message; }
    let imp = null; try { await lib.importFile(new File([makeWav({ seconds: 1 })], 'x.wav', { type: 'audio/wav' })); } catch (e) { imp = e.message; }
    return { initErr, imp, n: lib.list().filter((s) => s.source !== 'builtin').length };
  });
  check('db unavailable: init ok, uploads rejected with the db message', un.initErr === null && un.imp === 'このブラウザでは曲を保存できません' && un.n === 0, un);

  // quota error while saving → song removed again, rejects with the db message
  await fresh(page);
  const qu = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav, db } = window.WFL;
    const quotaDb = { ...db, put: (store, v, k) => {
      if (store === 'audio') { const e = new Error('保存する場所がいっぱいです。使わない曲を削除してください'); e.code = 'quota'; return Promise.reject(e); }
      return db.put(store, v, k);
    } };
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze(), db: quotaDb });
    await lib.init();
    let msg = null; try { await lib.importFile(new File([makeWav({ seconds: 1 })], 'q.wav', { type: 'audio/wav' })); } catch (e) { msg = e.message; }
    return { msg, listed: lib.list().filter((s) => s.source !== 'builtin').length, stored: (await db.keys('songs')).length };
  });
  check('quota: song removed again, rejects with the db message', qu.msg === '保存する場所がいっぱいです。使わない曲を削除してください' && qu.listed === 0 && qu.stored === 0, qu);

  // quota error while re-analysing a STORED song through the import pipeline (an 'error' song retried, with its old
  // analysis and a best score): the song is kept (status error), nothing of it is deleted
  await fresh(page);
  const qs = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav, db } = window.WFL;
    await db.put('songs', { id: 'u-q-0001', title: 'kept', artist: 'A', source: 'user', duration: 1, bpm: 100, hue: 1, status: 'error', error: 'x', addedAt: 1, analysisSource: 'device' });
    await db.put('analysis', { version: 1, duration: 1, bpm: 100, beats: [0, 0.5], onsets: [] }, 'u-q-0001');
    await db.put('audio', makeWav({ seconds: 1 }), 'u-q-0001');
    await db.put('scores', { score: 4242, percent: 0.9, rank: 'A', fullCombo: false, maxCombo: 9, loadout: '', date: 1 }, 'u-q-0001|normal');
    const quota = () => { const e = new Error('保存する場所がいっぱいです。使わない曲を削除してください'); e.code = 'quota'; return Promise.reject(e); };
    const quotaDb = { ...db, batch: quota, put: (store, v, k) => (store === 'analysis' ? quota() : db.put(store, v, k)) };
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze({ version: 2 }), db: quotaDb });
    await lib.init();
    let code = null; try { await lib.reanalyze('u-q-0001'); } catch (e) { code = e.code; }
    const s = lib.get('u-q-0001');
    return { code, listed: !!s, status: s && s.status, best: s && s.best.normal && s.best.normal.score, meta: !!(await db.get('songs', 'u-q-0001')),
      audio: !!(await db.get('audio', 'u-q-0001')), analysis: ((await db.get('analysis', 'u-q-0001')) || {}).bpm, score: ((await db.get('scores', 'u-q-0001|normal')) || {}).score };
  });
  // a ready song: quota during the swap (backup + new analysis + meta in one transaction), and a failed read of the
  // current analysis just before the swap → the re-analysis fails, the current analysis stays, no backup is invented
  await fresh(page);
  const qr = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav, db } = window.WFL;
    await db.put('songs', { id: 'u-r-0001', title: 'ready', artist: 'A', source: 'user', duration: 1, bpm: 100, hue: 1, status: 'ready', addedAt: 1, analysisSource: 'device' });
    await db.put('analysis', { version: 1, duration: 1, bpm: 100, beats: [0, 0.5], onsets: [] }, 'u-r-0001');
    await db.put('audio', makeWav({ seconds: 1 }), 'u-r-0001');
    const fail = (code) => { const e = new Error(code); e.code = code; return Promise.reject(e); };
    const state = async (lib) => ({ status: lib.get('u-r-0001').status, cur: ((await db.get('analysis', 'u-r-0001')) || {}).bpm, bak: ((await db.get('analysis', 'u-r-0001#prev')) || {}).bpm || null, prev: !!lib.get('u-r-0001').prevAnalysis });
    const out = {};
    let lib = new Library({ audio: { decode }, analyze: fakeAnalyze({ version: 2, bpm: 150 }), db: { ...db, batch: () => fail('quota') } });
    await lib.init();
    try { await lib.reanalyze('u-r-0001'); } catch (e) { out.quota = e.code; }
    out.quotaState = await state(lib);
    let armed = false;
    lib = new Library({ audio: { decode }, analyze: (b, p) => { armed = true; return fakeAnalyze({ version: 2, bpm: 150 })(b, p); },
      db: { ...db, get: (s, k) => (armed && s === 'analysis' ? fail('read') : db.get(s, k)) } });
    await lib.init();
    try { await lib.reanalyze('u-r-0001'); } catch (e) { out.read = e.code; }
    out.readState = await state(lib);
    return out;
  });
  check('quota during the swap of a ready song: rejected, current analysis kept, no backup', qr.quota === 'quota' && qr.quotaState.status === 'ready' && qr.quotaState.cur === 100
    && qr.quotaState.bak === null && !qr.quotaState.prev, qr);
  check('read error just before the swap: rejected, current analysis NOT overwritten without a backup', qr.read === 'read' && qr.readState.status === 'ready' && qr.readState.cur === 100
    && qr.readState.bak === null, qr);
  // two tabs: two Library instances over the same database. A re-analyses (and saves a better score); B, whose copy
  // is out of date, renames, saves a lower and then a higher score and sets a timing offset. Nothing A wrote is lost.
  await fresh(page);
  const tt = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav, db } = window.WFL;
    const id = 'u-t-0001';
    await db.put('songs', { id, title: 'Old Name', artist: 'A', source: 'user', duration: 1, bpm: 100, hue: 1, status: 'ready', addedAt: 1, analysisSource: 'device' });
    await db.put('analysis', { version: 1, duration: 1, bpm: 100, beats: [0, 0.5], onsets: [] }, id);
    await db.put('audio', makeWav({ seconds: 1 }), id);
    await db.put('scores', { score: 500, percent: 0.5, rank: 'B', fullCombo: false, maxCombo: 5, loadout: '', date: 1 }, id + '|normal');
    const A = new Library({ audio: { decode }, analyze: fakeAnalyze({ version: 2, bpm: 150 }) });
    const B = new Library({ audio: { decode }, analyze: fakeAnalyze({ version: 2, bpm: 150 }) });
    await A.init(); await B.init();
    await A.reanalyze(id);
    await A.saveResult(id, { difficulty: 'normal', score: 900, percent: 0.9, rank: 'A' });
    const out = {};
    await B.rename(id, { title: 'New Name' });
    out.lower = await B.saveResult(id, { difficulty: 'normal', score: 700, percent: 0.7, rank: 'B' });
    out.afterLower = (await db.get('scores', id + '|normal')).score;
    out.bMemAfterLower = B.get(id).best.normal.score;
    out.higher = (await B.saveResult(id, { difficulty: 'normal', score: 1000, percent: 1, rank: 'S' })).newBest;
    await B.setTimingOffset(id, 12);
    const m = await db.get('songs', id);
    out.stored = { title: m.title, v: m.analysisVersion, at: m.analyzedAt > 0, prev: m.prevAnalysis && m.prevAnalysis.version, bpm: m.bpm, timing: m.timingOffsetMs, score: (await db.get('scores', id + '|normal')).score };
    out.bMem = { prev: !!B.get(id).prevAnalysis, v: B.get(id).analysisVersion, bpm: B.get(id).bpm };
    const C = new Library({ audio: { decode }, analyze: fakeAnalyze() });
    await C.init();
    let err = null; try { await C.restoreAnalysis(id); } catch (e) { err = e.code || e.message; }
    const c = C.get(id);
    out.restored = { err, cur: (await db.get('analysis', id)).bpm, bak: (await db.get('analysis', id + '#prev')).bpm, title: c.title, using: c.usingPrevious, prevTiming: c.prevAnalysis && c.prevAnalysis.timingOffsetMs, best: c.best.normal.score };
    return out;
  });
  check('two tabs: a stale rename keeps prevAnalysis / analysisVersion / analyzedAt / bpm written by the other tab, with the new name', tt.stored.title === 'New Name'
    && tt.stored.v === 2 && tt.stored.at && tt.stored.prev === 1 && tt.stored.bpm === 150, tt.stored);
  check('two tabs: a stale tab cannot lower a stored best (700 < 900 stays 900, reported as no new best)', tt.lower.newBest === false && tt.afterLower === 900
    && tt.bMemAfterLower === 900, tt);
  check('two tabs: a higher score from the stale tab is stored; its timing offset is stored on the record', tt.higher === true && tt.stored.score === 1000 && tt.stored.timing === 12, tt.stored);
  check('two tabs: the stale tab\'s copy is refreshed from what was written', tt.bMem.prev && tt.bMem.v === 2 && tt.bMem.bpm === 150, tt.bMem);
  check('two tabs: restore still works from a fresh instance (offset follows, name and best kept)', tt.restored.err === null && tt.restored.cur === 100 && tt.restored.bak === 150
    && tt.restored.title === 'New Name' && tt.restored.using && tt.restored.prevTiming === 12 && tt.restored.best === 1000, tt.restored);

  // remove(): one transaction — when it cannot complete, nothing of the song is deleted (and it is listed again)
  await fresh(page);
  const rmTx = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav, db } = window.WFL;
    const id = 'u-d-0001';
    await db.put('songs', { id, title: 'keep me', artist: '', source: 'user', duration: 1, bpm: 100, hue: 1, status: 'ready', addedAt: 1, analysisSource: 'device' });
    await db.put('analysis', { version: 1, bpm: 100, beats: [0] }, id);
    await db.put('analysis', { version: 2, bpm: 150, beats: [0] }, id + '#prev');
    await db.put('audio', makeWav({ seconds: 1 }), id);
    await db.put('scores', { score: 1, percent: 0, rank: 'C', fullCombo: false, maxCombo: 0, loadout: '', date: 1 }, id + '|easy');
    const fail = () => { const e = new Error('analysis store broken'); e.code = 'error'; return Promise.reject(e); };
    // the analysis store fails: alone, and as part of a transaction
    const brokenDb = { ...db, delete: (s, k) => (s === 'analysis' ? fail() : db.delete(s, k)), batch: (ops) => (ops.some((o) => o.store === 'analysis') ? fail() : db.batch(ops)) };
    const lib = new Library({ audio: { decode }, analyze: fakeAnalyze(), db: brokenDb });
    await lib.init();
    let err = null; try { await lib.remove(id); } catch (e) { err = e.message; }
    const left = { songs: !!(await db.get('songs', id)), audio: !!(await db.get('audio', id)), analysis: !!(await db.get('analysis', id)), prev: !!(await db.get('analysis', id + '#prev')), score: !!(await db.get('scores', id + '|easy')) };
    const ok = new Library({ audio: { decode }, analyze: fakeAnalyze() });
    await ok.init(); try { await ok.remove(id); } catch (e) { /* a half-deleted song may not even be listed */ }
    const gone = { songs: await db.get('songs', id), audio: await db.get('audio', id), analysis: await db.get('analysis', id), prev: await db.get('analysis', id + '#prev'), score: await db.get('scores', id + '|easy') };
    return { err, listed: !!lib.get(id), left, gone: Object.values(gone).every((v) => v === undefined) };
  });
  check('remove: a failing transaction deletes nothing (no half-deleted song) and the song is listed again', rmTx.err && rmTx.listed
    && Object.values(rmTx.left).every(Boolean), rmTx);
  check('remove: meta, audio, analysis, #prev and scores deleted together', rmTx.gone, rmTx);
  check('quota while re-analysing a stored song: the song, its audio, analysis and score are kept (status error)', qs.code === 'quota' && qs.listed && qs.status === 'error'
    && qs.best === 4242 && qs.meta && qs.audio && qs.analysis === 100 && qs.score === 4242, qs);

  // ---------------------------------------------------------------------------------------------------------------
  // 11. the real analyser (js/analysis/client.js) on a short synthesised drum loop, when it exists
  // ---------------------------------------------------------------------------------------------------------------
  if (fs.existsSync(path.join(ROOT, 'js/analysis/client.js'))) {
    await fresh(page);
    const ra = await page.evaluate(async () => {
      const { Library, decode, makeWav } = window.WFL;
      const lib = new Library({ audio: { decode } });
      await lib.init();
      const t = performance.now();
      try {
        const s = await lib.importFile(new File([makeWav({ seconds: 12, sampleRate: 44100, channels: 2, bpm: 120, drums: true })], 'drums.wav', { type: 'audio/wav' }));
        const a = await lib.getAnalysis(s.id);
        return { ms: Math.round(performance.now() - t), bpm: s.bpm, status: s.status, info: s.info, version: a.version, beats: a.beats.length, libVersion: lib.analysisVersion };
      } catch (e) { return { error: e.message, ms: Math.round(performance.now() - t) }; }
    });
    console.log('info real analyser: ' + JSON.stringify(ra));
    check('real analyser: imports a 12 s drum loop', !ra.error && ra.status === 'ready' && ra.beats > 0, ra);
  } else {
    console.log('skip real analyser (js/analysis/client.js not present yet)');
    await fresh(page);
    const na = await page.evaluate(async () => {
      const { Library, decode, makeWav } = window.WFL;
      const lib = new Library({ audio: { decode } }); await lib.init();
      try { await lib.importFile(new File([makeWav({ seconds: 1 })], 'n.wav', { type: 'audio/wav' })); return { msg: 'resolved' }; }
      catch (e) { return { msg: e.message, status: lib.list()[0].status, version: lib.analysisVersion }; }
    });
    check('no analyser module: error status, readable message, version fallback 1', na.msg === '解析プログラムを読みこめませんでした' && na.status === 'error' && na.version === 1, na);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // 12. audio + analysis file (importWithAnalysis), auto-align, export round-trip, pairFiles
  // ---------------------------------------------------------------------------------------------------------------
  await fresh(page);
  const helpers = () => {
    /** An analysis file for the makeWav click track (a click every 0.25 s), all times + shift; hits: override onset times. */
    window.makeAnaFile = (seconds, shift = 0, extra = {}) => {
      const beats = [], onsets = [];
      for (let k = 0; k * 0.25 < seconds - 0.1; k++) {
        const t = Math.round((k * 0.25 + shift) * 1e4) / 1e4;
        if (k % 2 === 0) beats.push(t);
        onsets.push({ t, type: k % 2 ? 'snare' : 'kick', strength: 1, pan: 0 });
      }
      const hits = extra.hits;
      return {
        format: 'waveforge-analysis', formatVersion: 1, title: extra.title || 'ファイルの曲', artist: 'PC',
        audio: { fileName: 'click.wav', duration: extra.duration || seconds }, analyzer: { name: 'pc-precise', version: '2' },
        analysis: {
          version: 1, duration: extra.duration || seconds, bpm: 120, bpmConfidence: 1, beats, downbeats: [0, 4].filter((k) => k < beats.length), meter: 4,
          onsets: hits ? hits.map((t) => ({ t, type: 'kick', strength: 1, pan: 0 })) : onsets,
          melody: [{ t: 1 + shift, dur: 0.4, pitch: 69, strength: 1, vocal: 0.8 }],
          sections: [{ t0: 0, t1: extra.duration || seconds, energy: 0.6, label: 'verse' }],
          energy: { step: 0.25, values: new Array(Math.ceil((extra.duration || seconds) / 0.25)).fill(0.5) },
        },
      };
    };
    window.jsonFile = (obj, name) => new File([JSON.stringify(obj)], name, { type: 'application/json' });
  };
  await page.evaluate(helpers);
  const wf = await page.evaluate(async () => {
    const { Library, makeWav, fakeAnalyze, decode, db } = window.WFL;
    const fake = fakeAnalyze();
    const lib = new Library({ audio: { decode }, analyze: fake }); await lib.init();
    window.lib = lib; window.fakeLog = fake.log;
    // three click tracks with different bytes (a different tag), so that each is a different song (content hash)
    const wav = new File([makeWav({ seconds: 20 })], 'click.wav', { type: 'audio/wav' });
    const wavB = new File([makeWav({ seconds: 20, title: 'b' })], 'click.wav', { type: 'audio/wav' });
    const wavC = new File([makeWav({ seconds: 20, title: 'c' })], 'click.wav', { type: 'audio/wav' });
    window.clickWav = wav; window.clickWavB = wavB;
    const out = {};
    // a. valid, unshifted file → ready at once, no analyser
    const stages = []; let firstStatus = null;
    lib.on('progress', (p) => stages.push(p.stage));
    const offc = lib.on('change', () => { const s = lib.list()[0]; if (s && !firstStatus) firstStatus = s.status; });
    const f0 = window.makeAnaFile(20, 0);
    const s0 = await lib.importWithAnalysis(wav, window.jsonFile(f0, 'click.wfa.json'));
    offc();
    const a0 = await lib.getAnalysis(s0.id);
    out.a = { song: JSON.parse(JSON.stringify(s0)), stages: [...new Set(stages)], firstStatus, analysed: fake.log.length,
      same: JSON.stringify(a0) === JSON.stringify(f0.analysis), dbSong: (await db.get('songs', s0.id)).analysisSource, audio: !!(await db.get('audio', s0.id)) };
    // b. every time + 40 ms against the audio → aligned
    const f40 = window.makeAnaFile(20, 0.04, { title: 'ずれた曲' });
    const s40 = await lib.importWithAnalysis(wavB, f40);
    const a40 = await lib.getAnalysis(s40.id);
    const errs = a40.onsets.map((o, i) => o.t - i * 0.25);
    out.b = { alignedMs: s40.info.alignedMs, maxErr: Math.max(...errs.map(Math.abs)), meanErr: errs.reduce((x, y) => x + y, 0) / errs.length,
      beat0: a40.beats[0], melody: a40.melody[0].t };
    // c. hits unrelated to the audio → no clear peak → left alone
    let seed = 3; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const hits = []; for (let t = 0.33; t < 19; t += 0.2 + rnd() * 0.5) hits.push(Math.round(t * 1e4) / 1e4);
    const fr = window.makeAnaFile(20, 0, { hits, title: 'あいまい' });
    const sr = await lib.importWithAnalysis(wavC, fr);
    out.c = { alignedMs: sr.info.alignedMs, same: JSON.stringify(await lib.getAnalysis(sr.id)) === JSON.stringify(fr.analysis) };
    out.analysedAfter = fake.log.length;
    return out;
  });
  check('analysis file: ready without the analyser, stages saving → decoding → done', wf.a.song.status === 'ready' && wf.a.analysed === 0
    && wf.a.stages.join() === 'saving,decoding,done' && wf.a.firstStatus === 'ready', wf.a);
  check('analysis file: meta (source file, analyzer, title from the file, duration from the audio, bpm)', wf.a.song.analysisSource === 'file' && wf.a.song.analyzerName === 'pc-precise'
    && wf.a.song.title === 'ファイルの曲' && wf.a.song.artist === 'PC' && Math.abs(wf.a.song.duration - 20) < 0.01 && wf.a.song.bpm === 120 && wf.a.dbSong === 'file' && wf.a.audio, wf.a.song);
  check('analysis file: unshifted analysis stored unchanged, no alignedMs', wf.a.same && wf.a.song.info.alignedMs === undefined, wf.a.song.info);
  console.log(`info auto-align (+40 ms file vs click track): alignedMs ${wf.b.alignedMs}, residual mean ${(wf.b.meanErr * 1000).toFixed(2)} ms, max ${(wf.b.maxErr * 1000).toFixed(2)} ms`);
  check('auto-align: +40 ms file corrected to within ±6 ms', wf.b.alignedMs <= -34 && wf.b.alignedMs >= -46 && wf.b.maxErr <= 0.006
    && Math.abs(wf.b.beat0) <= 0.006 && Math.abs(wf.b.melody - 1) <= 0.006, wf.b);
  check('auto-align: no clear peak → left alone', wf.c.alignedMs === undefined && wf.c.same, wf.c);
  check('analysis file: the analyser never ran', wf.analysedAfter === 0, wf.analysedAfter);

  const rejW = await page.evaluate(async () => {
    const { db } = window.WFL; const lib = window.lib; const wav = window.clickWav;
    const counts = async () => [(await db.keys('songs')).length, (await db.keys('audio')).length, (await db.keys('analysis')).length, lib.list().length].join();
    const before = await counts();
    const out = {};
    const tryIt = async (name, ana, audio = wav) => {
      try { await lib.importWithAnalysis(audio, ana); out[name] = 'resolved'; } catch (e) { out[name] = e.message; out[name + 'P'] = e.problems; }
    };
    const f = () => window.makeAnaFile(20, 0);
    await tryIt('format', window.jsonFile({ ...f(), format: 'something-else' }, 'x.wfa.json'));
    await tryIt('version', { ...f(), formatVersion: 7 });
    await tryIt('mismatch', window.makeAnaFile(20, 0, { duration: 146.4 }));
    const m = f(); m.analysis.beats = ['0', '0.5', '1', '1.5', '2']; await tryIt('beats', m);
    const m2 = f(); m2.analysis.onsets = 'none'; await tryIt('onsets', m2);
    await tryIt('json', new File(['{ not json'], 'y.wfa.json', { type: 'application/json' }));
    const big = new File(['{}'], 'big.wfa.json'); Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 }); await tryIt('big', big);
    await tryIt('notaudio', f(), new File(['hello'], 'a.txt', { type: 'text/plain' }));
    out.same = (await counts()) === before; out.before = before; out.after = await counts();
    return out;
  });
  check('rejected: wrong format', /WAVEFORGE の解析ファイルではありません/.test(rejW.format), rejW.format);
  check('rejected: newer formatVersion', /新しい形式/.test(rejW.version), rejW.version);
  check('rejected: duration mismatch with both lengths', rejW.mismatch === '解析ファイルと音源の長さが合いません（音源 0:20／解析 2:26）', rejW.mismatch);
  check('rejected: malformed arrays / JSON / too big / not audio, in Japanese', /拍（beats）/.test(rejW.beats) && /onsets/.test(rejW.onsets) && /JSON/.test(rejW.json)
    && /5 MB/.test(rejW.big) && rejW.notaudio === '音声ファイルではないようです' && Array.isArray(rejW.beatsP), rejW);
  check('rejected: nothing stored', rejW.same, [rejW.before, rejW.after]);

  // export → import round-trip; init skips 'file' songs; reanalyze switches them to 'device'
  const rt = await page.evaluate(async () => {
    const lib = window.lib; const wav = window.clickWavB;
    const src = lib.list().find((s) => s.title === 'ずれた曲');
    const before = JSON.stringify(await lib.getAnalysis(src.id));
    const ex = await lib.exportAnalysis(src.id);
    const text = await ex.blob.text(); const doc = JSON.parse(text);
    const n0 = lib.list().length;
    // the same audio is already there → its analysis is replaced by the (identical) file's
    const back = await lib.importWithAnalysis(wav, new File([text], ex.fileName, { type: 'application/json' }));
    const same = JSON.stringify(await lib.getAnalysis(back.id)) === before && back.id === src.id && back.replaced === true && lib.list().length === n0;
    // a device-analysed song as well
    const dev = await lib.importFile(new File([window.WFL.makeWav({ seconds: 2 })], 'device song.wav', { type: 'audio/wav' }));
    const exDev = JSON.parse(await (await lib.exportAnalysis(dev.id)).blob.text());
    return { fileName: ex.fileName, doc: { format: doc.format, v: doc.formatVersion, analyzer: doc.analyzer.name, audio: doc.audio, title: doc.title },
      same, back: { src: back.analysisSource, aligned: back.info.alignedMs, title: back.title, hash: back.contentHash }, devAnalyzer: exDev.analyzer.name, devSource: dev.analysisSource, fileId: src.id, devId: dev.id };
  });
  check('export: .wfa.json named after the title, format / analyzer / audio filled', rt.fileName === 'ずれた曲.wfa.json' && rt.doc.format === 'waveforge-analysis' && rt.doc.v === 1
    && rt.doc.analyzer === 'pc-precise' && rt.doc.audio.fileName === 'click.wav' && rt.doc.audio.bytes > 0 && Math.abs(rt.doc.audio.duration - 20) < 0.01 && rt.doc.title === 'ずれた曲', rt);
  check('export → import round-trip (same audio → replaces): identical analysis, no second alignment', rt.same && rt.back.src === 'file' && rt.back.aligned === undefined
    && /^[0-9a-f]{16}$/.test(rt.back.hash), rt.back);
  check('export of a device-analysed song: analyzer waveforge-dsp', rt.devAnalyzer === 'waveforge-dsp' && rt.devSource === 'device', rt);
  await page.reload(); await page.waitForFunction(() => window.__ready);
  const vb = await page.evaluate(async ({ fileId, devId }) => {
    const { Library, decode, fakeAnalyze } = window.WFL;
    const fake = fakeAnalyze({ bpm: 77 });
    const lib = new Library({ audio: { decode }, analyze: fake, analysisVersion: 2 }); await lib.init();
    await new Promise((r) => setTimeout(r, 50));
    for (let i = 0; i < 100 && lib.list().some((s) => s.status === 'analyzing'); i++) await new Promise((r) => setTimeout(r, 50));
    const fileSongs = lib.list().filter((s) => s.analysisSource === 'file');
    const out = { fileStatuses: fileSongs.map((s) => s.status + ':' + s.bpm), analysed: fake.log.filter((l) => l.phase === 'start').length, dev: lib.get(devId).bpm,
      devOutdated: lib.get(devId).outdated, fileOutdated: fileSongs.filter((s) => s.outdated).length };
    await lib.reanalyze(fileId);
    const s = lib.get(fileId);
    out.re = { source: s.analysisSource, analyzer: s.analyzerName, bpm: s.bpm, aligned: s.info.alignedMs };
    return out;
  }, rt);
  check('init after a version bump: nothing is re-analysed; device songs are marked outdated, file songs are not', vb.fileStatuses.length === 3 && vb.fileStatuses.every((x) => x === 'ready:120')
    && vb.analysed === 0 && vb.dev === 123.5 && vb.devOutdated === true && vb.fileOutdated === 0, vb);
  check('reanalyze on a file song: works and switches it to the device', vb.re.source === 'device' && vb.re.analyzer === undefined && vb.re.bpm === 77 && vb.re.aligned === undefined, vb.re);

  // duplicates: path A resolves with the existing song; path B upgrades its analysis to the file's
  await page.evaluate(helpers);
  const dup = await page.evaluate(async ({ devId }) => {
    const { Library, decode, fakeAnalyze, makeWav, db } = window.WFL;
    const fake = fakeAnalyze();
    const lib = new Library({ audio: { decode }, analyze: fake }); await lib.init();
    await lib.saveResult(devId, { score: 321, percent: 0.5, rank: 'B', failed: false, fullCombo: false, maxCombo: 3, difficulty: 'easy', loadout: { left: 'blade', right: 'blade' } });
    const audio = new File([makeWav({ seconds: 2 })], 'same again.wav', { type: 'audio/wav' });
    const n0 = lib.list().length, k0 = (await db.keys('audio')).length;
    const a = await lib.importFile(audio);
    const out = { a: { dup: a.duplicate, id: a.id, msg: a.message, n: lib.list().length - n0, k: (await db.keys('audio')).length - k0, analysed: fake.log.length } };
    const f = window.makeAnaFile(2, 0, { title: '上書き' });
    const b = await lib.importWithAnalysis(audio, f);
    const s = lib.get(devId);
    out.b = { replaced: b.replaced, id: b.id, n: lib.list().length - n0, k: (await db.keys('audio')).length - k0, source: s.analysisSource, analyzer: s.analyzerName,
      bpm: s.bpm, title: s.title, best: s.best.easy && s.best.easy.score, same: JSON.stringify(await lib.getAnalysis(devId)) === JSON.stringify(f.analysis), analysed: fake.log.length };
    return out;
  }, rt);
  check('duplicate, path A: resolves with the existing song (duplicate flag, message), nothing stored or analysed', dup.a.dup === true && dup.a.id === rt.devId
    && dup.a.msg === 'この曲はすでに入っています' && dup.a.n === 0 && dup.a.k === 0 && dup.a.analysed === 0, dup.a);
  check('duplicate, path B: replaces the existing song\'s analysis with the file\'s (same id, title and scores kept)', dup.b.replaced === true && dup.b.id === rt.devId
    && dup.b.n === 0 && dup.b.k === 0 && dup.b.source === 'file' && dup.b.analyzer === 'pc-precise' && dup.b.bpm === 120 && dup.b.same && dup.b.best === 321
    && dup.b.title === 'device song' && dup.b.analysed === 0, dup.b);

  const pf = await page.evaluate(async () => {
    const { pairFiles } = await import('../js/store/library.js');
    const F = (name, body = 'x', type = '') => new File([body], name, { type });
    const ana = (fileName, name) => F(name, JSON.stringify({ format: 'waveforge-analysis', audio: { fileName } }), 'application/json');
    const names = (r) => ({ pairs: r.pairs.map((p) => p.audio.name + '+' + p.analysis.name).sort(), audioOnly: r.audioOnly.map((f) => f.name), analysisOnly: r.analysisOnly.map((f) => f.name) });
    return {
      inner: names(await pairFiles([F('Track 01.mp3'), F('other.ogg'), ana('Track 01.mp3', 'export (3).wfa.json')])),
      base: names(await pairFiles([F('Song A.MP3'), F('song b.ogg'), F('song a.wfa.json', '{oops'), F('Song B.json', 'not json')])),
      one: names(await pairFiles([F('a.flac'), F('totally different.json', '{}')])),
      none: names(await pairFiles([F('a.flac'), F('b.flac'), F('c.wfa.json', '{}')])),
      orphan: names(await pairFiles([F('lonely.wfa.json', '{}')])),
      empty: names(await pairFiles([])),
    };
  });
  check('pairFiles: by audio.fileName inside the file', JSON.stringify(pf.inner) === JSON.stringify({ pairs: ['Track 01.mp3+export (3).wfa.json'], audioOnly: ['other.ogg'], analysisOnly: [] }), pf.inner);
  check('pairFiles: by base name (case, extensions, .wfa ignored)', JSON.stringify(pf.base.pairs) === JSON.stringify(['Song A.MP3+song a.wfa.json', 'song b.ogg+Song B.json']) && !pf.base.audioOnly.length, pf.base);
  check('pairFiles: exactly one audio + one analysis file', pf.one.pairs.join() === 'a.flac+totally different.json', pf.one);
  check('pairFiles: unmatched files listed apart', !pf.none.pairs.length && pf.none.audioOnly.length === 2 && pf.none.analysisOnly.join() === 'c.wfa.json'
    && pf.orphan.analysisOnly.join() === 'lonely.wfa.json' && !pf.empty.pairs.length, pf);

  // ---------------------------------------------------------------------------------------------------------------
  // 12. re-analysis on request: song stays playable, atomic swap, one backup generation, restore both ways, failure /
  //     cancel leave the current analysis, bulk with progress / skips / cancel, bulk restore, hold during a game run
  // ---------------------------------------------------------------------------------------------------------------
  await page.route('**/songs/index.json', (r) => r.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify([{ id: 'wf-zeta', title: 'ゼータ', artist: 'WAVEFORGE', file: 'zeta.ogg', analysis: 'zeta.analysis.json', duration: 1, bpm: 120 }]) }));
  await page.route('**/songs/zeta.analysis.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: 1, bpm: 120, beats: [0, 0.5] }) }));
  await fresh(page);
  const ra = await page.evaluate(async () => {
    const { Library, fakeAnalyze, decode, makeWav, db, sleep } = window.WFL;
    // records exactly as an older build stored them (no analysisVersion / analyzedAt / prevAnalysis on the meta)
    const meta = (id, addedAt, extra = {}) => ({ id, title: 'T ' + id, artist: 'A', source: 'user', duration: 1, bpm: 100, hue: 10, status: 'ready', addedAt, analysisSource: 'device', ...extra });
    const oldA = () => ({ version: 1, duration: 1, bpm: 100, bpmConfidence: 0.5, beats: [0, 0.5], downbeats: [0], meter: 4, onsets: [], melody: [], sections: [], energy: { step: 0.25, values: [0, 0, 0, 0] } });
    for (const [id, at, extra] of [['u-a-0001', 1000], ['u-b-0002', 2000], ['u-c-0003', 3000], ['u-f-0004', 4000, { analysisSource: 'file', analyzerName: 'pc' }]]) {
      await db.put('songs', meta(id, at, extra)); await db.put('analysis', oldA(), id); await db.put('audio', makeWav({ seconds: 1 }), id);
    }
    await db.put('scores', { score: 777, percent: 0.5, rank: 'B', fullCombo: false, maxCombo: 3, loadout: '', date: 1 }, 'u-a-0001|normal');
    const cur = async (lib, id) => (await lib.getAnalysis(id)).bpm;
    const bak = async (id) => { const b = await db.get('analysis', id + '#prev'); return b ? b.bpm : null; };
    const out = {};
    let fake = fakeAnalyze({ bpm: 140, version: 2, ms: 30 });
    let lib = new Library({ audio: { decode }, analyze: fake });
    // what a listener (the page) sees at the FIRST change of init: the marks must already be there (no later change
    // follows when nothing needs analysing, so the banner would otherwise stay empty until something else changes)
    let firstChange = null;
    const offFirst = lib.on('change', () => { if (!firstChange) firstChange = { outdated: lib.outdatedCount(), v: lib.list().filter((s) => s.source === 'user').map((s) => s.analysisVersion) }; });
    await lib.init();
    offFirst();
    out.firstChange = firstChange;
    await sleep(50);
    out.init = { outdated: lib.outdatedCount(), analysed: fake.log.length, marks: lib.list().map((s) => s.id + ':' + s.analysisVersion + ':' + !!s.outdated) };
    let builtinErr = null; try { await lib.reanalyze('wf-zeta'); } catch (e) { builtinErr = e.code; }
    out.builtin = { err: builtinErr, analysis: (await lib.getAnalysis('wf-zeta')).version, outdated: !!lib.get('wf-zeta').outdated };

    // one song: ready and playable (old analysis) while the new one is made
    const p = lib.reanalyze('u-a-0001');
    await sleep(70);
    const mid = lib.get('u-a-0001');
    out.during = { status: mid.status, reanalyzing: mid.reanalyzing, cur: await cur(lib, 'u-a-0001') };
    await p;
    const a = lib.get('u-a-0001');
    out.after = { bpm: a.bpm, v: a.analysisVersion, outdated: a.outdated, prevV: a.prevAnalysis && a.prevAnalysis.version, using: a.usingPrevious, cur: await cur(lib, a.id),
      bak: await bak(a.id), best: a.best.normal && a.best.normal.score, title: a.title, newer: a.analyzedAt > ((a.prevAnalysis && a.prevAnalysis.analyzedAt) || 0), stored: (await db.get('songs', a.id)).prevAnalysis.version };
    await lib.restoreAnalysis('u-a-0001');
    const r1 = lib.get('u-a-0001');
    out.restored = { bpm: r1.bpm, cur: await cur(lib, r1.id), bak: await bak(r1.id), using: r1.usingPrevious, outdated: r1.outdated, v: r1.analysisVersion };
    const lib2 = new Library({ audio: { decode }, analyze: fakeAnalyze() }); await lib2.init();
    const r2 = lib2.get('u-a-0001');
    out.reloaded = { using: r2.usingPrevious, outdated: r2.outdated, v: r2.analysisVersion, bpm: r2.bpm, count: lib2.outdatedCount(), best: r2.best.normal && r2.best.normal.score };
    await lib.restoreAnalysis('u-a-0001');
    const r3 = lib.get('u-a-0001');
    out.back = { bpm: r3.bpm, cur: await cur(lib, r3.id), bak: await bak(r3.id), using: r3.usingPrevious, v: r3.analysisVersion };
    let nb = null; try { await lib.restoreAnalysis('u-c-0003'); } catch (e) { nb = e.message; }
    out.noBackup = nb;

    // failure and cancel: the current analysis stays
    lib = new Library({ audio: { decode }, analyze: fakeAnalyze({ fail: true }) }); await lib.init();
    try { await lib.reanalyze('u-b-0002'); out.fail = 'resolved'; } catch (e) { out.fail = e.code; }
    let b = lib.get('u-b-0002');
    out.failState = { status: b.status, bpm: b.bpm, v: b.analysisVersion, prev: !!b.prevAnalysis, cur: await cur(lib, b.id), bak: await bak(b.id), reanalyzing: b.reanalyzing };
    lib = new Library({ audio: { decode }, analyze: fakeAnalyze({ bpm: 150, version: 2, ms: 60 }) }); await lib.init();
    const ctrl = new AbortController();
    const pc = lib.reanalyze('u-b-0002', { signal: ctrl.signal });
    await sleep(90); ctrl.abort();
    try { await pc; out.cancel = 'resolved'; } catch (e) { out.cancel = e.code; }
    await sleep(450);
    b = lib.get('u-b-0002');
    out.cancelState = { status: b.status, bpm: b.bpm, v: b.analysisVersion, prev: !!b.prevAnalysis, cur: await cur(lib, b.id), bak: await bak(b.id), stored: (await db.get('songs', b.id)).bpm };

    // bulk, outdated only: progress, file and built-in songs skipped
    fake = fakeAnalyze({ bpm: 160, version: 2, ms: 25 });
    lib = new Library({ audio: { decode }, analyze: fake }); await lib.init();
    const evs = []; lib.on('reanalysis', (st) => evs.push(st));
    const res = await lib.reanalyzeAll({ only: 'outdated' });
    out.bulk = { res, analysed: fake.log.filter((l) => l.phase === 'start').length, outdated: lib.outdatedCount(), file: lib.get('u-f-0004').bpm + ':' + lib.get('u-f-0004').analysisVersion,
      titles: [...new Set(evs.filter((e) => e.running && e.current).map((e) => e.current.title))], prog: [...new Set(evs.filter((e) => e.running).map((e) => e.done + '/' + e.total))],
      last: evs[evs.length - 1], prevs: ['u-b-0002', 'u-c-0003'].map((id) => lib.get(id).prevAnalysis.version + ':' + lib.get(id).bpm) };
    // bulk, all, cancelled during the first song
    fake = fakeAnalyze({ bpm: 170, version: 2, ms: 50 });
    lib = new Library({ audio: { decode }, analyze: fake }); await lib.init();
    const before = lib.list().map((s) => s.id + ':' + s.bpm).join();
    const pa = lib.reanalyzeAll({ only: 'all' });
    const same = lib.reanalyzeAll({ only: 'all' }) === pa;
    await sleep(110);
    const st = lib.reanalysisState();
    lib.cancelReanalysis();
    const rc = await pa;
    await sleep(450);
    out.cancelBulk = { same, st, rc, after: lib.list().map((s) => s.id + ':' + s.bpm).join(), before, state: lib.reanalysisState(), started: fake.log.filter((l) => l.phase === 'start').length };
    // bulk restore: every song with a backup that uses the newer analysis goes back
    const n = await lib.restoreAll();
    out.restoreAll = { n, list: lib.list().filter((s) => s.source === 'user').map((s) => s.id + ':' + s.bpm + ':' + s.usingPrevious + ':' + s.outdated) };
    // hold (a game run): nothing starts until released
    fake = fakeAnalyze({ bpm: 180, version: 2, ms: 10 });
    lib = new Library({ audio: { decode }, analyze: fake }); await lib.init();
    lib.setHold(true);
    const ph = lib.reanalyze('u-c-0003');
    await sleep(250);
    out.hold = { startedWhileHeld: fake.log.length, stillOld: lib.get('u-c-0003').bpm };
    lib.setHold(false);
    await ph;
    out.hold.after = lib.get('u-c-0003').bpm;
    // remove deletes the backup too
    await lib.remove('u-c-0003');
    out.removedBackup = await db.get('analysis', 'u-c-0003#prev');
    out.unhandled = window.__unhandled.slice();
    return out;
  });
  await page.unroute('**/songs/index.json'); await page.unroute('**/songs/zeta.analysis.json');
  check('versions: old records load, version-1 uploads marked outdated, nothing analysed at init, file song not outdated', ra.init.outdated === 3 && ra.init.analysed === 0
    && ra.init.marks.join() === 'wf-zeta:undefined:false,u-f-0004:1:false,u-c-0003:1:true,u-b-0002:1:true,u-a-0001:1:true', ra.init);
  check('versions: the first change of init already carries analysisVersion / outdated (the page renders the banner from it)', ra.firstChange
    && ra.firstChange.outdated === 3 && ra.firstChange.v.every((v) => v === 1), ra.firstChange);
  check('built-in: cannot be re-analysed, its version-1 analysis loads, never outdated', ra.builtin.err === 'builtin' && ra.builtin.analysis === 1 && !ra.builtin.outdated, ra.builtin);
  check('re-analysis: the song stays ready and plays its current analysis meanwhile', ra.during.status === 'ready' && ra.during.reanalyzing === true && ra.during.cur === 100, ra.during);
  check('re-analysis: new analysis swapped in, previous kept (with its version), scores / title kept', ra.after.bpm === 140 && ra.after.v === 2 && !ra.after.outdated && ra.after.prevV === 1
    && !ra.after.using && ra.after.cur === 140 && ra.after.bak === 100 && ra.after.best === 777 && ra.after.title === 'T u-a-0001' && ra.after.newer && ra.after.stored === 1, ra.after);
  check('restore: swaps current and previous (older one in use, not counted as outdated)', ra.restored.bpm === 100 && ra.restored.cur === 100 && ra.restored.bak === 140
    && ra.restored.using === true && ra.restored.outdated === false && ra.restored.v === 1, ra.restored);
  check('restore: survives a reload (still on the previous one, not outdated, scores kept)', ra.reloaded.using && !ra.reloaded.outdated && ra.reloaded.v === 1 && ra.reloaded.bpm === 100
    && ra.reloaded.count === 2 && ra.reloaded.best === 777, ra.reloaded);
  check('restore again: back on the newer analysis', ra.back.bpm === 140 && ra.back.cur === 140 && ra.back.bak === 100 && !ra.back.using && ra.back.v === 2, ra.back);
  check('restore without a backup: rejected in Japanese', ra.noBackup === 'この曲には前の解析がありません', ra.noBackup);
  check('failed re-analysis: current analysis untouched, no backup made', ra.fail === 'analyze' && ra.failState.status === 'ready' && ra.failState.bpm === 100 && ra.failState.v === 1
    && !ra.failState.prev && ra.failState.cur === 100 && ra.failState.bak === null && !ra.failState.reanalyzing, ra);
  check('cancelled re-analysis: current analysis untouched, late result thrown away', ra.cancel === 'cancelled' && ra.cancelState.status === 'ready' && ra.cancelState.bpm === 100
    && ra.cancelState.v === 1 && !ra.cancelState.prev && ra.cancelState.cur === 100 && ra.cancelState.bak === null && ra.cancelState.stored === 100, ra);
  check('bulk (outdated): only the outdated device songs, newest first, progress done / total with titles', ra.bulk.res.ok === 2 && ra.bulk.res.total === 2 && !ra.bulk.res.cancelled
    && ra.bulk.analysed === 2 && ra.bulk.outdated === 0 && ra.bulk.titles.join() === 'T u-c-0003,T u-b-0002' && ra.bulk.prog.join() === '0/2,1/2,2/2'
    && ra.bulk.last.running === false && ra.bulk.last.last.ok === 2 && ra.bulk.prevs.join() === '1:160,1:160', ra.bulk);
  check('bulk: file-sourced song skipped and left as it is', ra.bulk.file === '100:1', ra.bulk.file);
  check('bulk (all) cancelled during a song: same run returned, nothing changed, summary says cancelled', ra.cancelBulk.same && ra.cancelBulk.st.running && ra.cancelBulk.st.total === 3
    && ra.cancelBulk.st.current && ra.cancelBulk.rc.cancelled && ra.cancelBulk.rc.ok === 0 && ra.cancelBulk.after === ra.cancelBulk.before && ra.cancelBulk.started === 1
    && ra.cancelBulk.state.running === false && ra.cancelBulk.state.last.cancelled, ra.cancelBulk);
  check('bulk restore: every song on its newer analysis goes back to the previous one', ra.restoreAll.n === 3
    && ra.restoreAll.list.join() === 'u-f-0004:100:false:false,u-c-0003:100:true:false,u-b-0002:100:true:false,u-a-0001:100:true:false', ra.restoreAll);
  check('hold (game run): no analysis starts while held, runs after release', ra.hold.startedWhileHeld === 0 && ra.hold.stillOld === 100 && ra.hold.after === 180, ra.hold);
  check('remove: the backup is deleted too', ra.removedBackup === undefined, ra.removedBackup);
  check('re-analysis: no unhandled rejections', ra.unhandled.length === 0, ra.unhandled);

  const bad2 = unexpected(errors);
  check('no unexpected console errors', bad2.length === 0, bad2);
  check('no unhandled rejections', (await page.evaluate(() => window.__unhandled.length)) === 0);
  await page.evaluate(() => window.WFL.deleteDatabase());
} catch (e) {
  failed++;
  console.log('FAIL exception: ' + (e && e.stack || e));
} finally {
  await browser.close();
  srv.close();
}
console.log(`${failed ? 'FAILED' : 'passed'} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(failed ? 1 : 0);
