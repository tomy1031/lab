// tools/smoke.mjs — the PC page in Chromium: the start page, the menu on the scroll (look + click a plaque),
// a setting that is remembered, then stage 一 played start to finish by a small bot that uses the PC controls
// (stand still → lean away from the line → guard on the line → flick the guard across → lean in and punch the
// opening), the results and the record, pause with Esc, and no console errors.
//   node tools/smoke.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { browser, serveApp } from './pw.mjs';

const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });
const { srv, base } = await serveApp();
const b = await browser();
const page = await b.newPage({ viewport: { width: 960, height: 560 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok ' : 'BAD'} ${msg}`); ok = ok && !!cond; };
const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, name) }); };
const until = (fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 50 });

await page.goto(base + '?test=1&seed=11', { waitUntil: 'load' });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.reload({ waitUntil: 'load' });
await until(() => window.__app && document.getElementById('loading').classList.contains('hidden'));
check(await page.isVisible('#start') && await page.isVisible('#btn-pc'), 'the start page shows');
check(await page.evaluate(() => document.getElementById('btn-vr').disabled), 'no WebXR here: the VR button is off, the PC button works');
await shot('start.png');

await page.click('#btn-pc');
await until(() => window.__app.state === 'menu');
check(await page.isVisible('#help') && await page.evaluate(() => window.__app.plaques.length === 7), 'PC: the scroll menu with 7 plaques, the key help at the bottom');

// helpers: look at a world point, click (= select / punch)
await page.evaluate(() => {
  const app = window.__app;
  window.__lookAt = (p) => {
    const h = app.game.head.pos;
    const dx = p[0] - h.x, dy = p[1] - h.y, dz = p[2] - h.z;
    app.test.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
    app.test.step(2);
  };
  window.__click = () => { app.game.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true })); app.test.step(1); };
  window.__choose = (id) => { const p = app.plaques.find((x) => x.id === id); window.__lookAt(p.pos); window.__click(); app.test.step(2); };
});
await page.evaluate(() => window.__choose('settings'));
check(await page.evaluate(() => window.__app.state === 'settings'), 'look at 「設定」 and click: the settings');
await page.evaluate(() => window.__choose('set-grains'));
check(await page.evaluate(() => JSON.parse(localStorage.getItem('zen.v1')).settings.grains === false && window.__app.game.haptics.grains === false), '「時の粒」 off: saved');
await page.evaluate(() => { window.__choose('set-grains'); window.__choose('back'); });
check(await page.evaluate(() => window.__app.state === 'menu'), '「戻る」: back to the menu');
await page.evaluate(() => window.__app.test.step(30));
await shot('menu.png');

// stage 一: 礼 (stand still) → the guided bout
await page.evaluate(() => window.__choose('stage1'));
check(await page.evaluate(() => window.__app.state === 'bow'), 'click 「一 礼」: 礼 — stand still');
await page.evaluate(() => { const app = window.__app; app.test.look(0, -0.1); app.test.step(150); });
check(await page.evaluate(() => window.__app.state === 'fight' && window.__app.tutorial === 0), 'still for 1.5 s: the bout begins with the guide (step 1: stop and the world stops)');
await shot('bow.png');

