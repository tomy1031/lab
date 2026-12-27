// tools/smoke.mjs — the PC / phone page in Chromium, four things at the same time (each in its own page):
//   ride    the start page with the demo run behind it, a course, a setting that is remembered, a run with the
//           keyboard (turn, the edge, an ollie, a 360 with a grab, a front flip, the boost), pause
//   finish  the race and its finish, the mark and the stars, the records kept, a new board, your ghost when alone
//   slide   the avalanche: it swallows you when you stand still, the sheet says so; the 1997 look
//   phone   the steering pad and the buttons with real touches, upright and on its side: nothing overlaps
// `app.fast()` runs the game on without drawing, so a run takes a moment even in software WebGL.
//   node tools/smoke.mjs [outDir]        ONLY=ride,phone picks some of them
import fs from 'node:fs';
import path from 'node:path';
import { browser, serveApp } from './pw.mjs';

const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });
const { srv, base } = await serveApp();
const b = await browser();
const errors = [];
let ok = true;

async function open(name, query = '', opts = { viewport: { width: 1180, height: 680 } }, ready = () => window.__app && document.getElementById('loading').classList.contains('hidden')) {
  const ctx = await b.newContext(opts), page = await ctx.newPage(), log = [];
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  await page.goto(base + query, { waitUntil: 'load' });
  const until = (fn, arg, timeout = 40000) => page.waitForFunction(fn, arg, { timeout, polling: 50 });
  await until(ready);
  // `key`: a key event; `go`: hold these keys and run the game on; `hold`: stop the drawing loop (all by fast())
  await page.evaluate(() => {
    const app = window.__app;
    window.key = (t, code) => window.dispatchEvent(new KeyboardEvent('key' + t, { code }));
    window.go = (codes, sec, until) => { for (const c of codes) window.key('down', c); app.fast(sec, until); for (const c of codes) window.key('up', c); };
    window.hold = () => app.renderer.setAnimationLoop(null);
    window.seen = [];
    const h = app.handle.bind(app);
    app.handle = (ev, ...a) => { for (const e of ev) if (a[0] !== false) window.seen.push({ ...e }); return h(ev, ...a); };
  });
  return {
    page, until, log,
    check: (cond, msg) => { log.push(`${cond ? 'ok ' : 'BAD'} ${name}: ${msg}`); ok = ok && !!cond; },
    shot: async (file) => { if (out) await page.screenshot({ path: path.join(out, file) }); },
  };
}
const kept = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('powderline.v1')));

