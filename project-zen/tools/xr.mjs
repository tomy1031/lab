// tools/xr.mjs — the real WebXR code path in Meta's emulator (IWER, Meta Quest 3 profile):
//  1 enter VR → the menu (scroll + plaques)   2 stand still 3 s → the world stops (T, 止水, muffled audio)
//  3 swing a controller → time runs, audio opens, grains of time in the hands   4 strike a plaque → 礼 → the bout
//  5 a 上段突き: move the head aside → dodge (ki kept); stand there → hurt (ki −1)
//  6 an open hand slaps the forearm sideways → parry (enemy posture −30)   7 a fist into the body in 残心 → hit
//  8 hand tracking: a fist is a fist; pick up a teacup and throw it at the enemy → throw + hit   9 pause / leave VR
//   npm i && node tools/xr.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { browser, serveApp } from './pw.mjs';

const require = createRequire(import.meta.url);
const IWER = process.env.IWER_PATH || require.resolve('iwer/build/iwer.min.js');
const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });

const { srv, base } = await serveApp();
const b = await browser();
const page = await b.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript({ path: IWER });
await page.addInitScript(() => {
  try { localStorage.clear(); } catch { /* */ }
  const d = new window.IWER.XRDevice(window.IWER.metaQuest3);
  d.installRuntime({ forceInstall: true });
  d.position.set(0, 1.6, 0);
  if (location.search.includes('turned')) { d.position.set(0.8, 1.45, 0.6); d.quaternion.set(0, Math.sin(1.2 / 2), 0, Math.cos(1.2 / 2)); }
  d.controllers.left.position.set(-0.2, 1.15, -0.3);
  d.controllers.right.position.set(0.2, 1.15, -0.3);
  window.__xrd = d;
});
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok ' : 'BAD'} ${msg}`); ok = ok && !!cond; };
const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, name) }); };
const until = (fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 50 });

// 0. start turned away and off-centre (1.45 m tall): the room turns to you and the scroll hangs at your eye height
await page.goto(base + '?test=1&seed=5&turned', { waitUntil: 'load' });
await until(() => window.__app && !document.getElementById('btn-vr').disabled);
await page.click('#btn-vr');
await until(() => window.__app.xrActive && window.__app.state === 'menu');
await until(() => window.__app.log.some((l) => l.type === 'recenter'), null, 8000).catch(() => {});
await page.evaluate(() => new Promise((r) => setTimeout(r, 1200)));
const rc = await page.evaluate(() => { const g = window.__app.game; return { head: window.__app.player.head, fz: g.head.fwd.z, scroll: [g.scroll.group.position.x, g.scroll.group.position.y, g.scroll.group.position.z], rec: window.__app.log.find((l) => l.type === 'recenter') }; });
check(rc.rec && Math.hypot(rc.head[0], rc.head[2]) < 0.05 && rc.fz < -0.95 && Math.abs(rc.scroll[1] - 1.4) < 0.08, `entered VR turned 69° and 1 m off: recentred (head at ${rc.head[0]}, ${rc.head[2]}, facing −Z ${rc.fz.toFixed(2)}), scroll at ${rc.scroll[1].toFixed(2)} m for a 1.45 m player`);
await page.evaluate(() => window.__app.game.renderer.xr.getSession().end());
await until(() => !window.__app.xrActive);

await page.goto(base + '?test=1&seed=5', { waitUntil: 'load' });
await until(() => window.__app && !document.getElementById('btn-vr').disabled);
await page.click('#btn-vr');
await until(() => window.__app.xrActive && window.__app.state === 'menu');

// helpers inside the page: frames, timed moves (positions set from the real elapsed time)
await page.evaluate(() => {
  const d = window.__xrd;
  const frame = () => new Promise((r) => requestAnimationFrame(() => r(performance.now())));
  window.__frame = frame;
  window.__wait = async (sec) => { const t0 = performance.now(); while ((performance.now() - t0) / 1000 < sec) await frame(); };
  window.__frames = async (n) => { for (let i = 0; i < n; i++) await frame(); };
  const obj = (who) => (who === 'head' ? d : who === 'L' ? d.controllers.left : who === 'R' ? d.controllers.right : who === 'hL' ? d.hands.left : d.hands.right);
  window.__set = (who, p) => obj(who).position.set(p[0], p[1], p[2]);
  // move `who` from a to b in `sec` seconds; onFrame(k) is called each frame
  window.__move = async (who, a, b2, sec, onFrame) => {
    const o = obj(who);
    const t0 = performance.now();
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / 1000 / sec);
      o.position.set(a[0] + (b2[0] - a[0]) * k, a[1] + (b2[1] - a[1]) * k, a[2] + (b2[2] - a[2]) * k);
      await frame();
      if (onFrame) onFrame(k);
      if (k >= 1) break;
    }
  };
  window.__btn = (side, id, v) => d.controllers[side].updateButtonValue(id, v);
});
await page.evaluate(() => window.__frames(5));

