// tools/smoke.mjs — the whole journey on a PC in Chromium, with the mouse and keyboard (the real input path:
// the page is clicked where the thing is on screen). Teleports (app.test.goTo) only save the walking.
//   ふたば星: take the lantern, pull the 5 sprouts (hold), the volcano: choose ユラ, hold Space → the flight →
//   ユラ: click the three 凪 (4 waves each), pull the rope 3 times → 風の ともしび
//   みずかがみ星: catch 7 wisps and let them go, join the 3 constellations → 水の ともしび
//   とけい坂の星: the viewpoint, the gears (4+5 is wrong; 2+3+4), the hands to 3:00 → 時の ともしび
//   えんとつ星: 3 lamps, carry 3 parts, crank 12 turns → 残り火の ともしび
//   ふたば星 again: the ending (lift the dome, look up and click) → home = 2
//   + pause, the draw-call budget of each planet, a phone (touch stick), no page errors.
//   node tools/smoke.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { browser, serveApp } from './pw.mjs';

const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });
const { srv, base } = await serveApp();
const b = await browser();
const ctx = await b.newContext({ viewport: { width: 1180, height: 680 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok ' : 'BAD'} ${msg}`); ok = ok && !!cond; };
const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, name) }); };
const until = (fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });
const wait = (ms) => page.waitForTimeout(ms);
const st = () => page.evaluate(() => window.__app.status());
const ev = (fn, arg) => page.evaluate(fn, arg);
// click / hold where a world point is on screen (it is looked at first)
async function at(getPos, { hold = 0, look = true } = {}) {
  const [x, y] = await ev(([src, look]) => { const app = window.__app; const v = new Function('app', 'return ' + src)(app); if (look) app.test.look(v); return app.test.project(v); }, [getPos, look]);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await wait(hold || 60);
  await page.mouse.up();
  await wait(120);
}
const goTo = async (x, z, fx, fz) => { await ev(([x, z, fx, fz]) => window.__app.test.goTo(x, z, fx, fz), [x, z, fx, fz]); await wait(200); };
async function ready() {
  await until(() => window.__app && document.getElementById('loading').classList.contains('hidden'), null, 60000);
  await ev(() => { window.__app.input.wantLock = false; });
}
const budget = async (name) => {
  await wait(400);
  const r = await ev(() => ({ calls: window.__app.renderer.info.render.calls, tris: window.__app.renderer.info.render.triangles }));
  check(r.calls <= 120 && r.tris <= 150000, `${name}: ${r.calls} draw calls, ${(r.tris / 1000).toFixed(0)}k triangles (≤ 120, ≤ 150k)`);
};

