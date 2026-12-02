// tests/smoke.mjs — the whole game in a desktop browser window: the page boots, the lobby opens, a built-in song
// is played by the demo bot, the results appear. Software WebGL is slow (a few frames a second), which the demo
// bot is built to survive.
//   node tests/smoke.mjs [songId] [difficulty] [left+right] [envId] [seconds]
//   SHOTS=<dir> to keep screenshots (lobby.png, play.png, results.png)
import path from 'node:path';
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

const [songId = 'wf-ignition', difficulty = 'normal', loadoutArg = 'blade+blade', envId = 'auto', secondsArg = '25'] = process.argv.slice(2);
const [left, right] = loadoutArg.split('+');
const seconds = Number(secondsArg);
const shots = process.env.SHOTS || '';
const fail = [];
const check = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };

const srv = await serve(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
try {
  const { page, errors } = await openPage(browser, base + 'index.html', { viewport: { width: 1280, height: 720 } });
  await page.waitForFunction(() => window.WF && window.WF.ready, null, { timeout: 90000 });
  check(true, 'the page boots (WF.ready)');
  const boot = await page.evaluate(() => ({ state: WF.state, errors: WF.errors.slice(), songs: WF.library.list().map((s) => `${s.id}:${s.status}`) }));
  check(boot.state === 'title', `state is title (${boot.state})`);
  check(boot.songs.length > 0, `built-in songs are listed (${boot.songs.join(', ')})`);
  check(boot.errors.length === 0, `no errors at boot${boot.errors.length ? ': ' + boot.errors.join(' | ') : ''}`);

  await page.evaluate(() => WF.rig.enter('desktop'));
  await page.waitForFunction(() => WF.state === 'lobby' && WF.menus.visible, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  check(true, 'desktop mode opens the lobby with the menu');
  if (shots) await page.screenshot({ path: path.join(shots, 'lobby.png') });

  await page.evaluate((o) => { WF.startSong(o); }, { songId, difficulty, loadout: { left, right }, envId, autoplay: true });
  await page.waitForFunction(() => WF.state === 'playing' || WF.state === 'lobby', null, { timeout: 120000 });
  const st = await page.evaluate(() => ({ state: WF.state, errors: WF.errors.slice(), env: WF.env && WF.env.id, notes: WF.run && WF.run.chart.notes.length }));
  check(st.state === 'playing', `the song starts (${st.state}; world ${st.env}; ${st.notes} notes)${st.errors.length ? ' errors: ' + st.errors.join(' | ') : ''}`);

  if (st.state === 'playing') {
    await page.waitForFunction((s) => WF.audio.songTime > s || WF.state !== 'playing', seconds, { timeout: (seconds + 60) * 1000 });
    const r = await page.evaluate(() => ({
      state: WF.state, t: WF.audio.songTime, frames: WF.frames, errors: WF.errors.slice(),
      score: WF.session ? { ...WF.session.score, counts: { ...WF.session.score.counts } } : null,
      calls: WF.rig.renderer.info.render.calls, tris: WF.rig.renderer.info.render.triangles,
    }));
    if (shots) await page.screenshot({ path: path.join(shots, 'play.png') });
    const s = r.score;
    check(!!s, `a session is running at song time ${r.t.toFixed(1)} s (${r.frames} frames, ${r.calls} draw calls, ${r.tris} triangles)`);
    if (s) {
      const hits = s.counts.perfect + s.counts.great + s.counts.good;
      console.log(`     score ${s.score}  combo ${s.combo}  x${s.multiplier}  energy ${s.energy.toFixed(2)}  perfect ${s.counts.perfect} great ${s.counts.great} good ${s.counts.good} bad ${s.counts.bad} miss ${s.counts.miss}  beads ${s.beads}`);
      check(s.notesDone > 0, `notes have been resolved (${s.notesDone})`);
      check(hits >= s.notesDone * 0.95, `the demo bot hits at least 95 % (${hits}/${s.notesDone})`);
    }
    check(r.errors.length === 0, `no errors while playing${r.errors.length ? ': ' + r.errors.join(' | ') : ''}`);
    // pause and resume
    await page.evaluate(() => WF.pause());
    await page.waitForFunction(() => WF.state === 'paused' && WF.menus.visible, null, { timeout: 20000 });
    const tp = await page.evaluate(() => WF.audio.songTime);
    await page.waitForTimeout(700);
    check(Math.abs((await page.evaluate(() => WF.audio.songTime)) - tp) < 0.02, 'pause holds the song time');
    await page.evaluate(() => WF.resume());
    await page.waitForFunction(() => WF.state === 'playing', null, { timeout: 30000 });
    check(true, 'resume continues after the count-in');
    // jump to the end: the run finishes and the results appear
    await page.evaluate(() => { WF.audio.play({ from: Math.max(0, WF.audio.duration - 4) }); });
    await page.waitForFunction(() => WF.state === 'results', null, { timeout: 90000 });
    await page.waitForTimeout(2500);
    if (shots) await page.screenshot({ path: path.join(shots, 'results.png') });
    check(true, 'the run ends on the results screen');
    await page.evaluate(() => WF.quit());
    await page.waitForFunction(() => WF.state === 'lobby', null, { timeout: 60000 });
    check(true, 'back to the lobby');
  }
  const end = await page.evaluate(() => WF.errors.slice());
  const pageErrors = errors.filter((e) => !/favicon|sw\.js|manifest/.test(e));
  check(end.length === 0 && pageErrors.length === 0, `no errors in the whole run${end.length + pageErrors.length ? ': ' + [...end, ...pageErrors].slice(0, 8).join(' | ') : ''}`);
} catch (e) {
  check(false, 'smoke test threw: ' + e.message);
} finally {
  await browser.close();
  srv.close();
}
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