// 1. the menu
const menu = await page.evaluate(() => ({ state: window.__app.state, plaques: window.__app.plaques.map((p) => p.id), scroll: window.__app.scroll?.title }));
check(menu.state === 'menu' && menu.plaques.includes('stage2') && menu.plaques.length >= 6 && menu.scroll === 'Project ZEN', `entered VR: the scroll 「${menu.scroll}」 and ${menu.plaques.length} plaques`);
await shot('xr-menu.png');

// 2. stand still for 3 s
await page.evaluate(() => window.__wait(3));
const still = await page.evaluate(() => ({ T: window.__app.time.T, still: window.__app.time.still, cutoff: window.__app.audio.cutoff, detune: window.__app.audio.detune }));
check(still.T < 0.05 && still.still && still.cutoff < 600, `still for 3 s: T ${still.T.toFixed(3)}, 止水 ${still.still}, lowpass ${still.cutoff.toFixed(0)} Hz, detune ${still.detune.toFixed(0)} cents`);

// 3. swing the right controller at 1 m/s for 0.6 s
const swing = await page.evaluate(async () => {
  const app = window.__app;
  const g0 = app.haptics.filter((h) => h.pattern === 'grain').length;
  let maxT = 0, maxCut = 0;
  await window.__move('R', [-0.1, 1.15, -0.3], [0.5, 1.15, -0.3], 0.6, () => { maxT = Math.max(maxT, app.time.T); maxCut = Math.max(maxCut, app.audio.cutoff); });
  const g1 = app.haptics.filter((h) => h.pattern === 'grain').length;
  await window.__move('R', [0.5, 1.15, -0.3], [0.2, 1.15, -0.3], 0.6);
  return { maxT, maxCut, grains: g1 - g0 };
});
check(swing.maxT > 0.3 && swing.maxT < 0.95 && swing.maxCut > 1200 && swing.grains > 0, `swing 1 m/s: T up to ${swing.maxT.toFixed(2)}, lowpass up to ${swing.maxCut.toFixed(0)} Hz, ${swing.grains} grains of time in the hands`);

// 4. strike the 「二 組手」 plaque → 礼 → stand still → the bout
const plaque = await page.evaluate(() => window.__app.plaques.find((p) => p.id === 'stage2').pos);
await page.evaluate(async (p) => {
  await window.__wait(0.6);
  await window.__move('R', [p[0], p[1], p[2] + 0.3], [p[0], p[1], p[2] - 0.05], 0.2);
  window.__set('R', [0.2, 1.15, -0.3]);
}, plaque);
await until(() => window.__app.state === 'bow', null, 5000).catch(() => {});
check(await page.evaluate(() => window.__app.state === 'bow' && window.__app.scroll.big === '礼'), 'struck 「二 組手」: 礼 — stand still');
await until(() => window.__app.state === 'fight', null, 15000).catch(() => {});
check(await page.evaluate(() => window.__app.state === 'fight' && window.__app.enemies.length === 1), 'stood still for 1.5 s: the bout begins (one 師範代)');
await page.evaluate(() => { const app = window.__app; const id = app.enemies[0].id; app.test.setEnemy(id, { wait: 99, pos: [0, 0, -1.3] }); });
await page.evaluate(() => window.__frames(10));