// ---------- the title ----------
await page.goto(base, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await ready();
check(await page.isVisible('#title'), 'title page shows (the planet turns behind it)');
await page.selectOption('#set-vignette', '2');
check(await ev(() => JSON.parse(localStorage.getItem('star-wanderer.save.v1')).settings.vignette === 2), 'setting 「視野しぼり: 強」 saved');
await page.selectOption('#set-vignette', '1');
await shot('title.png');
await page.click('#btn-play');
await until(() => window.__app.state === 'planet');
check(await page.isVisible('#hud'), 'PC: playing on ふたば星');
await budget('ふたば星');

// ---------- ふたば星: lantern, sprouts ----------
await at("app.lantern.group.getWorldPosition(new app.camera.position.constructor())");
await until(() => !window.__app.planet.status().lanternOnPost, null, 5000).catch(() => {});
check(!(await st()).puzzle.lanternOnPost && (await ev(() => window.__app.lantern.lit)), 'clicked the lantern on its post: ぽう is lit and floats with you');
check(/ぽう/.test(await page.textContent('#caption')), `ぽう speaks: 「${(await ev(() => window.__app.caption)).slice(0, 20)}…」`);
check(await ev(() => !!window.__app.planet.debug.trail()), 'a trail of glittering star dust leads toward the first sprout; the goal 「紫の 芽 0 / 5」 shows');
// walk along the trail (step by step) — each grain rings a note and counts as star dust
const d0 = (await st()).dust;
await ev(async () => { const a = window.__app, p = a.planet, t = p.debug.trail(); const V = a.camera.position.constructor; for (const d of t.dirs) { p.group.quaternion.setFromUnitVectors(d, new V(0, 1, 0)); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); } });
check((await st()).dust > d0, `walked the trail: star dust ${d0} → ${(await st()).dust}`);
// the shy sprout ducks away when you walk up to it
const shy0 = await ev(() => { const sp = window.__app.planet.debug.sprouts[2]; return [sp.x, sp.z]; });
await goTo(shy0[0], shy0[1] + 3.6, shy0[0], shy0[1]);
await page.keyboard.down('KeyW'); await wait(2600); await page.keyboard.up('KeyW');
await wait(1200);
const shy1 = await ev(() => { const sp = window.__app.planet.debug.sprouts[2]; return [sp.x, sp.z, sp.shy]; });
check(shy1[2] === 1 && (shy1[0] !== shy0[0] || shy1[1] !== shy0[1]), `walked up to the shy sprout: it dived and popped up elsewhere (${shy0.join(',')} → ${shy1[0]},${shy1[1]})`);
for (let i = 0; i < 5; i++) {
  const [x, z] = await ev((i) => { const sp = window.__app.planet.debug.sprouts[i]; return [sp.x, sp.z]; }, i);
  await goTo(x, z + 1.7, x, z);
  await at(`app.planet.debug.sprouts[${i}].m.localToWorld(new app.camera.position.constructor(0, 0.88, 0))`, { hold: 1300 });
}
await wait(2500);
let s = await st();
check(s.puzzle.sprouts === 5 && s.home === 1, `held each sprout: ${s.puzzle.sprouts}/5 pulled (the last one on the rock, the shy one too); the journey can begin (home = ${s.home})`);
check(await ev(() => window.__app.planet.debug.newStars.length === 5 && window.__app.planet.takeoffBeam.visible), 'every pulled sprout flew up and became a star in the sky; the volcano\'s updraft appeared');
await shot('home.png');

// ---------- take off to ユラ ----------
const [vx, vz] = await ev(() => window.__app.planet.debug.volcano);
await goTo(vx + 0.6, vz + 0.5, vx, vz - 6);
await until(() => window.__app.signGroup.visible, null, 5000);
check(true, `standing in the volcano's updraft: 星のしるべ (${await ev(() => window.__app.signs.map((s) => s.id).join(', '))})`);
await at("app.signs.find((s) => s.id === 'wind').group.getWorldPosition(new app.camera.position.constructor())");
check(await ev(() => window.__app.chosen?.id === 'wind'), 'clicked the sign of 凪の 星 ユラ');
await page.keyboard.down('Space'); await wait(1600); await page.keyboard.up('Space');
await until(() => !!window.__app.flight, null, 5000);
check(true, 'held Space: took off');
await ev(() => { window.__app.timeScale = 4; });
await wait(4000);
const f = await ev(() => window.__app.flight.status());
const camTurned = await ev(() => { const q = window.__app.dolly.quaternion; return Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z); });
check(f.speed > 10 && camTurned < 1e-6, `flying ${f.speed.toFixed(1)} m/s along a straight line, the rig never turned (${camTurned})`);
await shot('flight.png');
await budget('飛行');
await until(() => window.__app.state === 'planet' && window.__app.planet.id === 'wind', null, 90000);
await ev(() => { window.__app.timeScale = 3; });
s = await st();
check(s.planet === 'wind' && s.dust > 0, `landed on 凪の 星 ユラ with ${s.dust} star dust`);
await budget('凪の 星 ユラ');