const run = await page.evaluate(() => {
  const app = window.__app, g = app.game, d = g.desktop, f = g.fight;
  const steps = new Set();
  let flick = 0, punchCD = 0, frames = 0;
  const lineY = (mv, z) => {   // the attack line's height where the guard hand sits
    const a = mv.plan.sweep ? mv.plan.start : mv.plan.start, b2 = mv.plan.end;
    const k = Math.max(0, Math.min(1, (z - a.z) / ((b2.z - a.z) || 1e-6)));
    return a.y + (b2.y - a.y) * k;
  };
  for (; frames < 72 * 240 && app.state === 'fight'; frames++) {
    const tut = app.tutorial; steps.add(tut);
    const e = f.enemies.find((x) => x.alive);
    d.keys.delete('KeyA'); d.keys.delete('KeyW');
    if (tut === 0 || !e) { d.keys.delete('Space'); app.test.run(1); continue; }
    d.keys.add('Space');                          // breathe out: keep time running
    const h = g.head.pos;
    d.yaw = Math.atan2(-(e.pos.x - h.x), -(e.pos.z - h.z)); d.pitch = -0.08;
    const mv = e.move;
    const threat = (e.state === 'windup' || e.state === 'strike') && mv && !mv.done;
    if (threat && tut === 1) {
      if (mv.t > mv.windup * 0.3 || e.state === 'strike') d.keys.add('KeyA');
    } else if (threat) {
      // guard: the left hand on the line, steady
      d.guard = true;
      const gz = h.z + g.head.fwd.z * 0.36;
      d.guardY = lineY(mv, gz) - (h.y + g.head.fwd.y * 0.36 - 0.04);
      if (tut === 3) {
        // parry: start aside, flick across as the tip comes near
        const near = e.state === 'strike' && mv.tip.distanceTo(g.hands[0].pos) < 0.35;
        if (near || flick > 0) { flick++; d.guardX = -0.12 + 0.03 * flick; } else d.guardX = -0.12;
      } else d.guardX = 0;
    } else {
      d.guard = false; flick = 0;
      if (e.state === 'recover' && tut >= 4) {
        d.keys.add('KeyW');
        if (punchCD <= 0 && d.lean.length() > 0.25) { d.punch(); punchCD = 28; }
      }
    }
    punchCD--;
    app.test.run(1);
  }
  d.keys.clear(); d.guard = false;
  return { frames, steps: [...steps], state: app.state, result: app.result, log: app.log.map((l) => l.type) };
});
const has = (t) => run.log.includes(t);
check(run.steps.includes(5), `the guide went through all its steps (${run.steps.join(' → ')})`);
check(has('dodge') || has('graze'), 'leaned away from the vermilion line: dodged');
check(has('block'), 'held the open hand on the line: blocked');
check(has('parry'), 'flicked the guard across in time: parried');
check(run.log.filter((t) => t === 'hit').length >= 3, `leaned in and punched the openings: ${run.log.filter((t) => t === 'hit').length} hits`);
check(run.state === 'result' && run.result?.won && ['守', '破', '離'].includes(run.result.grade), `stage 一 cleared in ${(run.frames / 72).toFixed(0)} s: grade 「${run.result?.grade}」 (hurt ${run.result?.hurt}, parries ${run.result?.parry}, game time ${run.result?.game?.toFixed(1)} s)`);
await page.evaluate(() => window.__app.test.step(40));
await shot('result.png');
check(await page.evaluate(() => JSON.parse(localStorage.getItem('zen.v1')).best['1'] !== undefined && window.__app.plaques.some((p) => p.id === 'next')), 'the record is kept; 「次へ」 offered');

// 次へ → stage 二; Esc pauses (time 0), Esc resumes
await page.evaluate(() => window.__choose('next'));
await page.evaluate(() => window.__app.test.step(150));
check(await page.evaluate(() => window.__app.state === 'fight' && window.__app.stage === 2), '「次へ」: stage 二 after the bow');
await page.keyboard.press('Escape');
await page.evaluate(() => window.__app.test.step(3));
check(await page.evaluate(() => window.__app.state === 'paused' && window.__app.time.T === 0), 'Esc: paused, time is 0');
await page.keyboard.press('Escape');
await page.evaluate(() => window.__app.test.step(3));
check(await page.evaluate(() => window.__app.state === 'fight'), 'Esc again: back to the bout');
// E picks up a teacup, releasing E throws it
const cup = await page.evaluate(() => {
  const app = window.__app, g = app.game;
  const c = app.items.find((i) => i.type === 'teacup');
  window.__lookAt(c.pos);
  g.desktop.key('KeyE', true); app.test.step(30);
  const held = app.player.hands.right.holding;
  window.__lookAt(app.enemies[0].pos.map((v, i) => (i === 1 ? 1.3 : v)));
  g.desktop.key('KeyE', false); app.test.step(2);
  return { held, log: app.log.slice(-4).map((l) => l.type + ':' + (l.item || '')) };
});
check(cup.held === 'teacup' && cup.log.includes('throw:teacup'), `E: picked up a ${cup.held}; released: thrown`);
check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''}`);
await b.close();
srv.close();
process.exit(ok ? 0 : 1);
