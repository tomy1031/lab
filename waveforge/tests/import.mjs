// tests/import.mjs — importing a song file through the real page with the REAL analyser (web worker): the file input
// takes songs/wf-ignition.ogg under another name, a card shows the analysis progress, the song ends ready and is
// scored against the song's ground truth (songs/wf-ignition.analysis.json); it survives a reload, the demo bot plays
// it in desktop mode, and it is deleted again. The same audio as .mp3 (ffmpeg, if installed) takes the decode path;
// a text file is refused with a Japanese message.
//   node tests/import.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = [];
const check = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const info = (m) => console.log(`info ${m}`);

const truth = JSON.parse(fs.readFileSync(path.join(ROOT, 'songs/wf-ignition.analysis.json'), 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-import-'));
const ogg = path.join(tmp, 'My Upload.ogg');
fs.copyFileSync(path.join(ROOT, 'songs/wf-ignition.ogg'), ogg);
const txt = path.join(tmp, 'notes.txt');
fs.writeFileSync(txt, 'this is not a song\n');
let mp3 = path.join(tmp, 'My Upload 2.mp3');
try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', ogg, '-b:a', '192k', mp3]); } catch { mp3 = null; }

/** Share of `ref` times with a detection within tol, and the median signed offset (detected − true). */
function match(det, ref, tol) {
  let n = 0; const offs = [];
  let j = 0;
  for (const r of ref) {
    while (j < det.length - 1 && det[j + 1] <= r) j++;
    let best = Infinity;
    for (const k of [j - 1, j, j + 1]) if (k >= 0 && k < det.length && Math.abs(det[k] - r) < Math.abs(best)) best = det[k] - r;
    if (Math.abs(best) <= tol) { n++; offs.push(best); }
  }
  offs.sort((a, b) => a - b);
  return { share: ref.length ? n / ref.length : 0, median: offs.length ? offs[offs.length >> 1] : NaN };
}
const pct = (x) => `${(x * 100).toFixed(1)} %`;

/** Score an analysis against the ground truth. */
function score(a, label) {
  const beats = a.beats.map((b) => (typeof b === 'number' ? b : b.t));
  const tb = truth.beats.map((b) => (typeof b === 'number' ? b : b.t));
  const m20 = match(beats, tb, 0.02), m40 = match(beats, tb, 0.04);
  info(`${label}: ${beats.length} beats (true ${tb.length}); within ±20 ms ${pct(m20.share)}, ±40 ms ${pct(m40.share)}, median offset ${(m40.median * 1000).toFixed(1)} ms`);
  const out = { m20, m40 };
  for (const type of ['kick', 'snare']) {
    const det = a.onsets.filter((o) => o.type === type).map((o) => o.t);
    const ref = truth.onsets.filter((o) => o.type === type).map((o) => o.t);
    const prec = match(ref, det, 0.03).share, rec = match(det, ref, 0.03).share;
    info(`${label}: ${type} onsets ${det.length} (true ${ref.length}); precision ±30 ms ${pct(prec)}, recall ${pct(rec)}`);
    out[type] = { n: det.length, prec };
  }
  return out;
}

const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const t0 = Date.now();

const userSongs = (page) => page.evaluate(() => WF.library.list().filter((s) => s.source === 'user').map((s) => ({ id: s.id, title: s.title, status: s.status, duration: s.duration, bpm: s.bpm, error: s.error })));

/** Put a file into the page's input and wait for the uploaded song to become ready (or fail). */
async function importFile(page, file) {
  const before = new Set((await userSongs(page)).map((s) => s.id));
  const t = Date.now();
  await page.setInputFiles('#file-input', file);
  const id = await page.waitForFunction((before) => {
    const s = WF.library.list().find((x) => x.source === 'user' && !before.includes(x.id));
    return s && s.id;
  }, [...before], { timeout: 30000 }).then((h) => h.jsonValue());
  // a card appears in the analysing state with a progress bar
  let sawProgress = false, sawCard = false, maxBar = 0;
  for (;;) {
    const st = await page.evaluate((id) => {
      const s = WF.library.get(id);
      const card = document.querySelector(`#songs-user .song[data-id="${CSS.escape(id)}"]`);
      const bar = card && card.querySelector('[role=progressbar]');
      return { status: s && s.status, card: card ? card.dataset.status : null, bar: bar ? Number(bar.getAttribute('aria-valuenow')) : null, label: card && card.querySelector('.prog-label') ? card.querySelector('.prog-label').textContent : '' };
    }, id);
    if (st.card === 'analyzing') sawCard = true;
    if (st.bar !== null) { sawProgress = true; maxBar = Math.max(maxBar, st.bar); }
    if (st.status !== 'analyzing' || Date.now() - t > 180000) {
      const card = await page.evaluate((id) => { const c = document.querySelector(`#songs-user .song[data-id="${CSS.escape(id)}"]`); return c && { status: c.dataset.status, text: c.textContent }; }, id);
      return { id, status: st.status, ms: Date.now() - t, sawCard, sawProgress, maxBar, card };
    }
    await page.waitForTimeout(100);
  }
}

try {
  const { page, errors } = await openPage(browser, base + 'index.html', { viewport: { width: 1280, height: 900 } });
  await page.waitForFunction(() => window.WF && WF.ready, null, { timeout: 90000 });
  check((await userSongs(page)).length === 0, 'no uploads at the start');

  // ------------------------------------------------------------------------------------------- .ogg
  const r = await importFile(page, ogg);
  check(r.sawCard && r.sawProgress, `a card appears as analysing with a progress bar (max ${r.maxBar} %)`);
  check(r.status === 'ready', `the upload ends ready (${r.status}) in ${(r.ms / 1000).toFixed(1)} s`);
  info(`import time (.ogg, 146 s song, real analyser in a worker): ${(r.ms / 1000).toFixed(1)} s`);
  const s1 = (await userSongs(page)).find((s) => s.id === r.id);
  check(/^u-/.test(r.id) && s1 && s1.title === 'My Upload', `listed as ${r.id} "${s1 && s1.title}"`);
  check(s1 && Math.abs(s1.duration - truth.duration) < 1.5, `duration ≈ ${truth.duration} s (${s1 && s1.duration.toFixed(2)})`);
  check(s1 && Math.abs(s1.bpm - truth.bpm) < 1, `bpm ≈ ${truth.bpm} (${s1 && s1.bpm})`);
  const a1 = await page.evaluate((id) => WF.library.getAnalysis(id), r.id);
  const sc = score(a1, '.ogg');
  check(sc.m40.share >= 0.9, `≥ 90 % of the true beats found within ±40 ms (${pct(sc.m40.share)})`);
  check(sc.kick.prec >= 0.6, `kick onsets: precision ±30 ms ≥ 60 % (${pct(sc.kick.prec)})`);

  // reload → still there with its analysis
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.WF && WF.ready, null, { timeout: 90000 });
  const after = await page.evaluate(async (id) => {
    const s = WF.library.get(id);
    let beats = 0; try { beats = (await WF.library.getAnalysis(id)).beats.length; } catch { /* missing */ }
    return { status: s && s.status, beats, card: !!document.querySelector(`#songs-user .song[data-id="${CSS.escape(id)}"]`) };
  }, r.id);
  check(after.status === 'ready' && after.beats === a1.beats.length && after.card, `after a reload the song and its analysis are still there (${JSON.stringify(after)})`);

  // play the uploaded song in desktop mode with the demo bot
  await page.evaluate(() => WF.rig.enter('desktop'));
  await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
  await page.evaluate((id) => WF.startSong({ songId: id, difficulty: 'normal', loadout: { left: 'blade', right: 'blade' }, envId: 'auto', autoplay: true }), r.id);
  await page.waitForFunction(() => WF.state === 'playing' || WF.errors.length, null, { timeout: 120000 });
  await page.waitForFunction(() => WF.audio.songTime > 20 || WF.state !== 'playing', null, { timeout: 120000 });
  const play = await page.evaluate(() => {
    const s = WF.session && WF.session.score;
    return { state: WF.state, song: WF.run && WF.run.song.id, errors: WF.errors.slice(), done: s ? s.notesDone : 0, hits: s ? s.counts.perfect + s.counts.great + s.counts.good : 0, frames: WF.frames };
  });
  check(play.state === 'playing' && play.song === r.id, `the uploaded song plays (${play.state})`);
  check(play.done > 10 && play.hits >= play.done * 0.95, `the demo bot hits ≥ 95 % of the uploaded song's notes (${play.hits}/${play.done})`);
  check(play.errors.length === 0, `no errors while playing${play.errors.length ? ': ' + play.errors.join(' | ') : ''}`);
  await page.evaluate(() => WF.quit());
  await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
  await page.evaluate(() => WF.rig.exit());
  await page.waitForFunction(() => WF.state === 'title', null, { timeout: 30000 });

  // delete → gone after a reload
  await page.evaluate((id) => WF.library.remove(id), r.id);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.WF && WF.ready, null, { timeout: 90000 });
  check((await userSongs(page)).length === 0, 'removed through WF.library.remove → gone after a reload');

  // ------------------------------------------------------------------------------------------- .mp3 (decode path)
  if (mp3) {
    const r2 = await importFile(page, mp3);
    const s2 = (await userSongs(page)).find((s) => s.id === r2.id);
    check(r2.status === 'ready' && s2 && Math.abs(s2.bpm - truth.bpm) < 1 && Math.abs(s2.duration - truth.duration) < 1.5,
      `the .mp3 imports: ${r2.status} in ${(r2.ms / 1000).toFixed(1)} s, ${s2 && s2.duration.toFixed(2)} s, ${s2 && s2.bpm} BPM`);
    const sc2 = score(await page.evaluate((id) => WF.library.getAnalysis(id), r2.id), '.mp3');
    check(sc2.m40.share >= 0.9, `.mp3: ≥ 90 % of the true beats within ±40 ms (${pct(sc2.m40.share)})`);
    await page.evaluate((id) => WF.library.remove(id), r2.id);
  } else {
    console.log('skip .mp3 (ffmpeg not installed)');
  }

  // ------------------------------------------------------------------------------------------- not audio
  const n0 = (await userSongs(page)).length;
  await page.setInputFiles('#file-input', txt);
  await page.waitForTimeout(800);
  const rej = await page.evaluate(() => ({ toasts: [...document.querySelectorAll('#toasts > *')].map((t) => t.textContent), n: WF.library.list().filter((s) => s.source === 'user').length }));
  const msg = rej.toasts.find((t) => t.includes('notes.txt')) || '';
  check(/[ぁ-んァ-ン一-龯]/.test(msg) && rej.n === n0, `a text file is refused with a Japanese message and nothing is stored ("${msg}")`);

  const end = await page.evaluate(() => WF.errors.slice());
  const pageErrors = errors.filter((e) => !/favicon|sw\.js|manifest/.test(e));
  check(end.length === 0 && pageErrors.length === 0, `no errors in the whole run${end.length + pageErrors.length ? ': ' + [...end, ...pageErrors].slice(0, 8).join(' | ') : ''}`);
} catch (e) {
  check(false, 'import test threw: ' + (e.stack || e.message));
} finally {
  await browser.close();
  srv.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fail.length ? `\n${fail.length} FAILED (${((Date.now() - t0) / 1000).toFixed(0)} s)` : `\nall ok (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail.length ? 1 : 0);