// ---------- ユラ ----------
const mills = await ev(() => window.__app.planet.debug.mills.map((m) => [m.x, m.z]));
for (const [i, [mx, mz]] of mills.entries()) {
  const l = Math.hypot(mx, mz), sx = mx - (mx / l) * 7, sz = mz - (mz / l) * 7;
  await goTo(sx, sz, mx, mz);
  for (let k = 0; k < 4; k++) { await at(`app.planet.toWorld(app.planet.surface(app.planet.debug.mills[${i}].dir, 2.5))`); await wait(700); }
}
await wait(800);
s = await st();
check(s.puzzle.nagi.every((h) => h >= 4), `clicked each 凪: the waves of wind hit ${s.puzzle.nagi.join('/')} times; the windmills turn`);
const [rx, rz] = await ev(() => window.__app.planet.debug.rope);
await goTo(rx, rz + 1.4, rx, rz - 3);
for (let k = 0; k < 3; k++) { await at('app.planet.debug.knot.getWorldPosition(new app.camera.position.constructor())'); await wait(300); }
s = await st();
check(s.puzzle.rings === 3, 'clicked the bell rope three times: the bell rang 3 times');
await shot('wind.png');
const [kx, kz] = await ev(() => window.__app.planet.debug.keeper);
await wait(2000);
await goTo(kx, kz + 1.6, kx, kz);
await until(() => window.__app.save.lights.wind, null, 30000).catch(() => {});
check(await ev(() => window.__app.save.lights.wind && window.__app.planet.u.uDesat.value < 0.05), '風の ともしび received; the colour came back');
await shot('wind-clear.png');

// ---------- みずかがみ星 ----------
await page.goto(base + '?star=lake', { waitUntil: 'load' });
await ready();
await ev(() => { window.__app.timeScale = 3; });
await budget('みずかがみ星');
for (let k = 0; k < 14; k++) {
  const w = await ev(() => { const p = window.__app.planet, ws = p.debug.wisps; const c = p.debug.cons; const need = new Set(c.filter((x) => x.filled.some((f) => !f)).map((x) => x.ci)); const i = ws.findIndex((w) => !w.used && !w.flying && need.has(w.ci)); return i < 0 ? null : [i, ws[i].x, ws[i].z]; });
  if (!w) break;
  await goTo(w[1], w[2] + 2.4, w[1], w[2]);
  await at(`app.planet.toWorld(app.planet.debug.wisps[${w[0]}].g.position.clone())`);
  await at('app.camera.getWorldPosition(new app.camera.position.constructor()).add(new app.camera.position.constructor(0, 3, -2))', { look: false });
  await wait(900);
}
await wait(1000);
s = await st();
check(s.puzzle.filled.every((x) => { const [a, b] = x.split('/'); return a === b; }), `caught the wisps and let them go: every missing star is back (${s.puzzle.filled.join(', ')}), night falls (${s.puzzle.tod})`);
const cons = await ev(() => window.__app.planet.debug.cons.map((c) => ({ island: c.island, lines: c.lines })));
for (const [ci, c] of cons.entries()) {
  await goTo(c.island[0], c.island[1] + 7, c.island[0], c.island[1]);
  for (const [a, bb] of c.lines) {
    await at(`app.planet.toWorld(app.planet.debug.cons[${ci}].world[${a}].clone())`);
    await at(`app.planet.toWorld(app.planet.debug.cons[${ci}].world[${bb}].clone())`);
  }
}
s = await st();
check(s.puzzle.done === 3, `joined the constellations by clicking star to star: ${s.puzzle.lines.join(', ')}`);
await shot('lake.png');
const [lkx, lkz] = await ev(() => window.__app.planet.debug.keeper);
await goTo(lkx, lkz + 1.8, lkx, lkz);
await until(() => window.__app.save.lights.lake, null, 40000).catch(() => {});
s = await st();
check(await ev(() => window.__app.save.lights.lake), `dawn (${s.puzzle.tod}): 水の ともしび received`);
await shot('lake-clear.png');

