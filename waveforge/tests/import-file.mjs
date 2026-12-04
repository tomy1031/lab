// tests/import-file.mjs — the two ways to add a song, end to end on the real page (real library, real analyser):
// export the built-in wf-ignition's analysis through the card menu (a download), import songs/wf-ignition.ogg under
// another name together with that file through card ② — the song is ready at once with no 解析中 phase and the
// demo bot plays it — then the same audio through card ① gets analysed on the device.
//   node tests/import-file.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = [];
const check = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const info = (m) => console.log(`info ${m}`);

const truth = JSON.parse(fs.readFileSync(path.join(ROOT, 'songs/wf-ignition.analysis.json'), 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-import-file-'));
const ogg = path.join(tmp, 'Ignition Copy.ogg');
fs.copyFileSync(path.join(ROOT, 'songs/wf-ignition.ogg'), ogg);

const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const t0 = Date.now();

const userSongs = (page) => page.evaluate(() => WF.library.list().filter((s) => s.source === 'user').map((s) => ({ id: s.id, title: s.title, status: s.status, source: s.analysisSource })));

/** Wait for a new upload; record every status it shows and whether any queue item / card says 解析中. */
async function watchNew(page, before) {
  await page.evaluate((before) => {
    window.__watch = { statuses: [], saw解析中: false, id: null };
    const look = () => {
      const w = window.__watch;
      const s = WF.library.list().find((x) => x.source === 'user' && !before.includes(x.id));
      if (s) { w.id = s.id; if (w.statuses.at(-1) !== s.status) w.statuses.push(s.status); }
      const q = [...document.querySelectorAll('#queue .q-stage, #songs-user .prog-label')].map((e) => e.textContent).join(' ');
      if (/解析中/.test(q)) w.saw解析中 = true;
    };
    WF.library.on('change', look);
    WF.library.on('progress', look);
    window.__watchTimer = setInterval(look, 50);
  }, before);
  const t = Date.now();
  await page.waitForFunction(() => {
    const w = window.__watch;
    const s = w.id && WF.library.get(w.id);
    return (s && s.status !== 'analyzing') || [...document.querySelectorAll('#queue .q-error')].length > 0;
  }, null, { timeout: 240000, polling: 100 });
  const r = await page.evaluate(() => { clearInterval(window.__watchTimer); return window.__watch; });
  return { ...r, ms: Date.now() - t };
}

try {
  const { page, errors } = await openPage(browser, base + 'index.html', { viewport: { width: 1280, height: 900 } });
  await page.waitForFunction(() => window.WF && WF.ready, null, { timeout: 90000 });
  check((await userSongs(page)).length === 0, 'no uploads at the start');

  // ----------------------------------------------------------------------------- export through the page
  await page.click('#songs-builtin .song[data-id="wf-ignition"] [data-action="menu"]');
  const dlP = page.waitForEvent('download');
  await page.click('#songs-builtin .song[data-id="wf-ignition"] [data-action="export"]');
  const dl = await dlP;
  const wfa = path.join(tmp, 'ignition-export.wfa.json');
  await dl.saveAs(wfa);
  const doc = JSON.parse(fs.readFileSync(wfa, 'utf8'));
  check(/\.wfa\.json$/.test(dl.suggestedFilename()) && doc.format === 'waveforge-analysis' && doc.formatVersion === 1 && doc.analyzer.name === 'waveforge-dsp'
    && doc.audio.fileName === 'wf-ignition.ogg' && Math.abs(doc.audio.duration - truth.duration) < 0.5, `exported "${dl.suggestedFilename()}" (${(fs.statSync(wfa).size / 1024).toFixed(0)} KB)`);
  check(JSON.stringify(doc.analysis) === JSON.stringify(truth), 'the exported analysis is the built-in analysis');

  // ----------------------------------------------------------------------------- ② audio + analysis file
  const before = (await userSongs(page)).map((s) => s.id);
  const watch = watchNew(page, before);
  await page.setInputFiles('#pair-input', [ogg, wfa]);
  const r = await watch;
  const s1 = await page.evaluate((id) => { const s = WF.library.get(id); return s && JSON.parse(JSON.stringify(s)); }, r.id);
  info(`② import time (146 s song, no analysis): ${(r.ms / 1000).toFixed(1)} s; statuses ${r.statuses.join(' → ')}`);
  check(s1 && s1.status === 'ready' && s1.analysisSource === 'file' && s1.analyzerName === 'waveforge-dsp', `② the song is ready with its analysis from the file (${s1 && s1.status}, ${s1 && s1.analysisSource})`);
  check(r.statuses.join() === 'ready' && !r.saw解析中, `② ready at once, no 解析中 phase (statuses ${r.statuses.join(' → ')})`);
  check(r.ms < 20000, `② quick: ${(r.ms / 1000).toFixed(1)} s`);
  check(s1 && s1.title === doc.title, `② title from the analysis file: "${s1 && s1.title}"`);
  const a1 = await page.evaluate((id) => WF.library.getAnalysis(id), r.id);
  check(JSON.stringify(a1) === JSON.stringify(truth) && !(s1.info && s1.info.alignedMs), `② the stored analysis is the file's (no alignment needed: ${s1.info && s1.info.alignedMs || 0} ms)`);
  const chip = await page.evaluate((id) => [...document.querySelectorAll(`#songs-user .song[data-id="${CSS.escape(id)}"] .chip-src`)].map((c) => c.textContent).join('|'), r.id);
  check(chip === '解析ファイル（waveforge-dsp）', `② card chip: ${chip}`);

  // play it with the demo bot
  await page.evaluate(() => WF.rig.enter('desktop'));
  await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
  await page.evaluate((id) => WF.startSong({ songId: id, difficulty: 'normal', loadout: { left: 'blade', right: 'blade' }, envId: 'auto', autoplay: true }), r.id);
  await page.waitForFunction(() => WF.state === 'playing' || WF.errors.length, null, { timeout: 120000 });
  await page.waitForFunction(() => WF.audio.songTime > 20 || WF.state !== 'playing', null, { timeout: 120000 });
  const play = await page.evaluate(() => {
    const s = WF.session && WF.session.score;
    return { state: WF.state, song: WF.run && WF.run.song.id, errors: WF.errors.slice(), done: s ? s.notesDone : 0, hits: s ? s.counts.perfect + s.counts.great + s.counts.good : 0 };
  });
  check(play.state === 'playing' && play.song === r.id, `② the song plays (${play.state})`);
  check(play.done > 10 && play.hits >= play.done * 0.95, `② the demo bot hits ≥ 95 % (${play.hits}/${play.done})`);
  await page.evaluate(() => WF.quit());
  await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
  await page.evaluate(() => WF.rig.exit());
  await page.waitForFunction(() => WF.state === 'title', null, { timeout: 30000 });

  // ----------------------------------------------------------------------------- ① the same audio again → duplicate
  const nBefore = (await userSongs(page)).length;
  await page.setInputFiles('#file-input', ogg);
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('この曲はすでに入っています')), null, { timeout: 30000 });
  check((await userSongs(page)).length === nBefore, '① the same file while it is in the library: 「この曲はすでに入っています」, no second copy');
  await page.evaluate((id) => WF.library.remove(id), r.id);

  // ----------------------------------------------------------------------------- ① the same audio, analysed here
  /** The chart the game makes for a song (hard, blade + blade): notes of WF.run.chart after WF.startSong. */
  async function chartOf(id) {
    await page.evaluate(() => WF.rig.enter('desktop'));
    await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
    await page.evaluate((id) => WF.startSong({ songId: id, difficulty: 'hard', loadout: { left: 'blade', right: 'blade' }, envId: 'auto' }), id);
    await page.waitForFunction(() => (WF.run && WF.run.chart && WF.state === 'playing') || WF.errors.length, null, { timeout: 120000 });
    const notes = await page.evaluate(() => JSON.stringify(WF.run.chart.notes));
    await page.evaluate(() => WF.quit());
    await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
    await page.evaluate(() => WF.rig.exit());
    await page.waitForFunction(() => WF.state === 'title', null, { timeout: 30000 });
    return notes;
  }
  async function importA() {
    const before2 = (await userSongs(page)).map((s) => s.id);
    const watch2 = watchNew(page, before2);
    await page.setInputFiles('#file-input', ogg);
    const r2 = await watch2;
    const s2 = await page.evaluate((id) => { const s = WF.library.get(id); return s && JSON.parse(JSON.stringify(s)); }, r2.id);
    return { r2, s2 };
  }
  const { r2, s2 } = await importA();
  info(`① import time (real analyser): ${(r2.ms / 1000).toFixed(1)} s; statuses ${r2.statuses.join(' → ')}`);
  check(s2 && s2.status === 'ready' && s2.analysisSource === 'device' && r2.statuses[0] === 'analyzing' && r2.saw解析中, `① analysed on the device (${r2.statuses.join(' → ')})`);
  check(s2 && Math.abs(s2.bpm - truth.bpm) < 1, `① bpm ≈ ${truth.bpm} (${s2 && s2.bpm})`);
  check(s2 && /^[0-9a-f]{16}$/.test(s2.contentHash), `① content hash ${s2 && s2.contentHash}`);
  const chip2 = await page.evaluate((id) => [...document.querySelectorAll(`#songs-user .song[data-id="${CSS.escape(id)}"] .chip-src`)].map((c) => c.textContent).join('|'), r2.id);
  check(chip2 === '端末で解析', `① card chip: ${chip2}`);
  const chart1 = await chartOf(r2.id);

  // survives a reload with its source
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.WF && WF.ready, null, { timeout: 90000 });
  const after = await userSongs(page);
  check(after.length === 1 && after[0].id === r2.id && after[0].source === 'device' && after[0].status === 'ready', `after a reload: ${JSON.stringify(after.map((s) => s.source + ':' + s.status))}`);

  // removed and imported again: a new id, the same content hash, the identical chart
  await page.evaluate((id) => WF.library.remove(id), r2.id);
  const { r2: r3, s2: s3 } = await importA();
  const chart2 = await chartOf(r3.id);
  const n1 = JSON.parse(chart1).length;
  check(r3.id !== r2.id && s3.contentHash === s2.contentHash && n1 > 50 && chart1 === chart2,
    `the same file imported twice (removed in between): new id, same hash, identical hard blade+blade chart (${n1} notes, ${chart1 === chart2 ? 'identical' : 'DIFFERENT'})`);
  await page.evaluate((id) => WF.library.remove(id), r3.id);

  const end = await page.evaluate(() => WF.errors.slice());
  const pageErrors = errors.filter((e) => !/favicon|sw\.js|manifest/.test(e));
  check(end.length === 0 && pageErrors.length === 0, `no errors in the whole run${end.length + pageErrors.length ? ': ' + [...end, ...pageErrors].slice(0, 8).join(' | ') : ''}`);
} catch (e) {
  check(false, 'import-file test threw: ' + (e.stack || e.message));
} finally {
  await browser.close();
  srv.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fail.length ? `\n${fail.length} FAILED (${((Date.now() - t0) / 1000).toFixed(0)} s)` : `\nall ok (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail.length ? 1 : 0);