const parts = {
  async ride() {
    const T = await open('ride'), { page, check, until, shot } = T;
    check(await page.isVisible('#start'), 'the start page shows');
    await until(() => window.__app.run.rider.s > 1);
    const demo = await page.evaluate(() => ({ state: window.__app.state, demo: window.__app.demo, s: window.__app.run.rider.s }));
    check(demo.state === 'title' && demo.demo, `the demo rider rides behind it (s = ${demo.s.toFixed(1)} m)`);
    check(await page.evaluate(() => document.querySelectorAll('#courses .course').length === 5 && document.querySelectorAll('#courses .ms li').length === 15), '5 courses with 3 stars each');
    check(await page.evaluate(() => [...document.querySelectorAll('#boards .bd')].map((x) => x.disabled).join() === 'false,true,true,true'), 'one board to begin with, three to earn');
    await shot('start.png');
    await page.click('#courses .course[data-id="hill"]');
    check(await page.evaluate(() => window.__app.courseId === 'hill' && document.querySelector('#courses .course.on').dataset.id === 'hill'), 'clicked 「ゆきうさぎの丘」: chosen');
    await page.selectOption('#set-view', 'follow');
    check((await kept(page)).settings.view === 'follow', 'setting 「視点の 向き」 saved');
    await page.selectOption('#set-view', 'fixed');
    await page.click('#mode [data-mode="solo"]');
    check((await kept(page)).settings.mode === 'solo', '「ひとりで」 chosen and saved');

    await page.click('#btn-pc');
    await until(() => window.__app.state === 'count');
    check(await page.evaluate(() => { window.hold(); window.__app.fast(6, (a) => a.state === 'ride'); return window.__app.state === 'ride' && !window.__app.rival; }), '3-2-1-GO: riding, no rival');
    check(await page.isVisible('#hud'), 'the HUD shows');
    const turn = await page.evaluate(() => {
      const app = window.__app, r = app.run.rider;
      const t = (codes) => { app.jumpTo(60, 16); app.fast(0.1); const h = r.heading; window.go(codes, 0.6); const d = (r.heading - h) * 57.3; app.fast(0.6); return d; };
      return { right: t(['ArrowRight']), left: t(['ArrowLeft']), edge: t(['ArrowRight', 'ShiftLeft']) };
    });
    check(turn.right < -15 && turn.left > 15 && turn.edge < turn.right * 1.3, `→ ${turn.right.toFixed(0)}°, ← ${turn.left.toFixed(0)}°, → with Shift (the edge) ${turn.edge.toFixed(0)}°`);
    const ollie = await page.evaluate(() => { const app = window.__app; app.jumpTo(110, 14); window.go(['Space'], 0.35); return app.fast(0.3, (a) => a.run.rider.air); });
    check(ollie, 'Space held and let go: a jump');
    // a kicker: jump at the lip, then a trick in the air
    const jump = (codes, turnBy) => page.evaluate(([codes, turnBy]) => {
      const app = window.__app, r = app.run.rider, k = app.course.kickers[0];
      app.fast(1.5);
      app.jumpTo(k.s - 30, 17, app.course.cx(k.s) + k.ox);
      window.seen.length = 0;
      window.key('down', 'Space'); app.fast(5, () => r.s > k.s - 0.6); window.key('up', 'Space');
      app.fast(0.5, () => r.air); app.fast(0.05);
      for (const c of codes) window.key('down', c);
      app.fast(3, () => !r.air || Math.max(Math.abs(r.spin), Math.abs(r.flip)) > turnBy);
      window.key('up', codes[0]);
      app.fast(3, () => !r.air);
      for (const c of codes) window.key('up', c);
      app.fast(0.1);
      return window.seen.find((e) => e.type === 'trick');
    }, [codes, turnBy]);
    const spin = await jump(['ArrowLeft', 'KeyX'], 5.4);
    check(/360/.test(spin?.name) && spin.pts > 0, `kicker, ← and X: 「${spin?.name}」 +${spin?.pts} (${spin?.quality})`);
    const flip = await jump(['ArrowUp'], 5.2);
    check(/フリップ/.test(flip?.name) && flip.pts > 0, `kicker, ↑: 「${flip?.name}」 +${flip?.pts} (${flip?.quality})`);
    check(await page.evaluate(() => document.querySelectorAll('#pops .pop, #pops2 .pop').length > 0), 'the trick is written on the screen');
    const boost = await page.evaluate(() => { const app = window.__app, r = app.run.rider; app.jumpTo(60, 15); r.fuel = 1; app.fast(0.1); const v = r.speed; window.go(['KeyX'], 0.8); return { v0: v * 3.6, v1: r.speed * 3.6, fuel: r.fuel }; });
    check(boost.v1 > boost.v0 + 12 && boost.fuel < 0.95, `X: boost ${boost.v0.toFixed(0)} → ${boost.v1.toFixed(0)} km/h, gauge ${(boost.fuel * 100).toFixed(0)} %`);
    await page.evaluate(() => { window.__app.fast(0.2); window.__app.draw(1 / 60); });
    await shot('ride.png');

    await page.keyboard.press('Escape');
    await page.evaluate(() => window.__app.fast(0.1));
    check((await page.evaluate(() => window.__app.state === 'pause')) && (await page.isVisible('#pause')), 'Esc: pause');
    const still = await page.evaluate(() => { const s = window.__app.run.rider.s; window.__app.fast(1); return window.__app.run.rider.s === s; });
    check(still, 'nothing moves while paused');
    await page.click('#p-resume');
    check(await page.evaluate(() => window.__app.state === 'ride'), 'つづける: riding on');
    return T.log;
  },

  async finish() {
    const T = await open('finish', '?course=hill'), { page, check, shot } = T;
    await page.evaluate(() => window.hold());
    await page.click('#btn-pc');
    const start = await page.evaluate(() => { const a = window.__app; a.fast(6, (x) => x.state === 'ride'); a.fast(2); return { rival: !!a.rival, foe: a.foe.group.visible, place: document.getElementById('h-place').textContent }; });
    check(start.rival && start.foe && /位/.test(start.place), `a race: the rival is on the slope, 「${start.place}」`);
    // win it: past the line with the rival well behind
    await page.evaluate(() => { const a = window.__app; a.run.stats.hares = 5; a.jumpTo(a.course.length - 15, 15); a.rival.run.rider.reset(a.course.length - 150, null, 12); a.fast(25, (x) => x.state === 'results'); a.draw(1 / 60); });
    check(await page.isVisible('#results'), `over the line: 「${await page.textContent('#r-title')}」 ${await page.textContent('#r-total')} rank ${await page.textContent('#r-rank')}`);
    check(/勝った/.test(await page.textContent('#r-win')), `the race: 「${await page.textContent('#r-win')}」`);
    check(await page.evaluate(() => [...document.querySelectorAll('#r-stars li')].filter((x) => /NEW/.test(x.textContent)).length === 2), 'two new stars (beat the rival, five hares)');
    await shot('results.png');
    const rec = (await kept(page)).records.hill;
    check(rec && rec.stars.join() === '0,1,1' && rec.total > 0 && rec.time < 999, `kept: ${rec?.total} / 100 (${rec?.rank}), stars ${rec?.stars}`);
    // a third star opens the second board
    const boards = await page.evaluate(() => { const a = window.__app; a.store.records.practice = { score: 1, total: 60, rank: 'B', time: 70, stars: [1, 0, 0] }; a.toMenu(); return [...document.querySelectorAll('#boards .bd')].map((x) => (x.disabled ? 0 : 1)).join(''); });
    check(boards === '1100', `3 stars: the second board opens (${boards})`);
    await page.click('#boards .bd:nth-child(2)');
    check(await page.evaluate(() => { const a = window.__app; return a.boardSpec().id === JSON.parse(localStorage.getItem('powderline.v1')).settings.board && a.boardSpec().need === 3; }), 'chosen, and kept');
    // alone: a full run by the autopilot, then your best rides along
    await page.click('#mode [data-mode="solo"]');
    const solo = await page.evaluate(() => {
      const a = window.__app;
      a.autopilot = true; a.startRun();
      a.fast(150, (x) => x.state === 'results', 1 / 40);
      const m = a.run.marks(), t = a.run.finishedAt, n = a.store.records.hill.ghost.length;
      a.startRun(); a.fast(6, (x) => x.state === 'ride'); a.fast(1);
      return { total: m.total, time: t, n, ghost: a.ghost.group.visible, rival: !!a.rival };
    });
    check(solo.total > 40 && solo.n > 500, `a whole run: ${solo.total} / 100 in ${solo.time.toFixed(1)} s`);
    check(solo.ghost && !solo.rival, 'again, alone: your best run rides along as a ghost');
    await page.evaluate(() => { window.__app.toMenu(); window.__app.fast(0.1); });
    check((await page.isVisible('#start')) && /ベスト/.test(await page.textContent('#courses .course[data-id="hill"]')), 'back to the start page, with your best on the course');
    await page.reload({ waitUntil: 'load' });
    await T.until(() => window.__app && document.getElementById('loading').classList.contains('hidden'));
    check(/4 \/ 15/.test(await page.textContent('#stars')), `opened again: ${await page.textContent('#stars')}`);
    return T.log;
  },

  async slide() {
    const T = await open('slide', '?course=slide'), { page, check, shot } = T;
    await page.evaluate(() => window.hold());
    await page.click('#btn-pc');
    const r = await page.evaluate(() => { const a = window.__app; a.fast(6, (x) => x.state === 'ride'); a.fast(1); const s = document.getElementById('h-place').textContent; window.key('down', 'ArrowDown'); const gone = a.fast(25, (x) => x.state === 'results'); window.key('up', 'ArrowDown'); return { s, gone, failed: a.run.failed }; });
    check(/なだれ.*m/.test(r.s), `how far behind you it is: 「${r.s}」`);
    check(r.gone && r.failed && (await page.isVisible('#results')) && /のまれた/.test(await page.textContent('#results')), 'braking all the way: swallowed, and the sheet says so');
    const rec = (await kept(page)).records.slide;
    check(!rec.stars.some(Boolean) && rec.time === 999, 'no stars and no time for that');
    // the old-console look: V, on and off
    const look = await page.evaluate(() => { const a = window.__app; a.autopilot = true; a.startRun(); a.fast(6, (x) => x.state === 'ride'); a.jumpTo(300, 17); a.run.av.s = 278; a.fast(0.4); window.key('down', 'KeyV'); a.fast(0.05); window.key('up', 'KeyV'); a.draw(1 / 60); return { look: a.settings.look, cls: document.body.classList.contains('retro') }; });
    check(look.look === 'retro' && look.cls, 'V: the coarse 1997 picture');
    await shot('retro.png');
    return T.log;
  },

  async phone() {
    const T = await open('phone', '?course=practice&play', { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }, () => window.__app && window.__app.state === 'ride'), { page, check, shot } = T;
    await page.evaluate(() => window.hold());
    check(await page.isVisible('#touch'), 'the touch controls show while riding');
    const pad = await page.locator('#pad').boundingBox(), cx = pad.x + pad.width / 2, cy = pad.y + pad.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const steer = async (dx) => {
      await page.evaluate(() => { const a = window.__app; a.jumpTo(60, 15); a.fast(0.1); window.h0 = a.run.rider.heading; });
      await touch('touchStart', [{ x: cx, y: cy }]);
      await touch('touchMove', [{ x: cx + dx, y: cy }]);
      const d = await page.evaluate(() => { const a = window.__app; a.fast(0.6); return { d: (a.run.rider.heading - window.h0) * 57.3, edge: a.it.edge }; });
      await touch('touchEnd', []);
      return d;
    };
    const l = await steer(-36), r = await steer(36), e = await steer(58);
    check(l.d > 8 && r.d < -8 && !r.edge && e.edge && e.d < r.d * 1.3, `the pad: left ${l.d.toFixed(0)}°, right ${r.d.toFixed(0)}°, all the way (the edge) ${e.d.toFixed(0)}°`);
    const jb = await page.locator('#touch [data-key="Space"]').boundingBox();
    await page.evaluate(() => window.__app.jumpTo(110, 14));
    await touch('touchStart', [{ x: jb.x + jb.width / 2, y: jb.y + jb.height / 2 }]);
    await page.evaluate(() => window.__app.fast(0.35));
    await touch('touchEnd', []);
    check(await page.evaluate(() => window.__app.fast(0.4, (a) => a.run.rider.air)), 'ジャンプ held and let go: a jump');
    // nothing on top of something else, upright and on its side
    for (const [w, h, file] of [[390, 780, 'phone.png'], [844, 390, 'phone-wide.png']]) {
      await page.setViewportSize({ width: w, height: h });
      const hit = await page.evaluate(async () => {
        const a = window.__app;
        a.resize(); a.loadCourse('hill'); a.startRun(); a.fast(6, (x) => x.state === 'ride'); a.jumpTo(200, 17);
        a.run.chain = 30; a.run.chainT = 3; a.run.score = 12340; a.fast(0.1); a.draw(1 / 60);
        const ids = ['#runbar', '#h-map', '#scorebox', '#h-gauge', '#topbar', '#pad .ring', '#touch [data-key="ArrowDown"]', '#touch [data-key="KeyX"]', '#touch [data-key="Space"]'];
        const R = ids.map((i) => [i, document.querySelector(i).getBoundingClientRect()]), bad = [];
        for (const [i, r] of R) if (r.width < 4 || r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad.push(`${i} off the screen`);
        for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
          const p = R[i][1], q = R[j][1];
          if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) bad.push(`${R[i][0]} × ${R[j][0]}`);
        }
        return bad;
      });
      check(hit.length === 0, `${w}×${h}: nothing overlaps${hit.length ? ' — ' + hit.join(', ') : ''}`);
      await shot(file);
    }
    return T.log;
  },
};

const only = process.env.ONLY?.split(',');
await Promise.all(Object.entries(parts).filter(([k]) => !only || only.includes(k)).map(async ([name, run]) => {
  try { console.log((await run()).join('\n')); } catch (e) { ok = false; console.log(`BAD ${name}: stopped — ${e.message.split('\n').slice(0, 3).join(' ')}`); }
}));
if (errors.length) ok = false;
console.log(errors.length ? `BAD page errors: ${errors.slice(0, 4).join(' | ')}` : 'ok  no page errors');
await b.close();
srv.close();
process.exit(ok ? 0 : 1);