// ---------- とけい坂の星 ----------
await page.goto(base + '?star=clock', { waitUntil: 'load' });
await ready();
await ev(() => { window.__app.timeScale = 3; });
await budget('とけい坂の星');
const dbg = await ev(() => { const d = window.__app.planet.debug; return { baker: d.baker, maker: d.maker, bench: d.bench, dial: d.dial }; });
await goTo(dbg.baker[0], dbg.baker[1] + 1.8, ...dbg.baker);
await until(() => window.__app.planet.npcs[0].i >= 2, null, 20000);
check(true, 'パン屋 sets riddle 1 (the scattered sign)');
await ev(() => { const app = window.__app; const yaw = app.planet.debug.standOnView(); app.dolly.position.set(0, app.planet.height(app.planet.playerDir()), 0); app.feetY = app.dolly.position.y; app.input.yaw = yaw; app.input.pitch = 0; });
await until(() => window.__app.planet.status().r1, null, 10000).catch(() => {});
check((await st()).puzzle.r1, 'stood on the shoe-shaped stone by the cat, looking down the alley: the pieces became one sign');
await wait(1500);
await shot('clock-sign.png');
await goTo(dbg.bench[0] + 0.2, dbg.bench[1] + 1.5, ...dbg.bench);
const gear = (i) => `app.planet.debug.gears[${i}].m.getWorldPosition(new app.camera.position.constructor())`;
await at(gear(2)); await at(gear(3));
s = await st();
check(s.puzzle.chain.join('+') === '4+5' && !s.puzzle.r2, `gears ${s.puzzle.chain.join(' + ')} fill the gap of 9 but the right gear turns backward (the trap)`);
await at(gear(3)); await at(gear(2));
await at(gear(0)); await at(gear(1)); await at(gear(2));
s = await st();
check(s.puzzle.r2 && s.puzzle.chain.join('+') === '2+3+4', 'gears 2 + 3 + 4: the right gear turns clockwise — riddle 2 solved');
await goTo(dbg.dial[0] - 0.2, dbg.dial[1] + 1.2, ...dbg.dial);
for (let k = 0; k < 4; k++) await at('app.planet.debug.tips().hour');
for (let k = 0; k < 3; k++) await at('app.planet.debug.tips().min');
s = await st();
check(s.puzzle.hour === 3 && s.puzzle.min === 0, `set the hands by clicking: ${s.puzzle.hour}:${String(s.puzzle.min).padStart(2, '0')}`);
await until(() => window.__app.planet.status().r3, null, 10000).catch(() => {});
check((await st()).puzzle.r3, 'tea time is 3 o\'clock: the tower clock runs again');
await wait(3500);
await shot('clock-clear.png');
await goTo(dbg.maker[0], dbg.maker[1] + 1.6, ...dbg.maker);
await until(() => window.__app.save.lights.clock, null, 40000).catch(() => {});
s = await st();
check(await ev(() => window.__app.save.lights.clock), `the gas lamps lit (${s.puzzle.lamps}/12 + tower): 時の ともしび received`);

// ---------- えんとつ星 ----------
await page.goto(base + '?star=smoke', { waitUntil: 'load' });
await ready();
await ev(() => { window.__app.timeScale = 3; });
await budget('えんとつ星');
check((await st()).puzzle.muffled === 1, 'the sound is muffled under the smoke');
const lamps = await ev(() => window.__app.planet.debug.lamps.slice(0, 3).map((l) => [l.x, l.z]));
for (const [i, [lx, lz]] of lamps.entries()) {
  await goTo(lx, lz + 1.3, lx, lz);
  await at(`app.planet.toWorld(app.planet.debug.lamps[${i}].head.clone())`, { hold: 1200 });
}
s = await st();
check(s.puzzle.main === 3, `held each dark street lamp: ${s.puzzle.main}/3 lit`);
const hill = await ev(() => window.__app.planet.debug.hill);
for (let i = 0; i < 3; i++) {
  const m = await ev((i) => window.__app.planet.debug.parts[i].map, i);
  await goTo(m[0], m[1] + 1.2, m[0], m[1]);
  await at(`app.planet.toWorld(app.planet.debug.parts[${i}].obj.position.clone())`);
  await goTo(hill[0], hill[1] + 2.2, hill[0], hill[1]);
  await at(`app.planet.debug.parts[${i}].ghost.getWorldPosition(new app.camera.position.constructor())`);
}
s = await st();
check(s.puzzle.parts === 3, `carried the three parts up the hill: ${s.puzzle.parts}/3 in the 風おこし`);
await goTo(hill[0] + 1.6, hill[1] + 0.6, hill[0], hill[1]);
{
  // hold the crank until it has turned 12 times (how fast depends on the frame rate here)
  const [kx2, ky2] = await ev(() => { const app = window.__app; const v = app.planet.debug.knob.getWorldPosition(new app.camera.position.constructor()); app.test.look(v); return app.test.project(v); });
  await page.mouse.move(kx2, ky2); await page.mouse.down();
  await until(() => window.__app.planet.status().turns >= 12, null, 30000).catch(() => {});
  await page.mouse.up();
}
await wait(500);
s = await st();
check(s.puzzle.turns >= 12 && s.puzzle.cleared, `held the crank: ${s.puzzle.turns} turns, the smoke clears`);
await wait(1500);
check((await st()).puzzle.muffled === 0, 'the sound opens (no muffle)');
await shot('smoke-clear.png');
const sk = await ev(() => window.__app.planet.debug.keeper);
await goTo(sk[0], sk[1] + 1.6, ...sk);
await until(() => window.__app.save.lights.smoke, null, 40000).catch(() => {});
s = await st();
check(s.lights === 4, `残り火の ともしび received: ${s.lights} / 4 lights`);