// 5. a 上段突き: dodge by moving the head 0.3 m aside; then stand in its way
const dodge = await page.evaluate(async () => {
  const app = window.__app, id = app.enemies[0].id;
  window.__set('head', [0, 1.6, 0]);
  await window.__frames(3);
  const n0 = app.log.length, ki0 = app.player.ki;
  app.test.setEnemy(id, { state: 'windup', move: 'jodan', windup: 0.25 });
  await window.__move('head', [0, 1.6, 0], [0.3, 1.6, 0], 0.4);
  for (let i = 0; i < 200 && !app.log.slice(n0).some((l) => l.type === 'dodge' || l.type === 'graze' || l.type === 'hurt'); i++) {
    // keep time running by breathing out (both triggers)
    window.__btn('left', 'trigger', 1); window.__btn('right', 'trigger', 1);
    await window.__frame();
  }
  window.__btn('left', 'trigger', 0); window.__btn('right', 'trigger', 0);
  const ev = app.log.slice(n0).map((l) => l.type);
  await window.__move('head', [0.3, 1.6, 0], [0, 1.6, 0], 0.5);
  app.test.setEnemy(id, { wait: 99 });
  return { ev, ki: app.player.ki, ki0 };
});
check((dodge.ev.includes('dodge') || dodge.ev.includes('graze')) && !dodge.ev.includes('hurt') && dodge.ki === dodge.ki0, `上段突き, head 0.3 m aside: ${dodge.ev.filter((e) => e !== 'windup' && e !== 'strike').join(', ')} (ki ${dodge.ki})`);
await page.evaluate(() => window.__frames(60));
const hurt = await page.evaluate(async () => {
  const app = window.__app, id = app.enemies[0].id;
  await window.__frames(5);
  const n0 = app.log.length, ki0 = app.player.ki;
  app.test.setEnemy(id, { state: 'windup', move: 'jodan', windup: 0.25 });
  for (let i = 0; i < 300 && !app.log.slice(n0).some((l) => l.type === 'hurt' || l.type === 'dodge'); i++) {
    window.__btn('left', 'trigger', 1); window.__btn('right', 'trigger', 1);
    await window.__frame();
  }
  window.__btn('left', 'trigger', 0); window.__btn('right', 'trigger', 0);
  app.test.setEnemy(id, { wait: 99 });
  return { ev: app.log.slice(n0).map((l) => l.type), ki: app.player.ki, ki0, hurtHaptic: app.haptics.filter((h) => h.pattern === 'hurt').length };
});
check(hurt.ev.includes('hurt') && hurt.ki === hurt.ki0 - 1 && hurt.hurtHaptic >= 2, `standing in its way: hurt, a bead cracks (ki ${hurt.ki0} → ${hurt.ki}), both hands shake`);
await shot('xr-fight.png');
await page.evaluate(() => window.__frames(90));

// 6. parry: the open right hand slaps across the attacking forearm at 1.5 m/s, in the window
const parry = await page.evaluate(async () => {
  const app = window.__app, id = app.enemies[0].id;
  app.test.setEnemy(id, { wait: 99, posture: 100 });
  app.test.setEnemy(id, { state: 'windup', move: 'chudan', windup: 0.6, t: 0.45, side: 1 });
  await window.__frames(2);
  const arm = app.test.enemyPart(id, 'foreR');
  const c = [(arm.a[0] + arm.b[0]) / 2, (arm.a[1] + arm.b[1]) / 2, (arm.a[2] + arm.b[2]) / 2];
  const n0 = app.log.length, p0 = app.enemies[0].posture;
  window.__set('R', [c[0] - 0.18, c[1], c[2] + 0.02]);
  await window.__frames(2);
  await window.__move('R', [c[0] - 0.18, c[1], c[2] + 0.02], [c[0] + 0.12, c[1], c[2] + 0.02], 0.2);
  await window.__frames(3);
  const ev = app.log.slice(n0);
  const p = ev.find((l) => l.type === 'parry');
  window.__set('R', [0.2, 1.15, -0.3]);
  return { ev: ev.map((l) => l.type), posture: p ? p.enemyPosture : null, p0, haptic: app.haptics.some((h) => h.pattern === 'parry') };
});
check(parry.ev.includes('parry') && parry.posture !== null && parry.p0 - parry.posture >= 29.9 && parry.haptic, `open hand across the forearm: parry, enemy posture ${parry.p0} → ${parry.posture}, the "flowing" vibration`);
await page.evaluate(() => window.__frames(60));

// 7. 残心: a fist (grip) into the body at 3 m/s
const hit = await page.evaluate(async () => {
  const app = window.__app, id = app.enemies[0].id;
  app.test.setEnemy(id, { state: 'recover', hold: true, pos: [0, 0, -1.0] });
  await window.__frames(4);
  const torso = app.test.enemyPart(id, 'torso');
  const tz = (torso.a[2] + torso.b[2]) / 2, ty = (torso.a[1] + torso.b[1]) / 2;
  window.__btn('right', 'squeeze', 1);
  await window.__frames(3);
  const n0 = app.log.length, hp0 = app.enemies[0].hp;
  const h0 = app.haptics.length;
  window.__set('R', [0.05, ty, 0.05]);
  await window.__frames(3);
  await window.__move('R', [0.05, ty, 0.05], [0.05, ty, tz + 0.05], 0.36);
  await window.__frames(3);
  window.__btn('right', 'squeeze', 0);
  window.__set('R', [0.2, 1.15, -0.3]);
  const ev = app.log.slice(n0);
  const h = ev.find((l) => l.type === 'hit');
  return { ev: ev.map((l) => l.type), hit: h, hp0, hp: app.enemies[0].hp, fist: app.haptics.slice(h0).some((x) => x.pattern === 'fist' && x.hand === 'right') };
});
check(hit.hit && hit.hit.kind === 'fist' && hit.hp < hit.hp0 && hit.fist, `残心, a fist into the ${hit.hit?.part}: ${hit.hit?.kind} at ${hit.hit?.v} m/s, body ${hit.hp0} → ${hit.hp}, the "fist" vibration`);
await page.evaluate(() => window.__frames(30));
await shot('xr-hit.png');