// ---------- the ending ----------
await page.goto(base + '?star=home', { waitUntil: 'load' });
await ready();
await ev(() => { window.__app.timeScale = 4; });
await until(() => window.__app.planet.status().ending === 1, null, 10000);
check(true, 'home with all four lights: night, the souvenirs, 「覆いを 外して あげよう」');
await at('app.planet.debug.dome.getWorldPosition(new app.camera.position.constructor()).add(new app.camera.position.constructor(0, 0.3, 0))', { hold: 1400 });
await until(() => window.__app.planet.status().ending >= 3, null, 10000);
check(true, 'held the glass dome: it is lifted aside');
await ev(() => { window.__app.input.pitch = 1.0; });
await wait(200);
await page.mouse.click(590, 300);
await until(() => window.__app.planet.status().ending >= 4, null, 5000);
check(true, 'looked up and clicked: the lights go up to the sky');
await wait(3500);
await shot('ending-stars.png');
await until(() => window.__app.save.home === 2, null, 60000);
s = await st();
check(s.home === 2 && s.puzzle.flower === 1 && s.puzzle.stars === Math.min(1200, 200 + s.dust), `the flower opened; ${s.puzzle.stars} stars came back (200 + ${s.dust} star dust)`);
await ev(() => { window.__app.input.pitch = 0.2; });
await wait(500);
await shot('ending.png');

// ---------- pause ----------
await page.keyboard.press('Escape');
check(await ev(() => window.__app.paused) && (await page.isVisible('#pause')), 'Esc: the rest menu');
await page.click('#p-resume');
check(!(await ev(() => window.__app.paused)), 'resume');

// ---------- a phone ----------
const phone = await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const pp = await phone.newPage();
pp.on('pageerror', (e) => errors.push('phone pageerror: ' + e.message));
await pp.goto(base + '?star=wind', { waitUntil: 'load' });
await pp.waitForFunction(() => window.__app && window.__app.state === 'planet', null, { timeout: 60000 });
check(await pp.isVisible('#touch'), 'phone: the stick and the jump button show');
const moved = await pp.evaluate(async () => {
  const app = window.__app, q0 = app.planet.group.quaternion.clone();
  const st = document.getElementById('stick'), r = st.getBoundingClientRect();
  const opt = (x, y) => ({ bubbles: true, pointerId: 7, clientX: x, clientY: y });
  st.dispatchEvent(new PointerEvent('pointerdown', opt(r.left + r.width / 2, r.top + r.height / 2)));
  st.dispatchEvent(new PointerEvent('pointermove', opt(r.left + r.width / 2, r.top + 4)));
  for (let i = 0; i < 30; i++) await new Promise((res) => requestAnimationFrame(res));
  st.dispatchEvent(new PointerEvent('pointerup', opt(r.left + r.width / 2, r.top + 4)));
  return q0.angleTo(app.planet.group.quaternion) * app.planet.R;
});
check(moved > 0.3, `phone: the stick walks you (the planet turned ${moved.toFixed(2)} m under your feet)`);
if (out) await pp.screenshot({ path: path.join(out, 'phone.png') });

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''}`);
await b.close();
srv.close();
process.exit(ok ? 0 : 1);