// 8. hand tracking: a fist is a fist; a teacup picked up and thrown at the enemy
await page.evaluate(async () => {
  const d = window.__xrd;
  d.primaryInputMode = 'hand';
  d.hands.right.poseId = 'open'; d.hands.left.poseId = 'open';
  d.hands.right.position.set(0.25, 1.2, -0.3); d.hands.left.position.set(-0.25, 1.2, -0.3);
  await window.__frames(20);
  d.hands.right.poseId = 'fist';
  await window.__frames(20);
});
const hp = await page.evaluate(() => window.__app.player.hands.right);
check(hp.source === 'hand' && hp.shape === 'fist' && hp.tracked, `hand tracking: right hand source 「${hp.source}」, shape 「${hp.shape}」 (grab ${hp.grab})`);
await page.evaluate(async () => { window.__xrd.hands.right.poseId = 'open'; await window.__frames(20); });
const openShape = await page.evaluate(() => window.__app.player.hands.right.shape);
check(openShape === 'open', `open the hand: 「${openShape}」`);
const cupThrow = await page.evaluate(async () => {
  const app = window.__app, d = window.__xrd, id = app.enemies[0].id;
  app.test.setEnemy(id, { state: 'recover', hold: true, pos: [0, 0, -1.3], blind: 30 });
  const cup = app.items.find((i) => i.type === 'teacup');
  // put the hand so that its middle knuckle sits on the cup
  const hr = d.hands.right;
  hr.position.set(cup.pos[0], cup.pos[1] + 0.05, cup.pos[2] + 0.1);
  await window.__frames(8);
  for (let k = 0; k < 3; k++) {
    const p = app.player.hands.right.pos;
    hr.position.set(hr.position.x + (cup.pos[0] - p[0]), hr.position.y + (cup.pos[1] - p[1]), hr.position.z + (cup.pos[2] - p[2]));
    await window.__frames(6);
  }
  const n0 = app.log.length;
  hr.poseId = 'fist';
  await window.__frames(25);
  const held = app.player.hands.right.holding;
  // swing toward the enemy's chest (a little high for the drop) and open the hand near the end
  const torso = app.test.enemyPart(id, 'torso');
  const c = [(torso.a[0] + torso.b[0]) / 2, (torso.a[1] + torso.b[1]) / 2 + 0.1, (torso.a[2] + torso.b[2]) / 2];
  const a = [hr.position.x, hr.position.y, hr.position.z];
  const cp = app.player.hands.right.pos;
  const dv = [c[0] - cp[0], c[1] - cp[1] + 0.3, c[2] - cp[2]], dl = Math.hypot(...dv);
  const bb = [a[0] + dv[0] / dl * 0.6, a[1] + dv[1] / dl * 0.6, a[2] + dv[2] / dl * 0.6];
  let opened = false;
  await window.__move('hR', a, bb, 0.22, (k) => { if (k > 0.85 && !opened) { hr.poseId = 'open'; opened = true; } });
  for (let i = 0; i < 400 && !app.log.slice(n0).some((l) => l.type === 'hit' || l.type === 'cup-break'); i++) {
    await window.__move('head', [0, 1.6, 0], [0.02 * Math.sin(i), 1.6, 0], 0.016);   // a little head motion keeps time running
  }
  window.__set('head', [0, 1.6, 0]);
  return { held, ev: app.log.slice(n0).map((l) => l.type + (l.item ? ':' + l.item : '') + (l.kind ? ':' + l.kind : '')) };
});
check(cupThrow.held === 'teacup' && cupThrow.ev.some((e) => e === 'throw:teacup' || e === 'release:teacup') && cupThrow.ev.some((e) => e === 'hit:throw:teacup'), `hand tracking: grabbed a ${cupThrow.held}, threw it: ${cupThrow.ev.join(', ')}`);
await shot('xr-hands.png');

// 9. pause with the controller's B, then leave VR
await page.evaluate(async () => { const d = window.__xrd; d.primaryInputMode = 'controller'; await window.__frames(10); d.controllers.right.updateButtonValue('b-button', 1); await window.__frames(3); d.controllers.right.updateButtonValue('b-button', 0); await window.__frames(3); });
check(await page.evaluate(() => window.__app.state === 'paused' && window.__app.time.T === 0), 'B: paused, time is 0');
await page.evaluate(() => window.__app.game.renderer.xr.getSession().end());
await until(() => !window.__app.xrActive && window.__app.state === 'title', null, 10000).catch(() => {});
check(await page.isVisible('#start'), 'left VR: back to the start page');
check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''}`);
await b.close();
srv.close();
process.exit(ok ? 0 : 1);
